import { describe, expect, it } from 'vitest';
import {
  CriarOfertaSchema,
  CriarEntregaSchema,
  normalizarBuscaCronograma,
} from '@rhub/catalogo';

describe('catalogo contracts', () => {
  it('valida a oferta com os enums esperados', () => {
    const result = CriarOfertaSchema.safeParse({
      nome: 'Lideranca Essencial',
      tipo: 'turma_aberta',
      modelo_preco: 'por_vaga',
      descricao: null,
      ativo: true,
    });

    expect(result.success).toBe(true);
  });

  it('rejeita tipo de oferta fora do contrato', () => {
    const result = CriarOfertaSchema.safeParse({
      nome: 'Curso',
      tipo: 'fase_3',
      modelo_preco: 'por_vaga',
      descricao: null,
      ativo: true,
    });

    expect(result.success).toBe(false);
  });

  it('rejeita data_fim anterior a data_inicio e aceita datas nulas', () => {
    const invalid = CriarEntregaSchema.safeParse({
      oferta_id: '550e8400-e29b-41d4-a716-446655440000',
      modalidade: 'presencial',
      data_inicio: '2026-06-10',
      data_fim: '2026-06-09',
      local: 'Sao Paulo',
    });

    const valid = CriarEntregaSchema.safeParse({
      oferta_id: '550e8400-e29b-41d4-a716-446655440000',
      modalidade: 'presencial',
      data_inicio: null,
      data_fim: null,
      local: 'Sao Paulo',
    });

    expect(invalid.success).toBe(false);
    expect(valid.success).toBe(true);
  });

  it('saneia filtros invalidos do cronograma antes da consulta', () => {
    const filtros = normalizarBuscaCronograma({
      ano: 1999,
      mes: 13,
      ofertaId: 'invalido',
    });

    expect(filtros).toEqual({
      ano: new Date().getFullYear(),
      mes: undefined,
      ofertaId: undefined,
    });
  });
});
