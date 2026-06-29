import { describe, expect, it } from 'vitest';
import { CriarVendaSchema, EditarVendaSchema } from '../src/venda.service';

describe('venda.service schemas', () => {
  it('normaliza campos opcionais e inicializa coleções vazias no cadastro', () => {
    const parsed = CriarVendaSchema.parse({
      cliente_id: '123e4567-e89b-12d3-a456-426614174000',
      canal_id: '123e4567-e89b-12d3-a456-426614174001',
      responsavel_nome: '  ',
      responsavel_email: '',
      responsavel_cargo: 'Coordenador',
      observacoes: ' ',
    });

    expect(parsed.responsavel_nome).toBe('');
    expect(parsed.responsavel_email).toBe('');
    expect(parsed.responsavel_cargo).toBe('Coordenador');
    expect(parsed.observacoes).toBe('');
    expect(parsed.itens).toEqual([]);
    expect(parsed.participantes).toEqual([]);
  });

  it('exige ao menos um campo na edição', () => {
    expect(() => EditarVendaSchema.parse({})).toThrow('Informe ao menos um campo para edição');
  });
});
