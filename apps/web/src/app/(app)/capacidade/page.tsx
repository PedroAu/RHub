import Link from 'next/link';
import { requireAuth } from '@rhub/auth';
import { gerarRelatorioCapacidade } from '@rhub/capacidade';
import { ResumoCapacidade } from '@/components/capacidade/resumo-capacidade';
import { normalizarPeriodoCapacidade } from '@/lib/capacidade-periodo';
import { createClient } from '@/lib/supabase/server';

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
    <div className="space-y-8">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">
            Capacidade e contratação
          </p>
          <h1 className="mt-2 text-3xl font-bold text-slate-900">Carga por área</h1>
          <p className="mt-2 max-w-3xl text-slate-600">
            Compare horas equivalentes planejadas com a disponibilidade de Comercial,
            Marketing, Operacional e Financeira.
          </p>
        </div>
        <Link
          href="/painel/roadmap"
          className="w-fit rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Ver roadmap
        </Link>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-slate-900">Período</h2>
        <p className="mt-1 text-sm text-slate-500">
          A visão principal é mensal; use intervalos menores para detalhamento semanal.
        </p>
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
      </section>

      <aside className="rounded-2xl border border-cyan-200 bg-cyan-50 px-5 py-4 text-sm text-cyan-900">
        O sinal “avaliar contratação” é apoio gerencial. Ele não cria vaga, não altera
        jornada e não substitui a decisão humana.
      </aside>

      <ResumoCapacidade relatorio={relatorio} />
    </div>
  );
}
