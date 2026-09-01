import Link from "next/link";
import { requireAuth } from "@rhub/auth";
import { listEmailAutomations } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatusBadge, Surface } from "@/components/ui/layout";
import { emailStatusTone, formatDate } from "@/components/email/email-format";

export default async function EmailAutomationsPage() {
  const user = await requireAuth();
  const client = await createClient();
  const automations = await listEmailAutomations({ client, ownerId: user.id });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Automações" title="Automações v1" description="Acompanhe gatilhos, lifecycle e passos executados por contato." actions={<Link href="/email/templates" className="text-sm font-semibold text-primary">Gerenciar templates</Link>} />
      <Surface className="overflow-x-auto"><table className="w-full min-w-[760px]"><thead><tr className="border-b border-border">{["Automação", "Gatilho", "Passos", "Lifecycle", "Atualizada em"].map((label) => <th key={label} className="px-4 py-3 text-left text-sm font-semibold">{label}</th>)}</tr></thead><tbody>{automations.map((automation) => <tr key={automation.id} className="border-b border-border last:border-0"><td className="px-4 py-3"><p className="font-medium">{automation.name}</p>{automation.goal ? <p className="text-xs text-muted-foreground">Objetivo: {automation.goal}</p> : null}</td><td className="px-4 py-3 text-sm">{automation.trigger}</td><td className="px-4 py-3 text-sm">{automation.steps.length}</td><td className="px-4 py-3"><StatusBadge tone={emailStatusTone(automation.lifecycle)}>{automation.lifecycle}</StatusBadge></td><td className="px-4 py-3 text-sm">{formatDate(automation.updated_at)}</td></tr>)}</tbody></table>{automations.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nenhuma automação configurada.</p> : null}</Surface>
    </div>
  );
}
