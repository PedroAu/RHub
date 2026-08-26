import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({
  createClient: vi.fn(),
}));

vi.mock("@rhub/email/templates", () => ({
  createEmailTemplate: vi.fn(),
  listEmailTemplates: vi.fn(),
}));

import { createEmailTemplate, listEmailTemplates } from "@rhub/email/templates";
import { createClient } from "@/lib/supabase/server";
import { GET, POST } from "./route";

const INTERNAL_MESSAGE =
  'duplicate key value violates unique constraint "email_template_owner_name_unique"';

function authenticate() {
  vi.mocked(createClient).mockResolvedValue({
    auth: {
      getUser: vi.fn().mockResolvedValue({
        data: { user: { id: "00000000-0000-4000-8000-000000000001" } },
      }),
    },
  } as never);
}

describe("/api/email/templates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authenticate();
    vi.spyOn(console, "error").mockImplementation(() => undefined);
  });

  it("uses the shared safe envelope for unauthenticated requests", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: null } }),
      },
    } as never);

    const response = await GET();

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({
      error: {
        code: "unauthorized",
        message: "É necessário entrar para acessar os templates.",
      },
    });
  });

  it("does not expose internal service errors while creating a template", async () => {
    vi.mocked(createEmailTemplate).mockRejectedValue(
      new Error(INTERNAL_MESSAGE),
    );

    const response = await POST(
      new Request("http://localhost/api/email/templates", {
        method: "POST",
        body: JSON.stringify({ name: "Duplicado", document: {} }),
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toEqual({
      error: {
        code: "internal_error",
        message: "Não foi possível criar o template.",
      },
    });
    expect(JSON.stringify(body)).not.toContain(INTERNAL_MESSAGE);
    expect(console.error).toHaveBeenCalledWith("email_template_create_failed");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      INTERNAL_MESSAGE,
    );
  });

  it("returns sanitized field errors for invalid template input", async () => {
    vi.mocked(createEmailTemplate).mockRejectedValue({
      name: "ZodError",
      issues: [
        {
          path: ["name"],
          message: "String must contain at least 1 character(s): secret-value",
        },
      ],
    });

    const response = await POST(
      new Request("http://localhost/api/email/templates", {
        method: "POST",
        body: JSON.stringify({ name: "", document: {} }),
      }),
    );
    const body = await response.json();

    expect(response.status).toBe(422);
    expect(body).toEqual({
      error: {
        code: "validation_error",
        message: "Os dados do template são inválidos.",
        fieldErrors: { name: ["Valor inválido."] },
      },
    });
    expect(JSON.stringify(body)).not.toContain("secret-value");
  });

  it("does not expose internal service errors while listing templates", async () => {
    vi.mocked(listEmailTemplates).mockRejectedValue(
      new Error(INTERNAL_MESSAGE),
    );

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body.error.code).toBe("internal_error");
    expect(JSON.stringify(body)).not.toContain(INTERNAL_MESSAGE);
    expect(console.error).toHaveBeenCalledWith("email_template_list_failed");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toContain(
      INTERNAL_MESSAGE,
    );
  });
});
