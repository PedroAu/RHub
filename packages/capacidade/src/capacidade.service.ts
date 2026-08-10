import type { SupabaseClient } from '@supabase/supabase-js';
import { z } from 'zod';

export const AreaCapacidadeSchema = z.enum([
  'comercial',
  'marketing',
  'operacional',
  'financeira',
]);

export const MotivoIndisponibilidadeSchema = z.enum([
  'feriado',
  'ferias',
  'ausencia',
  'bloqueio',
]);

export const FaixaCapacidadeSchema = z.enum([
  'indisponivel',
  'dentro_meta',
  'atencao',
  'sobrecarga',
]);

function isValidIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day;
}

const dateSchema = z.string().refine(isValidIsoDate, 'Use uma data válida no formato YYYY-MM-DD');
const numericFromDatabase = z
  .union([z.number(), z.string()])
  .transform((value) => Number(value))
  .pipe(z.number().finite());
const nullableNumericFromDatabase = z
  .union([z.number(), z.string(), z.null()])
  .transform((value) => (value === null ? null : Number(value)))
  .pipe(z.number().finite().nullable());

export const CriarColaboradorCapacidadeSchema = z.object({
  nome: z.string().trim().min(1).max(160),
  area: AreaCapacidadeSchema,
  jornada_semanal_horas: z.number().positive().max(168),
  vigencia_inicio: dateSchema.optional(),
  vigencia_fim: dateSchema.optional(),
}).refine(
  (value) => !value.vigencia_fim
    || !value.vigencia_inicio
    || value.vigencia_fim >= value.vigencia_inicio,
  { message: 'A vigência final não pode ser anterior à inicial', path: ['vigencia_fim'] },
);

const ColaboradorCapacidadeBaseSchema = z.object({
  nome: z.string().trim().min(1).max(160),
  area: AreaCapacidadeSchema,
  jornada_semanal_horas: z.number().positive().max(168),
  vigencia_inicio: dateSchema,
  vigencia_fim: dateSchema.nullable(),
});

export const CriarIndisponibilidadeCapacidadeSchema = z.object({
  colaborador_id: z.string().uuid(),
  data: dateSchema,
  motivo: MotivoIndisponibilidadeSchema,
  horas: z.number().positive().max(24),
  observacao: z.string().trim().max(500).optional(),
});

export const CriarTipoAtividadeCapacidadeSchema = z.object({
  area: AreaCapacidadeSchema,
  nome: z.string().trim().min(1).max(160),
  esforco_padrao_horas: z.number().positive().max(10_000),
});

export const CriarItemCargaCapacidadeSchema = z.object({
  tipo_atividade_id: z.string().uuid(),
  data: dateSchema,
  descricao: z.string().trim().max(500).optional(),
  quantidade: z.number().positive(),
  horas_reais: z.number().nonnegative().optional(),
});

export const ColaboradorCapacidadeSchema = ColaboradorCapacidadeBaseSchema.extend({
  id: z.string().uuid(),
  jornada_semanal_horas: numericFromDatabase.pipe(z.number().positive().max(168)),
  ativo: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const IndisponibilidadeCapacidadeSchema = CriarIndisponibilidadeCapacidadeSchema.extend({
  id: z.string().uuid(),
  horas: numericFromDatabase.pipe(z.number().positive().max(24)),
  observacao: z.string().nullable(),
  created_at: z.string(),
});

export const TipoAtividadeCapacidadeSchema = CriarTipoAtividadeCapacidadeSchema.extend({
  id: z.string().uuid(),
  esforco_padrao_horas: numericFromDatabase.pipe(z.number().positive().max(10_000)),
  ativo: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const ItemCargaCapacidadeSchema = CriarItemCargaCapacidadeSchema.extend({
  id: z.string().uuid(),
  descricao: z.string().nullable(),
  quantidade: numericFromDatabase.pipe(z.number().positive()),
  esforco_padrao_horas_snapshot: numericFromDatabase.pipe(z.number().positive().max(10_000)),
  horas_reais: nullableNumericFromDatabase,
  created_at: z.string(),
  updated_at: z.string(),
});

export const RelatorioCapacidadeSchema = z.object({
  area: AreaCapacidadeSchema,
  colaboradores_ativos: numericFromDatabase.pipe(z.number().int().nonnegative()),
  capacidade_disponivel: numericFromDatabase,
  carga_prevista: numericFromDatabase,
  horas_reais: numericFromDatabase,
  capacidade_produtiva_alvo: numericFromDatabase,
  ocupacao_percentual: nullableNumericFromDatabase,
  lacuna_horas: numericFromDatabase,
  equivalente_pessoa: nullableNumericFromDatabase,
  faixa: FaixaCapacidadeSchema,
  meses_sobrecarga_consecutivos: numericFromDatabase.pipe(z.number().int().min(0).max(3)),
  avaliar_contratacao: z.boolean(),
});

export type AreaCapacidade = z.infer<typeof AreaCapacidadeSchema>;
export type MotivoIndisponibilidade = z.infer<typeof MotivoIndisponibilidadeSchema>;
export type FaixaCapacidade = z.infer<typeof FaixaCapacidadeSchema>;
export type CriarColaboradorCapacidadeInput = z.infer<typeof CriarColaboradorCapacidadeSchema>;
export type CriarIndisponibilidadeCapacidadeInput = z.infer<typeof CriarIndisponibilidadeCapacidadeSchema>;
export type CriarTipoAtividadeCapacidadeInput = z.infer<typeof CriarTipoAtividadeCapacidadeSchema>;
export type CriarItemCargaCapacidadeInput = z.infer<typeof CriarItemCargaCapacidadeSchema>;
export type ColaboradorCapacidade = z.infer<typeof ColaboradorCapacidadeSchema>;
export type IndisponibilidadeCapacidade = z.infer<typeof IndisponibilidadeCapacidadeSchema>;
export type TipoAtividadeCapacidade = z.infer<typeof TipoAtividadeCapacidadeSchema>;
export type ItemCargaCapacidade = z.infer<typeof ItemCargaCapacidadeSchema>;
export type RelatorioCapacidade = z.infer<typeof RelatorioCapacidadeSchema>;

type ServiceOptions = {
  client: SupabaseClient;
};

function nullableText(value?: string) {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function throwOnError(error: unknown): asserts error is null | undefined {
  if (error) throw error;
}

export async function criarColaboradorCapacidade(
  input: CriarColaboradorCapacidadeInput,
  { client }: ServiceOptions,
): Promise<ColaboradorCapacidade> {
  const payload = CriarColaboradorCapacidadeSchema.parse(input);
  const { data, error } = await client
    .from('colaborador_capacidade')
    .insert([payload])
    .select('*')
    .single();
  throwOnError(error);
  return ColaboradorCapacidadeSchema.parse(data);
}

export async function listarColaboradoresCapacidade(
  { client }: ServiceOptions,
): Promise<ColaboradorCapacidade[]> {
  const { data, error } = await client
    .from('colaborador_capacidade')
    .select('*')
    .order('area')
    .order('nome');
  throwOnError(error);
  return z.array(ColaboradorCapacidadeSchema).parse(data ?? []);
}

export async function criarIndisponibilidadeCapacidade(
  input: CriarIndisponibilidadeCapacidadeInput,
  { client }: ServiceOptions,
): Promise<IndisponibilidadeCapacidade> {
  const validated = CriarIndisponibilidadeCapacidadeSchema.parse(input);
  const { data, error } = await client
    .from('indisponibilidade_capacidade')
    .insert([{ ...validated, observacao: nullableText(validated.observacao) }])
    .select('*')
    .single();
  throwOnError(error);
  return IndisponibilidadeCapacidadeSchema.parse(data);
}

export async function criarTipoAtividadeCapacidade(
  input: CriarTipoAtividadeCapacidadeInput,
  { client }: ServiceOptions,
): Promise<TipoAtividadeCapacidade> {
  const payload = CriarTipoAtividadeCapacidadeSchema.parse(input);
  const { data, error } = await client
    .from('tipo_atividade_capacidade')
    .insert([payload])
    .select('*')
    .single();
  throwOnError(error);
  return TipoAtividadeCapacidadeSchema.parse(data);
}

export async function listarTiposAtividadeCapacidade(
  { client }: ServiceOptions,
): Promise<TipoAtividadeCapacidade[]> {
  const { data, error } = await client
    .from('tipo_atividade_capacidade')
    .select('*')
    .order('area')
    .order('nome');
  throwOnError(error);
  return z.array(TipoAtividadeCapacidadeSchema).parse(data ?? []);
}

export async function criarItemCargaCapacidade(
  input: CriarItemCargaCapacidadeInput,
  { client }: ServiceOptions,
): Promise<ItemCargaCapacidade> {
  const validated = CriarItemCargaCapacidadeSchema.parse(input);
  const { data, error } = await client
    .from('item_carga_capacidade')
    .insert([{
      ...validated,
      descricao: nullableText(validated.descricao),
      horas_reais: validated.horas_reais ?? null,
    }])
    .select('*')
    .single();
  throwOnError(error);
  return ItemCargaCapacidadeSchema.parse(data);
}

export async function listarItensCargaCapacidade(
  inicio: string,
  fim: string,
  { client }: ServiceOptions,
): Promise<ItemCargaCapacidade[]> {
  const period = z.object({ inicio: dateSchema, fim: dateSchema }).parse({ inicio, fim });
  const { data, error } = await client
    .from('item_carga_capacidade')
    .select('*')
    .gte('data', period.inicio)
    .lte('data', period.fim)
    .order('data');
  throwOnError(error);
  return z.array(ItemCargaCapacidadeSchema).parse(data ?? []);
}

export async function gerarRelatorioCapacidade(
  inicio: string,
  fim: string,
  { client }: ServiceOptions,
): Promise<RelatorioCapacidade[]> {
  const period = z.object({ inicio: dateSchema, fim: dateSchema }).parse({ inicio, fim });
  const { data, error } = await client.rpc('relatorio_capacidade', {
    p_inicio: period.inicio,
    p_fim: period.fim,
  });
  throwOnError(error);
  return z.array(RelatorioCapacidadeSchema).parse(data ?? []);
}

export type MetricasCapacidadeInput = {
  capacidadeDisponivel: number;
  cargaPrevista: number;
  colaboradoresAtivos: number;
};

export function calcularMetricasCapacidade({
  capacidadeDisponivel,
  cargaPrevista,
  colaboradoresAtivos,
}: MetricasCapacidadeInput) {
  const capacidade = Math.max(0, capacidadeDisponivel);
  const carga = Math.max(0, cargaPrevista);
  const alvo = capacidade * 0.8;
  const ocupacao = capacidade > 0 ? (carga / capacidade) * 100 : null;
  const lacuna = Math.max(0, carga - alvo);
  const capacidadeMedia = colaboradoresAtivos > 0 ? capacidade / colaboradoresAtivos : 0;
  const equivalentePessoa = capacidadeMedia > 0 ? lacuna / capacidadeMedia : null;

  const faixa: FaixaCapacidade = ocupacao === null
    ? 'indisponivel'
    : ocupacao <= 80
      ? 'dentro_meta'
      : ocupacao <= 90
        ? 'atencao'
        : 'sobrecarga';

  return {
    capacidadeProdutivaAlvo: alvo,
    ocupacaoPercentual: ocupacao,
    lacunaHoras: lacuna,
    equivalentePessoa,
    faixa,
  };
}

export function deveAvaliarContratacao(
  meses: Array<{ ocupacaoPercentual: number | null; lacunaHoras: number }>,
) {
  return meses.length >= 3 && meses.slice(-3).every(
    (mes) => mes.ocupacaoPercentual !== null
      && mes.ocupacaoPercentual > 90
      && mes.lacunaHoras > 0,
  );
}
