import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useEffect: (effect: () => void) => effect(),
  };
});

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

vi.mock("@/lib/supabase/browser", () => ({
  createClient: () => ({ auth: { getUser: mocks.getUser } }),
}));

import RootPage from "./page";

describe("RootPage auth redirect", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates the user with Supabase Auth before redirecting to the panel", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "00000000-0000-4000-8000-000000000001" } },
    });

    RootPage();

    await vi.waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/painel"),
    );
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });

  it("redirects an unauthenticated visitor to login", async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });

    RootPage();

    await vi.waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/login"),
    );
    expect(mocks.getUser).toHaveBeenCalledOnce();
  });
});
