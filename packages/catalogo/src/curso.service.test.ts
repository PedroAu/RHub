import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  cookies: vi.fn(async () => ({ getAll: () => [], set: vi.fn() })),
}));

vi.mock("@supabase/ssr", () => ({
  createServerClient: mocks.createServerClient,
}));
vi.mock("next/headers", () => ({ cookies: mocks.cookies }));

import {
  AnexarCursoMaterialSchema,
  CursoSchema,
  CursoMaterialCompensationError,
  anexarMaterialCurso,
} from "./curso.service";

const COURSE_ID = "550e8400-e29b-41d4-a716-446655440000";
const MATERIAL_ID = "550e8400-e29b-41d4-a716-446655440001";

function materialClient({
  metadataError = null,
  compensationError = null,
} = {}) {
  const upload = vi.fn(async () => ({ data: { path: "x" }, error: null }));
  const remove = vi.fn(async () => ({ data: [], error: compensationError }));
  const rpc = vi.fn(async () => ({
    data: metadataError
      ? null
      : {
          id: MATERIAL_ID,
          curso_id: COURSE_ID,
          logical_key: "apostila:introducao",
          tipo_slug: "apostila",
          titulo: "Introdução",
          nome_original: "apostila.pdf",
          storage_path: "cursos/file.pdf",
          mime_type: "application/pdf",
          tamanho_bytes: 3,
          sha256: "a".repeat(64),
          origem: "upload",
          versao: 1,
          vigente: true,
          created_by: null,
          created_at: "2026-08-27T00:00:00.000Z",
          archived_at: null,
        },
    error: metadataError,
  }));
  return {
    client: {
      storage: { from: vi.fn(() => ({ upload, remove })) },
      rpc,
    },
    upload,
    remove,
    rpc,
  };
}

describe("curso service contracts", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires a course name and accepts structured fields", () => {
    expect(CursoSchema.safeParse({ nome: "" }).success).toBe(false);
    expect(
      CursoSchema.parse({ nome: "Gestão de projetos", carga_horaria: 8 }).nome,
    ).toBe("Gestão de projetos");
  });

  it("validates only supported material types", () => {
    expect(
      AnexarCursoMaterialSchema.safeParse({
        curso_id: COURSE_ID,
        tipo_slug: "apostila",
        titulo: "A",
      }).success,
    ).toBe(true);
    expect(
      AnexarCursoMaterialSchema.safeParse({
        curso_id: COURSE_ID,
        tipo_slug: "video",
        titulo: "A",
      }).success,
    ).toBe(false);
  });

  it("uploads and registers a new version with checksum metadata", async () => {
    const setup = materialClient();
    const file = new File([new Uint8Array([1, 2, 3])], "apostila.pdf", {
      type: "application/pdf",
    });
    const result = await anexarMaterialCurso(
      { curso_id: COURSE_ID, tipo_slug: "apostila", titulo: "Introdução" },
      file,
      { client: setup.client as never },
    );

    expect(result.id).toBe(MATERIAL_ID);
    expect(setup.upload).toHaveBeenCalledOnce();
    expect(setup.rpc).toHaveBeenCalledWith(
      "registrar_versao_curso_material",
      expect.objectContaining({
        p_curso_id: COURSE_ID,
        p_tipo_slug: "apostila",
        p_tamanho_bytes: 3,
        p_sha256: expect.stringMatching(/^[0-9a-f]{64}$/),
      }),
    );
  });

  it("removes the uploaded object when metadata registration fails", async () => {
    const setup = materialClient({ metadataError: { message: "constraint" } });
    const file = new File(["content"], "slides.pptx", {
      type: "application/vnd.ms-powerpoint",
    });

    await expect(
      anexarMaterialCurso(
        { curso_id: COURSE_ID, tipo_slug: "slides", titulo: "Slides" },
        file,
        { client: setup.client as never },
      ),
    ).rejects.toThrow("curso_material_metadata_failed");
    expect(setup.remove).toHaveBeenCalledOnce();
  });

  it("surfaces a distinct error when compensation also fails", async () => {
    const setup = materialClient({
      metadataError: { message: "constraint" },
      compensationError: { message: "storage unavailable" },
    });
    const file = new File(["content"], "exercicios.pdf", {
      type: "application/pdf",
    });

    await expect(
      anexarMaterialCurso(
        { curso_id: COURSE_ID, tipo_slug: "exercicios", titulo: "Exercícios" },
        file,
        { client: setup.client as never },
      ),
    ).rejects.toBeInstanceOf(CursoMaterialCompensationError);
  });
});
