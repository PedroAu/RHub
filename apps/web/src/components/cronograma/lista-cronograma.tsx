import React from 'react';
import Link from 'next/link';
import type { CronogramaEntrada } from '@rhub/catalogo';
import { formatDate } from 'date-fns';

const MODALIDADE_LABELS: Record<string, { cor: string; label: string }> = {
  presencial: { cor: 'bg-blue-100 text-blue-800', label: 'Presencial' },
  telepresencial: { cor: 'bg-cyan-100 text-cyan-800', label: 'Telepresencial' },
  remoto: { cor: 'bg-violet-100 text-violet-800', label: 'Remoto' },
  hibrido: { cor: 'bg-amber-100 text-amber-800', label: 'Híbrido' },
};

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export function ListaCronograma({
  cronograma,
  ano,
}: {
  cronograma: CronogramaEntrada[];
  ano: number;
}) {
  const cronogramPorMes = cronograma.reduce(
    (acc: Record<number, CronogramaEntrada[]>, entrega) => {
      const mes = new Date(entrega.data_inicio).getMonth();
      if (!acc[mes]) acc[mes] = [];
      acc[mes].push(entrega);
      return acc;
    },
    {}
  );

  return (
    <div className="rhub-surface">
      <div className="p-6">
        {Object.keys(cronogramPorMes).length === 0 ? (
          <div className="rhub-empty-state">
            <p className="text-slate-500">Nenhuma turma no período selecionado</p>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(cronogramPorMes)
              .sort(([mesA], [mesB]) => Number(mesA) - Number(mesB))
              .map(([mes, entregas]) => (
                <div key={mes}>
                  <h3 className="text-base font-semibold text-slate-900 mb-3">
                    {MESES[Number(mes)]} de {ano}
                  </h3>
                  <div className="space-y-3">
                    {entregas.map((entrega) => {
                      const modalidadeInfo = MODALIDADE_LABELS[entrega.modalidade] || {
                        cor: 'bg-gray-100 text-gray-800',
                        label: entrega.modalidade,
                      };
                      return (
                        <Link
                          key={entrega.id}
                          href={`/catalogo/turmas/${entrega.id}`}
                          className="flex items-start gap-4 rounded-md border border-slate-200 p-3 transition-colors hover:bg-slate-50"
                        >
                          <div className="flex-1">
                            <h4 className="font-medium text-slate-900">
                              {entrega.nome_oferta}
                            </h4>
                            <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-600">
                              <span>
                                📅 {formatDate(
                                  new Date(entrega.data_inicio),
                                  'dd/MM/yyyy'
                                )}
                              </span>
                              <span>
                                {entrega.data_fim
                                  ? `até ${formatDate(new Date(entrega.data_fim), 'dd/MM/yyyy')}`
                                  : 'Sem data de fim'}
                              </span>
                              {entrega.local && (
                                <span>📍 {entrega.local}</span>
                              )}
                            </div>
                          </div>
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${modalidadeInfo.cor}`}
                          >
                            {modalidadeInfo.label}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}
