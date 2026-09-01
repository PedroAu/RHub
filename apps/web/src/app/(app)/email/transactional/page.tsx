import { requireAuth } from "@rhub/auth";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatusBadge, Surface } from "@/components/ui/layout";
import { emailStatusTone, formatDate } from "@/components/email/email-format";

export default async function EmailTransactionalPage() {
  const user = await requireAuth();
  const client = await createClient();
  const { data, error } = await client.from("email_transactional_request").select("id,event_type,recipient,status,accepted_at,updated_at").eq("owner_id", user.id).order("accepted_at", { ascending: false }).limit(100);
  if (error) throw error;
  const requests = data ?? [];
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="E-mail transacional" title="Solicitações transacionais" description="Acompanhe o processamento aceito pela API e a idempotência de cada evento." />
      <Surface className="p-4"><p className="text-sm text-muted-foreground">A criação continua autenticada por API/CLI; esta tela é de consulta operacional.</p></Surface>
      <Surface className="overflow-x-auto"><table className="w-full min-w-[760px]"><thead><tr className="border-b border-border">{["Evento", "Destinatário", "Status", "Aceito em", "Atualizado em"].map((label) => <th key={label} className="px-4 py-3 text-left text-sm font-semibold">{label}</th>)}</tr></thead><tbody>{requests.map((request) => <tr key={request.id} className="border-b border-border last:border-0"><td className="px-4 py-3 text-sm font-medium">{request.event_type}</td><td className="px-4 py-3 text-sm">{request.recipient}</td><td className="px-4 py-3"><StatusBadge tone={emailStatusTone(request.status)}>{request.status}</StatusBadge></td><td className="px-4 py-3 text-sm">{formatDate(request.accepted_at)}</td><td className="px-4 py-3 text-sm">{formatDate(request.updated_at)}</td></tr>)}</tbody></table>{requests.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nenhuma solicitação transacional registrada.</p> : null}</Surface>
    </div>
  );
}
