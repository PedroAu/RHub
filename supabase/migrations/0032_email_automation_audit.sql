-- EMAIL-7: explicit trigger configuration and auditable lifecycle changes.
BEGIN;

ALTER TABLE public.email_automation
  ADD COLUMN IF NOT EXISTS trigger_config jsonb NOT NULL DEFAULT '{}'::jsonb
  CHECK (jsonb_typeof(trigger_config) = 'object');

CREATE TABLE IF NOT EXISTS public.email_automation_audit (
  id             uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id       uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  automation_id  uuid NOT NULL REFERENCES public.email_automation (id) ON DELETE CASCADE,
  action         text NOT NULL CHECK (action IN ('created', 'lifecycle_changed', 'configuration_changed')),
  before_state   jsonb NOT NULL DEFAULT '{}'::jsonb,
  after_state    jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at     timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE FUNCTION public.audit_email_automation_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_action text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'created';
  ELSIF OLD.lifecycle IS DISTINCT FROM NEW.lifecycle THEN
    v_action := 'lifecycle_changed';
  ELSIF (OLD.steps, OLD.trigger, OLD.trigger_config, OLD.goal, OLD.exit_condition, OLD.reentry_policy)
        IS DISTINCT FROM
        (NEW.steps, NEW.trigger, NEW.trigger_config, NEW.goal, NEW.exit_condition, NEW.reentry_policy) THEN
    v_action := 'configuration_changed';
  ELSE
    RETURN NEW;
  END IF;
  INSERT INTO public.email_automation_audit (
    owner_id, automation_id, action, before_state, after_state
  ) VALUES (
    NEW.owner_id,
    NEW.id,
    v_action,
    CASE WHEN TG_OP = 'INSERT' THEN '{}'::jsonb ELSE jsonb_build_object('lifecycle', OLD.lifecycle) END,
    jsonb_build_object('lifecycle', NEW.lifecycle, 'trigger', NEW.trigger)
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_automation_audit ON public.email_automation;
CREATE TRIGGER trg_email_automation_audit
  AFTER INSERT OR UPDATE ON public.email_automation
  FOR EACH ROW EXECUTE FUNCTION public.audit_email_automation_change();

ALTER TABLE public.email_automation_audit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_automation_audit FORCE ROW LEVEL SECURITY;
CREATE POLICY email_automation_audit_owner_select ON public.email_automation_audit
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno());
GRANT SELECT ON TABLE public.email_automation_audit TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_automation_audit TO service_role;

COMMIT;
