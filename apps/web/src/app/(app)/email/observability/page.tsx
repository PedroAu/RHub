import { requireAuth } from "@rhub/auth";
import { getEmailDeliveryMetrics, getEmailDeliveryTrends } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, Surface } from "@/components/ui/layout";

export default async function EmailObservabilityPage({ searchParams }: { searchParams: Promise<{ from?: string; to?: string; campaign_id?: string; segment_id?: string }> }) {
  const user = await requireAuth();
  const filters = await searchParams;
  const client = await createClient();
  const [metrics, trends] = await Promise.all([
    getEmailDeliveryMetrics(filters, { client, ownerId: user.id }),
    getEmailDeliveryTrends(filters, { client, ownerId: user.id }),
  ]);
  const cards = [["Total", metrics.total], ["Entregues", metrics.delivered], ["Bounces", metrics.bounced], ["Complaints", metrics.complaint], ["Falhas", metrics.failed]] as const;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Observabilidade" title="Entregabilidade e operação" description="Acompanhe eventos de entrega e saúde operacional das mensagens." />
      <Surface as="div" className="p-4"><form className="grid gap-3 md:grid-cols-4">
        <label className="text-sm text-slate-600">Desde<input name="from" type="datetime-local" defaultValue={filters.from} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
        <label className="text-sm text-slate-600">Até<input name="to" type="datetime-local" defaultValue={filters.to} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
        <label className="text-sm text-slate-600">Campanha (UUID)<input name="campaign_id" defaultValue={filters.campaign_id} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
        <label className="text-sm text-slate-600">Segmento (UUID)<input name="segment_id" defaultValue={filters.segment_id} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-slate-900" /></label>
        <button className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white md:col-span-4 md:justify-self-start">Aplicar filtros</button>
      </form></Surface>
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">{cards.map(([label, value]) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-semibold">{value}</p></article>)}</section>
      <p className="text-sm text-slate-600">Taxa de entrega: {metrics.delivery_rate === null ? "sem dados" : `${(metrics.delivery_rate * 100).toFixed(1)}%`} · Falha: {metrics.failure_rate === null ? "sem dados" : `${(metrics.failure_rate * 100).toFixed(1)}%`}</p>
      <Surface className="overflow-x-auto"><table className="w-full min-w-[720px]"><thead><tr className="border-b border-slate-200">{["Data", "Total", "Entregues", "Bounces", "Complaints", "Falhas"].map((label) => <th key={label} className="px-4 py-3 text-left text-sm font-semibold text-slate-900">{label}</th>)}</tr></thead><tbody>{trends.map((trend) => <tr key={trend.date} className="border-b border-slate-100"><td className="px-4 py-3 text-sm text-slate-700">{trend.date}</td><td className="px-4 py-3 text-sm">{trend.total}</td><td className="px-4 py-3 text-sm">{trend.delivered}</td><td className="px-4 py-3 text-sm">{trend.bounced}</td><td className="px-4 py-3 text-sm">{trend.complaint}</td><td className="px-4 py-3 text-sm">{trend.failed}</td></tr>)}</tbody></table>{trends.length === 0 ? <p className="px-4 py-8 text-center text-sm text-slate-500">Sem eventos no período selecionado.</p> : null}</Surface>
    </div>
  );
}
