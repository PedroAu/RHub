import React from 'react';
import { listarEntregas, listarOfertas } from '@rhub/catalogo';
import Link from 'next/link';
import { FormularioEntrega } from '@/components/entrega/formulario-entrega';
import { ListaEntregas } from '@/components/entrega/lista-entregas';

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
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Cadastro de Turmas</h1>
        <p className="text-gray-600">Registre as turmas (entregas) de cada curso</p>
      </div>

      <section className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Nova Turma</h2>
        <FormularioEntrega ofertas={ofertas} />
      </section>

      <section className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Filtros</h2>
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
      </section>

      <section className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Turmas Cadastradas</h2>
        </div>
        <ListaEntregas entregas={entregas} />
      </section>
    </div>
  );
}
