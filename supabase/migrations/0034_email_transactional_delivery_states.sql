-- EMAIL-8: propagate the transport lifecycle to transactional results.
BEGIN;

ALTER TABLE public.email_transactional_request
  DROP CONSTRAINT IF EXISTS email_transactional_request_status_check;

ALTER TABLE public.email_transactional_request
  ADD CONSTRAINT email_transactional_request_status_check
  CHECK (status IN (
    'queued', 'sent', 'delivered', 'bounced', 'complaint',
    'unsubscribed', 'failed'
  ));

COMMIT;
