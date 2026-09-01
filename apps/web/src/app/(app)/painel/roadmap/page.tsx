import Link from "next/link";
import { requireAuth } from "@rhub/auth";
import { RoadmapFase2 } from "@/components/painel/roadmap-fase-2";
import { ROADMAP_FASE_2, ROADMAP_STATUS_LABELS } from "@/lib/roadmap-fase-2";
import { PageHeader, SectionHeader, Surface } from '@/components/ui/layout';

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
    concluido: ROADMAP_FASE_2.filter((item) => item.status === "concluido")
      .length,
    fase_2: ROADMAP_FASE_2.filter((item) => item.status === "fase_2").length,
    moonshot: ROADMAP_FASE_2.filter((item) => item.status === "moonshot")
      .length,
    backlog: ROADMAP_FASE_2.filter((item) => item.status === "backlog").length,
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Roadmap Fase 2"
        title="Estado atual do Epic 5"
        description="Visão navegável dos incrementos concluídos e das frentes que ainda dependem de dados, decisões de negócio ou validação externa."
        actions={(
          <>
            <Link href="/painel" className="rounded-md border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">Voltar ao painel</Link>
            <Link href="/painel/roadmap" className="rounded-md border border-border px-3 py-2 text-sm font-semibold text-foreground hover:bg-muted">Limpar filtro</Link>
          </>
        )}
      />

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {(
          [
            ["concluido", contagem.concluido],
            ["fase_2", contagem.fase_2],
            ["moonshot", contagem.moonshot],
            ["backlog", contagem.backlog],
          ] as const
        ).map(([key, value]) => {
          const status = ROADMAP_STATUS_LABELS[key];

          return (
            <article
              key={key}
              className="rhub-surface p-4"
            >
              <span
                className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${status.className}`}
              >
                {status.label}
              </span>
              <p className="mt-4 text-3xl font-semibold text-slate-900">
                {value}
              </p>
              <p className="mt-1 text-sm text-slate-500">stories registradas</p>
            </article>
          );
        })}
      </section>

      <Surface>
        <SectionHeader title="Leitura do Epic 5" description="Contexto operacional para interpretar os estados do roadmap." />
        <div className="mt-4 space-y-3 text-sm leading-6 text-slate-700">
          <p>
            O Epic 5 combina incrementos ja concluidos com entregaveis de
            roadmap. Os itens futuros dependem de historico acumulado,
            definicoes de negocio ainda abertas ou validacao tecnica externa.
          </p>
          <p>
            A regra de uso aqui e simples: se um item estiver marcado como
            <span className="font-medium"> Concluido</span>, existe evidencia de
            implementacao e gate; se estiver marcado como
            <span className="font-medium"> Fase 2</span>, ele exige backlog e
            refinamento posterior; se estiver como
            <span className="font-medium"> Moonshot</span>, existe risco tecnico
            relevante; se estiver como
            <span className="font-medium"> Backlog indefinido</span>, o negocio
            ainda nao decidiu como a feature deve funcionar.
          </p>
        </div>
      </Surface>

      <RoadmapFase2 itens={itens} />
    </div>
  );
}
