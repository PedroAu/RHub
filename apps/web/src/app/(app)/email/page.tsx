import Link from "next/link";
import { requireAuth } from "@rhub/auth";
import {
  getEmailDeliveryMetrics,
  getEmailMonthlyQuota,
  listEmailAutomations,
  listEmailCampaigns,
  listEmailTemplates,
  readSesConfiguration,
} from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, SectionHeader, StatusBadge, Surface } from "@/components/ui";

function percent(value: number | null) {
  return value === null ? "—" : `${(value * 100).toFixed(1)}%`;
}

function statusTone(status: string) {
  if (["completed", "active", "delivered"].includes(status)) return "success" as const;
  if (["running", "queued", "scheduled"].includes(status)) return "info" as const;
  if (["failed", "bounced", "complaint", "cancelled"].includes(status)) return "danger" as const;
  return "neutral" as const;
}

export default async function EmailOverviewPage() {
  const user = await requireAuth();
  const client = await createClient();
  const [quota, metrics, campaigns, templates, automations, contacts] = await Promise.all([
    getEmailMonthlyQuota({}, { client, ownerId: user.id }),
    getEmailDeliveryMetrics({}, { client, ownerId: user.id }),
    listEmailCampaigns({ client, ownerId: user.id }),
    listEmailTemplates({ client, ownerId: user.id }),
    listEmailAutomations({ client, ownerId: user.id }),
    client.from("email_contact").select("id", { count: "exact", head: true }).eq("owner_id", user.id).is("deleted_at", null),
  ]);
  const ses = readSesConfiguration();
  const scheduled = campaigns.filter((campaign) => campaign.status === "scheduled").slice(0, 4);
  const recent = campaigns.slice(0, 5);
  const quotaPercent = Math.min(100, Math.round((quota.used / quota.monthly_limit) * 100));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="E-mail marketing particular"
        title="Centro de comando"
        description="Gerencie contatos, campanhas, automações e a saúde dos envios em um só lugar."
        actions={
          <Link href="/email/campaigns" className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
            Nova campanha
          </Link>
        }
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resumo operacional">
        {[
          ["Contatos", contacts.count ?? 0, "base ativa"],
          ["Quota mensal", `${quota.used.toLocaleString("pt-BR")} / ${quota.monthly_limit.toLocaleString("pt-BR")}`, `${quotaPercent}% utilizado`],
          ["Taxa de entrega", percent(metrics.delivery_rate), `${metrics.delivered} entregues`],
          ["Falha", percent(metrics.failure_rate), `${metrics.failed} falhas`],
        ].map(([label, value, detail]) => (
          <Surface key={label} as="article" className="p-4">
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 text-2xl font-semibold text-foreground">{value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
          </Surface>
        ))}
      </section>

      <Surface className="p-5">
        <SectionHeader title="Saúde da operação" description="Verificações rápidas antes de preparar o próximo disparo." />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
            <span>SES</span><StatusBadge tone={ses.identity_verified ? "success" : "warning"}>{ses.identity_verified ? "Identidade verificada" : "Pendente"}</StatusBadge>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
            <span>Ambiente</span><StatusBadge tone={ses.environment === "production" && ses.production_approved ? "success" : "warning"}>{ses.environment === "production" && ses.production_approved ? "Produção" : "Sandbox"}</StatusBadge>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
            <span>Templates</span><StatusBadge tone={templates.length ? "success" : "warning"}>{templates.length} salvos</StatusBadge>
          </div>
          <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm">
            <span>Automações</span><StatusBadge tone={automations.some((item) => item.lifecycle === "active") ? "success" : "neutral"}>{automations.filter((item) => item.lifecycle === "active").length} ativas</StatusBadge>
          </div>
        </div>
      </Surface>

      <section className="grid gap-6 lg:grid-cols-2">
        <Surface className="p-5">
          <SectionHeader title="Próximos envios" actions={<Link href="/email/campaigns" className="text-sm font-semibold text-primary">Ver campanhas</Link>} />
          <div className="mt-4 divide-y divide-border">
            {scheduled.length ? scheduled.map((campaign) => (
              <div key={campaign.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0"><p className="truncate text-sm font-medium">{campaign.name}</p><p className="text-xs text-muted-foreground">{campaign.scheduled_at ? new Date(campaign.scheduled_at).toLocaleString("pt-BR") : "Sem data"}</p></div>
                <StatusBadge tone="info">Agendada</StatusBadge>
              </div>
            )) : <p className="py-6 text-sm text-muted-foreground">Nenhuma campanha agendada.</p>}
          </div>
        </Surface>
        <Surface className="p-5">
          <SectionHeader title="Campanhas recentes" actions={<Link href="/email/campaigns" className="text-sm font-semibold text-primary">Abrir lista</Link>} />
          <div className="mt-4 divide-y divide-border">
            {recent.length ? recent.map((campaign) => (
              <div key={campaign.id} className="flex items-center justify-between gap-4 py-3">
                <div className="min-w-0"><p className="truncate text-sm font-medium">{campaign.name}</p><p className="text-xs text-muted-foreground">{new Date(campaign.created_at).toLocaleDateString("pt-BR")}</p></div>
                <StatusBadge tone={statusTone(campaign.status)}>{campaign.status}</StatusBadge>
              </div>
            )) : <p className="py-6 text-sm text-muted-foreground">Nenhuma campanha criada.</p>}
          </div>
        </Surface>
      </section>

      <Surface className="p-5">
        <SectionHeader title="Ações rápidas" description="Acesse diretamente as operações mais frequentes." />
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {[
            ["Gerenciar contatos", "/email/contacts", "Importe, segmente e revise consentimentos."],
            ["Criar template", "/email/templates", "Monte uma mensagem com preview responsivo."],
            ["Configurar automação", "/email/automations", "Ative gatilhos e acompanhe execuções."],
            ["Ver entregabilidade", "/email/observability", "Investigue eventos, bounces e falhas."],
          ].map(([label, href, description]) => (
            <Link key={href} href={href} className="rounded-lg border border-border p-4 transition-colors hover:border-primary hover:bg-muted/40">
              <p className="font-semibold text-foreground">{label}</p><p className="mt-1 text-sm text-muted-foreground">{description}</p>
            </Link>
          ))}
        </div>
      </Surface>
    </div>
  );
}
