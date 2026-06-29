import { describe, expect, it } from 'vitest';
import { CriarPagamentoSchema, EditarPagamentoSchema } from '../src/pagamento.service';

describe('pagamento.service schemas', () => {
  it('valida formas e status do pagamento', () => {
    const parsed = CriarPagamentoSchema.parse({
      venda_id: '123e4567-e89b-12d3-a456-426614174000',
      forma: 'boleto',
      valor: 1000,
      vencimento: '2026-07-01',
    });

    expect(parsed.forma).toBe('boleto');
    expect(parsed.status).toBe('pendente');
    expect(parsed.parcela_num).toBe(1);
  });

  it('exige ao menos um campo na edição', () => {
    expect(() => EditarPagamentoSchema.parse({})).toThrow(
      'Informe ao menos um campo para edição'
    );
  });
});
