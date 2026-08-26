-- EMAIL-2: typed consent/custom metadata and sanitized change audit.
BEGIN;

UPDATE public.email_contact
SET consent = jsonb_build_object(
  'granted', false,
  'source', COALESCE(NULLIF(origin, ''), 'legacy'),
  'method', 'legacy',
  'captured_at', created_at
)
WHERE NOT (
  consent ? 'granted'
  AND consent ? 'source'
  AND consent ? 'method'
  AND jsonb_typeof(consent->'granted') = 'boolean'
);

ALTER TABLE public.email_contact
  ADD CONSTRAINT email_contact_consent_typed CHECK (
    jsonb_typeof(consent->'granted') = 'boolean'
    AND char_length(btrim(consent->>'source')) BETWEEN 1 AND 160
    AND char_length(btrim(consent->>'method')) BETWEEN 1 AND 80
  ),
  ADD CONSTRAINT email_contact_preferences_boolean CHECK (
    NOT jsonb_path_exists(preferences, '$.* ? (@.type() != "boolean")')
  ),
  ADD CONSTRAINT email_contact_custom_fields_scalar CHECK (
    NOT jsonb_path_exists(
      custom_fields,
      '$.* ? (@.type() == "object" || @.type() == "array")'
    )
  );

CREATE OR REPLACE FUNCTION public.audit_email_contact_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.email_contact_audit (owner_id, contact_id, action, details)
  VALUES (
    NEW.owner_id,
    NEW.id,
    CASE WHEN TG_OP = 'INSERT' THEN 'created' ELSE 'updated' END,
    CASE WHEN TG_OP = 'INSERT' THEN
      jsonb_build_object(
        'origin', NEW.origin,
        'consent_granted', (NEW.consent->>'granted')::boolean
      )
    ELSE
      jsonb_build_object(
        'status_changed', OLD.status IS DISTINCT FROM NEW.status,
        'consent_changed', OLD.consent IS DISTINCT FROM NEW.consent,
        'custom_fields_changed', OLD.custom_fields IS DISTINCT FROM NEW.custom_fields,
        'preferences_changed', OLD.preferences IS DISTINCT FROM NEW.preferences
      )
    END
  );
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_email_contact_change_audit ON public.email_contact;
CREATE TRIGGER trg_email_contact_change_audit
  AFTER INSERT OR UPDATE ON public.email_contact
  FOR EACH ROW EXECUTE FUNCTION public.audit_email_contact_change();

COMMIT;
