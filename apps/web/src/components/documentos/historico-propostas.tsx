import type { ProposalHistoryItem } from '@rhub/documentos';

type ProposalWithUrl = ProposalHistoryItem & { download_url: string | null };

const STATUS: Record<ProposalHistoryItem['status'], { label: string; className: string }> = {
  generating: { label: 'Gerando', className: 'bg-sky-100 text-sky-800' },
  draft: { label: 'Em revisão', className: 'bg-amber-100 text-amber-800' },
  released: { label: 'Liberada', className: 'bg-emerald-100 text-emerald-800' },
  failed: { label: 'Falhou', className: 'bg-rose-100 text-rose-800' },
};

function formatDate(value: string | null) {
  if (!value) return '—';
  const date = new Date(`${value.slice(0, 10)}T12:00:00.000Z`);
  return Number.isNaN(date.valueOf()) ? value : date.toLocaleDateString('pt-BR');
}

export function HistoricoPropostas({ proposals }: { proposals: ProposalWithUrl[] }) {
  if (proposals.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-10 text-center text-slate-600">
        Nenhuma proposta foi gerada. Use o CLI para criar a primeira revisão.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px]">
          <caption className="sr-only">Histórico de propostas comerciais</caption>
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50">
              <th scope="col" className="px-5 py-3 text-left text-sm font-semibold text-slate-900">Proposta</th>
              <th scope="col" className="px-5 py-3 text-left text-sm font-semibold text-slate-900">Status</th>
              <th scope="col" className="px-5 py-3 text-left text-sm font-semibold text-slate-900">Revisão</th>
              <th scope="col" className="px-5 py-3 text-left text-sm font-semibold text-slate-900">Emissão</th>
              <th scope="col" className="px-5 py-3 text-left text-sm font-semibold text-slate-900">Validade</th>
              <th scope="col" className="px-5 py-3 text-left text-sm font-semibold text-slate-900">Liberada em</th>
              <th scope="col" className="px-5 py-3 text-left text-sm font-semibold text-slate-900">PDF</th>
            </tr>
          </thead>
          <tbody>
            {proposals.map((proposal) => {
              const status = STATUS[proposal.status];
              return (
                <tr key={proposal.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-5 py-4 text-sm font-semibold text-slate-900">{proposal.public_identifier}</td>
                  <td className="px-5 py-4 text-sm">
                    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}>
                      {status.label}
                    </span>
                  </td>
                  <td className="px-5 py-4 text-sm text-slate-700">R{String(proposal.revision).padStart(2, '0')}</td>
                  <td className="px-5 py-4 text-sm text-slate-700">{formatDate(proposal.issue_date)}</td>
                  <td className="px-5 py-4 text-sm text-slate-700">{formatDate(proposal.valid_until)}</td>
                  <td className="px-5 py-4 text-sm text-slate-700">{formatDate(proposal.released_at)}</td>
                  <td className="px-5 py-4 text-sm">
                    {proposal.download_url ? (
                      <a
                        href={proposal.download_url}
                        target="_blank"
                        rel="noreferrer"
                        className="font-medium text-emerald-700 underline-offset-4 hover:underline"
                      >
                        Baixar
                      </a>
                    ) : (
                      <span className="text-slate-400">Indisponível</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
