export type EmailOperationalEvent =
  | "email_template_list_failed"
  | "email_template_create_failed"
  | "email_template_load_failed"
  | "email_template_save_failed"
  | "email_campaign_list_failed"
  | "email_campaign_create_failed"
  | "email_due_job_failed"
  | "email_retention_job_failed"
  | "email_ses_event_rejected"
  | "email_sns_event_unauthorized"
  | "email_contact_list_failed"
  | "email_contact_create_failed"
  | "email_contact_update_failed"
  | "email_contact_delete_failed"
  | "email_contact_import_failed"
  | "email_audience_list_failed"
  | "email_audience_create_failed"
  | "email_audience_update_failed"
  | "email_audience_delete_failed";

export function logEmailOperationalError(event: EmailOperationalEvent) {
  console.error(event);
}

export function logEmailOperationalWarning(event: EmailOperationalEvent) {
  console.warn(event);
}
