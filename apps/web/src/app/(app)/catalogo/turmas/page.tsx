import { listarEntregas, listarOfertas } from '@rhub/catalogo';
import { FormularioEntrega } from '@/components/entrega/formulario-entrega';
import { ListaEntregas } from '@/components/entrega/lista-entregas';

export default async function TurmasPage() {
  const entregas = await listarEntregas();
  const ofertas = await listarOfertas();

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

      <section className="bg-white rounded-lg shadow">
        <div className="p-6 border-b border-gray-200">
          <h2 className="text-xl font-semibold text-gray-900">Turmas Cadastradas</h2>
        </div>
        <ListaEntregas entregas={entregas} />
      </section>
    </div>
  );
}
