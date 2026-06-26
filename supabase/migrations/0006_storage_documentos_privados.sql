-- =============================================================================
-- Migration 0006 — Storage: private bucket `documentos-privados` + policies
-- Project: RHub v2.0    Author: @data-engineer (Dara)   Date: 2026-06-24
-- Source:  architecture.md §5.1.4, ADR-9, §12.1 item 9 (FR9/NFR3)
-- =============================================================================
-- NFR4 GATE STATUS: NOT directly gated (infra), but operationally tied to the
--   gated `documento` table. The bucket itself is a stable infra object; safe
--   to create. The documents it stores belong to the (gated) sales domain.
-- -----------------------------------------------------------------------------
-- Implements ADR-9 / §5.1.4:
--   * Bucket PRIVADO (public=false). Nunca bucket público — documentos contêm
--     dados sensíveis de órgãos públicos (LGPD).
--   * Acesso só via SIGNED URL emitida server-side após checar sessão.
--   * No anonymous access. Authenticated managers may upload/read/update/delete
--     objects in this bucket (the app gates the actual flow to signed URLs).
-- =============================================================================

BEGIN;

-- Create the private bucket (idempotent).
INSERT INTO storage.buckets (id, name, public)
VALUES ('documentos-privados', 'documentos-privados', false)
ON CONFLICT (id) DO UPDATE SET public = EXCLUDED.public;

-- storage.objects already has RLS enabled by Supabase. We add scoped policies
-- for our bucket. Unauthenticated/anon get NOTHING (no policy grants them).

DROP POLICY IF EXISTS docs_priv_select_gestor ON storage.objects;
CREATE POLICY docs_priv_select_gestor ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'documentos-privados' AND public.is_gestor_interno());

DROP POLICY IF EXISTS docs_priv_insert_gestor ON storage.objects;
CREATE POLICY docs_priv_insert_gestor ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documentos-privados' AND public.is_gestor_interno());

DROP POLICY IF EXISTS docs_priv_update_gestor ON storage.objects;
CREATE POLICY docs_priv_update_gestor ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'documentos-privados' AND public.is_gestor_interno())
  WITH CHECK (bucket_id = 'documentos-privados' AND public.is_gestor_interno());

DROP POLICY IF EXISTS docs_priv_delete_gestor ON storage.objects;
CREATE POLICY docs_priv_delete_gestor ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'documentos-privados' AND public.is_gestor_interno());

COMMIT;
