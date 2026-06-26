import { buscarCronograma, listarOfertas } from '@rhub/catalogo';
import { Suspense } from 'react';
import { ListaCronograma } from '@/components/cronograma/lista-cronograma';

async function CronogramaContent() {
  const anoCorrente = new Date().getFullYear();
  const cronograma = await buscarCronograma({ ano: anoCorrente });
  const ofertas = await listarOfertas();

  return (
    <ListaCronograma
      cronograma={cronograma}
      ofertas={ofertas}
      anoInicial={anoCorrente}
    />
  );
}

export default function CronogramaPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Cronograma Anual</h1>
        <p className="text-gray-600">Visualize o calendário de turmas do ano</p>
      </div>

      <Suspense fallback={<div className="text-center py-12">Carregando...</div>}>
        <CronogramaContent />
      </Suspense>
    </div>
  );
}
