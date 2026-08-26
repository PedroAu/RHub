'use client';

import Link from 'next/link';
import type { Canal, DespesaNaoDireta } from '@rhub/shared';
import { BotaoExcluirDespesa } from './botao-excluir-despesa';

const TIPO_LABELS: Record<DespesaNaoDireta['tipo'], string> = {
  overhead_fixo: 'Overhead fixo',
  proporcional: 'Proporcional',
};

const CATEGORIA_LABELS: Record<DespesaNaoDireta['categoria'], string> = {
  equipe: 'Equipe',
  aluguel: 'Aluguel',
  internet: 'Internet',
  energia: 'Energia',
  marketing: 'Marketing',
  impostos: 'Impostos',
  outro: 'Outro',
};

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

function formatCompetencia(value: string) {
  return new Date(value).toLocaleDateString('pt-BR', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  });
}

export function ListaDespesasNaoDiretas({ despesas, canais }: { despesas: DespesaNaoDireta[]; canais: Canal[] }) {
  const canaisPorId = new Map(canais.map((canal) => [canal.id, canal]));

  if (despesas.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhuma despesa não direta registrada</p>
        <p className="mt-2 text-sm text-slate-500">
          Cadastre overhead ou despesas proporcionais para consolidar o mês.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[1080px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Tipo</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Categoria</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Descrição</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Competência</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Canal</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Valor</th>
            <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">Ações</th>
          </tr>
        </thead>
        <tbody>
          {despesas.map((despesa) => (
            <tr key={despesa.id} className="border-b border-slate-100 hover:bg-slate-50/70">
              <td className="px-4 py-4 text-sm text-slate-900">{TIPO_LABELS[despesa.tipo]}</td>
              <td className="px-4 py-4 text-sm text-slate-700">{CATEGORIA_LABELS[despesa.categoria]}</td>
              <td className="px-4 py-4 text-sm text-slate-700">{despesa.descricao || 'Sem descrição'}</td>
              <td className="px-4 py-4 text-sm text-slate-700">{formatCompetencia(despesa.competencia)}</td>
              <td className="px-4 py-4 text-sm text-slate-700">
                {despesa.canal_id ? (canaisPorId.get(despesa.canal_id)?.nome ?? despesa.canal_id) : 'Todos os canais'}
              </td>
              <td className="px-4 py-4 text-sm font-medium text-slate-900">{formatCurrency(despesa.valor)}</td>
              <td className="px-4 py-4">
                <div className="flex items-start justify-end gap-3">
                  <Link
                    href={`/despesas?despesa=${despesa.id}#form-despesa-nao-direta`}
                    className="text-sm font-semibold text-emerald-700 transition hover:text-emerald-900"
                  >
                    Editar
                  </Link>
                  <BotaoExcluirDespesa id={despesa.id} tipo="despesa_nao_direta" />
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
