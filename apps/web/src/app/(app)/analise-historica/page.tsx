import { requireAuth } from '@rhub/auth';
import { getLatestDecisionAnalysis, listDecisionScenarios, listFactsForReview } from '@rhub/knowledge';
import { createClient } from '@/lib/supabase/server';
import { EmptyState, PageHeader, SectionHeader, StatusBadge, Surface } from '@/components/ui/layout';
import { CenarioForm } from '@/components/analise-historica/cenario-form';
import { FilaValidacaoFatos, type PendingFact } from '@/components/analise-historica/fila-validacao-fatos';

function formatValue(value: number | null, unit: string | null, currency: string | null) {
  if (value === null) return 'Indisponível';
  if (currency === 'BRL' || unit === 'BRL') return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  if (unit === 'percent') return `${(value * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
  return value.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
}

function toneForStatus(status: string) {
  return status === 'ready' ? 'success' : status === 'open' ? 'warning' : 'neutral';
}

export default async function AnaliseHistoricaPage() {
  await requireAuth();
  const supabase = await createClient();
  const analysis = await getLatestDecisionAnalysis(supabase);
  const scenarios = await listDecisionScenarios(supabase);
  const reviewFacts = (await listFactsForReview(supabase)) as PendingFact[];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Epic 6 · inteligência de decisão"
        title="Análise histórica"
        description="Indicadores derivados de fatos validados, com cobertura, confiança e evidências de origem. A análise é somente leitura e não altera o domínio operacional."
      />

      <Surface>
        <SectionHeader title="Fila de validação" description="Fatos extraídos do corpus autorizado aguardam revisão antes de participar da análise histórica." />
        <FilaValidacaoFatos facts={reviewFacts} />
      </Surface>

      {!analysis ? (
        <Surface>
          <EmptyState title="Nenhuma análise publicada" description="Execute `npm run epic6:analysis -- report --publish` no CLI após validar o corpus documental." />
        </Surface>
      ) : (
        <>
          <section aria-label="Qualidade dos dados" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ['Fatos considerados', analysis.run.fact_count],
              ['Fatos validados', analysis.run.validated_fact_count],
              ['Indicadores', analysis.definitions.length],
              ['Alertas abertos', analysis.alerts.filter((alert: { status: string }) => alert.status === 'open').length],
            ].map(([label, value]) => (
              <article key={String(label)} className="rhub-surface p-4">
                <p className="text-xs font-semibold text-slate-500">{label}</p>
                <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{value}</p>
              </article>
            ))}
          </section>

          <Surface>
            <SectionHeader title="Cenários de decisão" description="Simulações explícitas, sem alterar fatos ou tabelas operacionais." />
            <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
              <CenarioForm indicators={analysis.definitions.map((definition) => ({
                code: definition.code,
                label: definition.label,
                value: analysis.snapshots.find((snapshot) => snapshot.indicatorCode === definition.code && snapshot.status === 'ready')?.value ?? null,
              }))} />
              <div className="space-y-3">
                {scenarios.length === 0 ? <EmptyState title="Nenhum cenário registrado" description="Use o formulário para documentar uma premissa de decisão." /> : scenarios.map((scenario: { id: string; name: string; indicator_code: string; baseline_value: number | null; projected_value: number | null; delta: number | null; confidence: number; }) => (
                  <article key={scenario.id} className="rounded-xl border border-border p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div><h3 className="font-semibold text-slate-900">{scenario.name}</h3><p className="text-xs text-slate-500">{scenario.indicator_code}</p></div>
                      <StatusBadge tone="neutral">Cenário</StatusBadge>
                    </div>
                    <p className="mt-3 text-sm text-slate-600">Base {formatValue(scenario.baseline_value, null, null)} · Projetado {formatValue(scenario.projected_value, null, null)} · Variação {formatValue(scenario.delta, null, null)}</p>
                    <p className="mt-2 text-xs text-slate-500">Confiança: {(Number(scenario.confidence) * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</p>
                  </article>
                ))}
              </div>
            </div>
          </Surface>

          <Surface>
            <SectionHeader title="Indicadores por período" description="Valores, cobertura e confiança são calculados no service layer e vinculados ao snapshot da execução." />
            <div className="overflow-x-auto">
              <table className="min-w-full text-left text-sm">
                <thead className="border-b border-border text-xs uppercase tracking-wide text-slate-500">
                  <tr><th className="px-5 py-3">Indicador</th><th className="px-5 py-3">Período</th><th className="px-5 py-3">Valor</th><th className="px-5 py-3">Cobertura</th><th className="px-5 py-3">Estado</th></tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {analysis.snapshots.map((snapshot: { id?: string; indicatorCode: string; label: string; periodStart: string; value: number | null; unit: string | null; currency: string | null; coverage: number; status: string; }) => (
                    <tr key={snapshot.id ?? `${snapshot.indicatorCode}-${snapshot.periodStart}`}>
                      <td className="px-5 py-3 font-medium text-slate-900">{snapshot.label}</td>
                      <td className="px-5 py-3 text-slate-600">{snapshot.periodStart.slice(0, 7)}</td>
                      <td className="px-5 py-3 font-semibold tabular-nums text-slate-900">{formatValue(snapshot.value, snapshot.unit, snapshot.currency)}</td>
                      <td className="px-5 py-3 text-slate-600">{(snapshot.coverage * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</td>
                      <td className="px-5 py-3"><StatusBadge tone={toneForStatus(snapshot.status)}>{snapshot.status === 'ready' ? 'Pronto' : 'Dados insuficientes'}</StatusBadge></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Surface>

          <section aria-label="Tendências e alertas" className="grid gap-4 lg:grid-cols-2">
            <Surface>
              <SectionHeader title="Tendências" description="Comparação entre os dois últimos períodos elegíveis." />
              <div className="space-y-3 p-5">
                {analysis.trends.map((trend: { indicatorCode: string; label: string; direction: string; percentChange: number | null; }) => (
                  <div key={trend.indicatorCode} className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
                    <span className="text-sm font-medium text-slate-800">{trend.label}</span>
                    <span className="text-sm tabular-nums text-slate-600">{trend.percentChange === null ? 'Sem base' : `${(trend.percentChange * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}% · ${trend.direction}`}</span>
                  </div>
                ))}
              </div>
            </Surface>
            <Surface>
              <SectionHeader title="Alertas" description="Regras determinísticas; ausência de dados não vira alerta conclusivo." />
              <div className="space-y-3 p-5">
                {analysis.alerts.map((alert: { code: string; indicatorCode: string; status: string; severity: string | null; }) => (
                  <div key={alert.code} className="flex items-center justify-between gap-3 rounded-xl border border-border px-4 py-3">
                    <span className="text-sm font-medium text-slate-800">{alert.indicatorCode}</span>
                    <StatusBadge tone={toneForStatus(alert.status)}>{alert.status === 'open' ? `Aberto · ${alert.severity}` : alert.status === 'closed' ? 'Sem sinal material' : 'Dados insuficientes'}</StatusBadge>
                  </div>
                ))}
              </div>
            </Surface>
          </section>

          <Surface>
            <SectionHeader title="Insights com evidência" description="Recomendações são apoio à decisão humana; não executam alterações no RHub." />
            {analysis.insights.length === 0 ? <EmptyState title="Nenhum insight conclusivo" description="A execução ainda não encontrou variações com cobertura e confiança suficientes." /> : (
              <div className="grid gap-3 p-5 md:grid-cols-2">
                {analysis.insights.map((insight: { id?: string; code: string; title: string; summary: string; recommendation: string; confidence: number; }) => (
                  <article key={insight.id ?? insight.code} className="rounded-xl border border-border p-4">
                    <h3 className="font-semibold text-slate-900">{insight.title}</h3>
                    <p className="mt-2 text-sm text-slate-600">{insight.summary}</p>
                    <p className="mt-3 text-sm text-slate-800"><span className="font-semibold">Próximo passo:</span> {insight.recommendation}</p>
                    <p className="mt-3 text-xs text-slate-500">Confiança: {(insight.confidence * 100).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%</p>
                  </article>
                ))}
              </div>
            )}
          </Surface>
        </>
      )}
    </div>
  );
}
