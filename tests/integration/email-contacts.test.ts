import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  addEmailContact,
  createDynamicSegment,
  deleteEmailContact,
  importEmailContactsCsv,
  listEmailContacts,
  updateEmailContact,
} from "../../packages/email/src/contacts.ts";
import {
  markDeliverySent,
  processSesEvent,
  recordQueuedDelivery,
} from "../../packages/email/src/events.ts";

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
) {
  throw new Error("email_contact_integration_requires_supabase_credentials");
}

describeIf("EMAIL-2 contacts and audience", () => {
  let service: SupabaseClient;
  let userClient: SupabaseClient;
  let anonymous: SupabaseClient;
  let userId: string;
  let login: string;
  const ids: string[] = [];

  beforeAll(async () => {
    service = createClient(url!, serviceRole!);
    userClient = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    anonymous = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    login = `email2-${Date.now()}@example.com`;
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
    for (const id of ids)
      await service?.from("email_contact").delete().eq("id", id);
    if (userId) await service?.auth.admin.deleteUser(userId);
  });

  it("enforces RLS, CSV ingestion, filters and dynamic segments", async () => {
    const first = await addEmailContact(
      {
        email: `primary-${Date.now()}@example.com`,
        origin: "integration",
        consent: { granted: true, source: "integration", method: "test" },
        full_name: "Primary",
        lists: ["pilot"],
        tags: ["lead"],
        custom_fields: { plan: "pro" },
        preferences: { newsletter: true },
        frequency_cap: 2,
      },
      { client: userClient, ownerId: userId },
    );
    ids.push(first.id);

    const imported = await importEmailContactsCsv(
      "email,nome,origem,tags,custom_plan,consent_granted,consent_source\n" +
        `csv-${Date.now()}@example.com,CSV,import,lead,free,true,integration\n` +
        "invalido,Inválido,import,,free,true,integration\n",
      { client: userClient, ownerId: userId },
    );
    expect(imported).toMatchObject({
      imported: 1,
      rejected: 1,
      duplicates: 0,
      updated: 0,
    });

    const segment = await createDynamicSegment(
      {
        name: "Pro newsletter",
        definition: {
          all: [
            { field: "custom_fields.plan", operator: "eq", value: "pro" },
            { field: "preferences.newsletter", operator: "eq", value: true },
          ],
        },
      },
      { client: userClient, ownerId: userId },
    );
    const audience = await listEmailContacts(
      { dynamic_segment_id: segment.id },
      { client: userClient, ownerId: userId },
    );
    expect(audience.map((contact) => contact.id)).toContain(first.id);
    expect(audience.filter((contact) => contact.id === first.id)).toHaveLength(
      1,
    );

    await updateEmailContact(
      {
        id: first.id,
        custom_fields: { plan: "free" },
        preferences: { newsletter: false },
      },
      { client: userClient, ownerId: userId },
    );
    expect(
      (
        await listEmailContacts(
          { dynamic_segment_id: segment.id },
          { client: userClient, ownerId: userId },
        )
      ).map((contact) => contact.id),
    ).not.toContain(first.id);

    await updateEmailContact(
      {
        id: first.id,
        custom_fields: { plan: "pro" },
        preferences: { newsletter: true },
      },
      { client: userClient, ownerId: userId },
    );
    const firstRecalculation = await listEmailContacts(
      { dynamic_segment_id: segment.id },
      { client: userClient, ownerId: userId },
    );
    const repeatedRecalculation = await listEmailContacts(
      { dynamic_segment_id: segment.id },
      { client: userClient, ownerId: userId },
    );
    expect(repeatedRecalculation.map((contact) => contact.id)).toEqual(
      firstRecalculation.map((contact) => contact.id),
    );
    expect(
      repeatedRecalculation.filter((contact) => contact.id === first.id),
    ).toHaveLength(1);

    const { data: hidden, error: rlsError } = await anonymous
      .from("email_contact")
      .select("id")
      .eq("id", first.id);
    expect(hidden === null || hidden.length === 0).toBe(true);
    expect(rlsError === null || rlsError?.code === "42501").toBe(true);

    const delivery = await recordQueuedDelivery(
      {
        contact_id: first.id,
        recipient: first.email,
        stream: "marketing",
        template: "welcome",
      },
      { client: userClient, ownerId: userId },
    );
    const sentEvent = {
      eventType: "Send",
      event_id: `send-${Date.now()}`,
      mail: { messageId: `ses-${Date.now()}`, destination: [first.email] },
    };
    await markDeliverySent(delivery.id, sentEvent.mail.messageId, {
      client: userClient,
      ownerId: userId,
    });
    const sent = await processSesEvent(sentEvent, {
      client: service,
      ownerId: userId,
    });
    expect(sent).toMatchObject({ duplicate: false, status: "sent" });
    const duplicate = await processSesEvent(sentEvent, {
      client: service,
      ownerId: userId,
    });
    expect(duplicate).toMatchObject({
      duplicate: true,
      delivery_id: delivery.id,
    });
    await processSesEvent(
      {
        eventType: "Bounce",
        event_id: `bounce-${Date.now()}`,
        mail: {
          messageId: sentEvent.mail.messageId,
          destination: [first.email],
        },
      },
      { client: service, ownerId: userId },
    );
    const { data: bounced, error: bouncedError } = await userClient
      .from("email_contact")
      .select("status")
      .eq("id", first.id)
      .single();
    expect(bouncedError).toBeNull();
    expect(bounced).toEqual({ status: "bounced" });

    await deleteEmailContact(first.id, { client: userClient, ownerId: userId });
    const { data: audit, error: auditError } = await userClient
      .from("email_contact_audit")
      .select("action, contact_id")
      .eq("contact_id", first.id)
      .eq("action", "deleted")
      .single();
    expect(auditError).toBeNull();
    expect(audit).toEqual({ action: "deleted", contact_id: first.id });
    ids.splice(ids.indexOf(first.id), 1);
  });
});
