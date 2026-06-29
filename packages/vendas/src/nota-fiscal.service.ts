import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type { Venda, VendaUpdate } from '@rhub/shared';

export const NotaFiscalVendaSchema = z.object({
  numero: z.string().trim().min(1, 'Número da NF é obrigatório').max(80),
  data: z.string().trim().min(1, 'Data da NF é obrigatória'),
  valor: z.number().nonnegative(),
  status: z.string().trim().min(1, 'Status da NF é obrigatório').max(80),
});

export const AtualizarNotaFiscalVendaSchema = z.object({
  venda_id: z.string().uuid(),
  nota_fiscal: NotaFiscalVendaSchema,
});

export type NotaFiscalVendaInput = z.infer<typeof NotaFiscalVendaSchema>;
export type AtualizarNotaFiscalVendaInput = z.infer<typeof AtualizarNotaFiscalVendaSchema>;

type NotaFiscalServiceOptions = {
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

export async function atualizarNotaFiscalVenda(
  input: AtualizarNotaFiscalVendaInput,
  options: NotaFiscalServiceOptions = {}
): Promise<Venda> {
  const validated = AtualizarNotaFiscalVendaSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);

  const payload: VendaUpdate = {
    nota_fiscal: validated.nota_fiscal,
  };

  const { data, error } = await supabase
    .from('venda')
    .update(payload)
    .eq('id', validated.venda_id)
    .select('*')
    .single();

  if (error) {
    console.error('Erro ao atualizar nota fiscal da venda:', error);
    throw error;
  }

  return data;
}

export async function buscarNotaFiscalVenda(
  vendaId: string,
  options: NotaFiscalServiceOptions = {}
): Promise<NotaFiscalVendaInput | null> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('venda')
    .select('nota_fiscal')
    .eq('id', vendaId)
    .maybeSingle();

  if (error) {
    console.error('Erro ao buscar nota fiscal da venda:', error);
    throw error;
  }

  return (data?.nota_fiscal as NotaFiscalVendaInput | null) ?? null;
}
