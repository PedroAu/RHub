import { describe, expect, it } from 'vitest';
import { AvancarStatusVendaSchema } from '../src/status.service';

describe('status.service schema', () => {
  it('aceita uma transição de status válida', () => {
    const parsed = AvancarStatusVendaSchema.parse({
      venda_id: '123e4567-e89b-12d3-a456-426614174000',
      para_status: 'Empenhado',
    });

    expect(parsed.para_status).toBe('Empenhado');
  });
});
