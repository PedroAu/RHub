import { z } from "zod";
import {
  markDeliveryFailed,
  markDeliverySent,
  recordQueuedDelivery,
} from "./events.ts";
import {
  EmailTransportMessageSchema,
  type EmailTransportAdapter,
} from "./transport.ts";
import type { EmailServiceOptions } from "./types.ts";

async function withTransportTimeout<T>(promise: Promise<T>, timeoutMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error("transport_timeout")),
          timeoutMs,
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export async function sendEmailThroughTransport(
  input: {
    contact_id?: string;
    campaign_recipient_id?: string;
    recipient: string;
    stream: "marketing" | "transactional";
    template?: string;
    from: string;
    subject: string;
    html: string;
    text?: string;
    configuration_set?: string;
  },
  transport: EmailTransportAdapter,
  options: EmailServiceOptions,
) {
  const delivery = z
    .object({ id: z.string().uuid() })
    .parse(await recordQueuedDelivery(input, options));
  const message = EmailTransportMessageSchema.parse({
    internal_delivery_id: delivery.id,
    recipient: input.recipient,
    from: input.from,
    subject: input.subject,
    html: input.html,
    text: input.text,
    configuration_set: input.configuration_set,
  });
  let result: Awaited<ReturnType<EmailTransportAdapter["send"]>>;
  try {
    result = await withTransportTimeout(transport.send(message), 30_000);
  } catch (error) {
    await markDeliveryFailed(
      delivery.id,
      error instanceof Error ? error.name : "transport_error",
      options,
    );
    throw error;
  }
  let persistenceError: unknown;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await markDeliverySent(
        delivery.id,
        result.provider_message_id,
        options,
      );
    } catch (error) {
      persistenceError = error;
    }
  }
  const failure = new Error("delivery_status_persistence_failed") as Error & {
    cause?: unknown;
  };
  failure.cause = persistenceError;
  throw failure;
}
