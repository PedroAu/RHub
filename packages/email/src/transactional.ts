import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { reserveMonthlyQuota } from "./campaigns.ts";
import { sendEmailThroughTransport } from "./send.ts";
import { renderEmailDocument } from "./templates.ts";
import type { EmailTransportAdapter } from "./transport.ts";
import type { EmailServiceOptions } from "./types.ts";

export const TransactionalRequestSchema = z.object({
  event_type: z.string().trim().min(1).max(120),
  recipient: z.string().email(),
  template: z.string().uuid(),
  variables: z.record(z.string(), z.unknown()),
  idempotency_key: z.string().trim().min(8).max(200),
});
export const TransactionalResultSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  event_type: z.string(),
  recipient: z.string().email(),
  template_version_id: z.string().uuid(),
  idempotency_key: z.string(),
  status: z.enum([
    "queued",
    "sent",
    "delivered",
    "bounced",
    "complaint",
    "unsubscribed",
    "failed",
  ]),
  delivery_id: z.string().uuid().nullable(),
  accepted_at: z.string(),
  updated_at: z.string(),
});
export type TransactionalRequest = z.infer<typeof TransactionalRequestSchema>;

export function transactionalPublicError(error: unknown) {
  if (error instanceof z.ZodError) return "transactional_invalid";
  const message = error instanceof Error ? error.message : "";
  if (message === "transactional_template_not_published")
    return "template_not_published";
  if (message.startsWith("transactional_recipient_suppressed:"))
    return "recipient_suppressed";
  if (message === "monthly_limit_exceeded") return "monthly_limit_exceeded";
  if (message.startsWith("ses_not_ready:")) return "transport_unavailable";
  return "transactional_failed";
}

function throwOnError(error: unknown): asserts error is null | undefined {
  if (error) throw error;
}

export async function submitTransactionalEmail(
  input: TransactionalRequest,
  options: EmailServiceOptions & {
    from?: string;
    transport?: EmailTransportAdapter;
  },
) {
  const request = TransactionalRequestSchema.parse(input);
  if (!options.ownerId) throw new Error("owner_id_required");
  const { data: existing, error: existingError } = await options.client
    .from("email_transactional_request")
    .select("*")
    .eq("owner_id", options.ownerId)
    .eq("idempotency_key", request.idempotency_key)
    .maybeSingle();
  throwOnError(existingError);
  if (existing)
    return {
      duplicate: true,
      result: TransactionalResultSchema.parse(existing),
    };
  const { data: template, error: templateError } = await options.client
    .from("email_template_version")
    .select("id, template_id, status, html, document")
    .eq("id", request.template)
    .eq("owner_id", options.ownerId)
    .single();
  throwOnError(templateError);
  if (template.status !== "published")
    throw new Error("transactional_template_not_published");
  const { data: contact, error: contactError } = await options.client
    .from("email_contact")
    .select("id, status")
    .eq("owner_id", options.ownerId)
    .eq("email_normalized", request.recipient.toLowerCase())
    .maybeSingle();
  throwOnError(contactError);
  if (
    contact &&
    ["unsubscribed", "bounced", "complained", "suppressed"].includes(
      contact.status,
    )
  ) {
    throw new Error(`transactional_recipient_suppressed:${contact.status}`);
  }
  const { data: created, error: createError } = await options.client
    .from("email_transactional_request")
    .insert([
      {
        owner_id: options.ownerId,
        event_type: request.event_type,
        recipient: request.recipient.toLowerCase(),
        template_version_id: template.id,
        variables: request.variables,
        idempotency_key: request.idempotency_key,
        status: "queued",
      },
    ])
    .select("*")
    .single();
  if (createError?.code === "23505") {
    const { data: replay, error: replayError } = await options.client
      .from("email_transactional_request")
      .select("*")
      .eq("owner_id", options.ownerId)
      .eq("idempotency_key", request.idempotency_key)
      .single();
    throwOnError(replayError);
    return { duplicate: true, result: TransactionalResultSchema.parse(replay) };
  }
  throwOnError(createError);
  let result = TransactionalResultSchema.parse(created);
  if (options.transport && options.from) {
    try {
      const quota = await reserveMonthlyQuota(
        { requested: 1 },
        { client: options.client, ownerId: options.ownerId },
      );
      if (!quota.allowed) throw new Error("monthly_limit_exceeded");
      const html = renderEmailDocument(template.document, request.variables);
      const delivery = await sendEmailThroughTransport(
        {
          contact_id: contact?.id,
          recipient: request.recipient,
          stream: "transactional",
          template: request.template,
          from: options.from,
          subject: request.event_type,
          html,
          text: undefined,
        },
        options.transport,
        options,
      );
      const { data: updated, error: updateError } = await options.client
        .from("email_transactional_request")
        .update({ status: "sent", delivery_id: delivery.id })
        .eq("id", result.id)
        .eq("owner_id", options.ownerId)
        .select("*")
        .single();
      throwOnError(updateError);
      result = TransactionalResultSchema.parse(updated);
    } catch (error) {
      const { error: updateError } = await options.client
        .from("email_transactional_request")
        .update({ status: "failed" })
        .eq("id", result.id)
        .eq("owner_id", options.ownerId);
      throwOnError(updateError);
      throw error;
    }
  }
  return { duplicate: false, result };
}

export async function getTransactionalResult(
  id: string,
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client
    .from("email_transactional_request")
    .select("*")
    .eq("id", id)
    .limit(1);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query.single();
  throwOnError(error);
  return TransactionalResultSchema.parse(data);
}

export type TransactionalClient = SupabaseClient;
