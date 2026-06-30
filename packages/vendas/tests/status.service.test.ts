import { describe, expect, it } from 'vitest';
import {
  avancarStatusVenda,
  AvancarStatusVendaSchema,
} from '../src/status.service';

function createStatusClient({
  natureza = 'publico',
  statusInicial = 'Proposta',
  transicoes = [],
}: {
  natureza?: 'publico' | 'privado';
  statusInicial?: 'Proposta' | 'Empenhado' | 'Realizado' | 'NFEmitida' | 'Liquidado' | 'Pago';
  transicoes?: Array<{
    de_status: string;
    para_status: string;
    natureza: 'publico' | 'privado' | null;
  }>;
}) {
  const venda = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    status: statusInicial,
    cliente_id: '123e4567-e89b-12d3-a456-426614174001',
    data_proposta: '2026-06-29',
    nota_fiscal: null,
    responsavel_nome: 'Maria Gestora',
    responsavel_email: null,
    responsavel_cargo: null,
    canal_id: '123e4567-e89b-12d3-a456-426614174002',
    observacoes: null,
    created_at: '2026-06-29T00:00:00.000Z',
    updated_at: '2026-06-29T00:00:00.000Z',
  };
  const historico: Array<Record<string, unknown>> = [];

  return {
    historico,
    from(table: string) {
      if (table === 'venda') {
        return {
          select() {
            return {
              eq(_column: string, value: string) {
                return {
                  single: async () => ({
                    data: value === venda.id ? venda : null,
                    error: null,
                  }),
                };
              },
            };
          },
          update(payload: Record<string, unknown>) {
            return {
              eq(_column: string, value: string) {
                if (value === venda.id && typeof payload.status === 'string') {
                  venda.status = payload.status as typeof venda.status;
                }

                return Promise.resolve({ error: null });
              },
            };
          },
        };
      }

      if (table === 'cliente') {
        return {
          select() {
            return {
              eq() {
                return {
                  single: async () => ({
                    data: { natureza },
                    error: null,
                  }),
                };
              },
            };
          },
        };
      }

      if (table === 'transicao_permitida') {
        return {
          select() {
            return {
              eq(column: string, value: string) {
                const current =
                  column === 'de_status'
                    ? transicoes.filter((item) => item.de_status === value)
                    : transicoes.filter((item) => item.para_status === value);

                return {
                  eq(nextColumn: string, nextValue: string) {
                    const filtered = current.filter((item) => item[nextColumn as 'para_status'] === nextValue);
                    return Promise.resolve({ data: filtered, error: null });
                  },
                };
              },
            };
          },
        };
      }

      if (table === 'transicao_status') {
        return {
          insert(rows: Record<string, unknown>[]) {
            historico.push(...rows);
            return Promise.resolve({ error: null });
          },
        };
      }

      throw new Error(`Unsupported table: ${table}`);
    },
  };
}

describe('status.service schema', () => {
  it('aceita uma transição de status válida', () => {
    const parsed = AvancarStatusVendaSchema.parse({
      venda_id: '123e4567-e89b-12d3-a456-426614174000',
      para_status: 'Empenhado',
    });

    expect(parsed.para_status).toBe('Empenhado');
  });
});

describe('avancarStatusVenda', () => {
  it('permite fluxo publico completo conforme tabela de transicoes', async () => {
    const client = createStatusClient({
      natureza: 'publico',
      statusInicial: 'Proposta',
      transicoes: [
        { de_status: 'Proposta', para_status: 'Empenhado', natureza: 'publico' },
      ],
    });

    const venda = await avancarStatusVenda(
      {
        venda_id: '123e4567-e89b-12d3-a456-426614174000',
        para_status: 'Empenhado',
      },
      { client: client as never }
    );

    expect(venda.status).toBe('Empenhado');
    expect(client.historico).toHaveLength(1);
    expect(client.historico[0]?.para_status).toBe('Empenhado');
  });

  it('permite caminho privado curto de Proposta para Pago', async () => {
    const client = createStatusClient({
      natureza: 'privado',
      statusInicial: 'Proposta',
      transicoes: [
        { de_status: 'Proposta', para_status: 'Pago', natureza: 'privado' },
      ],
    });

    const venda = await avancarStatusVenda(
      {
        venda_id: '123e4567-e89b-12d3-a456-426614174000',
        para_status: 'Pago',
      },
      { client: client as never }
    );

    expect(venda.status).toBe('Pago');
  });

  it('bloqueia transicao invalida fora do ciclo permitido', async () => {
    const client = createStatusClient({
      natureza: 'publico',
      statusInicial: 'Proposta',
      transicoes: [],
    });

    await expect(
      avancarStatusVenda(
        {
          venda_id: '123e4567-e89b-12d3-a456-426614174000',
          para_status: 'Liquidado',
        },
        { client: client as never }
      )
    ).rejects.toThrow('Transição inválida de Proposta para Liquidado.');
  });
});
