import { createHash, randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

const uuid = z.string().uuid();

export const CursoSchema = z.object({
  codigo: z.string().trim().max(80).optional().nullable(),
  nome: z.string().trim().min(1, "Nome do curso é obrigatório").max(255),
  objetivo: z.string().trim().max(8000).optional().nullable(),
  publico_alvo: z.string().trim().max(8000).optional().nullable(),
  pre_requisitos: z.string().trim().max(8000).optional().nullable(),
  carga_horaria: z.number().positive().max(10000).optional().nullable(),
  ementa: z.string().trim().max(30000).optional().nullable(),
  resultados_esperados: z.string().trim().max(30000).optional().nullable(),
  observacoes: z.string().trim().max(30000).optional().nullable(),
  ativo: z.boolean().default(true),
});

export const EditarCursoSchema = CursoSchema.partial();

export const CursoModuloSchema = z.object({
  curso_id: uuid,
  ordem: z.number().int().min(1),
  titulo: z.string().trim().min(1).max(255),
  descricao: z.string().trim().max(8000).optional().nullable(),
  carga_horaria: z.number().positive().max(10000).optional().nullable(),
});

export const EditarCursoModuloSchema = CursoModuloSchema.omit({
  curso_id: true,
}).partial();

export const CursoMaterialTypeSchema = z.enum([
  "apostila",
  "slides",
  "exercicios",
  "gabarito",
  "plano_de_aula",
  "material_de_apoio",
  "outro",
]);

export const AnexarCursoMaterialSchema = z.object({
  curso_id: uuid,
  tipo_slug: CursoMaterialTypeSchema,
  titulo: z.string().trim().min(1).max(255),
  logical_key: z.string().trim().max(255).optional(),
  origem: z.enum(["upload", "gerado"]).default("upload"),
});

export type Curso = z.infer<typeof CursoSchema> & {
  id: string;
  created_at: string;
  updated_at: string;
};
export type CriarCursoInput = z.input<typeof CursoSchema>;
export type EditarCursoInput = z.input<typeof EditarCursoSchema>;
export type CursoModulo = z.infer<typeof CursoModuloSchema> & {
  id: string;
  created_at: string;
  updated_at: string;
};
export type CriarCursoModuloInput = z.input<typeof CursoModuloSchema>;
export type EditarCursoModuloInput = z.input<typeof EditarCursoModuloSchema>;
export type CursoMaterialType = z.infer<typeof CursoMaterialTypeSchema>;
export type CursoMaterial = {
  id: string;
  curso_id: string;
  logical_key: string;
  tipo_slug: CursoMaterialType;
  titulo: string;
  nome_original: string;
  storage_path: string;
  mime_type: string;
  tamanho_bytes: number;
  sha256: string;
  origem: "upload" | "gerado";
  versao: number;
  vigente: boolean;
  created_by: string | null;
  created_at: string;
  archived_at: string | null;
};
export type AnexarCursoMaterialInput = z.input<
  typeof AnexarCursoMaterialSchema
>;

type ServiceOptions = { client?: SupabaseClient };

export class CursoMaterialDomainError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(code);
    this.code = code;
    this.name = "CursoMaterialDomainError";
  }
}

export class CursoMaterialCompensationError extends CursoMaterialDomainError {
  readonly failures: readonly unknown[];

  constructor(failures: readonly unknown[]) {
    super("curso_material_compensation_failed");
    this.failures = failures;
    this.name = "CursoMaterialCompensationError";
  }
}

async function getClient(client?: SupabaseClient) {
  if (client) return client;
  const { cookies } = await import("next/headers");
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll: () => cookieStore.getAll(),
        setAll: (items) =>
          items.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          ),
      },
    },
  );
}

function nullableText(value: string | null | undefined) {
  return value?.trim() || null;
}

function slugify(value: string) {
  return value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
}

function cleanCursoInput(input: CriarCursoInput) {
  const parsed = CursoSchema.parse(input);
  return {
    ...parsed,
    codigo: nullableText(parsed.codigo),
    objetivo: nullableText(parsed.objetivo),
    publico_alvo: nullableText(parsed.publico_alvo),
    pre_requisitos: nullableText(parsed.pre_requisitos),
    ementa: nullableText(parsed.ementa),
    resultados_esperados: nullableText(parsed.resultados_esperados),
    observacoes: nullableText(parsed.observacoes),
  };
}

export async function listarCursos(
  options: ServiceOptions = {},
): Promise<Curso[]> {
  const client = await getClient(options.client);
  const { data, error } = await client.from("curso").select("*").order("nome");
  if (error) throw error;
  return (data ?? []) as Curso[];
}

export async function buscarCurso(
  id: string,
  options: ServiceOptions = {},
): Promise<Curso | null> {
  const client = await getClient(options.client);
  const { data, error } = await client
    .from("curso")
    .select("*")
    .eq("id", uuid.parse(id))
    .maybeSingle();
  if (error) throw error;
  return (data as Curso | null) ?? null;
}

export async function listarOfertasCurso(
  cursoId: string,
  options: ServiceOptions = {},
) {
  const client = await getClient(options.client);
  const { data, error } = await client
    .from("oferta")
    .select("*")
    .eq("curso_id", uuid.parse(cursoId))
    .order("nome");
  if (error) throw error;
  return data ?? [];
}

export async function vincularOfertaCurso(
  ofertaId: string,
  cursoId: string,
  options: ServiceOptions = {},
) {
  const client = await getClient(options.client);
  const { data, error } = await client
    .from("oferta")
    .update({ curso_id: uuid.parse(cursoId) })
    .eq("id", uuid.parse(ofertaId))
    .select()
    .single();
  if (error) throw error;
  return data;
}

export async function desvincularOfertaCurso(
  ofertaId: string,
  options: ServiceOptions = {},
) {
  const client = await getClient(options.client);
  const { error } = await client
    .from("oferta")
    .update({ curso_id: null })
    .eq("id", uuid.parse(ofertaId));
  if (error) throw error;
}

export async function criarCurso(
  input: CriarCursoInput,
  options: ServiceOptions = {},
): Promise<Curso> {
  const client = await getClient(options.client);
  const { data, error } = await client
    .from("curso")
    .insert(cleanCursoInput(input))
    .select()
    .single();
  if (error) throw error;
  return data as Curso;
}

export async function editarCurso(
  id: string,
  input: EditarCursoInput,
  options: ServiceOptions = {},
): Promise<Curso> {
  const client = await getClient(options.client);
  const parsed = EditarCursoSchema.parse(input);
  const payload = Object.fromEntries(
    Object.entries(parsed).map(([key, value]) => [
      key,
      typeof value === "string" ? nullableText(value) : value,
    ]),
  );
  const { data, error } = await client
    .from("curso")
    .update(payload)
    .eq("id", uuid.parse(id))
    .select()
    .single();
  if (error) throw error;
  return data as Curso;
}

export async function removerCurso(
  id: string,
  options: ServiceOptions = {},
): Promise<void> {
  const client = await getClient(options.client);
  const { error } = await client
    .from("curso")
    .delete()
    .eq("id", uuid.parse(id));
  if (error) throw error;
}

export async function listarModulosCurso(
  cursoId: string,
  options: ServiceOptions = {},
): Promise<CursoModulo[]> {
  const client = await getClient(options.client);
  const { data, error } = await client
    .from("curso_modulo")
    .select("*")
    .eq("curso_id", uuid.parse(cursoId))
    .order("ordem");
  if (error) throw error;
  return (data ?? []) as CursoModulo[];
}

export async function criarModuloCurso(
  input: CriarCursoModuloInput,
  options: ServiceOptions = {},
): Promise<CursoModulo> {
  const client = await getClient(options.client);
  const parsed = CursoModuloSchema.parse(input);
  const payload = { ...parsed, descricao: nullableText(parsed.descricao) };
  const { data, error } = await client
    .from("curso_modulo")
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data as CursoModulo;
}

export async function editarModuloCurso(
  id: string,
  input: EditarCursoModuloInput,
  options: ServiceOptions = {},
): Promise<CursoModulo> {
  const client = await getClient(options.client);
  const parsed = EditarCursoModuloSchema.parse(input);
  const payload = Object.fromEntries(
    Object.entries(parsed).map(([key, value]) => [
      key,
      typeof value === "string" ? nullableText(value) : value,
    ]),
  );
  const { data, error } = await client
    .from("curso_modulo")
    .update(payload)
    .eq("id", uuid.parse(id))
    .select()
    .single();
  if (error) throw error;
  return data as CursoModulo;
}

export async function removerModuloCurso(
  id: string,
  options: ServiceOptions = {},
): Promise<void> {
  const client = await getClient(options.client);
  const { error } = await client
    .from("curso_modulo")
    .delete()
    .eq("id", uuid.parse(id));
  if (error) throw error;
}

export async function reordenarModulosCurso(
  cursoId: string,
  moduloIds: string[],
  options: ServiceOptions = {},
) {
  const client = await getClient(options.client);
  const parsedCursoId = uuid.parse(cursoId);
  const ids = z.array(uuid).min(1).parse(moduloIds);
  const { data: modules, error: loadError } = await client
    .from("curso_modulo")
    .select("id")
    .eq("curso_id", parsedCursoId);
  if (loadError) throw loadError;
  const existing = new Set((modules ?? []).map((item) => item.id));
  if (ids.length !== existing.size || ids.some((id) => !existing.has(id))) {
    throw new CursoMaterialDomainError("curso_modulos_invalidos");
  }

  for (const [index, id] of ids.entries()) {
    const { error } = await client
      .from("curso_modulo")
      .update({ ordem: 100000 + index + 1 })
      .eq("id", id);
    if (error) throw error;
  }
  for (const [index, id] of ids.entries()) {
    const { error } = await client
      .from("curso_modulo")
      .update({ ordem: index + 1 })
      .eq("id", id);
    if (error) throw error;
  }
  return listarModulosCurso(parsedCursoId, { client });
}

export async function listarTiposMaterial(options: ServiceOptions = {}) {
  const client = await getClient(options.client);
  const { data, error } = await client
    .from("curso_material_tipo")
    .select("*")
    .eq("ativo", true)
    .order("nome");
  if (error) throw error;
  return data ?? [];
}

export async function listarMateriaisCurso(
  cursoId: string,
  options: ServiceOptions = {},
): Promise<CursoMaterial[]> {
  const client = await getClient(options.client);
  const { data, error } = await client
    .from("curso_material")
    .select("*")
    .eq("curso_id", uuid.parse(cursoId))
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data ?? []) as CursoMaterial[];
}

export async function anexarMaterialCurso(
  input: AnexarCursoMaterialInput,
  file: File,
  options: ServiceOptions = {},
): Promise<CursoMaterial> {
  const parsed = AnexarCursoMaterialSchema.parse(input);
  if (!(file instanceof File) || file.size < 0 || !file.name.trim()) {
    throw new CursoMaterialDomainError("curso_material_file_invalid");
  }
  const client = await getClient(options.client);
  const bucket = "catalogo-materiais";
  const logicalKey =
    parsed.logical_key?.trim() ||
    `${parsed.tipo_slug}:${slugify(parsed.titulo)}`;
  const storagePath = `cursos/${parsed.curso_id}/${randomUUID()}-${slugify(file.name) || "arquivo"}`;
  const bytes = Buffer.from(await file.arrayBuffer());
  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const mimeType = file.type || "application/octet-stream";

  const upload = await client.storage.from(bucket).upload(storagePath, bytes, {
    contentType: mimeType,
    upsert: false,
  });
  if (upload.error)
    throw new CursoMaterialDomainError("curso_material_upload_failed");

  const result = await client.rpc("registrar_versao_curso_material", {
    p_curso_id: parsed.curso_id,
    p_logical_key: logicalKey,
    p_tipo_slug: parsed.tipo_slug,
    p_titulo: parsed.titulo.trim(),
    p_nome_original: file.name,
    p_storage_path: storagePath,
    p_mime_type: mimeType,
    p_tamanho_bytes: file.size,
    p_sha256: sha256,
    p_origem: parsed.origem,
  });

  if (result.error || !result.data) {
    const compensation = await client.storage
      .from(bucket)
      .remove([storagePath]);
    if (compensation.error)
      throw new CursoMaterialCompensationError([
        result.error,
        compensation.error,
      ]);
    throw new CursoMaterialDomainError("curso_material_metadata_failed");
  }
  return result.data as CursoMaterial;
}

export async function criarUrlDownloadMaterialCurso(
  materialId: string,
  options: ServiceOptions = {},
) {
  const client = await getClient(options.client);
  const { data, error } = await client
    .from("curso_material")
    .select("storage_path")
    .eq("id", uuid.parse(materialId))
    .single();
  if (error || !data)
    throw new CursoMaterialDomainError("curso_material_not_found");
  const signed = await client.storage
    .from("catalogo-materiais")
    .createSignedUrl(data.storage_path, 600);
  if (signed.error || !signed.data?.signedUrl)
    throw new CursoMaterialDomainError("curso_material_download_failed");
  return signed.data.signedUrl;
}

export async function arquivarMaterialCurso(
  materialId: string,
  options: ServiceOptions = {},
): Promise<void> {
  const client = await getClient(options.client);
  const { error } = await client
    .from("curso_material")
    .update({ vigente: false, archived_at: new Date().toISOString() })
    .eq("id", uuid.parse(materialId));
  if (error) throw error;
}
