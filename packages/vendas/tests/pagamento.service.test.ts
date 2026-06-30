import { describe, expect, it } from 'vitest';
import {
  criarPagamento,
  CriarPagamentoSchema,
  EditarPagamentoSchema,
} from '../src/pagamento.service';

function createMockSupabase() {
  let nextId = 1;

  return {
    from(table: string) {
      if (table !== 'pagamento') {
        throw new Error(`Unsupported table: ${table}`);
      }

      return {
        insert(payload: Record<string, unknown>[] | Record<string, unknown>) {
          const row = (Array.isArray(payload) ? payload[0] : payload) as Record<string, unknown>;
          const created = {
            id: `pagamento-${nextId++}`,
            created_at: '2026-06-29T00:00:00.000Z',
            updated_at: '2026-06-29T00:00:00.000Z',
            ...row,
          };

          return {
            select() {
              return {
                single: async () => ({ data: created, error: null }),
              };
            },
          };
        },
      };
    },
  };
}

describe('pagamento.service schemas', () => {
  it('valida formas e status do pagamento', () => {
    const parsed = CriarPagamentoSchema.parse({
      venda_id: '123e4567-e89b-12d3-a456-426614174000',
      forma: 'boleto',
      valor: 1000,
      vencimento: '2026-07-01',
    });

    expect(parsed.forma).toBe('boleto');
    expect(parsed.status).toBe('pendente');
    expect(parsed.parcela_num).toBe(1);
  });

  it('rejeita pagamento sem vencimento', () => {
    expect(() =>
      CriarPagamentoSchema.parse({
        venda_id: '123e4567-e89b-12d3-a456-426614174000',
        forma: 'boleto',
        valor: 1000,
        vencimento: '',
      })
    ).toThrow('Vencimento é obrigatório');
  });

  it('exige ao menos um campo na edição', () => {
    expect(() => EditarPagamentoSchema.parse({})).toThrow(
      'Informe ao menos um campo para edição'
    );
  });
});

describe('criarPagamento', () => {
  it('persiste forma, vencimento e status vinculados a venda', async () => {
    const pagamento = await criarPagamento(
      {
        venda_id: '123e4567-e89b-12d3-a456-426614174000',
        forma: 'empenho',
        valor: 2500,
        vencimento: '2026-07-15',
        status: 'liquidado',
        parcela_num: 2,
      },
      { client: createMockSupabase() as never }
    );

    expect(pagamento.venda_id).toBe('123e4567-e89b-12d3-a456-426614174000');
    expect(pagamento.forma).toBe('empenho');
    expect(pagamento.vencimento).toBe('2026-07-15');
    expect(pagamento.status).toBe('liquidado');
    expect(pagamento.parcela_num).toBe(2);
  });
});
