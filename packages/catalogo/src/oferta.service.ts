import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { z } from 'zod';

export const TipoOfertaEnum = z.enum([
  'turma_aberta',
  'in_company',
  'mentoria',
  'consultoria',
  'material',
  'assinatura',
]);

export const ModeloPrecaEnum = z.enum([
  'por_vaga',
  'por_grupo',
  'por_projeto',
  'por_hora',
  'recorrente',
]);

export const CriarOfertaSchema = z.object({
  nome: z.string().min(1, 'Nome é obrigatório').max(255),
  tipo: TipoOfertaEnum,
  modelo_preco: ModeloPrecaEnum,
  descricao: z.string().nullable().optional(),
  ativo: z.boolean().default(true),
});

export const EditarOfertaSchema = CriarOfertaSchema.partial();

export type CriarOfertaInput = z.infer<typeof CriarOfertaSchema>;
export type EditarOfertaInput = z.infer<typeof EditarOfertaSchema>;

export interface Oferta {
  id: string;
  nome: string;
  tipo: string;
  modelo_preco: string;
  descricao: string | null;
  curso_id?: string | null;
  ativo: boolean;
  created_at: string;
  updated_at: string;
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

export async function listarOfertas({
  incluirInativas = false,
  tipo,
  busca,
}: {
  incluirInativas?: boolean;
  tipo?: string;
  busca?: string;
} = {}): Promise<Oferta[]> {
  const supabase = await getSupabaseClient();

  let query = supabase.from('oferta').select('*');

  if (!incluirInativas) {
    query = query.eq('ativo', true);
  }

  if (tipo) {
    query = query.eq('tipo', tipo);
  }

  if (busca?.trim()) {
    query = query.ilike('nome', `%${busca.trim()}%`);
  }

  const { data, error } = await query.order('nome');

  if (error) {
    console.error('Erro ao listar ofertas:', error);
    throw error;
  }

  return data || [];
}

export async function buscarOferta(id: string): Promise<Oferta | null> {
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('oferta')
    .select('*')
    .eq('id', id)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Erro ao buscar oferta:', error);
    throw error;
  }

  return data || null;
}

export async function criarOferta(input: CriarOfertaInput): Promise<Oferta> {
  const validated = CriarOfertaSchema.parse(input);
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('oferta')
    .insert([validated])
    .select()
    .single();

  if (error) {
    console.error('Erro ao criar oferta:', error);
    throw error;
  }

  return data;
}

export async function editarOferta(
  id: string,
  input: EditarOfertaInput
): Promise<Oferta> {
  const validated = EditarOfertaSchema.parse(input);
  const supabase = await getSupabaseClient();

  const { data, error } = await supabase
    .from('oferta')
    .update(validated)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Erro ao editar oferta:', error);
    throw error;
  }

  return data;
}

export async function inativarOferta(id: string): Promise<void> {
  const supabase = await getSupabaseClient();

  const { error } = await supabase
    .from('oferta')
    .update({ ativo: false })
    .eq('id', id);

  if (error) {
    console.error('Erro ao inativar oferta:', error);
    throw error;
  }
}
