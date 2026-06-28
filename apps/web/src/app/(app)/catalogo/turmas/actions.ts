'use server';

import { revalidatePath } from 'next/cache';
import { criarEntrega, editarEntrega } from '@rhub/catalogo';
import type { CriarEntregaInput, EditarEntregaInput } from '@rhub/catalogo';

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
