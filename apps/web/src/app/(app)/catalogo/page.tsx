import React from 'react';
import { listarOfertas, TipoOfertaEnum } from '@rhub/catalogo';
import { FormularioOferta } from '@/components/oferta/formulario-oferta';
import { ListaOfertas } from '@/components/oferta/lista-ofertas';
import { PageHeader, SectionHeader, Surface } from '@/components/ui/layout';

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
    <div className="space-y-6">
      <PageHeader eyebrow="Catálogo" title="Cursos e ofertas" description="Gerencie o catálogo central de cursos, formatos e modelos de preço." />

      <Surface>
        <SectionHeader title="Nova oferta" description="Cadastre o produto que será usado nas turmas e vendas." />
        <div className="p-5 sm:p-6">
        <FormularioOferta />
        </div>
      </Surface>

      <Surface>
        <SectionHeader title="Ofertas cadastradas" description="Pesquise por nome, tipo e status antes de editar ou inativar." />
        <ListaOfertas
          ofertas={ofertas}
          filtrosIniciais={{
            busca,
            filtroTipo: tipo ?? '',
            mostrarInativas,
          }}
        />
      </Surface>
    </div>
  );
}
