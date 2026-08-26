-- EMAIL-7: wire new_contact and tag_added database events to active automations.
BEGIN;

CREATE OR REPLACE FUNCTION public.trigger_email_automation_new_contact()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO public.email_automation_run (
    owner_id, automation_id, contact_id, trigger_key, status,
    current_step, next_run_at, timeline
  )
  SELECT automation.owner_id, automation.id, NEW.id,
    'new_contact:' || NEW.id::text, 'running', 0, NULL,
    jsonb_build_array(jsonb_build_object(
      'event', 'triggered', 'trigger_key', 'new_contact:' || NEW.id::text,
      'goal', automation.goal, 'reentry_policy', automation.reentry_policy
    ))
  FROM public.email_automation automation
  WHERE automation.owner_id = NEW.owner_id
    AND automation.lifecycle = 'active'
    AND automation.trigger = 'new_contact'
    AND (
      automation.reentry_policy = 'allow'
      OR NOT EXISTS (
        SELECT 1 FROM public.email_automation_run previous
        WHERE previous.automation_id = automation.id
          AND previous.contact_id = NEW.id
      )
    )
  ON CONFLICT (automation_id, contact_id, trigger_key) DO NOTHING;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.trigger_email_automation_tag_added()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE v_owner_id uuid; v_tag_name text;
BEGIN
  SELECT contact.owner_id, tag.name INTO v_owner_id, v_tag_name
  FROM public.email_contact contact
  JOIN public.email_tag tag ON tag.id = NEW.tag_id
  WHERE contact.id = NEW.contact_id AND tag.owner_id = contact.owner_id;
  IF v_owner_id IS NULL THEN RETURN NEW; END IF;

  INSERT INTO public.email_automation_run (
    owner_id, automation_id, contact_id, trigger_key, status,
    current_step, next_run_at, timeline
  )
  SELECT automation.owner_id, automation.id, NEW.contact_id,
    'tag_added:' || NEW.tag_id::text || ':' || NEW.contact_id::text,
    'running', 0, NULL,
    jsonb_build_array(jsonb_build_object(
      'event', 'triggered',
      'trigger_key', 'tag_added:' || NEW.tag_id::text || ':' || NEW.contact_id::text,
      'tag', v_tag_name, 'goal', automation.goal,
      'reentry_policy', automation.reentry_policy
    ))
  FROM public.email_automation automation
  WHERE automation.owner_id = v_owner_id
    AND automation.lifecycle = 'active'
    AND automation.trigger = 'tag_added'
    AND NULLIF(automation.trigger_config->>'tag', '') = v_tag_name
    AND (
      automation.reentry_policy = 'allow'
      OR NOT EXISTS (
        SELECT 1 FROM public.email_automation_run previous
        WHERE previous.automation_id = automation.id
          AND previous.contact_id = NEW.contact_id
      )
    )
  ON CONFLICT (automation_id, contact_id, trigger_key) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_automation_new_contact ON public.email_contact;
CREATE TRIGGER trg_email_automation_new_contact
  AFTER INSERT ON public.email_contact
  FOR EACH ROW EXECUTE FUNCTION public.trigger_email_automation_new_contact();

DROP TRIGGER IF EXISTS trg_email_automation_tag_added ON public.email_contact_tag;
CREATE TRIGGER trg_email_automation_tag_added
  AFTER INSERT ON public.email_contact_tag
  FOR EACH ROW EXECUTE FUNCTION public.trigger_email_automation_tag_added();

COMMIT;
