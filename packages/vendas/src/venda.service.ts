import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type {
  ItemVenda,
  Participante,
  Venda,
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
    itens: z
      .array(itemVendaSchema)
      .min(1, 'Informe ao menos uma turma/entrega para a venda')
      .optional(),
    participantes: z
      .array(participanteSchema)
      .min(1, 'Informe ao menos um participante para a venda')
      .optional(),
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

  const payload = {
    cliente_id: validated.cliente_id,
    canal_id: validated.canal_id,
    responsavel_nome: normalizarCampoTexto(validated.responsavel_nome),
    responsavel_email: normalizarCampoTexto(validated.responsavel_email),
    responsavel_cargo: normalizarCampoTexto(validated.responsavel_cargo),
    observacoes: normalizarCampoTexto(validated.observacoes),
  };

  const itensPayload = validated.itens.map((item) => ({
    oferta_id: item.oferta_id,
    entrega_id: item.entrega_id,
    valor: item.valor,
    quantidade: item.quantidade,
  }));

  const participantesPayload = validated.participantes.map((participante) => ({
    nome: participante.nome,
    email: normalizarCampoTexto(participante.email),
    cargo_setor: normalizarCampoTexto(participante.cargo_setor),
  }));

  const { data: vendaId, error: vendaError } = await supabase.rpc(
    'criar_venda_com_detalhes',
    {
      p_venda: payload,
      p_itens: itensPayload,
      p_participantes: participantesPayload,
    }
  );

  if (vendaError) {
    throw vendaError;
  }

  const parsedVendaId = uuidSchema.parse(vendaId);
  const vendaCompleta = await buscarVenda(parsedVendaId, { client: supabase });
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

  const payload: Record<string, string | null> = {};
  if (validated.cliente_id) {
    payload.cliente_id = validated.cliente_id;
  }
  if (validated.canal_id !== undefined) {
    payload.canal_id = validated.canal_id;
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

  const itensPayload = validated.itens
    ? validated.itens.map((item) => ({
        oferta_id: item.oferta_id,
        entrega_id: item.entrega_id,
        valor: item.valor,
        quantidade: item.quantidade,
      }))
    : null;

  const participantesPayload = validated.participantes
    ? validated.participantes.map((participante) => ({
        nome: participante.nome,
        email: normalizarCampoTexto(participante.email),
        cargo_setor: normalizarCampoTexto(participante.cargo_setor),
      }))
    : null;

  const { error: vendaError } = await supabase.rpc('editar_venda_com_detalhes', {
    p_venda_id: id,
    p_venda: payload,
    p_itens: itensPayload,
    p_participantes: participantesPayload,
  });

  if (vendaError) {
    throw vendaError;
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
