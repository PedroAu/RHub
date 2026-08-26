'use client';

import Link from 'next/link';
import type { CustoDireto, Entrega } from '@rhub/shared';
import { BotaoExcluirDespesa } from './botao-excluir-despesa';

const CATEGORIA_LABELS: Record<CustoDireto['categoria'], string> = {
  instrutor: 'Instrutor',
  transmissao: 'Transmissão',
  transporte: 'Transporte',
  aluguel_espaco: 'Aluguel de espaço',
  coffee: 'Coffee break',
  material: 'Material',
  estadia: 'Estadia',
};

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('pt-BR');
}

export function ListaCustosDiretos({ custos, entregas }: { custos: CustoDireto[]; entregas: Entrega[] }) {
  const entregasPorId = new Map(entregas.map((entrega) => [entrega.id, entrega]));

  if (custos.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhum custo direto registrado</p>
        <p className="mt-2 text-sm text-slate-500">Lance custos por entrega para alimentar a margem de contribuição.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[980px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Entrega</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Categoria</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Descrição</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Data</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Valor</th>
            <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">Ações</th>
          </tr>
        </thead>
        <tbody>
          {custos.map((custo) => {
            const entrega = entregasPorId.get(custo.entrega_id);

            return (
              <tr key={custo.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                <td className="px-4 py-4 text-sm text-slate-900">
                  <div className="font-medium">{entrega ? `Entrega ${entrega.id.slice(0, 8)}` : custo.entrega_id}</div>
                  <div className="mt-1 text-slate-500">Oferta {entrega?.oferta_id.slice(0, 8) ?? 'não encontrada'}</div>
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">{CATEGORIA_LABELS[custo.categoria]}</td>
                <td className="px-4 py-4 text-sm text-slate-700">{custo.descricao || 'Sem descrição'}</td>
                <td className="px-4 py-4 text-sm text-slate-700">{formatDate(custo.data)}</td>
                <td className="px-4 py-4 text-sm font-medium text-slate-900">{formatCurrency(custo.valor)}</td>
                <td className="px-4 py-4">
                  <div className="flex items-start justify-end gap-3">
                    <Link
                      href={`/despesas?custo=${custo.id}#form-custo-direto`}
                      className="text-sm font-semibold text-emerald-700 transition hover:text-emerald-900"
                    >
                      Editar
                    </Link>
                    <BotaoExcluirDespesa id={custo.id} tipo="custo_direto" />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
