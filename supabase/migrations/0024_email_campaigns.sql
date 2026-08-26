-- =============================================================================
-- Migration 0024 — EMAIL-5: campaigns, recipient snapshots and monthly quota
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_campaign (
  id                    uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id              uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name                  text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 160),
  template_id           uuid NOT NULL REFERENCES public.email_template (id) ON DELETE RESTRICT,
  template_version_id   uuid NOT NULL REFERENCES public.email_template_version (id) ON DELETE RESTRICT,
  subject               text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 1 AND 998),
  status                text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'scheduled', 'queued', 'running', 'cancelled', 'completed')),
  scheduled_at          timestamptz,
  audience_snapshot     jsonb NOT NULL CHECK (jsonb_typeof(audience_snapshot) = 'array'),
  content_snapshot      jsonb NOT NULL CHECK (jsonb_typeof(content_snapshot) = 'object'),
  test_audience_confirmed boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.email_campaign_recipient (
  id          uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.email_campaign (id) ON DELETE CASCADE,
  contact_id  uuid NOT NULL REFERENCES public.email_contact (id) ON DELETE RESTRICT,
  status      text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'delivered', 'bounced', 'complaint', 'unsubscribed', 'failed')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_campaign_recipient_unique UNIQUE (campaign_id, contact_id)
);

CREATE TABLE IF NOT EXISTS public.email_monthly_quota (
  owner_id   uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  month      text NOT NULL CHECK (month ~ '^[0-9]{4}-[0-9]{2}$'),
  used       integer NOT NULL DEFAULT 0 CHECK (used >= 0),
  monthly_limit integer NOT NULL DEFAULT 15000 CHECK (monthly_limit > 0),
  alerted_at timestamptz,
  confirmed_at timestamptz,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (owner_id, month)
);

CREATE TABLE IF NOT EXISTS public.email_campaign_audit (
  id          uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id    uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  campaign_id uuid REFERENCES public.email_campaign (id) ON DELETE SET NULL,
  action      text NOT NULL CHECK (action IN ('created', 'cancelled', 'duplicated', 'dry_run', 'test_audience', 'quota_blocked', 'quota_confirmed')),
  details     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_campaign_owner_status_idx ON public.email_campaign (owner_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS email_campaign_recipient_status_idx ON public.email_campaign_recipient (campaign_id, status);

DROP TRIGGER IF EXISTS trg_email_campaign_updated_at ON public.email_campaign;
CREATE TRIGGER trg_email_campaign_updated_at BEFORE UPDATE ON public.email_campaign FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_email_campaign_recipient_updated_at ON public.email_campaign_recipient;
CREATE TRIGGER trg_email_campaign_recipient_updated_at BEFORE UPDATE ON public.email_campaign_recipient FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.reserve_email_monthly_quota(p_owner_id uuid, p_month text, p_requested integer)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_row public.email_monthly_quota;
BEGIN
  IF p_owner_id IS NULL OR p_requested IS NULL OR p_requested < 0 THEN RAISE EXCEPTION 'quota_input_invalid' USING ERRCODE = '22023'; END IF;
  INSERT INTO public.email_monthly_quota (owner_id, month) VALUES (p_owner_id, p_month) ON CONFLICT DO NOTHING;
  SELECT * INTO v_row FROM public.email_monthly_quota WHERE owner_id = p_owner_id AND month = p_month FOR UPDATE;
  IF v_row.used + p_requested > v_row.monthly_limit THEN
    UPDATE public.email_monthly_quota SET alerted_at = COALESCE(alerted_at, now()), updated_at = now() WHERE owner_id = p_owner_id AND month = p_month;
    RETURN jsonb_build_object('allowed', false, 'used', v_row.used, 'limit', v_row.monthly_limit);
  END IF;
  UPDATE public.email_monthly_quota SET used = used + p_requested, updated_at = now() WHERE owner_id = p_owner_id AND month = p_month RETURNING * INTO v_row;
  RETURN jsonb_build_object('allowed', true, 'used', v_row.used, 'limit', v_row.monthly_limit);
END; $$;

ALTER TABLE public.email_campaign ENABLE ROW LEVEL SECURITY; ALTER TABLE public.email_campaign FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_campaign_recipient ENABLE ROW LEVEL SECURITY; ALTER TABLE public.email_campaign_recipient FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_monthly_quota ENABLE ROW LEVEL SECURITY; ALTER TABLE public.email_monthly_quota FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_campaign_audit ENABLE ROW LEVEL SECURITY; ALTER TABLE public.email_campaign_audit FORCE ROW LEVEL SECURITY;

CREATE POLICY email_campaign_owner_all ON public.email_campaign FOR ALL TO authenticated USING (owner_id = auth.uid() AND public.is_gestor_interno()) WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());
CREATE POLICY email_campaign_recipient_owner_all ON public.email_campaign_recipient FOR ALL TO authenticated USING (EXISTS (SELECT 1 FROM public.email_campaign c WHERE c.id = campaign_id AND c.owner_id = auth.uid() AND public.is_gestor_interno())) WITH CHECK (EXISTS (SELECT 1 FROM public.email_campaign c WHERE c.id = campaign_id AND c.owner_id = auth.uid() AND public.is_gestor_interno()));
CREATE POLICY email_monthly_quota_owner_select ON public.email_monthly_quota FOR SELECT TO authenticated USING (owner_id = auth.uid() AND public.is_gestor_interno());
CREATE POLICY email_campaign_audit_owner_select ON public.email_campaign_audit FOR SELECT TO authenticated USING (owner_id = auth.uid() AND public.is_gestor_interno());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_campaign, public.email_campaign_recipient TO authenticated;
GRANT SELECT ON TABLE public.email_monthly_quota, public.email_campaign_audit TO authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_email_monthly_quota(uuid, text, integer) TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_campaign, public.email_campaign_recipient, public.email_monthly_quota, public.email_campaign_audit TO service_role;

COMMIT;
