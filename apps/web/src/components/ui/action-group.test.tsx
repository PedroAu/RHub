import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ActionGroup } from './action-group';

describe('ActionGroup', () => {
  it('compõe ações em um grupo acessível', () => {
    const html = renderToStaticMarkup(
      <ActionGroup actions={[{ label: 'Novo cliente', href: '/vendas/clientes' }]} />,
    );

    expect(html).toContain('role="group"');
    expect(html).toContain('aria-label="Ações rápidas"');
    expect(html).toContain('href="/vendas/clientes"');
    expect(html).toContain('Novo cliente');
  });

  it('renderiza links com o átomo Button via asChild', () => {
    const html = renderToStaticMarkup(
      <ActionGroup
        actions={[
          { label: 'Ver catálogo', href: '/catalogo', variant: 'outline' },
          { label: 'Abrir painel', href: '/painel', variant: 'secondary' },
        ]}
      />,
    );

    expect(html).toContain('<a');
    expect(html).toContain('border-input');
    expect(html).toContain('bg-muted');
    expect(html).not.toContain('<button');
  });

  it('mantém ações sem destino desabilitadas até o organismo fornecer comportamento', () => {
    const html = renderToStaticMarkup(<ActionGroup actions={[{ label: 'Em breve' }]} />);

    expect(html).toContain('<button');
    expect(html).toContain('disabled');
    expect(html).toContain('Em breve');
  });

  it('permite substituir o rótulo acessível e as classes do layout', () => {
    const html = renderToStaticMarkup(
      <ActionGroup
        ariaLabel="Ações da venda"
        className="justify-end"
        actions={[{ label: 'Salvar', href: '/vendas/1' }]}
      />,
    );

    expect(html).toContain('aria-label="Ações da venda"');
    expect(html).toContain('justify-end');
  });
});
