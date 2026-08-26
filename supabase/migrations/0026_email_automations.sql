-- =============================================================================
-- Migration 0026 — EMAIL-7: closed automation catalog and idempotent runs
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_automation (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(), owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 160), trigger text NOT NULL CHECK (trigger IN ('new_contact', 'tag_added', 'scheduled_date')),
  steps jsonb NOT NULL CHECK (jsonb_typeof(steps) = 'array'), lifecycle text NOT NULL DEFAULT 'draft' CHECK (lifecycle IN ('draft', 'active', 'paused', 'ended')),
  goal text, exit_condition jsonb NOT NULL DEFAULT '{}'::jsonb, reentry_policy text NOT NULL DEFAULT 'deny' CHECK (reentry_policy IN ('allow', 'deny')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS public.email_automation_run (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(), owner_id uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  automation_id uuid NOT NULL REFERENCES public.email_automation (id) ON DELETE CASCADE, contact_id uuid NOT NULL REFERENCES public.email_contact (id) ON DELETE CASCADE,
  trigger_key text NOT NULL, status text NOT NULL CHECK (status IN ('running', 'waiting', 'completed', 'exited', 'failed')), current_step integer NOT NULL DEFAULT 0 CHECK (current_step >= 0),
  next_run_at timestamptz, timeline jsonb NOT NULL DEFAULT '[]'::jsonb, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_automation_run_idempotent UNIQUE (automation_id, contact_id, trigger_key)
);
CREATE INDEX IF NOT EXISTS email_automation_owner_lifecycle_idx ON public.email_automation (owner_id, lifecycle);
CREATE INDEX IF NOT EXISTS email_automation_run_due_idx ON public.email_automation_run (status, next_run_at);
CREATE TRIGGER trg_email_automation_updated_at BEFORE UPDATE ON public.email_automation FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TRIGGER trg_email_automation_run_updated_at BEFORE UPDATE ON public.email_automation_run FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
ALTER TABLE public.email_automation ENABLE ROW LEVEL SECURITY; ALTER TABLE public.email_automation FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_automation_run ENABLE ROW LEVEL SECURITY; ALTER TABLE public.email_automation_run FORCE ROW LEVEL SECURITY;
CREATE POLICY email_automation_owner_all ON public.email_automation FOR ALL TO authenticated USING (owner_id = auth.uid() AND public.is_gestor_interno()) WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());
CREATE POLICY email_automation_run_owner_all ON public.email_automation_run FOR ALL TO authenticated USING (owner_id = auth.uid() AND public.is_gestor_interno()) WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_automation, public.email_automation_run TO authenticated, service_role;

COMMIT;
