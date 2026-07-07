import { describe, expect, it } from 'vitest';
import { aggregateReceita } from '../src/receita-consolidada.util';
import type { ReceitaConsolidada } from '../src/financeiro.service';

function receita(competencia: string, receitaPaga: number): ReceitaConsolidada {
  return {
    competencia,
    receita_paga: receitaPaga,
    receita_liquidada: 0,
    receita_pendente: 0,
    receita_total_prevista: receitaPaga,
  };
}

describe('aggregateReceita', () => {
  it('retorna os dados inalterados para periodo mensal', () => {
    const receitas = [receita('2026-01-01', 100), receita('2026-02-01', 200)];

    expect(aggregateReceita(receitas, 'mensal')).toEqual(receitas);
  });

  it('agrupa por trimestre somando os meses do mesmo trimestre', () => {
    const receitas = [
      receita('2026-01-15', 100), // T1
      receita('2026-02-15', 200), // T1
      receita('2026-04-15', 50), // T2
    ];

    const result = aggregateReceita(receitas, 'trimestral');

    expect(result).toEqual([
      { competencia: '2026-T2', receita_paga: 50, receita_liquidada: 0, receita_pendente: 0, receita_total_prevista: 50 },
      { competencia: '2026-T1', receita_paga: 300, receita_liquidada: 0, receita_pendente: 0, receita_total_prevista: 300 },
    ]);
  });

  it('agrupa por ano somando todos os meses do ano', () => {
    const receitas = [
      receita('2025-11-01', 10),
      receita('2026-01-01', 20),
      receita('2026-12-01', 30),
    ];

    const result = aggregateReceita(receitas, 'anual');

    expect(result).toEqual([
      { competencia: '2026', receita_paga: 50, receita_liquidada: 0, receita_pendente: 0, receita_total_prevista: 50 },
      { competencia: '2025', receita_paga: 10, receita_liquidada: 0, receita_pendente: 0, receita_total_prevista: 10 },
    ]);
  });

  it('retorna array vazio quando não há receitas', () => {
    expect(aggregateReceita([], 'trimestral')).toEqual([]);
  });

  it('soma os quatro campos de receita independentemente ao agregar', () => {
    const receitas: ReceitaConsolidada[] = [
      {
        competencia: '2026-01-01',
        receita_paga: 10,
        receita_liquidada: 5,
        receita_pendente: 3,
        receita_total_prevista: 18,
      },
      {
        competencia: '2026-02-01',
        receita_paga: 7,
        receita_liquidada: 1,
        receita_pendente: 2,
        receita_total_prevista: 10,
      },
    ];

    const [result] = aggregateReceita(receitas, 'trimestral');

    expect(result).toEqual({
      competencia: '2026-T1',
      receita_paga: 17,
      receita_liquidada: 6,
      receita_pendente: 5,
      receita_total_prevista: 28,
    });
  });
});
