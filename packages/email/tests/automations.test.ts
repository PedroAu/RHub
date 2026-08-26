import { describe, expect, it } from "vitest";
import {
  AutomationSchema,
  AutomationTriggerSchema,
  canTransitionAutomation,
  evaluateAutomationContactEligibility,
  listAutomationRunsByContact,
} from "../src/automations.ts";

describe("EMAIL-7 automation catalog", () => {
  it("accepts only lifecycle transitions from the closed state machine", () => {
    expect(canTransitionAutomation("draft", "active")).toBe(true);
    expect(canTransitionAutomation("active", "paused")).toBe(true);
    expect(canTransitionAutomation("paused", "active")).toBe(true);
    expect(canTransitionAutomation("paused", "ended")).toBe(true);
    expect(canTransitionAutomation("active", "ended")).toBe(true);
    expect(canTransitionAutomation("ended", "active")).toBe(false);
    expect(canTransitionAutomation("draft", "paused")).toBe(false);
  });

  it("normaliza configuração de gatilho e condição de saída vazias", () => {
    const automation = AutomationSchema.parse({
      id: "00000000-0000-4000-8000-000000000001",
      owner_id: "00000000-0000-4000-8000-000000000002",
      name: "Boas-vindas",
      trigger: "new_contact",
      steps: [{ type: "end" }],
      lifecycle: "draft",
      goal: null,
      exit_condition: {},
      reentry_policy: "deny",
      created_at: "2026-08-21T00:00:00.000Z",
      updated_at: "2026-08-21T00:00:00.000Z",
    });
    expect(automation.trigger_config).toEqual({});
    expect(automation.exit_condition).toEqual({ all: [] });
  });

  it("mantém scheduled_date no catálogo fechado", () => {
    expect(AutomationTriggerSchema.parse("scheduled_date")).toBe(
      "scheduled_date",
    );
  });

  it("consulta a timeline por contato com owner scope", async () => {
    const contactId = "00000000-0000-4000-8000-000000000002";
    const calls: Array<[string, string, string]> = [];
    const row = {
      id: "00000000-0000-4000-8000-000000000001",
      automation_id: "00000000-0000-4000-8000-000000000003",
      contact_id: contactId,
      trigger_key: "new_contact:1",
      status: "running",
      current_step: 0,
      next_run_at: null,
      timeline: [{ event: "triggered" }],
      created_at: "2026-08-21T00:00:00.000Z",
      updated_at: "2026-08-21T00:00:00.000Z",
    };
    const query = {
      select() {
        return this;
      },
      eq(field: string, value: string) {
        calls.push(["eq", field, value]);
        return this;
      },
      order() {
        return this;
      },
      then(resolve: (value: { data: (typeof row)[]; error: null }) => unknown) {
        return Promise.resolve(resolve({ data: [row], error: null }));
      },
    };
    const runs = await listAutomationRunsByContact(contactId, {
      client: { from: () => query } as never,
      ownerId: "00000000-0000-4000-8000-000000000004",
    });
    expect(runs[0]?.timeline).toEqual([{ event: "triggered" }]);
    expect(calls).toEqual([
      ["eq", "contact_id", contactId],
      ["eq", "owner_id", "00000000-0000-4000-8000-000000000004"],
    ]);
  });

  it("aplica consentimento, preferência e frequency cap antes do envio", () => {
    expect(
      evaluateAutomationContactEligibility({
        consentGranted: false,
        marketingOptIn: true,
        frequencyCap: null,
        recentEligibleSends: 0,
      }),
    ).toEqual({ allowed: false, reason: "consent_not_granted" });
    expect(
      evaluateAutomationContactEligibility({
        consentGranted: true,
        marketingOptIn: false,
        frequencyCap: null,
        recentEligibleSends: 0,
      }),
    ).toEqual({
      allowed: false,
      reason: "category_preference_disabled:marketing",
    });
    expect(
      evaluateAutomationContactEligibility({
        consentGranted: true,
        marketingOptIn: true,
        frequencyCap: 1,
        recentEligibleSends: 1,
      }),
    ).toEqual({ allowed: false, reason: "frequency_cap_exceeded" });
  });
});
