-- =============================================================================
-- Migration 0007 — LGPD purge path: reconcile append-only audit vs. ON DELETE CASCADE
-- Project: RHub v2.0    Author: @data-engineer (Dara)   Date: 2026-07-07
-- Source:  architecture.md §5.1.5 (expurgo LGPD), NFR6 (auditoria append-only)
--          QA gate 3.5 recommendations.future (schema debt discovered by Story 3.5)
-- =============================================================================
-- PROBLEM (débito 0003):
--   `transicao_status.venda_id` is `ON DELETE CASCADE` (§5.1.5 — deleting a venda
--   must purge its history for LGPD). But `trg_transicao_status_no_update` raises
--   UNCONDITIONALLY on every DELETE (NFR6 append-only). The cascade DELETE from
--   `venda` therefore aborts, making NO venda deletable — and transitively no
--   `cliente` with vendas (cliente -> venda is also ON DELETE CASCADE). This
--   breaks the very LGPD purge path that §5.1.5 says the CASCADE exists to serve.
--
-- FIX (decision 2026-07-07):
--   Append-only is meant to block *user tampering*, NOT *compliance purge*. Relax
--   the guard to permit DELETE only inside an explicit, transaction-local purge
--   flagged by dedicated routines. UPDATE stays blocked ALWAYS. Normal DELETE
--   (no flag) stays blocked ALWAYS.
--
--   Purge routines are SECURITY INVOKER, granted to `service_role` ONLY. Rationale:
--   `venda`/`cliente` have FORCE ROW LEVEL SECURITY with policies scoped
--   `TO authenticated` — a SECURITY DEFINER function owned by `postgres` would be
--   subject to FORCE RLS (default-deny for the non-`authenticated` owner) and
--   silently delete zero rows. Running as `service_role` (which has BYPASSRLS)
--   deterministically bypasses RLS. Triggers still fire under BYPASSRLS, so the
--   append-only guard remains in force and the flag remains the gate. §5.1.5 /
--   migration 0001:163: purge is "handled by admin/service_role, not end users".
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- 1) Relax the append-only guard: allow DELETE only during a flagged LGPD purge.
--    UPDATE remains unconditionally blocked. Direct DELETE (no flag) blocked.
--    current_setting(..., true) => missing_ok: returns NULL (not error) when unset;
--    NULL = 'on' is NULL (not true) => blocked. Fail-closed by default.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.transicao_status_append_only()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE'
     AND current_setting('app.lgpd_purge', true) = 'on' THEN
    RETURN OLD;  -- permit cascade DELETE inside an explicit LGPD purge (§5.1.5)
  END IF;

  RAISE EXCEPTION 'transicao_status é append-only (auditoria NFR6): % proibido', TG_OP
    USING ERRCODE = 'restrict_violation';
END;
$$;

COMMENT ON FUNCTION public.transicao_status_append_only() IS
  'Guard append-only (NFR6): bloqueia UPDATE sempre e DELETE fora de um expurgo '
  'LGPD explícito. DELETE só é permitido quando app.lgpd_purge=on (setado '
  'transaction-locally por purge_venda()/purge_cliente(), §5.1.5).';

-- Trigger definition is unchanged (BEFORE UPDATE OR DELETE ... FOR EACH ROW);
-- re-assert idempotently so this migration is self-contained.
DROP TRIGGER IF EXISTS trg_transicao_status_no_update ON public.transicao_status;
CREATE TRIGGER trg_transicao_status_no_update
  BEFORE UPDATE OR DELETE ON public.transicao_status
  FOR EACH ROW EXECUTE FUNCTION public.transicao_status_append_only();

-- -----------------------------------------------------------------------------
-- 2) purge_venda(uuid): LGPD purge of a single venda and its whole subtree
--    (item_venda, participante, pagamento, documento, transicao_status — all
--    ON DELETE CASCADE from venda). SECURITY INVOKER: runs with the caller's
--    privileges; grant restricts callers to service_role (BYPASSRLS).
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.purge_venda(p_venda_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  -- transaction-local flag: reverts automatically on COMMIT/ROLLBACK.
  PERFORM set_config('app.lgpd_purge', 'on', true);
  DELETE FROM public.venda WHERE id = p_venda_id;
  -- reset defensively so later statements in the same tx cannot purge.
  PERFORM set_config('app.lgpd_purge', 'off', true);
END;
$$;

COMMENT ON FUNCTION public.purge_venda(uuid) IS
  'Expurgo LGPD (§5.1.5) de uma venda e todo o seu subtree (cascade). Autoriza '
  'transaction-locally o DELETE no histórico append-only. service_role apenas.';

-- -----------------------------------------------------------------------------
-- 3) purge_cliente(uuid): LGPD purge of a cliente and ALL its vendas.
--    cliente -> venda is ON DELETE CASCADE; each venda cascades its subtree.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.purge_cliente(p_cliente_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
BEGIN
  PERFORM set_config('app.lgpd_purge', 'on', true);
  DELETE FROM public.cliente WHERE id = p_cliente_id;
  PERFORM set_config('app.lgpd_purge', 'off', true);
END;
$$;

COMMENT ON FUNCTION public.purge_cliente(uuid) IS
  'Expurgo LGPD (§5.1.5) de um cliente e todas as suas vendas (cascade em '
  'transicao_status incluído). service_role apenas.';

-- -----------------------------------------------------------------------------
-- 4) Grants: purge is a service_role-only operation. Never end users.
--    Supabase default privileges auto-GRANT EXECUTE on new functions to
--    `anon`/`authenticated`; REVOKE FROM PUBLIC alone does NOT remove those
--    explicit role grants. Since the functions are SECURITY INVOKER and a
--    gestor_interno's RLS policy permits DELETE, an authenticated caller could
--    otherwise purge the append-only history. Revoke from anon/authenticated
--    explicitly and grant ONLY service_role.
-- -----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.purge_venda(uuid)   FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.purge_cliente(uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_venda(uuid)   TO service_role;
GRANT EXECUTE ON FUNCTION public.purge_cliente(uuid) TO service_role;

COMMIT;

-- =============================================================================
-- ROLLBACK (manual — forward-only repo). Run inside a transaction:
-- -----------------------------------------------------------------------------
-- BEGIN;
--   DROP FUNCTION IF EXISTS public.purge_venda(uuid);
--   DROP FUNCTION IF EXISTS public.purge_cliente(uuid);
--   -- Restore the unconditional append-only guard (pre-0007 behaviour):
--   CREATE OR REPLACE FUNCTION public.transicao_status_append_only()
--   RETURNS trigger LANGUAGE plpgsql AS $$
--   BEGIN
--     RAISE EXCEPTION 'transicao_status é append-only (auditoria NFR6): % proibido', TG_OP
--       USING ERRCODE = 'restrict_violation';
--   END;
--   $$;
--   -- NOTE: reverting reintroduces the débito — venda/cliente become undeletable.
-- COMMIT;
-- =============================================================================

-- NOTE (out of scope, tracked separately): purging a `documento` row via cascade
-- removes the DB record but NOT the object in the private storage bucket
-- (`documentos-privados`, 0006). A complete LGPD purge also needs a storage-side
-- delete (server-side, service_role). Route to @data-engineer/@dev when the
-- purge flow is wired end-to-end.
