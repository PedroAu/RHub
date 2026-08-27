import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/email-operational-log", () => ({
  logEmailOperationalError: vi.fn(),
}));
vi.mock("@rhub/email", () => ({ importEmailContactsCsv: vi.fn() }));

import { importEmailContactsCsv } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { POST } from "./route";

const USER_ID = "00000000-0000-4000-8000-000000000001";

describe("/api/email/contacts/import", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }),
      },
    } as never);
  });

  it("imports a CSV with explicit update semantics for the authenticated owner", async () => {
    const report = {
      imported: 1,
      updated: 2,
      duplicates: 3,
      rejected: 0,
      rejected_rows: [],
    };
    vi.mocked(importEmailContactsCsv).mockResolvedValue(report as never);
    const form = new FormData();
    form.set(
      "file",
      new File(
        ["email,nome,consentimento\nana@example.com,Ana,sim"],
        "contacts.csv",
        { type: "text/csv" },
      ),
    );
    form.set("updateExisting", "true");
    const response = await POST(
      new Request("http://localhost/api/email/contacts/import", {
        method: "POST",
        body: form,
      }),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(report);
    expect(importEmailContactsCsv).toHaveBeenCalledWith(
      expect.stringContaining("ana@example.com"),
      expect.objectContaining({ ownerId: USER_ID, updateExisting: true }),
    );
  });

  it("rejects a missing file before invoking the domain importer", async () => {
    const response = await POST(
      new Request("http://localhost/api/email/contacts/import", {
        method: "POST",
        body: new FormData(),
      }),
    );
    expect(response.status).toBe(422);
    expect(importEmailContactsCsv).not.toHaveBeenCalled();
  });
});
