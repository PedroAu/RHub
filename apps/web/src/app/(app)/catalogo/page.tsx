import React from 'react';
import { listarOfertas, TipoOfertaEnum } from '@rhub/catalogo';
import { FormularioOferta } from '@/components/oferta/formulario-oferta';
import { ListaOfertas } from '@/components/oferta/lista-ofertas';

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getBooleanFlag(value: string | string[] | undefined) {
  const normalized = getSingleValue(value);
  return normalized === '1' || normalized === 'true';
}

function getTipoOferta(value: string | string[] | undefined) {
  const normalized = getSingleValue(value);
  return TipoOfertaEnum.safeParse(normalized).success ? normalized : undefined;
}

export default async function CatalogoPage({
  searchParams,
}: {
  searchParams?: SearchParamsInput;
}) {
  const params = (await searchParams) ?? {};
  const busca = getSingleValue(params.busca)?.trim() ?? '';
  const tipo = getTipoOferta(params.tipo);
  const mostrarInativas = getBooleanFlag(params.inativas);
  const ofertas = await listarOfertas({
    incluirInativas: mostrarInativas,
    tipo,
    busca: busca || undefined,
  });

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Catálogo de Cursos</h1>
        <p className="text-gray-600">Gerencie os cursos e tipos de oferta disponíveis</p>
      </div>

      <section className="bg-white rounded-lg shadow p-6">
        <h2 className="text-xl font-semibold text-gray-900 mb-4">Nova Oferta</h2>
        <FormularioOferta />
      </section>

      <section className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Ofertas Cadastradas</h2>
        </div>
        <ListaOfertas
          ofertas={ofertas}
          filtrosIniciais={{
            busca,
            filtroTipo: tipo ?? '',
            mostrarInativas,
          }}
        />
      </section>
    </div>
  );
}
