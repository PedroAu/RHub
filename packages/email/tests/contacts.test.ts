import { describe, expect, it } from "vitest";
import {
  canSendWithinFrequencyCap,
  matchesDynamicSegment,
  normalizeEmail,
  parseCsvRows,
} from "../src/contacts.ts";
import { EmailContactSchema } from "../src/types.ts";

const contact = EmailContactSchema.parse({
  id: "00000000-0000-4000-8000-000000000001",
  owner_id: "00000000-0000-4000-8000-000000000002",
  email: "ana@example.com",
  email_normalized: "ana@example.com",
  full_name: "Ana",
  status: "active",
  origin: "manual",
  consent: { granted: true, source: "unit", method: "test" },
  custom_fields: { plan: "pro", score: 10 },
  preferences: { newsletter: true },
  frequency_cap: 2,
  created_at: "2026-08-20T00:00:00.000Z",
  updated_at: "2026-08-20T00:00:00.000Z",
  deleted_at: null,
});

describe("EMAIL contact foundation", () => {
  it("normalizes and validates addresses deterministically", () => {
    expect(normalizeEmail("  Ana@Example.COM ")).toBe("ana@example.com");
    expect(() => normalizeEmail("not-an-email")).toThrow();
  });

  it("parses quoted CSV fields and maps semicolon-separated files", () => {
    expect(
      parseCsvRows('email;nome;tags\nana@example.com;"Ana; Silva";lead|vip'),
    ).toEqual([
      { email: "ana@example.com", nome: "Ana; Silva", tags: "lead|vip" },
    ]);
    expect(parseCsvRows('email,name\nana@example.com,"Ana, Silva"')).toEqual([
      { email: "ana@example.com", name: "Ana, Silva" },
    ]);
  });

  it("evaluates dynamic segment rules against current contact data", () => {
    expect(
      matchesDynamicSegment(contact, {
        all: [
          { field: "custom_fields.plan", operator: "eq", value: "pro" },
          { field: "preferences.newsletter", operator: "eq", value: true },
          { field: "custom_fields.score", operator: "exists" },
        ],
      }),
    ).toBe(true);
    expect(
      matchesDynamicSegment(contact, {
        all: [{ field: "custom_fields.plan", operator: "eq", value: "free" }],
      }),
    ).toBe(false);
  });

  it("blocks only after a configured frequency cap is reached", () => {
    expect(canSendWithinFrequencyCap(null, 99)).toEqual({
      allowed: true,
      reason: null,
    });
    expect(canSendWithinFrequencyCap(2, 1)).toEqual({
      allowed: true,
      reason: null,
    });
    expect(canSendWithinFrequencyCap(2, 2)).toEqual({
      allowed: false,
      reason: "frequency_cap_exceeded",
    });
    expect(() => canSendWithinFrequencyCap(2, -1)).toThrow(
      "recent_eligible_sends_invalid",
    );
  });

  it("avalia eventos de transporte em segmentos dinâmicos", () => {
    expect(
      matchesDynamicSegment(
        contact,
        { all: [{ field: "events.open", operator: "eq", value: true }] },
        new Set(["open"]),
      ),
    ).toBe(true);
  });
});
