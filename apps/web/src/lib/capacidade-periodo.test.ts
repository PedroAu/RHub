import { describe, expect, it } from 'vitest';
import { normalizarPeriodoCapacidade } from './capacidade-periodo';

const NOW = new Date('2035-02-10T12:00:00Z');

describe('normalizarPeriodoCapacidade', () => {
  it('preserva um período válido', () => {
    expect(normalizarPeriodoCapacidade({
      inicio: '2035-02-01',
      fim: '2035-02-28',
    }, NOW)).toEqual({ inicio: '2035-02-01', fim: '2035-02-28' });
  });

  it.each([
    { inicio: '2035-02-31', fim: '2035-03-02' },
    { inicio: '2035-03-02', fim: '2035-02-01' },
    { inicio: '2035-01-01', fim: '2036-01-03' },
  ])('retorna o mês atual para período inválido: %o', (params) => {
    expect(normalizarPeriodoCapacidade(params, NOW)).toEqual({
      inicio: '2035-02-01',
      fim: '2035-02-28',
    });
  });
});
