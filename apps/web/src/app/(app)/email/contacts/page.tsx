import { requireAuth } from "@rhub/auth";
import { PageHeader } from "@/components/ui/layout";
import { ContactWorkspace } from "@/components/email/contact-workspace";

export default async function EmailContactsPage() {
  await requireAuth();
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Contatos e audiência"
        title="Central de contatos"
        description="Importe, organize e selecione a audiência para suas campanhas sem sair do E-mail Studio."
      />
      <ContactWorkspace />
    </div>
  );
}
