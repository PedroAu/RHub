import { requireAuth } from '@rhub/auth';
import { createProposalDownloadUrl, listProposals } from '@rhub/documentos';
import { HistoricoPropostas } from '@/components/documentos/historico-propostas';
import { createClient } from '@/lib/supabase/server';

export default async function DocumentosPage() {
  await requireAuth();
  const client = await createClient();
  const proposals = await listProposals({ limit: 100 }, { client });
  const proposalsWithUrls = await Promise.all(proposals.map(async (proposal) => ({
    ...proposal,
    download_url: proposal.status === 'draft' || proposal.status === 'released'
      ? await createProposalDownloadUrl(proposal.id, { client })
      : null,
  })));

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">
          Documentos comerciais
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">Propostas comerciais</h1>
        <p className="mt-2 max-w-3xl text-slate-600">
          Consulte revisões, validade e PDFs privados gerados a partir das vendas.
        </p>
      </header>

      <aside className="rounded-2xl border border-cyan-200 bg-cyan-50 px-5 py-4 text-sm text-cyan-900">
        A geração e a liberação são executadas pelo CLI após revisão humana. Esta tela é
        somente observacional e nunca envia propostas automaticamente.
      </aside>

      <HistoricoPropostas proposals={proposalsWithUrls} />
    </div>
  );
}
