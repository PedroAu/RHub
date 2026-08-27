import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type {
  CustoDireto,
  CustoDiretoInsert,
  CustoDiretoUpdate,
  DespesaNaoDireta,
  DespesaNaoDiretaInsert,
  DespesaNaoDiretaUpdate,
} from '@rhub/shared';

const categoriaCustoDiretoSchema = z.enum([
  'instrutor',
  'transmissao',
  'transporte',
  'aluguel_espaco',
  'coffee',
  'material',
  'estadia',
]);

const tipoDespesaNaoDiretaSchema = z.enum(['overhead_fixo', 'proporcional']);
const categoriaDespesaNaoDiretaSchema = z.enum([
  'equipe',
  'aluguel',
  'internet',
  'energia',
  'marketing',
  'impostos',
  'outro',
]);
const registroFinanceiroIdSchema = z.string().uuid();

const custoDiretoBaseSchema = z.object({
  entrega_id: z.string().uuid(),
  categoria: categoriaCustoDiretoSchema,
  descricao: z.string().trim().max(255).optional().or(z.literal('')),
  valor: z.number().nonnegative(),
  data: z.string().trim().min(1).optional().or(z.literal('')),
});

export const CriarCustoDiretoSchema = custoDiretoBaseSchema;
export const EditarCustoDiretoSchema = custoDiretoBaseSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Informe ao menos um campo para edição' }
);

const despesaNaoDiretaBaseSchema = z.object({
  tipo: tipoDespesaNaoDiretaSchema,
  categoria: categoriaDespesaNaoDiretaSchema,
  descricao: z.string().trim().max(255).optional().or(z.literal('')),
  valor: z.number().nonnegative(),
  competencia: z.string().trim().min(1),
  canal_id: z.string().uuid().optional().or(z.literal('')),
});

export const CriarDespesaNaoDiretaSchema = despesaNaoDiretaBaseSchema;
export const EditarDespesaNaoDiretaSchema = despesaNaoDiretaBaseSchema.partial().refine(
  (value) => Object.keys(value).length > 0,
  { message: 'Informe ao menos um campo para edição' }
);

export const MargemEntregaSchema = z.object({
  entrega_id: z.string().uuid(),
  oferta_id: z.string().uuid(),
  receita_paga: z.number(),
  custos_diretos: z.number(),
  margem_contribuicao: z.number(),
});

export const ReceitaConsolidadaSchema = z.object({
  competencia: z.string(),
  receita_paga: z.number().nullable().transform((value) => value ?? 0),
  receita_liquidada: z.number().nullable().transform((value) => value ?? 0),
  receita_pendente: z.number().nullable().transform((value) => value ?? 0),
  receita_total_prevista: z.number().nullable().transform((value) => value ?? 0),
});

export const LucroPorCursoSchema = z.object({
  oferta_id: z.string().uuid(),
  curso: z.string(),
  tipo: z.string(),
  receita_paga: z.number().nullable().transform((value) => value ?? 0),
  custos_diretos: z.number().nullable().transform((value) => value ?? 0),
  margem_contribuicao: z.number().nullable().transform((value) => value ?? 0),
});

export const LucroLiquidoCursoRateadoSchema = LucroPorCursoSchema.extend({
  overhead_rateado: z.number(),
  lucro_liquido: z.number(),
  criterio_rateio: z.literal('receita_paga'),
});

export const LucroPorCanalSchema = z.object({
  canal_id: z.string().uuid(),
  canal: z.string(),
  receita_paga: z.number().nullable().transform((value) => value ?? 0),
  custos_proporcionais: z.number().nullable().transform((value) => value ?? 0),
  lucro_canal: z.number().nullable().transform((value) => value ?? 0),
});

export const PrevisaoFaturamentoSchema = z.object({
  venda_id: z.string().uuid(),
  status: z.enum(['Proposta', 'Empenhado', 'Realizado', 'NFEmitida', 'Liquidado', 'Pago']),
  empenhado_em: z.string().nullable(),
  valor_a_receber: z.number(),
  data_prevista_min: z.string(),
  data_prevista_max: z.string(),
});

export type CriarCustoDiretoInput = z.infer<typeof CriarCustoDiretoSchema>;
export type EditarCustoDiretoInput = z.infer<typeof EditarCustoDiretoSchema>;
export type CriarDespesaNaoDiretaInput = z.infer<typeof CriarDespesaNaoDiretaSchema>;
export type EditarDespesaNaoDiretaInput = z.infer<typeof EditarDespesaNaoDiretaSchema>;
export type MargemEntrega = z.infer<typeof MargemEntregaSchema>;
export type ReceitaConsolidada = z.infer<typeof ReceitaConsolidadaSchema>;
export type LucroPorCurso = z.infer<typeof LucroPorCursoSchema>;
export type LucroLiquidoCursoRateado = z.infer<typeof LucroLiquidoCursoRateadoSchema>;
export type LucroPorCanal = z.infer<typeof LucroPorCanalSchema>;
export type PrevisaoFaturamento = z.infer<typeof PrevisaoFaturamentoSchema>;

type FinanceiroServiceOptions = {
  client?: SupabaseClient;
};

/**
 * Allocates fixed overhead by paid revenue without changing the contribution
 * margin source. Keeping this pure makes the optional FR16 layer testable
 * without a database and protects the zero-revenue case from NaN/Infinity.
 */
export function calcularLucroLiquidoRateado(
  cursos: LucroPorCurso[],
  despesas: DespesaNaoDireta[],
): LucroLiquidoCursoRateado[] {
  const overheadTotal = despesas
    .filter((despesa) => despesa.tipo === 'overhead_fixo')
    .reduce((total, despesa) => total + despesa.valor, 0);

  const receitaTotal = cursos.reduce((total, curso) => total + curso.receita_paga, 0);

  return z.array(LucroLiquidoCursoRateadoSchema).parse(
    cursos.map((curso) => {
      const overheadRateado =
        receitaTotal > 0 ? Number(((curso.receita_paga / receitaTotal) * overheadTotal).toFixed(2)) : 0;
      const lucroLiquido = Number((curso.margem_contribuicao - overheadRateado).toFixed(2));

      return {
        ...curso,
        overhead_rateado: overheadRateado,
        lucro_liquido: lucroLiquido,
        criterio_rateio: 'receita_paga',
      };
    }),
  );
}

async function getSupabaseClient(client?: SupabaseClient) {
  if (client) {
    return client;
  }

  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // Server Components can read a refreshed session but cannot always
            // persist it. The middleware owns cookie persistence on the response.
          }
        },
      },
    }
  );
}

function normalizarTexto(value?: string | null) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function normalizarData(value?: string | null) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function listarCustosDiretos(
  options: FinanceiroServiceOptions = {}
): Promise<CustoDireto[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('custo_direto')
    .select('*')
    .order('data', { ascending: false });
  if (error) {
    console.error('Erro ao listar custos diretos:', error);
    throw error;
  }
  return data ?? [];
}

export async function criarCustoDireto(
  input: CriarCustoDiretoInput,
  options: FinanceiroServiceOptions = {}
): Promise<CustoDireto> {
  const validated = CriarCustoDiretoSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);
  const payload: CustoDiretoInsert = {
    entrega_id: validated.entrega_id,
    categoria: validated.categoria,
    descricao: normalizarTexto(validated.descricao),
    valor: validated.valor,
    data: normalizarData(validated.data) ?? undefined,
  };
  const { data, error } = await supabase.from('custo_direto').insert([payload]).select().single();
  if (error) {
    console.error('Erro ao criar custo direto:', error);
    throw error;
  }
  return data;
}

export async function editarCustoDireto(
  id: string,
  input: EditarCustoDiretoInput,
  options: FinanceiroServiceOptions = {}
): Promise<CustoDireto> {
  const validatedId = registroFinanceiroIdSchema.parse(id);
  const validated = EditarCustoDiretoSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);
  const payload: CustoDiretoUpdate = {};
  if (validated.entrega_id) payload.entrega_id = validated.entrega_id;
  if (validated.categoria) payload.categoria = validated.categoria;
  if (validated.descricao !== undefined) payload.descricao = normalizarTexto(validated.descricao);
  if (validated.valor !== undefined) payload.valor = validated.valor;
  if (validated.data !== undefined) payload.data = normalizarData(validated.data) ?? undefined;
  const { data, error } = await supabase.from('custo_direto').update(payload).eq('id', validatedId).select().single();
  if (error) {
    console.error('Erro ao editar custo direto:', error);
    throw error;
  }
  return data;
}

export async function excluirCustoDireto(
  id: string,
  options: FinanceiroServiceOptions = {}
): Promise<void> {
  const validatedId = registroFinanceiroIdSchema.parse(id);
  const supabase = await getSupabaseClient(options.client);
  const { error } = await supabase
    .from('custo_direto')
    .delete()
    .eq('id', validatedId)
    .select('id')
    .single();
  if (error) {
    console.error('Erro ao excluir custo direto:', error);
    throw error;
  }
}

export async function listarDespesasNaoDiretas(
  options: FinanceiroServiceOptions = {}
): Promise<DespesaNaoDireta[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('despesa_nao_direta')
    .select('*')
    .order('competencia', { ascending: false });
  if (error) {
    console.error('Erro ao listar despesas não diretas:', error);
    throw error;
  }
  return data ?? [];
}

export async function criarDespesaNaoDireta(
  input: CriarDespesaNaoDiretaInput,
  options: FinanceiroServiceOptions = {}
): Promise<DespesaNaoDireta> {
  const validated = CriarDespesaNaoDiretaSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);
  const payload: DespesaNaoDiretaInsert = {
    tipo: validated.tipo,
    categoria: validated.categoria,
    descricao: normalizarTexto(validated.descricao),
    valor: validated.valor,
    competencia: validated.competencia,
    canal_id: validated.canal_id || null,
  };
  const { data, error } = await supabase
    .from('despesa_nao_direta')
    .insert([payload])
    .select()
    .single();
  if (error) {
    console.error('Erro ao criar despesa não direta:', error);
    throw error;
  }
  return data;
}

export async function editarDespesaNaoDireta(
  id: string,
  input: EditarDespesaNaoDiretaInput,
  options: FinanceiroServiceOptions = {}
): Promise<DespesaNaoDireta> {
  const validatedId = registroFinanceiroIdSchema.parse(id);
  const validated = EditarDespesaNaoDiretaSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);
  const payload: DespesaNaoDiretaUpdate = {};
  if (validated.tipo) payload.tipo = validated.tipo;
  if (validated.categoria) payload.categoria = validated.categoria;
  if (validated.descricao !== undefined) payload.descricao = normalizarTexto(validated.descricao);
  if (validated.valor !== undefined) payload.valor = validated.valor;
  if (validated.competencia !== undefined) payload.competencia = validated.competencia;
  if (validated.canal_id !== undefined) payload.canal_id = validated.canal_id || null;
  const { data, error } = await supabase
    .from('despesa_nao_direta')
    .update(payload)
    .eq('id', validatedId)
    .select()
    .single();
  if (error) {
    console.error('Erro ao editar despesa não direta:', error);
    throw error;
  }
  return data;
}

export async function excluirDespesaNaoDireta(
  id: string,
  options: FinanceiroServiceOptions = {}
): Promise<void> {
  const validatedId = registroFinanceiroIdSchema.parse(id);
  const supabase = await getSupabaseClient(options.client);
  const { error } = await supabase
    .from('despesa_nao_direta')
    .delete()
    .eq('id', validatedId)
    .select('id')
    .single();
  if (error) {
    console.error('Erro ao excluir despesa não direta:', error);
    throw error;
  }
}

export async function listarMargemPorEntrega(
  options: FinanceiroServiceOptions = {}
): Promise<MargemEntrega[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase.from('vw_margem_entrega').select('*');
  if (error) {
    console.error('Erro ao listar margem por entrega:', error);
    throw error;
  }
  return (data ?? []) as MargemEntrega[];
}

export async function listarReceitaConsolidada(
  options: FinanceiroServiceOptions = {}
): Promise<ReceitaConsolidada[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('vw_receita_consolidada')
    .select('*')
    .order('competencia', { ascending: false });
  if (error) {
    console.error('Erro ao listar receita consolidada:', error);
    throw error;
  }
  return z.array(ReceitaConsolidadaSchema).parse(data ?? []);
}

export async function listarLucroPorCurso(
  options: FinanceiroServiceOptions = {}
): Promise<LucroPorCurso[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('vw_lucro_por_curso')
    .select('*')
    .order('margem_contribuicao', { ascending: false });
  if (error) {
    console.error('Erro ao listar lucro por curso:', error);
    throw error;
  }
  return z.array(LucroPorCursoSchema).parse(data ?? []);
}

export async function listarLucroLiquidoPorCursoComRateio(
  options: FinanceiroServiceOptions = {}
): Promise<LucroLiquidoCursoRateado[]> {
  const [cursos, despesas] = await Promise.all([
    listarLucroPorCurso(options),
    listarDespesasNaoDiretas(options),
  ]);

  return calcularLucroLiquidoRateado(cursos, despesas);
}

export async function listarLucroPorCanal(
  options: FinanceiroServiceOptions = {}
): Promise<LucroPorCanal[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('vw_lucro_por_canal')
    .select('*')
    .order('lucro_canal', { ascending: false });
  if (error) {
    console.error('Erro ao listar lucro por canal:', error);
    throw error;
  }
  return z.array(LucroPorCanalSchema).parse(data ?? []);
}

export async function listarPrevisaoFaturamento(
  params: { diasMin?: number; diasMax?: number } = {},
  options: FinanceiroServiceOptions = {}
): Promise<PrevisaoFaturamento[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase.rpc('previsao_faturamento', {
    dias_min: params.diasMin ?? 15,
    dias_max: params.diasMax ?? 30,
  });
  if (error) {
    console.error('Erro ao listar previsão de faturamento:', error);
    throw error;
  }
  return z.array(PrevisaoFaturamentoSchema).parse(data ?? []);
}
