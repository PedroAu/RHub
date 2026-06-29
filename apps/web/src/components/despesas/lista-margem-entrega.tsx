'use client';

import type { MargemEntrega } from '@rhub/financeiro';

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function ListaMargemEntrega({ margens }: { margens: MargemEntrega[] }) {
  if (margens.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhuma margem calculada</p>
        <p className="mt-2 text-sm text-slate-500">
          A margem aparece quando a entrega já tem receita paga e custos diretos lançados.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Entrega</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Oferta</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Receita paga</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Custos diretos</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Margem</th>
          </tr>
        </thead>
        <tbody>
          {margens.map((margem) => {
            const positiva = margem.margem_contribuicao >= 0;

            return (
              <tr key={margem.entrega_id} className="border-b border-slate-100 hover:bg-slate-50/70">
                <td className="px-4 py-4 text-sm text-slate-900">
                  Entrega {margem.entrega_id.slice(0, 8)}
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">
                  Oferta {margem.oferta_id.slice(0, 8)}
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">
                  {formatCurrency(margem.receita_paga)}
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">
                  {formatCurrency(margem.custos_diretos)}
                </td>
                <td
                  className={`px-4 py-4 text-sm font-semibold ${
                    positiva ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {formatCurrency(margem.margem_contribuicao)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
