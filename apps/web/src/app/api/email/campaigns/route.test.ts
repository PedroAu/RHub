import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/email-operational-log", () => ({ logEmailOperationalError: vi.fn() }));
vi.mock("@rhub/email", () => ({ createEmailCampaign: vi.fn(), listEmailCampaigns: vi.fn() }));

import { createEmailCampaign, listEmailCampaigns } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { GET, POST } from "./route";

const USER_ID = "00000000-0000-4000-8000-000000000001";

describe("/api/email/campaigns", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(createClient).mockResolvedValue({ auth: { getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }) } } as never);
  });

  it("rejects unauthenticated campaign access", async () => {
    vi.mocked(createClient).mockResolvedValue({ auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) } } as never);
    const response = await GET();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: "Não autenticado." });
  });

  it("creates a campaign with the authenticated owner", async () => {
    const campaign = { id: "campaign-1", owner_id: USER_ID, status: "draft" };
    vi.mocked(createEmailCampaign).mockResolvedValue(campaign as never);
    const response = await POST(new Request("http://localhost/api/email/campaigns", {
      method: "POST",
      body: JSON.stringify({ name: "Boas-vindas", subject: "Olá", template_id: "template-1", template_version_id: "version-1", content_snapshot: { blocks: [] }, audience: { status: "active" } }),
    }));
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(campaign);
    expect(createEmailCampaign).toHaveBeenCalledWith(expect.objectContaining({ name: "Boas-vindas", audience: { status: "active" } }), expect.objectContaining({ ownerId: USER_ID }));
  });

  it("sanitizes campaign service failures", async () => {
    vi.mocked(createEmailCampaign).mockRejectedValue(new Error("secret database detail"));
    const response = await POST(new Request("http://localhost/api/email/campaigns", { method: "POST", body: JSON.stringify({}) }));
    expect(response.status).toBe(400);
    expect(JSON.stringify(await response.json())).not.toContain("secret database detail");
  });

  it("lists campaigns for the authenticated owner", async () => {
    vi.mocked(listEmailCampaigns).mockResolvedValue([]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
    expect(listEmailCampaigns).toHaveBeenCalledWith(expect.objectContaining({ ownerId: USER_ID }));
  });
});
