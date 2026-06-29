import Link from 'next/link';
import { requireAuth } from '@rhub/auth';
import {
  listarLucroPorCanal,
  listarLucroPorCurso,
  listarLucroLiquidoPorCursoComRateio,
  listarPrevisaoFaturamento,
  listarReceitaConsolidada,
  type ReceitaConsolidada,
} from '@rhub/financeiro';
import { LucroLiquidoPorCursoTable } from '@/components/painel/lucro-liquido-por-curso';
import { LucroPorCanalTable } from '@/components/painel/lucro-por-canal';
import { LucroPorCursoTable } from '@/components/painel/lucro-por-curso';
import { PrevisaoFaturamentoTable } from '@/components/painel/previsao-faturamento';
import { ReceitaConsolidadaTable } from '@/components/painel/receita-consolidada';

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

type Periodo = 'mensal' | 'trimestral' | 'anual';

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function getPeriodo(value: string | string[] | undefined): Periodo {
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

function aggregateReceita(
  receitas: ReceitaConsolidada[],
  periodo: Periodo
): ReceitaConsolidada[] {
  if (periodo === 'mensal') {
    return receitas;
  }

  const grouped = new Map<string, ReceitaConsolidada>();

  receitas.forEach((receita) => {
    const date = new Date(receita.competencia);
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth();
    const quarter = Math.floor(month / 3) + 1;
    const key =
      periodo === 'anual' ? String(year) : `${year}-T${quarter}`;
    const competencia = periodo === 'anual' ? `${year}` : `${year}-T${quarter}`;
    const current =
      grouped.get(key) ??
      {
        competencia,
        receita_paga: 0,
        receita_liquidada: 0,
        receita_pendente: 0,
        receita_total_prevista: 0,
      };

    current.receita_paga += receita.receita_paga;
    current.receita_liquidada += receita.receita_liquidada;
    current.receita_pendente += receita.receita_pendente;
    current.receita_total_prevista += receita.receita_total_prevista;
    grouped.set(key, current);
  });

  return Array.from(grouped.values()).sort((a, b) => b.competencia.localeCompare(a.competencia));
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
  const diasMin = getOptionalNumber(params.diasMin, 15);
  const diasMax = getOptionalNumber(params.diasMax, 30);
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
    { label: 'Receita paga', value: totalPago },
    { label: 'Margem por cursos', value: totalMargemCursos },
    { label: 'Lucro por canais', value: totalLucroCanais },
    { label: 'A receber projetado', value: totalPrevisto },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">
          Painel Estratégico
        </p>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Receita, lucro e previsão</h1>
            <p className="max-w-3xl text-slate-600">
              Consolidação de M1 e M3 em uma leitura única de receita, margem por curso,
              retorno por canal e faturamento projetado.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/vendas"
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Ver vendas
            </Link>
            <Link
              href="/despesas"
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Ver despesas
            </Link>
            <Link
              href="/painel/roadmap"
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Ver roadmap
            </Link>
          </div>
        </div>
      </div>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <p className="text-sm text-slate-500">{card.label}</p>
            <p className="mt-3 text-2xl font-semibold text-slate-900">
              {card.value.toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL',
              })}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5">
          <h2 className="text-xl font-semibold text-slate-900">Filtros do painel</h2>
          <p className="text-sm text-slate-500">
            Recorte a receita consolidada por período e ajuste a janela da previsão.
          </p>
          <p className="mt-2 text-sm text-cyan-700">
            O rateio de overhead é opcional e aparece separado da margem de contribuição.
          </p>
        </div>

        <form action="/painel" className="flex flex-wrap items-end gap-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">Período</label>
            <select
              name="periodo"
              defaultValue={periodo}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
            >
              <option value="mensal">Mensal</option>
              <option value="trimestral">Trimestral</option>
              <option value="anual">Anual</option>
            </select>
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Janela mínima
            </label>
            <input
              name="diasMin"
              type="number"
              min="1"
              defaultValue={diasMin}
              className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Janela máxima
            </label>
            <input
              name="diasMax"
              type="number"
              min="1"
              defaultValue={diasMax}
              className="w-28 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <label className="flex items-center gap-2 pb-2 text-sm text-slate-700">
            <input
              name="rateio"
              type="checkbox"
              value="1"
              defaultChecked={mostrarRateio}
              className="h-4 w-4 rounded border-slate-300 text-cyan-700 focus:ring-cyan-700"
            />
            Exibir lucro liquido com rateio opcional de overhead
          </label>

          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            Aplicar
          </button>

          <Link
            href="/painel"
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Limpar
          </Link>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Receita consolidada</h2>
        </div>
        <ReceitaConsolidadaTable receitas={receitaConsolidada} periodo={periodo} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Lucro por curso</h2>
        </div>
        <LucroPorCursoTable cursos={lucroPorCurso} />
      </section>

      {mostrarRateio ? (
        <section className="overflow-hidden rounded-2xl border border-cyan-200 bg-cyan-50/40 shadow-sm">
          <div className="border-b border-cyan-200 px-6 py-5">
            <h2 className="text-xl font-semibold text-slate-900">
              Lucro liquido por curso com overhead rateado
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Camada opcional da Story 3.4. A margem acima continua sendo o indicador principal do MVP.
            </p>
          </div>
          <LucroLiquidoPorCursoTable cursos={lucroLiquidoRateado} />
        </section>
      ) : null}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Lucro por canal</h2>
        </div>
        <LucroPorCanalTable canais={lucroPorCanal} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Previsão de faturamento</h2>
        </div>
        <PrevisaoFaturamentoTable previsoes={previsao} />
      </section>
    </div>
  );
}
