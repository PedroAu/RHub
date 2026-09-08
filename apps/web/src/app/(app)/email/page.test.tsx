import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  quota: vi.fn(),
  metrics: vi.fn(),
  campaigns: vi.fn(),
  templates: vi.fn(),
  ses: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
  eq: vi.fn(),
  is: vi.fn(),
}));
vi.mock("@rhub/auth", () => ({ requireAuth: mocks.auth }));
vi.mock("@rhub/email", () => ({
  getEmailMonthlyQuota: mocks.quota,
  getEmailDeliveryMetrics: mocks.metrics,
  listEmailCampaigns: mocks.campaigns,
  listEmailTemplates: mocks.templates,
  readSesConfiguration: mocks.ses,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ from: mocks.from }),
}));
import EmailOverviewPage from "./page";

describe("Email overview readiness", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.auth.mockResolvedValue({ id: "owner-1" });
    const query = { select: mocks.select, eq: mocks.eq, is: mocks.is };
    mocks.from.mockReturnValue(query);
    mocks.select.mockReturnValue(query);
    mocks.eq.mockReturnValue(query);
    mocks.is.mockResolvedValue({ count: 5, error: null });
    mocks.quota.mockResolvedValue({ used: 0, monthly_limit: 15000 });
    mocks.metrics.mockResolvedValue({
      delivery_rate: null,
      failure_rate: null,
      delivered: 0,
      failed: 0,
    });
    mocks.campaigns.mockResolvedValue([]);
    mocks.templates.mockResolvedValue([{ status: "published" }]);
    mocks.ses.mockReturnValue({
      identity_verified: true,
      environment: "production",
      production_approved: true,
    });
  });

  it("counts only active, non-deleted contacts belonging to the operator", async () => {
    const html = renderToStaticMarkup(await EmailOverviewPage());
    expect(mocks.eq).toHaveBeenCalledWith("owner_id", "owner-1");
    expect(mocks.eq).toHaveBeenCalledWith("status", "active");
    expect(mocks.is).toHaveBeenCalledWith("deleted_at", null);
    expect(html).toContain("5 de 5 etapas concluídas");
    expect(html).toContain("Configuração básica concluída");
  });

  it.each([
    [
      "draft template",
      () => mocks.templates.mockResolvedValue([{ status: "draft" }]),
    ],
    [
      "archived template",
      () => mocks.templates.mockResolvedValue([{ status: "archived" }]),
    ],
    [
      "empty audience",
      () => mocks.is.mockResolvedValue({ count: 0, error: null }),
    ],
    [
      "exhausted quota",
      () =>
        mocks.quota.mockResolvedValue({ used: 15000, monthly_limit: 15000 }),
    ],
    [
      "sandbox",
      () =>
        mocks.ses.mockReturnValue({
          identity_verified: true,
          environment: "sandbox",
          production_approved: true,
        }),
    ],
  ])("keeps preparation pending with %s", async (_, setup) => {
    setup();
    const html = renderToStaticMarkup(await EmailOverviewPage());
    expect(html).toContain("4 de 5 etapas concluídas");
    expect(html).not.toContain("Configuração básica concluída");
  });

  it("does not disguise a failed audience query as an empty audience or leak database details", async () => {
    mocks.is.mockResolvedValue({
      count: null,
      error: { message: "private database details" },
    });
    await expect(EmailOverviewPage()).rejects.toThrow(
      "Não foi possível carregar o resumo da audiência.",
    );
  });
});
