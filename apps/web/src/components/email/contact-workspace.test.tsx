import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CampaignComposer, resolveCampaignAudience } from "./campaign-composer";
import { ContactWorkspace } from "./contact-workspace";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));

describe("contact workspace", () => {
  it("renders the operational areas for contacts and audiences", () => {
    const html = renderToStaticMarkup(<ContactWorkspace />);
    expect(html).toContain("Contatos");
    expect(html).toContain("Listas");
    expect(html).toContain("Segmentos");
    expect(html).toContain("Importações");
  });

  it("offers saved audiences while preparing a campaign", () => {
    const html = renderToStaticMarkup(
      <CampaignComposer
        templates={[]}
        audiences={{
          lists: [{ id: "list-1", name: "Clientes" }],
          tags: [],
          segments: [],
        }}
      />,
    );
    expect(html).toContain("Tipo de audiência");
    expect(html).toContain("Todos os contatos ativos");
  });

  it("maps each saved audience type to the existing campaign filter contract", () => {
    expect(resolveCampaignAudience("list", "Clientes")).toEqual({
      list: "Clientes",
    });
    expect(resolveCampaignAudience("tag", "vip")).toEqual({ tags: ["vip"] });
    expect(
      resolveCampaignAudience(
        "segment",
        "00000000-0000-4000-8000-000000000001",
      ),
    ).toEqual({ dynamic_segment_id: "00000000-0000-4000-8000-000000000001" });
  });
});
