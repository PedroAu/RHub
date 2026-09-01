import React from 'react';
import { buscarCronograma, listarOfertas, normalizarBuscaCronograma } from '@rhub/catalogo';
import Link from 'next/link';
import { ListaCronograma } from '@/components/cronograma/lista-cronograma';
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

export default async function CronogramaPage({
  searchParams,
}: {
  searchParams?: SearchParamsInput;
}) {
  const params = (await searchParams) ?? {};
  const filtros = normalizarBuscaCronograma({
    ano: getOptionalNumber(params.ano),
    mes: getOptionalNumber(params.mes),
    ofertaId: getSingleValue(params.ofertaId) ?? undefined,
  });
  const anoCorrente = new Date().getFullYear();
  const cronograma = await buscarCronograma(filtros);
  const ofertas = await listarOfertas();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Operação" title="Cronograma anual" description="Visualize o calendário de turmas derivado das entregas cadastradas." />

      <Surface>
        <SectionHeader title="Filtros" description="Comece pelo ano e refine por mês ou curso." />
        <form action="/cronograma" className="flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="cronograma-ano" className="block text-sm font-medium text-gray-700 mb-1">Ano</label>
            <select
              id="cronograma-ano"
              name="ano"
              defaultValue={String(filtros.ano)}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900"
            >
              {[anoCorrente - 1, anoCorrente, anoCorrente + 1].map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cronograma-mes" className="block text-sm font-medium text-gray-700 mb-1">Mês</label>
            <select
              id="cronograma-mes"
              name="mes"
              defaultValue={filtros.mes ? String(filtros.mes) : ''}
              className="px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900"
            >
              <option value="">Todos os meses</option>
              {Array.from({ length: 12 }, (_, index) => (
                <option key={index + 1} value={index + 1}>
                  {String(index + 1).padStart(2, '0')}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cronograma-oferta" className="block text-sm font-medium text-gray-700 mb-1">Curso</label>
            <select
              id="cronograma-oferta"
              name="ofertaId"
              defaultValue={filtros.ofertaId ?? ''}
              className="min-w-56 px-3 py-2 border border-gray-300 rounded-md text-sm text-gray-900"
            >
              <option value="">Todos os cursos</option>
              {ofertas.map((oferta) => (
                <option key={oferta.id} value={oferta.id}>
                  {oferta.nome}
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
            href={`/cronograma?ano=${anoCorrente}`}
            className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            Limpar
          </Link>
        </form>
      </Surface>

      <ListaCronograma cronograma={cronograma} ano={filtros.ano} />
    </div>
  );
}
