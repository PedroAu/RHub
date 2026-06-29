'use server';

import { revalidatePath } from 'next/cache';
import {
  anexarDocumentoVenda,
  criarUrlDownloadDocumento,
  avancarStatusVenda,
  atualizarNotaFiscalVenda,
  criarPagamento,
  criarVenda,
  type AtualizarNotaFiscalVendaInput,
  type AnexarDocumentoVendaInput,
  type AvancarStatusVendaInput,
  type CriarPagamentoInput,
  type CriarVendaInput,
} from '@rhub/vendas';

export async function criarVendaAction(input: CriarVendaInput) {
  await criarVenda(input);
  revalidatePath('/vendas');
}

export async function criarPagamentoAction(input: CriarPagamentoInput) {
  await criarPagamento(input);
  revalidatePath('/vendas');
}

export async function avancarStatusVendaAction(input: AvancarStatusVendaInput) {
  await avancarStatusVenda(input);
  revalidatePath('/vendas');
}

export async function atualizarNotaFiscalVendaAction(formData: FormData) {
  const venda_id = String(formData.get('venda_id') ?? '');
  const numero = String(formData.get('numero') ?? '');
  const data = String(formData.get('data') ?? '');
  const valor = Number(formData.get('valor') ?? 0);
  const status = String(formData.get('status') ?? '');

  await atualizarNotaFiscalVenda({
    venda_id,
    nota_fiscal: { numero, data, valor, status },
  } satisfies AtualizarNotaFiscalVendaInput);
  revalidatePath('/vendas');
}

export async function anexarDocumentoVendaAction(formData: FormData) {
  const venda_id = String(formData.get('venda_id') ?? '');
  const tipo = String(formData.get('tipo') ?? '');
  const file = formData.get('file');

  if (!(file instanceof File)) {
    throw new Error('Arquivo inválido.');
  }

  await anexarDocumentoVenda(
    {
      venda_id,
      tipo: tipo as AnexarDocumentoVendaInput['tipo'],
    },
    file
  );

  revalidatePath('/vendas');
}

export async function obterUrlDocumentoAction(documentoId: string) {
  return criarUrlDownloadDocumento(documentoId);
}
