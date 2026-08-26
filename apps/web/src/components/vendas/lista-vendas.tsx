'use client';

import type { Canal, Cliente, ItemVenda, Participante, Venda } from '@rhub/shared';

const STATUS_LABELS: Record<Venda['status'], { label: string; className: string }> = {
  Proposta: { label: 'Proposta', className: 'bg-slate-100 text-slate-700' },
  Empenhado: { label: 'Empenhado', className: 'bg-amber-100 text-amber-800' },
  Realizado: { label: 'Realizado', className: 'bg-indigo-100 text-indigo-800' },
  NFEmitida: { label: 'NF Emitida', className: 'bg-cyan-100 text-cyan-800' },
  Liquidado: {
    label: 'Liquidado',
    className: 'bg-emerald-100 text-emerald-800',
  },
  Pago: { label: 'Pago', className: 'bg-emerald-200 text-emerald-900' },
};

export const STATUS_CICLO_EMPENHO: Venda['status'][] = [
  'Proposta',
  'Empenhado',
  'Realizado',
  'NFEmitida',
  'Liquidado',
  'Pago',
];

export function agruparVendasPorStatus(vendas: Venda[]) {
  const grupos = new Map<Venda['status'], Venda[]>(
    STATUS_CICLO_EMPENHO.map((status) => [status, []])
  );

  for (const venda of vendas) {
    grupos.get(venda.status)?.push(venda);
  }

  return grupos;
}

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
  const itensPorVenda = new Map<string, number>();
  const participantesPorVenda = new Map<string, number>();

  for (const item of itens) {
    itensPorVenda.set(item.venda_id, (itensPorVenda.get(item.venda_id) ?? 0) + 1);
  }

  for (const participante of participantes) {
    participantesPorVenda.set(
      participante.venda_id,
      (participantesPorVenda.get(participante.venda_id) ?? 0) + 1
    );
  }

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

  const vendasPorStatus = agruparVendasPorStatus(vendas);

  return (
    <div className="overflow-x-auto p-4">
      <div
        className="grid min-w-[1320px] grid-cols-6 gap-4"
        aria-label="Pipeline do ciclo do empenho"
      >
        {STATUS_CICLO_EMPENHO.map((statusKey) => {
          const status = STATUS_LABELS[statusKey];
          const vendasDoStatus = vendasPorStatus.get(statusKey) ?? [];
          const headingId = `pipeline-status-${statusKey}`;

          return (
            <section
              key={statusKey}
              aria-labelledby={headingId}
              data-status={statusKey}
              className="min-w-0 rounded-xl bg-slate-50 p-3"
            >
              <div className="mb-3 flex items-center justify-between gap-2">
                <h3 id={headingId} className="text-sm font-semibold text-slate-900">
                  {status.label}
                </h3>
                <span
                  className={`inline-flex min-w-7 justify-center rounded-full px-2 py-1 text-xs font-semibold ${status.className}`}
                  aria-label={`${vendasDoStatus.length} venda(s) em ${status.label}`}
                >
                  {vendasDoStatus.length}
                </span>
              </div>

              {vendasDoStatus.length === 0 ? (
                <p className="rounded-lg border border-dashed border-slate-200 px-3 py-5 text-center text-xs text-slate-500">
                  Nenhuma venda nesta etapa
                </p>
              ) : (
                <div className="space-y-3">
                  {vendasDoStatus.map((venda) => {
                    const cliente = clientesPorId.get(venda.cliente_id);
                    const canal = canaisPorId.get(venda.canal_id ?? '');

                    return (
                      <article
                        key={venda.id}
                        className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm"
                      >
                        <h4 className="font-medium text-slate-900">
                          {venda.responsavel_nome || `Venda ${venda.id.slice(0, 8)}`}
                        </h4>
                        <p className="mt-1 text-sm text-slate-700">
                          {cliente?.razao_social_ou_nome ?? venda.cliente_id}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">
                          {cliente?.natureza === 'publico' ? 'Público' : 'Privado'} •{' '}
                          {canal?.nome ?? 'Sem canal'}
                        </p>
                        <p className="mt-3 text-xs text-slate-500">
                          {new Date(venda.data_proposta).toLocaleDateString('pt-BR')}
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          {itensPorVenda.get(venda.id) ?? 0} item(ns) •{' '}
                          {participantesPorVenda.get(venda.id) ?? 0} participante(s)
                        </p>
                        <p className="mt-1 text-xs text-slate-600">
                          {formatarNotaFiscal(venda.nota_fiscal)}
                        </p>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
