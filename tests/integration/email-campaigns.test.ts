import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { addEmailContact } from "../../packages/email/src/contacts.ts";
import {
  cancelEmailCampaign,
  confirmEmailMonthlyQuota,
  confirmCampaignTestAudience,
  createEmailCampaign,
  duplicateEmailCampaign,
  listEmailCampaigns,
  reserveMonthlyQuota,
  sendCampaignTestAudience,
} from "../../packages/email/src/campaigns.ts";
import { createEmailTemplate } from "../../packages/email/src/templates.ts";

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
  throw new Error("email_campaign_integration_requires_supabase_credentials");

describeIf("EMAIL-5 campaigns", () => {
  class FakeTransport {
    async send() {
      return {
        provider_message_id: `integration-campaign-fake-${Date.now()}`,
      };
    }
  }

  let service: SupabaseClient;
  let userClient: SupabaseClient;
  let userId: string;
  beforeAll(async () => {
    service = createClient(url!, serviceRole!);
    userClient = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const login = `email5-${Date.now()}@example.com`;
    const { data, error } = await service.auth.admin.createUser({
      email: login,
      password: "TestPassword123!",
      email_confirm: true,
    });
    if (error) throw error;
    userId = data.user.id;
    const { error: profileError } = await service.from("profiles").upsert(
      {
        id: userId,
        nome: "EMAIL-5 integration",
        email: login,
        papel: "gestor_interno",
      },
      { onConflict: "id" },
    );
    if (profileError) throw profileError;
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

  it("snapshots audience, cancels safely and reserves quota atomically", async () => {
    const contact = await addEmailContact(
      {
        email: `campaign-${Date.now()}@example.com`,
        origin: "integration",
        consent: { granted: true, source: "integration", method: "test" },
      },
      { client: userClient, ownerId: userId },
    );
    const template = await createEmailTemplate(
      {
        name: "Campaign template",
        document: { variables: [], blocks: [{ type: "text", text: "Olá" }] },
      },
      { client: userClient, ownerId: userId },
    );
    const campaign = await createEmailCampaign(
      {
        name: "Pilot",
        template_id: template.template.id,
        template_version_id: template.version.id,
        subject: "Pilot",
        audience: { origin: "integration" },
        content_snapshot: { html: template.version.html },
        scheduled_at: new Date(Date.now() + 60_000).toISOString(),
      },
      { client: userClient, ownerId: userId },
    );
    expect(campaign.status).toBe("scheduled");
    expect(campaign.audience_snapshot).toContain(contact.id);
    const copy = await duplicateEmailCampaign(campaign.id, {
      client: userClient,
      ownerId: userId,
    });
    expect(copy.name).toBe("Pilot (cópia)");
    const cancelled = await cancelEmailCampaign(campaign.id, {
      client: userClient,
      ownerId: userId,
    });
    expect(cancelled.status).toBe("cancelled");
    expect(
      (await listEmailCampaigns({ client: userClient, ownerId: userId }))
        .length,
    ).toBe(2);
    expect(
      await reserveMonthlyQuota(
        { requested: 15_000, month: "2099-01" },
        { client: userClient, ownerId: userId },
      ),
    ).toMatchObject({ allowed: true, used: 15_000 });
    expect(
      await reserveMonthlyQuota(
        { requested: 1, month: "2099-01" },
        { client: userClient, ownerId: userId },
      ),
    ).toMatchObject({ allowed: false, used: 15_000 });
    expect(
      await confirmEmailMonthlyQuota(
        { month: "2099-01" },
        { client: userClient, ownerId: userId },
      ),
    ).toMatchObject({ confirmed: true, used: 15_000 });
    expect(
      await reserveMonthlyQuota(
        { requested: 1, month: "2099-01" },
        { client: userClient, ownerId: userId },
      ),
    ).toMatchObject({ allowed: true, used: 15_001 });
  });

  it("records a test-audience audit through the authenticated service layer", async () => {
    const contact = await addEmailContact(
      {
        email: `campaign-audit-${Date.now()}@example.com`,
        origin: "integration-audit",
        consent: { granted: true, source: "integration", method: "test" },
        preferences: { marketing: true },
      },
      { client: userClient, ownerId: userId },
    );
    const template = await createEmailTemplate(
      {
        name: `Campaign audit template ${Date.now()}`,
        document: { variables: [], blocks: [{ type: "text", text: "Audit" }] },
      },
      { client: userClient, ownerId: userId },
    );
    const campaign = await createEmailCampaign(
      {
        name: `Campaign audit ${Date.now()}`,
        template_id: template.template.id,
        template_version_id: template.version.id,
        subject: "Audit",
        audience: { origin: "integration-audit" },
        content_snapshot: { html: template.version.html },
      },
      { client: userClient, ownerId: userId },
    );
    await confirmCampaignTestAudience(
      campaign.id,
      [contact.id],
      { client: userClient, ownerId: userId },
    );
    const result = await sendCampaignTestAudience(
      campaign.id,
      [contact.id],
      { from: "hello@mail.rhcursos.com.br" },
      new FakeTransport(),
      { client: userClient, ownerId: userId },
    );
    expect(result.results).toEqual([{ contact_id: contact.id, status: "sent" }]);
    const audit = await userClient
      .from("email_campaign_audit")
      .select("action")
      .eq("campaign_id", campaign.id)
      .eq("action", "test_audience")
      .maybeSingle();
    expect(audit.error).toBeNull();
    expect(audit.data?.action).toBe("test_audience");
  });
});
