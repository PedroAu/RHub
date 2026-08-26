-- EMAIL-5: one transport delivery per campaign recipient, including retries.
BEGIN;

DROP INDEX IF EXISTS public.email_delivery_campaign_recipient_idx;
CREATE UNIQUE INDEX IF NOT EXISTS email_delivery_campaign_recipient_unique_idx
  ON public.email_delivery (campaign_recipient_id)
  WHERE campaign_recipient_id IS NOT NULL;

COMMIT;
