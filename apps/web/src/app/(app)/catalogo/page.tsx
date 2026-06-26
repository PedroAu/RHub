import { listarOfertas, TipoOfertaEnum } from '@rhub/catalogo';
import { FormularioOferta } from '@/components/oferta/formulario-oferta';
import { ListaOfertas } from '@/components/oferta/lista-ofertas';

export default async function CatalogoPage() {
  const ofertas = await listarOfertas();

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
        <ListaOfertas ofertas={ofertas} />
      </section>
    </div>
  );
}
