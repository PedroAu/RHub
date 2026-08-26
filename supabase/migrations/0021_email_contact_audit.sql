-- EMAIL-2 follow-up: preserve minimum audit evidence when a contact is deleted.

BEGIN;

CREATE OR REPLACE FUNCTION public.email_audit_contact_delete()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.email_contact_audit (owner_id, contact_id, action, details)
  VALUES (
    OLD.owner_id,
    OLD.id,
    'deleted',
    jsonb_build_object('email_normalized', OLD.email_normalized, 'origin', OLD.origin)
  );
  RETURN OLD;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_contact_audit_delete ON public.email_contact;
CREATE TRIGGER trg_email_contact_audit_delete
  BEFORE DELETE ON public.email_contact
  FOR EACH ROW EXECUTE FUNCTION public.email_audit_contact_delete();

COMMENT ON FUNCTION public.email_audit_contact_delete() IS
  'Preserves the minimum permitted audit record before an EMAIL contact is removed.';

COMMIT;
