'use client';

import type { Pagamento, Venda } from '@rhub/shared';

const STATUS_LABELS: Record<Pagamento['status'], { label: string; className: string }> = {
  pendente: { label: 'Pendente', className: 'bg-slate-100 text-slate-700' },
  liquidado: { label: 'Liquidado', className: 'bg-amber-100 text-amber-800' },
  pago: { label: 'Pago', className: 'bg-emerald-100 text-emerald-800' },
};

const FORMA_LABELS: Record<Pagamento['forma'], string> = {
  deposito: 'Depósito',
  boleto: 'Boleto',
  empenho: 'Empenho',
  cartao: 'Cartão',
};

export function ListaPagamentos({
  pagamentos,
  vendas,
}: {
  pagamentos: Pagamento[];
  vendas: Venda[];
}) {
  const vendasPorId = new Map(vendas.map((venda) => [venda.id, venda]));

  if (pagamentos.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhum pagamento registrado</p>
        <p className="mt-2 text-sm text-slate-500">
          Registre a primeira parcela para alimentar a receita do Financeiro.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[880px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Venda</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Forma</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Valor</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Vencimento</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Status</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Parcela</th>
          </tr>
        </thead>
        <tbody>
          {pagamentos.map((pagamento) => {
            const venda = vendasPorId.get(pagamento.venda_id);
            const status = STATUS_LABELS[pagamento.status];

            return (
              <tr key={pagamento.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                <td className="px-4 py-4 text-sm text-slate-900">
                  {venda?.responsavel_nome || `Venda ${pagamento.venda_id.slice(0, 8)}`}
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">
                  {FORMA_LABELS[pagamento.forma]}
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">
                  {pagamento.valor.toLocaleString('pt-BR', {
                    style: 'currency',
                    currency: 'BRL',
                  })}
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">
                  {pagamento.vencimento
                    ? new Date(pagamento.vencimento).toLocaleDateString('pt-BR')
                    : 'Sem vencimento'}
                </td>
                <td className="px-4 py-4">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
                  >
                    {status.label}
                  </span>
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">{pagamento.parcela_num}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
