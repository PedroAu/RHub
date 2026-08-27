import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/email-operational-log", () => ({
  logEmailOperationalError: vi.fn(),
}));
vi.mock("@rhub/email", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@rhub/email")>();
  return {
    ...actual,
    deleteEmailContact: vi.fn(),
    getEmailContactWithAudience: vi.fn(),
    replaceEmailContactAudience: vi.fn(),
    updateEmailContact: vi.fn(),
  };
});

import {
  getEmailContactWithAudience,
  replaceEmailContactAudience,
  updateEmailContact,
} from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { GET, PATCH } from "./route";

const USER_ID = "00000000-0000-4000-8000-000000000001";
const CONTACT_ID = "00000000-0000-4000-8000-000000000003";
const contact = {
  id: CONTACT_ID,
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

describe("/api/email/contacts/[contactId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }),
      },
    } as never);
  });

  it("returns an owner-scoped contact with its lists and tags", async () => {
    vi.mocked(getEmailContactWithAudience).mockResolvedValue({
      contact,
      lists: ["Clientes"],
      tags: ["vip"],
    } as never);
    const response = await GET(
      new Request(`http://localhost/api/email/contacts/${CONTACT_ID}`),
      { params: Promise.resolve({ contactId: CONTACT_ID }) },
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      lists: ["Clientes"],
      tags: ["vip"],
    });
  });

  it("replaces membership when a contact is edited", async () => {
    vi.mocked(updateEmailContact).mockResolvedValue(contact as never);
    const response = await PATCH(
      new Request(`http://localhost/api/email/contacts/${CONTACT_ID}`, {
        method: "PATCH",
        body: JSON.stringify({
          full_name: "Ana Silva",
          lists: ["Clientes"],
          tags: ["vip"],
        }),
      }),
      { params: Promise.resolve({ contactId: CONTACT_ID }) },
    );
    expect(response.status).toBe(200);
    expect(replaceEmailContactAudience).toHaveBeenCalledWith(
      { id: CONTACT_ID, lists: ["Clientes"], tags: ["vip"] },
      expect.objectContaining({ ownerId: USER_ID }),
    );
  });
});
