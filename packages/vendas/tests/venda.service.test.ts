import { describe, expect, it } from 'vitest';
import { criarVenda, CriarVendaSchema, EditarVendaSchema } from '../src/venda.service';

function createMockSupabase() {
  const vendas = new Map<string, Record<string, unknown>>();
  const itens = new Map<string, Record<string, unknown>[]>();
  const participantes = new Map<string, Record<string, unknown>[]>();
  let vendaCounter = 1;

  const api = {
    from(table: string) {
      return {
        insert(payload: Record<string, unknown>[] | Record<string, unknown>) {
          const rows = Array.isArray(payload) ? payload : [payload];

          if (table === 'venda') {
            const created = rows.map((row) => {
              const id = `00000000-0000-4000-8000-${String(vendaCounter++).padStart(12, '0')}`;
              const venda = {
                id,
                status: 'Proposta',
                data_proposta: '2026-06-29',
                nota_fiscal: null,
                created_at: '2026-06-29T00:00:00.000Z',
                updated_at: '2026-06-29T00:00:00.000Z',
                ...row,
              };

              vendas.set(id, venda);
              return venda;
            });

            return {
              select() {
                return {
                  single: async () => ({ data: created[0], error: null }),
                };
              },
            };
          }

          if (table === 'item_venda') {
            for (const row of rows) {
              const vendaId = String(row.venda_id);
              const current = itens.get(vendaId) ?? [];
              current.push({
                id: `item-${current.length + 1}`,
                created_at: '2026-06-29T00:00:00.000Z',
                ...row,
              });
              itens.set(vendaId, current);
            }

            return Promise.resolve({ error: null });
          }

          if (table === 'participante') {
            for (const row of rows) {
              const vendaId = String(row.venda_id);
              const current = participantes.get(vendaId) ?? [];
              current.push({
                id: `participante-${current.length + 1}`,
                created_at: '2026-06-29T00:00:00.000Z',
                ...row,
              });
              participantes.set(vendaId, current);
            }

            return Promise.resolve({ error: null });
          }

          throw new Error(`Unsupported insert table: ${table}`);
        },
        select() {
          return {
            eq(column: string, value: string) {
              if (column !== 'venda_id' && column !== 'id') {
                throw new Error(`Unsupported eq column ${column} for ${table}`);
              }

              if (table === 'venda') {
                return {
                  maybeSingle: async () => ({
                    data: vendas.get(value) ?? null,
                    error: null,
                  }),
                };
              }

              if (table === 'item_venda') {
                return Promise.resolve({
                  data: itens.get(value) ?? [],
                  error: null,
                });
              }

              if (table === 'participante') {
                return Promise.resolve({
                  data: participantes.get(value) ?? [],
                  error: null,
                });
              }

              throw new Error(`Unsupported select table: ${table}`);
            },
          };
        },
      };
    },
  };

  return api;
}

describe('venda.service schemas', () => {
  it('aceita venda com cliente, canal, responsavel, item e participante', () => {
    const parsed = CriarVendaSchema.parse({
      cliente_id: '123e4567-e89b-12d3-a456-426614174000',
      canal_id: '123e4567-e89b-12d3-a456-426614174001',
      responsavel_nome: '  Maria Gestora  ',
      responsavel_email: '',
      responsavel_cargo: 'Coordenador',
      observacoes: ' ',
      itens: [
        {
          oferta_id: '123e4567-e89b-12d3-a456-426614174002',
          entrega_id: '123e4567-e89b-12d3-a456-426614174003',
          valor: 1500,
          quantidade: 2,
        },
      ],
      participantes: [
        {
          nome: 'Ana Participante',
          email: '',
          cargo_setor: 'RH',
        },
      ],
    });

    expect(parsed.responsavel_nome).toBe('Maria Gestora');
    expect(parsed.responsavel_email).toBe('');
    expect(parsed.responsavel_cargo).toBe('Coordenador');
    expect(parsed.observacoes).toBe('');
    expect(parsed.itens).toHaveLength(1);
    expect(parsed.participantes).toHaveLength(1);
  });

  it('exige ao menos um campo na edição', () => {
    expect(() => EditarVendaSchema.parse({})).toThrow('Informe ao menos um campo para edição');
  });

  it('rejeita cadastro sem canal, turma ou participante', () => {
    expect(() =>
      CriarVendaSchema.parse({
        cliente_id: '123e4567-e89b-12d3-a456-426614174000',
        responsavel_nome: 'Maria Gestora',
        itens: [
          {
            oferta_id: '123e4567-e89b-12d3-a456-426614174002',
            valor: 1500,
            quantidade: 1,
          },
        ],
        participantes: [],
      })
    ).toThrow();
  });
});

describe('criarVenda', () => {
  it('persiste cliente, canal, responsavel e multiplos participantes', async () => {
    const client = createMockSupabase();

    const venda = await criarVenda(
      {
        cliente_id: '123e4567-e89b-12d3-a456-426614174000',
        canal_id: '123e4567-e89b-12d3-a456-426614174001',
        responsavel_nome: '  Maria Gestora  ',
        responsavel_email: 'maria@cliente.com',
        responsavel_cargo: 'Diretoria',
        observacoes: '  ',
        itens: [
          {
            oferta_id: '123e4567-e89b-12d3-a456-426614174002',
            entrega_id: '123e4567-e89b-12d3-a456-426614174003',
            valor: 1500,
            quantidade: 2,
          },
        ],
        participantes: [
          {
            nome: 'Ana Participante',
            email: 'ana@cliente.com',
            cargo_setor: 'RH',
          },
          {
            nome: 'Bruno Participante',
            email: '',
            cargo_setor: '',
          },
        ],
      },
      { client: client as never }
    );

    expect(venda.cliente_id).toBe('123e4567-e89b-12d3-a456-426614174000');
    expect(venda.canal_id).toBe('123e4567-e89b-12d3-a456-426614174001');
    expect(venda.responsavel_nome).toBe('Maria Gestora');
    expect(venda.observacoes).toBeNull();
    expect(venda.itens).toHaveLength(1);
    expect(venda.itens[0]?.entrega_id).toBe('123e4567-e89b-12d3-a456-426614174003');
    expect(venda.participantes).toHaveLength(2);
    expect(venda.participantes[1]?.email).toBeNull();
  });
});
