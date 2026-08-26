import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  createEmailTemplate,
  publishEmailTemplateVersion,
} from "../../packages/email/src/templates.ts";
import {
  getTransactionalResult,
  submitTransactionalEmail,
} from "../../packages/email/src/transactional.ts";
import { processSesEvent } from "../../packages/email/src/events.ts";
import { AcceptanceFakeTransport } from "../../packages/email/tests/support/acceptance-harness.ts";

const describeIf =
  process.env.RUN_SUPABASE_INTEGRATION === "1" ? describe : describe.skip;
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRole =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE;
if (
  process.env.RUN_SUPABASE_INTEGRATION === "1" &&
  (!url || !anonKey || !serviceRole)
)
  throw new Error(
    "email_transactional_integration_requires_supabase_credentials",
  );

describeIf("EMAIL-8 transactional", () => {
  let service: SupabaseClient;
  let userClient: SupabaseClient;
  let userId: string;
  beforeAll(async () => {
    service = createClient(url!, serviceRole!);
    userClient = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const login = `email8-${Date.now()}@example.com`;
    const { data, error } = await service.auth.admin.createUser({
      email: login,
      password: "TestPassword123!",
      email_confirm: true,
    });
    if (error) throw error;
    userId = data.user.id;
    const { error: signInError } = await userClient.auth.signInWithPassword({
      email: login,
      password: "TestPassword123!",
    });
    if (signInError) throw signInError;
  });
  afterAll(async () => {
    await userClient?.auth.signOut();
    if (userId) await service?.auth.admin.deleteUser(userId);
  });
  it("accepts a published template once and replays idempotently", async () => {
    const template = await createEmailTemplate(
      {
        name: "Transactional",
        document: { variables: [], blocks: [{ type: "text", text: "Olá" }] },
      },
      { client: userClient, ownerId: userId },
    );
    await publishEmailTemplateVersion(
      template.template.id,
      template.version.id,
      {
        client: userClient,
        ownerId: userId,
      },
    );
    const request = {
      event_type: "account.created",
      recipient: `tx-${Date.now()}@example.com`,
      template: template.version.id,
      variables: {},
      idempotency_key: "tx-event-123456",
    };
    const first = await submitTransactionalEmail(request, {
      client: userClient,
      ownerId: userId,
    });
    expect(first.duplicate).toBe(false);
    expect(first.result.status).toBe("queued");
    const replay = await submitTransactionalEmail(request, {
      client: userClient,
      ownerId: userId,
    });
    expect(replay.duplicate).toBe(true);
    expect(replay.result.id).toBe(first.result.id);

    const transport = new AcceptanceFakeTransport(0);
    const transportedRequest = {
      ...request,
      recipient: `tx-fake-${Date.now()}@example.com`,
      idempotency_key: "tx-event-fake-123456",
    };
    const sent = await submitTransactionalEmail(transportedRequest, {
      client: userClient,
      ownerId: userId,
      from: "acceptance-sender@example.invalid",
      transport,
    });
    expect(sent.duplicate).toBe(false);
    expect(sent.result.status).toBe("sent");
    expect(transport.sent).toBe(1);

    const sentReplay = await submitTransactionalEmail(transportedRequest, {
      client: userClient,
      ownerId: userId,
      from: "acceptance-sender@example.invalid",
      transport,
    });
    expect(sentReplay.duplicate).toBe(true);
    expect(sentReplay.result.id).toBe(sent.result.id);
    expect(transport.sent).toBe(1);

    const deliveryEvent = await processSesEvent(
      {
        eventType: "Delivery",
        event_id: `transactional-delivery-${Date.now()}`,
        mail: {
          messageId: "acceptance-fake-1",
          destination: [transportedRequest.recipient],
        },
      },
      { client: service, ownerId: userId },
    );
    expect(deliveryEvent.status).toBe("delivered");
    expect(
      (
        await getTransactionalResult(sent.result.id, {
          client: userClient,
          ownerId: userId,
        })
      ).status,
    ).toBe("delivered");
  });
});
