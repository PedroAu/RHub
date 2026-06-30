import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type {
  ItemVenda,
  Participante,
  Venda,
  VendaInsert,
  VendaUpdate,
} from '@rhub/shared';

const uuidSchema = z.string().uuid();

const participanteSchema = z.object({
  nome: z.string().trim().min(1, 'Nome do participante é obrigatório').max(255),
  email: z.string().trim().email('Email inválido').optional().or(z.literal('')),
  cargo_setor: z.string().trim().max(255).optional().or(z.literal('')),
});

const itemVendaSchema = z.object({
  oferta_id: uuidSchema,
  entrega_id: uuidSchema,
  valor: z.number().nonnegative(),
  quantidade: z.number().int().positive().default(1),
});

const vendaBaseSchema = z.object({
  cliente_id: uuidSchema,
  canal_id: uuidSchema,
  responsavel_nome: z
    .string()
    .trim()
    .min(1, 'Nome do responsável é obrigatório')
    .max(255),
  responsavel_email: z.string().trim().email('Email inválido').optional().or(z.literal('')),
  responsavel_cargo: z.string().trim().max(255).optional().or(z.literal('')),
  observacoes: z.string().trim().max(2000).optional().or(z.literal('')),
});

export const CriarVendaSchema = vendaBaseSchema.extend({
  itens: z
    .array(itemVendaSchema)
    .min(1, 'Informe ao menos uma turma/entrega para a venda'),
  participantes: z
    .array(participanteSchema)
    .min(1, 'Informe ao menos um participante para a venda'),
});

export const EditarVendaSchema = vendaBaseSchema
  .partial()
  .extend({
    itens: z.array(itemVendaSchema).optional(),
    participantes: z.array(participanteSchema).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Informe ao menos um campo para edição',
  });

export type CriarVendaInput = z.infer<typeof CriarVendaSchema>;
export type EditarVendaInput = z.infer<typeof EditarVendaSchema>;
export type ParticipanteInput = z.infer<typeof participanteSchema>;
export type ItemVendaInput = z.infer<typeof itemVendaSchema>;

export interface VendaCompleta extends Venda {
  itens: ItemVenda[];
  participantes: Participante[];
}

type VendaServiceOptions = {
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

function normalizarCampoTexto(value?: string | null) {
  if (!value) {
    return null;
  }

  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

export async function listarVendas(options: VendaServiceOptions = {}): Promise<Venda[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('venda')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Erro ao listar vendas:', error);
    throw error;
  }

  return data ?? [];
}

export async function buscarVenda(
  id: string,
  options: VendaServiceOptions = {}
): Promise<VendaCompleta | null> {
  const supabase = await getSupabaseClient(options.client);

  const { data: venda, error: vendaError } = await supabase
    .from('venda')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (vendaError) {
    console.error('Erro ao buscar venda:', vendaError);
    throw vendaError;
  }

  if (!venda) {
    return null;
  }

  const [itensResult, participantesResult] = await Promise.all([
    supabase.from('item_venda').select('*').eq('venda_id', id),
    supabase.from('participante').select('*').eq('venda_id', id),
  ]);

  if (itensResult.error) {
    console.error('Erro ao buscar itens da venda:', itensResult.error);
    throw itensResult.error;
  }

  if (participantesResult.error) {
    console.error('Erro ao buscar participantes da venda:', participantesResult.error);
    throw participantesResult.error;
  }

  return {
    ...venda,
    itens: itensResult.data ?? [],
    participantes: participantesResult.data ?? [],
  };
}

export async function criarVenda(
  input: CriarVendaInput,
  options: VendaServiceOptions = {}
): Promise<VendaCompleta> {
  const validated = CriarVendaSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);

  const payload: VendaInsert = {
    cliente_id: validated.cliente_id,
    canal_id: validated.canal_id ?? null,
    responsavel_nome: normalizarCampoTexto(validated.responsavel_nome),
    responsavel_email: normalizarCampoTexto(validated.responsavel_email),
    responsavel_cargo: normalizarCampoTexto(validated.responsavel_cargo),
    observacoes: normalizarCampoTexto(validated.observacoes),
  };

  const { data: venda, error: vendaError } = await supabase
    .from('venda')
    .insert([payload])
    .select()
    .single();

  if (vendaError) {
    console.error('Erro ao criar venda:', vendaError);
    throw vendaError;
  }

  if (validated.itens.length > 0) {
    const itensPayload = validated.itens.map((item) => ({
      venda_id: venda.id,
      oferta_id: item.oferta_id,
      entrega_id: item.entrega_id ?? null,
      valor: item.valor,
      quantidade: item.quantidade,
    }));

    const { error: itensError } = await supabase.from('item_venda').insert(itensPayload);
    if (itensError) {
      console.error('Erro ao criar itens da venda:', itensError);
      throw itensError;
    }
  }

  if (validated.participantes.length > 0) {
    const participantesPayload = validated.participantes.map((participante) => ({
      venda_id: venda.id,
      nome: participante.nome,
      email: normalizarCampoTexto(participante.email),
      cargo_setor: normalizarCampoTexto(participante.cargo_setor),
    }));

    const { error: participantesError } = await supabase
      .from('participante')
      .insert(participantesPayload);
    if (participantesError) {
      console.error('Erro ao criar participantes da venda:', participantesError);
      throw participantesError;
    }
  }

  const vendaCompleta = await buscarVenda(venda.id, { client: supabase });
  if (!vendaCompleta) {
    throw new Error('Venda criada não pôde ser recarregada.');
  }

  return vendaCompleta;
}

export async function editarVenda(
  id: string,
  input: EditarVendaInput,
  options: VendaServiceOptions = {}
): Promise<VendaCompleta> {
  const validated = EditarVendaSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);

  const payload: VendaUpdate = {};
  if (validated.cliente_id) {
    payload.cliente_id = validated.cliente_id;
  }
  if (validated.canal_id !== undefined) {
    payload.canal_id = validated.canal_id ?? null;
  }
  if (validated.responsavel_nome !== undefined) {
    payload.responsavel_nome = normalizarCampoTexto(validated.responsavel_nome);
  }
  if (validated.responsavel_email !== undefined) {
    payload.responsavel_email = normalizarCampoTexto(validated.responsavel_email);
  }
  if (validated.responsavel_cargo !== undefined) {
    payload.responsavel_cargo = normalizarCampoTexto(validated.responsavel_cargo);
  }
  if (validated.observacoes !== undefined) {
    payload.observacoes = normalizarCampoTexto(validated.observacoes);
  }

  const { error: vendaError } = await supabase.from('venda').update(payload).eq('id', id);
  if (vendaError) {
    console.error('Erro ao editar venda:', vendaError);
    throw vendaError;
  }

  if (validated.itens) {
    const { error: deleteItensError } = await supabase.from('item_venda').delete().eq('venda_id', id);
    if (deleteItensError) {
      console.error('Erro ao substituir itens da venda:', deleteItensError);
      throw deleteItensError;
    }

    if (validated.itens.length > 0) {
      const itensPayload = validated.itens.map((item) => ({
        venda_id: id,
        oferta_id: item.oferta_id,
        entrega_id: item.entrega_id ?? null,
        valor: item.valor,
        quantidade: item.quantidade,
      }));

      const { error: itensError } = await supabase.from('item_venda').insert(itensPayload);
      if (itensError) {
        console.error('Erro ao recriar itens da venda:', itensError);
        throw itensError;
      }
    }
  }

  if (validated.participantes) {
    const { error: deleteParticipantesError } = await supabase
      .from('participante')
      .delete()
      .eq('venda_id', id);
    if (deleteParticipantesError) {
      console.error('Erro ao substituir participantes da venda:', deleteParticipantesError);
      throw deleteParticipantesError;
    }

    if (validated.participantes.length > 0) {
      const participantesPayload = validated.participantes.map((participante) => ({
        venda_id: id,
        nome: participante.nome,
        email: normalizarCampoTexto(participante.email),
        cargo_setor: normalizarCampoTexto(participante.cargo_setor),
      }));

      const { error: participantesError } = await supabase
        .from('participante')
        .insert(participantesPayload);
      if (participantesError) {
        console.error('Erro ao recriar participantes da venda:', participantesError);
        throw participantesError;
      }
    }
  }

  const vendaCompleta = await buscarVenda(id, { client: supabase });
  if (!vendaCompleta) {
    throw new Error('Venda atualizada não pôde ser recarregada.');
  }

  return vendaCompleta;
}

export async function removerVenda(
  id: string,
  options: VendaServiceOptions = {}
): Promise<void> {
  const supabase = await getSupabaseClient(options.client);
  const { error } = await supabase.from('venda').delete().eq('id', id);

  if (error) {
    console.error('Erro ao remover venda:', error);
    throw error;
  }
}
