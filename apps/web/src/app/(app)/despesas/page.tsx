import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { requireAuth } from '@rhub/auth';
import type { Canal, Entrega } from '@rhub/shared';
import { FormularioCustoDireto } from '@/components/despesas/formulario-custo-direto';
import { FormularioDespesaNaoDireta } from '@/components/despesas/formulario-despesa-nao-direta';
import { ListaCustosDiretos } from '@/components/despesas/lista-custos-diretos';
import { ListaDespesasNaoDiretas } from '@/components/despesas/lista-despesas-nao-diretas';
import { ListaMargemEntrega } from '@/components/despesas/lista-margem-entrega';

async function createSupabaseClient() {
  const cookieStore = await cookies();
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        },
      },
    }
  );
}

async function loadFinanceData() {
  const supabase = await createSupabaseClient();
  const [entregasResult, canaisResult, custosResult, despesasResult, margemResult] =
    await Promise.all([
      supabase.from('entrega').select('*').order('data_inicio', { ascending: false }),
      supabase.from('canal').select('*').order('nome', { ascending: true }),
      supabase.from('custo_direto').select('*').order('data', { ascending: false }),
      supabase.from('despesa_nao_direta').select('*').order('competencia', { ascending: false }),
      supabase.from('vw_margem_entrega').select('*'),
    ]);

  return {
    entregas: (entregasResult.data ?? []) as Entrega[],
    canais: (canaisResult.data ?? []) as Canal[],
    custosDiretos: custosResult.data ?? [],
    despesasNaoDiretas: despesasResult.data ?? [],
    margemEntrega: margemResult.data ?? [],
  };
}

export default async function DespesasPage() {
  await requireAuth();
  const data = await loadFinanceData();

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">
          Financeiro
        </p>
        <h1 className="text-3xl font-bold text-slate-900">Despesas e margem</h1>
        <p className="max-w-3xl text-slate-600">
          Lance custos diretos por turma, despesas de overhead e acompanhe a margem de
          contribuição por entrega.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="text-xl font-semibold text-slate-900">Novo custo direto</h2>
          <p className="text-sm text-slate-500">
            Custos vinculados à entrega que entram diretamente na margem do MVP.
          </p>
        </div>
        <FormularioCustoDireto entregas={data.entregas} />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="text-xl font-semibold text-slate-900">Nova despesa não direta</h2>
          <p className="text-sm text-slate-500">
            Overhead fixo ou proporcional, sem vínculo obrigatório à entrega.
          </p>
        </div>
        <FormularioDespesaNaoDireta canais={data.canais} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Custos diretos</h2>
        </div>
        <ListaCustosDiretos custos={data.custosDiretos} entregas={data.entregas} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Despesas não diretas</h2>
        </div>
        <ListaDespesasNaoDiretas despesas={data.despesasNaoDiretas} canais={data.canais} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Margem por entrega</h2>
        </div>
        <ListaMargemEntrega margens={data.margemEntrega} />
      </section>
    </div>
  );
}
