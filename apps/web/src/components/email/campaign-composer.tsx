"use client";

import { useState } from "react";
import type { EmailDocument } from "@rhub/email/templates";

type CampaignTemplate = { id: string; name: string; versionId: string; document: EmailDocument };

export function CampaignComposer({ templates }: { templates: CampaignTemplate[] }) {
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStatus(null);
    const form = new FormData(event.currentTarget);
    const template = templates.find((item) => item.id === templateId);
    if (!template) {
      setStatus("Escolha um template antes de continuar.");
      setLoading(false);
      return;
    }
    const scheduledAt = String(form.get("scheduled_at") ?? "").trim();
    try {
      const response = await fetch("/api/email/campaigns", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          name: form.get("name"),
          subject: form.get("subject"),
          template_id: template.id,
          template_version_id: template.versionId,
          content_snapshot: template.document,
          audience: { status: "active" },
          ...(scheduledAt ? { scheduled_at: new Date(scheduledAt).toISOString() } : {}),
        }),
      });
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) {
        setStatus(payload.message ?? "Não foi possível preparar a campanha.");
        return;
      }
      event.currentTarget.reset();
      setStatus("Campanha preparada. Revise o preflight antes de enviar.");
    } catch {
      setStatus("Não foi possível preparar a campanha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-xl border border-border bg-card p-5 lg:grid-cols-2">
      <div className="lg:col-span-2"><h2 className="text-lg font-semibold">Preparar nova campanha</h2><p className="mt-1 text-sm text-muted-foreground">A campanha fica em rascunho ou agendada; nenhum e-mail é enviado nesta etapa.</p></div>
      <label className="text-sm font-medium">Nome<input name="name" required className="rhub-control mt-1 w-full" placeholder="Newsletter de agosto" /></label>
      <label className="text-sm font-medium">Assunto<input name="subject" required className="rhub-control mt-1 w-full" placeholder="Novidades da RH Cursos" /></label>
      <label className="text-sm font-medium">Template<select name="template_id" value={templateId} onChange={(event) => setTemplateId(event.target.value)} required className="rhub-control mt-1 w-full">{templates.length ? templates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>) : <option value="">Nenhum template publicado</option>}</select></label>
      <label className="text-sm font-medium">Agendar (opcional)<input name="scheduled_at" type="datetime-local" className="rhub-control mt-1 w-full" /></label>
      <div className="flex items-center gap-3 lg:col-span-2"><button type="submit" disabled={loading || !templates.length} className="inline-flex items-center rounded-md bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground disabled:cursor-not-allowed disabled:opacity-60">{loading ? "Preparando…" : "Preparar campanha"}</button>{status ? <p role="status" className="text-sm text-muted-foreground">{status}</p> : null}</div>
    </form>
  );
}
