import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { z } from 'zod';

export const BuscarCronogramaSchema = z.object({
  ano: z.number().int().min(2000).max(2100),
  mes: z.number().int().min(1).max(12).optional(),
  ofertaId: z.string().uuid().optional(),
});

export function normalizarBuscaCronograma(
  filtros: {
    ano?: number;
    mes?: number;
    ofertaId?: string;
  } = {}
) {
  const anoPadrao = new Date().getFullYear();
  const ano = BuscarCronogramaSchema.shape.ano.safeParse(filtros.ano).success
    ? filtros.ano
    : anoPadrao;
  const mes = BuscarCronogramaSchema.shape.mes.safeParse(filtros.mes).success
    ? filtros.mes
    : undefined;
  const ofertaId = BuscarCronogramaSchema.shape.ofertaId.safeParse(filtros.ofertaId).success
    ? filtros.ofertaId
    : undefined;

  return BuscarCronogramaSchema.parse({
    ano,
    mes,
    ofertaId,
  });
}

export interface CronogramaEntrada {
  id: string;
  oferta_id: string;
  nome_oferta: string;
  modalidade: string;
  data_inicio: string;
  data_fim: string | null;
  local: string | null;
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

export async function buscarCronograma({
  ano,
  mes,
  ofertaId,
}: {
  ano?: number;
  mes?: number;
  ofertaId?: string;
} = {}): Promise<CronogramaEntrada[]> {
  const filtros = normalizarBuscaCronograma({ ano, mes, ofertaId });
  const supabase = await getSupabaseClient();

  let query = supabase
    .from('entrega')
    .select(
      `
      id,
      oferta_id,
      modalidade,
      data_inicio,
      data_fim,
      local,
      oferta:oferta_id!inner(nome, tipo)
    `
    )
    .not('data_inicio', 'is', null)
    .in('oferta.tipo', ['turma_aberta', 'in_company']);

  if (filtros.ofertaId) {
    query = query.eq('oferta_id', filtros.ofertaId);
  }

  if (filtros.mes) {
    const dataInicio = new Date(filtros.ano, filtros.mes - 1, 1).toISOString().split('T')[0];
    const dataFim = new Date(filtros.ano, filtros.mes, 0).toISOString().split('T')[0];
    query = query
      .gte('data_inicio', dataInicio)
      .lte('data_inicio', dataFim);
  } else {
    const dataInicio = new Date(filtros.ano, 0, 1).toISOString().split('T')[0];
    const dataFim = new Date(filtros.ano, 11, 31).toISOString().split('T')[0];
    query = query
      .gte('data_inicio', dataInicio)
      .lte('data_inicio', dataFim);
  }

  const { data, error } = await query.order('data_inicio', {
    ascending: true,
  });

  if (error) {
    console.error('Erro ao buscar cronograma:', error);
    throw error;
  }

  return (data || []).map((item: any) => ({
    id: item.id,
    oferta_id: item.oferta_id,
    nome_oferta: item.oferta?.nome || 'Desconhecida',
    modalidade: item.modalidade,
    data_inicio: item.data_inicio,
    data_fim: item.data_fim,
    local: item.local,
  }));
}
