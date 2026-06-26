-- =============================================================================
-- Migration 0001 — Foundation: profiles, role helper, signup trigger, RLS
-- Project: RHub v2.0    Author: @data-engineer (Dara)   Date: 2026-06-24
-- Source:  architecture.md §5 (RLS/LGPD), §7 (auth), §12.1 items 8 & 11
-- =============================================================================
-- NFR4 GATE STATUS: NOT GATED.
--   Foundation domain (profiles/papéis). Architecture §12.1 / spawn brief
--   explicitly state this is NOT under the NFR4 freeze and MAY be applied
--   (needed for Epic 1). Only the SALES domain (migrations 0003-0005) is gated.
-- =============================================================================
-- Implements:
--   - ADR-8  : single papel `gestor_interno` in MVP, `papel` column ready for
--              future granularity (no invented roles — Constitution Art. IV).
--   - ADR-10 : no public signup; users created via Studio/invite.
--   - §5.1.2 : papel read from `profiles` (not editable JWT), via current_papel().
--   - §5.4   : RLS denies unauthenticated; profile R/W own only.
--   - §12.1.8: papel column immutable by the user himself.
--   - §12.1.11: trigger on auth.users insert creates profile gestor_interno.
-- =============================================================================

BEGIN;

-- -----------------------------------------------------------------------------
-- ENUM: papel_usuario
-- MVP has a single member; enum is the extension point for future granularity
-- (e.g. 'operador', 'diretor'). Adding a value later is a non-breaking ALTER.
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'papel_usuario') THEN
    CREATE TYPE public.papel_usuario AS ENUM ('gestor_interno');
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- TABLE: profiles  (1:1 with auth.users)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
  id          uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  nome        text,
  email       text,
  papel       public.papel_usuario NOT NULL DEFAULT 'gestor_interno',
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON TABLE  public.profiles        IS 'Perfil do usuário interno. 1:1 com auth.users. RHub v2.0.';
COMMENT ON COLUMN public.profiles.papel  IS 'Papel de autorização. MVP: gestor_interno único (ADR-8). Imutável pelo próprio usuário (§12.1.8).';

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- HELPER: current_papel()  (security definer)
-- Reads papel from profiles for the authenticated user. Authoritative source of
-- authorization — NOT the (user-editable) JWT metadata. §5.1.2.
-- search_path pinned to defeat search_path hijacking on SECURITY DEFINER fns.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.current_papel()
RETURNS public.papel_usuario
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT papel FROM public.profiles WHERE id = auth.uid();
$$;

COMMENT ON FUNCTION public.current_papel() IS
  'Papel do usuário autenticado lido de profiles (fonte de verdade, não JWT). §5.1.2.';

-- Convenience predicate: is the caller an authenticated internal manager?
CREATE OR REPLACE FUNCTION public.is_gestor_interno()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT auth.uid() IS NOT NULL
     AND EXISTS (
       SELECT 1 FROM public.profiles
       WHERE id = auth.uid() AND papel = 'gestor_interno'
     );
$$;

COMMENT ON FUNCTION public.is_gestor_interno() IS
  'TRUE se o caller é um gestor_interno autenticado. Predicado base das policies do domínio (matriz §5.3).';

-- -----------------------------------------------------------------------------
-- SIGNUP TRIGGER: on auth.users insert -> create profile (gestor_interno)
-- §7 / §12.1.11. No public signup (ADR-10): rows arrive via Studio/invite.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, nome, papel)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data ->> 'nome',
             NEW.raw_user_meta_data ->> 'full_name'),
    'gestor_interno'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.handle_new_user() IS
  'Cria profile (gestor_interno) ao inserir em auth.users. §7/§12.1.11.';

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- -----------------------------------------------------------------------------
-- IMMUTABILITY: a user may NOT change his own `papel` (§12.1.8).
-- Privilege escalation guard. Changing papel must go through service_role
-- (which bypasses RLS but NOT this trigger) -> we allow it only when the
-- session is NOT a normal authenticated end-user editing himself.
-- Strategy: block any UPDATE that changes papel when auth.uid() = row id.
-- service_role / admin tooling updates a *different* user's row, or runs with
-- auth.uid() IS NULL (no JWT) and is therefore allowed.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_self_papel_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.papel IS DISTINCT FROM OLD.papel
     AND auth.uid() IS NOT NULL
     AND auth.uid() = OLD.id THEN
    RAISE EXCEPTION 'profiles.papel é imutável pelo próprio usuário (LGPD/escalonamento — §12.1.8)'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.prevent_self_papel_change() IS
  'Impede que o usuário altere o próprio papel. Anti-escalonamento de privilégio. §12.1.8.';

DROP TRIGGER IF EXISTS trg_profiles_papel_immutable ON public.profiles;
CREATE TRIGGER trg_profiles_papel_immutable
  BEFORE UPDATE OF papel ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.prevent_self_papel_change();

-- -----------------------------------------------------------------------------
-- RLS: profiles — authenticated user reads/updates OWN row only (§5.3).
-- No INSERT policy: rows are created by the SECURITY DEFINER signup trigger,
-- never by the client. No DELETE policy: removal cascades from auth.users
-- (LGPD expurgo path, §5.1.5) — handled by admin/service_role, not end users.
-- -----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

COMMIT;
