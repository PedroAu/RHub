import Link from "next/link";
import { requireAuth } from "@rhub/auth";
import {
  getEmailTemplate,
  listDynamicSegments,
  listEmailCampaigns,
  getEmailMonthlyQuota,
  listEmailLists,
  listEmailTags,
  listEmailTemplates,
} from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import {
  PageHeader,
  SectionHeader,
  StatusBadge,
  Surface,
} from "@/components/ui/layout";
import { emailStatusTone, formatDate } from "@/components/email/email-format";
import { CampaignComposer } from "@/components/email/campaign-composer";

export default async function EmailCampaignsPage() {
  const user = await requireAuth();
  const client = await createClient();
  const [campaigns, quota, templates, lists, tags, segments] =
    await Promise.all([
      listEmailCampaigns({ client, ownerId: user.id }),
      getEmailMonthlyQuota({}, { client, ownerId: user.id }),
      listEmailTemplates({ client, ownerId: user.id }),
      listEmailLists({ client, ownerId: user.id }),
      listEmailTags({ client, ownerId: user.id }),
      listDynamicSegments({ client, ownerId: user.id }),
    ]);
  const templateOptions = (
    await Promise.all(
      templates
        .filter((template) => template.status === "published")
        .map(async (template) => {
          try {
            const loaded = await getEmailTemplate(template.id, {
              client,
              ownerId: user.id,
            });
            if (
              loaded.template.status !== "published" ||
              loaded.version.status !== "published"
            )
              return null;
            return {
              id: template.id,
              name: template.name,
              versionId: loaded.version.id,
              document: loaded.version.document,
            };
          } catch {
            return null;
          }
        }),
    )
  ).filter(
    (template): template is NonNullable<typeof template> => template !== null,
  );
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Campanhas"
        title="Campanhas e agendamento"
        description="Prepare, revise e acompanhe os disparos manuais."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/email/templates">Escolher template</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="#nova-campanha">+ Nova campanha</Link>
            </Button>
          </div>
        }
      />
      <section
        className="grid gap-3 sm:grid-cols-3"
        aria-label="Resumo de campanhas"
      >
        <Surface as="article" className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Todas
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {campaigns.length}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            campanhas criadas
          </p>
        </Surface>
        <Surface as="article" className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Agendadas
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums text-violet-700">
            {
              campaigns.filter((campaign) => campaign.status === "scheduled")
                .length
            }
          </p>
          <p className="mt-1 text-xs text-muted-foreground">próximos envios</p>
        </Surface>
        <Surface as="article" className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Quota usada
          </p>
          <p className="mt-2 text-2xl font-bold tabular-nums">
            {quota.used.toLocaleString("pt-BR")}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            de {quota.monthly_limit.toLocaleString("pt-BR")} envios
          </p>
        </Surface>
      </section>
      <CampaignComposer
        templates={templateOptions}
        audiences={{ lists, tags, segments }}
      />
      <Surface className="p-5">
        <SectionHeader
          title="Todas as campanhas"
          description="Rascunhos, agendamentos e envios ficam reunidos aqui."
          actions={
            <Link
              href="/email/observability"
              className="text-sm font-semibold text-primary hover:underline"
            >
              Ver entregabilidade →
            </Link>
          }
        />
        <div className="mt-3 space-y-2">
          {campaigns.map((campaign) => (
            <article
              key={campaign.id}
              className="flex flex-col gap-3 rounded-xl border border-border p-4 transition hover:border-primary/40 hover:bg-muted/20 sm:flex-row sm:items-center"
            >
              <span
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-base text-primary"
                aria-hidden="true"
              >
                ✉
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="truncate text-sm font-semibold">
                    {campaign.name}
                  </h3>
                  <StatusBadge tone={emailStatusTone(campaign.status)}>
                    {campaign.status}
                  </StatusBadge>
                </div>
                <p className="mt-1 truncate text-xs text-muted-foreground">
                  {campaign.subject}
                </p>
              </div>
              <div className="grid shrink-0 grid-cols-2 gap-x-6 gap-y-1 text-xs sm:text-right">
                <span className="text-muted-foreground">Público</span>
                <span className="font-medium">
                  {campaign.audience_snapshot.length.toLocaleString("pt-BR")}{" "}
                  contatos
                </span>
                <span className="text-muted-foreground">Agendamento</span>
                <span className="font-medium">
                  {formatDate(campaign.scheduled_at)}
                </span>
              </div>
              <span className="text-muted-foreground" aria-hidden="true">
                →
              </span>
            </article>
          ))}
          {campaigns.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-4 py-12 text-center">
              <p className="font-semibold">Nenhuma campanha criada</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Comece criando um template e prepare sua primeira campanha.
              </p>
              <Link
                href="#nova-campanha"
                className="mt-4 inline-flex text-sm font-semibold text-primary hover:underline"
              >
                Criar primeira campanha →
              </Link>
            </div>
          ) : null}
        </div>
      </Surface>
    </div>
  );
}
