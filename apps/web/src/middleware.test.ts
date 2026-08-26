import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  getUser: vi.fn(),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: mocks.createServerClient,
}));

import { middleware } from "./middleware";

describe("auth middleware", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createServerClient.mockReturnValue({
      auth: { getUser: mocks.getUser },
    });
  });

  it("permite rota protegida somente após validar o usuário no Auth server", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "internal-user" } },
      error: null,
    });

    const response = await middleware(
      new NextRequest("https://rhub.local/painel"),
    );

    expect(mocks.getUser).toHaveBeenCalledOnce();
    expect(response.headers.get("location")).toBeNull();
  });

  it("redireciona rota protegida quando a identidade não é confirmada", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "invalid JWT" },
    });

    const response = await middleware(
      new NextRequest("https://rhub.local/painel"),
    );

    expect(response.headers.get("location")).toBe("https://rhub.local/login");
  });

  it("preserva no redirect os cookies atualizados durante a validação", async () => {
    mocks.getUser.mockImplementation(async () => {
      const options = mocks.createServerClient.mock.calls[0]?.[2] as {
        cookies: {
          setAll: (
            cookies: Array<{
              name: string;
              value: string;
              options: { path: string };
            }>,
          ) => void;
        };
      };

      options.cookies.setAll([
        {
          name: "sb-session",
          value: "refreshed-token",
          options: { path: "/" },
        },
      ]);

      return {
        data: { user: null },
        error: { message: "invalid JWT" },
      };
    });

    const response = await middleware(
      new NextRequest("https://rhub.local/painel"),
    );

    expect(response.cookies.get("sb-session")?.value).toBe("refreshed-token");
  });

  it("permite submissão anônima somente no endpoint público de formulários", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: null },
      error: { message: "Auth session missing" },
    });

    const response = await middleware(
      new NextRequest("https://rhub.local/api/public/email/forms/form-key", {
        method: "POST",
      }),
    );

    expect(response.headers.get("location")).toBeNull();
  });

  it.each(["/api/public/email/other", "/api/public/email/forms-evil/form-key"])(
    "mantém APIs vizinhas protegidas: %s",
    async (pathname) => {
      mocks.getUser.mockResolvedValue({
        data: { user: null },
        error: { message: "Auth session missing" },
      });

      const response = await middleware(
        new NextRequest(`https://rhub.local${pathname}`, { method: "POST" }),
      );

      expect(response.headers.get("location")).toBe("https://rhub.local/login");
    },
  );
});
