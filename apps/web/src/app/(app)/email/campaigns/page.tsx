import Link from "next/link";
import { requireAuth } from "@rhub/auth";
import { getEmailTemplate, listEmailCampaigns, getEmailMonthlyQuota, listEmailTemplates } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatusBadge, Surface } from "@/components/ui";
import { emailStatusTone, formatDate } from "@/components/email/email-format";
import { CampaignComposer } from "@/components/email/campaign-composer";

export default async function EmailCampaignsPage() {
  const user = await requireAuth();
  const client = await createClient();
  const [campaigns, quota, templates] = await Promise.all([
    listEmailCampaigns({ client, ownerId: user.id }),
    getEmailMonthlyQuota({}, { client, ownerId: user.id }),
    listEmailTemplates({ client, ownerId: user.id }),
  ]);
  const templateOptions = (await Promise.all(templates.map(async (template) => {
    try {
      const loaded = await getEmailTemplate(template.id, { client, ownerId: user.id });
      return { id: template.id, name: template.name, versionId: loaded.version.id, document: loaded.version.document };
    } catch {
      return null;
    }
  }))).filter((template): template is NonNullable<typeof template> => template !== null);
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Campanhas" title="Campanhas e agendamento" description="Prepare, revise e acompanhe os disparos manuais." actions={<Link href="/email/templates" className="text-sm font-semibold text-primary">Escolher template</Link>} />
      <Surface className="p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-sm text-muted-foreground">Consumo desta competência</p><p className="mt-1 text-xl font-semibold">{quota.used.toLocaleString("pt-BR")} / {quota.monthly_limit.toLocaleString("pt-BR")}</p></div><Link href="/email/observability" className="text-sm font-semibold text-primary">Ver entregabilidade</Link></div></Surface>
      <CampaignComposer templates={templateOptions} />
      <Surface className="overflow-x-auto"><table className="w-full min-w-[760px]"><thead><tr className="border-b border-border">{["Campanha", "Público", "Status", "Agendamento", "Criada em"].map((label) => <th key={label} className="px-4 py-3 text-left text-sm font-semibold">{label}</th>)}</tr></thead><tbody>{campaigns.map((campaign) => <tr key={campaign.id} className="border-b border-border last:border-0"><td className="px-4 py-3"><p className="font-medium">{campaign.name}</p><p className="text-xs text-muted-foreground">{campaign.subject}</p></td><td className="px-4 py-3 text-sm">{campaign.audience_snapshot.length} contatos</td><td className="px-4 py-3"><StatusBadge tone={emailStatusTone(campaign.status)}>{campaign.status}</StatusBadge></td><td className="px-4 py-3 text-sm">{formatDate(campaign.scheduled_at)}</td><td className="px-4 py-3 text-sm">{formatDate(campaign.created_at)}</td></tr>)}</tbody></table>{campaigns.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nenhuma campanha criada. Comece criando um template e depois prepare o público.</p> : null}</Surface>
    </div>
  );
}
