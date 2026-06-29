import Link from 'next/link';
import { requireAuth } from '@rhub/auth';
import { RoadmapFase2 } from '@/components/painel/roadmap-fase-2';
import {
  ROADMAP_FASE_2,
  ROADMAP_STATUS_LABELS,
} from '@/lib/roadmap-fase-2';

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function RoadmapPage({
  searchParams,
}: {
  searchParams?: SearchParamsInput;
}) {
  await requireAuth();

  const params = (await searchParams) ?? {};
  const storyId = getSingleValue(params.story);
  const itens = storyId
    ? ROADMAP_FASE_2.filter((item) => item.id === storyId)
    : ROADMAP_FASE_2;

  const contagem = {
    fase_2: ROADMAP_FASE_2.filter((item) => item.status === 'fase_2').length,
    moonshot: ROADMAP_FASE_2.filter((item) => item.status === 'moonshot').length,
    backlog: ROADMAP_FASE_2.filter((item) => item.status === 'backlog').length,
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-3">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">
          Roadmap Fase 2
        </p>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Itens futuros ancorados no PRD
            </h1>
            <p className="max-w-3xl text-slate-600">
              Visao navegavel do Epic 5 para registrar o que fica fora do MVP,
              quais dependencias ja existem e o que ainda precisa ser decidido
              antes de qualquer implementacao.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/painel"
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Voltar ao painel
            </Link>
            <Link
              href="/painel/roadmap"
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Limpar filtro
            </Link>
          </div>
        </div>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        {([
          ['fase_2', contagem.fase_2],
          ['moonshot', contagem.moonshot],
          ['backlog', contagem.backlog],
        ] as const).map(([key, value]) => {
          const status = ROADMAP_STATUS_LABELS[key];

          return (
            <div
              key={key}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
              >
                {status.label}
              </span>
              <p className="mt-4 text-3xl font-semibold text-slate-900">{value}</p>
              <p className="mt-1 text-sm text-slate-500">stories registradas</p>
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold text-slate-900">Leitura do Epic 5</h2>
        <div className="mt-4 space-y-3 text-sm leading-6 text-slate-700">
          <p>
            O Epic 5 nao adiciona comportamento operacional no MVP. Ele documenta
            as frentes que dependem de historico acumulado, definicoes de negocio
            ainda abertas ou validacao tecnica externa.
          </p>
          <p>
            A regra de uso aqui e simples: se um item estiver marcado como
            <span className="font-medium"> Fase 2</span>, ele exige backlog e
            refinamento posterior; se estiver como
            <span className="font-medium"> Moonshot</span>, existe risco tecnico
            relevante; se estiver como
            <span className="font-medium"> Backlog indefinido</span>, o negocio
            ainda nao decidiu como a feature deve funcionar.
          </p>
        </div>
      </section>

      <RoadmapFase2 itens={itens} />
    </div>
  );
}
