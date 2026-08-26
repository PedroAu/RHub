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
  | "email_sns_event_unauthorized";

export function logEmailOperationalError(event: EmailOperationalEvent) {
  console.error(event);
}

export function logEmailOperationalWarning(event: EmailOperationalEvent) {
  console.warn(event);
}
