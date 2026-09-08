import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/email-operational-log", () => ({
  logEmailOperationalError: vi.fn(),
}));
vi.mock("@rhub/email", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@rhub/email")>()),
  createEmailCampaign: vi.fn(),
  getEmailTemplate: vi.fn(),
  listEmailCampaigns: vi.fn(),
}));

import {
  createEmailCampaign,
  getEmailTemplate,
  listEmailCampaigns,
} from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { GET, POST } from "./route";

const USER_ID = "00000000-0000-4000-8000-000000000001";

describe("/api/email/campaigns", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getEmailTemplate).mockResolvedValue({
      template: {
        id: "template-1",
        owner_id: USER_ID,
        status: "published",
        current_version_id: "version-1",
      },
      version: {
        id: "version-1",
        template_id: "template-1",
        owner_id: USER_ID,
        status: "published",
        document: {
          blocks: [{ type: "text", text: "Olá {{contact.full_name}}" }],
          variables: ["{{contact.full_name}}"],
        },
      },
    } as never);
    vi.mocked(createClient).mockResolvedValue({
      auth: {
        getUser: vi.fn().mockResolvedValue({ data: { user: { id: USER_ID } } }),
      },
    } as never);
  });

  it("rejects unauthenticated campaign access", async () => {
    vi.mocked(createClient).mockResolvedValue({
      auth: { getUser: vi.fn().mockResolvedValue({ data: { user: null } }) },
    } as never);
    const response = await GET();
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ message: "Não autenticado." });
  });

  it("creates a campaign with the authenticated owner", async () => {
    const campaign = { id: "campaign-1", owner_id: USER_ID, status: "draft" };
    vi.mocked(createEmailCampaign).mockResolvedValue(campaign as never);
    const response = await POST(
      new Request("http://localhost/api/email/campaigns", {
        method: "POST",
        body: JSON.stringify({
          name: "Boas-vindas",
          subject: "Olá",
          template_id: "template-1",
          template_version_id: "version-1",
          content_snapshot: { blocks: [] },
          audience: { status: "active" },
        }),
      }),
    );
    expect(response.status).toBe(201);
    expect(await response.json()).toEqual(campaign);
    expect(createEmailCampaign).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Boas-vindas",
        audience: { status: "active" },
      }),
      expect.objectContaining({ ownerId: USER_ID }),
    );
  });

  it("renders authoritative content while preserving contact variables and ignoring client HTML", async () => {
    const response = await POST(
      new Request("http://localhost/api/email/campaigns", {
        method: "POST",
        body: JSON.stringify({
          name: "Campanha",
          subject: "Olá",
          template_id: "template-1",
          template_version_id: "version-1",
          content_snapshot: { html: "<script>untrusted</script>", blocks: [] },
        }),
      }),
    );
    expect(response.status).toBe(201);
    expect(getEmailTemplate).toHaveBeenCalledWith(
      "template-1",
      expect.objectContaining({ ownerId: USER_ID }),
    );
    expect(createEmailCampaign).toHaveBeenCalledWith(
      expect.objectContaining({
        content_snapshot: {
          blocks: [{ type: "text", text: "Olá {{contact.full_name}}" }],
          variables: ["{{contact.full_name}}"],
          html: "<!doctype html><html><body><p>Olá {{contact.full_name}}</p></body></html>",
        },
      }),
      expect.anything(),
    );
  });

  it.each([
    ["template", "status", "draft"],
    ["template", "status", "archived"],
    ["version", "status", "draft"],
    ["template", "owner_id", "other-owner"],
    ["version", "owner_id", "other-owner"],
    ["version", "template_id", "other-template"],
    ["version", "id", "other-version"],
    ["template", "current_version_id", "other-version"],
  ])(
    "rejects incompatible %s %s=%s before creating a campaign",
    async (entity, field, value) => {
      const loaded = await vi.mocked(getEmailTemplate)(
        "template-1",
        {} as never,
      );
      vi.mocked(getEmailTemplate).mockResolvedValue({
        ...loaded,
        [entity]: { ...loaded[entity as keyof typeof loaded], [field]: value },
      } as never);
      const response = await POST(
        new Request("http://localhost/api/email/campaigns", {
          method: "POST",
          body: JSON.stringify({
            template_id: "template-1",
            template_version_id: "version-1",
          }),
        }),
      );
      expect(response.status).toBe(400);
      expect(createEmailCampaign).not.toHaveBeenCalled();
    },
  );

  it("sanitizes campaign service failures", async () => {
    vi.mocked(createEmailCampaign).mockRejectedValue(
      new Error("secret database detail"),
    );
    const response = await POST(
      new Request("http://localhost/api/email/campaigns", {
        method: "POST",
        body: JSON.stringify({}),
      }),
    );
    expect(response.status).toBe(400);
    expect(JSON.stringify(await response.json())).not.toContain(
      "secret database detail",
    );
  });

  it("lists campaigns for the authenticated owner", async () => {
    vi.mocked(listEmailCampaigns).mockResolvedValue([]);
    const response = await GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([]);
    expect(listEmailCampaigns).toHaveBeenCalledWith(
      expect.objectContaining({ ownerId: USER_ID }),
    );
  });
});
