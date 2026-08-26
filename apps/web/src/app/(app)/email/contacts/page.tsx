import Link from "next/link";
import { requireAuth } from "@rhub/auth";
import { listEmailContacts } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatusBadge, Surface } from "@/components/ui";
import { emailStatusTone, formatDate } from "@/components/email/email-format";

export default async function EmailContactsPage() {
  const user = await requireAuth();
  const client = await createClient();
  const [countResult, contactsResult] = await Promise.all([
    client.from("email_contact").select("id", { count: "exact", head: true }).eq("owner_id", user.id).is("deleted_at", null),
    listEmailContacts({ limit: 100 }, { client, ownerId: user.id }),
  ]);
  const contacts = contactsResult;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Contatos e audiência" title="Contatos" description="Consulte a base, consentimentos, proveniência e status de envio." actions={<Link href="/email/forms" className="text-sm font-semibold text-primary">Formulários de captura</Link>} />
      <Surface className="p-5"><p className="text-sm text-muted-foreground">Contatos na base</p><p className="mt-1 text-2xl font-semibold">{(countResult.count ?? contacts.length).toLocaleString("pt-BR")}</p><p className="mt-1 text-xs text-muted-foreground">Importação CSV, cadastro e exclusão continuam disponíveis pelo contrato CLI/API.</p></Surface>
      <Surface className="overflow-x-auto"><table className="w-full min-w-[760px]"><thead><tr className="border-b border-border">{["Contato", "Origem", "Status", "Consentimento", "Criado em"].map((label) => <th key={label} className="px-4 py-3 text-left text-sm font-semibold">{label}</th>)}</tr></thead><tbody>{contacts.map((contact) => <tr key={contact.id} className="border-b border-border last:border-0"><td className="px-4 py-3"><p className="font-medium">{contact.full_name || "Sem nome"}</p><p className="text-xs text-muted-foreground">{contact.email}</p></td><td className="px-4 py-3 text-sm">{contact.origin}</td><td className="px-4 py-3"><StatusBadge tone={emailStatusTone(contact.status)}>{contact.status}</StatusBadge></td><td className="px-4 py-3 text-sm">{contact.consent.granted ? "Concedido" : "Não concedido"}</td><td className="px-4 py-3 text-sm">{formatDate(contact.created_at)}</td></tr>)}</tbody></table>{(countResult.count ?? 0) > 100 ? <p className="px-4 py-3 text-xs text-muted-foreground">Exibindo os 100 primeiros. Use filtros no CLI para exportar a base completa.</p> : null}{contacts.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nenhum contato cadastrado.</p> : null}</Surface>
    </div>
  );
}
