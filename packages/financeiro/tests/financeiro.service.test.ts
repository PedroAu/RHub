import { describe, expect, it } from 'vitest';
import {
  CriarCustoDiretoSchema,
  CriarDespesaNaoDiretaSchema,
  calcularLucroLiquidoRateado,
  criarCustoDireto,
  criarDespesaNaoDireta,
  editarCustoDireto,
  editarDespesaNaoDireta,
  excluirCustoDireto,
  excluirDespesaNaoDireta,
  EditarCustoDiretoSchema,
  EditarDespesaNaoDiretaSchema,
  LucroLiquidoCursoRateadoSchema,
  LucroPorCanalSchema,
  LucroPorCursoSchema,
  MargemEntregaSchema,
  PrevisaoFaturamentoSchema,
  ReceitaConsolidadaSchema,
} from '../src/financeiro.service';

function createFinanceInsertClient() {
  const calls: Array<{ table: string; rows: Record<string, unknown>[] }> = [];

  return {
    calls,
    client: {
      from(table: string) {
        return {
          insert(payload: Record<string, unknown>[] | Record<string, unknown>) {
            const rows = Array.isArray(payload) ? payload : [payload];
            calls.push({ table, rows });
            const created = {
              id: `00000000-0000-4000-8000-${table === 'custo_direto' ? '000000000001' : '000000000002'}`,
              created_at: '2026-07-01T00:00:00.000Z',
              updated_at: '2026-07-01T00:00:00.000Z',
              ...rows[0],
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
    },
  };
}

function createFinanceMutationClient() {
  const calls: Array<{
    operation: 'update' | 'delete';
    table: string;
    payload?: Record<string, unknown>;
    column: string;
    value: string;
  }> = [];

  return {
    calls,
    client: {
      from(table: string) {
        return {
          update(payload: Record<string, unknown>) {
            return {
              eq(column: string, value: string) {
                return {
                  select() {
                    return {
                      single: async () => {
                        calls.push({
                          operation: 'update',
                          table,
                          payload,
                          column,
                          value,
                        });
                        return {
                          data: { id: value, ...payload },
                          error: null,
                        };
                      },
                    };
                  },
                };
              },
            };
          },
          delete() {
            return {
              eq(column: string, value: string) {
                return {
                  select() {
                    return {
                      single: async () => {
                        calls.push({
                          operation: 'delete',
                          table,
                          column,
                          value,
                        });
                        return {
                          data: { id: value },
                          error: null,
                        };
                      },
                    };
                  },
                };
              },
            };
          },
        };
      },
    },
  };
}

describe('financeiro.service schemas', () => {
  it('valida custo direto', () => {
    const parsed = CriarCustoDiretoSchema.parse({
      entrega_id: '123e4567-e89b-12d3-a456-426614174000',
      categoria: 'instrutor',
      descricao: 'Instrutor principal',
      valor: 500,
      data: '2026-07-01',
    });

    expect(parsed.categoria).toBe('instrutor');
  });

  it('valida despesa não direta', () => {
    const parsed = CriarDespesaNaoDiretaSchema.parse({
      tipo: 'proporcional',
      categoria: 'marketing',
      descricao: 'Campanha',
      valor: 1200,
      competencia: '2026-07-01',
      canal_id: '123e4567-e89b-12d3-a456-426614174001',
    });

    expect(parsed.tipo).toBe('proporcional');
  });

  it('exige dados na edição da despesa', () => {
    expect(() => EditarDespesaNaoDiretaSchema.parse({})).toThrow('Informe ao menos um campo para edição');
  });

  it('exige dados na edição do custo direto', () => {
    expect(() => EditarCustoDiretoSchema.parse({})).toThrow('Informe ao menos um campo para edição');
  });

  it('valida o shape da margem por entrega', () => {
    const parsed = MargemEntregaSchema.parse({
      entrega_id: '123e4567-e89b-12d3-a456-426614174000',
      oferta_id: '123e4567-e89b-12d3-a456-426614174001',
      receita_paga: 1500,
      custos_diretos: 500,
      margem_contribuicao: 1000,
    });

    expect(parsed.margem_contribuicao).toBe(1000);
  });

  it('normaliza nulos na receita consolidada', () => {
    const parsed = ReceitaConsolidadaSchema.parse({
      competencia: '2026-07-01',
      receita_paga: null,
      receita_liquidada: 500,
      receita_pendente: null,
      receita_total_prevista: 1200,
    });

    expect(parsed.receita_paga).toBe(0);
    expect(parsed.receita_total_prevista).toBe(1200);
  });

  it('valida o shape de lucro por curso', () => {
    const parsed = LucroPorCursoSchema.parse({
      oferta_id: '123e4567-e89b-12d3-a456-426614174010',
      curso: 'Liderança',
      tipo: 'curso_aberto',
      receita_paga: 2000,
      custos_diretos: 800,
      margem_contribuicao: 1200,
    });

    expect(parsed.curso).toBe('Liderança');
  });

  it('valida o shape de lucro liquido por curso com rateio', () => {
    const parsed = LucroLiquidoCursoRateadoSchema.parse({
      oferta_id: '123e4567-e89b-12d3-a456-426614174010',
      curso: 'Liderança',
      tipo: 'curso_aberto',
      receita_paga: 2000,
      custos_diretos: 800,
      margem_contribuicao: 1200,
      overhead_rateado: 150,
      lucro_liquido: 1050,
      criterio_rateio: 'receita_paga',
    });

    expect(parsed.lucro_liquido).toBe(1050);
  });

  it('rateia overhead fixo proporcionalmente à receita paga', () => {
    const result = calcularLucroLiquidoRateado(
      [
        {
          oferta_id: '123e4567-e89b-12d3-a456-426614174010',
          curso: 'Liderança',
          tipo: 'curso_aberto',
          receita_paga: 2000,
          custos_diretos: 800,
          margem_contribuicao: 1200,
        },
        {
          oferta_id: '123e4567-e89b-12d3-a456-426614174013',
          curso: 'Excel',
          tipo: 'curso_aberto',
          receita_paga: 1000,
          custos_diretos: 400,
          margem_contribuicao: 600,
        },
      ],
      [
        {
          id: '123e4567-e89b-12d3-a456-426614174014',
          tipo: 'overhead_fixo',
          categoria: 'equipe',
          descricao: 'Equipe',
          valor: 300,
          competencia: '2026-07-01',
          canal_id: null,
          created_at: '2026-07-01T00:00:00Z',
          updated_at: '2026-07-01T00:00:00Z',
        },
      ]
    );

    expect(result.map((curso) => curso.overhead_rateado)).toEqual([200, 100]);
    expect(result.map((curso) => curso.lucro_liquido)).toEqual([1000, 500]);
    expect(result.every((curso) => curso.criterio_rateio === 'receita_paga')).toBe(true);
  });

  it('não divide por zero quando não há receita paga', () => {
    const result = calcularLucroLiquidoRateado(
      [
        {
          oferta_id: '123e4567-e89b-12d3-a456-426614174010',
          curso: 'Liderança',
          tipo: 'curso_aberto',
          receita_paga: 0,
          custos_diretos: 0,
          margem_contribuicao: 0,
        },
      ],
      [
        {
          id: '123e4567-e89b-12d3-a456-426614174014',
          tipo: 'overhead_fixo',
          categoria: 'equipe',
          descricao: 'Equipe',
          valor: 300,
          competencia: '2026-07-01',
          canal_id: null,
          created_at: '2026-07-01T00:00:00Z',
          updated_at: '2026-07-01T00:00:00Z',
        },
      ]
    );

    expect(result[0].overhead_rateado).toBe(0);
    expect(result[0].lucro_liquido).toBe(0);
  });

  it('valida o shape de lucro por canal', () => {
    const parsed = LucroPorCanalSchema.parse({
      canal_id: '123e4567-e89b-12d3-a456-426614174011',
      canal: 'WhatsApp',
      receita_paga: 2000,
      custos_proporcionais: 300,
      lucro_canal: 1700,
    });

    expect(parsed.lucro_canal).toBe(1700);
  });

  it('valida o shape de previsão de faturamento', () => {
    const parsed = PrevisaoFaturamentoSchema.parse({
      venda_id: '123e4567-e89b-12d3-a456-426614174012',
      status: 'Empenhado',
      empenhado_em: '2026-07-01T10:00:00Z',
      valor_a_receber: 900,
      data_prevista_min: '2026-07-16',
      data_prevista_max: '2026-07-31',
    });

    expect(parsed.status).toBe('Empenhado');
  });
});

describe('financeiro.service persistence behavior', () => {
  it('persiste custo direto normalizado e vinculado à entrega', async () => {
    const fake = createFinanceInsertClient();
    const created = await criarCustoDireto(
      {
        entrega_id: '123e4567-e89b-12d3-a456-426614174000',
        categoria: 'instrutor',
        descricao: '  Instrutor principal  ',
        valor: 500,
        data: '2026-07-01',
      },
      { client: fake.client as never }
    );

    expect(created.entrega_id).toBe('123e4567-e89b-12d3-a456-426614174000');
    expect(created.descricao).toBe('Instrutor principal');
    expect(fake.calls).toEqual([
      {
        table: 'custo_direto',
        rows: [
          {
            entrega_id: '123e4567-e89b-12d3-a456-426614174000',
            categoria: 'instrutor',
            descricao: 'Instrutor principal',
            valor: 500,
            data: '2026-07-01',
          },
        ],
      },
    ]);
  });

  it('persiste despesa não direta sem inventar vínculo com turma', async () => {
    const fake = createFinanceInsertClient();
    const created = await criarDespesaNaoDireta(
      {
        tipo: 'overhead_fixo',
        categoria: 'equipe',
        descricao: '  Equipe administrativa  ',
        valor: 1800,
        competencia: '2026-08-01',
        canal_id: '',
      },
      { client: fake.client as never }
    );

    expect(created.canal_id).toBeNull();
    expect(created.descricao).toBe('Equipe administrativa');
    expect(fake.calls[0]).toEqual({
      table: 'despesa_nao_direta',
      rows: [
        {
          tipo: 'overhead_fixo',
          categoria: 'equipe',
          descricao: 'Equipe administrativa',
          valor: 1800,
          competencia: '2026-08-01',
          canal_id: null,
        },
      ],
    });
  });

  it('edita custo direto com UUID validado e payload normalizado', async () => {
    const fake = createFinanceMutationClient();
    const id = '123e4567-e89b-42d3-a456-426614174020';

    const updated = await editarCustoDireto(
      id,
      { descricao: '  Material atualizado  ', valor: 275 },
      { client: fake.client as never }
    );

    expect(updated.descricao).toBe('Material atualizado');
    expect(fake.calls).toEqual([
      {
        operation: 'update',
        table: 'custo_direto',
        payload: { descricao: 'Material atualizado', valor: 275 },
        column: 'id',
        value: id,
      },
    ]);
  });

  it('edita despesa não direta permitindo remover o vínculo opcional com canal', async () => {
    const fake = createFinanceMutationClient();
    const id = '123e4567-e89b-42d3-a456-426614174021';

    const updated = await editarDespesaNaoDireta(
      id,
      { canal_id: '', descricao: '  Internet administrativa  ' },
      { client: fake.client as never }
    );

    expect(updated.canal_id).toBeNull();
    expect(fake.calls[0]).toEqual({
      operation: 'update',
      table: 'despesa_nao_direta',
      payload: { descricao: 'Internet administrativa', canal_id: null },
      column: 'id',
      value: id,
    });
  });

  it('exclui apenas o custo direto identificado', async () => {
    const fake = createFinanceMutationClient();
    const id = '123e4567-e89b-42d3-a456-426614174022';

    await excluirCustoDireto(id, { client: fake.client as never });

    expect(fake.calls).toEqual([
      {
        operation: 'delete',
        table: 'custo_direto',
        column: 'id',
        value: id,
      },
    ]);
  });

  it('exclui apenas a despesa não direta identificada e rejeita UUID inválido', async () => {
    const fake = createFinanceMutationClient();
    const id = '123e4567-e89b-42d3-a456-426614174023';

    await excluirDespesaNaoDireta(id, { client: fake.client as never });

    expect(fake.calls[0]).toEqual({
      operation: 'delete',
      table: 'despesa_nao_direta',
      column: 'id',
      value: id,
    });
    await expect(
      excluirDespesaNaoDireta('identificador-invalido', {
        client: fake.client as never,
      })
    ).rejects.toThrow();
    expect(fake.calls).toHaveLength(1);
  });
});
