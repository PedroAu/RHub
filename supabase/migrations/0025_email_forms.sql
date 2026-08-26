-- =============================================================================
-- Migration 0025 — EMAIL-6: public embedded forms
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_form (
  id               uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id         uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name             text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 160),
  form_key         text NOT NULL UNIQUE CHECK (form_key ~ '^[A-Za-z0-9_-]{20,}$'),
  fields           jsonb NOT NULL CHECK (jsonb_typeof(fields) = 'array'),
  origin           text NOT NULL CHECK (char_length(btrim(origin)) BETWEEN 1 AND 100),
  consent_required boolean NOT NULL DEFAULT true,
  allow_update     boolean NOT NULL DEFAULT false,
  active           boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_form_owner_idx ON public.email_form (owner_id, active, created_at DESC);
DROP TRIGGER IF EXISTS trg_email_form_updated_at ON public.email_form;
CREATE TRIGGER trg_email_form_updated_at BEFORE UPDATE ON public.email_form FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.email_form ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_form FORCE ROW LEVEL SECURITY;
CREATE POLICY email_form_owner_all ON public.email_form FOR ALL TO authenticated USING (owner_id = auth.uid() AND public.is_gestor_interno()) WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_form TO authenticated, service_role;

COMMIT;
