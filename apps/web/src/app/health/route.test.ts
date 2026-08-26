import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@supabase/supabase-js", () => ({
  createClient: vi.fn(),
}));

import { createClient } from "@supabase/supabase-js";
import { GET } from "./route";

function mockHealthRpc(result: { data: unknown; error: unknown }) {
  const rpc = vi.fn().mockResolvedValue(result);
  vi.mocked(createClient).mockReturnValue({ rpc } as never);
  return { rpc };
}

describe("/health", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");
  });

  it("returns a no-store connected canary without querying protected tables", async () => {
    const query = mockHealthRpc({ data: true, error: null });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(body).toMatchObject({ status: "ok", db: "connected" });
    expect(body).not.toHaveProperty("error");
    expect(query.rpc).toHaveBeenCalledWith("health_check");
  });

  it("returns a sanitized disconnected canary for provider errors", async () => {
    const query = mockHealthRpc({
      data: null,
      error: new Error("permission denied: secret database detail"),
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toMatchObject({ status: "error", db: "disconnected" });
    expect(body).not.toHaveProperty("error");
    expect(query.rpc).toHaveBeenCalledWith("health_check");
  });

  it("returns a sanitized disconnected canary when the client throws", async () => {
    vi.mocked(createClient).mockImplementation(() => {
      throw new Error("supabase client secret");
    });

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(500);
    expect(body).toMatchObject({ status: "error", db: "disconnected" });
    expect(body).not.toHaveProperty("error");
    expect(JSON.stringify(body)).not.toContain("supabase client secret");
  });
});
