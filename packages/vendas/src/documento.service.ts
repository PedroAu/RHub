import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import { cookies } from 'next/headers';
import { z } from 'zod';
import type { Documento, DocumentoInsert } from '@rhub/shared';

const tipoDocumentoSchema = z.enum(['empenho', 'contrato', 'nf']);

export const AnexarDocumentoVendaSchema = z.object({
  venda_id: z.string().uuid(),
  tipo: tipoDocumentoSchema,
});

export type AnexarDocumentoVendaInput = z.infer<typeof AnexarDocumentoVendaSchema>;

export class DocumentoCompensationError extends Error {
  readonly failures: readonly unknown[];

  constructor(failures: readonly unknown[]) {
    super('Falha ao registrar o documento e compensar o arquivo enviado.');
    this.name = 'DocumentoCompensationError';
    this.failures = failures;
  }
}

type DocumentoServiceOptions = {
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

function slugifyFilename(name: string) {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-zA-Z0-9._-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
}

export async function anexarDocumentoVenda(
  input: AnexarDocumentoVendaInput,
  file: File,
  options: DocumentoServiceOptions = {}
): Promise<Documento> {
  const validated = AnexarDocumentoVendaSchema.parse(input);
  const supabase = await getSupabaseClient(options.client);

  const bucket = 'documentos-privados';
  const storagePath = `${validated.venda_id}/${randomUUID()}-${slugifyFilename(file.name)}`;
  const fileBuffer = Buffer.from(await file.arrayBuffer());

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(storagePath, fileBuffer, {
      contentType: file.type || 'application/octet-stream',
      upsert: false,
    });

  if (uploadError) {
    console.error('Erro ao subir documento:', uploadError);
    throw uploadError;
  }

  const payload: DocumentoInsert = {
    venda_id: validated.venda_id,
    tipo: validated.tipo,
    storage_path: storagePath,
    file_size: file.size,
    file_type: file.type || null,
  };

  const { data, error } = await supabase.from('documento').insert([payload]).select().single();
  if (error) {
    const { error: compensationError } = await supabase.storage
      .from(bucket)
      .remove([storagePath]);

    if (compensationError) {
      throw new DocumentoCompensationError([error, compensationError]);
    }

    throw error;
  }

  return data;
}

export async function listarDocumentosVenda(
  vendaId: string,
  options: DocumentoServiceOptions = {}
): Promise<Documento[]> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('documento')
    .select('*')
    .eq('venda_id', vendaId)
    .order('uploaded_at', { ascending: false });

  if (error) {
    console.error('Erro ao listar documentos:', error);
    throw error;
  }

  return data ?? [];
}

export async function criarUrlDownloadDocumento(
  documentoId: string,
  options: DocumentoServiceOptions = {}
): Promise<string> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('documento')
    .select('storage_path')
    .eq('id', documentoId)
    .single();

  if (error) {
    console.error('Erro ao carregar documento:', error);
    throw error;
  }

  const { data: signed, error: signedError } = await supabase.storage
    .from('documentos-privados')
    .createSignedUrl(data.storage_path, 60 * 10);

  if (signedError) {
    console.error('Erro ao gerar URL assinada do documento:', signedError);
    throw signedError;
  }

  return signed.signedUrl;
}

export async function removerDocumentoVenda(
  documentoId: string,
  options: DocumentoServiceOptions = {}
): Promise<void> {
  const supabase = await getSupabaseClient(options.client);
  const { data, error } = await supabase
    .from('documento')
    .select('storage_path')
    .eq('id', documentoId)
    .single();

  if (error) {
    console.error('Erro ao localizar documento para exclusão:', error);
    throw error;
  }

  const { error: storageError } = await supabase.storage
    .from('documentos-privados')
    .remove([data.storage_path]);

  if (storageError) {
    console.error('Erro ao remover arquivo do storage:', storageError);
    throw storageError;
  }

  const { error: deleteError } = await supabase.from('documento').delete().eq('id', documentoId);
  if (deleteError) {
    console.error('Erro ao remover metadado do documento:', deleteError);
    throw deleteError;
  }
}
