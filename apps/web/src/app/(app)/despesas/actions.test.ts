import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  editarCustoDireto: vi.fn(),
  editarDespesaNaoDireta: vi.fn(),
  excluirCustoDireto: vi.fn(),
  excluirDespesaNaoDireta: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock('@rhub/financeiro', async (importOriginal) => {
  const original = await importOriginal<typeof import('@rhub/financeiro')>();

  return {
    ...original,
    editarCustoDireto: mocks.editarCustoDireto,
    editarDespesaNaoDireta: mocks.editarDespesaNaoDireta,
    excluirCustoDireto: mocks.excluirCustoDireto,
    excluirDespesaNaoDireta: mocks.excluirDespesaNaoDireta,
  };
});

import {
  editarCustoDiretoAction,
  editarDespesaNaoDiretaAction,
  excluirCustoDiretoAction,
  excluirDespesaNaoDiretaAction,
} from './actions';

const ID = '123e4567-e89b-42d3-a456-426614174030';

describe('ações de mutação de despesas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('revalida a página somente depois da edição bem-sucedida', async () => {
    mocks.editarCustoDireto.mockResolvedValue({ id: ID });

    await expect(editarCustoDiretoAction(ID, { valor: 450 })).resolves.toEqual({
      ok: true,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/despesas');
  });

  it('retorna erro seguro para dados inválidos sem revalidar', async () => {
    const validationError = new Error('detalhes internos do schema');
    validationError.name = 'ZodError';
    mocks.editarDespesaNaoDireta.mockRejectedValue(validationError);

    await expect(editarDespesaNaoDiretaAction(ID, { categoria: 'marketing' })).resolves.toEqual({
      ok: false,
      error: 'Os dados da despesa não direta são inválidos.',
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('não expõe erro interno quando a exclusão do custo falha', async () => {
    mocks.excluirCustoDireto.mockRejectedValue(new Error('violação interna do banco'));

    const result = await excluirCustoDiretoAction(ID);

    expect(result).toEqual({
      ok: false,
      error: 'Não foi possível excluir o custo direto. Nenhum dado foi alterado.',
    });
    expect(JSON.stringify(result)).not.toContain('violação interna');
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });

  it('revalida a página depois da exclusão da despesa não direta', async () => {
    mocks.excluirDespesaNaoDireta.mockResolvedValue(undefined);

    await expect(excluirDespesaNaoDiretaAction(ID)).resolves.toEqual({
      ok: true,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/despesas');
  });
});
