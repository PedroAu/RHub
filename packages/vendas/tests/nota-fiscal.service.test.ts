import { describe, expect, it } from 'vitest';
import { AtualizarNotaFiscalVendaSchema, NotaFiscalVendaSchema } from '../src/nota-fiscal.service';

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
