import { describe, expect, it } from 'vitest';
import { aplicarInativacaoNaLista, filtrarOfertas } from './oferta-filters';

describe('filtrarOfertas', () => {
  const ofertas = [
    {
      id: '1',
      nome: 'Lideranca Essencial',
      tipo: 'turma_aberta',
      modelo_preco: 'por_vaga',
      descricao: null,
      ativo: true,
      created_at: '',
      updated_at: '',
    },
    {
      id: '2',
      nome: 'Mentoria Executiva',
      tipo: 'mentoria',
      modelo_preco: 'por_hora',
      descricao: null,
      ativo: false,
      created_at: '',
      updated_at: '',
    },
  ];

  it('filtra por busca, tipo e visibilidade de inativas', () => {
    expect(
      filtrarOfertas(ofertas, {
        busca: 'lider',
        filtroTipo: 'turma_aberta',
        mostrarInativas: false,
      })
    ).toHaveLength(1);

    expect(
      filtrarOfertas(ofertas, {
        busca: '',
        filtroTipo: '',
        mostrarInativas: false,
      })
    ).toHaveLength(1);

    expect(
      filtrarOfertas(ofertas, {
        busca: 'mentoria',
        filtroTipo: '',
        mostrarInativas: true,
      })
    ).toHaveLength(1);
  });

  it('remove a oferta inativada da lista padrao e preserva na visao com inativas', () => {
    expect(aplicarInativacaoNaLista(ofertas, '1', false)).toEqual([ofertas[1]]);

    expect(aplicarInativacaoNaLista(ofertas, '1', true)).toEqual([
      { ...ofertas[0], ativo: false },
      ofertas[1],
    ]);
  });
});
