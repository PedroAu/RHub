import { requireAuth } from '@rhub/auth';
import {
  aggregateReceita,
  listarLucroPorCanal,
  listarLucroPorCurso,
  listarLucroLiquidoPorCursoComRateio,
  listarPrevisaoFaturamento,
  listarReceitaConsolidada,
  type PeriodoAgregacao,
} from '@rhub/financeiro';
import { LucroLiquidoPorCursoTable } from '@/components/painel/lucro-liquido-por-curso';
import { LucroPorCanalTable } from '@/components/painel/lucro-por-canal';
import { LucroPorCursoTable } from '@/components/painel/lucro-por-curso';
import { PrevisaoFaturamentoTable } from '@/components/painel/previsao-faturamento';
import { ReceitaConsolidadaTable } from '@/components/painel/receita-consolidada';
import { ComparisonBars } from '@/components/painel/comparison-bars';
import { PainelFilters } from '@/components/painel/painel-filters';
import { ReceitaTrend } from '@/components/painel/receita-trend';
import { EmptyState, PageHeader, SectionHeader, Surface } from '@/components/ui/layout';

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getPeriodo(value: string | string[] | undefined): PeriodoAgregacao {
  const normalized = getSingleValue(value);
  return normalized === 'trimestral' || normalized === 'anual' ? normalized : 'mensal';
}

function getOptionalNumber(value: string | string[] | undefined, fallback: number) {
  const normalized = getSingleValue(value);
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function getBooleanFlag(value: string | string[] | undefined) {
  const normalized = getSingleValue(value);
  return normalized === '1' || normalized === 'true';
}

function sumBy<T>(items: T[], getter: (item: T) => number) {
  return items.reduce((total, item) => total + getter(item), 0);
}

export default async function PainelPage({
  searchParams,
}: {
  searchParams?: SearchParamsInput;
}) {
  await requireAuth();

  const params = (await searchParams) ?? {};
  const periodo = getPeriodo(params.periodo);
  const diasMinParametro = getOptionalNumber(params.diasMin, 15);
  const diasMaxParametro = getOptionalNumber(params.diasMax, 30);
  const janelaValida = diasMinParametro >= 1 && diasMaxParametro >= 1 && diasMinParametro <= diasMaxParametro;
  const diasMin = janelaValida ? diasMinParametro : 15;
  const diasMax = janelaValida ? diasMaxParametro : 30;
  const mostrarRateio = getBooleanFlag(params.rateio);

  const [receitaBase, lucroPorCurso, lucroPorCanal, previsao, lucroLiquidoRateado] = await Promise.all([
    listarReceitaConsolidada(),
    listarLucroPorCurso(),
    listarLucroPorCanal(),
    listarPrevisaoFaturamento({ diasMin, diasMax }),
    mostrarRateio ? listarLucroLiquidoPorCursoComRateio() : Promise.resolve([]),
  ]);

  const receitaConsolidada = aggregateReceita(receitaBase, periodo);
  const totalPago = sumBy(receitaConsolidada, (item) => item.receita_paga);
  const totalMargemCursos = sumBy(lucroPorCurso, (item) => item.margem_contribuicao);
  const totalLucroCanais = sumBy(lucroPorCanal, (item) => item.lucro_canal);
  const totalPrevisto = sumBy(previsao, (item) => item.valor_a_receber);

  const cards = [
    { label: 'Margem por cursos', value: totalMargemCursos, helper: 'Indicador principal' },
    { label: 'Lucro por canais', value: totalLucroCanais, helper: 'Resultado por origem' },
    { label: 'Receita paga', value: totalPago, helper: 'Realizado no recorte' },
    { label: 'A receber projetado', value: totalPrevisto, helper: `Janela de ${diasMin}–${diasMax} dias` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Painel estratégico"
        title="Receita, margem e previsão"
        description="Visão consolidada do resultado dos cursos, canais e recebimentos esperados."
      />

      <section aria-label="Indicadores principais" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <article
            key={card.label}
            className="rhub-surface p-4"
          >
            <p className="text-xs font-semibold text-slate-500">{card.label}</p>
            <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {card.value.toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL',
              })}
            </p>
            <p className="mt-1 text-xs text-slate-500">{card.helper}</p>
          </article>
        ))}
      </section>

      <Surface aria-label="Filtros do painel">
        <SectionHeader
          title="Recorte do painel"
          description="Aplique o período e a janela de previsão sem alterar os cálculos de origem."
        />
        <PainelFilters periodo={periodo} diasMin={diasMin} diasMax={diasMax} mostrarRateio={mostrarRateio} />
      </Surface>

      <section aria-label="Comparativos de rentabilidade" className="grid gap-4 min-[1100px]:grid-cols-2">
        <Surface>
          <SectionHeader title="Margem por curso" description="Receita paga menos custos diretos." />
          {lucroPorCurso.length > 0 ? (
            <ComparisonBars items={lucroPorCurso} label={(item) => 'curso' in item ? item.curso : item.canal} value={(item) => 'margem_contribuicao' in item ? item.margem_contribuicao : item.lucro_canal} />
          ) : <EmptyState title="Nenhum curso consolidado" description="O ranking aparece quando houver receita paga e custos diretos por entrega." className="m-4" />}
          <LucroPorCursoTable cursos={lucroPorCurso} />
        </Surface>

        <Surface>
          <SectionHeader title="Lucro por canal" description="Receita paga menos custos proporcionais." />
          {lucroPorCanal.length > 0 ? (
            <ComparisonBars items={lucroPorCanal} label={(item) => 'curso' in item ? item.curso : item.canal} value={(item) => 'margem_contribuicao' in item ? item.margem_contribuicao : item.lucro_canal} />
          ) : <EmptyState title="Nenhum canal consolidado" description="O comparativo aparece quando vendas e custos proporcionais tiverem sido lançados." className="m-4" />}
          <LucroPorCanalTable canais={lucroPorCanal} />
        </Surface>
      </section>

      {mostrarRateio ? (
        <Surface className="border-cyan-200 bg-cyan-50/30">
          <SectionHeader title="Lucro líquido por curso com overhead rateado" description="Camada opcional. A margem de contribuição continua sendo o indicador principal." className="border-cyan-200" />
          <LucroLiquidoPorCursoTable cursos={lucroLiquidoRateado} />
        </Surface>
      ) : null}

      <Surface>
        <SectionHeader title="Receita consolidada" description="Evolução temporal; a tabela mantém os estados financeiros rastreáveis." />
        <ReceitaTrend receitas={receitaConsolidada} />
        <ReceitaConsolidadaTable receitas={receitaConsolidada} periodo={periodo} />
      </Surface>

      <Surface>
        <SectionHeader title="Previsão de faturamento" description={`Janela ativa: ${diasMin}–${diasMax} dias.`} />
        <PrevisaoFaturamentoTable previsoes={previsao} />
      </Surface>
    </div>
  );
}
