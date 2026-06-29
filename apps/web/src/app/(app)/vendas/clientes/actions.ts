'use server';

import { revalidatePath } from 'next/cache';
import {
  criarCliente,
  editarCliente,
  removerCliente,
  type CriarClienteInput,
  type EditarClienteInput,
} from '@rhub/vendas';

function getErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export async function criarClienteAction(input: CriarClienteInput) {
  try {
    await criarCliente(input);
    revalidatePath('/vendas/clientes');
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Não foi possível criar o cliente.'));
  }
}

export async function editarClienteAction(clienteId: string, input: EditarClienteInput) {
  try {
    await editarCliente(clienteId, input);
    revalidatePath('/vendas/clientes');
  } catch (error) {
    throw new Error(getErrorMessage(error, 'Não foi possível atualizar o cliente.'));
  }
}

export async function removerClienteAction(clienteId: string) {
  try {
    await removerCliente(clienteId);
    revalidatePath('/vendas/clientes');
    return { ok: true as const };
  } catch (error) {
    return {
      ok: false as const,
      error: getErrorMessage(error, 'Não foi possível remover o cliente.'),
    };
  }
}
