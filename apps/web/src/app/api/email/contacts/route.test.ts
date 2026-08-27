import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/email-operational-log", () => ({
  logEmailOperationalError: vi.fn(),
}));
vi.mock("@rhub/email", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rhub/email")>();
  return { ...actual, addEmailContact: vi.fn(), listEmailContacts: vi.fn() };
});

import { addEmailContact, listEmailContacts } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { GET, POST } from "./route";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const contact = {
  id: "00000000-0000-4000-8000-000000000003",
  owner_id: USER_ID,
  email: "ana@example.com",
  email_normalized: "ana@example.com",
  full_name: "Ana",
  status: "active",
  origin: "manual",
  consent: { granted: true, source: "unit", method: "checkbox" },
  custom_fields: {},
  preferences: {},
  frequency_cap: null,
  created_at: "2026-08-27T00:00:00.000Z",
  updated_at: "2026-08-27T00:00:00.000Z",
  deleted_at: null,
};

describe("/api/email/contacts", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }),
      },
    } as never);
  });

  it("denies access without an authenticated session", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);
    const response = await GET(
      new Request("http://localhost/api/email/contacts"),
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      error: { code: "unauthorized" },
    });
  });

  it("lists contacts through the authenticated owner scope", async () => {
    vi.mocked(listEmailContacts).mockResolvedValue([contact] as never);
    const response = await GET(
      new Request("http://localhost/api/email/contacts?status=active&limit=10"),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ contacts: [contact] });
    expect(listEmailContacts).toHaveBeenCalledWith(
      expect.objectContaining({ status: "active", limit: 10 }),
      expect.objectContaining({ ownerId: USER_ID }),
    );
  });

  it("creates a consented contact and never exposes service details", async () => {
    vi.mocked(addEmailContact).mockResolvedValue(contact as never);
    const response = await POST(
      new Request("http://localhost/api/email/contacts", {
        method: "POST",
        body: JSON.stringify({
          email: "ana@example.com",
          full_name: "Ana",
          origin: "manual",
          consent: { granted: true, source: "unit", method: "checkbox" },
        }),
      }),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(contact);
    expect(addEmailContact).toHaveBeenCalledWith(
      expect.objectContaining({ email: "ana@example.com" }),
      expect.objectContaining({ ownerId: USER_ID }),
    );
  });

  it("rejects a contact without consent before persistence", async () => {
    const response = await POST(
      new Request("http://localhost/api/email/contacts", {
        method: "POST",
        body: JSON.stringify({ email: "ana@example.com", origin: "manual" }),
      }),
    );
    expect(response.status).toBe(422);
    expect(await response.json()).toMatchObject({
      error: { code: "validation_error" },
    });
    expect(addEmailContact).not.toHaveBeenCalled();
  });
});
