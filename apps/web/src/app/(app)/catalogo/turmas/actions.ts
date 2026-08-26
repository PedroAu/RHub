'use server';

import { revalidatePath } from 'next/cache';
import {
  criarEntrega,
  editarEntrega,
  excluirEntrega,
  ExclusaoEntregaError,
} from '@rhub/catalogo';
import type { CriarEntregaInput, EditarEntregaInput } from '@rhub/catalogo';
import { ZodError } from 'zod';

export async function criarEntregaAction(input: CriarEntregaInput) {
  await criarEntrega(input);
  revalidatePath('/catalogo/turmas');
  revalidatePath('/cronograma');
}

export async function editarEntregaAction(entregaId: string, input: EditarEntregaInput) {
  await editarEntrega(entregaId, input);
  revalidatePath('/catalogo/turmas');
  revalidatePath(`/catalogo/turmas/${entregaId}`);
  revalidatePath('/cronograma');
}

export type ExcluirEntregaActionResult =
  | { ok: true }
  | { ok: false; error: string };

export async function excluirEntregaAction(
  entregaId: string
): Promise<ExcluirEntregaActionResult> {
  try {
    await excluirEntrega(entregaId);
    revalidatePath('/catalogo/turmas');
    revalidatePath('/cronograma');
    return { ok: true };
  } catch (error) {
    if (error instanceof ExclusaoEntregaError) {
      return { ok: false, error: error.message };
    }

    if (error instanceof ZodError) {
      return { ok: false, error: 'Identificador de turma inválido.' };
    }

    console.error('Erro inesperado ao excluir turma:', error);
    return {
      ok: false,
      error: 'Não foi possível excluir a turma. Nenhum dado foi alterado.',
    };
  }
}
