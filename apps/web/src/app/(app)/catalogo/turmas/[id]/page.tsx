import { buscarEntrega, listarOfertas } from '@rhub/catalogo';
import { notFound } from 'next/navigation';
import { FormularioEntrega } from '@/components/entrega/formulario-entrega';

type ParamsInput = Promise<{ id: string }>;

export default async function EditarTurmaPage({
  params,
}: {
  params: ParamsInput;
}) {
  const { id } = await params;
  const [entrega, ofertas] = await Promise.all([
    buscarEntrega(id),
    listarOfertas({ incluirInativas: true }),
  ]);

  if (!entrega) {
    notFound();
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Editar Turma</h1>
        <p className="text-gray-600">Ajuste dados de oferta, modalidade e período</p>
      </div>

      <section className="bg-white rounded-lg shadow p-6">
        <FormularioEntrega ofertas={ofertas} entrega={entrega} />
      </section>
    </div>
  );
}
