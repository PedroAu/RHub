import { describe, expect, it } from "vitest";
import { ROADMAP_FASE_2 } from "./roadmap-fase-2";

describe("roadmap do Epic 5", () => {
  it("reflete os incrementos e decisoes atuais sem reabrir findings encerrados", () => {
    const byId = Object.fromEntries(
      ROADMAP_FASE_2.map((item) => [item.id, item]),
    );

    expect(byId["5.2"]).toMatchObject({ status: "concluido" });
    expect(byId["5.1"]?.riscos.join(" ")).not.toContain(
      "Formula de ROI ainda nao",
    );
    expect(byId["5.3"]?.descricao).toContain("Story 5.3.1");
    expect(byId["5.5"]?.descricao).toContain("NO-GO");
  });
});
