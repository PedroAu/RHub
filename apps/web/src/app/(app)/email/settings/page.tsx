import { requireAuth } from "@rhub/auth";
import { getEmailMonthlyQuota, readSesConfiguration } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatusBadge, Surface } from "@/components/ui/layout";

export default async function EmailSettingsPage() {
  const user = await requireAuth();
  const client = await createClient();
  const [quota] = await Promise.all([getEmailMonthlyQuota({}, { client, ownerId: user.id })]);
  const ses = readSesConfiguration();
  const checks = [
    ["Identidade SES", ses.identity_verified, ses.identity_verified ? "Verificada" : "Pendente"],
    ["Remetente", Boolean(ses.from), ses.from || "Não configurado"],
    ["Região AWS", Boolean(ses.region), ses.region || "Não configurada"],
    ["Configuration set", Boolean(ses.configuration_set), ses.configuration_set || "Não configurado"],
    ["Liberação de produção", ses.environment === "production" ? ses.production_approved : true, ses.environment === "production" ? (ses.production_approved ? "Aprovada" : "Pendente") : "Sandbox ativo"],
  ] as const;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Operação" title="Configuração e prontidão" description="Status operacional sem expor chaves, tokens ou segredos no navegador." />
      <Surface className="p-5"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-sm text-muted-foreground">Quota mensal</p><p className="mt-1 text-2xl font-semibold">{quota.used.toLocaleString("pt-BR")} / {quota.monthly_limit.toLocaleString("pt-BR")}</p></div><StatusBadge tone={ses.environment === "production" && ses.production_approved ? "success" : "warning"}>{ses.environment === "production" && ses.production_approved ? "Produção aprovada" : "Sandbox / aprovação pendente"}</StatusBadge></div></Surface>
      <Surface className="p-5"><div className="divide-y divide-border">{checks.map(([label, passed, value]) => <div key={label} className="flex items-center justify-between gap-4 py-3"><div><p className="text-sm font-medium">{label}</p><p className="text-xs text-muted-foreground">{value}</p></div><StatusBadge tone={passed ? "success" : "warning"}>{passed ? "OK" : "Ação necessária"}</StatusBadge></div>)}</div></Surface>
    </div>
  );
}
