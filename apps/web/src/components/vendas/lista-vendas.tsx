'use client';

import type {
  Canal,
  Cliente,
  ItemVenda,
  Participante,
  Venda,
} from '@rhub/shared';

const STATUS_LABELS: Record<Venda['status'], { label: string; className: string }> = {
  Proposta: { label: 'Proposta', className: 'bg-slate-100 text-slate-700' },
  Empenhado: { label: 'Empenhado', className: 'bg-amber-100 text-amber-800' },
  Realizado: { label: 'Realizado', className: 'bg-indigo-100 text-indigo-800' },
  NFEmitida: { label: 'NF Emitida', className: 'bg-cyan-100 text-cyan-800' },
  Liquidado: { label: 'Liquidado', className: 'bg-emerald-100 text-emerald-800' },
  Pago: { label: 'Pago', className: 'bg-emerald-200 text-emerald-900' },
};

function formatarNotaFiscal(notaFiscal: Venda['nota_fiscal']) {
  if (!notaFiscal || typeof notaFiscal !== 'object') {
    return 'Sem NF';
  }

  const nf = notaFiscal as Record<string, unknown>;
  const numero = typeof nf.numero === 'string' ? nf.numero : '';
  const status = typeof nf.status === 'string' ? nf.status : '';

  return [numero, status].filter(Boolean).join(' • ') || 'NF registrada';
}

export function ListaVendas({
  vendas,
  clientes,
  canais,
  itens,
  participantes,
}: {
  vendas: Venda[];
  clientes: Cliente[];
  canais: Canal[];
  itens: ItemVenda[];
  participantes: Participante[];
}) {
  const clientesPorId = new Map(clientes.map((cliente) => [cliente.id, cliente]));
  const canaisPorId = new Map(canais.map((canal) => [canal.id, canal]));

  if (vendas.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhuma venda registrada</p>
        <p className="mt-2 text-sm text-slate-500">
          Crie a primeira venda para começar a alimentar o ciclo do empenho.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[960px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Venda</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Cliente</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Canal</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Status</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Resumo</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">NF</th>
          </tr>
        </thead>
        <tbody>
          {vendas.map((venda) => {
            const cliente = clientesPorId.get(venda.cliente_id);
            const canal = canaisPorId.get(venda.canal_id ?? '');
            const vendaItens = itens.filter((item) => item.venda_id === venda.id);
            const vendaParticipantes = participantes.filter(
              (participante) => participante.venda_id === venda.id
            );
            const status = STATUS_LABELS[venda.status];

            return (
              <tr key={venda.id} className="border-b border-slate-100 align-top hover:bg-slate-50/70">
                <td className="px-4 py-4">
                  <div className="font-medium text-slate-900">
                    {venda.responsavel_nome || `Venda ${venda.id.slice(0, 8)}`}
                  </div>
                  <div className="mt-1 text-sm text-slate-500">
                    {new Date(venda.data_proposta).toLocaleDateString('pt-BR')}
                  </div>
                </td>
                <td className="px-4 py-4">
                  <div className="font-medium text-slate-900">
                    {cliente?.razao_social_ou_nome ?? venda.cliente_id}
                  </div>
                  <div className="mt-1 text-sm text-slate-500">
                    {cliente?.natureza === 'publico' ? 'Público' : 'Privado'}
                  </div>
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">
                  {canal?.nome ?? 'Sem canal'}
                </td>
                <td className="px-4 py-4">
                  <span
                    className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
                  >
                    {status.label}
                  </span>
                </td>
                <td className="px-4 py-4 text-sm text-slate-600">
                  {vendaItens.length} item(ns) • {vendaParticipantes.length} participante(s)
                </td>
                <td className="px-4 py-4 text-sm text-slate-600">
                  {formatarNotaFiscal(venda.nota_fiscal)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
