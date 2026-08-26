import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { listEmailContacts, exportEmailContacts } from "./contacts.ts";
import { createEmailCampaign } from "./campaigns.ts";
import type { EmailContactFilter, EmailServiceOptions } from "./types.ts";

export const EmailOperationalAlertSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  kind: z.enum(["quota", "bounce", "complaint", "failure", "pilot"]),
  severity: z.enum(["info", "warning", "critical"]),
  message: z.string().max(500),
  details: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});
export type DeliveryMetrics = {
  total: number;
  queued: number;
  sent: number;
  delivered: number;
  bounced: number;
  complaint: number;
  unsubscribed: number;
  failed: number;
  delivery_rate: number | null;
  failure_rate: number | null;
};
export type DeliveryMetricFilter = {
  from?: string;
  to?: string;
  campaign_id?: string;
  segment_id?: string;
};

export const EmailRetentionResultSchema = z.object({
  purged_before: z.string().datetime({ offset: true }),
  owners: z.array(
    z.object({
      retention_owner_id: z.string().uuid(),
      purged_before: z.string().datetime({ offset: true }),
      deliveries_deleted: z.coerce.number().int().nonnegative(),
      events_deleted: z.coerce.number().int().nonnegative(),
    }),
  ),
});

function throwOnError(error: unknown): asserts error is null | undefined {
  if (error) throw error;
}

export async function getEmailDeliveryMetrics(
  input: DeliveryMetricFilter,
  options: EmailServiceOptions,
): Promise<DeliveryMetrics> {
  const rows = await getEmailDeliveryRows(input, options);
  return calculateDeliveryMetrics(rows.map((row) => row.status));
}

async function getEmailDeliveryRows(
  input: DeliveryMetricFilter,
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client.from("email_delivery").select("status, created_at");
  if (ownerId) query = query.eq("owner_id", ownerId);
  if (input.from) query = query.gte("created_at", input.from);
  if (input.to) query = query.lte("created_at", input.to);
  if (input.campaign_id) {
    let campaignQuery = client
      .from("email_campaign")
      .select("id")
      .eq("id", z.string().uuid().parse(input.campaign_id))
      .limit(1);
    if (ownerId) campaignQuery = campaignQuery.eq("owner_id", ownerId);
    const { data: campaign, error: campaignError } =
      await campaignQuery.maybeSingle();
    throwOnError(campaignError);
    if (!campaign) return [];
    const { data: recipients, error: recipientError } = await client
      .from("email_campaign_recipient")
      .select("id")
      .eq("campaign_id", z.string().uuid().parse(input.campaign_id));
    throwOnError(recipientError);
    const ids = (recipients ?? []).map((row) => row.id as string);
    if (!ids.length) return [];
    query = query.in("campaign_recipient_id", ids);
  }
  if (input.segment_id) {
    const contacts = await listEmailContacts(
      { dynamic_segment_id: z.string().uuid().parse(input.segment_id) },
      { client, ownerId },
    );
    const ids = contacts.map((contact) => contact.id);
    if (!ids.length) return [];
    query = query.in("contact_id", ids);
  }
  const { data, error } = await query;
  throwOnError(error);
  return (data ?? []).map((row) => ({
    status: String(row.status),
    created_at: String(row.created_at),
  }));
}

export async function getEmailDeliveryTrends(
  input: DeliveryMetricFilter,
  options: EmailServiceOptions,
) {
  const rows = await getEmailDeliveryRows(input, options);
  return calculateDeliveryTrends(rows);
}

export function calculateDeliveryTrends(
  rows: Array<{ status: string; created_at: string }>,
) {
  const byDay = new Map<string, string[]>();
  for (const row of rows) {
    const day = new Date(row.created_at).toISOString().slice(0, 10);
    byDay.set(day, [...(byDay.get(day) ?? []), row.status]);
  }
  return [...byDay.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, statuses]) => ({
      date,
      ...calculateDeliveryMetrics(statuses),
    }));
}

export function calculateDeliveryMetrics(statuses: string[]): DeliveryMetrics {
  const counts = {
    total: statuses.length,
    queued: 0,
    sent: 0,
    delivered: 0,
    bounced: 0,
    complaint: 0,
    unsubscribed: 0,
    failed: 0,
  };
  for (const status of statuses)
    if (status in counts)
      counts[
        status as keyof Omit<
          DeliveryMetrics,
          "total" | "delivery_rate" | "failure_rate"
        >
      ] += 1;
  const processed =
    counts.delivered +
    counts.bounced +
    counts.complaint +
    counts.unsubscribed +
    counts.failed;
  return {
    ...counts,
    delivery_rate: processed ? counts.delivered / processed : null,
    failure_rate: processed ? counts.failed / processed : null,
  };
}

export async function listInactiveEmailContacts(
  input: { inactiveSince: string; filter?: EmailContactFilter },
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required");
  const contacts = await listEmailContacts(
    { ...(input.filter ?? {}), status: "active" },
    { client, ownerId },
  );
  const inactiveSince = z.string().datetime().parse(input.inactiveSince);
  const { data, error } = await client.rpc("email_engaged_contact_ids", {
    p_owner_id: ownerId,
    p_since: inactiveSince,
  });
  throwOnError(error);
  const engaged = new Set(
    (data ?? [])
      .map((row: { contact_id?: string }) => row.contact_id)
      .filter((value: string | undefined): value is string => Boolean(value)),
  );
  return contacts.filter((contact) => !engaged.has(contact.id));
}

export async function createInactiveReengagementCampaign(
  input: {
    inactiveSince: string;
    name: string;
    template_id: string;
    template_version_id: string;
    subject: string;
    content_snapshot: Record<string, unknown>;
    segment_id?: string;
    scheduled_at?: string;
  },
  options: EmailServiceOptions,
) {
  const contacts = await listInactiveEmailContacts(
    {
      inactiveSince: input.inactiveSince,
      filter: input.segment_id
        ? { dynamic_segment_id: input.segment_id }
        : undefined,
    },
    options,
  );
  if (!contacts.length) throw new Error("reengagement_audience_empty");
  return createEmailCampaign(
    {
      name: input.name,
      template_id: input.template_id,
      template_version_id: input.template_version_id,
      subject: input.subject,
      audience: { status: "active" },
      audience_snapshot: contacts.map((contact) => contact.id),
      content_snapshot: {
        ...input.content_snapshot,
        origin: "inactive_reengagement",
        inactive_since: input.inactiveSince,
      },
      scheduled_at: input.scheduled_at,
    },
    options,
  );
}

export async function suppressEmailContact(
  id: string,
  status: "unsubscribed" | "suppressed",
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client.from("email_contact").update({ status }).eq("id", id);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query.select("id, status").single();
  throwOnError(error);
  return data;
}

export async function unsubscribeEmailContact(
  id: string,
  options: EmailServiceOptions,
) {
  if (!options.ownerId) throw new Error("owner_id_required");
  return suppressEmailContact(id, "unsubscribed", options);
}

export async function exportEmailAudience(
  filter: EmailContactFilter,
  options: EmailServiceOptions,
) {
  return exportEmailContacts(filter, options);
}

export async function purgeEmailData(
  input: { before: string },
  { client, ownerId }: EmailServiceOptions,
) {
  const before = z.string().datetime().parse(input.before);
  const { data, error } = await client.rpc("run_email_retention", {
    p_before: before,
    p_owner_id: ownerId ?? null,
  });
  throwOnError(error);
  return EmailRetentionResultSchema.parse({
    purged_before: before,
    owners: data ?? [],
  });
}

export async function runEmailRetention(
  input: { now?: Date; months?: number } = {},
  options: EmailServiceOptions,
) {
  const now = input.now ?? new Date();
  const months = z
    .number()
    .int()
    .positive()
    .max(120)
    .parse(input.months ?? 24);
  const before = new Date(now);
  before.setUTCDate(1);
  before.setUTCMonth(before.getUTCMonth() - months);
  return purgeEmailData({ before: before.toISOString() }, options);
}

export async function recordEmailAlert(
  input: {
    kind: "quota" | "bounce" | "complaint" | "failure" | "pilot";
    severity: "info" | "warning" | "critical";
    message: string;
    details?: Record<string, unknown>;
  },
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required");
  const { data, error } = await client
    .from("email_operational_alert")
    .insert([{ owner_id: ownerId, ...input, details: input.details ?? {} }])
    .select("*")
    .single();
  throwOnError(error);
  return EmailOperationalAlertSchema.parse(data);
}

export type ObservabilityClient = SupabaseClient;
