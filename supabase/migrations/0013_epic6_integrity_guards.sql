-- Migration 0013 — Epic 6 integrity guards and controlled transitions
--
-- This migration is intentionally additive.  Migrations 0008–0012 are already
-- applied in some environments and must not be edited in place.  Pipeline code
-- uses the service_role, but triggers below still execute for that role: RLS
-- is not an audit boundary.

BEGIN;

-- -----------------------------------------------------------------------------
-- 1) Append-only audit and quota history
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private_ingestion.epic6_append_only_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = private_ingestion, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION '% is append-only: % is not permitted', TG_TABLE_SCHEMA || '.' || TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$;

DROP TRIGGER IF EXISTS trg_epic6_fact_validation_event_append_only ON warehouse.fact_validation_event;
CREATE TRIGGER trg_epic6_fact_validation_event_append_only
  BEFORE UPDATE OR DELETE ON warehouse.fact_validation_event
  FOR EACH ROW EXECUTE FUNCTION private_ingestion.epic6_append_only_guard();

DROP TRIGGER IF EXISTS trg_epic6_purge_event_append_only ON private_ingestion.purge_event;
CREATE TRIGGER trg_epic6_purge_event_append_only
  BEFORE UPDATE OR DELETE ON private_ingestion.purge_event
  FOR EACH ROW EXECUTE FUNCTION private_ingestion.epic6_append_only_guard();

DROP TRIGGER IF EXISTS trg_epic6_quota_snapshot_append_only ON private_ingestion.quota_snapshot;
CREATE TRIGGER trg_epic6_quota_snapshot_append_only
  BEFORE UPDATE OR DELETE ON private_ingestion.quota_snapshot
  FOR EACH ROW EXECUTE FUNCTION private_ingestion.epic6_append_only_guard();

COMMENT ON FUNCTION private_ingestion.epic6_append_only_guard() IS
  'Fail-closed DB-side guard for Epic 6 audit/quota history.  It also runs for service_role.';

-- -----------------------------------------------------------------------------
-- 2) Staged, atomic document-version promotion
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private_ingestion.epic6_version_transition_guard()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = private_ingestion, knowledge, pg_temp
AS $$
BEGIN
  IF current_setting('app.epic6_version_transition', true) = 'on' THEN
    RETURN NEW;
  END IF;

  IF TG_TABLE_NAME = 'knowledge_document_version'
     AND TG_OP = 'UPDATE'
     AND ((to_jsonb(NEW)->'is_current') IS DISTINCT FROM (to_jsonb(OLD)->'is_current')
          OR (to_jsonb(NEW)->'publication_status') IS DISTINCT FROM (to_jsonb(OLD)->'publication_status')) THEN
    RAISE EXCEPTION 'document version lifecycle changes require promote_document_version()'
      USING ERRCODE = 'restrict_violation';
  END IF;

  IF TG_TABLE_NAME = 'knowledge_document'
     AND TG_OP = 'UPDATE'
     AND (to_jsonb(NEW)->'current_version_id') IS DISTINCT FROM (to_jsonb(OLD)->'current_version_id') THEN
    RAISE EXCEPTION 'current_version_id changes require promote_document_version()'
      USING ERRCODE = 'restrict_violation';
  END IF;

  IF TG_TABLE_NAME = 'source_file_version'
     AND TG_OP = 'UPDATE'
     AND (to_jsonb(NEW)->'lifecycle_status') IS DISTINCT FROM (to_jsonb(OLD)->'lifecycle_status') THEN
    RAISE EXCEPTION 'source lifecycle changes require promote_document_version()'
      USING ERRCODE = 'restrict_violation';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_epic6_version_transition ON knowledge.knowledge_document_version;
CREATE TRIGGER trg_epic6_version_transition
  BEFORE UPDATE ON knowledge.knowledge_document_version
  FOR EACH ROW EXECUTE FUNCTION private_ingestion.epic6_version_transition_guard();

DROP TRIGGER IF EXISTS trg_epic6_document_current_transition ON knowledge.knowledge_document;
CREATE TRIGGER trg_epic6_document_current_transition
  BEFORE UPDATE ON knowledge.knowledge_document
  FOR EACH ROW EXECUTE FUNCTION private_ingestion.epic6_version_transition_guard();

DROP TRIGGER IF EXISTS trg_epic6_source_lifecycle_transition ON private_ingestion.source_file_version;
CREATE TRIGGER trg_epic6_source_lifecycle_transition
  BEFORE UPDATE ON private_ingestion.source_file_version
  FOR EACH ROW EXECUTE FUNCTION private_ingestion.epic6_version_transition_guard();

CREATE OR REPLACE FUNCTION private_ingestion.promote_document_version(p_document_version_id uuid)
RETURNS TABLE(document_id uuid, previous_version_id uuid, current_version_id uuid)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = private_ingestion, knowledge, warehouse, public, pg_temp
AS $$
DECLARE
  v_document knowledge.knowledge_document%ROWTYPE;
  v_version knowledge.knowledge_document_version%ROWTYPE;
  v_source private_ingestion.source_file_version%ROWTYPE;
  v_previous uuid;
  v_chunk_count bigint;
  v_bad_chunk_count bigint;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'promote_document_version is service_role-only' USING ERRCODE = 'insufficient_privilege';
  END IF;

  SELECT * INTO v_version
    FROM knowledge.knowledge_document_version
   WHERE id = p_document_version_id
   FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'document version not found' USING ERRCODE = 'no_data_found';
  END IF;

  SELECT * INTO v_document
    FROM knowledge.knowledge_document
   WHERE id = v_version.document_id
   FOR UPDATE;

  SELECT * INTO v_source
    FROM private_ingestion.source_file_version
   WHERE id = v_version.source_version_id
   FOR UPDATE;
  IF v_source.storage_state = 'purged' OR v_source.lifecycle_status = 'invalid' THEN
    RAISE EXCEPTION 'purged or invalid source version cannot be promoted' USING ERRCODE = 'check_violation';
  END IF;

  SELECT count(*) INTO v_chunk_count
    FROM knowledge.knowledge_chunk
   WHERE document_version_id = v_version.id;
  SELECT count(*) INTO v_bad_chunk_count
    FROM knowledge.knowledge_chunk
   WHERE document_version_id = v_version.id
     AND status <> 'ready';
  IF v_chunk_count = 0 OR v_bad_chunk_count > 0 THEN
    RAISE EXCEPTION 'document version is not staged/verified: chunks=% bad_chunks=%', v_chunk_count, v_bad_chunk_count
      USING ERRCODE = 'check_violation';
  END IF;

  v_previous := v_document.current_version_id;
  PERFORM set_config('app.epic6_version_transition', 'on', true);

  UPDATE knowledge.knowledge_document_version
     SET is_current = false,
         publication_status = 'superseded'
   WHERE knowledge.knowledge_document_version.document_id = v_document.id
     AND knowledge.knowledge_document_version.id <> v_version.id
     AND knowledge.knowledge_document_version.is_current;

  UPDATE private_ingestion.source_file_version
     SET lifecycle_status = 'superseded'
   WHERE source_file_id = v_source.source_file_id
     AND id <> v_source.id
     AND lifecycle_status = 'current';

  UPDATE knowledge.knowledge_document_version
     SET is_current = true,
         publication_status = 'published',
         published_at = COALESCE(published_at, now())
   WHERE id = v_version.id;

  UPDATE knowledge.knowledge_document
     SET current_version_id = v_version.id
   WHERE id = v_document.id;

  UPDATE private_ingestion.source_file_version
     SET lifecycle_status = 'current'
   WHERE id = v_source.id;

  UPDATE private_ingestion.source_file
     SET latest_version_id = v_source.id
   WHERE id = v_source.source_file_id;

  PERFORM set_config('app.epic6_version_transition', 'off', true);
  RETURN QUERY SELECT v_document.id, v_previous, v_version.id;
EXCEPTION
  WHEN OTHERS THEN
    PERFORM set_config('app.epic6_version_transition', 'off', true);
    RAISE;
END;
$$;

REVOKE ALL ON FUNCTION private_ingestion.promote_document_version(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private_ingestion.promote_document_version(uuid) TO service_role;

CREATE OR REPLACE FUNCTION private_ingestion.invalidate_document_version(p_document_version_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = private_ingestion, knowledge, pg_temp
AS $$
DECLARE v_is_current boolean;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'invalidate_document_version is service_role-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT is_current INTO v_is_current
    FROM knowledge.knowledge_document_version
   WHERE id = p_document_version_id
   FOR UPDATE;
  IF NOT FOUND THEN RETURN; END IF;
  IF v_is_current THEN
    RAISE EXCEPTION 'current document version cannot be invalidated without a replacement'
      USING ERRCODE = 'check_violation';
  END IF;
  PERFORM set_config('app.epic6_version_transition', 'on', true);
  UPDATE knowledge.knowledge_document_version
     SET publication_status = 'invalid', is_current = false
   WHERE id = p_document_version_id;
  PERFORM set_config('app.epic6_version_transition', 'off', true);
EXCEPTION
  WHEN OTHERS THEN
    PERFORM set_config('app.epic6_version_transition', 'off', true);
    RAISE;
END;
$$;

REVOKE ALL ON FUNCTION private_ingestion.invalidate_document_version(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private_ingestion.invalidate_document_version(uuid) TO service_role;

-- -----------------------------------------------------------------------------
-- 3) Persistent quota reservations (serialised by a transaction advisory lock)
-- -----------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typnamespace = 'private_ingestion'::regnamespace AND typname = 'quota_reservation_status') THEN
    CREATE TYPE private_ingestion.quota_reservation_status AS ENUM ('reserved', 'consumed', 'released', 'blocked');
  END IF;
END;
$$;

CREATE TABLE IF NOT EXISTS private_ingestion.quota_reservation (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  run_id uuid NOT NULL REFERENCES private_ingestion.ingestion_run(id) ON DELETE RESTRICT,
  status private_ingestion.quota_reservation_status NOT NULL DEFAULT 'reserved',
  db_bytes_used bigint NOT NULL CHECK (db_bytes_used >= 0),
  storage_bytes_used bigint NOT NULL CHECK (storage_bytes_used >= 0),
  reserved_db_bytes bigint NOT NULL CHECK (reserved_db_bytes >= 0),
  reserved_storage_bytes bigint NOT NULL CHECK (reserved_storage_bytes >= 0),
  consumed_db_bytes bigint NOT NULL DEFAULT 0 CHECK (consumed_db_bytes >= 0),
  consumed_storage_bytes bigint NOT NULL DEFAULT 0 CHECK (consumed_storage_bytes >= 0),
  db_limit_bytes bigint NOT NULL CHECK (db_limit_bytes > 0),
  storage_limit_bytes bigint NOT NULL CHECK (storage_limit_bytes > 0),
  guard_ratio numeric(5,4) NOT NULL CHECK (guard_ratio > 0 AND guard_ratio <= 1),
  measured_at timestamptz NOT NULL DEFAULT now(),
  released_at timestamptz,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE private_ingestion.quota_snapshot
  ADD COLUMN IF NOT EXISTS reservation_id uuid REFERENCES private_ingestion.quota_reservation(id) ON DELETE SET NULL;

DROP TRIGGER IF EXISTS trg_epic6_quota_reservation_updated_at ON private_ingestion.quota_reservation;
CREATE TRIGGER trg_epic6_quota_reservation_updated_at
  BEFORE UPDATE ON private_ingestion.quota_reservation
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE INDEX IF NOT EXISTS quota_reservation_run_idx ON private_ingestion.quota_reservation(run_id, created_at DESC);
CREATE INDEX IF NOT EXISTS quota_reservation_active_idx ON private_ingestion.quota_reservation(status)
  WHERE status = 'reserved';

ALTER TABLE private_ingestion.quota_reservation ENABLE ROW LEVEL SECURITY;
ALTER TABLE private_ingestion.quota_reservation FORCE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS epic6_select_gestor ON private_ingestion.quota_reservation;
CREATE POLICY epic6_select_gestor ON private_ingestion.quota_reservation
  FOR SELECT TO authenticated USING (public.is_gestor_interno());

GRANT SELECT ON private_ingestion.quota_reservation TO authenticated;
GRANT SELECT, INSERT, UPDATE ON private_ingestion.quota_reservation TO service_role;

CREATE OR REPLACE FUNCTION private_ingestion.reserve_quota(
  p_run_id uuid,
  p_db_bytes_used bigint,
  p_storage_bytes_used bigint,
  p_estimated_db_delta bigint,
  p_estimated_storage_delta bigint,
  p_db_limit_bytes bigint,
  p_storage_limit_bytes bigint,
  p_guard_ratio numeric DEFAULT 0.8
)
RETURNS TABLE(reservation_id uuid, decision private_ingestion.quota_decision, db_after bigint, storage_after bigint)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = private_ingestion, public, pg_temp
AS $$
DECLARE
  v_id uuid;
  v_db_reserved bigint;
  v_storage_reserved bigint;
  v_db_after bigint;
  v_storage_after bigint;
  v_decision private_ingestion.quota_decision;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'reserve_quota is service_role-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF p_db_bytes_used < 0 OR p_storage_bytes_used < 0 OR p_estimated_db_delta < 0 OR p_estimated_storage_delta < 0
     OR p_db_limit_bytes <= 0 OR p_storage_limit_bytes <= 0 OR p_guard_ratio <= 0 OR p_guard_ratio > 1 THEN
    RAISE EXCEPTION 'invalid quota measurement' USING ERRCODE = 'check_violation';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('rhub.epic6.quota', 0));
  SELECT COALESCE(sum(reserved_db_bytes), 0), COALESCE(sum(reserved_storage_bytes), 0)
    INTO v_db_reserved, v_storage_reserved
    FROM private_ingestion.quota_reservation
   WHERE status = 'reserved';
  v_db_after := p_db_bytes_used + v_db_reserved + p_estimated_db_delta;
  v_storage_after := p_storage_bytes_used + v_storage_reserved + p_estimated_storage_delta;
  v_decision := CASE
    WHEN v_db_after <= floor(p_db_limit_bytes * p_guard_ratio)
     AND v_storage_after <= floor(p_storage_limit_bytes * p_guard_ratio) THEN 'allow'::private_ingestion.quota_decision
    WHEN p_db_bytes_used > p_db_limit_bytes OR p_storage_bytes_used > p_storage_limit_bytes THEN 'quota_blocked'::private_ingestion.quota_decision
    ELSE 'pause'::private_ingestion.quota_decision
  END;
  INSERT INTO private_ingestion.quota_reservation(
    run_id, status, db_bytes_used, storage_bytes_used, reserved_db_bytes, reserved_storage_bytes,
    db_limit_bytes, storage_limit_bytes, guard_ratio
  ) VALUES (
    p_run_id, CASE WHEN v_decision = 'allow' THEN 'reserved'::private_ingestion.quota_reservation_status ELSE 'blocked'::private_ingestion.quota_reservation_status END,
    p_db_bytes_used, p_storage_bytes_used, p_estimated_db_delta, p_estimated_storage_delta,
    p_db_limit_bytes, p_storage_limit_bytes, p_guard_ratio
  ) RETURNING id INTO v_id;
  INSERT INTO private_ingestion.quota_snapshot(
    run_id, db_bytes_used, storage_bytes_used, estimated_db_delta, estimated_storage_delta,
    guard_ratio, decision, provider_payload, reservation_id
  ) VALUES (
    p_run_id, p_db_bytes_used, p_storage_bytes_used, p_estimated_db_delta, p_estimated_storage_delta,
    p_guard_ratio, v_decision, jsonb_build_object('reservation_id', v_id, 'phase', 'reserve'), v_id
  );
  RETURN QUERY SELECT v_id, v_decision, v_db_after, v_storage_after;
END;
$$;

CREATE OR REPLACE FUNCTION private_ingestion.revalidate_quota(
  p_reservation_id uuid,
  p_db_bytes_used bigint,
  p_storage_bytes_used bigint,
  p_estimated_db_delta bigint DEFAULT NULL,
  p_estimated_storage_delta bigint DEFAULT NULL
)
RETURNS TABLE(decision private_ingestion.quota_decision, db_after bigint, storage_after bigint)
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = private_ingestion, public, pg_temp
AS $$
DECLARE
  v_res private_ingestion.quota_reservation%ROWTYPE;
  v_db_reserved bigint;
  v_storage_reserved bigint;
  v_db_delta bigint;
  v_storage_delta bigint;
  v_db_after bigint;
  v_storage_after bigint;
  v_decision private_ingestion.quota_decision;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'revalidate_quota is service_role-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended('rhub.epic6.quota', 0));
  SELECT * INTO v_res FROM private_ingestion.quota_reservation WHERE id = p_reservation_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'quota reservation not found' USING ERRCODE = 'no_data_found'; END IF;
  IF v_res.status <> 'reserved' THEN
    RETURN QUERY SELECT CASE WHEN v_res.status = 'blocked' THEN 'quota_blocked'::private_ingestion.quota_decision ELSE 'unknown'::private_ingestion.quota_decision END,
      p_db_bytes_used, p_storage_bytes_used;
    RETURN;
  END IF;
  v_db_delta := COALESCE(p_estimated_db_delta, v_res.reserved_db_bytes);
  v_storage_delta := COALESCE(p_estimated_storage_delta, v_res.reserved_storage_bytes);
  SELECT COALESCE(sum(reserved_db_bytes), 0), COALESCE(sum(reserved_storage_bytes), 0)
    INTO v_db_reserved, v_storage_reserved
    FROM private_ingestion.quota_reservation
   WHERE status = 'reserved' AND id <> p_reservation_id;
  v_db_after := p_db_bytes_used + v_db_reserved + v_db_delta;
  v_storage_after := p_storage_bytes_used + v_storage_reserved + v_storage_delta;
  v_decision := CASE
    WHEN v_db_after <= floor(v_res.db_limit_bytes * v_res.guard_ratio)
     AND v_storage_after <= floor(v_res.storage_limit_bytes * v_res.guard_ratio) THEN 'allow'::private_ingestion.quota_decision
    WHEN p_db_bytes_used > v_res.db_limit_bytes OR p_storage_bytes_used > v_res.storage_limit_bytes THEN 'quota_blocked'::private_ingestion.quota_decision
    ELSE 'pause'::private_ingestion.quota_decision
  END;
  UPDATE private_ingestion.quota_reservation
     SET db_bytes_used = p_db_bytes_used,
         storage_bytes_used = p_storage_bytes_used,
         reserved_db_bytes = v_db_delta,
         reserved_storage_bytes = v_storage_delta,
         status = CASE WHEN v_decision = 'allow' THEN status ELSE 'blocked'::private_ingestion.quota_reservation_status END,
         measured_at = now()
   WHERE id = p_reservation_id;
  INSERT INTO private_ingestion.quota_snapshot(
    run_id, db_bytes_used, storage_bytes_used, estimated_db_delta, estimated_storage_delta,
    guard_ratio, decision, provider_payload, reservation_id
  ) VALUES (
    v_res.run_id, p_db_bytes_used, p_storage_bytes_used, v_db_delta, v_storage_delta,
    v_res.guard_ratio, v_decision, jsonb_build_object('reservation_id', p_reservation_id, 'phase', 'revalidate'), p_reservation_id
  );
  RETURN QUERY SELECT v_decision, v_db_after, v_storage_after;
END;
$$;

CREATE OR REPLACE FUNCTION private_ingestion.consume_quota(
  p_reservation_id uuid,
  p_db_bytes_used bigint,
  p_storage_bytes_used bigint
)
RETURNS private_ingestion.quota_reservation
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = private_ingestion, public, pg_temp
AS $$
DECLARE v_row private_ingestion.quota_reservation%ROWTYPE;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'consume_quota is service_role-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE private_ingestion.quota_reservation
     SET status = 'consumed', consumed_db_bytes = GREATEST(p_db_bytes_used, 0), consumed_storage_bytes = GREATEST(p_storage_bytes_used, 0),
         consumed_at = now(), reserved_db_bytes = 0, reserved_storage_bytes = 0
   WHERE id = p_reservation_id AND status = 'reserved'
   RETURNING * INTO v_row;
  IF NOT FOUND THEN
    SELECT * INTO v_row FROM private_ingestion.quota_reservation WHERE id = p_reservation_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'quota reservation not found' USING ERRCODE = 'no_data_found'; END IF;
  END IF;
  RETURN v_row;
END;
$$;

CREATE OR REPLACE FUNCTION private_ingestion.release_quota(p_reservation_id uuid)
RETURNS private_ingestion.quota_reservation
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = private_ingestion, public, pg_temp
AS $$
DECLARE v_row private_ingestion.quota_reservation%ROWTYPE;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'release_quota is service_role-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  UPDATE private_ingestion.quota_reservation
     SET status = 'released', released_at = now(), reserved_db_bytes = 0, reserved_storage_bytes = 0
   WHERE id = p_reservation_id AND status = 'reserved'
   RETURNING * INTO v_row;
  IF NOT FOUND THEN SELECT * INTO v_row FROM private_ingestion.quota_reservation WHERE id = p_reservation_id; END IF;
  IF v_row.id IS NULL THEN RAISE EXCEPTION 'quota reservation not found' USING ERRCODE = 'no_data_found'; END IF;
  RETURN v_row;
END;
$$;

REVOKE ALL ON FUNCTION private_ingestion.reserve_quota(uuid, bigint, bigint, bigint, bigint, bigint, bigint, numeric) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private_ingestion.revalidate_quota(uuid, bigint, bigint, bigint, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private_ingestion.consume_quota(uuid, bigint, bigint) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private_ingestion.release_quota(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private_ingestion.reserve_quota(uuid, bigint, bigint, bigint, bigint, bigint, bigint, numeric) TO service_role;
GRANT EXECUTE ON FUNCTION private_ingestion.revalidate_quota(uuid, bigint, bigint, bigint, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION private_ingestion.consume_quota(uuid, bigint, bigint) TO service_role;
GRANT EXECUTE ON FUNCTION private_ingestion.release_quota(uuid) TO service_role;

-- -----------------------------------------------------------------------------
-- 4) Target-aware, idempotent purge runner (DB half of Storage purge)
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION private_ingestion.prepare_purge_target(p_request_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = private_ingestion, knowledge, warehouse, public, pg_temp
AS $$
DECLARE
  v_request private_ingestion.purge_request%ROWTYPE;
  v_version_ids uuid[] := ARRAY[]::uuid[];
  v_source_version_ids uuid[] := ARRAY[]::uuid[];
  v_version_id uuid;
  v_source_version_id uuid;
  v_fact_ids uuid[] := ARRAY[]::uuid[];
  v_chunk_ids uuid[] := ARRAY[]::uuid[];
  v_storage_paths jsonb := '[]'::jsonb;
  v_document_id uuid;
  v_count_versions bigint := 0;
  v_count_chunks bigint := 0;
  v_count_embeddings bigint := 0;
  v_count_facts bigint := 0;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'prepare_purge_target is service_role-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO v_request FROM private_ingestion.purge_request WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'purge request not found' USING ERRCODE = 'no_data_found'; END IF;
  IF v_request.status = 'completed' THEN
    RETURN jsonb_build_object('request_id', p_request_id, 'status', 'completed', 'idempotent', true);
  END IF;
  IF v_request.status = 'executing' THEN
    -- A worker may crash after the DB half succeeds and before Storage removal.
    -- Return the retained object keys so the same request can be reconciled.
    SELECT COALESCE(jsonb_agg(sv.storage_object_path) FILTER (WHERE sv.storage_object_path IS NOT NULL), '[]'::jsonb)
      INTO v_storage_paths
      FROM private_ingestion.source_file_version sv
     WHERE (v_request.target_type = 'storage_object' AND sv.id = v_request.target_id)
        OR (v_request.target_type = 'version' AND sv.id IN (
             SELECT source_version_id FROM knowledge.knowledge_document_version WHERE id = v_request.target_id
           ))
        OR (v_request.target_type = 'document' AND sv.id IN (
             SELECT v.source_version_id FROM knowledge.knowledge_document_version v WHERE v.document_id = v_request.target_id
           ));
    RETURN jsonb_build_object('request_id', p_request_id, 'status', 'executing', 'idempotent', true,
      'target_type', v_request.target_type, 'target_id', v_request.target_id, 'storage_object_paths', v_storage_paths);
  END IF;
  IF v_request.status <> 'approved' THEN
    RAISE EXCEPTION 'purge request must be approved' USING ERRCODE = 'check_violation';
  END IF;

  CASE v_request.target_type
    WHEN 'document' THEN
      v_document_id := v_request.target_id;
      SELECT COALESCE(array_agg(id), ARRAY[]::uuid[]) INTO v_version_ids
        FROM knowledge.knowledge_document_version WHERE document_id = v_document_id;
      SELECT COALESCE(array_agg(source_version_id), ARRAY[]::uuid[]) INTO v_source_version_ids
        FROM knowledge.knowledge_document_version WHERE document_id = v_document_id;
    WHEN 'version' THEN
      SELECT document_id, source_version_id INTO v_document_id, v_source_version_id
        FROM knowledge.knowledge_document_version WHERE id = v_request.target_id;
      v_version_ids := ARRAY[v_request.target_id];
      v_source_version_ids := CASE WHEN v_source_version_id IS NULL THEN ARRAY[]::uuid[] ELSE ARRAY[v_source_version_id] END;
    WHEN 'fact' THEN
      SELECT document_version_id INTO v_version_id FROM warehouse.fact_record WHERE id = v_request.target_id;
      v_version_ids := CASE WHEN v_version_id IS NULL THEN ARRAY[]::uuid[] ELSE ARRAY[v_version_id] END;
      v_fact_ids := ARRAY[v_request.target_id];
      IF v_version_id IS NOT NULL THEN
        SELECT document_id INTO v_document_id FROM knowledge.knowledge_document_version WHERE id = v_version_id;
      END IF;
    WHEN 'chunk' THEN
      SELECT document_version_id INTO v_version_id FROM knowledge.knowledge_chunk WHERE id = v_request.target_id;
      v_version_ids := CASE WHEN v_version_id IS NULL THEN ARRAY[]::uuid[] ELSE ARRAY[v_version_id] END;
      v_chunk_ids := ARRAY[v_request.target_id];
      IF v_version_id IS NOT NULL THEN
        SELECT document_id INTO v_document_id FROM knowledge.knowledge_document_version WHERE id = v_version_id;
      END IF;
    WHEN 'storage_object' THEN
      SELECT id INTO v_version_id FROM private_ingestion.source_file_version WHERE id = v_request.target_id;
      v_version_ids := CASE WHEN v_version_id IS NULL THEN ARRAY[]::uuid[] ELSE ARRAY[v_version_id] END;
      v_source_version_ids := v_version_ids;
      SELECT document_id INTO v_document_id FROM knowledge.knowledge_document_version WHERE source_version_id = v_request.target_id;
  END CASE;

  SELECT COALESCE(jsonb_agg(storage_object_path) FILTER (WHERE storage_object_path IS NOT NULL), '[]'::jsonb)
    INTO v_storage_paths
    FROM private_ingestion.source_file_version
   WHERE id = ANY(v_source_version_ids)
     AND v_request.target_type IN ('document', 'version', 'storage_object');
  SELECT count(*) INTO v_count_versions
    FROM knowledge.knowledge_document_version
   WHERE id = ANY(v_version_ids)
     AND v_request.target_type IN ('document', 'version');
  SELECT count(*) INTO v_count_chunks
    FROM knowledge.knowledge_chunk
   WHERE (v_request.target_type = 'chunk' AND id = ANY(v_chunk_ids))
      OR (v_request.target_type IN ('document', 'version') AND document_version_id = ANY(v_version_ids));
  SELECT count(*) INTO v_count_embeddings
    FROM knowledge.chunk_embedding e JOIN knowledge.knowledge_chunk c ON c.id = e.chunk_id
   WHERE (v_request.target_type = 'chunk' AND c.id = ANY(v_chunk_ids))
      OR (v_request.target_type IN ('document', 'version') AND c.document_version_id = ANY(v_version_ids));
  SELECT count(*) INTO v_count_facts
    FROM warehouse.fact_record
   WHERE (v_request.target_type = 'fact' AND id = ANY(v_fact_ids))
      OR (v_request.target_type IN ('document', 'version') AND document_version_id = ANY(v_version_ids));

  PERFORM set_config('app.epic6_version_transition', 'on', true);
  DELETE FROM knowledge.chunk_embedding e USING knowledge.knowledge_chunk c
   WHERE c.id = e.chunk_id
     AND ((v_request.target_type = 'chunk' AND c.id = ANY(v_chunk_ids))
       OR (v_request.target_type IN ('document', 'version') AND c.document_version_id = ANY(v_version_ids)));
  UPDATE knowledge.knowledge_chunk SET status = 'purged', text = '[conteúdo expurgado]'
   WHERE (v_request.target_type = 'chunk' AND id = ANY(v_chunk_ids))
      OR (v_request.target_type IN ('document', 'version') AND document_version_id = ANY(v_version_ids));
  UPDATE warehouse.fact_record
     SET validation_status = 'rejected', sensitivity = 'quarantined', value_kind = 'text',
         text_value = '[conteúdo expurgado]', numeric_value = NULL, date_value = NULL,
         boolean_value = NULL, json_value = NULL
   WHERE (v_request.target_type = 'fact' AND id = ANY(v_fact_ids))
      OR (v_request.target_type IN ('document', 'version') AND document_version_id = ANY(v_version_ids));
  UPDATE knowledge.knowledge_document_version
     SET normalized_text = NULL, publication_status = 'invalid', is_current = false
   WHERE id = ANY(v_version_ids)
     AND v_request.target_type IN ('document', 'version');
  UPDATE private_ingestion.source_file_version
     SET storage_state = 'purged'
   WHERE id = ANY(v_source_version_ids)
     AND v_request.target_type IN ('document', 'version', 'storage_object');
  IF v_document_id IS NOT NULL AND v_request.target_type = 'document' THEN
    UPDATE knowledge.knowledge_document SET deleted_at = COALESCE(deleted_at, now()), current_version_id = NULL WHERE id = v_document_id;
  ELSIF v_document_id IS NOT NULL AND v_request.target_type = 'version' THEN
    UPDATE knowledge.knowledge_document SET current_version_id = NULL WHERE id = v_document_id AND current_version_id = ANY(v_version_ids);
  END IF;
  PERFORM set_config('app.epic6_version_transition', 'off', true);

  UPDATE private_ingestion.purge_request SET status = 'executing'::private_ingestion.purge_status WHERE id = p_request_id;
  INSERT INTO private_ingestion.purge_event(request_id, target_type, target_id, action, affected_counts, run_digest)
  VALUES (
    p_request_id, v_request.target_type, v_request.target_id, 'deleted_content',
    jsonb_build_object('versions', v_count_versions, 'chunks', v_count_chunks, 'embeddings', v_count_embeddings, 'facts', v_count_facts),
    encode(extensions.digest(p_request_id::text || ':' || v_request.target_id::text || ':' || clock_timestamp()::text, 'sha256'), 'hex')
  );
  RETURN jsonb_build_object('request_id', p_request_id, 'status', 'executing', 'target_type', v_request.target_type,
    'target_id', v_request.target_id, 'version_ids', to_jsonb(v_version_ids), 'storage_object_paths', v_storage_paths,
    'affected_counts', jsonb_build_object('versions', v_count_versions, 'chunks', v_count_chunks, 'embeddings', v_count_embeddings, 'facts', v_count_facts));
EXCEPTION
  WHEN OTHERS THEN
    PERFORM set_config('app.epic6_version_transition', 'off', true);
    RAISE;
END;
$$;

CREATE OR REPLACE FUNCTION private_ingestion.finalize_purge_target(
  p_request_id uuid,
  p_result_digest char(64),
  p_storage_removed boolean DEFAULT false,
  p_storage_object_count bigint DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = private_ingestion, public, pg_temp
AS $$
DECLARE v_request private_ingestion.purge_request%ROWTYPE;
BEGIN
  IF current_user NOT IN ('service_role', 'postgres') THEN
    RAISE EXCEPTION 'finalize_purge_target is service_role-only' USING ERRCODE = 'insufficient_privilege';
  END IF;
  SELECT * INTO v_request FROM private_ingestion.purge_request WHERE id = p_request_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'purge request not found' USING ERRCODE = 'no_data_found'; END IF;
  IF v_request.status = 'completed' THEN RETURN jsonb_build_object('request_id', p_request_id, 'status', 'completed', 'idempotent', true); END IF;
  IF v_request.status <> 'executing' THEN RAISE EXCEPTION 'purge request is not executing' USING ERRCODE = 'check_violation'; END IF;
  IF p_storage_removed THEN
    -- The path is retained until the server-side Storage delete succeeds.  This
    -- makes retry/reconciliation possible without losing the object key.
    UPDATE private_ingestion.source_file_version sv
       SET storage_object_path = NULL
     WHERE (
       (v_request.target_type = 'storage_object' AND sv.id = v_request.target_id)
       OR (v_request.target_type = 'version' AND sv.id IN (
         SELECT source_version_id FROM knowledge.knowledge_document_version WHERE id = v_request.target_id
       ))
       OR (v_request.target_type = 'document' AND sv.id IN (
         SELECT v.source_version_id FROM knowledge.knowledge_document_version v
          WHERE v.document_id = v_request.target_id
       ))
     );
    INSERT INTO private_ingestion.purge_event(request_id, target_type, target_id, action, affected_counts, run_digest)
    VALUES (p_request_id, v_request.target_type, v_request.target_id, 'storage_removed', jsonb_build_object('objects', p_storage_object_count), p_result_digest);
  ELSE
    INSERT INTO private_ingestion.purge_event(request_id, target_type, target_id, action, affected_counts, run_digest)
    VALUES (p_request_id, v_request.target_type, v_request.target_id, 'audit_retained', jsonb_build_object('storage_objects_pending', p_storage_object_count), p_result_digest);
  END IF;
  UPDATE private_ingestion.purge_request
     SET status = (CASE WHEN p_storage_removed OR p_storage_object_count = 0 THEN 'completed' ELSE 'failed' END)::private_ingestion.purge_status,
         completed_at = CASE WHEN p_storage_removed OR p_storage_object_count = 0 THEN now() ELSE NULL END,
         result_digest = p_result_digest
   WHERE id = p_request_id;
  SELECT * INTO v_request FROM private_ingestion.purge_request WHERE id = p_request_id;
  RETURN to_jsonb(v_request);
END;
$$;

REVOKE ALL ON FUNCTION private_ingestion.prepare_purge_target(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION private_ingestion.finalize_purge_target(uuid, char(64), boolean, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION private_ingestion.prepare_purge_target(uuid) TO service_role;
GRANT EXECUTE ON FUNCTION private_ingestion.finalize_purge_target(uuid, char(64), boolean, bigint) TO service_role;

COMMIT;
