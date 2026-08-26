import { describe, expect, it } from "vitest";
import {
  ACCEPTANCE_CONFIRMATION,
  AcceptanceFakeTransport,
  assertSanitizedAcceptanceReport,
  classifyIsolationResult,
  deterministicContactFixture,
  percentile,
  quotaChunks,
  readEmailAcceptanceConfig,
} from "./support/acceptance-harness.ts";

const baseEnv = (): NodeJS.ProcessEnv => ({
  EMAIL_ACCEPTANCE_CONFIRM: ACCEPTANCE_CONFIRMATION,
  EMAIL_ACCEPTANCE_TARGET: "test",
  EMAIL_ACCEPTANCE_TRANSPORT: "fake",
  EMAIL_ACCEPTANCE_RUN_ID: "unit-fixture",
  EMAIL_ACCEPTANCE_CONTACTS: "10",
  EMAIL_ACCEPTANCE_QUOTA_TOTAL: "20",
  EMAIL_ACCEPTANCE_TRANSACTIONAL_SAMPLES: "5",
  EMAIL_ACCEPTANCE_REPORT_PATH: "output/email-acceptance/unit-fixture.json",
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_ANON_KEY: "test-anon-value",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-value",
});

describe("EMAIL-2/5/8 acceptance harness", () => {
  it("requires explicit test-only configuration and labels local evidence", () => {
    const config = readEmailAcceptanceConfig(baseEnv(), "/workspace");
    expect(config).toMatchObject({
      target: "test",
      transport: "fake",
      contactCount: 10,
      quotaTotal: 20,
      localTarget: true,
      reportPath: "/workspace/output/email-acceptance/unit-fixture.json",
    });
    expect(config.runFingerprint).toMatch(/^[a-f0-9]{12}$/);
  });

  it.each([
    [{ EMAIL_ACCEPTANCE_CONFIRM: "yes" }, "acceptance_confirmation_invalid"],
    [
      { EMAIL_ACCEPTANCE_TRANSPORT: "ses" },
      "acceptance_fake_transport_required",
    ],
    [{ NODE_ENV: "production" }, "acceptance_production_runtime_forbidden"],
    [
      { SES_ENVIRONMENT: "sandbox" },
      "acceptance_real_transport_configuration_forbidden",
    ],
    [
      { AWS_ACCESS_KEY_ID: "credential" },
      "acceptance_real_transport_configuration_forbidden",
    ],
    [
      { SUPABASE_URL: "https://rhub-prod.example.com" },
      "acceptance_production_target_forbidden",
    ],
    [
      { EMAIL_ACCEPTANCE_REPORT_PATH: "../report.json" },
      "acceptance_report_path_outside_workspace",
    ],
  ])("fails closed for unsafe configuration %o", (changes, message) => {
    expect(() =>
      readEmailAcceptanceConfig({ ...baseEnv(), ...changes }, "/workspace"),
    ).toThrow(message);
  });

  it("requires the full 15,000 ceiling for an acceptance target", () => {
    expect(() =>
      readEmailAcceptanceConfig(
        { ...baseEnv(), EMAIL_ACCEPTANCE_TARGET: "acceptance" },
        "/workspace",
      ),
    ).toThrow("acceptance_full_capacity_required");
  });

  it("builds deterministic fixtures and quota chunks", () => {
    const first = deterministicContactFixture("unit-fixture", "owner", 0);
    const repeated = deterministicContactFixture("unit-fixture", "owner", 0);
    expect(first).toEqual(repeated);
    expect(first.email).toBe("acceptance-unit-fixture-00001@example.invalid");
    expect(quotaChunks(15_000, 128)).toHaveLength(128);
    expect(
      quotaChunks(15_000, 128).reduce((sum, value) => sum + value, 0),
    ).toBe(15_000);
  });

  it("accepts only zero rows or explicit access denial as isolation", () => {
    expect(
      classifyIsolationResult({ count: 0, status: 200, error: null }),
    ).toBe("zero_rows");
    expect(
      classifyIsolationResult({ count: null, status: 401, error: {} }),
    ).toBe("access_denied");
    expect(
      classifyIsolationResult({
        count: null,
        status: 400,
        error: { code: "42501" },
      }),
    ).toBe("access_denied");
    expect(
      classifyIsolationResult({
        count: null,
        status: 500,
        error: { code: "XX000" },
      }),
    ).toBeNull();
    expect(
      classifyIsolationResult({ count: 1, status: 200, error: null }),
    ).toBeNull();
  });

  it("uses nearest-rank percentiles and a fake-only transport", async () => {
    expect(percentile([1, 2, 3, 4, 100], 0.5)).toBe(3);
    expect(percentile([1, 2, 3, 4, 100], 0.95)).toBe(100);
    const transport = new AcceptanceFakeTransport(0);
    await transport.send({
      internal_delivery_id: "00000000-0000-4000-8000-000000000001",
      recipient: "fixture@example.invalid",
      from: "sender@example.invalid",
      subject: "Fixture",
      html: "<p>Fixture</p>",
    });
    expect(transport.sent).toBe(1);
  });

  it("rejects PII, identifiers and credential material in reports", () => {
    expect(() =>
      assertSanitizedAcceptanceReport({ result: "pass", p95: 12 }),
    ).not.toThrow();
    expect(() =>
      assertSanitizedAcceptanceReport({ recipient: "fixture@example.invalid" }),
    ).toThrow("acceptance_report_forbidden_key");
    expect(() =>
      assertSanitizedAcceptanceReport({ note: "contains-secret-value" }, [
        "secret-value",
      ]),
    ).toThrow("acceptance_report_forbidden_value");
  });
});
