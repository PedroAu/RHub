import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type {
  Cliente,
  ClienteEndereco,
  ClienteInsert,
  ClienteUpdate,
  NaturezaCliente,
  TipoPessoa,
} from '@rhub/shared';

export const TipoPessoaEnum = z.enum(['PJ', 'PF']);
export const NaturezaClienteEnum = z.enum(['publico', 'privado']);

const documentoBase = z
  .string()
  .trim()
  .min(1, 'Documento é obrigatório')
  .transform(normalizarDocumentoCliente);

const optionalText = z
  .string()
  .trim()
  .max(255)
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

const optionalPhone = z
  .string()
  .trim()
  .max(40)
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

const optionalEmail = z
  .union([z.string().trim().email('Email inválido'), z.literal('')])
  .optional()
  .transform((value) => (value && value.length > 0 ? value : null));

export const ClienteEnderecoSchema = z
  .object({
    cep: z.string().trim().max(16).optional(),
    logradouro: z.string().trim().max(255).optional(),
    numero: z.string().trim().max(32).optional(),
    complemento: z.string().trim().max(255).optional(),
    bairro: z.string().trim().max(255).optional(),
    cidade: z.string().trim().max(255).optional(),
    estado: z.string().trim().max(32).optional(),
  })
  .transform((value) => limparEndereco(value));

const ClienteSchemaBase = z.object({
  tipo_pessoa: TipoPessoaEnum.default('PJ'),
  documento: documentoBase,
  razao_social_ou_nome: z.string().trim().min(1, 'Razão social ou nome é obrigatório').max(255),
  inscricao_estadual: optionalText,
  natureza: NaturezaClienteEnum,
  email: optionalEmail,
  telefone: optionalPhone,
  endereco: ClienteEnderecoSchema.default({}),
});

type ClienteSchemaBaseOutput = z.infer<typeof ClienteSchemaBase>;
type EditarClienteSchemaOutput = Partial<ClienteSchemaBaseOutput>;

export const CriarClienteSchema = ClienteSchemaBase.superRefine(validarDocumentoPorTipoPessoa);

export const EditarClienteSchema = ClienteSchemaBase.partial()
  .superRefine(validarDocumentoParcial)
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Informe ao menos um campo para edição',
  });

export const PesquisarClienteSchema = z.object({
  busca: z.string().trim().max(255).optional(),
});

export type CriarClienteInput = z.infer<typeof CriarClienteSchema>;
export type EditarClienteInput = z.infer<typeof EditarClienteSchema>;
export type PesquisarClienteInput = z.infer<typeof PesquisarClienteSchema>;

export class ClienteComVendasVinculadasError extends Error {
  constructor() {
    super('Este cliente possui vendas vinculadas e não pode ser removido do cadastro.');
    this.name = 'ClienteComVendasVinculadasError';
  }
}

type ClienteServiceOptions = {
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

export function normalizarDocumentoCliente(documento: string) {
  return documento.replace(/\D/g, '');
}

export function documentoValidoParaTipoPessoa(
  tipoPessoa: TipoPessoa,
  documento: string
) {
  const normalized = normalizarDocumentoCliente(documento);
  return tipoPessoa === 'PJ' ? normalized.length === 14 : normalized.length === 11;
}

export function assertClientePodeSerRemovido(totalVendas: number) {
  if (totalVendas > 0) {
    throw new ClienteComVendasVinculadasError();
  }
}

export async function listarClientes(
  filters: PesquisarClienteInput = {},
  options: ClienteServiceOptions = {}
): Promise<Cliente[]> {
  const validated = PesquisarClienteSchema.parse(filters);
  const supabase = await getSupabaseClient(options.client);
  let query = supabase.from('cliente').select('*');

  const busca = validated.busca?.trim();
  if (busca) {
    const documento = normalizarDocumentoCliente(busca);
    const clauses = [`razao_social_ou_nome.ilike.%${escapePostgrest(busca)}%`];

    if (documento.length > 0) {
      clauses.push(`documento.like.%${documento}%`);
    }

    query = query.or(clauses.join(','));
  }

  const { data, error } = await query.order('razao_social_ou_nome', {
    ascending: true,
  });

  if (error) {
    console.error('Erro ao listar clientes:', error);
    throw error;
  }

  return data ?? [];
}

export async function buscarCliente(
  id: string,
  options: ClienteServiceOptions = {}
): Promise<Cliente | null> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('cliente')
    .select('*')
    .eq('id', id)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error('Erro ao buscar cliente:', error);
    throw error;
  }

  return data ?? null;
}

export async function criarCliente(
  input: CriarClienteInput,
  options: ClienteServiceOptions = {}
): Promise<Cliente> {
  const validated = CriarClienteSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);

  const payload: ClienteInsert = {
    ...validated,
    documento: normalizarDocumentoCliente(validated.documento),
  };

  const { data, error } = await supabase
    .from('cliente')
    .insert([payload])
    .select()
    .single();

  if (error) {
    console.error('Erro ao criar cliente:', error);
    throw error;
  }

  return data;
}

export async function editarCliente(
  id: string,
  input: EditarClienteInput,
  options: ClienteServiceOptions = {}
): Promise<Cliente> {
  const validated = EditarClienteSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);

  const payload: ClienteUpdate = {
    ...validated,
    documento: validated.documento ? normalizarDocumentoCliente(validated.documento) : undefined,
  };

  const { data, error } = await supabase
    .from('cliente')
    .update(payload)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Erro ao editar cliente:', error);
    throw error;
  }

  return data;
}

export async function removerCliente(
  id: string,
  options: ClienteServiceOptions = {}
): Promise<void> {
  const supabase = await getSupabaseClient(options.client);
  const { count, error: countError } = await supabase
    .from('venda')
    .select('id', { count: 'exact', head: true })
    .eq('cliente_id', id);

  if (countError) {
    console.error('Erro ao validar vínculos do cliente:', countError);
    throw countError;
  }

  assertClientePodeSerRemovido(count ?? 0);

  const { error } = await supabase.from('cliente').delete().eq('id', id);

  if (error) {
    console.error('Erro ao remover cliente:', error);
    throw error;
  }
}

function validarDocumentoPorTipoPessoa(
  value: ClienteSchemaBaseOutput,
  ctx: z.RefinementCtx
) {
  if (!documentoValidoParaTipoPessoa(value.tipo_pessoa, value.documento)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        value.tipo_pessoa === 'PJ'
          ? 'CNPJ deve conter 14 dígitos'
          : 'CPF deve conter 11 dígitos',
      path: ['documento'],
    });
  }
}

function validarDocumentoParcial(
  value: EditarClienteSchemaOutput,
  ctx: z.RefinementCtx
) {
  if (!value.documento) {
    return;
  }

  const tipoPessoa = value.tipo_pessoa ?? 'PJ';
  if (!documentoValidoParaTipoPessoa(tipoPessoa, value.documento)) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      message:
        tipoPessoa === 'PJ'
          ? 'CNPJ deve conter 14 dígitos'
          : 'CPF deve conter 11 dígitos',
      path: ['documento'],
    });
  }
}

function limparEndereco(input: Record<string, string | undefined>): ClienteEndereco {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value && value.trim().length > 0)
  ) as ClienteEndereco;
}

function escapePostgrest(value: string) {
  return value.replace(/[,%()]/g, ' ');
}
