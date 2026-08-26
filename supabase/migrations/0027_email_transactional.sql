-- =============================================================================
-- Migration 0027 — EMAIL-8: authenticated transactional requests/idempotency
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_transactional_request (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(), owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (char_length(btrim(event_type)) BETWEEN 1 AND 120), recipient text NOT NULL,
  template_version_id uuid NOT NULL REFERENCES public.email_template_version (id) ON DELETE RESTRICT, variables jsonb NOT NULL DEFAULT '{}'::jsonb,
  idempotency_key text NOT NULL CHECK (char_length(btrim(idempotency_key)) BETWEEN 8 AND 200), status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'sent', 'failed')),
  delivery_id uuid REFERENCES public.email_delivery (id) ON DELETE SET NULL, accepted_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_transactional_idempotency_unique UNIQUE (owner_id, idempotency_key),
  CONSTRAINT email_transactional_recipient_valid CHECK (recipient ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')
);
CREATE INDEX IF NOT EXISTS email_transactional_owner_status_idx ON public.email_transactional_request (owner_id, status, accepted_at DESC);
CREATE TRIGGER trg_email_transactional_updated_at BEFORE UPDATE ON public.email_transactional_request FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
ALTER TABLE public.email_transactional_request ENABLE ROW LEVEL SECURITY; ALTER TABLE public.email_transactional_request FORCE ROW LEVEL SECURITY;
CREATE POLICY email_transactional_owner_all ON public.email_transactional_request FOR ALL TO authenticated USING (owner_id = auth.uid() AND public.is_gestor_interno()) WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());
GRANT SELECT, INSERT, UPDATE ON TABLE public.email_transactional_request TO authenticated, service_role;

COMMIT;
