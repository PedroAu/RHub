-- EMAIL-4/5/7: atomic template/campaign writes and concurrent runner claims.
BEGIN;

ALTER TABLE public.email_campaign
  ADD COLUMN IF NOT EXISTS test_audience_sent_at timestamptz;

ALTER TABLE public.email_automation_run
  DROP CONSTRAINT IF EXISTS email_automation_run_status_check;
ALTER TABLE public.email_automation_run
  ADD CONSTRAINT email_automation_run_status_check
  CHECK (status IN ('running', 'waiting', 'processing', 'completed', 'exited', 'failed'));

CREATE OR REPLACE FUNCTION public.claim_email_automation_run(
  p_owner_id uuid,
  p_run_id uuid,
  p_now timestamptz DEFAULT now()
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.role() <> 'service_role'
     AND (auth.uid() IS NULL OR auth.uid() <> p_owner_id) THEN
    RAISE EXCEPTION 'automation_owner_mismatch' USING ERRCODE = '42501';
  END IF;
  UPDATE public.email_automation_run
  SET status = 'processing', updated_at = p_now
  WHERE id = p_run_id
    AND owner_id = p_owner_id
    AND (
      (
        status IN ('running', 'waiting')
        AND (next_run_at IS NULL OR next_run_at <= p_now)
      )
      OR (
        status = 'processing'
        AND updated_at <= p_now - interval '5 minutes'
      )
    );
  RETURN FOUND;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_email_campaign_with_recipients(
  p_owner_id uuid,
  p_name text,
  p_template_id uuid,
  p_template_version_id uuid,
  p_subject text,
  p_status text,
  p_scheduled_at timestamptz,
  p_audience_snapshot uuid[],
  p_content_snapshot jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_campaign public.email_campaign;
BEGIN
  IF auth.role() <> 'service_role'
     AND (auth.uid() IS NULL OR auth.uid() <> p_owner_id) THEN
    RAISE EXCEPTION 'campaign_owner_mismatch' USING ERRCODE = '42501';
  END IF;
  IF p_owner_id IS NULL
     OR p_audience_snapshot IS NULL
     OR cardinality(p_audience_snapshot) = 0 THEN
    RAISE EXCEPTION 'campaign_audience_empty' USING ERRCODE = '22023';
  END IF;
  IF p_status NOT IN ('draft', 'scheduled')
     OR (p_status = 'scheduled' AND p_scheduled_at IS NULL) THEN
    RAISE EXCEPTION 'campaign_status_invalid' USING ERRCODE = '22023';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.email_template
    WHERE id = p_template_id AND owner_id = p_owner_id
  ) OR NOT EXISTS (
    SELECT 1 FROM public.email_template_version
    WHERE id = p_template_version_id
      AND template_id = p_template_id
      AND owner_id = p_owner_id
  ) THEN
    RAISE EXCEPTION 'campaign_template_owner_mismatch' USING ERRCODE = '42501';
  END IF;
  IF EXISTS (
    SELECT 1
    FROM unnest(p_audience_snapshot) AS requested(contact_id)
    LEFT JOIN public.email_contact AS contact
      ON contact.id = requested.contact_id
     AND contact.owner_id = p_owner_id
     AND contact.deleted_at IS NULL
    WHERE contact.id IS NULL
  ) THEN
    RAISE EXCEPTION 'campaign_contact_owner_mismatch' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.email_campaign (
    owner_id, name, template_id, template_version_id, subject, status,
    scheduled_at, audience_snapshot, content_snapshot,
    test_audience_confirmed
  ) VALUES (
    p_owner_id, btrim(p_name), p_template_id, p_template_version_id,
    btrim(p_subject), p_status, p_scheduled_at,
    to_jsonb(p_audience_snapshot), p_content_snapshot, false
  ) RETURNING * INTO v_campaign;

  INSERT INTO public.email_campaign_recipient (campaign_id, contact_id, status)
  SELECT v_campaign.id, contact_id, 'queued'
  FROM unnest(p_audience_snapshot) AS contact_id;

  RETURN to_jsonb(v_campaign);
END;
$$;

CREATE OR REPLACE FUNCTION public.create_email_template_with_version(
  p_owner_id uuid,
  p_name text,
  p_document jsonb,
  p_html text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_template public.email_template;
  v_version public.email_template_version;
BEGIN
  IF auth.role() <> 'service_role'
     AND (auth.uid() IS NULL OR auth.uid() <> p_owner_id) THEN
    RAISE EXCEPTION 'template_owner_mismatch' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.email_template (owner_id, name, status)
  VALUES (p_owner_id, btrim(p_name), 'draft')
  RETURNING * INTO v_template;
  INSERT INTO public.email_template_version (
    owner_id, template_id, version, status, document, html
  ) VALUES (
    p_owner_id, v_template.id, 1, 'draft', p_document, p_html
  ) RETURNING * INTO v_version;
  UPDATE public.email_template
  SET current_version_id = v_version.id
  WHERE id = v_template.id
  RETURNING * INTO v_template;
  RETURN jsonb_build_object(
    'template', to_jsonb(v_template),
    'version', to_jsonb(v_version)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.save_email_template_version(
  p_owner_id uuid,
  p_template_id uuid,
  p_name text,
  p_document jsonb,
  p_html text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_version public.email_template_version;
  v_next_version integer;
BEGIN
  IF auth.role() <> 'service_role'
     AND (auth.uid() IS NULL OR auth.uid() <> p_owner_id) THEN
    RAISE EXCEPTION 'template_owner_mismatch' USING ERRCODE = '42501';
  END IF;
  PERFORM 1
  FROM public.email_template
  WHERE id = p_template_id AND owner_id = p_owner_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'email_template_not_found' USING ERRCODE = 'P0002';
  END IF;
  SELECT COALESCE(max(version), 0) + 1 INTO v_next_version
  FROM public.email_template_version
  WHERE template_id = p_template_id AND owner_id = p_owner_id;
  INSERT INTO public.email_template_version (
    owner_id, template_id, version, status, document, html
  ) VALUES (
    p_owner_id, p_template_id, v_next_version, 'draft', p_document, p_html
  ) RETURNING * INTO v_version;
  UPDATE public.email_template
  SET current_version_id = v_version.id,
      status = 'draft',
      name = COALESCE(NULLIF(btrim(p_name), ''), name)
  WHERE id = p_template_id AND owner_id = p_owner_id;
  RETURN to_jsonb(v_version);
END;
$$;

CREATE OR REPLACE FUNCTION public.publish_email_template_version(
  p_owner_id uuid,
  p_template_id uuid,
  p_version_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_template public.email_template;
  v_version public.email_template_version;
BEGIN
  IF auth.role() <> 'service_role'
     AND (auth.uid() IS NULL OR auth.uid() <> p_owner_id) THEN
    RAISE EXCEPTION 'template_owner_mismatch' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO STRICT v_template
  FROM public.email_template
  WHERE id = p_template_id AND owner_id = p_owner_id
  FOR UPDATE;
  PERFORM 1 FROM public.email_template_version
  WHERE id = p_version_id
    AND template_id = p_template_id
    AND owner_id = p_owner_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'template_version_not_found' USING ERRCODE = 'P0002';
  END IF;
  UPDATE public.email_template_version
  SET status = 'draft'
  WHERE template_id = p_template_id AND owner_id = p_owner_id;
  UPDATE public.email_template_version
  SET status = 'published'
  WHERE id = p_version_id
  RETURNING * INTO v_version;
  UPDATE public.email_template
  SET status = 'published', current_version_id = p_version_id
  WHERE id = p_template_id AND owner_id = p_owner_id
  RETURNING * INTO v_template;
  RETURN jsonb_build_object(
    'template', to_jsonb(v_template),
    'version', to_jsonb(v_version)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.email_contact_event_types(
  p_owner_id uuid,
  p_contact_ids uuid[]
)
RETURNS TABLE (contact_id uuid, event_type text)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT delivery.contact_id, lower(event.event_type)
  FROM public.email_delivery AS delivery
  JOIN public.email_transport_event AS event
    ON event.provider_message_id = delivery.provider_message_id
   AND event.owner_id = delivery.owner_id
  WHERE delivery.owner_id = p_owner_id
    AND delivery.contact_id = ANY(p_contact_ids)
    AND (
      auth.role() = 'service_role'
      OR (auth.uid() IS NOT NULL AND auth.uid() = p_owner_id)
    );
$$;

CREATE OR REPLACE FUNCTION public.email_engaged_contact_ids(
  p_owner_id uuid,
  p_since timestamptz
)
RETURNS TABLE (contact_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT DISTINCT delivery.contact_id
  FROM public.email_delivery AS delivery
  JOIN public.email_transport_event AS event
    ON event.provider_message_id = delivery.provider_message_id
   AND event.owner_id = delivery.owner_id
  WHERE delivery.owner_id = p_owner_id
    AND delivery.contact_id IS NOT NULL
    AND event.received_at >= p_since
    AND lower(event.event_type) IN ('open', 'click')
    AND (
      auth.role() = 'service_role'
      OR (auth.uid() IS NOT NULL AND auth.uid() = p_owner_id)
    );
$$;

REVOKE ALL ON FUNCTION public.claim_email_automation_run(uuid, uuid, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_email_campaign_with_recipients(uuid, text, uuid, uuid, text, text, timestamptz, uuid[], jsonb) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_email_template_with_version(uuid, text, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.save_email_template_version(uuid, uuid, text, jsonb, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.publish_email_template_version(uuid, uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.email_contact_event_types(uuid, uuid[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.email_engaged_contact_ids(uuid, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.claim_email_automation_run(uuid, uuid, timestamptz) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_email_campaign_with_recipients(uuid, text, uuid, uuid, text, text, timestamptz, uuid[], jsonb) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.create_email_template_with_version(uuid, text, jsonb, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.save_email_template_version(uuid, uuid, text, jsonb, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.publish_email_template_version(uuid, uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.email_contact_event_types(uuid, uuid[]) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.email_engaged_contact_ids(uuid, timestamptz) TO authenticated, service_role;

COMMIT;
