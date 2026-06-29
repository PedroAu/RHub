import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type { Pagamento, PagamentoInsert, PagamentoUpdate } from '@rhub/shared';

const formaPagamentoSchema = z.enum(['deposito', 'boleto', 'empenho', 'cartao']);
const statusPagamentoSchema = z.enum(['pendente', 'liquidado', 'pago']);

const PagamentoSchemaBase = z.object({
  venda_id: z.string().uuid(),
  forma: formaPagamentoSchema,
  valor: z.number().nonnegative(),
  vencimento: z.string().trim().min(1).optional().or(z.literal('')),
  status: statusPagamentoSchema,
  parcela_num: z.number().int().positive(),
});

export const CriarPagamentoSchema = PagamentoSchemaBase.extend({
  status: statusPagamentoSchema.default('pendente'),
  parcela_num: z.number().int().positive().default(1),
});

export const EditarPagamentoSchema = PagamentoSchemaBase.partial().refine(
  (value) => Object.keys(value).length > 0,
  {
    message: 'Informe ao menos um campo para edição',
  }
);

export type CriarPagamentoInput = z.infer<typeof CriarPagamentoSchema>;
export type EditarPagamentoInput = z.infer<typeof EditarPagamentoSchema>;

type PagamentoServiceOptions = {
  client?: SupabaseClient;
};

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
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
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

export async function listarPagamentos(
  vendaId: string,
  options: PagamentoServiceOptions = {}
): Promise<Pagamento[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('pagamento')
    .select('*')
    .eq('venda_id', vendaId)
    .order('parcela_num', { ascending: true });

  if (error) {
    console.error('Erro ao listar pagamentos:', error);
    throw error;
  }

  return data ?? [];
}

export async function criarPagamento(
  input: CriarPagamentoInput,
  options: PagamentoServiceOptions = {}
): Promise<Pagamento> {
  const validated = CriarPagamentoSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);

  const payload: PagamentoInsert = {
    venda_id: validated.venda_id,
    forma: validated.forma,
    valor: validated.valor,
    vencimento: normalizarTexto(validated.vencimento),
    status: validated.status,
    parcela_num: validated.parcela_num,
  };

  const { data, error } = await supabase.from('pagamento').insert([payload]).select().single();
  if (error) {
    console.error('Erro ao criar pagamento:', error);
    throw error;
  }

  return data;
}

export async function editarPagamento(
  id: string,
  input: EditarPagamentoInput,
  options: PagamentoServiceOptions = {}
): Promise<Pagamento> {
  const validated = EditarPagamentoSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);

  const payload: PagamentoUpdate = {};
  if (validated.venda_id) {
    payload.venda_id = validated.venda_id;
  }
  if (validated.forma) {
    payload.forma = validated.forma;
  }
  if (validated.valor !== undefined) {
    payload.valor = validated.valor;
  }
  if (validated.vencimento !== undefined) {
    payload.vencimento = normalizarTexto(validated.vencimento);
  }
  if (validated.status) {
    payload.status = validated.status;
  }
  if (validated.parcela_num !== undefined) {
    payload.parcela_num = validated.parcela_num;
  }

  const { data, error } = await supabase
    .from('pagamento')
    .update(payload)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Erro ao editar pagamento:', error);
    throw error;
  }

  return data;
}
