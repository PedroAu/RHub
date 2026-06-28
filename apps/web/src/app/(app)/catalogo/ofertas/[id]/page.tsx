import { buscarOferta } from '@rhub/catalogo';
import { notFound } from 'next/navigation';
import { FormularioOferta } from '@/components/oferta/formulario-oferta';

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
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Editar Oferta</h1>
        <p className="text-gray-600">Atualize os dados do catálogo central</p>
      </div>

      <section className="bg-white rounded-lg shadow p-6">
        <FormularioOferta oferta={oferta} />
      </section>
    </div>
  );
}
