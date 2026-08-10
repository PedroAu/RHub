-- Epic 1 auth fix: expose the profile row through the grants that back its RLS policy.
-- The policy in 0001 correctly limits access to the current user's row, but local
-- Supabase starts with table privileges revoked; without these grants requireAuth()
-- receives 42501 and sends an authenticated user back to /login.

BEGIN;

GRANT USAGE ON SCHEMA public TO authenticated, service_role;
GRANT SELECT, UPDATE ON TABLE public.profiles TO authenticated;
GRANT SELECT, UPDATE ON TABLE public.profiles TO service_role;

COMMIT;
