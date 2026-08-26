-- EMAIL hardening: authenticated callers may reserve quota only for themselves.

BEGIN;

CREATE OR REPLACE FUNCTION public.reserve_email_monthly_quota(p_owner_id uuid, p_month text, p_requested integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_row public.email_monthly_quota;
BEGIN
  IF auth.role() <> 'service_role' AND (auth.uid() IS NULL OR p_owner_id <> auth.uid()) THEN
    RAISE EXCEPTION 'quota_owner_mismatch' USING ERRCODE = '42501';
  END IF;
  IF p_owner_id IS NULL OR p_requested IS NULL OR p_requested < 0 THEN
    RAISE EXCEPTION 'quota_input_invalid' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.email_monthly_quota (owner_id, month)
    VALUES (p_owner_id, p_month) ON CONFLICT DO NOTHING;
  SELECT * INTO v_row FROM public.email_monthly_quota
    WHERE owner_id = p_owner_id AND month = p_month FOR UPDATE;
  IF v_row.used + p_requested > v_row.monthly_limit THEN
    UPDATE public.email_monthly_quota
      SET alerted_at = COALESCE(alerted_at, now()), updated_at = now()
      WHERE owner_id = p_owner_id AND month = p_month;
    RETURN jsonb_build_object('allowed', false, 'used', v_row.used, 'limit', v_row.monthly_limit);
  END IF;
  UPDATE public.email_monthly_quota
    SET used = used + p_requested, updated_at = now()
    WHERE owner_id = p_owner_id AND month = p_month RETURNING * INTO v_row;
  RETURN jsonb_build_object('allowed', true, 'used', v_row.used, 'limit', v_row.monthly_limit);
END; $$;

COMMIT;
