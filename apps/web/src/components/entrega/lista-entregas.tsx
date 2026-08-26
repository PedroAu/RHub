import Link from 'next/link';
import type { EntregaComOferta } from '@rhub/catalogo';
import { formatDate } from 'date-fns';
import { BotaoExcluirEntrega } from './botao-excluir-entrega';

const MODALIDADE_LABELS: Record<string, { label: string; cor: string }> = {
  presencial: { label: 'Presencial', cor: 'bg-blue-100 text-blue-800' },
  telepresencial: { label: 'Telepresencial', cor: 'bg-cyan-100 text-cyan-800' },
  remoto: { label: 'Remoto', cor: 'bg-violet-100 text-violet-800' },
  hibrido: { label: 'Híbrido', cor: 'bg-amber-100 text-amber-800' },
};

export function ListaEntregas({ entregas }: { entregas: EntregaComOferta[] }) {
  const sortedEntregas = [...entregas].sort((a, b) => {
    if (!a.data_inicio) return 1;
    if (!b.data_inicio) return -1;
    return new Date(a.data_inicio).getTime() - new Date(b.data_inicio).getTime();
  });

  return (
    <div className="p-6">
      {sortedEntregas.length === 0 ? (
        <div className="rhub-empty-state">
          <p className="text-slate-500">Nenhuma turma cadastrada</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="rhub-table">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 font-semibold text-gray-900 text-sm">
                  Curso (Oferta)
                </th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900 text-sm">
                  Modalidade
                </th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900 text-sm">
                  Data Início
                </th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900 text-sm">
                  Data Fim
                </th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900 text-sm">
                  Local
                </th>
                <th className="text-right py-3 px-4 font-semibold text-gray-900 text-sm">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {sortedEntregas.map((entrega) => {
                const modalidadeInfo = MODALIDADE_LABELS[entrega.modalidade] || {
                  label: entrega.modalidade,
                  cor: 'bg-gray-100 text-gray-800',
                };
                const ofertaNome = typeof entrega.oferta === 'object' && entrega.oferta?.nome
                  ? entrega.oferta.nome
                  : 'Oferta desconhecida';

                return (
                  <tr key={entrega.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm text-gray-900">{ofertaNome}</td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${modalidadeInfo.cor}`}
                      >
                        {modalidadeInfo.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {entrega.data_inicio
                        ? formatDate(
                            new Date(entrega.data_inicio),
                            'dd/MM/yyyy'
                          )
                        : '-'}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {entrega.data_fim
                        ? formatDate(
                            new Date(entrega.data_fim),
                            'dd/MM/yyyy'
                          )
                        : '-'}
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {entrega.local || '-'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-3">
                        <Link
                          href={`/catalogo/turmas/${entrega.id}`}
                          className="text-sm font-medium text-blue-700 hover:text-blue-900"
                        >
                          Editar
                        </Link>
                        <BotaoExcluirEntrega entregaId={entrega.id} />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
