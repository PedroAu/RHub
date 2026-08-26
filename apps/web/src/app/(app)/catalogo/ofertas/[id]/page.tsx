import { buscarOferta } from '@rhub/catalogo';
import { notFound } from 'next/navigation';
import { FormularioOferta } from '@/components/oferta/formulario-oferta';
import { PageHeader, Surface } from '@/components/ui';

type ParamsInput = Promise<{ id: string }>;

export default async function EditarOfertaPage({
  params,
}: {
  params: ParamsInput;
}) {
  const { id } = await params;
  const oferta = await buscarOferta(id);

  if (!oferta) {
    notFound();
  }

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Catálogo" title="Editar oferta" description="Atualize os dados do catálogo central." />

      <Surface className="p-5 sm:p-6">
        <FormularioOferta oferta={oferta} />
      </Surface>
    </div>
  );
}
