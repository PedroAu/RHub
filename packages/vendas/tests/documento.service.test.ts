import { describe, expect, it } from 'vitest';
import { AnexarDocumentoVendaSchema } from '../src/documento.service';

describe('documento service schemas', () => {
  it('valida o contrato de anexo da venda', () => {
    const parsed = AnexarDocumentoVendaSchema.parse({
      venda_id: '123e4567-e89b-12d3-a456-426614174000',
      tipo: 'contrato',
    });

    expect(parsed.tipo).toBe('contrato');
  });
});
