import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { FormularioCustoDireto } from './formulario-custo-direto';
import { FormularioDespesaNaoDireta } from './formulario-despesa-nao-direta';
import { ListaCustosDiretos } from './lista-custos-diretos';
import { ListaDespesasNaoDiretas } from './lista-despesas-nao-diretas';

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    replace: vi.fn(),
    refresh: vi.fn(),
  }),
}));

const entrega = {
  id: '123e4567-e89b-42d3-a456-426614174040',
  oferta_id: '123e4567-e89b-42d3-a456-426614174041',
  modalidade: 'presencial' as const,
  data_inicio: '2026-08-01',
  data_fim: '2026-08-02',
  local: 'Brasília',
  sessoes: {},
  created_at: '2026-08-01T00:00:00.000Z',
  updated_at: '2026-08-01T00:00:00.000Z',
};

const canal = {
  id: '123e4567-e89b-42d3-a456-426614174042',
  nome: 'Indicação',
  ativo: true,
  created_at: '2026-08-01T00:00:00.000Z',
};

const custo = {
  id: '123e4567-e89b-42d3-a456-426614174043',
  entrega_id: entrega.id,
  categoria: 'material' as const,
  descricao: 'Apostilas',
  valor: 350,
  data: '2026-08-05',
  created_at: '2026-08-01T00:00:00.000Z',
};

const despesa = {
  id: '123e4567-e89b-42d3-a456-426614174044',
  tipo: 'proporcional' as const,
  categoria: 'marketing' as const,
  descricao: 'Campanha regional',
  valor: 900,
  competencia: '2026-08-01',
  canal_id: canal.id,
  created_at: '2026-08-01T00:00:00.000Z',
};

describe('CRUD de despesas', () => {
  it('expõe edição e exclusão para custos diretos e despesas não diretas', () => {
    const custosHtml = renderToStaticMarkup(<ListaCustosDiretos custos={[custo]} entregas={[entrega]} />);
    const despesasHtml = renderToStaticMarkup(<ListaDespesasNaoDiretas despesas={[despesa]} canais={[canal]} />);

    expect(custosHtml).toContain(`/despesas?custo=${custo.id}#form-custo-direto`);
    expect(despesasHtml).toContain(`/despesas?despesa=${despesa.id}#form-despesa-nao-direta`);
    expect(custosHtml).toContain('Editar');
    expect(custosHtml).toContain('Excluir');
    expect(despesasHtml).toContain('Editar');
    expect(despesasHtml).toContain('Excluir');
  });

  it('preenche os formulários no modo de edição e oferece cancelamento', () => {
    const custoHtml = renderToStaticMarkup(<FormularioCustoDireto entregas={[entrega]} custo={custo} />);
    const despesaHtml = renderToStaticMarkup(<FormularioDespesaNaoDireta canais={[canal]} despesa={despesa} />);

    expect(custoHtml).toContain('Apostilas');
    expect(custoHtml).toContain('value="350"');
    expect(despesaHtml).toContain('Campanha regional');
    expect(despesaHtml).toContain('value="900"');
    expect(custoHtml).toContain('Salvar alterações');
    expect(despesaHtml).toContain('Cancelar edição');
  });
});
