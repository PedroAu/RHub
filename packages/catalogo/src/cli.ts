import type { SupabaseClient } from "@supabase/supabase-js";
import {
  anexarMaterialCurso,
  arquivarMaterialCurso,
  buscarCurso,
  criarCurso,
  criarModuloCurso,
  listarCursos,
  listarMateriaisCurso,
  listarModulosCurso,
  criarUrlDownloadMaterialCurso,
  vincularOfertaCurso,
} from "./curso.service.ts";

const USAGE = `Uso: npm run catalogo:cli -- <comando> [opções]

Comandos:
  curso-criar --nome <nome> [--codigo <codigo>] [--objetivo <texto>] [--carga-horaria <n>]
  cursos-listar
  curso-buscar --id <uuid>
  oferta-vincular-curso --oferta-id <uuid> --curso-id <uuid>
  modulo-criar --curso-id <uuid> --ordem <n> --titulo <texto> [--descricao <texto>] [--carga-horaria <n>]
  modulos-listar --curso-id <uuid>
  material-anexar --curso-id <uuid> --tipo <tipo> --titulo <texto> --arquivo <path> [--origem <upload|gerado>] [--logical-key <chave>]
  materiais-listar --curso-id <uuid>
  material-url --id <uuid>
  material-arquivar --id <uuid>`;

type Flags = Record<string, string>;

const COMMAND_OPTIONS: Record<string, ReadonlySet<string>> = {
  "curso-criar": new Set(["nome", "codigo", "objetivo", "carga-horaria"]),
  "cursos-listar": new Set(),
  "curso-buscar": new Set(["id"]),
  "oferta-vincular-curso": new Set(["oferta-id", "curso-id"]),
  "modulo-criar": new Set([
    "curso-id",
    "ordem",
    "titulo",
    "descricao",
    "carga-horaria",
  ]),
  "modulos-listar": new Set(["curso-id"]),
  "material-anexar": new Set([
    "curso-id",
    "tipo",
    "titulo",
    "arquivo",
    "origem",
    "logical-key",
  ]),
  "materiais-listar": new Set(["curso-id"]),
  "material-url": new Set(["id"]),
  "material-arquivar": new Set(["id"]),
};

export type CatalogoCliOperations = {
  criarCurso: typeof criarCurso;
  listarCursos: typeof listarCursos;
  buscarCurso: typeof buscarCurso;
  vincularOferta: typeof vincularOfertaCurso;
  criarModulo: typeof criarModuloCurso;
  listarModulos: typeof listarModulosCurso;
  anexarMaterial: typeof anexarMaterialCurso;
  listarMateriais: typeof listarMateriaisCurso;
  criarUrl: typeof criarUrlDownloadMaterialCurso;
  arquivarMaterial: typeof arquivarMaterialCurso;
};

const defaultOperations: CatalogoCliOperations = {
  criarCurso,
  listarCursos,
  buscarCurso,
  vincularOferta: vincularOfertaCurso,
  criarModulo: criarModuloCurso,
  listarModulos: listarModulosCurso,
  anexarMaterial: anexarMaterialCurso,
  listarMateriais: listarMateriaisCurso,
  criarUrl: criarUrlDownloadMaterialCurso,
  arquivarMaterial: arquivarMaterialCurso,
};

export function parseCatalogoCliArgs(argv: string[]) {
  const [command, ...tokens] = argv;
  const flags: Flags = {};
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!token?.startsWith("--"))
      throw new Error(`argumento_invalido:${token ?? ""}`);
    const separator = token.indexOf("=");
    if (separator > 2) {
      flags[token.slice(2, separator)] = token.slice(separator + 1);
      continue;
    }
    const value = tokens[index + 1];
    if (!value || value.startsWith("--"))
      throw new Error(`valor_ausente:${token.slice(2)}`);
    flags[token.slice(2)] = value;
    index += 1;
  }
  return { command, flags };
}

function required(flags: Flags, name: string) {
  const value = flags[name]?.trim();
  if (!value) throw new Error(`opcao_obrigatoria:${name}`);
  return value;
}

function optionalNumber(flags: Flags, name: string) {
  if (flags[name] === undefined) return undefined;
  const value = Number(flags[name]);
  if (!Number.isFinite(value)) throw new Error(`numero_invalido:${name}`);
  return value;
}

export async function runCatalogoCli(
  argv: string[],
  options: {
    client: SupabaseClient;
    readFile: (path: string) => Promise<Uint8Array>;
    write?: (value: string) => void;
    operations?: CatalogoCliOperations;
  },
) {
  const { command, flags } = parseCatalogoCliArgs(argv);
  const allowed = command ? COMMAND_OPTIONS[command] : undefined;
  if (!allowed) throw new Error(`comando_invalido:${command ?? ""}\n${USAGE}`);
  const unsupported = Object.keys(flags).find((flag) => !allowed.has(flag));
  if (unsupported) throw new Error(`opcao_desconhecida:${unsupported}`);

  const write =
    options.write ?? ((value: string) => process.stdout.write(value));
  const operations = options.operations ?? defaultOperations;
  const serviceOptions = { client: options.client };
  let result: unknown;

  switch (command) {
    case "curso-criar":
      result = await operations.criarCurso(
        {
          nome: required(flags, "nome"),
          codigo: flags.codigo,
          objetivo: flags.objetivo,
          carga_horaria: optionalNumber(flags, "carga-horaria"),
        },
        serviceOptions,
      );
      break;
    case "cursos-listar":
      result = await operations.listarCursos(serviceOptions);
      break;
    case "curso-buscar":
      result = await operations.buscarCurso(
        required(flags, "id"),
        serviceOptions,
      );
      break;
    case "oferta-vincular-curso":
      result = await operations.vincularOferta(
        required(flags, "oferta-id"),
        required(flags, "curso-id"),
        serviceOptions,
      );
      break;
    case "modulo-criar":
      result = await operations.criarModulo(
        {
          curso_id: required(flags, "curso-id"),
          ordem: Number(required(flags, "ordem")),
          titulo: required(flags, "titulo"),
          descricao: flags.descricao,
          carga_horaria: optionalNumber(flags, "carga-horaria"),
        },
        serviceOptions,
      );
      break;
    case "modulos-listar":
      result = await operations.listarModulos(
        required(flags, "curso-id"),
        serviceOptions,
      );
      break;
    case "material-anexar": {
      const bytes = await options.readFile(required(flags, "arquivo"));
      const name = required(flags, "arquivo").split("/").pop() || "arquivo";
      const file = new File([bytes], name, {
        type: "application/octet-stream",
      });
      result = await operations.anexarMaterial(
        {
          curso_id: required(flags, "curso-id"),
          tipo_slug: required(flags, "tipo") as never,
          titulo: required(flags, "titulo"),
          logical_key: flags["logical-key"],
          origem: (flags.origem ?? "upload") as never,
        },
        file,
        serviceOptions,
      );
      break;
    }
    case "materiais-listar":
      result = await operations.listarMateriais(
        required(flags, "curso-id"),
        serviceOptions,
      );
      break;
    case "material-url":
      result = {
        signed_url: await operations.criarUrl(
          required(flags, "id"),
          serviceOptions,
        ),
      };
      break;
    case "material-arquivar":
      result = await operations.arquivarMaterial(
        required(flags, "id"),
        serviceOptions,
      );
      break;
    default:
      throw new Error(`comando_invalido:${command}\n${USAGE}`);
  }

  write(`${JSON.stringify(result ?? null, null, 2)}\n`);
  return result;
}

export { USAGE as CATALOGO_CLI_USAGE };
