'use client';

import type { PrevisaoFaturamento } from '@rhub/financeiro';

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('pt-BR');
}

export function PrevisaoFaturamentoTable({
  previsoes,
}: {
  previsoes: PrevisaoFaturamento[];
}) {
  if (previsoes.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhuma previsão disponível</p>
        <p className="mt-2 text-sm text-slate-500">
          A projeção aparece para vendas empenhadas ou liquidadas com valor ainda a receber.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[920px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Venda</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Status</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Empenhado em</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Valor a receber</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Janela prevista</th>
          </tr>
        </thead>
        <tbody>
          {previsoes.map((previsao) => (
            <tr key={previsao.venda_id} className="border-b border-slate-100 hover:bg-slate-50/70">
              <td className="px-4 py-4 text-sm font-medium text-slate-900">
                Venda {previsao.venda_id.slice(0, 8)}
              </td>
              <td className="px-4 py-4 text-sm text-slate-700">{previsao.status}</td>
              <td className="px-4 py-4 text-sm text-slate-700">
                {previsao.empenhado_em ? formatDate(previsao.empenhado_em) : 'Sem histórico'}
              </td>
              <td className="px-4 py-4 text-sm font-medium text-slate-900">
                {formatCurrency(previsao.valor_a_receber)}
              </td>
              <td className="px-4 py-4 text-sm text-slate-700">
                {formatDate(previsao.data_prevista_min)} a {formatDate(previsao.data_prevista_max)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
