import { createHash } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { EmailServiceOptions } from "./types.ts";

export const EmailDeliveryStatusSchema = z.enum([
  "queued",
  "sent",
  "delivered",
  "bounced",
  "complaint",
  "unsubscribed",
  "failed",
]);
export type EmailDeliveryStatus = z.infer<typeof EmailDeliveryStatusSchema>;

const SesEventSchema = z.object({
  eventType: z.string().optional(),
  EventType: z.string().optional(),
  event_id: z.string().optional(),
  eventId: z.string().optional(),
  mail: z
    .object({
      messageId: z.string().optional(),
      timestamp: z.string().optional(),
      destination: z.array(z.string()).optional(),
    })
    .optional(),
  bounce: z
    .object({
      bounceType: z.string().optional(),
      bounceSubType: z.string().optional(),
    })
    .optional(),
});

export type SesEventOutcome = {
  duplicate: boolean;
  delivery_id: string | null;
  status: EmailDeliveryStatus;
  provider_message_id: string | null;
};

const EVENT_STATUS: Record<string, EmailDeliveryStatus> = {
  send: "sent",
  delivery: "delivered",
  bounce: "bounced",
  complaint: "complaint",
  unsubscribe: "unsubscribed",
  reject: "failed",
  renderingfailure: "failed",
  open: "delivered",
  click: "delivered",
};

export function mapSesEventToStatus(eventType: string): EmailDeliveryStatus {
  return EVENT_STATUS[eventType.trim().toLowerCase()] ?? "failed";
}

export function mapSesPayloadToStatus(
  payload: Record<string, unknown>,
): EmailDeliveryStatus {
  const parsed = parsedEvent(payload);
  const eventType = parsed.eventType ?? parsed.EventType ?? "unknown";
  if (eventType.trim().toLowerCase() === "bounce") {
    // SES normally includes the bounce object. Keep the event type itself as
    // the safe fallback for reduced webhook fixtures/providers that omit the
    // detail, while preserving the transient-bounce mapping when details are
    // present.
    if (!parsed.bounce) return "bounced";
    return parsed.bounce?.bounceType?.trim().toLowerCase() === "permanent"
      ? "bounced"
      : "failed";
  }
  return mapSesEventToStatus(eventType);
}

export function resolveDeliveryEventStatus(
  current: EmailDeliveryStatus | null,
  incoming: EmailDeliveryStatus,
) {
  const terminalStatuses: EmailDeliveryStatus[] = [
    "bounced",
    "complaint",
    "unsubscribed",
    "failed",
  ];
  return current && terminalStatuses.includes(current) ? current : incoming;
}

function throwOnError(error: unknown): asserts error is null | undefined {
  if (error) throw error;
}

function canonicalJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, canonicalJson(item)]),
    );
  return value;
}

function stableEventId(payload: unknown) {
  return createHash("sha256")
    .update(JSON.stringify(canonicalJson(payload)))
    .digest("hex");
}

function parsedEvent(payload: Record<string, unknown>) {
  return SesEventSchema.parse(payload);
}

function sanitizeEvent(
  payload: Record<string, unknown>,
  eventId: string,
  eventType: string,
) {
  const parsed = parsedEvent(payload);
  return {
    event_id: eventId,
    event_type: eventType,
    provider_message_id: parsed.mail?.messageId ?? null,
    timestamp: parsed.mail?.timestamp ?? null,
    destinations_count: parsed.mail?.destination?.length ?? 0,
  };
}

export async function recordQueuedDelivery(
  input: {
    contact_id?: string;
    campaign_recipient_id?: string;
    recipient: string;
    stream: "marketing" | "transactional";
    template?: string;
  },
  { client, ownerId }: EmailServiceOptions,
) {
  const payload = {
    ...(ownerId ? { owner_id: ownerId } : {}),
    contact_id: input.contact_id ?? null,
    campaign_recipient_id: input.campaign_recipient_id ?? null,
    recipient: input.recipient.trim().toLowerCase(),
    stream: input.stream,
    template: input.template ?? null,
    status: "queued",
  };
  const { data, error } = await client
    .from("email_delivery")
    .insert([payload])
    .select("*")
    .single();
  throwOnError(error);
  return data;
}

export async function markDeliverySent(
  deliveryId: string,
  providerMessageId: string,
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client
    .from("email_delivery")
    .update({
      status: "sent",
      provider_message_id: providerMessageId,
    })
    .eq("id", deliveryId);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query.select("*").single();
  throwOnError(error);
  return data;
}

export async function markDeliveryFailed(
  deliveryId: string,
  reason: string,
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client
    .from("email_delivery")
    .update({
      status: "failed",
      failure_code: reason.slice(0, 120),
    })
    .eq("id", deliveryId);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query.select("*").single();
  throwOnError(error);
  return data;
}

export async function processSesEvent(
  payload: Record<string, unknown>,
  { client, ownerId }: EmailServiceOptions,
): Promise<SesEventOutcome> {
  const parsed = parsedEvent(payload);
  const eventType = parsed.eventType ?? parsed.EventType ?? "unknown";
  const status = mapSesPayloadToStatus(payload);
  const providerMessageId = parsed.mail?.messageId ?? null;
  const eventId = parsed.event_id ?? parsed.eventId ?? stableEventId(payload);
  const { error: eventError } = await client
    .from("email_transport_event")
    .insert([
      {
        ...(ownerId ? { owner_id: ownerId } : {}),
        provider_message_id: providerMessageId,
        event_key: eventId,
        event_type: eventType,
        status,
        payload: sanitizeEvent(payload, eventId, eventType),
      },
    ]);
  if (eventError) {
    if (eventError.code === "23505") {
      if (!providerMessageId)
        return {
          duplicate: true,
          delivery_id: null,
          status,
          provider_message_id: null,
        };
      let knownQuery = client
        .from("email_delivery")
        .select("id, status")
        .eq("provider_message_id", providerMessageId)
        .order("created_at", { ascending: false })
        .limit(1);
      if (ownerId) knownQuery = knownQuery.eq("owner_id", ownerId);
      const { data: known, error: knownError } = await knownQuery.maybeSingle();
      throwOnError(knownError);
      return {
        duplicate: true,
        delivery_id: known?.id ?? null,
        status: EmailDeliveryStatusSchema.parse(known?.status ?? status),
        provider_message_id: providerMessageId,
      };
    }
    throw eventError;
  }
  if (!providerMessageId) {
    return {
      duplicate: false,
      delivery_id: null,
      status,
      provider_message_id: null,
    };
  }
  let deliveryLookup = client
    .from("email_delivery")
    .select("id, owner_id, contact_id, campaign_recipient_id, status")
    .eq("provider_message_id", providerMessageId)
    .order("created_at", { ascending: false })
    .limit(1);
  if (ownerId) deliveryLookup = deliveryLookup.eq("owner_id", ownerId);
  const { data: existingDelivery, error: lookupError } =
    await deliveryLookup.maybeSingle();
  throwOnError(lookupError);
  const currentStatus = existingDelivery
    ? EmailDeliveryStatusSchema.parse(existingDelivery.status)
    : null;
  const effectiveStatus = resolveDeliveryEventStatus(currentStatus, status);
  const statusChanged =
    Boolean(existingDelivery) && effectiveStatus !== currentStatus;
  let delivery = existingDelivery;
  if (existingDelivery && statusChanged) {
    let deliveryUpdate = client
      .from("email_delivery")
      .update({ status: effectiveStatus })
      .eq("id", existingDelivery.id);
    if (ownerId) deliveryUpdate = deliveryUpdate.eq("owner_id", ownerId);
    const { data, error: deliveryError } = await deliveryUpdate
      .select("id, owner_id, contact_id, campaign_recipient_id, status")
      .single();
    throwOnError(deliveryError);
    delivery = data;
  }
  if (delivery?.campaign_recipient_id) {
    let recipientQuery = client
      .from("email_campaign_recipient")
      .update({ status: effectiveStatus })
      .eq("id", delivery.campaign_recipient_id);
    // Recipients are owned through their campaign and do not duplicate an
    // `owner_id` column. The delivery lookup above already enforced owner
    // scope; filtering this table by a missing column breaks SES callbacks.
    const { error: recipientError } = await recipientQuery;
    throwOnError(recipientError);
  }
  if (delivery?.id) {
    let transactionalQuery = client
      .from("email_transactional_request")
      .update({ status: effectiveStatus })
      .eq("delivery_id", delivery.id);
    if (ownerId)
      transactionalQuery = transactionalQuery.eq("owner_id", ownerId);
    const { error: transactionalError } = await transactionalQuery;
    throwOnError(transactionalError);
  }
  if (
    delivery?.contact_id &&
    statusChanged &&
    ["bounced", "complaint", "unsubscribed"].includes(effectiveStatus)
  ) {
    const contactStatus =
      effectiveStatus === "bounced"
        ? "bounced"
        : effectiveStatus === "complaint"
          ? "complained"
          : "unsubscribed";
    let contactQuery = client
      .from("email_contact")
      .update({ status: contactStatus })
      .eq("id", delivery.contact_id);
    if (ownerId) contactQuery = contactQuery.eq("owner_id", ownerId);
    const { error: contactError } = await contactQuery;
    throwOnError(contactError);
  }
  if (
    delivery?.owner_id &&
    statusChanged &&
    ["bounced", "complaint", "failed"].includes(effectiveStatus)
  ) {
    const kind =
      effectiveStatus === "bounced"
        ? "bounce"
        : effectiveStatus === "failed"
          ? "failure"
          : "complaint";
    const { error: alertError } = await client
      .from("email_operational_alert")
      .insert([
        {
          owner_id: delivery.owner_id,
          kind,
          severity: effectiveStatus === "complaint" ? "critical" : "warning",
          message: `Evento operacional de e-mail: ${effectiveStatus}`,
          details: { delivery_id: delivery.id, status: effectiveStatus },
        },
      ]);
    throwOnError(alertError);
  }
  return {
    duplicate: false,
    delivery_id: delivery?.id ?? null,
    status: effectiveStatus,
    provider_message_id: providerMessageId,
  };
}

export type EmailEventClient = SupabaseClient;
