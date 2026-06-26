'use client';

import { useState } from 'react';
import { CronogramaEntrada, Oferta } from '@rhub/catalogo';
import { formatDate, startOfMonth, endOfMonth } from 'date-fns';
import { ptBR } from 'date-fns/locale';

const MODALIDADE_LABELS: Record<string, { cor: string }> = {
  presencial: { cor: 'bg-blue-100 text-blue-800' },
  telepresencial: { cor: 'bg-cyan-100 text-cyan-800' },
  remoto: { cor: 'bg-violet-100 text-violet-800' },
  hibrido: { cor: 'bg-amber-100 text-amber-800' },
};

const MESES = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

export function ListaCronograma({
  cronograma: cronogramaInicial,
  ofertas,
  anoInicial,
}: {
  cronograma: CronogramaEntrada[];
  ofertas: Oferta[];
  anoInicial: number;
}) {
  const [ano, setAno] = useState(anoInicial);
  const [mesSelect, setMesSelect] = useState(0);
  const [ofertaIdSelect, setOfertaIdSelect] = useState('');

  let cronogramiFiltrado = cronogramaInicial;

  if (mesSelect > 0) {
    const dataInicio = startOfMonth(new Date(ano, mesSelect - 1, 1))
      .toISOString()
      .split('T')[0];
    const dataFim = endOfMonth(new Date(ano, mesSelect - 1, 1))
      .toISOString()
      .split('T')[0];
    cronogramiFiltrado = cronogramaInicial.filter(
      (e) => e.data_inicio >= dataInicio && e.data_inicio <= dataFim
    );
  } else {
    cronogramiFiltrado = cronogramaInicial.filter(
      (e) => e.data_inicio.startsWith(String(ano))
    );
  }

  if (ofertaIdSelect) {
    cronogramiFiltrado = cronogramiFiltrado.filter(
      (e) => e.oferta_id === ofertaIdSelect
    );
  }

  const cronogramPorMes = cronogramiFiltrado.reduce(
    (acc: Record<number, CronogramaEntrada[]>, entrega) => {
      const mes = new Date(entrega.data_inicio).getMonth();
      if (!acc[mes]) acc[mes] = [];
      acc[mes].push(entrega);
      return acc;
    },
    {}
  );

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="p-6 border-b border-gray-200 space-y-4">
        <div className="flex flex-wrap gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Ano
            </label>
            <select
              value={ano}
              onChange={(e) => setAno(Number(e.target.value))}
              className="px-3 py-2 border border-gray-300 rounded-md text-gray-900"
            >
              {[ano - 1, ano, ano + 1].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mês
            </label>
            <select
              value={mesSelect}
              onChange={(e) => setMesSelect(Number(e.target.value))}
              className="px-3 py-2 border border-gray-300 rounded-md text-gray-900"
            >
              <option value={0}>Todos os meses</option>
              {MESES.map((mes, idx) => (
                <option key={idx} value={idx + 1}>
                  {mes}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Curso
            </label>
            <select
              value={ofertaIdSelect}
              onChange={(e) => setOfertaIdSelect(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-md text-gray-900"
            >
              <option value="">Todos os cursos</option>
              {ofertas.filter((o) => o.ativo).map((oferta) => (
                <option key={oferta.id} value={oferta.id}>
                  {oferta.nome}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="p-6">
        {Object.keys(cronogramPorMes).length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500">Nenhuma turma no período selecionado</p>
          </div>
        ) : (
          <div className="space-y-8">
            {Object.entries(cronogramPorMes)
              .sort(([mesA], [mesB]) => Number(mesA) - Number(mesB))
              .map(([mes, entregas]) => (
                <div key={mes}>
                  <h3 className="text-lg font-semibold text-gray-900 mb-4">
                    {MESES[Number(mes)]} de {ano}
                  </h3>
                  <div className="space-y-3">
                    {entregas.map((entrega) => {
                      const modalidadeInfo = MODALIDADE_LABELS[entrega.modalidade] || {
                        cor: 'bg-gray-100 text-gray-800',
                      };
                      return (
                        <div
                          key={entrega.id}
                          className="flex items-start gap-4 p-4 border border-gray-200 rounded-lg hover:bg-gray-50"
                        >
                          <div className="flex-1">
                            <h4 className="font-medium text-gray-900">
                              {entrega.nome_oferta}
                            </h4>
                            <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-600">
                              <span>
                                📅 {formatDate(
                                  new Date(entrega.data_inicio),
                                  'dd/MM/yyyy'
                                )}
                              </span>
                              {entrega.data_fim && (
                                <span>
                                  até{' '}
                                  {formatDate(
                                    new Date(entrega.data_fim),
                                    'dd/MM/yyyy'
                                  )}
                                </span>
                              )}
                              {entrega.local && (
                                <span>📍 {entrega.local}</span>
                              )}
                            </div>
                          </div>
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-medium whitespace-nowrap ${modalidadeInfo.cor}`}
                          >
                            {entrega.modalidade}
                          </span>
                        </div>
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
