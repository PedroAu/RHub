import { buscarEntrega, listarOfertas } from '@rhub/catalogo';
import { notFound } from 'next/navigation';
import { FormularioEntrega } from '@/components/entrega/formulario-entrega';
import { PageHeader, Surface } from '@/components/ui/layout';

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
    <div className="space-y-6">
      <PageHeader eyebrow="Catálogo / Turmas" title="Editar turma" description="Ajuste dados de oferta, modalidade e período." />

      <Surface className="p-5 sm:p-6">
        <FormularioEntrega ofertas={ofertas} entrega={entrega} />
      </Surface>
    </div>
  );
}
