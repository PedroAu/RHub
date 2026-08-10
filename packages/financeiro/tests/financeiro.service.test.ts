import { describe, expect, it } from 'vitest';
import {
  CriarCustoDiretoSchema,
  CriarDespesaNaoDiretaSchema,
  calcularLucroLiquidoRateado,
  EditarDespesaNaoDiretaSchema,
  LucroLiquidoCursoRateadoSchema,
  LucroPorCanalSchema,
  LucroPorCursoSchema,
  MargemEntregaSchema,
  PrevisaoFaturamentoSchema,
  ReceitaConsolidadaSchema,
} from '../src/financeiro.service';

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
    expect(() => EditarDespesaNaoDiretaSchema.parse({})).toThrow(
      'Informe ao menos um campo para edição'
    );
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
      ],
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
      ],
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
