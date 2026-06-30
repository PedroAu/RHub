import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type { StatusVenda, Venda } from '@rhub/shared';

export const AvancarStatusVendaSchema = z.object({
  venda_id: z.string().uuid(),
  para_status: z.enum(['Proposta', 'Empenhado', 'Realizado', 'NFEmitida', 'Liquidado', 'Pago']),
});

export type AvancarStatusVendaInput = z.infer<typeof AvancarStatusVendaSchema>;

type StatusServiceOptions = {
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

export async function avancarStatusVenda(
  input: AvancarStatusVendaInput,
  options: StatusServiceOptions = {}
): Promise<Venda> {
  const validated = AvancarStatusVendaSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);

  const { data: venda, error: vendaError } = await supabase
    .from('venda')
    .select('id,status,cliente_id')
    .eq('id', validated.venda_id)
    .single();

  if (vendaError) {
    console.error('Erro ao carregar venda para transição:', vendaError);
    throw vendaError;
  }

  const { data: cliente, error: clienteError } = await supabase
    .from('cliente')
    .select('natureza')
    .eq('id', venda.cliente_id)
    .single();

  if (clienteError) {
    console.error('Erro ao carregar cliente para transição:', clienteError);
    throw clienteError;
  }

  const { data: transicoes, error: transicaoError } = await supabase
    .from('transicao_permitida')
    .select('*')
    .eq('de_status', venda.status)
    .eq('para_status', validated.para_status);

  if (transicaoError) {
    console.error('Erro ao validar transição:', transicaoError);
    throw transicaoError;
  }

  const transicaoValida = (transicoes ?? []).some(
    (transicao) =>
      transicao.natureza === null || transicao.natureza === cliente.natureza
  );

  if (!transicaoValida) {
    throw new Error(`Transição inválida de ${venda.status} para ${validated.para_status}.`);
  }

  const { error: updateError } = await supabase
    .from('venda')
    .update({ status: validated.para_status })
    .eq('id', validated.venda_id);

  if (updateError) {
    console.error('Erro ao atualizar status da venda:', updateError);
    throw updateError;
  }

  const { data: updatedVenda, error: reloadError } = await supabase
    .from('venda')
    .select('*')
    .eq('id', validated.venda_id)
    .single();

  if (reloadError) {
    console.error('Erro ao recarregar venda após transição:', reloadError);
    throw reloadError;
  }

  const { error: historicoError } = await supabase.from('transicao_status').insert([
    {
      venda_id: validated.venda_id,
      de_status: venda.status as StatusVenda,
      para_status: validated.para_status,
    },
  ]);

  if (historicoError) {
    console.error('Erro ao registrar histórico de transição:', historicoError);
    throw historicoError;
  }

  return updatedVenda;
}
