import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@rhub/email/templates", () => ({
  getEmailTemplate: vi.fn(),
  saveEmailTemplateVersion: vi.fn(),
}));

import {
  getEmailTemplate,
  saveEmailTemplateVersion,
} from "@rhub/email/templates";
import { createClient } from "@/lib/supabase/server";
import { GET, PUT } from "./route";

const TEMPLATE_ID = "00000000-0000-4000-8000-000000000001";
const INTERNAL_MESSAGE = "relation public.secret_table does not exist";
const context = { params: Promise.resolve({ templateId: TEMPLATE_ID }) };

describe("/api/email/templates/[templateId]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({
          data: { user: { id: "00000000-0000-4000-8000-000000000002" } },
        }),
      },
    } as never);
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("does not expose internal errors while reopening a template", async () => {
    vi.mocked(getEmailTemplate).mockRejectedValue(new Error(INTERNAL_MESSAGE));

    const response = await GET(new Request("http://localhost"), context);
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: "internal_error",
        message: "Não foi possível carregar o template.",
      },
    });
    expect(JSON.stringify(body)).not.toContain(INTERNAL_MESSAGE);
    expect(console.error).toHaveBeenCalledWith("email_template_load_failed");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      INTERNAL_MESSAGE,
    );
  });

  it("does not expose internal errors while saving a template", async () => {
    vi.mocked(saveEmailTemplateVersion).mockRejectedValue(
      new Error(INTERNAL_MESSAGE),
    );

    const response = await PUT(
      new Request("http://localhost", {
        method: "PUT",
        body: JSON.stringify({ name: "Teste", document: { blocks: [] } }),
      }),
      context,
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error).toEqual({
      code: "internal_error",
      message: "Não foi possível salvar o template.",
    });
    expect(JSON.stringify(body)).not.toContain(INTERNAL_MESSAGE);
    expect(console.error).toHaveBeenCalledWith("email_template_save_failed");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      INTERNAL_MESSAGE,
    );
  });
});
