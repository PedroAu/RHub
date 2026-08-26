'use client';

import type { LucroPorCurso } from '@rhub/financeiro';

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function LucroPorCursoTable({ cursos }: { cursos: LucroPorCurso[] }) {
  if (cursos.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhum curso consolidado</p>
        <p className="mt-2 text-sm text-slate-500">
          O ranking aparece quando houver receita paga e custos diretos por entrega.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="rhub-table min-w-[920px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Curso</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Tipo</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Receita paga</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Custos diretos</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Margem</th>
          </tr>
        </thead>
        <tbody>
          {cursos.map((curso) => (
            <tr key={curso.oferta_id} className="border-b border-slate-100 hover:bg-slate-50/70">
              <td className="px-4 py-4 text-sm font-medium text-slate-900">{curso.curso}</td>
              <td className="px-4 py-4 text-sm text-slate-700">{curso.tipo}</td>
              <td className="px-4 py-4 text-right text-sm text-slate-700 tabular-nums">{formatCurrency(curso.receita_paga)}</td>
              <td className="px-4 py-4 text-right text-sm text-slate-700 tabular-nums">{formatCurrency(curso.custos_diretos)}</td>
              <td className="px-4 py-4 text-right text-sm font-semibold text-emerald-700 tabular-nums">
                {formatCurrency(curso.margem_contribuicao)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
