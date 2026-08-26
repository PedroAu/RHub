-- =============================================================================
-- Migration 0028 — EMAIL-9: operational alerts and observability support
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_operational_alert (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(), owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('quota', 'bounce', 'complaint', 'failure', 'pilot')), severity text NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 500), details jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'), created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_operational_alert_owner_created_idx ON public.email_operational_alert (owner_id, created_at DESC);
ALTER TABLE public.email_operational_alert ENABLE ROW LEVEL SECURITY; ALTER TABLE public.email_operational_alert FORCE ROW LEVEL SECURITY;
CREATE POLICY email_operational_alert_owner_select ON public.email_operational_alert FOR SELECT TO authenticated USING (owner_id = auth.uid() AND public.is_gestor_interno());
GRANT SELECT ON TABLE public.email_operational_alert TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_operational_alert TO service_role;

COMMIT;
