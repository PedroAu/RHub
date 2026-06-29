import { describe, expect, it } from 'vitest';
import {
  ClienteComVendasVinculadasError,
  CriarClienteSchema,
  NaturezaClienteEnum,
  TipoPessoaEnum,
  assertClientePodeSerRemovido,
  documentoValidoParaTipoPessoa,
  normalizarDocumentoCliente,
} from '../src/cliente.service';

describe('cliente.service helpers', () => {
  it('normaliza documento removendo qualquer máscara', () => {
    expect(normalizarDocumentoCliente('12.345.678/0001-99')).toBe('12345678000199');
    expect(normalizarDocumentoCliente('123.456.789-09')).toBe('12345678909');
  });

  it('valida enums aceitos pelo domínio de cliente', () => {
    expect(TipoPessoaEnum.safeParse('PJ').success).toBe(true);
    expect(TipoPessoaEnum.safeParse('PF').success).toBe(true);
    expect(TipoPessoaEnum.safeParse('MEI').success).toBe(false);

    expect(NaturezaClienteEnum.safeParse('publico').success).toBe(true);
    expect(NaturezaClienteEnum.safeParse('privado').success).toBe(true);
    expect(NaturezaClienteEnum.safeParse('misto').success).toBe(false);
  });

  it('impõe a quantidade correta de dígitos por tipo de pessoa', () => {
    expect(documentoValidoParaTipoPessoa('PJ', '12.345.678/0001-99')).toBe(true);
    expect(documentoValidoParaTipoPessoa('PJ', '12345678901')).toBe(false);
    expect(documentoValidoParaTipoPessoa('PF', '123.456.789-09')).toBe(true);
    expect(documentoValidoParaTipoPessoa('PF', '12345678000199')).toBe(false);
  });

  it('bloqueia exclusão quando existem vendas vinculadas', () => {
    expect(() => assertClientePodeSerRemovido(0)).not.toThrow();
    expect(() => assertClientePodeSerRemovido(2)).toThrow(ClienteComVendasVinculadasError);
  });

  it('normaliza documento e limpa campos opcionais no schema de criação', () => {
    const parsed = CriarClienteSchema.parse({
      tipo_pessoa: 'PJ',
      documento: '12.345.678/0001-99',
      razao_social_ou_nome: 'Cliente Exemplo LTDA',
      inscricao_estadual: '  ',
      natureza: 'publico',
      email: '',
      telefone: '  ',
      endereco: {
        cidade: 'Brasília',
        estado: 'DF',
        complemento: ' ',
      },
    });

    expect(parsed.documento).toBe('12345678000199');
    expect(parsed.inscricao_estadual).toBeNull();
    expect(parsed.email).toBeNull();
    expect(parsed.telefone).toBeNull();
    expect(parsed.endereco).toEqual({
      cidade: 'Brasília',
      estado: 'DF',
    });
  });
});
