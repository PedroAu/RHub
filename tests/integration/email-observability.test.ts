import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { addEmailContact } from "../../packages/email/src/contacts.ts";
import {
  getEmailDeliveryMetrics,
  listInactiveEmailContacts,
  recordEmailAlert,
  runEmailRetention,
  suppressEmailContact,
} from "../../packages/email/src/observability.ts";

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
    "email_observability_integration_requires_supabase_credentials",
  );

describeIf("EMAIL-9 observability", () => {
  let service: SupabaseClient;
  let userClient: SupabaseClient;
  let userId: string;
  beforeAll(async () => {
    service = createClient(url!, serviceRole!);
    userClient = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const login = `email9-${Date.now()}@example.com`;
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
  it("tracks alerts, suppression and deterministic inactive audience", async () => {
    const contact = await addEmailContact(
      {
        email: `inactive-${Date.now()}@example.com`,
        origin: "integration",
        consent: { granted: true, source: "integration", method: "test" },
      },
      { client: userClient, ownerId: userId },
    );
    expect(
      (
        await listInactiveEmailContacts(
          { inactiveSince: new Date(Date.now() - 86_400_000).toISOString() },
          { client: userClient, ownerId: userId },
        )
      ).map((item) => item.id),
    ).toContain(contact.id);
    expect(
      (
        await suppressEmailContact(contact.id, "suppressed", {
          client: userClient,
          ownerId: userId,
        })
      ).status,
    ).toBe("suppressed");
    expect(
      (
        await listInactiveEmailContacts(
          { inactiveSince: new Date(Date.now() - 86_400_000).toISOString() },
          { client: userClient, ownerId: userId },
        )
      ).map((item) => item.id),
    ).not.toContain(contact.id);
    expect(
      (
        await recordEmailAlert(
          {
            kind: "pilot",
            severity: "info",
            message: "Piloto aguardando aprovação",
            details: { environment: "sandbox" },
          },
          { client: service, ownerId: userId },
        )
      ).kind,
    ).toBe("pilot");
    expect(
      (
        await getEmailDeliveryMetrics(
          {},
          { client: userClient, ownerId: userId },
        )
      ).total,
    ).toBe(0);
  });

  it("purges expired events atomically and keeps immutable owner audit", async () => {
    const providerMessageId = `retention-${Date.now()}`;
    const oldDate = "2023-01-01T00:00:00.000Z";
    const { error: deliveryError } = await service
      .from("email_delivery")
      .insert({
        owner_id: userId,
        recipient: `retention-${Date.now()}@example.com`,
        stream: "transactional",
        status: "delivered",
        provider_message_id: providerMessageId,
        created_at: oldDate,
        updated_at: oldDate,
      });
    if (deliveryError) throw deliveryError;
    const { error: eventError } = await service
      .from("email_transport_event")
      .insert({
        owner_id: userId,
        provider_message_id: providerMessageId,
        event_key: `retention-event-${Date.now()}`,
        event_type: "Delivery",
        status: "delivered",
        received_at: oldDate,
      });
    if (eventError) throw eventError;

    const result = await runEmailRetention(
      { now: new Date("2026-08-21T00:00:00.000Z"), months: 24 },
      { client: userClient, ownerId: userId },
    );
    expect(result.owners).toEqual([
      expect.objectContaining({
        retention_owner_id: userId,
        deliveries_deleted: 1,
        events_deleted: 1,
      }),
    ]);
    const { data: audit, error: auditError } = await service
      .from("email_retention_audit")
      .select("deliveries_deleted, events_deleted")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false })
      .limit(1)
      .single();
    if (auditError) throw auditError;
    expect(audit).toMatchObject({
      deliveries_deleted: 1,
      events_deleted: 1,
    });
  });
});
