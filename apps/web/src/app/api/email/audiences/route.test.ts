import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/email-operational-log", () => ({
  logEmailOperationalError: vi.fn(),
}));
vi.mock("@rhub/email", () => ({
  createDynamicSegment: vi.fn(),
  createEmailList: vi.fn(),
  createEmailTag: vi.fn(),
  deleteDynamicSegment: vi.fn(),
  deleteEmailList: vi.fn(),
  deleteEmailTag: vi.fn(),
  listDynamicSegments: vi.fn(),
  listEmailLists: vi.fn(),
  listEmailTags: vi.fn(),
  updateDynamicSegment: vi.fn(),
  updateEmailList: vi.fn(),
  updateEmailTag: vi.fn(),
}));

import {
  createDynamicSegment,
  createEmailList,
  listDynamicSegments,
  listEmailLists,
  listEmailTags,
} from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { GET, POST } from "./route";

const USER_ID = "00000000-0000-4000-8000-000000000001";

describe("/api/email/audiences", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }),
      },
    } as never);
  });

  it("lists lists, tags and segments only for the authenticated owner", async () => {
    vi.mocked(listEmailLists).mockResolvedValue([] as never);
    vi.mocked(listEmailTags).mockResolvedValue([] as never);
    vi.mocked(listDynamicSegments).mockResolvedValue([] as never);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      lists: [],
      tags: [],
      segments: [],
    });
    expect(listEmailLists).toHaveBeenCalledWith(
      expect.objectContaining({ ownerId: USER_ID }),
    );
  });

  it("creates a static list through the domain service", async () => {
    const list = {
      id: "00000000-0000-4000-8000-000000000004",
      owner_id: USER_ID,
      name: "Clientes",
      created_at: "2026-08-27T00:00:00.000Z",
      updated_at: "2026-08-27T00:00:00.000Z",
    };
    vi.mocked(createEmailList).mockResolvedValue(list as never);
    const response = await POST(
      new Request("http://localhost/api/email/audiences", {
        method: "POST",
        body: JSON.stringify({ type: "list", name: "Clientes" }),
      }),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(list);
    expect(createEmailList).toHaveBeenCalledWith(
      { name: "Clientes" },
      expect.objectContaining({ ownerId: USER_ID }),
    );
  });

  it("requires a definition for dynamic segments", async () => {
    const response = await POST(
      new Request("http://localhost/api/email/audiences", {
        method: "POST",
        body: JSON.stringify({ type: "segment", name: "Ativos" }),
      }),
    );
    expect(response.status).toBe(422);
    expect(createDynamicSegment).not.toHaveBeenCalled();
  });
});
