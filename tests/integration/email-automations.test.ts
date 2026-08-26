import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  advanceEmailAutomationRun,
  createEmailAutomation,
  listAutomationRuns,
  processDueAutomationRuns,
  transitionEmailAutomation,
  triggerDueScheduledAutomations,
  triggerEmailAutomation,
} from "../../packages/email/src/automations.ts";
import { addEmailContact } from "../../packages/email/src/contacts.ts";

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
  throw new Error("email_automation_integration_requires_supabase_credentials");

describeIf("EMAIL-7 automations", () => {
  let service: SupabaseClient;
  let userClient: SupabaseClient;
  let userId: string;
  beforeAll(async () => {
    service = createClient(url!, serviceRole!);
    userClient = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const login = `email7-${Date.now()}@example.com`;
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
  it("validates lifecycle and deduplicates repeated triggers", async () => {
    const contact = await addEmailContact(
      {
        email: `automation-${Date.now()}@example.com`,
        origin: "integration",
        consent: { granted: true, source: "integration", method: "test" },
      },
      { client: userClient, ownerId: userId },
    );
    const automation = await createEmailAutomation(
      {
        name: "Onboarding",
        trigger: "new_contact",
        steps: [{ type: "wait", minutes: 10 }, { type: "end" }],
        goal: "complete",
        reentry_policy: "deny",
      },
      { client: userClient, ownerId: userId },
    );
    const active = await transitionEmailAutomation(automation.id, "active", {
      client: userClient,
      ownerId: userId,
    });
    expect(active.lifecycle).toBe("active");
    const first = await triggerEmailAutomation(
      {
        automation_id: automation.id,
        contact_id: contact.id,
        trigger_key: "event-1",
      },
      { client: userClient, ownerId: userId },
    );
    expect(first.duplicate).toBe(false);
    const advanced = await advanceEmailAutomationRun(first.run!.id, {
      client: userClient,
      ownerId: userId,
      now: new Date("2026-01-01T00:00:00.000Z"),
    });
    expect(advanced.status).toBe("waiting");
    expect(advanced.current_step).toBe(1);
    expect(new Date(advanced.next_run_at!).toISOString()).toBe(
      "2026-01-01T00:10:00.000Z",
    );
    const duplicate = await triggerEmailAutomation(
      {
        automation_id: automation.id,
        contact_id: contact.id,
        trigger_key: "event-1",
      },
      { client: userClient, ownerId: userId },
    );
    expect(duplicate.duplicate).toBe(true);
    await expect(
      transitionEmailAutomation(automation.id, "draft", {
        client: userClient,
        ownerId: userId,
      }),
    ).rejects.toThrow("automation_transition_invalid");
    await transitionEmailAutomation(automation.id, "ended", {
      client: userClient,
      ownerId: userId,
    });
  });

  it("wires new_contact and matching tag_added once per contact", async () => {
    const newContactAutomation = await createEmailAutomation(
      {
        name: "New contact trigger",
        trigger: "new_contact",
        steps: [{ type: "end" }],
        reentry_policy: "deny",
      },
      { client: userClient, ownerId: userId },
    );
    const tagAutomation = await createEmailAutomation(
      {
        name: "Tag trigger",
        trigger: "tag_added",
        trigger_config: { tag: "vip" },
        steps: [{ type: "end" }],
        reentry_policy: "deny",
      },
      { client: userClient, ownerId: userId },
    );
    await transitionEmailAutomation(newContactAutomation.id, "active", {
      client: userClient,
      ownerId: userId,
    });
    await transitionEmailAutomation(tagAutomation.id, "active", {
      client: userClient,
      ownerId: userId,
    });

    const contact = await addEmailContact(
      {
        email: `automation-triggers-${Date.now()}@example.com`,
        origin: "integration",
        consent: { granted: true, source: "integration", method: "test" },
        tags: ["vip"],
      },
      { client: userClient, ownerId: userId },
    );
    const [newContactRuns, tagRuns] = await Promise.all([
      listAutomationRuns(newContactAutomation.id, {
        client: userClient,
        ownerId: userId,
      }),
      listAutomationRuns(tagAutomation.id, {
        client: userClient,
        ownerId: userId,
      }),
    ]);
    expect(newContactRuns).toHaveLength(1);
    expect(newContactRuns[0]).toMatchObject({
      contact_id: contact.id,
      trigger_key: `new_contact:${contact.id}`,
      status: "running",
    });
    expect(tagRuns).toHaveLength(1);
    expect(tagRuns[0]).toMatchObject({
      contact_id: contact.id,
      status: "running",
    });
    expect(tagRuns[0]?.trigger_key).toMatch(/^tag_added:/);

    await transitionEmailAutomation(newContactAutomation.id, "ended", {
      client: userClient,
      ownerId: userId,
    });
    await transitionEmailAutomation(tagAutomation.id, "ended", {
      client: userClient,
      ownerId: userId,
    });
  });

  it("triggers scheduled_date once and resumes a claimed wait at eligibility", async () => {
    const contact = await addEmailContact(
      {
        email: `automation-scheduled-${Date.now()}@example.com`,
        origin: "scheduled-integration",
        consent: { granted: true, source: "integration", method: "test" },
      },
      { client: userClient, ownerId: userId },
    );
    const scheduledAt = "2026-01-02T00:00:00.000Z";
    const automation = await createEmailAutomation(
      {
        name: "Scheduled trigger",
        trigger: "scheduled_date",
        trigger_config: { scheduled_at: scheduledAt },
        steps: [{ type: "wait", minutes: 1 }, { type: "end" }],
        reentry_policy: "deny",
      },
      { client: userClient, ownerId: userId },
    );
    await transitionEmailAutomation(automation.id, "active", {
      client: userClient,
      ownerId: userId,
    });

    const triggered = await triggerDueScheduledAutomations({
      client: userClient,
      ownerId: userId,
      now: new Date(scheduledAt),
    });
    expect(triggered).toContainEqual({
      automation_id: automation.id,
      contacts: expect.any(Number),
      status: "triggered",
    });
    expect(
      triggered.find((item) => item.automation_id === automation.id)?.contacts,
    ).toBeGreaterThanOrEqual(1);
    const replay = await triggerDueScheduledAutomations({
      client: userClient,
      ownerId: userId,
      now: new Date("2026-01-02T00:00:30.000Z"),
    });
    expect(replay).toContainEqual({
      automation_id: automation.id,
      contacts: 0,
      status: "processed",
    });
    const initialRuns = await listAutomationRuns(automation.id, {
      client: userClient,
      ownerId: userId,
    });
    expect(
      initialRuns.filter((run) => run.contact_id === contact.id),
    ).toHaveLength(1);

    await processDueAutomationRuns({
      client: userClient,
      ownerId: userId,
      now: new Date(scheduledAt),
      limit: 100,
    });
    const waiting = (
      await listAutomationRuns(automation.id, {
        client: userClient,
        ownerId: userId,
      })
    ).find((run) => run.contact_id === contact.id);
    expect(waiting).toMatchObject({
      status: "waiting",
      current_step: 1,
      next_run_at: "2026-01-02T00:01:00+00:00",
    });

    await processDueAutomationRuns({
      client: userClient,
      ownerId: userId,
      now: new Date("2026-01-02T00:01:00.000Z"),
      limit: 100,
    });
    const completed = (
      await listAutomationRuns(automation.id, {
        client: userClient,
        ownerId: userId,
      })
    ).find((run) => run.contact_id === contact.id);
    expect(completed).toMatchObject({ status: "completed", current_step: 2 });
    expect(completed?.timeline.map((event) => event.event)).toEqual(
      expect.arrayContaining(["triggered", "waiting", "completed"]),
    );
  });

  it("keeps replay idempotent and records a claimed send failure", async () => {
    const contact = await addEmailContact(
      {
        email: `automation-failure-${Date.now()}@example.com`,
        origin: "failure-integration",
        consent: { granted: true, source: "integration", method: "test" },
      },
      { client: userClient, ownerId: userId },
    );
    const automation = await createEmailAutomation(
      {
        name: "Failure trigger",
        trigger: "new_contact",
        steps: [
          {
            type: "send_email",
            template_id: "00000000-0000-4000-8000-000000000011",
            template_version_id: "00000000-0000-4000-8000-000000000012",
          },
        ],
        reentry_policy: "deny",
      },
      { client: userClient, ownerId: userId },
    );
    await transitionEmailAutomation(automation.id, "active", {
      client: userClient,
      ownerId: userId,
    });
    const first = await triggerEmailAutomation(
      {
        automation_id: automation.id,
        contact_id: contact.id,
        trigger_key: "failure-event-1",
      },
      { client: userClient, ownerId: userId },
    );
    const replay = await triggerEmailAutomation(
      {
        automation_id: automation.id,
        contact_id: contact.id,
        trigger_key: "failure-event-1",
      },
      { client: userClient, ownerId: userId },
    );
    expect(first.duplicate).toBe(false);
    expect(replay.duplicate).toBe(true);

    await processDueAutomationRuns({
      client: userClient,
      ownerId: userId,
      now: new Date("2026-01-03T00:00:00.000Z"),
      limit: 100,
    });
    const [failed] = await listAutomationRuns(automation.id, {
      client: userClient,
      ownerId: userId,
    });
    expect(failed).toMatchObject({ status: "failed", current_step: 0 });
    expect(failed?.timeline.at(-1)).toMatchObject({
      event: "failed",
      reason: "automation_transport_not_configured",
    });
  });
});
