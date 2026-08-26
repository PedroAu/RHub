'use server';

import { revalidatePath } from 'next/cache';
import {
  criarCustoDireto,
  criarDespesaNaoDireta,
  editarCustoDireto,
  editarDespesaNaoDireta,
  excluirCustoDireto,
  excluirDespesaNaoDireta,
  type CriarCustoDiretoInput,
  type CriarDespesaNaoDiretaInput,
  type EditarCustoDiretoInput,
  type EditarDespesaNaoDiretaInput,
} from '@rhub/financeiro';

export async function criarCustoDiretoAction(input: CriarCustoDiretoInput) {
  await criarCustoDireto(input);
  revalidatePath('/despesas');
}

export async function criarDespesaNaoDiretaAction(input: CriarDespesaNaoDiretaInput) {
  await criarDespesaNaoDireta(input);
  revalidatePath('/despesas');
}

export type MutacaoDespesaActionResult = { ok: true } | { ok: false; error: string };

function isValidationError(error: unknown) {
  return error instanceof Error && error.name === 'ZodError';
}

function mutationFailure(
  error: unknown,
  entity: 'custo direto' | 'despesa não direta',
  operation: 'editar' | 'excluir'
): MutacaoDespesaActionResult {
  const article = entity === 'custo direto' ? 'o' : 'a';
  const possessive = entity === 'custo direto' ? 'do' : 'da';

  if (isValidationError(error)) {
    return {
      ok: false,
      error: `Os dados ${possessive} ${entity} são inválidos.`,
    };
  }

  console.error(`Erro inesperado ao ${operation} ${entity}:`, error);
  return {
    ok: false,
    error: `Não foi possível ${operation} ${article} ${entity}. Nenhum dado foi alterado.`,
  };
}

export async function editarCustoDiretoAction(
  id: string,
  input: EditarCustoDiretoInput
): Promise<MutacaoDespesaActionResult> {
  try {
    await editarCustoDireto(id, input);
    revalidatePath('/despesas');
    return { ok: true };
  } catch (error) {
    return mutationFailure(error, 'custo direto', 'editar');
  }
}

export async function excluirCustoDiretoAction(id: string): Promise<MutacaoDespesaActionResult> {
  try {
    await excluirCustoDireto(id);
    revalidatePath('/despesas');
    return { ok: true };
  } catch (error) {
    return mutationFailure(error, 'custo direto', 'excluir');
  }
}

export async function editarDespesaNaoDiretaAction(
  id: string,
  input: EditarDespesaNaoDiretaInput
): Promise<MutacaoDespesaActionResult> {
  try {
    await editarDespesaNaoDireta(id, input);
    revalidatePath('/despesas');
    return { ok: true };
  } catch (error) {
    return mutationFailure(error, 'despesa não direta', 'editar');
  }
}

export async function excluirDespesaNaoDiretaAction(id: string): Promise<MutacaoDespesaActionResult> {
  try {
    await excluirDespesaNaoDireta(id);
    revalidatePath('/despesas');
    return { ok: true };
  } catch (error) {
    return mutationFailure(error, 'despesa não direta', 'excluir');
  }
}
