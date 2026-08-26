-- EMAIL-3/9: make replay protection work for events without a provider id.
-- SES normally supplies `mail.messageId`, but the stable event key is the
-- authoritative fallback for malformed/test envelopes and must be unique on
-- its own because PostgreSQL permits multiple NULLs in a composite UNIQUE.
BEGIN;

CREATE UNIQUE INDEX IF NOT EXISTS email_transport_event_event_key_unique
  ON public.email_transport_event (event_key);

COMMIT;
