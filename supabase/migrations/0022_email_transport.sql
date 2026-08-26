-- =============================================================================
-- Migration 0022 — EMAIL-3: delivery records and idempotent transport events
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS public.email_delivery (
  id                   uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id             uuid NOT NULL REFERENCES auth.users (id) ON DELETE CASCADE,
  contact_id           uuid REFERENCES public.email_contact (id) ON DELETE SET NULL,
  recipient            text NOT NULL,
  stream               text NOT NULL CHECK (stream IN ('marketing', 'transactional')),
  template             text,
  status               text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'sent', 'delivered', 'bounced', 'complaint', 'unsubscribed', 'failed')),
  provider_message_id  text,
  failure_code         text,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_delivery_recipient_valid CHECK (recipient ~* '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'),
  CONSTRAINT email_delivery_provider_message_unique UNIQUE (provider_message_id)
);

CREATE TABLE IF NOT EXISTS public.email_transport_event (
  id                   uuid PRIMARY KEY DEFAULT extensions.gen_random_uuid(),
  owner_id             uuid REFERENCES auth.users (id) ON DELETE CASCADE,
  provider_message_id  text,
  event_key            text NOT NULL,
  event_type           text NOT NULL,
  status               text NOT NULL CHECK (status IN ('queued', 'sent', 'delivered', 'bounced', 'complaint', 'unsubscribed', 'failed')),
  payload              jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(payload) = 'object'),
  received_at          timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT email_transport_event_key_unique UNIQUE (provider_message_id, event_key)
);

CREATE INDEX IF NOT EXISTS email_delivery_owner_status_idx
  ON public.email_delivery (owner_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS email_delivery_contact_idx
  ON public.email_delivery (contact_id, created_at DESC);
CREATE INDEX IF NOT EXISTS email_transport_event_message_idx
  ON public.email_transport_event (provider_message_id, received_at DESC);

DROP TRIGGER IF EXISTS trg_email_delivery_updated_at ON public.email_delivery;
CREATE TRIGGER trg_email_delivery_updated_at
  BEFORE UPDATE ON public.email_delivery
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

ALTER TABLE public.email_delivery ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_delivery FORCE ROW LEVEL SECURITY;
ALTER TABLE public.email_transport_event ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.email_transport_event FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS email_delivery_owner_all ON public.email_delivery;
CREATE POLICY email_delivery_owner_all ON public.email_delivery
  FOR ALL TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno())
  WITH CHECK (owner_id = auth.uid() AND public.is_gestor_interno());

DROP POLICY IF EXISTS email_transport_event_owner_select ON public.email_transport_event;
CREATE POLICY email_transport_event_owner_select ON public.email_transport_event
  FOR SELECT TO authenticated
  USING (owner_id = auth.uid() AND public.is_gestor_interno());

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_delivery TO authenticated;
GRANT SELECT ON TABLE public.email_transport_event TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.email_delivery, public.email_transport_event TO service_role;

COMMIT;
