import { requireAuth } from "@rhub/auth";
import { generateEmailFormSnippet } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { PageHeader, StatusBadge, Surface } from "@/components/ui/layout";

export default async function EmailFormsPage() {
  const user = await requireAuth();
  const client = await createClient();
  const { data, error } = await client.from("email_form").select("id,name,form_key,origin,active,created_at").eq("owner_id", user.id).order("created_at", { ascending: false });
  if (error) throw error;
  const forms = data ?? [];
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL ?? "https://rhub-lime.vercel.app";
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Entrada de contatos" title="Formulários incorporáveis" description="Consulte os formulários ativos e copie o snippet para seus canais." />
      <Surface className="overflow-x-auto"><table className="w-full min-w-[780px]"><thead><tr className="border-b border-border">{["Formulário", "Origem", "Status", "Endpoint", "Criado em"].map((label) => <th key={label} className="px-4 py-3 text-left text-sm font-semibold">{label}</th>)}</tr></thead><tbody>{forms.map((form) => <tr key={form.id} className="border-b border-border last:border-0"><td className="px-4 py-3"><p className="font-medium">{form.name}</p><details className="mt-1"><summary className="cursor-pointer text-xs text-primary">Ver snippet</summary><pre className="mt-2 max-w-xl whitespace-pre-wrap rounded bg-muted p-2 text-xs">{generateEmailFormSnippet(form.form_key, baseUrl)}</pre></details></td><td className="px-4 py-3 text-sm">{form.origin}</td><td className="px-4 py-3"><StatusBadge tone={form.active ? "success" : "neutral"}>{form.active ? "Ativo" : "Inativo"}</StatusBadge></td><td className="px-4 py-3 text-xs text-muted-foreground">/api/public/email/forms/{form.form_key}</td><td className="px-4 py-3 text-sm">{new Date(form.created_at).toLocaleDateString("pt-BR")}</td></tr>)}</tbody></table>{forms.length === 0 ? <p className="px-4 py-10 text-center text-sm text-muted-foreground">Nenhum formulário criado.</p> : null}</Surface>
    </div>
  );
}
