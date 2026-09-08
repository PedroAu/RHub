-- EMAIL-5: persist the terminal state already produced for total delivery failure.
BEGIN;

ALTER TABLE public.email_campaign
  DROP CONSTRAINT email_campaign_status_check;

ALTER TABLE public.email_campaign
  ADD CONSTRAINT email_campaign_status_check
  CHECK (status IN ('draft', 'scheduled', 'queued', 'running', 'cancelled', 'completed', 'failed'));

COMMIT;
