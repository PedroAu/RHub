'use server';

import { revalidatePath } from 'next/cache';
import { criarOferta, editarOferta, inativarOferta } from '@rhub/catalogo';
import type { CriarOfertaInput, EditarOfertaInput } from '@rhub/catalogo';

export async function criarOfertaAction(input: Omit<CriarOfertaInput, 'ativo'>) {
  await criarOferta({ ...input, ativo: true });
  revalidatePath('/catalogo');
}

export async function editarOfertaAction(ofertaId: string, input: EditarOfertaInput) {
  await editarOferta(ofertaId, input);
  revalidatePath('/catalogo');
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}

export async function inativarOfertaAction(ofertaId: string) {
  await inativarOferta(ofertaId);
  revalidatePath('/catalogo');
  revalidatePath(`/catalogo/ofertas/${ofertaId}`);
}
