import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  createServerClient: vi.fn(),
  cookies: vi.fn(async () => ({
    getAll: () => [],
    set: vi.fn(),
  })),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: mocks.createServerClient,
}));

vi.mock('next/headers', () => ({
  cookies: mocks.cookies,
}));

import {
  EntregaIdSchema,
  ExclusaoEntregaError,
  excluirEntrega,
} from './entrega.service';

const ENTREGA_ID = '550e8400-e29b-41d4-a716-446655440000';

function createSupabaseMock({
  vendas = 0,
  custos = 0,
  erroVendas = null,
  erroCustos = null,
  erroExclusao = null,
}: {
  vendas?: number;
  custos?: number;
  erroVendas?: { message: string } | null;
  erroCustos?: { message: string } | null;
  erroExclusao?: { code?: string; message: string } | null;
} = {}) {
  const deleteMock = vi.fn(() => ({
    eq: vi.fn(() => ({
      select: vi.fn(() => ({
        single: vi.fn(async () => ({
          data: { id: ENTREGA_ID },
          error: erroExclusao,
        })),
      })),
    })),
  }));

  const client = {
    from(table: string) {
      if (table === 'entrega') {
        return { delete: deleteMock };
      }

      if (table === 'item_venda' || table === 'custo_direto') {
        const count = table === 'item_venda' ? vendas : custos;
        const error = table === 'item_venda' ? erroVendas : erroCustos;

        return {
          select: vi.fn(() => ({
            eq: vi.fn(async () => ({ count, error })),
          })),
        };
      }

      throw new Error(`Tabela inesperada no teste: ${table}`);
    },
  };

  return { client, deleteMock };
}

describe('excluirEntrega', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('valida o identificador antes de consultar o banco', async () => {
    expect(EntregaIdSchema.safeParse('turma-invalida').success).toBe(false);

    await expect(excluirEntrega('turma-invalida')).rejects.toThrow(
      'ID da turma inválido'
    );
    expect(mocks.createServerClient).not.toHaveBeenCalled();
  });

  it('exclui uma turma sem vendas ou custos vinculados', async () => {
    const { client, deleteMock } = createSupabaseMock();
    mocks.createServerClient.mockReturnValue(client);

    await expect(excluirEntrega(ENTREGA_ID)).resolves.toBeUndefined();
    expect(deleteMock).toHaveBeenCalledOnce();
  });

  it('preserva a turma quando há vínculos de venda ou custo', async () => {
    const { client, deleteMock } = createSupabaseMock({ vendas: 1, custos: 2 });
    mocks.createServerClient.mockReturnValue(client);

    await expect(excluirEntrega(ENTREGA_ID)).rejects.toMatchObject({
      motivo: 'possui_vinculos',
      message: expect.stringContaining('foi preservada'),
    });
    expect(deleteMock).not.toHaveBeenCalled();
  });

  it('cancela a exclusão quando não consegue comprovar a ausência de vínculos', async () => {
    const { client, deleteMock } = createSupabaseMock({
      erroCustos: { message: 'RLS indisponível' },
    });
    mocks.createServerClient.mockReturnValue(client);

    await expect(excluirEntrega(ENTREGA_ID)).rejects.toBeInstanceOf(
      ExclusaoEntregaError
    );
    expect(deleteMock).not.toHaveBeenCalled();
  });
});
