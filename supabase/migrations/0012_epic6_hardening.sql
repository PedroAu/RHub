-- Migration 0012 — Epic 6 hardening: validation, search filters and private originals
-- Additive and reversible at the logical layer; operational tables are untouched.

BEGIN;

-- Only one active model may participate in the default semantic search per model
-- family/dimension. Historical model rows remain available for audit/reprocessing.
WITH ranked AS (
  SELECT id, row_number() OVER (PARTITION BY model_name, dimension ORDER BY created_at DESC, id DESC) AS rn
  FROM knowledge.embedding_model
  WHERE active
)
UPDATE knowledge.embedding_model m
   SET active = false
 WHERE m.id IN (SELECT id FROM ranked WHERE rn > 1);

CREATE UNIQUE INDEX IF NOT EXISTS embedding_model_active_family_uq
  ON knowledge.embedding_model(model_name, dimension) WHERE active;

-- Original binaries are never readable/writable through the authenticated Storage
-- client. A server-side route may issue a short-lived signed URL after checking
-- the user's authenticated gestor_interno profile and the verified object path.
DROP POLICY IF EXISTS knowledge_originals_select ON storage.objects;
DROP POLICY IF EXISTS knowledge_originals_insert ON storage.objects;
DROP POLICY IF EXISTS knowledge_originals_update ON storage.objects;
DROP POLICY IF EXISTS knowledge_originals_delete ON storage.objects;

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
  IF NOT FOUND THEN
    RAISE EXCEPTION 'fato não encontrado' USING ERRCODE = 'no_data_found';
  END IF;
  IF current_fact.validation_status <> 'pending' THEN
    RAISE EXCEPTION 'somente fatos pending podem ser revisados' USING ERRCODE = 'check_violation';
  END IF;
  digest := encode(extensions.digest(coalesce(p_note, '') || ':' || p_fact_id::text || ':' || p_new_status::text, 'sha256'), 'hex');
  UPDATE warehouse.fact_record
     SET validation_status = p_new_status
   WHERE id = p_fact_id
   RETURNING * INTO changed;
  INSERT INTO warehouse.fact_validation_event(fact_id, previous_status, new_status, reviewer_id, note, source_digest)
  VALUES (
    p_fact_id,
    current_fact.validation_status,
    p_new_status,
    auth.uid(),
    left(regexp_replace(coalesce(p_note, ''), '[\r\n\x00]', ' ', 'g'), 1000),
    digest
  );
  RETURN changed;
END;
$$;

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
    ts_headline('portuguese', c.text, plainto_tsquery('portuguese', coalesce(p_query, '')), 'MaxFragments=2,MaxWords=45,MinWords=8'),
    ts_rank_cd(c.search_vector, plainto_tsquery('portuguese', coalesce(p_query, ''))),
    CASE WHEN p_query_embedding IS NULL OR ce.embedding IS NULL THEN NULL::real ELSE (1 - (ce.embedding <=> p_query_embedding))::real END,
    d.category_code, d.sensitivity, sf.relative_path, sl.page_start, sl.page_end,
    sv.storage_state, v.published_at
  FROM knowledge.knowledge_chunk c
  JOIN knowledge.knowledge_document_version v ON v.id = c.document_version_id
  JOIN knowledge.knowledge_document d ON d.id = v.document_id
  JOIN private_ingestion.source_file sf ON sf.id = d.source_file_id
  JOIN private_ingestion.source_file_version sv ON sv.id = v.source_version_id
  JOIN knowledge.source_locator sl ON sl.id = c.locator_id
  LEFT JOIN knowledge.embedding_model em ON em.active AND em.dimension = 384 AND em.model_name = 'intfloat/multilingual-e5-small'
  LEFT JOIN knowledge.chunk_embedding ce ON ce.chunk_id = c.id AND ce.model_id = em.id
  WHERE public.is_gestor_interno()
    AND c.status = 'ready'
    AND d.deleted_at IS NULL
    AND (NOT p_current_only OR (v.is_current AND v.publication_status = 'published'))
    AND (p_query IS NULL OR p_query = '' OR c.search_vector @@ plainto_tsquery('portuguese', p_query) OR p_query_embedding IS NOT NULL)
    AND (p_filters->>'category_code' IS NULL OR d.category_code = p_filters->>'category_code')
    AND (p_filters->>'sensitivity' IS NULL OR d.sensitivity::text = p_filters->>'sensitivity')
    AND (p_filters->>'published_from' IS NULL OR v.published_at::date >= (p_filters->>'published_from')::date)
    AND (p_filters->>'published_to' IS NULL OR v.published_at::date <= (p_filters->>'published_to')::date)
    AND (
      p_filters->>'entity_id' IS NULL
      OR EXISTS (
        SELECT 1 FROM knowledge.document_entity_link l
        WHERE l.document_id = d.id
          AND l.entity_id::text = p_filters->>'entity_id'
          AND l.match_status IN ('candidate', 'confirmed')
      )
    )
    AND (p_cursor IS NULL OR v.published_at < p_cursor)
  ORDER BY
    (CASE WHEN p_mode IN ('semantic', 'hybrid') AND p_query_embedding IS NOT NULL AND ce.embedding IS NOT NULL THEN (1 - (ce.embedding <=> p_query_embedding)) ELSE 0 END) DESC,
    (CASE WHEN p_mode IN ('semantic', 'hybrid') THEN ts_rank_cd(c.search_vector, plainto_tsquery('portuguese', coalesce(p_query, ''))) ELSE 0 END) DESC,
    v.published_at DESC, c.id DESC
  LIMIT LEAST(GREATEST(coalesce(p_limit, 20), 1), 100);
$$;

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
    sf.relative_path, sl.page_start, sl.page_end, f.created_at
  FROM warehouse.fact_record f
  JOIN warehouse.fact_type ft ON ft.id = f.fact_type_id
  JOIN knowledge.knowledge_document_version v ON v.id = f.document_version_id
  JOIN knowledge.knowledge_document d ON d.id = v.document_id
  JOIN private_ingestion.source_file sf ON sf.id = d.source_file_id
  JOIN knowledge.source_locator sl ON sl.id = f.locator_id
  WHERE public.is_gestor_interno()
    AND d.deleted_at IS NULL
    AND (p_filters->>'include_historical' = 'true' OR (v.is_current AND v.publication_status = 'published'))
    AND (p_filters->>'fact_code' IS NULL OR ft.code = p_filters->>'fact_code')
    AND (p_filters->>'category_code' IS NULL OR ft.category_code = p_filters->>'category_code')
    AND (p_filters->>'validation_status' IS NULL OR f.validation_status::text = p_filters->>'validation_status')
    AND (p_filters->>'sensitivity' IS NULL OR f.sensitivity::text = p_filters->>'sensitivity')
    AND (p_filters->>'entity_label' IS NULL OR f.entity_label ILIKE '%' || (p_filters->>'entity_label') || '%')
    AND (p_filters->>'entity_key' IS NULL OR f.entity_key = p_filters->>'entity_key')
    AND (p_filters->>'observed_from' IS NULL OR f.observed_at >= (p_filters->>'observed_from')::date)
    AND (p_filters->>'observed_to' IS NULL OR f.observed_at <= (p_filters->>'observed_to')::date)
    AND (p_filters->>'period_start_from' IS NULL OR f.period_start >= (p_filters->>'period_start_from')::date)
    AND (p_filters->>'period_end_to' IS NULL OR f.period_end <= (p_filters->>'period_end_to')::date)
    AND (p_cursor IS NULL OR f.created_at < p_cursor)
  ORDER BY f.created_at DESC, f.id DESC
  LIMIT LEAST(GREATEST(coalesce(p_limit, 50), 1), 100);
$$;

CREATE OR REPLACE FUNCTION public.get_knowledge_document(p_document_id uuid, p_version_id uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private_ingestion, knowledge, warehouse, pg_temp
AS $$
  SELECT jsonb_build_object(
    'document', to_jsonb(d),
    'version', to_jsonb(v),
    'chunks', COALESCE((SELECT jsonb_agg(jsonb_build_object('id', c.id, 'ordinal', c.ordinal, 'text', c.text, 'locator', to_jsonb(sl)) ORDER BY c.ordinal) FROM knowledge.knowledge_chunk c JOIN knowledge.source_locator sl ON sl.id = c.locator_id WHERE c.document_version_id = v.id AND c.status = 'ready'), '[]'::jsonb),
    'source', jsonb_build_object('path', sf.relative_path, 'storage_state', sv.storage_state)
  )
  FROM knowledge.knowledge_document d
  JOIN knowledge.knowledge_document_version v ON v.document_id = d.id AND ((p_version_id IS NULL AND v.is_current) OR v.id = p_version_id)
  JOIN private_ingestion.source_file sf ON sf.id = d.source_file_id
  JOIN private_ingestion.source_file_version sv ON sv.id = v.source_version_id
  WHERE public.is_gestor_interno() AND d.id = p_document_id AND d.deleted_at IS NULL;
$$;

CREATE OR REPLACE FUNCTION public.get_knowledge_original(p_document_id uuid)
RETURNS TABLE(source_version_id uuid, storage_state private_ingestion.storage_state, storage_object_path text)
LANGUAGE sql STABLE SECURITY INVOKER
SET search_path = public, private_ingestion, knowledge, pg_temp
AS $$
  SELECT v.source_version_id, sv.storage_state, sv.storage_object_path
  FROM knowledge.knowledge_document d
  JOIN knowledge.knowledge_document_version v ON v.id = d.current_version_id AND v.is_current AND v.publication_status = 'published'
  JOIN private_ingestion.source_file_version sv ON sv.id = v.source_version_id
  WHERE public.is_gestor_interno() AND d.id = p_document_id AND d.deleted_at IS NULL;
$$;

REVOKE ALL ON FUNCTION public.get_knowledge_original(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_knowledge_original(uuid) TO authenticated, service_role;

COMMIT;
