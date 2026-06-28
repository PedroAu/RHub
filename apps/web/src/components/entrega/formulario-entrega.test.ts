import { describe, expect, it } from 'vitest';
import { CriarEntregaSchema } from '@rhub/catalogo';

describe('CriarEntregaSchema', () => {
  it('rejeita data_fim anterior a data_inicio', () => {
    const result = CriarEntregaSchema.safeParse({
      oferta_id: '550e8400-e29b-41d4-a716-446655440000',
      modalidade: 'presencial',
      data_inicio: '2026-06-10',
      data_fim: '2026-06-09',
      local: 'Sao Paulo',
    });

    expect(result.success).toBe(false);
  });
});
