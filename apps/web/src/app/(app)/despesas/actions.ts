'use server';

import { revalidatePath } from 'next/cache';
import {
  criarCustoDireto,
  criarDespesaNaoDireta,
  type CriarCustoDiretoInput,
  type CriarDespesaNaoDiretaInput,
} from '@rhub/financeiro';

export async function criarCustoDiretoAction(input: CriarCustoDiretoInput) {
  await criarCustoDireto(input);
  revalidatePath('/despesas');
}

export async function criarDespesaNaoDiretaAction(input: CriarDespesaNaoDiretaInput) {
  await criarDespesaNaoDireta(input);
  revalidatePath('/despesas');
}
