'use client';

import type { LucroPorCanal } from '@rhub/financeiro';

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function LucroPorCanalTable({ canais }: { canais: LucroPorCanal[] }) {
  if (canais.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhum canal consolidado</p>
        <p className="mt-2 text-sm text-slate-500">
          O comparativo aparece quando vendas e custos proporcionais tiverem sido lançados.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="rhub-table min-w-[860px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Canal</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Receita paga</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Custos proporcionais</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Lucro</th>
          </tr>
        </thead>
        <tbody>
          {canais.map((canal) => (
            <tr key={canal.canal_id} className="border-b border-slate-100 hover:bg-slate-50/70">
              <td className="px-4 py-4 text-sm font-medium text-slate-900">{canal.canal}</td>
              <td className="px-4 py-4 text-right text-sm text-slate-700 tabular-nums">{formatCurrency(canal.receita_paga)}</td>
              <td className="px-4 py-4 text-right text-sm text-slate-700 tabular-nums">
                {formatCurrency(canal.custos_proporcionais)}
              </td>
              <td className="px-4 py-4 text-right text-sm font-semibold text-emerald-700 tabular-nums">
                {formatCurrency(canal.lucro_canal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
