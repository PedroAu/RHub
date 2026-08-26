-- EMAIL-5/EMAIL-9: authenticated service-layer sends must record their audit.
BEGIN;

DROP POLICY IF EXISTS email_campaign_audit_owner_insert
  ON public.email_campaign_audit;
CREATE POLICY email_campaign_audit_owner_insert
  ON public.email_campaign_audit
  FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = auth.uid() AND public.is_gestor_interno()
  );

GRANT INSERT ON TABLE public.email_campaign_audit TO authenticated;

COMMIT;
