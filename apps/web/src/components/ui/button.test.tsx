import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { Button, buttonVariants } from './button';

describe('Button', () => {
  it('mantém uma fronteira de cliente para handlers usados em páginas do servidor', () => {
    const source = readFileSync(new URL('./button.tsx', import.meta.url), 'utf8');

    expect(source.startsWith('"use client";')).toBe(true);
  });

  it('renderiza um <button> com variante e tamanho padrão (primary/md)', () => {
    const html = renderToStaticMarkup(<Button>Salvar</Button>);
    expect(html).toContain('<button');
    expect(html).toContain('Salvar');
    expect(html).toContain('bg-primary');
    expect(html).toContain('text-primary-foreground');
    expect(html).toContain('h-10');
    expect(html).toContain('px-4');
  });

  it('aplica classes da variante danger', () => {
    const html = renderToStaticMarkup(<Button variant="danger">Excluir</Button>);
    expect(html).toContain('bg-danger');
    expect(html).toContain('text-danger-foreground');
  });

  it('aplica classes de cada tamanho', () => {
    expect(renderToStaticMarkup(<Button size="sm">x</Button>)).toContain('h-9');
    expect(renderToStaticMarkup(<Button size="lg">x</Button>)).toContain('h-11');
    expect(renderToStaticMarkup(<Button size="icon">x</Button>)).toContain('w-10');
  });

  it('no estado isLoading exibe spinner, marca aria-busy e desabilita', () => {
    const html = renderToStaticMarkup(<Button isLoading>Salvando</Button>);
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('disabled');
    expect(html).toContain('animate-spin');
    expect(html).toContain('aria-hidden="true"'); // spinner decorativo
  });

  it('desabilita quando disabled é passado', () => {
    const html = renderToStaticMarkup(<Button disabled>Salvar</Button>);
    expect(html).toContain('disabled');
  });

  it('mescla className extra preservando as classes da variante', () => {
    const html = renderToStaticMarkup(<Button className="w-full">Salvar</Button>);
    expect(html).toContain('w-full');
    expect(html).toContain('bg-primary');
  });

  it('com asChild renderiza o elemento filho (âncora) em vez de <button>', () => {
    const html = renderToStaticMarkup(
      <Button asChild variant="link">
        <a href="/catalogo">Ver catálogo</a>
      </Button>
    );
    expect(html).toContain('<a');
    expect(html).toContain('href="/catalogo"');
    expect(html).not.toContain('<button');
    expect(html).toContain('text-primary'); // variante aplicada ao filho via Slot
  });

  it('inclui utilitário de foco visível acessível', () => {
    const html = renderToStaticMarkup(<Button>Salvar</Button>);
    expect(html).toContain('focus-visible:ring-ring');
  });

  it('buttonVariants gera string determinística para as opções padrão', () => {
    const classes = buttonVariants();
    expect(classes).toContain('bg-primary');
    expect(classes).toContain('h-10');
  });
});
