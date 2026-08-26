-- =============================================================================
-- Migration 0008 — Epic 6: ingestion, knowledge base and facts warehouse
-- Project: RHub v2.0
-- Source: docs/architecture/epic-6-schema-design.md and epic-6-rls-policies.md
-- =============================================================================
-- Additive and idempotent. Does not mutate the operational domain tables.
-- Pipeline writes run with service_role; authenticated users read through RLS/RPC.
-- =============================================================================

BEGIN;

CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;

CREATE SCHEMA IF NOT EXISTS private_ingestion;
CREATE SCHEMA IF NOT EXISTS knowledge;
CREATE SCHEMA IF NOT EXISTS warehouse;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'sensitivity') THEN
    CREATE TYPE private_ingestion.sensitivity AS ENUM ('internal', 'restricted', 'quarantined');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'extraction_policy') THEN
    CREATE TYPE private_ingestion.extraction_policy AS ENUM ('structured', 'text', 'ocr_candidate', 'metadata_only', 'blocked');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'run_mode') THEN
    CREATE TYPE private_ingestion.run_mode AS ENUM ('dry_run', 'publish');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'run_status') THEN
    CREATE TYPE private_ingestion.run_status AS ENUM ('planned', 'dry_run', 'running', 'completed', 'completed_with_errors', 'paused', 'quota_blocked', 'failed', 'cancelled');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'classification_status') THEN
    CREATE TYPE private_ingestion.classification_status AS ENUM ('discovered', 'classified', 'eligible', 'quarantined', 'excluded');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'version_lifecycle_status') THEN
    CREATE TYPE private_ingestion.version_lifecycle_status AS ENUM ('candidate', 'current', 'superseded', 'invalid');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'storage_state') THEN
    CREATE TYPE private_ingestion.storage_state AS ENUM ('on_hd', 'upload_reserved', 'uploaded', 'upload_failed', 'purged');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'extraction_status') THEN
    CREATE TYPE private_ingestion.extraction_status AS ENUM ('pending', 'running', 'succeeded', 'needs_ocr', 'unsupported', 'failed', 'quarantined');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'quota_decision') THEN
    CREATE TYPE private_ingestion.quota_decision AS ENUM ('allow', 'pause', 'quota_blocked', 'unknown');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'purge_target_type') THEN
    CREATE TYPE private_ingestion.purge_target_type AS ENUM ('document', 'version', 'fact', 'chunk', 'storage_object');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'purge_status') THEN
    CREATE TYPE private_ingestion.purge_status AS ENUM ('requested', 'approved', 'executing', 'completed', 'rejected', 'failed');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'purge_action') THEN
    CREATE TYPE private_ingestion.purge_action AS ENUM ('anonymized', 'deleted_content', 'storage_removed', 'audit_retained');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'knowledge'::regnamespace AND typname = 'publication_status') THEN
    CREATE TYPE knowledge.publication_status AS ENUM ('published', 'superseded', 'invalid');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'knowledge'::regnamespace AND typname = 'chunk_status') THEN
    CREATE TYPE knowledge.chunk_status AS ENUM ('ready', 'invalid', 'purged');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'knowledge'::regnamespace AND typname = 'execution_location') THEN
    CREATE TYPE knowledge.execution_location AS ENUM ('local', 'supabase');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'knowledge'::regnamespace AND typname = 'entity_type') THEN
    CREATE TYPE knowledge.entity_type AS ENUM ('cliente', 'venda', 'oferta', 'entrega', 'participante', 'outro');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'knowledge'::regnamespace AND typname = 'match_status') THEN
    CREATE TYPE knowledge.match_status AS ENUM ('candidate', 'confirmed', 'rejected');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'warehouse'::regnamespace AND typname = 'value_kind') THEN
    CREATE TYPE warehouse.value_kind AS ENUM ('numeric', 'text', 'date', 'boolean', 'json');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'warehouse'::regnamespace AND typname = 'validation_status') THEN
    CREATE TYPE warehouse.validation_status AS ENUM ('pending', 'validated', 'rejected');
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS private_ingestion.category_catalog (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code = lower(code) AND code <> ''),
  label text NOT NULL,
  priority_wave integer NOT NULL CHECK (priority_wave IN (1, 2)),
  default_sensitivity private_ingestion.sensitivity NOT NULL,
  extraction_policy private_ingestion.extraction_policy NOT NULL,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private_ingestion.ingestion_run (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mode private_ingestion.run_mode NOT NULL,
  status private_ingestion.run_status NOT NULL,
  source_roots jsonb NOT NULL DEFAULT '[]'::jsonb,
  pipeline_version text NOT NULL,
  extractor_manifest jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  parent_run_id uuid REFERENCES private_ingestion.ingestion_run(id) ON DELETE SET NULL,
  counters jsonb NOT NULL DEFAULT '{}'::jsonb,
  bytes_scanned bigint NOT NULL DEFAULT 0 CHECK (bytes_scanned >= 0),
  bytes_published bigint NOT NULL DEFAULT 0 CHECK (bytes_published >= 0),
  error_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (finished_at IS NULL OR finished_at >= started_at)
);

CREATE TABLE IF NOT EXISTS private_ingestion.source_file (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  root_key text NOT NULL CHECK (root_key IN ('01_RH-CURSOS_ATUAL', '02_RH-CURSOS_HISTORICO')),
  relative_path text NOT NULL CHECK (relative_path <> '' AND relative_path NOT LIKE '/%' AND relative_path NOT LIKE '%..%'),
  path_display text NOT NULL,
  category_code text REFERENCES private_ingestion.category_catalog(code) ON DELETE RESTRICT,
  classification_status private_ingestion.classification_status NOT NULL DEFAULT 'discovered',
  quarantine_reason text,
  latest_version_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (root_key, relative_path)
);

CREATE TABLE IF NOT EXISTS private_ingestion.source_file_version (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_file_id uuid NOT NULL REFERENCES private_ingestion.source_file(id) ON DELETE CASCADE,
  sha256 char(64) NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
  size_bytes bigint NOT NULL CHECK (size_bytes >= 0),
  mime_type text NOT NULL,
  modified_at timestamptz NOT NULL,
  discovered_at timestamptz NOT NULL DEFAULT now(),
  version_rank integer NOT NULL DEFAULT 0 CHECK (version_rank >= 0),
  lifecycle_status private_ingestion.version_lifecycle_status NOT NULL DEFAULT 'candidate',
  storage_state private_ingestion.storage_state NOT NULL DEFAULT 'on_hd',
  storage_object_path text,
  supersedes_version_id uuid REFERENCES private_ingestion.source_file_version(id) ON DELETE SET NULL,
  quarantine_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source_file_id, sha256)
);

ALTER TABLE private_ingestion.source_file
  DROP CONSTRAINT IF EXISTS source_file_latest_version_fk;
ALTER TABLE private_ingestion.source_file
  ADD CONSTRAINT source_file_latest_version_fk
  FOREIGN KEY (latest_version_id) REFERENCES private_ingestion.source_file_version(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS private_ingestion.extraction_attempt (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES private_ingestion.ingestion_run(id) ON DELETE CASCADE,
  source_version_id uuid NOT NULL REFERENCES private_ingestion.source_file_version(id) ON DELETE CASCADE,
  extractor_name text NOT NULL,
  extractor_version text NOT NULL,
  status private_ingestion.extraction_status NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  finished_at timestamptz,
  text_bytes bigint NOT NULL DEFAULT 0 CHECK (text_bytes >= 0),
  table_bytes bigint NOT NULL DEFAULT 0 CHECK (table_bytes >= 0),
  output_digest char(64) CHECK (output_digest IS NULL OR output_digest ~ '^[0-9a-f]{64}$'),
  error_code text,
  error_detail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (run_id, source_version_id, extractor_name, extractor_version),
  CHECK (finished_at IS NULL OR finished_at >= started_at)
);

CREATE TABLE IF NOT EXISTS private_ingestion.quota_snapshot (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES private_ingestion.ingestion_run(id) ON DELETE CASCADE,
  measured_at timestamptz NOT NULL DEFAULT now(),
  db_bytes_used bigint NOT NULL CHECK (db_bytes_used >= 0),
  storage_bytes_used bigint NOT NULL CHECK (storage_bytes_used >= 0),
  estimated_db_delta bigint NOT NULL DEFAULT 0 CHECK (estimated_db_delta >= 0),
  estimated_storage_delta bigint NOT NULL DEFAULT 0 CHECK (estimated_storage_delta >= 0),
  guard_ratio numeric(5,4) NOT NULL CHECK (guard_ratio > 0 AND guard_ratio <= 1),
  decision private_ingestion.quota_decision NOT NULL,
  provider_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS private_ingestion.purge_request (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type private_ingestion.purge_target_type NOT NULL,
  target_id uuid NOT NULL,
  reason_code text NOT NULL,
  requested_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status private_ingestion.purge_status NOT NULL DEFAULT 'requested',
  requested_at timestamptz NOT NULL DEFAULT now(),
  approved_at timestamptz,
  completed_at timestamptz,
  result_digest char(64) CHECK (result_digest IS NULL OR result_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (approved_by IS NULL OR requested_by IS NULL OR approved_by <> requested_by)
);

CREATE TABLE IF NOT EXISTS private_ingestion.purge_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_id uuid NOT NULL REFERENCES private_ingestion.purge_request(id) ON DELETE RESTRICT,
  target_type private_ingestion.purge_target_type NOT NULL,
  target_id uuid NOT NULL,
  action private_ingestion.purge_action NOT NULL,
  affected_counts jsonb NOT NULL DEFAULT '{}'::jsonb,
  run_digest char(64) CHECK (run_digest IS NULL OR run_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS knowledge.knowledge_document (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source_file_id uuid NOT NULL UNIQUE REFERENCES private_ingestion.source_file(id) ON DELETE CASCADE,
  title text NOT NULL,
  category_code text NOT NULL REFERENCES private_ingestion.category_catalog(code) ON DELETE RESTRICT,
  sensitivity private_ingestion.sensitivity NOT NULL,
  current_version_id uuid,
  retention_until timestamptz,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS knowledge.knowledge_document_version (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES knowledge.knowledge_document(id) ON DELETE CASCADE,
  source_version_id uuid NOT NULL UNIQUE REFERENCES private_ingestion.source_file_version(id) ON DELETE RESTRICT,
  extraction_attempt_id uuid REFERENCES private_ingestion.extraction_attempt(id) ON DELETE RESTRICT,
  normalized_text text,
  content_digest char(64) CHECK (content_digest IS NULL OR content_digest ~ '^[0-9a-f]{64}$'),
  publication_status knowledge.publication_status NOT NULL DEFAULT 'published',
  is_current boolean NOT NULL DEFAULT false,
  sensitivity private_ingestion.sensitivity NOT NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE knowledge.knowledge_document
  DROP CONSTRAINT IF EXISTS knowledge_document_current_version_fk;
ALTER TABLE knowledge.knowledge_document
  ADD CONSTRAINT knowledge_document_current_version_fk
  FOREIGN KEY (current_version_id) REFERENCES knowledge.knowledge_document_version(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS knowledge.source_locator (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_version_id uuid NOT NULL REFERENCES knowledge.knowledge_document_version(id) ON DELETE CASCADE,
  page_start integer CHECK (page_start IS NULL OR page_start > 0),
  page_end integer CHECK (page_end IS NULL OR page_end >= page_start),
  section text,
  sheet text,
  row_start integer CHECK (row_start IS NULL OR row_start > 0),
  row_end integer CHECK (row_end IS NULL OR row_end >= row_start),
  char_start integer CHECK (char_start IS NULL OR char_start >= 0),
  char_end integer CHECK (char_end IS NULL OR char_end >= char_start),
  locator_digest char(64) NOT NULL CHECK (locator_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_version_id, locator_digest)
);

CREATE TABLE IF NOT EXISTS knowledge.knowledge_chunk (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_version_id uuid NOT NULL REFERENCES knowledge.knowledge_document_version(id) ON DELETE CASCADE,
  locator_id uuid NOT NULL REFERENCES knowledge.source_locator(id) ON DELETE RESTRICT,
  ordinal integer NOT NULL CHECK (ordinal >= 0),
  text text NOT NULL CHECK (length(trim(text)) > 0),
  search_vector tsvector NOT NULL,
  chunker_name text NOT NULL,
  chunker_version text NOT NULL,
  token_count integer NOT NULL CHECK (token_count > 0),
  status knowledge.chunk_status NOT NULL DEFAULT 'ready',
  sensitivity private_ingestion.sensitivity NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_version_id, ordinal, chunker_version)
);

CREATE TABLE IF NOT EXISTS knowledge.embedding_model (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  model_name text NOT NULL,
  model_revision text NOT NULL,
  execution_location knowledge.execution_location NOT NULL,
  dimension integer NOT NULL CHECK (dimension > 0),
  distance_metric text NOT NULL CHECK (distance_metric IN ('cosine', 'l2', 'inner_product')),
  normalized boolean NOT NULL DEFAULT true,
  artifact_digest char(64) CHECK (artifact_digest IS NULL OR artifact_digest ~ '^[0-9a-f]{64}$'),
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (model_name, model_revision, dimension)
);

CREATE TABLE IF NOT EXISTS knowledge.chunk_embedding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chunk_id uuid NOT NULL REFERENCES knowledge.knowledge_chunk(id) ON DELETE CASCADE,
  model_id uuid NOT NULL REFERENCES knowledge.embedding_model(id) ON DELETE RESTRICT,
  embedding extensions.vector(384) NOT NULL,
  vector_digest char(64) NOT NULL CHECK (vector_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (chunk_id, model_id)
);

CREATE TABLE IF NOT EXISTS knowledge.document_entity_link (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES knowledge.knowledge_document(id) ON DELETE CASCADE,
  entity_type knowledge.entity_type NOT NULL,
  entity_id uuid NOT NULL,
  match_status knowledge.match_status NOT NULL DEFAULT 'candidate',
  confidence numeric(5,4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  evidence_locator_id uuid REFERENCES knowledge.source_locator(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, entity_type, entity_id)
);

CREATE TABLE IF NOT EXISTS warehouse.fact_type (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code = lower(code) AND code <> ''),
  category_code text NOT NULL REFERENCES private_ingestion.category_catalog(code) ON DELETE RESTRICT,
  label text NOT NULL,
  description text NOT NULL,
  allowed_value_kind warehouse.value_kind NOT NULL,
  default_unit text,
  default_sensitivity private_ingestion.sensitivity NOT NULL,
  requires_human_validation boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category_code, code)
);

CREATE TABLE IF NOT EXISTS warehouse.fact_record (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fact_type_id uuid NOT NULL REFERENCES warehouse.fact_type(id) ON DELETE RESTRICT,
  document_version_id uuid NOT NULL REFERENCES knowledge.knowledge_document_version(id) ON DELETE RESTRICT,
  locator_id uuid NOT NULL REFERENCES knowledge.source_locator(id) ON DELETE RESTRICT,
  extraction_attempt_id uuid NOT NULL REFERENCES private_ingestion.extraction_attempt(id) ON DELETE RESTRICT,
  entity_label text,
  entity_key text,
  observed_at date,
  period_start date,
  period_end date,
  value_kind warehouse.value_kind NOT NULL,
  numeric_value numeric,
  text_value text,
  date_value date,
  boolean_value boolean,
  json_value jsonb,
  unit text,
  currency char(3),
  confidence numeric(5,4) NOT NULL CHECK (confidence >= 0 AND confidence <= 1),
  validation_status warehouse.validation_status NOT NULL DEFAULT 'pending',
  sensitivity private_ingestion.sensitivity NOT NULL,
  extractor_name text NOT NULL,
  extractor_version text NOT NULL,
  dedupe_key char(64) NOT NULL CHECK (dedupe_key ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dedupe_key, extraction_attempt_id),
  CHECK (period_end IS NULL OR period_start IS NULL OR period_end >= period_start),
  CHECK ((CASE WHEN numeric_value IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN text_value IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN date_value IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN boolean_value IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN json_value IS NOT NULL THEN 1 ELSE 0 END) = 1),
  CHECK ((value_kind = 'numeric' AND numeric_value IS NOT NULL AND text_value IS NULL AND date_value IS NULL AND boolean_value IS NULL AND json_value IS NULL) OR (value_kind = 'text' AND text_value IS NOT NULL AND numeric_value IS NULL AND date_value IS NULL AND boolean_value IS NULL AND json_value IS NULL) OR (value_kind = 'date' AND date_value IS NOT NULL AND numeric_value IS NULL AND text_value IS NULL AND boolean_value IS NULL AND json_value IS NULL) OR (value_kind = 'boolean' AND boolean_value IS NOT NULL AND numeric_value IS NULL AND text_value IS NULL AND date_value IS NULL AND json_value IS NULL) OR (value_kind = 'json' AND json_value IS NOT NULL AND numeric_value IS NULL AND text_value IS NULL AND date_value IS NULL AND boolean_value IS NULL))
);

CREATE TABLE IF NOT EXISTS warehouse.fact_validation_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fact_id uuid NOT NULL REFERENCES warehouse.fact_record(id) ON DELETE RESTRICT,
  previous_status warehouse.validation_status NOT NULL,
  new_status warehouse.validation_status NOT NULL,
  reviewer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  note text,
  source_digest char(64) NOT NULL CHECK (source_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (previous_status IS DISTINCT FROM new_status)
);

-- Baseline updated_at triggers. Append-only tables are deliberately excluded.
DO $$
DECLARE
  item text;
BEGIN
  FOREACH item IN ARRAY ARRAY[
    'private_ingestion.category_catalog', 'private_ingestion.ingestion_run',
    'private_ingestion.source_file', 'private_ingestion.source_file_version',
    'private_ingestion.extraction_attempt', 'private_ingestion.quota_snapshot',
    'private_ingestion.purge_request', 'knowledge.knowledge_document',
    'knowledge.knowledge_document_version', 'knowledge.source_locator',
    'knowledge.knowledge_chunk', 'knowledge.embedding_model',
    'knowledge.chunk_embedding', 'knowledge.document_entity_link',
    'warehouse.fact_type', 'warehouse.fact_record'
  ] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_epic6_updated_at ON %s', item);
    EXECUTE format('CREATE TRIGGER trg_epic6_updated_at BEFORE UPDATE ON %s FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at()', item);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION knowledge.refresh_chunk_search_vector()
RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_vector := to_tsvector('portuguese'::regconfig, coalesce(NEW.text, ''));
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_knowledge_chunk_search_vector ON knowledge.knowledge_chunk;
CREATE TRIGGER trg_knowledge_chunk_search_vector
  BEFORE INSERT OR UPDATE OF text ON knowledge.knowledge_chunk
  FOR EACH ROW EXECUTE FUNCTION knowledge.refresh_chunk_search_vector();

CREATE UNIQUE INDEX IF NOT EXISTS source_file_current_version_uq
  ON private_ingestion.source_file_version(source_file_id) WHERE lifecycle_status = 'current';
CREATE INDEX IF NOT EXISTS ingestion_run_status_started_idx ON private_ingestion.ingestion_run(status, started_at DESC);
CREATE INDEX IF NOT EXISTS ingestion_run_parent_idx ON private_ingestion.ingestion_run(parent_run_id);
CREATE INDEX IF NOT EXISTS source_file_category_status_idx ON private_ingestion.source_file(category_code, classification_status);
CREATE INDEX IF NOT EXISTS source_version_sha_idx ON private_ingestion.source_file_version(sha256);
CREATE INDEX IF NOT EXISTS extraction_status_idx ON private_ingestion.extraction_attempt(source_version_id, status);
CREATE INDEX IF NOT EXISTS knowledge_document_filter_idx ON knowledge.knowledge_document(category_code, sensitivity) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX IF NOT EXISTS knowledge_document_current_uq ON knowledge.knowledge_document_version(document_id) WHERE is_current;
CREATE INDEX IF NOT EXISTS source_locator_position_idx ON knowledge.source_locator(document_version_id, page_start, row_start);
CREATE INDEX IF NOT EXISTS knowledge_chunk_version_idx ON knowledge.knowledge_chunk(document_version_id, ordinal);
CREATE INDEX IF NOT EXISTS knowledge_chunk_fts_idx ON knowledge.knowledge_chunk USING gin(search_vector);
CREATE INDEX IF NOT EXISTS knowledge_chunk_embedding_hnsw_idx ON knowledge.chunk_embedding USING hnsw (embedding extensions.vector_cosine_ops) WITH (m = 16, ef_construction = 64);
CREATE INDEX IF NOT EXISTS fact_filter_idx ON warehouse.fact_record(fact_type_id, validation_status, observed_at DESC);
CREATE INDEX IF NOT EXISTS fact_lineage_idx ON warehouse.fact_record(document_version_id, locator_id);
CREATE INDEX IF NOT EXISTS entity_link_idx ON knowledge.document_entity_link(entity_type, entity_id, match_status);

-- Seed controlled categories. Labels are product-facing; codes are stable API values.
INSERT INTO private_ingestion.category_catalog(code, label, priority_wave, default_sensitivity, extraction_policy)
VALUES
 ('administrativo','Administrativo',1,'internal','text'), ('boletos','Boletos',1,'restricted','structured'),
 ('contratos','Contratos',1,'restricted','text'), ('cursos','Cursos',1,'internal','text'),
 ('declaracoes_optante_simples','Declarações Optante Simples',1,'restricted','structured'),
 ('documentacao','Documentação',1,'restricted','text'), ('documentos','Documentos',1,'restricted','text'),
 ('ficha_inscricoes','Ficha de inscrições',1,'restricted','structured'), ('inscricoes','Inscrições',1,'restricted','structured'),
 ('avaliacoes','Avaliações',1,'restricted','structured'), ('lista_presenca','Lista de presença',1,'restricted','structured'),
 ('nfe_xml','NFe (XML)',1,'restricted','structured'), ('nota_empenho','Nota de Empenho',1,'restricted','structured'),
 ('propostas_pdf','Propostas (PDF)',1,'restricted','text'), ('relatorios_financeiros','Relatórios Financeiros',1,'restricted','structured'),
 ('planilhas','Planilhas',2,'restricted','structured'), ('recibos','Recibos',2,'restricted','structured'),
 ('agenda_cursos','Agenda de Cursos',2,'internal','structured'), ('cadastro','Cadastro',2,'restricted','structured'),
 ('justificativa_preco','Justificativa de Preço',2,'restricted','text'), ('professores','Professores',2,'restricted','structured')
ON CONFLICT (code) DO UPDATE SET label = EXCLUDED.label, priority_wave = EXCLUDED.priority_wave, default_sensitivity = EXCLUDED.default_sensitivity, extraction_policy = EXCLUDED.extraction_policy, updated_at = now();

INSERT INTO knowledge.embedding_model(model_name, model_revision, execution_location, dimension, distance_metric, normalized, active)
VALUES ('intfloat/multilingual-e5-small', 'pilot-384', 'local', 384, 'cosine', true, true)
ON CONFLICT (model_name, model_revision, dimension) DO UPDATE SET active = true, updated_at = now();

-- RLS: no anonymous access; pipeline uses service_role/BYPASSRLS.
DO $$
DECLARE item text;
BEGIN
  FOREACH item IN ARRAY ARRAY[
    'private_ingestion.category_catalog', 'private_ingestion.ingestion_run', 'private_ingestion.source_file',
    'private_ingestion.source_file_version', 'private_ingestion.extraction_attempt', 'private_ingestion.quota_snapshot',
    'private_ingestion.purge_request', 'private_ingestion.purge_event', 'knowledge.knowledge_document',
    'knowledge.knowledge_document_version', 'knowledge.source_locator', 'knowledge.knowledge_chunk',
    'knowledge.embedding_model', 'knowledge.chunk_embedding', 'knowledge.document_entity_link',
    'warehouse.fact_type', 'warehouse.fact_record', 'warehouse.fact_validation_event'
  ] LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', item);
    EXECUTE format('ALTER TABLE %s FORCE ROW LEVEL SECURITY', item);
    EXECUTE format('DROP POLICY IF EXISTS epic6_select_gestor ON %s', item);
    EXECUTE format('CREATE POLICY epic6_select_gestor ON %s FOR SELECT TO authenticated USING (public.is_gestor_interno())', item);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_warehouse_fact(
  p_fact_id uuid,
  p_new_status warehouse.validation_status,
  p_note text DEFAULT NULL
)
RETURNS warehouse.fact_record
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, private_ingestion, knowledge, warehouse, pg_temp
AS $$
DECLARE
  current_fact warehouse.fact_record;
  changed warehouse.fact_record;
  digest char(64);
BEGIN
  IF NOT public.is_gestor_interno() THEN
    RAISE EXCEPTION 'acesso negado' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_new_status NOT IN ('validated', 'rejected') THEN
    RAISE EXCEPTION 'transição de validação inválida' USING ERRCODE = 'check_violation';
  END IF;
  SELECT * INTO current_fact FROM warehouse.fact_record WHERE id = p_fact_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fato não encontrado' USING ERRCODE = 'no_data_found'; END IF;
  IF current_fact.validation_status = p_new_status THEN
    RAISE EXCEPTION 'fato já está no estado solicitado' USING ERRCODE = 'check_violation';
  END IF;
  digest := encode(extensions.digest(coalesce(p_note, '') || ':' || p_fact_id::text || ':' || p_new_status::text, 'sha256'), 'hex');
  UPDATE warehouse.fact_record SET validation_status = p_new_status WHERE id = p_fact_id RETURNING * INTO changed;
  INSERT INTO warehouse.fact_validation_event(fact_id, previous_status, new_status, reviewer_id, note, source_digest)
  VALUES (p_fact_id, current_fact.validation_status, p_new_status, auth.uid(), left(regexp_replace(coalesce(p_note, ''), '[\r\n\x00]', ' ', 'g'), 1000), digest);
  RETURN changed;
END;
$$;

REVOKE ALL ON FUNCTION public.validate_warehouse_fact(uuid, warehouse.validation_status, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_warehouse_fact(uuid, warehouse.validation_status, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.search_knowledge(
  p_query text,
  p_mode text DEFAULT 'hybrid',
  p_filters jsonb DEFAULT '{}'::jsonb,
  p_current_only boolean DEFAULT true,
  p_limit integer DEFAULT 20,
  p_cursor timestamptz DEFAULT NULL,
  p_query_embedding extensions.vector(384) DEFAULT NULL
)
RETURNS TABLE(
  document_id uuid, document_version_id uuid, chunk_id uuid, title text,
  snippet text, text_score real, semantic_score real, category_code text,
  sensitivity private_ingestion.sensitivity, source_path text, page_start integer,
  page_end integer, original_state private_ingestion.storage_state, published_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, private_ingestion, knowledge, warehouse, extensions, pg_temp
AS $$
  SELECT d.id, v.id, c.id, d.title,
    ts_headline('portuguese', c.text, plainto_tsquery('portuguese', coalesce(p_query, '')), 'MaxFragments=2,MaxWords=45,MinWords=8') AS snippet,
    ts_rank_cd(c.search_vector, plainto_tsquery('portuguese', coalesce(p_query, ''))) AS text_score,
    CASE WHEN p_query_embedding IS NULL THEN NULL::real ELSE (1 - (ce.embedding <=> p_query_embedding))::real END AS semantic_score,
    d.category_code, d.sensitivity, sf.path_display, sl.page_start, sl.page_end,
    sv.storage_state, v.published_at
  FROM knowledge.knowledge_chunk c
  JOIN knowledge.knowledge_document_version v ON v.id = c.document_version_id
  JOIN knowledge.knowledge_document d ON d.id = v.document_id
  JOIN private_ingestion.source_file sf ON sf.id = d.source_file_id
  JOIN private_ingestion.source_file_version sv ON sv.id = v.source_version_id
  JOIN knowledge.source_locator sl ON sl.id = c.locator_id
  LEFT JOIN knowledge.embedding_model em ON em.active AND em.dimension = 384
  LEFT JOIN knowledge.chunk_embedding ce ON ce.chunk_id = c.id AND ce.model_id = em.id
  WHERE public.is_gestor_interno()
    AND c.status = 'ready' AND d.deleted_at IS NULL
    AND (NOT p_current_only OR (v.is_current AND v.publication_status = 'published'))
    AND (p_query IS NULL OR p_query = '' OR c.search_vector @@ plainto_tsquery('portuguese', p_query) OR p_query_embedding IS NOT NULL)
    AND (p_filters->>'category_code' IS NULL OR d.category_code = p_filters->>'category_code')
    AND (p_filters->>'sensitivity' IS NULL OR d.sensitivity::text = p_filters->>'sensitivity')
    AND (p_cursor IS NULL OR v.published_at < p_cursor)
  ORDER BY (CASE WHEN p_mode IN ('semantic', 'hybrid') AND p_query_embedding IS NOT NULL THEN (1 - (ce.embedding <=> p_query_embedding)) ELSE 0 END) DESC,
           ts_rank_cd(c.search_vector, plainto_tsquery('portuguese', coalesce(p_query, ''))) DESC,
           v.published_at DESC
  LIMIT LEAST(GREATEST(coalesce(p_limit, 20), 1), 100);
$$;

REVOKE ALL ON FUNCTION public.search_knowledge(text, text, jsonb, boolean, integer, timestamptz, extensions.vector) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_knowledge(text, text, jsonb, boolean, integer, timestamptz, extensions.vector) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.search_warehouse_facts(
  p_filters jsonb DEFAULT '{}'::jsonb,
  p_limit integer DEFAULT 50,
  p_cursor timestamptz DEFAULT NULL
)
RETURNS TABLE(
  fact_id uuid, fact_code text, category_code text, value_kind warehouse.value_kind,
  numeric_value numeric, text_value text, date_value date, boolean_value boolean,
  "json_value" jsonb, unit text, currency char(3), confidence numeric,
  validation_status warehouse.validation_status, sensitivity private_ingestion.sensitivity,
  entity_label text, observed_at date, document_id uuid, document_version_id uuid,
  source_path text, page_start integer, page_end integer, created_at timestamptz
)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private_ingestion, knowledge, warehouse, pg_temp
AS $$
  SELECT f.id, ft.code, ft.category_code, f.value_kind, f.numeric_value, f.text_value,
    f.date_value, f.boolean_value, f.json_value, f.unit, f.currency, f.confidence,
    f.validation_status, f.sensitivity, f.entity_label, f.observed_at, d.id, v.id,
    sf.path_display, sl.page_start, sl.page_end, f.created_at
  FROM warehouse.fact_record f
  JOIN warehouse.fact_type ft ON ft.id = f.fact_type_id
  JOIN knowledge.knowledge_document_version v ON v.id = f.document_version_id
  JOIN knowledge.knowledge_document d ON d.id = v.document_id
  JOIN private_ingestion.source_file sf ON sf.id = d.source_file_id
  JOIN knowledge.source_locator sl ON sl.id = f.locator_id
  WHERE public.is_gestor_interno()
    AND (p_filters->>'fact_code' IS NULL OR ft.code = p_filters->>'fact_code')
    AND (p_filters->>'category_code' IS NULL OR ft.category_code = p_filters->>'category_code')
    AND (p_filters->>'validation_status' IS NULL OR f.validation_status::text = p_filters->>'validation_status')
    AND (p_filters->>'sensitivity' IS NULL OR f.sensitivity::text = p_filters->>'sensitivity')
    AND (p_cursor IS NULL OR f.created_at < p_cursor)
  ORDER BY f.created_at DESC
  LIMIT LEAST(GREATEST(coalesce(p_limit, 50), 1), 100);
$$;

REVOKE ALL ON FUNCTION public.search_warehouse_facts(jsonb, integer, timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.search_warehouse_facts(jsonb, integer, timestamptz) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_knowledge_document(p_document_id uuid, p_version_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private_ingestion, knowledge, warehouse, pg_temp
AS $$
  SELECT jsonb_build_object(
    'document', to_jsonb(d),
    'version', to_jsonb(v),
    'chunks', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'ordinal', c.ordinal, 'text', c.text, 'locator', to_jsonb(sl)) ORDER BY c.ordinal) FROM knowledge.knowledge_chunk c JOIN knowledge.source_locator sl ON sl.id = c.locator_id WHERE c.document_version_id = v.id AND c.status = 'ready'), '[]'::jsonb),
    'source', jsonb_build_object('path', sf.path_display, 'storage_state', sv.storage_state)
  )
  FROM knowledge.knowledge_document d
  JOIN knowledge.knowledge_document_version v ON v.document_id = d.id AND (p_version_id IS NULL AND v.is_current OR v.id = p_version_id)
  JOIN private_ingestion.source_file sf ON sf.id = d.source_file_id
  JOIN private_ingestion.source_file_version sv ON sv.id = v.source_version_id
  WHERE public.is_gestor_interno() AND d.id = p_document_id AND d.deleted_at IS NULL;
$$;

REVOKE ALL ON FUNCTION public.get_knowledge_document(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_knowledge_document(uuid, uuid) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.get_ingestion_run(p_run_id uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private_ingestion, pg_temp
AS $$
  SELECT to_jsonb(r) || jsonb_build_object('quota', COALESCE((SELECT jsonb_agg(to_jsonb(q) ORDER BY q.measured_at DESC) FROM private_ingestion.quota_snapshot q WHERE q.run_id = r.id), '[]'::jsonb))
  FROM private_ingestion.ingestion_run r
  WHERE public.is_gestor_interno() AND r.id = p_run_id;
$$;

REVOKE ALL ON FUNCTION public.get_ingestion_run(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_ingestion_run(uuid) TO authenticated, service_role;

INSERT INTO storage.buckets(id, name, public)
VALUES ('knowledge-originals-private', 'knowledge-originals-private', false)
ON CONFLICT (id) DO UPDATE SET public = false;

DROP POLICY IF EXISTS knowledge_originals_select ON storage.objects;
CREATE POLICY knowledge_originals_select ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'knowledge-originals-private' AND public.is_gestor_interno());
DROP POLICY IF EXISTS knowledge_originals_insert ON storage.objects;
CREATE POLICY knowledge_originals_insert ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'knowledge-originals-private' AND public.is_gestor_interno());
DROP POLICY IF EXISTS knowledge_originals_update ON storage.objects;
CREATE POLICY knowledge_originals_update ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'knowledge-originals-private' AND public.is_gestor_interno())
WITH CHECK (bucket_id = 'knowledge-originals-private' AND public.is_gestor_interno());
DROP POLICY IF EXISTS knowledge_originals_delete ON storage.objects;
CREATE POLICY knowledge_originals_delete ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'knowledge-originals-private' AND public.is_gestor_interno());

COMMIT;
