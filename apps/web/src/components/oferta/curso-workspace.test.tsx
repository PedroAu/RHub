import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/catalogo/actions", () => ({
  criarCursoAction: vi.fn(),
  editarCursoAction: vi.fn(),
  criarModuloCursoAction: vi.fn(),
  editarModuloCursoAction: vi.fn(),
  removerModuloCursoAction: vi.fn(),
  anexarMaterialCursoAction: vi.fn(),
  criarUrlMaterialCursoAction: vi.fn(),
  arquivarMaterialCursoAction: vi.fn(),
  vincularOfertaCursoAction: vi.fn(),
}));

import { FormularioCurso } from "./curso-workspace";

describe("FormularioCurso", () => {
  it("renderiza os campos estruturados do curso", () => {
    const html = renderToStaticMarkup(<FormularioCurso ofertaId="oferta-1" />);
    expect(html).toContain("Nome do curso");
    expect(html).toContain("Público-alvo");
    expect(html).toContain("Resultados esperados");
    expect(html).toContain("Ementa");
  });
});
