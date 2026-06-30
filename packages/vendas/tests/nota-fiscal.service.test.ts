import { describe, expect, it } from 'vitest';
import {
  atualizarNotaFiscalVenda,
  AtualizarNotaFiscalVendaSchema,
  NotaFiscalVendaSchema,
} from '../src/nota-fiscal.service';

function createMockSupabase() {
  const venda = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    nota_fiscal: null,
    cliente_id: '123e4567-e89b-12d3-a456-426614174001',
    canal_id: null,
    responsavel_nome: 'Maria Gestora',
    responsavel_email: null,
    responsavel_cargo: null,
    status: 'NFEmitida',
    data_proposta: '2026-06-29',
    observacoes: null,
    created_at: '2026-06-29T00:00:00.000Z',
    updated_at: '2026-06-29T00:00:00.000Z',
  };

  return {
    from(table: string) {
      if (table !== 'venda') {
        throw new Error(`Unsupported table: ${table}`);
      }

      return {
        update(payload: Record<string, unknown>) {
          venda.nota_fiscal = payload.nota_fiscal as typeof venda.nota_fiscal;
          return {
            eq() {
              return {
                select() {
                  return {
                    single: async () => ({ data: venda, error: null }),
                  };
                },
              };
            },
          };
        },
      };
    },
  };
}

describe('nota fiscal service schemas', () => {
  it('valida o contrato mínimo da NF', () => {
    const parsed = NotaFiscalVendaSchema.parse({
      numero: 'NF-123',
      data: '2026-07-01',
      valor: 1500,
      status: 'registrada',
    });

    expect(parsed.numero).toBe('NF-123');
    expect(parsed.status).toBe('registrada');
  });

  it('exige venda_id e nota_fiscal na atualização', () => {
    expect(() => AtualizarNotaFiscalVendaSchema.parse({})).toThrow();
  });
});

describe('atualizarNotaFiscalVenda', () => {
  it('persiste numero, data, valor e status vinculados a venda', async () => {
    const venda = await atualizarNotaFiscalVenda(
      {
        venda_id: '123e4567-e89b-12d3-a456-426614174000',
        nota_fiscal: {
          numero: 'NF-123',
          data: '2026-07-01',
          valor: 1500,
          status: 'registrada',
        },
      },
      { client: createMockSupabase() as never }
    );

    expect(venda.nota_fiscal).toEqual({
      numero: 'NF-123',
      data: '2026-07-01',
      valor: 1500,
      status: 'registrada',
    });
  });
});
