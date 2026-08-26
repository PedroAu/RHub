-- EMAIL-4: allow aggregate/owner cascades without opening direct version deletes.
BEGIN;

CREATE OR REPLACE FUNCTION public.prevent_published_template_version_mutation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    -- A direct snapshot deletion still has both aggregate parents. During a
    -- legitimate FK cascade, either the template or owner row is already gone
    -- from the deleting transaction and the dependent snapshot may follow it.
    IF EXISTS (
      SELECT 1 FROM public.email_template WHERE id = OLD.template_id
    ) AND EXISTS (
      SELECT 1 FROM auth.users WHERE id = OLD.owner_id
    ) THEN
      RAISE EXCEPTION 'email_template_version_immutable' USING ERRCODE = '55000';
    END IF;
    RETURN OLD;
  END IF;
  IF TG_OP = 'UPDATE' AND NEW IS DISTINCT FROM OLD THEN
    IF NOT OLD.has_been_published
       AND NEW.has_been_published
       AND OLD.status = 'draft'
       AND NEW.status = 'published'
       AND NEW.document IS NOT DISTINCT FROM OLD.document
       AND NEW.html IS NOT DISTINCT FROM OLD.html
       AND NEW.version IS NOT DISTINCT FROM OLD.version
       AND NEW.template_id IS NOT DISTINCT FROM OLD.template_id
       AND NEW.owner_id IS NOT DISTINCT FROM OLD.owner_id THEN
      RETURN NEW;
    END IF;
    RAISE EXCEPTION 'email_template_version_immutable' USING ERRCODE = '55000';
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$;

COMMIT;
