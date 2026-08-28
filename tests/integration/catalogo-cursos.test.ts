import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  anexarMaterialCurso,
  criarCurso,
  criarModuloCurso,
  criarUrlDownloadMaterialCurso,
  listarMateriaisCurso,
  listarModulosCurso,
} from "@rhub/catalogo";

const enabled = process.env.RUN_SUPABASE_INTEGRATION === "1";
const describeIf = enabled ? describe : describe.skip;
const url = process.env.SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY;
const serviceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE;

if (enabled && (!url || !anonKey || !serviceKey)) {
  throw new Error(
    "catalogo integration requires SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY",
  );
}

describeIf("catalogo cursos e materiais integration", () => {
  let gestor: SupabaseClient;
  let anon: SupabaseClient;
  let service: SupabaseClient;
  let userId: string;
  let cursoId: string;
  const storagePaths: string[] = [];

  beforeAll(async () => {
    gestor = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    anon = createClient(url!, anonKey!);
    service = createClient(url!, serviceKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const email = `curso-${Date.now()}@example.com`;
    const { data, error } = await service.auth.admin.createUser({
      email,
      password: "TestPassword123!",
      email_confirm: true,
    });
    if (error) throw error;
    userId = data.user.id;
    const signIn = await gestor.auth.signInWithPassword({
      email,
      password: "TestPassword123!",
    });
    if (signIn.error) throw signIn.error;
  });

  afterAll(async () => {
    if (storagePaths.length)
      await service.storage.from("catalogo-materiais").remove(storagePaths);
    if (cursoId) await service.from("curso").delete().eq("id", cursoId);
    if (userId) await service.auth.admin.deleteUser(userId);
  });

  it("cria curso, módulo e material versionado com download privado", async () => {
    const curso = await criarCurso(
      { nome: "Curso de integração", objetivo: "Testar o catálogo" },
      { client: gestor },
    );
    cursoId = curso.id;
    const modulo = await criarModuloCurso(
      { curso_id: curso.id, ordem: 1, titulo: "Fundamentos" },
      { client: gestor },
    );
    expect(modulo.curso_id).toBe(curso.id);
    expect(
      (await listarModulosCurso(curso.id, { client: gestor })).map(
        (item) => item.titulo,
      ),
    ).toEqual(["Fundamentos"]);

    const material = await anexarMaterialCurso(
      {
        curso_id: curso.id,
        tipo_slug: "apostila",
        titulo: "Apostila principal",
      },
      new File(["conteúdo"], "apostila.pdf", { type: "application/pdf" }),
      { client: gestor },
    );
    storagePaths.push(material.storage_path);
    expect(material.vigente).toBe(true);
    expect(material.sha256).toMatch(/^[0-9a-f]{64}$/);
    const materials = await listarMateriaisCurso(curso.id, { client: gestor });
    expect(materials).toHaveLength(1);
    const firstVersion = materials[0];
    expect(firstVersion?.versao).toBe(1);

    const secondMaterial = await anexarMaterialCurso(
      {
        curso_id: curso.id,
        tipo_slug: "apostila",
        titulo: "Apostila principal",
      },
      new File(["conteúdo revisado"], "apostila-v2.pdf", {
        type: "application/pdf",
      }),
      { client: gestor },
    );
    storagePaths.push(secondMaterial.storage_path);
    const versionedMaterials = await listarMateriaisCurso(curso.id, {
      client: gestor,
    });
    expect(versionedMaterials).toHaveLength(2);
    expect(versionedMaterials.filter((item) => item.vigente)).toHaveLength(1);
    expect(secondMaterial.versao).toBe(2);
    expect(
      versionedMaterials.find((item) => item.id === firstVersion?.id)?.vigente,
    ).toBe(false);

    const signedUrl = await criarUrlDownloadMaterialCurso(secondMaterial.id, {
      client: gestor,
    });
    expect(signedUrl).toContain("token=");
    expect(
      (await anon.from("curso_material").select("id")).data ?? [],
    ).toHaveLength(0);
    const anonymousDownload = await anon.storage
      .from("catalogo-materiais")
      .download(secondMaterial.storage_path);
    expect(anonymousDownload.data).toBeNull();
  });
});
