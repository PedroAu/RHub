import { describe, expect, it, vi } from "vitest";
import { parseCatalogoCliArgs, runCatalogoCli } from "./cli";

describe("catalogo CLI", () => {
  it("parses command flags and supports equals syntax", () => {
    expect(
      parseCatalogoCliArgs([
        "curso-criar",
        "--nome=Auditoria",
        "--carga-horaria",
        "8",
      ]),
    ).toEqual({
      command: "curso-criar",
      flags: { nome: "Auditoria", "carga-horaria": "8" },
    });
  });

  it("rejects unknown options before calling the service", async () => {
    await expect(
      runCatalogoCli(["cursos-listar", "--unexpected", "x"], {
        client: {} as never,
        readFile: vi.fn(),
      }),
    ).rejects.toThrow("opcao_desconhecida:unexpected");
  });

  it("emits JSON for a course listing", async () => {
    const write = vi.fn();
    await runCatalogoCli(["cursos-listar"], {
      client: {} as never,
      readFile: vi.fn(),
      write,
      operations: {
        criarCurso: vi.fn(),
        listarCursos: vi.fn(async () => [{ id: "1", nome: "Curso" }]),
        buscarCurso: vi.fn(),
        criarModulo: vi.fn(),
        listarModulos: vi.fn(),
        anexarMaterial: vi.fn(),
        listarMateriais: vi.fn(),
        criarUrl: vi.fn(),
        arquivarMaterial: vi.fn(),
      } as never,
    });
    expect(write).toHaveBeenCalledWith(expect.stringContaining("Curso"));
  });
});
