-- EMAIL-9: atomic, owner-scoped retention with immutable audit evidence.
BEGIN;

CREATE TABLE IF NOT EXISTS public.email_retention_audit (
  id uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id uuid NOT NULL,
  purged_before timestamptz NOT NULL,
  deliveries_deleted bigint NOT NULL CHECK (deliveries_deleted >= 0),
  events_deleted bigint NOT NULL CHECK (events_deleted >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS email_retention_audit_owner_created_idx
  ON public.email_retention_audit (owner_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.email_retention_audit_immutable()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  RAISE EXCEPTION 'email_retention_audit is append-only: % forbidden', TG_OP;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_retention_audit_immutable
  ON public.email_retention_audit;
CREATE TRIGGER trg_email_retention_audit_immutable
  BEFORE UPDATE OR DELETE ON public.email_retention_audit
  FOR EACH ROW EXECUTE FUNCTION public.email_retention_audit_immutable();

ALTER TABLE public.email_retention_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_retention_audit FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_retention_audit_owner_select
  ON public.email_retention_audit;
CREATE POLICY email_retention_audit_owner_select
  ON public.email_retention_audit
  FOR SELECT TO authenticated
  USING (owner_id = (SELECT auth.uid()) AND public.is_gestor_interno());

CREATE OR REPLACE FUNCTION public.run_email_retention(
  p_before timestamptz,
  p_owner_id uuid DEFAULT NULL
)
RETURNS TABLE (
  retention_owner_id uuid,
  purged_before timestamptz,
  deliveries_deleted bigint,
  events_deleted bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_owner_id uuid;
  v_caller_id uuid := auth.uid();
  v_is_service boolean := auth.role() = 'service_role';
BEGIN
  IF p_before IS NULL OR p_before >= now() THEN
    RAISE EXCEPTION 'retention cutoff must be in the past';
  END IF;
  IF NOT v_is_service AND v_caller_id IS NULL THEN
    RAISE EXCEPTION 'authentication required';
  END IF;
  IF NOT v_is_service AND p_owner_id IS NOT NULL AND p_owner_id <> v_caller_id THEN
    RAISE EXCEPTION 'owner scope forbidden';
  END IF;

  FOR v_owner_id IN
    SELECT owner_id
    FROM (
      SELECT d.owner_id
      FROM public.email_delivery AS d
      WHERE d.created_at < p_before
        AND (p_owner_id IS NULL OR d.owner_id = p_owner_id)
        AND (v_is_service OR d.owner_id = v_caller_id)
      UNION
      SELECT e.owner_id
      FROM public.email_transport_event AS e
      WHERE e.received_at < p_before
        AND (p_owner_id IS NULL OR e.owner_id = p_owner_id)
        AND (v_is_service OR e.owner_id = v_caller_id)
    ) AS owners
  LOOP
    retention_owner_id := v_owner_id;
    purged_before := p_before;

    DELETE FROM public.email_delivery
    WHERE owner_id = v_owner_id AND created_at < p_before;
    GET DIAGNOSTICS deliveries_deleted = ROW_COUNT;

    DELETE FROM public.email_transport_event
    WHERE owner_id = v_owner_id AND received_at < p_before;
    GET DIAGNOSTICS events_deleted = ROW_COUNT;

    INSERT INTO public.email_retention_audit (
      owner_id,
      purged_before,
      deliveries_deleted,
      events_deleted
    ) VALUES (
      v_owner_id,
      p_before,
      deliveries_deleted,
      events_deleted
    );

    RETURN NEXT;
  END LOOP;
END;
$$;

REVOKE ALL ON FUNCTION public.run_email_retention(timestamptz, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.run_email_retention(timestamptz, uuid)
  TO authenticated, service_role;
GRANT SELECT ON TABLE public.email_retention_audit TO authenticated;
GRANT SELECT, INSERT ON TABLE public.email_retention_audit TO service_role;

COMMENT ON FUNCTION public.run_email_retention(timestamptz, uuid) IS
  'Deletes expired delivery/event data atomically per owner and preserves immutable counts.';

COMMIT;
