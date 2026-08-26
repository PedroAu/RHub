-- =============================================================================
-- Migration 0020 — EMAIL-2: contact/audience foundation
-- Scope: private single-operator email module, contacts and deterministic
-- audience metadata. Transport/campaign tables are owned by later stories.
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_contact (
  id                 uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id           uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  email              text NOT NULL,
  email_normalized   text NOT NULL,
  full_name          text,
  status             text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'unsubscribed', 'bounced', 'complained', 'suppressed', 'archived')),
  origin             text NOT NULL CHECK (char_length(btrim(origin)) BETWEEN 1 AND 100),
  consent            jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(consent) = 'object'),
  custom_fields      jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(custom_fields) = 'object'),
  preferences        jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(preferences) = 'object'),
  frequency_cap      integer CHECK (frequency_cap IS NULL OR frequency_cap > 0),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  deleted_at         timestamptz,
  CONSTRAINT email_contact_email_valid CHECK (email_normalized ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  CONSTRAINT email_contact_owner_email_unique UNIQUE (owner_id, email_normalized)
);

CREATE TABLE IF NOT EXISTS public.email_list (
  id         uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id   uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_list_owner_name_unique UNIQUE (owner_id, name)
);

CREATE TABLE IF NOT EXISTS public.email_tag (
  id         uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id   uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 80),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_tag_owner_name_unique UNIQUE (owner_id, name)
);

CREATE TABLE IF NOT EXISTS public.email_contact_list (
  contact_id uuid NOT NULL REFERENCES public.email_contact (id) ON DELETE CASCADE,
  list_id    uuid NOT NULL REFERENCES public.email_list (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contact_id, list_id)
);

CREATE TABLE IF NOT EXISTS public.email_contact_tag (
  contact_id uuid NOT NULL REFERENCES public.email_contact (id) ON DELETE CASCADE,
  tag_id     uuid NOT NULL REFERENCES public.email_tag (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (contact_id, tag_id)
);

CREATE TABLE IF NOT EXISTS public.email_dynamic_segment (
  id         uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id   uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  name       text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 1 AND 120),
  definition jsonb NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_dynamic_segment_owner_name_unique UNIQUE (owner_id, name)
);

CREATE TABLE IF NOT EXISTS public.email_contact_audit (
  id         uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id   uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  contact_id uuid,
  action     text NOT NULL CHECK (action IN ('created', 'updated', 'deleted', 'import_rejected')),
  details    jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(details) = 'object'),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_contact_owner_status_idx
  ON public.email_contact (owner_id, status) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS email_contact_owner_origin_idx
  ON public.email_contact (owner_id, origin) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS email_contact_custom_fields_gin_idx
  ON public.email_contact USING gin (custom_fields);
CREATE INDEX IF NOT EXISTS email_contact_preferences_gin_idx
  ON public.email_contact USING gin (preferences);
CREATE INDEX IF NOT EXISTS email_contact_list_list_idx
  ON public.email_contact_list (list_id, contact_id);
CREATE INDEX IF NOT EXISTS email_contact_tag_tag_idx
  ON public.email_contact_tag (tag_id, contact_id);
CREATE INDEX IF NOT EXISTS email_contact_audit_owner_created_idx
  ON public.email_contact_audit (owner_id, created_at DESC);

DROP TRIGGER IF EXISTS trg_email_contact_updated_at ON public.email_contact;
CREATE TRIGGER trg_email_contact_updated_at
  BEFORE UPDATE ON public.email_contact
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_email_list_updated_at ON public.email_list;
CREATE TRIGGER trg_email_list_updated_at
  BEFORE UPDATE ON public.email_list
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_email_tag_updated_at ON public.email_tag;
CREATE TRIGGER trg_email_tag_updated_at
  BEFORE UPDATE ON public.email_tag
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
DROP TRIGGER IF EXISTS trg_email_dynamic_segment_updated_at ON public.email_dynamic_segment;
CREATE TRIGGER trg_email_dynamic_segment_updated_at
  BEFORE UPDATE ON public.email_dynamic_segment
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.email_contact ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_contact FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_list FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_tag ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_tag FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_contact_list ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_contact_list FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_contact_tag ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_contact_tag FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_dynamic_segment ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_dynamic_segment FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_contact_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_contact_audit FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_contact_owner_all ON public.email_contact;
CREATE POLICY email_contact_owner_all ON public.email_contact
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno())
  WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());

DROP POLICY IF EXISTS email_list_owner_all ON public.email_list;
CREATE POLICY email_list_owner_all ON public.email_list
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno())
  WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());

DROP POLICY IF EXISTS email_tag_owner_all ON public.email_tag;
CREATE POLICY email_tag_owner_all ON public.email_tag
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno())
  WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());

DROP POLICY IF EXISTS email_dynamic_segment_owner_all ON public.email_dynamic_segment;
CREATE POLICY email_dynamic_segment_owner_all ON public.email_dynamic_segment
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno())
  WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());

DROP POLICY IF EXISTS email_contact_audit_owner_select ON public.email_contact_audit;
CREATE POLICY email_contact_audit_owner_select ON public.email_contact_audit
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno());

DROP POLICY IF EXISTS email_contact_list_owner_all ON public.email_contact_list;
CREATE POLICY email_contact_list_owner_all ON public.email_contact_list
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.email_contact c
    WHERE c.id = contact_id AND c.owner_id = auth.uid() AND public.is_gestor_interno()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.email_contact c
    JOIN public.email_list l ON l.id = list_id AND l.owner_id = auth.uid()
    WHERE c.id = contact_id AND c.owner_id = auth.uid() AND public.is_gestor_interno()
  ));

DROP POLICY IF EXISTS email_contact_tag_owner_all ON public.email_contact_tag;
CREATE POLICY email_contact_tag_owner_all ON public.email_contact_tag
  FOR ALL TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.email_contact c
    WHERE c.id = contact_id AND c.owner_id = auth.uid() AND public.is_gestor_interno()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.email_contact c
    JOIN public.email_tag t ON t.id = tag_id AND t.owner_id = auth.uid()
    WHERE c.id = contact_id AND c.owner_id = auth.uid() AND public.is_gestor_interno()
  ));

GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.email_contact,
  public.email_list,
  public.email_tag,
  public.email_contact_list,
  public.email_contact_tag,
  public.email_dynamic_segment
TO authenticated;
GRANT SELECT ON TABLE public.email_contact_audit TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.email_contact,
  public.email_list,
  public.email_tag,
  public.email_contact_list,
  public.email_contact_tag,
  public.email_dynamic_segment,
  public.email_contact_audit
TO service_role;

COMMIT;
