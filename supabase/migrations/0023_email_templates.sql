-- =============================================================================
-- Migration 0023 — EMAIL-4: visual template documents and immutable versions
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_template (
  id                 uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id           uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name               text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 160),
  status             text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  current_version_id uuid,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_template_owner_name_unique UNIQUE (owner_id, name)
);

CREATE TABLE IF NOT EXISTS public.email_template_version (
  id          uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  template_id uuid NOT NULL REFERENCES public.email_template (id) ON DELETE CASCADE,
  owner_id    uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  version     integer NOT NULL CHECK (version > 0),
  status      text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  document    jsonb NOT NULL CHECK (jsonb_typeof(document) = 'object'),
  html        text NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_template_version_unique UNIQUE (template_id, version)
);

ALTER TABLE public.email_template
  ADD CONSTRAINT email_template_current_version_fk
  FOREIGN KEY (current_version_id) REFERENCES public.email_template_version (id)
  ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS email_template_owner_updated_idx
  ON public.email_template (owner_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS email_template_version_template_idx
  ON public.email_template_version (template_id, version DESC);

DROP TRIGGER IF EXISTS trg_email_template_updated_at ON public.email_template;
CREATE TRIGGER trg_email_template_updated_at
  BEFORE UPDATE ON public.email_template
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE OR REPLACE FUNCTION public.prevent_published_template_version_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND OLD.status = 'published' THEN
    RAISE EXCEPTION 'published_template_version_immutable' USING ERRCODE = '55000';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status = 'published'
     AND (NEW.document IS DISTINCT FROM OLD.document OR NEW.html IS DISTINCT FROM OLD.html
       OR NEW.version IS DISTINCT FROM OLD.version OR NEW.template_id IS DISTINCT FROM OLD.template_id) THEN
    RAISE EXCEPTION 'published_template_version_immutable' USING ERRCODE = '55000';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

DROP TRIGGER IF EXISTS trg_email_template_version_immutable ON public.email_template_version;
CREATE TRIGGER trg_email_template_version_immutable
  BEFORE UPDATE OR DELETE ON public.email_template_version
  FOR EACH ROW EXECUTE FUNCTION public.prevent_published_template_version_mutation();

ALTER TABLE public.email_template ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_template FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_template_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_template_version FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_template_owner_all ON public.email_template;
CREATE POLICY email_template_owner_all ON public.email_template
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno())
  WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());
DROP POLICY IF EXISTS email_template_version_owner_all ON public.email_template_version;
CREATE POLICY email_template_version_owner_all ON public.email_template_version
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno())
  WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_template, public.email_template_version TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_template, public.email_template_version TO service_role;

COMMIT;
