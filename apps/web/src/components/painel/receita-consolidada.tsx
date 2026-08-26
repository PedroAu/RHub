'use client';

import type { ReceitaConsolidada } from '@rhub/financeiro';

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatCompetencia(value: string) {
  return new Date(value).toLocaleDateString('pt-BR', {
    month: 'short',
    year: 'numeric',
  });
}

export function ReceitaConsolidadaTable({
  receitas,
  periodo,
}: {
  receitas: ReceitaConsolidada[];
  periodo: string;
}) {
  if (receitas.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhuma receita consolidada</p>
        <p className="mt-2 text-sm text-slate-500">
          Os recortes aparecem quando houver pagamentos registrados.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="rhub-table min-w-[920px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">
              {periodo === 'mensal' ? 'Mês' : periodo === 'trimestral' ? 'Trimestre' : 'Ano'}
            </th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Pago</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Liquidado</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Pendente</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Previsto</th>
          </tr>
        </thead>
        <tbody>
          {receitas.map((receita) => (
            <tr key={receita.competencia} className="border-b border-slate-100 hover:bg-slate-50/70">
              <td className="px-4 py-4 text-sm font-medium text-slate-900">
                {periodo === 'mensal' ? formatCompetencia(receita.competencia) : receita.competencia}
              </td>
              <td className="px-4 py-4 text-right text-sm text-emerald-700 tabular-nums">{formatCurrency(receita.receita_paga)}</td>
              <td className="px-4 py-4 text-right text-sm text-amber-700 tabular-nums">{formatCurrency(receita.receita_liquidada)}</td>
              <td className="px-4 py-4 text-right text-sm text-slate-700 tabular-nums">{formatCurrency(receita.receita_pendente)}</td>
              <td className="px-4 py-4 text-right text-sm font-medium text-slate-900 tabular-nums">
                {formatCurrency(receita.receita_total_prevista)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
