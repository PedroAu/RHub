import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { canSendWithinFrequencyCap, listEmailContacts } from "./contacts.ts";
import type { EmailContactFilter, EmailServiceOptions } from "./types.ts";
import { sendEmailThroughTransport } from "./send.ts";
import type { EmailTransportAdapter } from "./transport.ts";

export const EmailCampaignStatusSchema = z.enum([
  "draft",
  "scheduled",
  "queued",
  "running",
  "cancelled",
  "completed",
  "failed",
]);
export const EmailCampaignSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  name: z.string().min(1),
  template_id: z.string().uuid(),
  template_version_id: z.string().uuid(),
  subject: z.string().min(1),
  status: EmailCampaignStatusSchema,
  scheduled_at: z.string().nullable(),
  audience_snapshot: z.array(z.string().uuid()),
  content_snapshot: z.record(z.string(), z.unknown()),
  test_audience_confirmed: z.boolean(),
  test_audience_sent_at: z.string().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
});
export const EmailCampaignRecipientSchema = z.object({
  id: z.string().uuid(),
  campaign_id: z.string().uuid(),
  contact_id: z.string().uuid(),
  status: z.enum([
    "queued",
    "sent",
    "delivered",
    "bounced",
    "complaint",
    "unsubscribed",
    "failed",
  ]),
  created_at: z.string(),
  updated_at: z.string(),
});
export type EmailCampaign = z.infer<typeof EmailCampaignSchema>;

const EmailDeliveryStatusForCampaign = z.enum([
  "queued",
  "sent",
  "delivered",
  "bounced",
  "complaint",
  "unsubscribed",
  "failed",
]);

export const EmailMonthlyQuotaSchema = z.object({
  owner_id: z.string().uuid(),
  month: z.string().regex(/^[0-9]{4}-[0-9]{2}$/),
  used: z.number().int().nonnegative(),
  monthly_limit: z.number().int().positive(),
  alerted_at: z.string().nullable(),
  confirmed_at: z.string().nullable(),
});

export function monthlyUsageKey(date = new Date()) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function assertCampaignDue(
  campaign: { status: string; scheduled_at: string | null },
  now = new Date(),
) {
  if (
    campaign.status === "scheduled" &&
    campaign.scheduled_at &&
    new Date(campaign.scheduled_at).getTime() > now.getTime()
  ) {
    throw new Error(`campaign_not_due:${campaign.scheduled_at}`);
  }
}

export function resolveCampaignFinalStatus(statuses: string[]) {
  return statuses.some((status) => ["sent", "delivered"].includes(status))
    ? ("completed" as const)
    : ("failed" as const);
}

export function evaluateMonthlyQuota(
  used: number,
  requested: number,
  limit = 15_000,
) {
  if (
    ![used, requested, limit].every(Number.isInteger) ||
    used < 0 ||
    requested < 0 ||
    limit < 1
  )
    throw new Error("monthly_quota_input_invalid");
  const remaining = Math.max(0, limit - used);
  return {
    allowed: used + requested <= limit,
    used,
    requested,
    remaining,
    limit,
    reason: used + requested > limit ? "monthly_limit_exceeded" : null,
  };
}

export type PreflightCheck = {
  key: string;
  severity: "blocking" | "warning";
  passed: boolean;
  message: string;
};
export function runCampaignPreflight(input: {
  from?: string;
  subject?: string;
  linksValid?: boolean;
  variablesValid?: boolean;
  suppressedCount: number;
  audienceCount: number;
  quota: ReturnType<typeof evaluateMonthlyQuota>;
}): { ready: boolean; checks: PreflightCheck[] } {
  const checks: PreflightCheck[] = [
    {
      key: "from",
      severity: "blocking",
      passed: Boolean(input.from),
      message: input.from ? "Remetente configurado" : "Remetente ausente",
    },
    {
      key: "subject",
      severity: "blocking",
      passed: Boolean(input.subject?.trim()),
      message: input.subject?.trim()
        ? "Assunto configurado"
        : "Assunto ausente",
    },
    {
      key: "links",
      severity: "blocking",
      passed: input.linksValid !== false,
      message: input.linksValid === false ? "Links inválidos" : "Links válidos",
    },
    {
      key: "variables",
      severity: "blocking",
      passed: input.variablesValid !== false,
      message:
        input.variablesValid === false
          ? "Variáveis inválidas"
          : "Variáveis válidas",
    },
    {
      key: "suppression",
      severity: "warning",
      passed: input.suppressedCount === 0,
      message: `${input.suppressedCount} contatos suprimidos serão excluídos`,
    },
    {
      key: "audience",
      severity: "blocking",
      passed: input.audienceCount > 0,
      message: input.audienceCount
        ? `${input.audienceCount} contatos elegíveis`
        : "Audiência vazia",
    },
    {
      key: "quota",
      severity: "blocking",
      passed: input.quota.allowed,
      message: input.quota.allowed
        ? "Quota disponível"
        : "Limite mensal excedido",
    },
  ];
  return {
    ready: checks.every(
      (check) => check.severity !== "blocking" || check.passed,
    ),
    checks,
  };
}

function throwOnError(error: unknown): asserts error is null | undefined {
  if (error) throw error;
}

export async function createEmailCampaign(
  input: {
    name: string;
    template_id: string;
    template_version_id: string;
    subject: string;
    audience: EmailContactFilter;
    audience_snapshot?: string[];
    scheduled_at?: string;
    content_snapshot: Record<string, unknown>;
  },
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required");
  const allContacts = await listEmailContacts(input.audience, {
    client,
    ownerId,
  });
  const contacts = input.audience_snapshot
    ? allContacts.filter((contact) =>
        input.audience_snapshot?.includes(contact.id),
      )
    : allContacts;
  if (!contacts.length) throw new Error("campaign_audience_empty");
  const status = input.scheduled_at ? "scheduled" : "draft";
  const { data, error } = await client.rpc(
    "create_email_campaign_with_recipients",
    {
      p_owner_id: ownerId,
      p_name: input.name.trim(),
      p_template_id: input.template_id,
      p_template_version_id: input.template_version_id,
      p_subject: input.subject.trim(),
      p_status: status,
      p_scheduled_at: input.scheduled_at ?? null,
      p_audience_snapshot: contacts.map((contact) => contact.id),
      p_content_snapshot: input.content_snapshot,
    },
  );
  throwOnError(error);
  return EmailCampaignSchema.parse(data);
}

export async function listEmailCampaigns({
  client,
  ownerId,
}: EmailServiceOptions) {
  let query = client
    .from("email_campaign")
    .select("*")
    .order("created_at", { ascending: false });
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query;
  throwOnError(error);
  return z.array(EmailCampaignSchema).parse(data ?? []);
}

export async function cancelEmailCampaign(
  id: string,
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client
    .from("email_campaign")
    .update({ status: "cancelled" })
    .eq("id", id)
    .in("status", ["draft", "scheduled"]);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query.select("*").single();
  throwOnError(error);
  return EmailCampaignSchema.parse(data);
}

export async function dryRunEmailCampaign(
  id: string,
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client
    .from("email_campaign")
    .select("id, status, audience_snapshot, subject")
    .eq("id", id)
    .limit(1);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query.single();
  throwOnError(error);
  const campaign = z
    .object({
      id: z.string().uuid(),
      status: EmailCampaignStatusSchema,
      audience_snapshot: z.array(z.string().uuid()),
      subject: z.string(),
    })
    .parse(data);
  if (campaign.status === "cancelled") throw new Error("campaign_cancelled");
  const report = {
    campaign_id: campaign.id,
    would_send: campaign.audience_snapshot.length,
    subject: campaign.subject,
    sends_created: 0,
  };
  if (ownerId)
    await client.from("email_campaign_audit").insert([
      {
        owner_id: ownerId,
        campaign_id: id,
        action: "dry_run",
        details: report,
      },
    ]);
  return report;
}

export async function confirmCampaignTestAudience(
  id: string,
  contactIds: string[],
  { client, ownerId }: EmailServiceOptions,
) {
  if (!contactIds.length) throw new Error("test_audience_empty");
  let query = client
    .from("email_campaign")
    .select("audience_snapshot")
    .eq("id", id)
    .limit(1);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query.single();
  throwOnError(error);
  const snapshot = z
    .object({ audience_snapshot: z.array(z.string().uuid()) })
    .parse(data).audience_snapshot;
  if (contactIds.some((contactId) => !snapshot.includes(contactId)))
    throw new Error("test_audience_outside_snapshot");
  let update = client
    .from("email_campaign")
    .update({ test_audience_confirmed: true })
    .eq("id", id);
  if (ownerId) update = update.eq("owner_id", ownerId);
  const { data: updated, error: updateError } = await update
    .select("*")
    .single();
  throwOnError(updateError);
  return EmailCampaignSchema.parse(updated);
}

export async function sendCampaignTestAudience(
  id: string,
  contactIds: string[],
  input: {
    from: string;
    category?: string;
    configuration_set?: string;
    now?: Date;
  },
  transport: EmailTransportAdapter,
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required");
  const uniqueIds = [
    ...new Set(contactIds.map((value) => z.string().uuid().parse(value))),
  ];
  if (!uniqueIds.length) throw new Error("test_audience_empty");
  const { data: campaignRow, error: campaignError } = await client
    .from("email_campaign")
    .select("*")
    .eq("id", id)
    .eq("owner_id", ownerId)
    .single();
  throwOnError(campaignError);
  const campaign = EmailCampaignSchema.parse(campaignRow);
  if (
    !campaign.audience_snapshot ||
    uniqueIds.some(
      (contactId) => !campaign.audience_snapshot.includes(contactId),
    )
  ) {
    throw new Error("test_audience_outside_snapshot");
  }
  if (campaign.test_audience_sent_at)
    throw new Error("campaign_test_already_sent");
  const { data: contacts, error: contactError } = await client
    .from("email_contact")
    .select("id, email, status, consent, preferences, frequency_cap")
    .eq("owner_id", ownerId)
    .in("id", uniqueIds);
  throwOnError(contactError);
  if ((contacts ?? []).length !== uniqueIds.length)
    throw new Error("test_audience_contact_missing");
  const category = input.category?.trim() || "marketing";
  let blockedCount = 0;
  const monthStart = `${monthlyUsageKey(input.now)}-01T00:00:00.000Z`;
  for (const contact of contacts ?? []) {
    if (
      contact.status !== "active" ||
      contact.consent?.granted !== true ||
      contact.preferences?.[category] === false
    ) {
      blockedCount += 1;
      continue;
    }
    const { count, error: countError } = await client
      .from("email_delivery")
      .select("id", { count: "exact", head: true })
      .eq("contact_id", contact.id)
      .in("status", ["sent", "delivered"])
      .gte("created_at", monthStart);
    throwOnError(countError);
    if (!canSendWithinFrequencyCap(contact.frequency_cap, count ?? 0).allowed) {
      blockedCount += 1;
    }
  }
  if (blockedCount) throw new Error(`test_audience_ineligible:${blockedCount}`);
  const quotaState = await getEmailMonthlyQuota({}, { client, ownerId });
  const quotaPreview = evaluateMonthlyQuota(
    quotaState.used,
    uniqueIds.length,
    quotaState.monthly_limit,
  );
  if (quotaState.confirmed_at) quotaPreview.allowed = true;
  const html =
    typeof campaign.content_snapshot.html === "string"
      ? campaign.content_snapshot.html
      : "";
  const preflight = runCampaignPreflight({
    from: input.from,
    subject: campaign.subject,
    linksValid: true,
    variablesValid: Boolean(html),
    suppressedCount: 0,
    audienceCount: uniqueIds.length,
    quota: quotaPreview,
  });
  if (!preflight.ready) throw new Error("campaign_test_preflight_failed");

  const { data: locked, error: lockError } = await client
    .from("email_campaign")
    .update({
      test_audience_confirmed: true,
      test_audience_sent_at: new Date().toISOString(),
    })
    .eq("id", id)
    .eq("owner_id", ownerId)
    .is("test_audience_sent_at", null)
    .select("id")
    .maybeSingle();
  throwOnError(lockError);
  if (!locked) throw new Error("campaign_test_already_sent");

  const quota = await reserveMonthlyQuota(
    { requested: uniqueIds.length },
    { client, ownerId },
  );
  if (!quota.allowed) {
    await client
      .from("email_campaign")
      .update({ test_audience_confirmed: false, test_audience_sent_at: null })
      .eq("id", id)
      .eq("owner_id", ownerId);
    throw new Error("monthly_limit_exceeded");
  }
  const results: Array<{ contact_id: string; status: "sent" | "failed" }> = [];
  for (const contact of contacts ?? []) {
    try {
      await sendEmailThroughTransport(
        {
          contact_id: contact.id,
          recipient: contact.email,
          stream: "marketing",
          template: `campaign-test:${id}`,
          from: input.from,
          subject: campaign.subject,
          html,
          configuration_set: input.configuration_set,
        },
        transport,
        { client, ownerId },
      );
      results.push({ contact_id: contact.id, status: "sent" });
    } catch {
      results.push({ contact_id: contact.id, status: "failed" });
    }
  }
  const { error: auditError } = await client
    .from("email_campaign_audit")
    .insert([
      {
        owner_id: ownerId,
        campaign_id: id,
        action: "test_audience",
        details: {
          requested: uniqueIds.length,
          sent: results.filter((result) => result.status === "sent").length,
          failed: results.filter((result) => result.status === "failed").length,
        },
      },
    ]);
  throwOnError(auditError);
  if (!results.some((result) => result.status === "sent")) {
    const { error: unlockError } = await client
      .from("email_campaign")
      .update({ test_audience_confirmed: false, test_audience_sent_at: null })
      .eq("id", id)
      .eq("owner_id", ownerId);
    throwOnError(unlockError);
    throw new Error("campaign_test_delivery_failed");
  }
  return { campaign_id: id, results, quota, preflight };
}

export async function duplicateEmailCampaign(
  id: string,
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client.from("email_campaign").select("*").eq("id", id).limit(1);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query.single();
  throwOnError(error);
  const source = EmailCampaignSchema.parse(data);
  return createEmailCampaign(
    {
      name: `${source.name} (cópia)`,
      template_id: source.template_id,
      template_version_id: source.template_version_id,
      subject: source.subject,
      audience: {},
      audience_snapshot: source.audience_snapshot,
      content_snapshot: source.content_snapshot,
    },
    { client, ownerId },
  );
}

export async function reserveMonthlyQuota(
  input: { requested: number; month?: string },
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required_for_quota");
  const { data, error } = await client.rpc("reserve_email_monthly_quota", {
    p_owner_id: ownerId,
    p_month: input.month ?? monthlyUsageKey(),
    p_requested: input.requested,
  });
  throwOnError(error);
  return z
    .object({ allowed: z.boolean(), used: z.number(), limit: z.number() })
    .parse(data);
}

export async function getEmailMonthlyQuota(
  input: { month?: string } = {},
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required_for_quota");
  const month = input.month ?? monthlyUsageKey();
  const { data, error } = await client
    .from("email_monthly_quota")
    .select("*")
    .eq("owner_id", ownerId)
    .eq("month", month)
    .maybeSingle();
  throwOnError(error);
  return data
    ? EmailMonthlyQuotaSchema.parse(data)
    : EmailMonthlyQuotaSchema.parse({
        owner_id: ownerId,
        month,
        used: 0,
        monthly_limit: 15_000,
        alerted_at: null,
        confirmed_at: null,
      });
}

export async function confirmEmailMonthlyQuota(
  input: { month?: string } = {},
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required_for_quota");
  const { data, error } = await client.rpc("confirm_email_monthly_quota", {
    p_owner_id: ownerId,
    p_month: input.month ?? monthlyUsageKey(),
  });
  throwOnError(error);
  return z
    .object({
      confirmed: z.literal(true),
      used: z.number().int().nonnegative(),
      limit: z.number().int().positive(),
    })
    .parse(data);
}

export async function processEmailCampaign(
  id: string,
  input: {
    from: string;
    html?: string;
    text?: string;
    configuration_set?: string;
    category?: string;
    links_valid?: boolean;
    variables_valid?: boolean;
    now?: Date;
  },
  transport: EmailTransportAdapter,
  { client, ownerId }: EmailServiceOptions,
) {
  let campaignQuery = client
    .from("email_campaign")
    .select("id, subject, status, scheduled_at, content_snapshot")
    .eq("id", id)
    .limit(1);
  if (ownerId) campaignQuery = campaignQuery.eq("owner_id", ownerId);
  const { data: campaign, error: campaignError } = await campaignQuery.single();
  throwOnError(campaignError);
  if (!["draft", "scheduled", "queued", "running"].includes(campaign.status))
    throw new Error(`campaign_not_processable:${campaign.status}`);
  assertCampaignDue(campaign, input.now);
  const { data: testAudit, error: testAuditError } = await client
    .from("email_campaign_audit")
    .select("details")
    .eq("campaign_id", id)
    .eq("action", "test_audience")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  throwOnError(testAuditError);
  if (!testAudit || Number(testAudit.details?.sent ?? 0) < 1) {
    throw new Error("campaign_test_audience_required");
  }
  const html =
    input.html ??
    (typeof campaign.content_snapshot?.html === "string"
      ? campaign.content_snapshot.html
      : "");
  let recipientQuery = client
    .from("email_campaign_recipient")
    .select("id, contact_id, status")
    .eq("campaign_id", id);
  if (campaign.status !== "running") {
    recipientQuery = recipientQuery.eq("status", "queued");
  }
  const { data: recipients, error: recipientError } = await recipientQuery;
  throwOnError(recipientError);

  const eligible: Array<{
    recipient_id: string;
    contact: {
      id: string;
      email: string;
      frequency_cap: number | null;
      preferences: Record<string, unknown>;
      consent: { granted: boolean };
    };
  }> = [];
  const recovered: Array<{
    recipient_id: string;
    status: string;
    reason?: string;
  }> = [];
  const blocked: Array<{
    recipient_id: string;
    status: "failed" | "unsubscribed";
    reason: string;
  }> = [];
  const monthStart = `${monthlyUsageKey(input.now)}-01T00:00:00.000Z`;
  for (const recipient of recipients ?? []) {
    if (recipient.status !== "queued") {
      recovered.push({
        recipient_id: recipient.id,
        status: EmailDeliveryStatusForCampaign.parse(recipient.status),
      });
      continue;
    }
    const { data: previousDelivery, error: previousDeliveryError } =
      await (() => {
        let query = client
          .from("email_delivery")
          .select("status")
          .eq("campaign_recipient_id", recipient.id)
          .order("created_at", { ascending: false })
          .limit(1);
        if (ownerId) query = query.eq("owner_id", ownerId);
        return query.maybeSingle();
      })();
    throwOnError(previousDeliveryError);
    if (previousDelivery) {
      const recoveredStatus = EmailDeliveryStatusForCampaign.parse(
        previousDelivery.status,
      );
      const { error: recoverError } = await client
        .from("email_campaign_recipient")
        .update({ status: recoveredStatus })
        .eq("id", recipient.id);
      throwOnError(recoverError);
      recovered.push({ recipient_id: recipient.id, status: recoveredStatus });
      continue;
    }
    let contactQuery = client
      .from("email_contact")
      .select("id, email, status, consent, frequency_cap, preferences")
      .eq("id", recipient.contact_id);
    if (ownerId) contactQuery = contactQuery.eq("owner_id", ownerId);
    const { data: contact, error: contactError } = await contactQuery.single();
    throwOnError(contactError);
    if (
      ["unsubscribed", "bounced", "complained", "suppressed"].includes(
        contact.status,
      )
    ) {
      blocked.push({
        recipient_id: recipient.id,
        status: "unsubscribed",
        reason: `contact_${contact.status}`,
      });
      continue;
    }
    if (contact.consent?.granted !== true) {
      blocked.push({
        recipient_id: recipient.id,
        status: "unsubscribed",
        reason: "consent_not_granted",
      });
      continue;
    }
    const category = input.category?.trim() || "marketing";
    if (contact.preferences?.[category] === false) {
      blocked.push({
        recipient_id: recipient.id,
        status: "failed",
        reason: `category_preference_disabled:${category}`,
      });
      continue;
    }
    const { count, error: countError } = await client
      .from("email_delivery")
      .select("id", { count: "exact", head: true })
      .eq("contact_id", contact.id)
      .in("status", ["sent", "delivered"])
      .gte("created_at", monthStart);
    throwOnError(countError);
    const frequency = canSendWithinFrequencyCap(
      contact.frequency_cap,
      count ?? 0,
    );
    if (!frequency.allowed) {
      blocked.push({
        recipient_id: recipient.id,
        status: "failed",
        reason: frequency.reason ?? "frequency_cap_exceeded",
      });
      continue;
    }
    eligible.push({ recipient_id: recipient.id, contact });
  }

  const quotaState = await getEmailMonthlyQuota({}, { client, ownerId });
  const quotaPreview = evaluateMonthlyQuota(
    quotaState.used,
    eligible.length,
    quotaState.monthly_limit,
  );
  if (quotaState.confirmed_at) quotaPreview.allowed = true;
  const preflight = runCampaignPreflight({
    from: input.from,
    subject: campaign.subject,
    linksValid: input.links_valid,
    variablesValid: input.variables_valid !== false && Boolean(html),
    suppressedCount: blocked.length,
    audienceCount: eligible.length + recovered.length,
    quota: quotaPreview,
  });
  if (!preflight.ready) {
    const failures = preflight.checks
      .filter((check) => check.severity === "blocking" && !check.passed)
      .map((check) => check.key)
      .join(",");
    throw new Error(`campaign_preflight_failed:${failures}`);
  }
  const quota = await reserveMonthlyQuota(
    { requested: eligible.length },
    { client, ownerId },
  );
  if (!quota.allowed) throw new Error("monthly_limit_exceeded");
  let campaignUpdate = client
    .from("email_campaign")
    .update({ status: "running" })
    .eq("id", id);
  if (ownerId) campaignUpdate = campaignUpdate.eq("owner_id", ownerId);
  const { error: campaignUpdateError } = await campaignUpdate;
  throwOnError(campaignUpdateError);
  const results: Array<{
    recipient_id: string;
    status: string;
    reason?: string;
  }> = [...recovered];
  for (const item of blocked) {
    const { error } = await client
      .from("email_campaign_recipient")
      .update({ status: item.status, blocked_reason: item.reason })
      .eq("id", item.recipient_id);
    throwOnError(error);
    results.push(item);
  }
  for (const recipient of eligible) {
    const { contact } = recipient;
    try {
      await sendEmailThroughTransport(
        {
          contact_id: contact.id,
          campaign_recipient_id: recipient.recipient_id,
          recipient: contact.email,
          stream: "marketing",
          from: input.from,
          subject: campaign.subject,
          html,
          text: input.text,
          configuration_set: input.configuration_set,
        },
        transport,
        { client, ownerId },
      );
      results.push({ recipient_id: recipient.recipient_id, status: "sent" });
      const { error } = await client
        .from("email_campaign_recipient")
        .update({ status: "sent", blocked_reason: null })
        .eq("id", recipient.recipient_id);
      throwOnError(error);
    } catch {
      results.push({
        recipient_id: recipient.recipient_id,
        status: "failed",
        reason: "transport_failed",
      });
      const { error } = await client
        .from("email_campaign_recipient")
        .update({ status: "failed", blocked_reason: "transport_failed" })
        .eq("id", recipient.recipient_id);
      throwOnError(error);
    }
  }
  let finalUpdate = client
    .from("email_campaign")
    .update({
      status: resolveCampaignFinalStatus(
        results.map((result) => result.status),
      ),
    })
    .eq("id", id);
  if (ownerId) finalUpdate = finalUpdate.eq("owner_id", ownerId);
  const { error: finalUpdateError } = await finalUpdate;
  throwOnError(finalUpdateError);
  return { campaign_id: id, results, quota, preflight };
}

export async function processDueEmailCampaigns(
  input: {
    from: string;
    configuration_set?: string;
    category?: string;
    now?: Date;
    limit?: number;
  },
  transport: EmailTransportAdapter,
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required");
  const now = input.now ?? new Date();
  const limit = z
    .number()
    .int()
    .positive()
    .max(100)
    .parse(input.limit ?? 10);
  const { data, error } = await client
    .from("email_campaign")
    .select("id")
    .eq("owner_id", ownerId)
    .eq("status", "scheduled")
    .lte("scheduled_at", now.toISOString())
    .order("scheduled_at")
    .limit(limit);
  throwOnError(error);
  const results: Array<{
    campaign_id: string;
    status: "completed" | "failed";
    reason?: string;
  }> = [];
  for (const row of data ?? []) {
    const campaignId = z.string().uuid().parse(row.id);
    try {
      const result = await processEmailCampaign(
        campaignId,
        {
          from: input.from,
          configuration_set: input.configuration_set,
          category: input.category,
          now,
        },
        transport,
        { client, ownerId },
      );
      results.push({
        campaign_id: campaignId,
        status: resolveCampaignFinalStatus(
          result.results.map((recipient) => recipient.status),
        ),
      });
    } catch (error) {
      results.push({
        campaign_id: campaignId,
        status: "failed",
        reason: error instanceof Error ? error.message : "campaign_failed",
      });
    }
  }
  return { processed: results.length, results };
}
