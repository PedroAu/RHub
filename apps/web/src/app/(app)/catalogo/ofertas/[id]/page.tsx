import {
  buscarCurso,
  buscarOferta,
  listarMateriaisCurso,
  listarModulosCurso,
  listarOfertas,
} from "@rhub/catalogo";
import { notFound } from "next/navigation";
import { FormularioOferta } from "@/components/oferta/formulario-oferta";
import {
  CursoWorkspace,
  FormularioCurso,
} from "@/components/oferta/curso-workspace";
import { PageHeader, SectionHeader, Surface } from "@/components/ui/layout";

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

  const curso = oferta.curso_id ? await buscarCurso(oferta.curso_id) : null;

  if (curso) {
    const [modulos, materiais, ofertas] = await Promise.all([
      listarModulosCurso(curso.id),
      listarMateriaisCurso(curso.id),
      listarOfertas({ incluirInativas: true }),
    ]);

    return (
      <div className="space-y-6">
        <PageHeader
          eyebrow="Catálogo"
          title={curso.nome}
          description={`Oferta comercial: ${oferta.nome}`}
        />
        <CursoWorkspace
          curso={curso}
          ofertaId={oferta.id}
          modulos={modulos}
          materiais={materiais}
          ofertas={ofertas}
        />
        <Surface className="p-5 sm:p-6">
          <SectionHeader
            title="Dados da oferta comercial"
            description="Nome, tipo, preço e descrição usados na venda."
          />
          <div className="mt-5">
            <FormularioOferta oferta={oferta} />
          </div>
        </Surface>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Catálogo"
        title="Editar oferta"
        description="Atualize os dados do catálogo central."
      />

      <Surface className="p-5 sm:p-6">
        <FormularioOferta oferta={oferta} />
      </Surface>

      <Surface>
        <SectionHeader
          title="Perfil estruturado do curso"
          description="Adicione objetivos, ementa, módulos e materiais a esta oferta."
        />
        <div className="p-5 sm:p-6">
          <FormularioCurso ofertaId={oferta.id} />
        </div>
      </Surface>
    </div>
  );
}
