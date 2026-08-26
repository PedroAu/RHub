import { describe, expect, it } from "vitest";
import {
  emailFormConsentGranted,
  generateEmailFormSnippet,
} from "../src/forms.ts";

describe("EMAIL-6 forms", () => {
  it("generates a public snippet without secrets", () => {
    const snippet = generateEmailFormSnippet(
      "a".repeat(24),
      "https://rhub.example",
    );
    expect(snippet).toContain("/api/public/email/forms/");
    expect(snippet).not.toContain("service_role");
  });

  it("rejects invalid form keys", () => {
    expect(() =>
      generateEmailFormSnippet("short", "https://rhub.example"),
    ).toThrow("form_key_invalid");
  });

  it("não inventa consentimento quando o checkbox é opcional ou ausente", () => {
    expect(emailFormConsentGranted(undefined)).toBe(false);
    expect(emailFormConsentGranted("false")).toBe(false);
    expect(emailFormConsentGranted("on")).toBe(true);
  });

  it("respeita consentimento opcional no snippet sem alterar o padrão seguro", () => {
    expect(
      generateEmailFormSnippet("a".repeat(24), "https://rhub.example", {
        consentRequired: false,
      }),
    ).not.toContain('name="consent" type="checkbox" required');
    expect(
      generateEmailFormSnippet("a".repeat(24), "https://rhub.example"),
    ).toContain('name="consent" type="checkbox" required');
  });
});
