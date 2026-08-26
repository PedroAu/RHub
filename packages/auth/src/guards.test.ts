import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  cookies: vi.fn(async () => ({
    getAll: () => [],
    set: vi.fn(),
  })),
  redirect: vi.fn((path: string): never => {
    throw new Error(`redirect:${path}`);
  }),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: mocks.createServerClient,
}));

vi.mock("next/headers", () => ({
  cookies: mocks.cookies,
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

import { getCurrentUser, requireAuth } from "./guards";

const user = {
  id: "7e5f3506-43f1-4ea7-9c62-4c4b15c43725",
  email: "gestor@rhub.local",
};

function createSupabaseMock({
  authenticatedUser = user,
  authError = null,
  profile = { papel: "gestor_interno" },
  profileError = null,
}: {
  authenticatedUser?: typeof user | null;
  authError?: { message: string } | null;
  profile?: { papel: string } | null;
  profileError?: { message: string } | null;
} = {}) {
  const single = vi.fn(async () => ({ data: profile, error: profileError }));
  const eq = vi.fn(() => ({ single }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const getUser = vi.fn(async () => ({
    data: { user: authenticatedUser },
    error: authError,
  }));

  return {
    client: { auth: { getUser }, from },
    getUser,
    from,
    eq,
  };
}

describe("auth guards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("valida o usuário no Auth server antes de carregar o profile", async () => {
    const { client, getUser, eq } = createSupabaseMock();
    mocks.createServerClient.mockReturnValue(client);

    await expect(requireAuth()).resolves.toEqual({
      ...user,
      papel: "gestor_interno",
    });
    expect(getUser).toHaveBeenCalledOnce();
    expect(eq).toHaveBeenCalledWith("id", user.id);
  });

  it("redireciona quando o Auth server não confirma a identidade", async () => {
    const { client, from } = createSupabaseMock({
      authenticatedUser: null,
      authError: { message: "invalid JWT" },
    });
    mocks.createServerClient.mockReturnValue(client);

    await expect(requireAuth()).rejects.toThrow("redirect:/login");
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
    expect(from).not.toHaveBeenCalled();
  });

  it("retorna null quando não há usuário autenticado", async () => {
    const { client, from } = createSupabaseMock({ authenticatedUser: null });
    mocks.createServerClient.mockReturnValue(client);

    await expect(getCurrentUser()).resolves.toBeNull();
    expect(from).not.toHaveBeenCalled();
  });
});
