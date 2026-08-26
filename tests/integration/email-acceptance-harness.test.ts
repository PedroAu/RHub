import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  createEmailTemplate,
  publishEmailTemplateVersion,
} from "../../packages/email/src/templates.ts";
import { submitTransactionalEmail } from "../../packages/email/src/transactional.ts";
import {
  AcceptanceFakeTransport,
  classifyIsolationResult,
  cleanupAcceptanceOwners,
  deterministicContactFixture,
} from "../../packages/email/tests/support/acceptance-harness.ts";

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
  throw new Error("email_acceptance_integration_requires_supabase_credentials");

describeIf("EMAIL-2/5/8 acceptance harness", () => {
  let service: SupabaseClient;
  let primary: SupabaseClient;
  let observer: SupabaseClient;
  let anonymous: SupabaseClient;
  const ownerIds: string[] = [];

  beforeAll(() => {
    service = createClient(url!, serviceRole!);
    anonymous = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  });

  afterAll(async () => {
    await primary?.auth.signOut();
    await observer?.auth.signOut();
    if (ownerIds.length) {
      try {
        await cleanupAcceptanceOwners(service, ownerIds);
      } catch {
        // The test assertion preserves the original failure. This fallback is
        // best-effort only for a setup failure before the cleanup assertion.
      }
    }
  });

  it("proves explicit isolation and removes a published transactional fixture", async () => {
    const createOwner = async (label: string) => {
      const email = `acceptance-integration-${label}-${Date.now()}@example.invalid`;
      const password = "TestPassword123!";
      const { data, error } = await service.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error) throw error;
      ownerIds.push(data.user.id);
      const client = createClient(url!, anonKey!, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const signIn = await client.auth.signInWithPassword({ email, password });
      if (signIn.error) throw signIn.error;
      return { client, id: data.user.id };
    };

    const primaryOwner = await createOwner("primary");
    primary = primaryOwner.client;
    const observerOwner = await createOwner("observer");
    observer = observerOwner.client;
    const fixtures = [0, 1].map((index) =>
      deterministicContactFixture("integration", primaryOwner.id, index),
    );
    const insert = await primary.from("email_contact").insert(fixtures);
    if (insert.error) throw insert.error;

    const [observerResult, anonymousResult] = await Promise.all([
      observer
        .from("email_contact")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", primaryOwner.id),
      anonymous
        .from("email_contact")
        .select("id", { count: "exact", head: true })
        .eq("owner_id", primaryOwner.id),
    ]);
    expect(classifyIsolationResult(observerResult)).toBe("zero_rows");
    expect(classifyIsolationResult(anonymousResult)).toBe("access_denied");

    const template = await createEmailTemplate(
      {
        name: "Acceptance integration fixture",
        document: {
          variables: [],
          blocks: [{ type: "text", text: "Fixture" }],
        },
      },
      { client: primary, ownerId: primaryOwner.id },
    );
    await publishEmailTemplateVersion(
      template.template.id,
      template.version.id,
      {
        client: primary,
        ownerId: primaryOwner.id,
      },
    );
    const transport = new AcceptanceFakeTransport(0);
    const transactional = await submitTransactionalEmail(
      {
        event_type: "acceptance.integration",
        recipient: fixtures[0]!.email,
        template: template.version.id,
        variables: {},
        idempotency_key: "acceptance-integration-0001",
      },
      {
        client: primary,
        ownerId: primaryOwner.id,
        from: "acceptance-sender@example.invalid",
        transport,
      },
    );
    expect(transactional.result.status).toBe("sent");
    expect(transport.sent).toBe(1);

    await primary.auth.signOut();
    await observer.auth.signOut();
    const cleanup = await cleanupAcceptanceOwners(service, ownerIds);
    expect(cleanup).toEqual({ isolatedOwnersRemoved: 2, residualRows: 0 });
    ownerIds.length = 0;
  });
});
