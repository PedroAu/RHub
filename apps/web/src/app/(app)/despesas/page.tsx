import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { requireAuth } from '@rhub/auth';
import type { Canal, CustoDireto, DespesaNaoDireta, Entrega } from '@rhub/shared';
import { FormularioCustoDireto } from '@/components/despesas/formulario-custo-direto';
import { FormularioDespesaNaoDireta } from '@/components/despesas/formulario-despesa-nao-direta';
import { ListaCustosDiretos } from '@/components/despesas/lista-custos-diretos';
import { ListaDespesasNaoDiretas } from '@/components/despesas/lista-despesas-nao-diretas';
import { ListaMargemEntrega } from '@/components/despesas/lista-margem-entrega';
import { PageHeader, SectionHeader, Surface } from '@/components/ui/layout';

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

async function createSupabaseClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
  });
}

async function loadFinanceData() {
  const supabase = await createSupabaseClient();
  const [entregasResult, canaisResult, custosResult, despesasResult, margemResult] = await Promise.all([
    supabase.from('entrega').select('*').order('data_inicio', { ascending: false }),
    supabase.from('canal').select('*').order('nome', { ascending: true }),
    supabase.from('custo_direto').select('*').order('data', { ascending: false }),
    supabase.from('despesa_nao_direta').select('*').order('competencia', { ascending: false }),
    supabase.from('vw_margem_entrega').select('*'),
  ]);

  return {
    entregas: (entregasResult.data ?? []) as Entrega[],
    canais: (canaisResult.data ?? []) as Canal[],
    custosDiretos: (custosResult.data ?? []) as CustoDireto[],
    despesasNaoDiretas: (despesasResult.data ?? []) as DespesaNaoDireta[],
    margemEntrega: margemResult.data ?? [],
  };
}

export default async function DespesasPage({ searchParams }: { searchParams?: SearchParamsInput }) {
  await requireAuth();
  const params = (await searchParams) ?? {};
  const data = await loadFinanceData();
  const custoEmEdicao = data.custosDiretos.find((custo) => custo.id === getSingleValue(params.custo));
  const despesaEmEdicao = data.despesasNaoDiretas.find((despesa) => despesa.id === getSingleValue(params.despesa));

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Financeiro" title="Despesas e margem" description="Lance custos diretos por turma, despesas de overhead e acompanhe a margem de contribuição por entrega." />

      <Surface
        id="form-custo-direto"
        className="scroll-mt-6"
      >
        <SectionHeader title={custoEmEdicao ? 'Editar custo direto' : 'Novo custo direto'} description={custoEmEdicao
          ? 'Revise os campos e salve para recalcular os indicadores financeiros.'
          : 'Custos vinculados à entrega que entram diretamente na margem do MVP.'} />
        <div className="p-5 sm:p-6">
          {/* O formulário mantém a distinção operacional entre custo direto e overhead. */}
          <FormularioCustoDireto entregas={data.entregas} custo={custoEmEdicao} />
        </div>
      </Surface>

      <Surface
        id="form-despesa-nao-direta"
        className="scroll-mt-6"
      >
        <SectionHeader title={despesaEmEdicao ? 'Editar despesa não direta' : 'Nova despesa não direta'} description={despesaEmEdicao
          ? 'Revise a classificação e salve para atualizar os consolidados.'
          : 'Overhead fixo ou proporcional, sem vínculo obrigatório à entrega.'} />
        <div className="p-5 sm:p-6"><FormularioDespesaNaoDireta canais={data.canais} despesa={despesaEmEdicao} /></div>
      </Surface>

      <Surface>
        <SectionHeader title="Custos diretos" description="Custos vinculados às entregas e considerados na margem." />
        <ListaCustosDiretos custos={data.custosDiretos} entregas={data.entregas} />
      </Surface>

      <Surface>
        <SectionHeader title="Despesas não diretas" description="Overhead fixo ou proporcional, separado da margem de contribuição." />
        <ListaDespesasNaoDiretas despesas={data.despesasNaoDiretas} canais={data.canais} />
      </Surface>

      <Surface>
        <SectionHeader title="Margem por entrega" description="Leitura operacional da receita paga, custos diretos e margem." />
        <ListaMargemEntrega margens={data.margemEntrega} />
      </Surface>
    </div>
  );
}
