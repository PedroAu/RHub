import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  excluirEntrega: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: mocks.revalidatePath,
}));

vi.mock('@rhub/catalogo', async (importOriginal) => {
  const original = await importOriginal<typeof import('@rhub/catalogo')>();

  return {
    ...original,
    excluirEntrega: mocks.excluirEntrega,
  };
});

import { ExclusaoEntregaError } from '@rhub/catalogo';
import { excluirEntregaAction } from './actions';

const ENTREGA_ID = '550e8400-e29b-41d4-a716-446655440000';

describe('excluirEntregaAction', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('revalida turmas e cronograma depois da exclusão', async () => {
    mocks.excluirEntrega.mockResolvedValue(undefined);

    await expect(excluirEntregaAction(ENTREGA_ID)).resolves.toEqual({
      ok: true,
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/catalogo/turmas');
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/cronograma');
  });

  it('retorna mensagem segura e não revalida quando a turma está em uso', async () => {
    mocks.excluirEntrega.mockRejectedValue(
      new ExclusaoEntregaError(
        'possui_vinculos',
        'Esta turma possui vendas ou custos vinculados e foi preservada.'
      )
    );

    await expect(excluirEntregaAction(ENTREGA_ID)).resolves.toEqual({
      ok: false,
      error: 'Esta turma possui vendas ou custos vinculados e foi preservada.',
    });
    expect(mocks.revalidatePath).not.toHaveBeenCalled();
  });
});
