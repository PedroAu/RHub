-- EMAIL-4: preserve every published template version as immutable history.
BEGIN;

ALTER TABLE public.email_template_version
  ADD COLUMN IF NOT EXISTS has_been_published boolean NOT NULL DEFAULT false;

-- Existing rows still marked as published are known published history. The
-- trigger below also makes every version row an immutable snapshot, protecting
-- content from older installations even if a prior RPC already demoted status.
UPDATE public.email_template_version
SET has_been_published = true
WHERE status = 'published'
  AND has_been_published = false;

ALTER TABLE public.email_template_version
  DROP CONSTRAINT IF EXISTS email_template_version_published_marker_check;
ALTER TABLE public.email_template_version
  ADD CONSTRAINT email_template_version_published_marker_check
  CHECK (status <> 'published' OR has_been_published);

CREATE OR REPLACE FUNCTION public.prevent_published_template_version_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'email_template_version_immutable' USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW IS DISTINCT FROM OLD THEN
    IF NOT OLD.has_been_published
       AND NEW.has_been_published
       AND OLD.status = 'draft'
       AND NEW.status = 'published'
       AND NEW.document IS NOT DISTINCT FROM OLD.document
       AND NEW.html IS NOT DISTINCT FROM OLD.html
       AND NEW.version IS NOT DISTINCT FROM OLD.version
       AND NEW.template_id IS NOT DISTINCT FROM OLD.template_id
       AND NEW.owner_id IS NOT DISTINCT FROM OLD.owner_id THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'email_template_version_immutable' USING ERRCODE = '55000';
  END IF;
  RETURN COALESCE(NEW, OLD);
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
  SELECT * INTO v_version
  FROM public.email_template_version
  WHERE id = p_version_id
    AND template_id = p_template_id
    AND owner_id = p_owner_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'template_version_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT v_version.has_been_published THEN
    UPDATE public.email_template_version
    SET status = 'published', has_been_published = true
    WHERE id = p_version_id
    RETURNING * INTO v_version;
  END IF;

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

REVOKE ALL ON FUNCTION public.publish_email_template_version(uuid, uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.publish_email_template_version(uuid, uuid, uuid)
  TO authenticated, service_role;

COMMIT;
