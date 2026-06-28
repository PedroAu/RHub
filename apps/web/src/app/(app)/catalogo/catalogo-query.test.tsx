import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  listarOfertasMock,
  listarEntregasMock,
  buscarCronogramaMock,
} = vi.hoisted(() => ({
  listarOfertasMock: vi.fn(),
  listarEntregasMock: vi.fn(),
  buscarCronogramaMock: vi.fn(),
}));

vi.mock('@rhub/catalogo', async () => {
  const actual = await vi.importActual<typeof import('@rhub/catalogo')>('@rhub/catalogo');

  return {
    ...actual,
    listarOfertas: listarOfertasMock,
    listarEntregas: listarEntregasMock,
    buscarCronograma: buscarCronogramaMock,
  };
});

vi.mock('next/link', () => ({
  default: ({ children }: { children: ReactNode }) => children,
}));

vi.mock('@/components/oferta/formulario-oferta', () => ({
  FormularioOferta: () => null,
}));

vi.mock('@/components/oferta/lista-ofertas', () => ({
  ListaOfertas: () => null,
}));

vi.mock('@/components/entrega/formulario-entrega', () => ({
  FormularioEntrega: () => null,
}));

vi.mock('@/components/entrega/lista-entregas', () => ({
  ListaEntregas: () => null,
}));

vi.mock('@/components/cronograma/lista-cronograma', () => ({
  ListaCronograma: () => null,
}));

import CatalogoPage from './page';
import TurmasPage from './turmas/page';
import CronogramaPage from '../cronograma/page';

describe('catalogo query wiring', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listarOfertasMock.mockResolvedValue([]);
    listarEntregasMock.mockResolvedValue([]);
    buscarCronogramaMock.mockResolvedValue([]);
  });

  it('envia busca, tipo e toggle de inativas para a query server-side do catalogo', async () => {
    await CatalogoPage({
      searchParams: Promise.resolve({
        busca: ' Lideranca ',
        tipo: 'turma_aberta',
        inativas: '1',
      }),
    });

    expect(listarOfertasMock).toHaveBeenCalledWith({
      incluirInativas: true,
      tipo: 'turma_aberta',
      busca: 'Lideranca',
    });
  });

  it('trata ano isolado como filtro valido na listagem de turmas', async () => {
    await TurmasPage({
      searchParams: Promise.resolve({
        ofertaId: '550e8400-e29b-41d4-a716-446655440000',
        ano: '2026',
      }),
    });

    expect(listarEntregasMock).toHaveBeenCalledWith({
      ofertaId: '550e8400-e29b-41d4-a716-446655440000',
      periodo: { ano: 2026 },
    });
  });

  it('saneia filtros invalidos antes de buscar o cronograma', async () => {
    await CronogramaPage({
      searchParams: Promise.resolve({
        ano: '1999',
        mes: '13',
        ofertaId: 'invalido',
      }),
    });

    expect(buscarCronogramaMock).toHaveBeenCalledWith({
      ano: new Date().getFullYear(),
      mes: undefined,
      ofertaId: undefined,
    });
  });
});
