import Link from 'next/link';
import { requireAuth } from '@rhub/auth';
import { gerarRelatorioCapacidade } from '@rhub/capacidade';
import { ResumoCapacidade } from '@/components/capacidade/resumo-capacidade';
import { normalizarPeriodoCapacidade } from '@/lib/capacidade-periodo';
import { createClient } from '@/lib/supabase/server';
import { PageHeader, SectionHeader, Surface } from '@/components/ui/layout';

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

export default async function CapacidadePage({
  searchParams,
}: {
  searchParams?: SearchParamsInput;
}) {
  await requireAuth();
  const params = (await searchParams) ?? {};
  const periodo = normalizarPeriodoCapacidade(params);
  const client = await createClient();
  const relatorio = await gerarRelatorioCapacidade(periodo.inicio, periodo.fim, { client });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Capacidade e contratação"
        title="Carga por área"
        description="Compare horas equivalentes planejadas com a disponibilidade de Comercial, Marketing, Operacional e Financeira."
        actions={<Link href="/painel/roadmap" className="rounded-md border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">Ver roadmap</Link>}
      />

      <Surface>
        <SectionHeader title="Período" description="A visão principal é mensal; use intervalos menores para detalhamento semanal." />
        <div className="p-5 sm:p-6">
        <form action="/capacidade" className="mt-5 flex flex-wrap items-end gap-4">
          <div>
            <label htmlFor="capacidade-inicio" className="mb-1 block text-sm font-medium text-slate-700">
              Início
            </label>
            <input
              id="capacidade-inicio"
              name="inicio"
              type="date"
              defaultValue={periodo.inicio}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="capacidade-fim" className="mb-1 block text-sm font-medium text-slate-700">
              Fim
            </label>
            <input
              id="capacidade-fim"
              name="fim"
              type="date"
              defaultValue={periodo.fim}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Aplicar
          </button>
          <Link
            href="/capacidade"
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Mês atual
          </Link>
        </form>
        </div>
      </Surface>

      <aside className="rounded-md border border-cyan-200 bg-cyan-50 px-4 py-3 text-sm text-cyan-900">
        O sinal “avaliar contratação” é apoio gerencial. Ele não cria vaga, não altera
        jornada e não substitui a decisão humana.
      </aside>

      <ResumoCapacidade relatorio={relatorio} />
    </div>
  );
}
