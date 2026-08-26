-- =============================================================================
-- Migration 0030 — EMAIL-3/5/8: aggregated quota and campaign correlation
-- =============================================================================

BEGIN;

ALTER TABLE public.email_delivery
  ADD COLUMN IF NOT EXISTS campaign_recipient_id uuid
    REFERENCES public.email_campaign_recipient (id) ON DELETE SET NULL;

ALTER TABLE public.email_campaign_recipient
  ADD COLUMN IF NOT EXISTS blocked_reason text;

CREATE INDEX IF NOT EXISTS email_delivery_campaign_recipient_idx
  ON public.email_delivery (campaign_recipient_id)
  WHERE campaign_recipient_id IS NOT NULL;

CREATE OR REPLACE FUNCTION public.reserve_email_monthly_quota(
  p_owner_id uuid,
  p_month text,
  p_requested integer
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.email_monthly_quota;
  v_first_alert boolean;
BEGIN
  IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR p_owner_id <> auth.uid()) THEN
    RAISE EXCEPTION 'quota_owner_mismatch' USING ERRCODE = '42501';
  END IF;
  IF p_owner_id IS NULL OR p_requested IS NULL OR p_requested < 0 OR p_month !~ '^[0-9]{4}-[0-9]{2}$' THEN
    RAISE EXCEPTION 'quota_input_invalid' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.email_monthly_quota (owner_id, month)
    VALUES (p_owner_id, p_month)
    ON CONFLICT DO NOTHING;

  SELECT * INTO v_row
    FROM public.email_monthly_quota
    WHERE owner_id = p_owner_id AND month = p_month
    FOR UPDATE;

  IF v_row.used + p_requested > v_row.monthly_limit AND v_row.confirmed_at IS NULL THEN
    v_first_alert := v_row.alerted_at IS NULL;
    UPDATE public.email_monthly_quota
      SET alerted_at = COALESCE(alerted_at, now()), updated_at = now()
      WHERE owner_id = p_owner_id AND month = p_month
      RETURNING * INTO v_row;

    INSERT INTO public.email_campaign_audit (owner_id, action, details)
      VALUES (
        p_owner_id,
        'quota_blocked',
        jsonb_build_object(
          'month', p_month,
          'used', v_row.used,
          'requested', p_requested,
          'limit', v_row.monthly_limit
        )
      );

    IF v_first_alert THEN
      INSERT INTO public.email_operational_alert (
        owner_id, kind, severity, message, details
      ) VALUES (
        p_owner_id,
        'quota',
        'critical',
        'Limite mensal de e-mail atingido; envios bloqueados até confirmação.',
        jsonb_build_object('month', p_month, 'used', v_row.used, 'limit', v_row.monthly_limit)
      );
    END IF;

    RETURN jsonb_build_object(
      'allowed', false,
      'used', v_row.used,
      'limit', v_row.monthly_limit,
      'requires_confirmation', true
    );
  END IF;

  UPDATE public.email_monthly_quota
    SET used = used + p_requested, updated_at = now()
    WHERE owner_id = p_owner_id AND month = p_month
    RETURNING * INTO v_row;

  RETURN jsonb_build_object(
    'allowed', true,
    'used', v_row.used,
    'limit', v_row.monthly_limit,
    'confirmed', v_row.confirmed_at IS NOT NULL
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_email_monthly_quota(
  p_owner_id uuid,
  p_month text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.email_monthly_quota;
BEGIN
  IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR p_owner_id <> auth.uid()) THEN
    RAISE EXCEPTION 'quota_owner_mismatch' USING ERRCODE = '42501';
  END IF;
  IF p_owner_id IS NULL OR p_month !~ '^[0-9]{4}-[0-9]{2}$' THEN
    RAISE EXCEPTION 'quota_input_invalid' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.email_monthly_quota (owner_id, month)
    VALUES (p_owner_id, p_month)
    ON CONFLICT DO NOTHING;

  UPDATE public.email_monthly_quota
    SET confirmed_at = now(), updated_at = now()
    WHERE owner_id = p_owner_id AND month = p_month
    RETURNING * INTO v_row;

  INSERT INTO public.email_campaign_audit (owner_id, action, details)
    VALUES (
      p_owner_id,
      'quota_confirmed',
      jsonb_build_object(
        'month', p_month,
        'used', v_row.used,
        'limit', v_row.monthly_limit
      )
    );

  RETURN jsonb_build_object(
    'confirmed', true,
    'used', v_row.used,
    'limit', v_row.monthly_limit
  );
END;
$$;

REVOKE ALL ON FUNCTION public.confirm_email_monthly_quota(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.confirm_email_monthly_quota(uuid, text)
  TO authenticated, service_role;

COMMIT;
