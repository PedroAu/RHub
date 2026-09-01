import { requireAuth } from "@rhub/auth";
import { createClient } from "@/lib/supabase/server";
import { listEmailTemplates } from "@rhub/email/templates";
import { EmailEditor } from "@/components/email/email-editor";
import { PageHeader } from "@/components/ui/layout";

export default async function EmailTemplatesPage() {
  const user = await requireAuth();
  const client = await createClient();
  const templates = await listEmailTemplates({ client, ownerId: user.id });
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="E-mail marketing particular" title="Templates e editor visual" description="Crie uma mensagem responsiva sem editar HTML diretamente." />
      <EmailEditor initialTemplates={templates.map((template) => ({ id: template.id, name: template.name, status: template.status }))} />
    </div>
  );
}
