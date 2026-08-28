-- Migration 0046 — auditable repair path for the NFe decimal parser correction.
-- Old facts remain immutable as evidence and are marked rejected; the corrected
-- facts are inserted as pending so a gestor must review them again.

BEGIN;

CREATE TABLE IF NOT EXISTS warehouse.fact_correction_event (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  old_fact_id uuid NOT NULL UNIQUE REFERENCES warehouse.fact_record(id) ON DELETE RESTRICT,
  new_fact_id uuid NOT NULL UNIQUE REFERENCES warehouse.fact_record(id) ON DELETE RESTRICT,
  correction_code text NOT NULL CHECK (correction_code = 'nfe_xml_decimal_separator'),
  old_numeric_value numeric,
  new_numeric_value numeric NOT NULL,
  source_digest char(64) NOT NULL CHECK (source_digest ~ '^[0-9a-f]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE warehouse.fact_correction_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE warehouse.fact_correction_event FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS fact_correction_select_gestor ON warehouse.fact_correction_event;
CREATE POLICY fact_correction_select_gestor
  ON warehouse.fact_correction_event FOR SELECT TO authenticated
  USING (public.is_gestor_interno());

GRANT SELECT ON warehouse.fact_correction_event TO authenticated;
GRANT SELECT, INSERT, UPDATE ON warehouse.fact_correction_event TO service_role;

CREATE OR REPLACE FUNCTION private_ingestion.correct_fact_decimal(
  p_old_fact_id uuid,
  p_new_extraction_attempt_id uuid,
  p_new_numeric_value numeric,
  p_extractor_name text,
  p_extractor_version text,
  p_dedupe_key char(64),
  p_source_digest char(64)
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = private_ingestion, warehouse, public, pg_temp
AS $$
DECLARE
  old_fact warehouse.fact_record;
  new_fact warehouse.fact_record;
  previous_correction warehouse.fact_correction_event;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'correct_fact_decimal is service_role-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_new_numeric_value IS NULL OR p_dedupe_key !~ '^[0-9a-f]{64}$' OR p_source_digest !~ '^[0-9a-f]{64}$' THEN
    RAISE EXCEPTION 'invalid_fact_correction_payload' USING ERRCODE = 'check_violation';
  END IF;

  SELECT * INTO old_fact FROM warehouse.fact_record WHERE id = p_old_fact_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'fact_not_found' USING ERRCODE = 'no_data_found'; END IF;
  SELECT * INTO previous_correction FROM warehouse.fact_correction_event WHERE old_fact_id = p_old_fact_id;
  IF FOUND THEN
    SELECT * INTO new_fact FROM warehouse.fact_record WHERE id = previous_correction.new_fact_id;
    RETURN jsonb_build_object('old_fact_id', p_old_fact_id, 'new_fact_id', previous_correction.new_fact_id, 'replayed', true);
  END IF;
  IF old_fact.value_kind <> 'numeric' OR old_fact.numeric_value IS NULL THEN
    RAISE EXCEPTION 'fact_is_not_numeric' USING ERRCODE = 'check_violation';
  END IF;
  IF old_fact.validation_status NOT IN ('pending', 'validated') THEN
    RAISE EXCEPTION 'fact_not_repairable' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM private_ingestion.extraction_attempt a
    WHERE a.id = p_new_extraction_attempt_id
      AND a.source_version_id = (SELECT source_version_id FROM knowledge.knowledge_document_version WHERE id = old_fact.document_version_id)
  ) THEN
    RAISE EXCEPTION 'extraction_attempt_document_mismatch' USING ERRCODE = 'foreign_key_violation';
  END IF;

  INSERT INTO warehouse.fact_record(
    fact_type_id, document_version_id, locator_id, extraction_attempt_id,
    entity_label, entity_key, observed_at, period_start, period_end,
    value_kind, numeric_value, text_value, date_value, boolean_value, json_value,
    unit, currency, confidence, validation_status, sensitivity,
    extractor_name, extractor_version, dedupe_key
  ) VALUES (
    old_fact.fact_type_id, old_fact.document_version_id, old_fact.locator_id, p_new_extraction_attempt_id,
    old_fact.entity_label, old_fact.entity_key, old_fact.observed_at, old_fact.period_start, old_fact.period_end,
    'numeric', p_new_numeric_value, NULL, NULL, NULL, NULL,
    old_fact.unit, old_fact.currency, old_fact.confidence, 'pending', old_fact.sensitivity,
    p_extractor_name, p_extractor_version, p_dedupe_key
  ) RETURNING * INTO new_fact;

  UPDATE warehouse.fact_record SET validation_status = 'rejected' WHERE id = old_fact.id;
  INSERT INTO warehouse.fact_correction_event(old_fact_id, new_fact_id, correction_code, old_numeric_value, new_numeric_value, source_digest)
  VALUES (old_fact.id, new_fact.id, 'nfe_xml_decimal_separator', old_fact.numeric_value, new_fact.numeric_value, p_source_digest);

  RETURN jsonb_build_object('old_fact_id', old_fact.id, 'new_fact_id', new_fact.id, 'replayed', false);
END;
$$;

REVOKE ALL ON FUNCTION private_ingestion.correct_fact_decimal(uuid, uuid, numeric, text, text, char(64), char(64)) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private_ingestion.correct_fact_decimal(uuid, uuid, numeric, text, text, char(64), char(64)) TO service_role;

COMMIT;
