import Link from "next/link";
import { requireAuth } from "@rhub/auth";
import {
  getEmailDeliveryMetrics,
  getEmailMonthlyQuota,
  listEmailCampaigns,
  listEmailTemplates,
  readSesConfiguration,
} from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { SectionHeader, StatusBadge, Surface } from "@/components/ui/layout";
import { emailStatusTone, formatDate } from "@/components/email/email-format";

function percent(value: number | null) {
  return value === null ? "—" : `${(value * 100).toFixed(1)}%`;
}

function campaignStatusLabel(status: string) {
  const labels: Record<string, string> = {
    draft: "Rascunho",
    scheduled: "Agendada",
    queued: "Na fila",
    running: "Em andamento",
    sent: "Enviada",
    completed: "Concluída",
    failed: "Falhou",
    cancelled: "Cancelada",
  };
  return labels[status] ?? status;
}

export default async function EmailOverviewPage() {
  const user = await requireAuth();
  const client = await createClient();
  const [quota, metrics, campaigns, templates, contacts] = await Promise.all([
    getEmailMonthlyQuota({}, { client, ownerId: user.id }),
    getEmailDeliveryMetrics({}, { client, ownerId: user.id }),
    listEmailCampaigns({ client, ownerId: user.id }),
    listEmailTemplates({ client, ownerId: user.id }),
    client
      .from("email_contact")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", user.id)
      .eq("status", "active")
      .is("deleted_at", null),
  ]);
  if (contacts.error)
    throw new Error("Não foi possível carregar o resumo da audiência.");
  const ses = readSesConfiguration();
  const scheduled = campaigns
    .filter((campaign) => campaign.status === "scheduled")
    .slice(0, 3);
  const recent = campaigns.slice(0, 4);
  const quotaPercent = Math.min(
    100,
    Math.round((quota.used / quota.monthly_limit) * 100),
  );
  const checks = [
    {
      label: "Domínio de envio",
      detail: "Identidade do remetente verificada",
      done: ses.identity_verified,
      href: "/email/settings",
    },
    {
      label: "Envio em produção",
      detail: "Ambiente configurado e aprovado",
      done: ses.environment === "production" && ses.production_approved,
      href: "/email/settings",
    },
    {
      label: "Template publicado",
      detail: "Conteúdo disponível para sua campanha",
      done: templates.some((template) => template.status === "published"),
      href: "/email/templates",
    },
    {
      label: "Audiência ativa",
      detail: "Contatos ativos na sua base",
      done: (contacts.count ?? 0) > 0,
      href: "/email/contacts",
    },
    {
      label: "Saldo de envios",
      detail: "Disponibilidade no limite mensal",
      done: quota.used < quota.monthly_limit,
      href: "/email/settings",
    },
  ];
  const completedChecks = checks.filter((check) => check.done).length;
  const setupComplete = completedChecks === checks.length;

  return (
    <div className="space-y-7">
      <section className="relative overflow-hidden rounded-2xl bg-primary px-6 py-7 text-primary-foreground shadow-lg sm:px-8">
        <div className="relative z-10 max-w-2xl">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary-foreground/70">
            E-mail Studio
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight sm:text-3xl">
            Tudo pronto para o próximo envio?
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-primary-foreground/80">
            Crie campanhas, acompanhe sua audiência e mantenha cada envio sob
            controle em um só lugar.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button asChild variant="secondary" size="sm">
              <Link href="/email/campaigns#nova-campanha">Criar campanha</Link>
            </Button>
            <Button
              asChild
              variant="ghost"
              size="sm"
              className="border border-primary-foreground/25 text-primary-foreground hover:bg-primary-foreground/10"
            >
              <Link href="/email/campaigns">Ver campanhas</Link>
            </Button>
          </div>
        </div>
        <div
          className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full border-[28px] border-primary-foreground/10"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 right-28 h-48 w-48 rounded-full border-[20px] border-primary-foreground/10"
          aria-hidden="true"
        />
      </section>

      <section
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        aria-label="Resumo da conta"
      >
        {[
          {
            label: "Contatos ativos",
            value: (contacts.count ?? 0).toLocaleString("pt-BR"),
            detail: "na sua audiência",
            icon: "◎",
            tone: "text-primary",
          },
          {
            label: "Envios no mês",
            value: quota.used.toLocaleString("pt-BR"),
            detail: `${quotaPercent}% da quota utilizada`,
            icon: "↗",
            tone: "text-violet-600",
          },
          {
            label: "Taxa de entrega",
            value: percent(metrics.delivery_rate),
            detail: `${metrics.delivered.toLocaleString("pt-BR")} entregues`,
            icon: "✓",
            tone: "text-emerald-600",
          },
          {
            label: "Falhas",
            value: percent(metrics.failure_rate),
            detail: `${metrics.failed.toLocaleString("pt-BR")} mensagens`,
            icon: "!",
            tone: "text-amber-600",
          },
        ].map((metric) => (
          <Surface key={metric.label} as="article" className="p-4">
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-medium text-muted-foreground">
                {metric.label}
              </p>
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-lg bg-muted text-sm font-bold ${metric.tone}`}
                aria-hidden="true"
              >
                {metric.icon}
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-foreground tabular-nums">
              {metric.value}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {metric.detail}
            </p>
          </Surface>
        ))}
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(18rem,0.6fr)]">
        <Surface className="p-5">
          <SectionHeader
            title="Campanhas recentes"
            description="Uma visão rápida do que está acontecendo com seus envios."
            actions={
              <Link
                href="/email/campaigns"
                className="text-sm font-semibold text-primary hover:underline"
              >
                Ver todas →
              </Link>
            }
          />
          <div className="mt-2 divide-y divide-border">
            {recent.length ? (
              recent.map((campaign) => (
                <div key={campaign.id} className="flex items-center gap-3 py-4">
                  <span
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-sm font-bold text-primary"
                    aria-hidden="true"
                  >
                    ✉
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-foreground">
                      {campaign.name}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      {campaign.subject} ·{" "}
                      {campaign.audience_snapshot.length.toLocaleString(
                        "pt-BR",
                      )}{" "}
                      contatos
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <StatusBadge tone={emailStatusTone(campaign.status)}>
                      {campaignStatusLabel(campaign.status)}
                    </StatusBadge>
                    <span className="text-[0.68rem] text-muted-foreground">
                      {formatDate(campaign.created_at)}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma campanha criada ainda.
              </p>
            )}
          </div>
        </Surface>
        <Surface className="p-5">
          <SectionHeader
            title="Prepare seu próximo envio"
            description={`${completedChecks} de ${checks.length} etapas concluídas`}
          />
          <ol className="mt-4 space-y-2">
            {checks.map((check, index) => (
              <li key={check.label}>
                <Link
                  href={check.href}
                  className="group flex items-center gap-3 rounded-xl border border-border p-3 transition-colors hover:border-primary/40 hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${check.done ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"}`}
                    aria-hidden="true"
                  >
                    {check.done ? "✓" : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{check.label}</p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {check.detail}
                    </p>
                  </div>
                  <span className="text-xs font-medium text-muted-foreground">
                    {check.done ? "Concluído" : "Revisar →"}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
          <div className="mt-5 rounded-xl bg-muted/60 p-3">
            <div className="flex items-center justify-between gap-3 text-xs">
              <span className="font-semibold">Envios neste mês</span>
              <span className="tabular-nums text-muted-foreground">
                {quota.used.toLocaleString("pt-BR")} /{" "}
                {quota.monthly_limit.toLocaleString("pt-BR")}
              </span>
            </div>
            <progress
              className="mt-2 h-2 w-full overflow-hidden rounded-full accent-primary"
              aria-label="Uso do limite mensal de envios"
              value={Math.min(quota.used, quota.monthly_limit)}
              max={quota.monthly_limit}
            />
            <p className="mt-2 text-xs text-muted-foreground">
              {Math.max(0, quota.monthly_limit - quota.used).toLocaleString(
                "pt-BR",
              )}{" "}
              envios disponíveis
            </p>
          </div>
        </Surface>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <Surface className="p-5">
          <SectionHeader
            title="Próximos envios"
            actions={
              <Link
                href="/email/campaigns"
                className="text-sm font-semibold text-primary hover:underline"
              >
                Gerenciar →
              </Link>
            }
          />
          <div className="mt-2 divide-y divide-border">
            {scheduled.length ? (
              scheduled.map((campaign) => (
                <div key={campaign.id} className="flex items-center gap-3 py-3">
                  <span
                    className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-100 text-xs font-bold text-violet-700"
                    aria-hidden="true"
                  >
                    ↗
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">
                      {campaign.name}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDate(campaign.scheduled_at)}
                    </p>
                  </div>
                  <StatusBadge tone="info">Agendada</StatusBadge>
                </div>
              ))
            ) : (
              <p className="py-6 text-sm text-muted-foreground">
                Nenhuma campanha agendada.
              </p>
            )}
          </div>
        </Surface>
        <Surface className="p-5">
          <SectionHeader
            title="Acesso rápido"
            description="Atalhos para o trabalho do dia a dia."
          />
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {[
              {
                label: "Gerenciar contatos",
                href: "/email/contacts",
                icon: "◎",
              },
              { label: "Criar template", href: "/email/templates", icon: "▣" },
              {
                label: "Ativar automação",
                href: "/email/automations",
                icon: "◌",
              },
              {
                label: "Ver entregabilidade",
                href: "/email/observability",
                icon: "⌁",
              },
            ].map((action) => (
              <Link
                key={action.href}
                href={action.href}
                className="flex items-center gap-3 rounded-lg border border-border p-3 transition hover:border-primary/40 hover:bg-muted/40"
              >
                <span className="text-lg text-primary" aria-hidden="true">
                  {action.icon}
                </span>
                <span className="text-sm font-semibold">{action.label}</span>
                <span
                  className="ml-auto text-muted-foreground"
                  aria-hidden="true"
                >
                  →
                </span>
              </Link>
            ))}
          </div>
        </Surface>
      </section>
      <p className="text-center text-xs text-muted-foreground">
        {setupComplete
          ? "Configuração básica concluída. Revise a audiência e o conteúdo de cada campanha antes do envio."
          : "Conclua as etapas de preparação para organizar seu próximo envio."}{" "}
        ·{" "}
        <Link
          href="/email/settings"
          className="font-semibold text-primary hover:underline"
        >
          Ver configurações
        </Link>
      </p>
    </div>
  );
}
