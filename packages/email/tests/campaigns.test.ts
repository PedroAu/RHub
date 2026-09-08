import { describe, expect, it } from "vitest";
import {
  assertCampaignDue,
  EmailCampaignStatusSchema,
  evaluateMonthlyQuota,
  monthlyUsageKey,
  resolveCampaignFinalStatus,
  runCampaignPreflight,
} from "../src/campaigns.ts";

describe("EMAIL-5 campaigns", () => {
  it("computes the monthly key and fails closed at 15k", () => {
    expect(monthlyUsageKey(new Date("2026-08-20T12:00:00Z"))).toBe("2026-08");
    expect(evaluateMonthlyQuota(14_000, 1_000)).toMatchObject({
      allowed: true,
      remaining: 1_000,
    });
    expect(evaluateMonthlyQuota(15_000, 1)).toMatchObject({
      allowed: false,
      reason: "monthly_limit_exceeded",
    });
  });

  it("blocks campaigns with missing preflight requirements", () => {
    const result = runCampaignPreflight({
      from: "sender@example.com",
      subject: "",
      linksValid: true,
      variablesValid: true,
      suppressedCount: 0,
      audienceCount: 2,
      quota: evaluateMonthlyQuota(0, 2),
    });
    expect(result.ready).toBe(false);
    expect(result.checks.find((check) => check.key === "subject")?.passed).toBe(
      false,
    );
  });

  it("does not treat excluded suppressed recipients as a global preflight failure", () => {
    const result = runCampaignPreflight({
      from: "sender@example.com",
      subject: "Campanha",
      linksValid: true,
      variablesValid: true,
      suppressedCount: 2,
      audienceCount: 3,
      quota: evaluateMonthlyQuota(0, 3),
    });
    expect(result.ready).toBe(true);
    expect(
      result.checks.find((check) => check.key === "suppression"),
    ).toMatchObject({ severity: "warning", passed: false });
  });

  it("refuses a scheduled campaign before its due time", () => {
    expect(() =>
      assertCampaignDue(
        { status: "scheduled", scheduled_at: "2026-08-22T12:00:00.000Z" },
        new Date("2026-08-21T12:00:00.000Z"),
      ),
    ).toThrow("campaign_not_due:2026-08-22T12:00:00.000Z");
    expect(() =>
      assertCampaignDue(
        { status: "scheduled", scheduled_at: "2026-08-20T12:00:00.000Z" },
        new Date("2026-08-21T12:00:00.000Z"),
      ),
    ).not.toThrow();
  });

  it("não mascara uma campanha sem nenhum destinatário aceito", () => {
    expect(resolveCampaignFinalStatus(["failed", "unsubscribed"])).toBe(
      "failed",
    );
    expect(resolveCampaignFinalStatus(["failed", "sent"])).toBe("completed");
  });

  it.each([["failed"], ["failed", "unsubscribed"], ["sent", "failed"]])(
    "accepts the resolved terminal state in the persisted campaign schema: %j",
    (...statuses) => {
      expect(
        EmailCampaignStatusSchema.parse(resolveCampaignFinalStatus(statuses)),
      ).toBe(resolveCampaignFinalStatus(statuses));
    },
  );
});
