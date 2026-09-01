import React from 'react';
import { listarEntregas, listarOfertas } from '@rhub/catalogo';
import Link from 'next/link';
import { FormularioEntrega } from '@/components/entrega/formulario-entrega';
import { ListaEntregas } from '@/components/entrega/lista-entregas';
import { PageHeader, SectionHeader, Surface } from '@/components/ui/layout';

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getOptionalNumber(value: string | string[] | undefined) {
  const normalized = getSingleValue(value);
  if (!normalized) return undefined;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function getPeriodoFiltro(ano?: number, mes?: number) {
  if (!ano) return undefined;
  return mes ? { ano, mes } : { ano };
}

export default async function TurmasPage({
  searchParams,
}: {
  searchParams?: SearchParamsInput;
}) {
  const params = (await searchParams) ?? {};
  const ofertaId = getSingleValue(params.ofertaId) ?? '';
  const ano = getOptionalNumber(params.ano);
  const mes = getOptionalNumber(params.mes);
  const entregas = await listarEntregas({
    ofertaId: ofertaId || undefined,
    periodo: getPeriodoFiltro(ano, mes),
  });
  const ofertas = await listarOfertas({ incluirInativas: true });
  const anoAtual = new Date().getFullYear();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Catálogo / Turmas" title="Turmas e entregas" description="Registre as entregas concretas de cada oferta, com modalidade, período e local." />

      <Surface>
        <SectionHeader title="Nova turma" description="Vincule uma entrega a uma oferta ativa." />
        <div className="p-5 sm:p-6">
        <FormularioEntrega ofertas={ofertas} />
        </div>
      </Surface>

      <Surface>
        <SectionHeader title="Filtros" description="Recorte por oferta, ano e mês para encontrar uma entrega." />
        <form action="/catalogo/turmas" className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="turmas-oferta" className="block text-sm font-medium text-gray-700 mb-1">Oferta</label>
            <select
              id="turmas-oferta"
              name="ofertaId"
              defaultValue={ofertaId}
              className="min-w-56 px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900"
            >
              <option value="">Todas as ofertas</option>
              {ofertas
                .filter((oferta) => oferta.ativo)
                .map((oferta) => (
                  <option key={oferta.id} value={oferta.id}>
                    {oferta.nome}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label htmlFor="turmas-ano" className="block text-sm font-medium text-gray-700 mb-1">Ano</label>
            <select
              id="turmas-ano"
              name="ano"
              defaultValue={ano ? String(ano) : ''}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900"
            >
              <option value="">Todos</option>
              {[anoAtual - 1, anoAtual, anoAtual + 1].map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="turmas-mes" className="block text-sm font-medium text-gray-700 mb-1">Mês</label>
            <select
              id="turmas-mes"
              name="mes"
              defaultValue={mes ? String(mes) : ''}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900"
            >
              <option value="">Todos</option>
              {Array.from({ length: 12 }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  {String(index + 1).padStart(2, '0')}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            className="px-4 py-2 bg-slate-900 text-white rounded-md text-sm font-medium hover:bg-slate-800"
          >
            Aplicar filtros
          </button>

          <Link
            href="/catalogo/turmas"
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Limpar
          </Link>
        </form>
      </Surface>

      <Surface>
        <SectionHeader title="Turmas cadastradas" description="Lista de entregas disponíveis para o cronograma e as vendas." />
        <ListaEntregas entregas={entregas} />
      </Surface>
    </div>
  );
}
