import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { Venda } from '@rhub/shared';
import { ListaVendas } from './lista-vendas';

const statuses: Venda['status'][] = [
  'Proposta',
  'Empenhado',
  'Realizado',
  'NFEmitida',
  'Liquidado',
  'Pago',
];

describe('ListaVendas', () => {
  it('renderiza o pipeline completo de status com cliente, canal e resumo', () => {
    const vendas: Venda[] = statuses.map((status, index) => ({
      id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
      cliente_id: '10000000-0000-4000-8000-000000000001',
      canal_id: '20000000-0000-4000-8000-000000000001',
      responsavel_nome: `Responsável ${index + 1}`,
      responsavel_email: null,
      responsavel_cargo: null,
      status,
      data_proposta: '2026-08-11',
      nota_fiscal: status === 'NFEmitida' ? { numero: 'NF-123', status: 'emitida' } : null,
      observacoes: null,
      created_at: '2026-08-11T00:00:00.000Z',
      updated_at: '2026-08-11T00:00:00.000Z',
    }));

    const html = renderToStaticMarkup(
      <ListaVendas
        vendas={vendas}
        clientes={[
          {
            id: '10000000-0000-4000-8000-000000000001',
            tipo_pessoa: 'PJ',
            documento: '12345678000199',
            razao_social_ou_nome: 'Cliente Pipeline',
            inscricao_estadual: null,
            natureza: 'publico',
            email: null,
            telefone: null,
            endereco: {},
            created_at: '2026-08-11T00:00:00.000Z',
            updated_at: '2026-08-11T00:00:00.000Z',
          },
        ]}
        canais={[
          {
            id: '20000000-0000-4000-8000-000000000001',
            nome: 'Indicação',
            ativo: true,
            created_at: '2026-08-11T00:00:00.000Z',
          },
        ]}
        itens={[
          {
            id: '30000000-0000-4000-8000-000000000001',
            venda_id: vendas[0].id,
            oferta_id: '40000000-0000-4000-8000-000000000001',
            entrega_id: '50000000-0000-4000-8000-000000000001',
            valor: 1000,
            quantidade: 1,
            created_at: '2026-08-11T00:00:00.000Z',
          },
        ]}
        participantes={[
          {
            id: '60000000-0000-4000-8000-000000000001',
            venda_id: vendas[0].id,
            nome: 'Participante Pipeline',
            email: null,
            cargo_setor: null,
            created_at: '2026-08-11T00:00:00.000Z',
          },
        ]}
      />
    );

    for (const label of ['Proposta', 'Empenhado', 'Realizado', 'NF Emitida', 'Liquidado', 'Pago']) {
      expect(html).toContain(label);
    }
    expect(html).toContain('Cliente Pipeline');
    expect(html).toContain('Indicação');
    expect(html).toContain('1 item(ns) • 1 participante(s)');
    expect(html).toContain('NF-123 • emitida');
  });
});
