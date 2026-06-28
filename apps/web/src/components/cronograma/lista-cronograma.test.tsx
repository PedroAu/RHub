import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ListaCronograma } from './lista-cronograma';

describe('ListaCronograma', () => {
  it('renderiza link para a edicao da turma e texto de data final ausente', () => {
    const html = renderToStaticMarkup(
      <ListaCronograma
        ano={2026}
        cronograma={[
          {
            id: 'turma-1',
            oferta_id: 'oferta-1',
            nome_oferta: 'Curso de Lideranca',
            modalidade: 'remoto',
            data_inicio: '2026-05-10',
            data_fim: null,
            local: 'Online',
          },
        ]}
      />
    );

    expect(html).toContain('/catalogo/turmas/turma-1');
    expect(html).toContain('Sem data de fim');
    expect(html).toContain('Curso de Lideranca');
  });
});
