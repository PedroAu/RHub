-- =============================================================================
-- Migration 0017 — Epic 5.3.1: proposta comercial automática
-- Source: docs/stories/5.3.1.proposta-comercial-automatica.story.md
-- =============================================================================

BEGIN;

DO $$
BEGIN
  IF to_regtype('public.commercial_proposal_status') IS NULL THEN
    CREATE TYPE public.commercial_proposal_status AS ENUM
      ('generating', 'draft', 'released', 'failed');
  END IF;

  IF to_regtype('public.document_template_status') IS NULL THEN
    CREATE TYPE public.document_template_status AS ENUM ('active', 'retired');
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS public.document_issuer_profile (
  singleton_key       boolean PRIMARY KEY DEFAULT true CHECK (singleton_key),
  legal_name          text NOT NULL CHECK (length(btrim(legal_name)) BETWEEN 1 AND 255),
  tax_document        text NOT NULL CHECK (length(regexp_replace(tax_document, '\\D', '', 'g')) BETWEEN 11 AND 14),
  email               text NOT NULL CHECK (position('@' IN email) > 1),
  phone               text,
  address             jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(address) = 'object'),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  updated_by          uuid REFERENCES auth.users (id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.document_template_version (
  id                  uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  code                text NOT NULL CHECK (length(btrim(code)) BETWEEN 1 AND 120),
  version             integer NOT NULL CHECK (version > 0),
  status              public.document_template_status NOT NULL DEFAULT 'active',
  definition          jsonb NOT NULL CHECK (jsonb_typeof(definition) = 'object'),
  definition_sha256   char(64) NOT NULL CHECK (definition_sha256 ~ '^[0-9a-f]{64}$'),
  created_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (code, version)
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_document_template_active
  ON public.document_template_version (code)
  WHERE status = 'active';

CREATE SEQUENCE IF NOT EXISTS public.commercial_proposal_number_seq;

CREATE TABLE IF NOT EXISTS public.commercial_proposal (
  id                  uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  venda_id            uuid NOT NULL REFERENCES public.venda (id) ON DELETE CASCADE,
  template_version_id uuid NOT NULL REFERENCES public.document_template_version (id) ON DELETE RESTRICT,
  public_identifier   text NOT NULL UNIQUE,
  revision            integer NOT NULL CHECK (revision > 0),
  status              public.commercial_proposal_status NOT NULL DEFAULT 'generating',
  issue_date          date NOT NULL,
  valid_until         date NOT NULL,
  scope               text NOT NULL CHECK (length(btrim(scope)) BETWEEN 1 AND 8000),
  commercial_terms    text NOT NULL CHECK (length(btrim(commercial_terms)) BETWEEN 1 AND 8000),
  payload_snapshot    jsonb CHECK (payload_snapshot IS NULL OR jsonb_typeof(payload_snapshot) = 'object'),
  storage_path        text UNIQUE,
  pdf_sha256          char(64) CHECK (pdf_sha256 IS NULL OR pdf_sha256 ~ '^[0-9a-f]{64}$'),
  pdf_size            bigint CHECK (pdf_size IS NULL OR pdf_size > 0),
  generated_by        uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  released_by         uuid REFERENCES auth.users (id) ON DELETE RESTRICT,
  created_at          timestamptz NOT NULL DEFAULT now(),
  finalized_at        timestamptz,
  released_at         timestamptz,
  failure_code        text CHECK (failure_code IS NULL OR length(failure_code) <= 120),
  CONSTRAINT commercial_proposal_validity_check CHECK (valid_until >= issue_date),
  CONSTRAINT commercial_proposal_revision_unique UNIQUE (venda_id, revision),
  CONSTRAINT commercial_proposal_state_check CHECK (
    (status = 'generating' AND payload_snapshot IS NULL AND storage_path IS NULL AND pdf_sha256 IS NULL AND pdf_size IS NULL AND finalized_at IS NULL AND released_at IS NULL AND released_by IS NULL AND failure_code IS NULL)
    OR
    (status = 'draft' AND payload_snapshot IS NOT NULL AND storage_path IS NOT NULL AND pdf_sha256 IS NOT NULL AND pdf_size IS NOT NULL AND finalized_at IS NOT NULL AND released_at IS NULL AND released_by IS NULL AND failure_code IS NULL)
    OR
    (status = 'released' AND payload_snapshot IS NOT NULL AND storage_path IS NOT NULL AND pdf_sha256 IS NOT NULL AND pdf_size IS NOT NULL AND finalized_at IS NOT NULL AND released_at IS NOT NULL AND released_by IS NOT NULL AND failure_code IS NULL)
    OR
    (status = 'failed' AND released_at IS NULL AND released_by IS NULL AND failure_code IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_commercial_proposal_venda_history
  ON public.commercial_proposal (venda_id, revision DESC);
CREATE INDEX IF NOT EXISTS idx_commercial_proposal_created_at
  ON public.commercial_proposal (created_at DESC, id DESC);

CREATE TABLE IF NOT EXISTS public.commercial_proposal_event (
  id                  bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  proposal_id         uuid NOT NULL REFERENCES public.commercial_proposal (id) ON DELETE CASCADE,
  from_status         public.commercial_proposal_status,
  to_status           public.commercial_proposal_status NOT NULL,
  actor_id            uuid NOT NULL REFERENCES auth.users (id) ON DELETE RESTRICT,
  occurred_at         timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_commercial_proposal_event_proposal
  ON public.commercial_proposal_event (proposal_id, occurred_at, id);

CREATE OR REPLACE FUNCTION public.normalize_document_issuer_profile()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.legal_name := btrim(NEW.legal_name);
  NEW.tax_document := regexp_replace(NEW.tax_document, '\\D', '', 'g');
  NEW.email := lower(btrim(NEW.email));
  NEW.phone := NULLIF(btrim(NEW.phone), '');
  NEW.updated_at := now();
  NEW.updated_by := COALESCE(auth.uid(), NEW.updated_by, CASE WHEN TG_OP = 'UPDATE' THEN OLD.updated_by ELSE NULL END);
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_normalize_document_issuer_profile ON public.document_issuer_profile;
CREATE TRIGGER trg_normalize_document_issuer_profile
  BEFORE INSERT OR UPDATE ON public.document_issuer_profile
  FOR EACH ROW EXECUTE FUNCTION public.normalize_document_issuer_profile();

CREATE OR REPLACE FUNCTION public.prevent_document_template_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'UPDATE'
    AND OLD.status = 'active'
    AND NEW.status = 'retired'
    AND (to_jsonb(OLD) - 'status') = (to_jsonb(NEW) - 'status')
  THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'document_template_version_is_immutable' USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS trg_document_template_immutable ON public.document_template_version;
CREATE TRIGGER trg_document_template_immutable
  BEFORE UPDATE OR DELETE ON public.document_template_version
  FOR EACH ROW EXECUTE FUNCTION public.prevent_document_template_mutation();

CREATE OR REPLACE FUNCTION public.protect_commercial_proposal()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_setting('app.lgpd_purge', true) = 'on' THEN
      RETURN OLD;
    END IF;
    IF OLD.status = 'released' THEN
      RAISE EXCEPTION 'released_commercial_proposal_is_immutable' USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;

  IF OLD.status = 'released' THEN
    RAISE EXCEPTION 'released_commercial_proposal_is_immutable' USING ERRCODE = '55000';
  END IF;

  IF OLD.venda_id IS DISTINCT FROM NEW.venda_id
    OR OLD.template_version_id IS DISTINCT FROM NEW.template_version_id
    OR OLD.public_identifier IS DISTINCT FROM NEW.public_identifier
    OR OLD.revision IS DISTINCT FROM NEW.revision
    OR OLD.issue_date IS DISTINCT FROM NEW.issue_date
    OR OLD.valid_until IS DISTINCT FROM NEW.valid_until
    OR OLD.scope IS DISTINCT FROM NEW.scope
    OR OLD.commercial_terms IS DISTINCT FROM NEW.commercial_terms
    OR OLD.generated_by IS DISTINCT FROM NEW.generated_by
    OR OLD.created_at IS DISTINCT FROM NEW.created_at
  THEN
    RAISE EXCEPTION 'commercial_proposal_core_is_immutable' USING ERRCODE = '55000';
  END IF;

  IF OLD.status = 'draft' AND NEW.status <> 'released' THEN
    RAISE EXCEPTION 'invalid_commercial_proposal_transition' USING ERRCODE = '23514';
  END IF;

  IF OLD.status = 'generating' AND NEW.status NOT IN ('draft', 'failed') THEN
    RAISE EXCEPTION 'invalid_commercial_proposal_transition' USING ERRCODE = '23514';
  END IF;

  IF OLD.status = 'failed' THEN
    RAISE EXCEPTION 'failed_commercial_proposal_is_final' USING ERRCODE = '55000';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_commercial_proposal ON public.commercial_proposal;
CREATE TRIGGER trg_protect_commercial_proposal
  BEFORE UPDATE OR DELETE ON public.commercial_proposal
  FOR EACH ROW EXECUTE FUNCTION public.protect_commercial_proposal();

CREATE OR REPLACE FUNCTION public.commercial_proposal_event_append_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('app.lgpd_purge', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'commercial_proposal_event_is_append_only' USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS trg_commercial_proposal_event_append_only ON public.commercial_proposal_event;
CREATE TRIGGER trg_commercial_proposal_event_append_only
  BEFORE UPDATE OR DELETE ON public.commercial_proposal_event
  FOR EACH ROW EXECUTE FUNCTION public.commercial_proposal_event_append_only();

CREATE OR REPLACE FUNCTION public.record_commercial_proposal_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO public.commercial_proposal_event (proposal_id, from_status, to_status, actor_id)
    VALUES (
      NEW.id,
      CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE OLD.status END,
      NEW.status,
      COALESCE(NEW.released_by, NEW.generated_by)
    );
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_record_commercial_proposal_event ON public.commercial_proposal;
CREATE TRIGGER trg_record_commercial_proposal_event
  AFTER INSERT OR UPDATE OF status ON public.commercial_proposal
  FOR EACH ROW EXECUTE FUNCTION public.record_commercial_proposal_event();

CREATE OR REPLACE FUNCTION public.prepare_commercial_proposal(
  p_venda_id uuid,
  p_issue_date date,
  p_valid_until date,
  p_scope text,
  p_commercial_terms text
)
RETURNS public.commercial_proposal
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_template public.document_template_version;
  v_revision integer;
  v_sequence bigint;
  v_row public.commercial_proposal;
BEGIN
  IF v_actor IS NULL OR NOT public.is_gestor_interno() THEN
    RAISE EXCEPTION 'commercial_proposal_forbidden' USING ERRCODE = '42501';
  END IF;
  IF p_valid_until < p_issue_date THEN
    RAISE EXCEPTION 'commercial_proposal_invalid_validity' USING ERRCODE = '23514';
  END IF;
  IF length(btrim(p_scope)) = 0 OR length(btrim(p_commercial_terms)) = 0 THEN
    RAISE EXCEPTION 'commercial_proposal_required_text_missing' USING ERRCODE = '23514';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM public.venda WHERE id = p_venda_id) THEN
    RAISE EXCEPTION 'commercial_proposal_sale_not_found' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO STRICT v_template
  FROM public.document_template_version
  WHERE code = 'proposta-comercial-adaptativa' AND status = 'active';

  PERFORM pg_advisory_xact_lock(hashtextextended('commercial-proposal:' || p_venda_id::text, 0));
  SELECT COALESCE(max(revision), 0) + 1 INTO v_revision
  FROM public.commercial_proposal WHERE venda_id = p_venda_id;
  v_sequence := nextval('public.commercial_proposal_number_seq');

  INSERT INTO public.commercial_proposal (
    venda_id, template_version_id, public_identifier, revision, status,
    issue_date, valid_until, scope, commercial_terms, generated_by
  ) VALUES (
    p_venda_id,
    v_template.id,
    format('PROP-%s-%s-R%s', to_char(p_issue_date, 'YYYY'), lpad(v_sequence::text, 6, '0'), lpad(v_revision::text, 2, '0')),
    v_revision,
    'generating',
    p_issue_date,
    p_valid_until,
    btrim(p_scope),
    btrim(p_commercial_terms),
    v_actor
  ) RETURNING * INTO v_row;
  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.finalize_commercial_proposal(
  p_proposal_id uuid,
  p_payload_snapshot jsonb,
  p_storage_path text,
  p_pdf_sha256 char(64),
  p_pdf_size bigint
)
RETURNS public.commercial_proposal
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.commercial_proposal;
  v_expected_storage_path text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_gestor_interno() THEN
    RAISE EXCEPTION 'commercial_proposal_forbidden' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_row
  FROM public.commercial_proposal
  WHERE id = p_proposal_id AND status = 'generating' AND generated_by = auth.uid()
  FOR UPDATE;

  IF v_row.id IS NULL THEN
    RAISE EXCEPTION 'commercial_proposal_not_generating' USING ERRCODE = '55000';
  END IF;
  v_expected_storage_path := format('generated/proposals/%s/%s.pdf', v_row.venda_id, v_row.id);

  IF jsonb_typeof(p_payload_snapshot) <> 'object' OR p_pdf_size <= 0
    OR p_pdf_sha256 !~ '^[0-9a-f]{64}$'
    OR btrim(p_storage_path) IS DISTINCT FROM v_expected_storage_path
    OR p_payload_snapshot->>'identifier' IS DISTINCT FROM v_row.public_identifier
    OR p_payload_snapshot->>'revision' IS DISTINCT FROM v_row.revision::text
    OR p_payload_snapshot->>'issue_date' IS DISTINCT FROM v_row.issue_date::text
    OR p_payload_snapshot->>'valid_until' IS DISTINCT FROM v_row.valid_until::text
    OR p_payload_snapshot->>'scope' IS DISTINCT FROM v_row.scope
    OR p_payload_snapshot->>'commercial_terms' IS DISTINCT FROM v_row.commercial_terms
  THEN
    RAISE EXCEPTION 'commercial_proposal_finalize_invalid' USING ERRCODE = '23514';
  END IF;

  UPDATE public.commercial_proposal
  SET payload_snapshot = p_payload_snapshot,
      storage_path = btrim(p_storage_path),
      pdf_sha256 = p_pdf_sha256,
      pdf_size = p_pdf_size,
      finalized_at = now(),
      status = 'draft'
  WHERE id = v_row.id AND status = 'generating' AND generated_by = auth.uid()
  RETURNING * INTO v_row;
  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION public.fail_commercial_proposal(
  p_proposal_id uuid,
  p_failure_code text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_gestor_interno() THEN
    RAISE EXCEPTION 'commercial_proposal_forbidden' USING ERRCODE = '42501';
  END IF;
  UPDATE public.commercial_proposal
  SET status = 'failed', failure_code = left(btrim(p_failure_code), 120)
  WHERE id = p_proposal_id AND status = 'generating' AND generated_by = auth.uid();
END;
$$;

CREATE OR REPLACE FUNCTION public.release_commercial_proposal(
  p_proposal_id uuid,
  p_expected_sha256 char(64)
)
RETURNS public.commercial_proposal
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_row public.commercial_proposal;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_gestor_interno() THEN
    RAISE EXCEPTION 'commercial_proposal_forbidden' USING ERRCODE = '42501';
  END IF;
  UPDATE public.commercial_proposal
  SET status = 'released', released_by = auth.uid(), released_at = now()
  WHERE id = p_proposal_id AND status = 'draft' AND pdf_sha256 = p_expected_sha256
  RETURNING * INTO v_row;
  IF v_row.id IS NULL THEN
    -- Do not use SQLSTATE 40001 here: PostgREST/clients may retry serialization
    -- failures, while a stale review hash is a deterministic business conflict.
    RAISE EXCEPTION 'commercial_proposal_release_conflict' USING ERRCODE = 'P0001';
  END IF;
  RETURN v_row;
END;
$$;

ALTER TABLE public.document_issuer_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_issuer_profile FORCE ROW LEVEL SECURITY;
ALTER TABLE public.document_template_version ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_template_version FORCE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_proposal ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_proposal FORCE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_proposal_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.commercial_proposal_event FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS issuer_profile_manager_all ON public.document_issuer_profile;
CREATE POLICY issuer_profile_manager_all ON public.document_issuer_profile
  FOR ALL TO authenticated USING (public.is_gestor_interno()) WITH CHECK (public.is_gestor_interno());
DROP POLICY IF EXISTS template_manager_read ON public.document_template_version;
CREATE POLICY template_manager_read ON public.document_template_version
  FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS commercial_proposal_manager_all ON public.commercial_proposal;
DROP POLICY IF EXISTS commercial_proposal_manager_read ON public.commercial_proposal;
CREATE POLICY commercial_proposal_manager_read ON public.commercial_proposal
  FOR SELECT TO authenticated USING (public.is_gestor_interno());
DROP POLICY IF EXISTS commercial_proposal_event_manager_read ON public.commercial_proposal_event;
CREATE POLICY commercial_proposal_event_manager_read ON public.commercial_proposal_event
  FOR SELECT TO authenticated USING (public.is_gestor_interno());

REVOKE ALL ON TABLE public.document_issuer_profile FROM anon;
REVOKE ALL ON TABLE public.document_template_version FROM anon;
REVOKE ALL ON TABLE public.commercial_proposal FROM anon;
REVOKE ALL ON TABLE public.commercial_proposal_event FROM anon;
REVOKE ALL ON TABLE public.commercial_proposal FROM authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.document_issuer_profile TO authenticated;
GRANT SELECT ON TABLE public.document_template_version TO authenticated;
GRANT SELECT ON TABLE public.commercial_proposal TO authenticated;
GRANT SELECT ON TABLE public.commercial_proposal_event TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.document_issuer_profile TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.document_template_version TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.commercial_proposal TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.commercial_proposal_event TO service_role;
REVOKE ALL ON SEQUENCE public.commercial_proposal_number_seq FROM anon, authenticated;
GRANT USAGE, SELECT ON SEQUENCE public.commercial_proposal_number_seq TO service_role;
GRANT EXECUTE ON FUNCTION public.prepare_commercial_proposal(uuid,date,date,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.finalize_commercial_proposal(uuid,jsonb,text,char,bigint) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fail_commercial_proposal(uuid,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_commercial_proposal(uuid,char) TO authenticated;
REVOKE ALL ON FUNCTION public.prepare_commercial_proposal(uuid,date,date,text,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.finalize_commercial_proposal(uuid,jsonb,text,char,bigint) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.fail_commercial_proposal(uuid,text) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.release_commercial_proposal(uuid,char) FROM PUBLIC, anon;

INSERT INTO public.document_template_version (code, version, status, definition, definition_sha256)
VALUES (
  'proposta-comercial-adaptativa',
  1,
  'active',
  '{"schema_version":1,"paper":"A4","locale":"pt-BR","sections":["header","client","scope","items","delivery","terms","validity"]}'::jsonb,
  encode(extensions.digest(convert_to('{"schema_version":1,"paper":"A4","locale":"pt-BR","sections":["header","client","scope","items","delivery","terms","validity"]}', 'UTF8'), 'sha256'), 'hex')
)
ON CONFLICT (code, version) DO NOTHING;

COMMIT;
