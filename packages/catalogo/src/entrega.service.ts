import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { z } from 'zod';

export const ModalidadeEnum = z.enum([
  'presencial',
  'telepresencial',
  'remoto',
  'hibrido',
]);

const EntregaSchemaBase = z.object({
  oferta_id: z.string().uuid('ID da oferta é obrigatório'),
  modalidade: ModalidadeEnum,
  data_inicio: z.string().date().nullable().optional(),
  data_fim: z.string().date().nullable().optional(),
  local: z.string().nullable().optional(),
});

function datasEntregaValidas(data: {
  data_inicio?: string | null;
  data_fim?: string | null;
}) {
  if (!data.data_inicio || !data.data_fim) return true;
  return new Date(data.data_fim) >= new Date(data.data_inicio);
}

export const CriarEntregaSchema = EntregaSchemaBase.refine(
  datasEntregaValidas,
  { message: 'Data de fim deve ser posterior ou igual à data de início', path: ['data_fim'] }
);

export const EditarEntregaSchema = EntregaSchemaBase.partial().refine(
  datasEntregaValidas,
  { message: 'Data de fim deve ser posterior ou igual à data de início', path: ['data_fim'] }
);

export type CriarEntregaInput = z.infer<typeof CriarEntregaSchema>;
export type EditarEntregaInput = z.infer<typeof EditarEntregaSchema>;

export interface Entrega {
  id: string;
  oferta_id: string;
  modalidade: string;
  data_inicio: string | null;
  data_fim: string | null;
  local: string | null;
  sessoes: any[];
  created_at: string;
  updated_at: string;
}

export interface EntregaComOferta extends Entrega {
  oferta?: { nome: string; tipo: string };
}


async function getSupabaseClient() {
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
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        },
      },
    }
  );
}

export async function listarEntregas({
  ofertaId,
  periodo,
}: {
  ofertaId?: string;
  periodo?: { ano: number; mes?: number };
} = {}): Promise<EntregaComOferta[]> {
  const supabase = await getSupabaseClient();

  let query = supabase
    .from('entrega')
    .select('*, oferta:oferta_id(nome, tipo)');

  if (ofertaId) {
    query = query.eq('oferta_id', ofertaId);
  }

  if (periodo) {
    const dataInicio = periodo.mes
      ? new Date(periodo.ano, periodo.mes - 1, 1).toISOString().split('T')[0]
      : new Date(periodo.ano, 0, 1).toISOString().split('T')[0];
    const dataFim = periodo.mes
      ? new Date(periodo.ano, periodo.mes, 0).toISOString().split('T')[0]
      : new Date(periodo.ano, 11, 31).toISOString().split('T')[0];
    query = query
      .gte('data_inicio', dataInicio)
      .lte('data_inicio', dataFim);
  }

  const { data, error } = await query.order('data_inicio', {
    ascending: true,
    nullsFirst: true,
  });

  if (error) {
    console.error('Erro ao listar entregas:', error);
    throw error;
  }

  return data || [];
}

export async function buscarEntrega(id: string): Promise<EntregaComOferta | null> {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('entrega')
    .select('*, oferta:oferta_id(nome, tipo)')
    .eq('id', id)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Erro ao buscar entrega:', error);
    throw error;
  }

  return data || null;
}

export async function criarEntrega(input: CriarEntregaInput): Promise<Entrega> {
  const validated = CriarEntregaSchema.parse(input);
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('entrega')
    .insert([validated])
    .select()
    .single();

  if (error) {
    console.error('Erro ao criar entrega:', error);
    throw error;
  }

  return data;
}

export async function editarEntrega(
  id: string,
  input: EditarEntregaInput
): Promise<Entrega> {
  const validated = EditarEntregaSchema.parse(input);
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('entrega')
    .update(validated)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Erro ao editar entrega:', error);
    throw error;
  }

  return data;
}
