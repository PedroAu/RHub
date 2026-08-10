import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ResumoCapacidade } from './resumo-capacidade';

describe('ResumoCapacidade', () => {
  it('exibe faixa, lacuna e sinal gerencial de contratação', () => {
    const html = renderToStaticMarkup(
      <ResumoCapacidade
        relatorio={[{
          area: 'operacional',
          colaboradores_ativos: 2,
          capacidade_disponivel: 320,
          carga_prevista: 310,
          horas_reais: 0,
          capacidade_produtiva_alvo: 256,
          ocupacao_percentual: 96.88,
          lacuna_horas: 54,
          equivalente_pessoa: 0.34,
          faixa: 'sobrecarga',
          meses_sobrecarga_consecutivos: 3,
          avaliar_contratacao: true,
        }]}
      />,
    );

    expect(html).toContain('Operacional');
    expect(html).toContain('Sobrecarga');
    expect(html).toContain('96,88%');
    expect(html).toContain('Avaliar contratação');
    expect(html).toContain('54 h');
  });

  it('torna as divisões indisponíveis quando não há capacidade', () => {
    const html = renderToStaticMarkup(
      <ResumoCapacidade
        relatorio={[{
          area: 'financeira',
          colaboradores_ativos: 0,
          capacidade_disponivel: 0,
          carga_prevista: 10,
          horas_reais: 0,
          capacidade_produtiva_alvo: 0,
          ocupacao_percentual: null,
          lacuna_horas: 10,
          equivalente_pessoa: null,
          faixa: 'indisponivel',
          meses_sobrecarga_consecutivos: 0,
          avaliar_contratacao: false,
        }]}
      />,
    );

    expect(html).toContain('Financeira');
    expect(html).toContain('Indisponível');
  });
});
