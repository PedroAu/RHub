'use client';

import type { PrevisaoFaturamento } from '@rhub/financeiro';
import { StatusBadge, type StatusTone } from '@/components/ui/layout';

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('pt-BR');
}

function statusTone(value: string): StatusTone {
  const normalized = value.toLowerCase();
  if (normalized.includes('pago')) return 'success';
  if (normalized.includes('liquidado')) return 'info';
  if (normalized.includes('empenhado')) return 'warning';
  return 'neutral';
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
      <table className="rhub-table min-w-[920px]">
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
              <td className="px-4 py-4 text-right text-sm font-medium text-slate-900 tabular-nums">
                Venda {previsao.venda_id.slice(0, 8)}
              </td>
              <td className="px-4 py-4 text-sm text-slate-700"><StatusBadge tone={statusTone(previsao.status)}>{previsao.status}</StatusBadge></td>
              <td className="px-4 py-4 text-right text-sm text-slate-700 tabular-nums">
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
