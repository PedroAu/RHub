"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { EmailDocument } from "@rhub/email/templates";
import { Button } from "@/components/ui/button";

type CampaignTemplate = {
  id: string;
  name: string;
  versionId: string;
  document: EmailDocument;
};
type AudienceOptions = {
  lists: { id: string; name: string }[];
  tags: { id: string; name: string }[];
  segments: { id: string; name: string }[];
};

export function resolveCampaignAudience(
  kind: "active" | "list" | "tag" | "segment",
  value: string,
) {
  if (kind === "list") return { list: value };
  if (kind === "tag") return { tags: [value] };
  if (kind === "segment") return { dynamic_segment_id: value };
  return { status: "active" };
}

export function CampaignComposer({
  templates,
  audiences,
}: {
  templates: CampaignTemplate[];
  audiences: AudienceOptions;
}) {
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [templateId, setTemplateId] = useState(templates[0]?.id ?? "");
  const [audienceKind, setAudienceKind] = useState<
    "active" | "list" | "tag" | "segment"
  >("active");
  const [audienceValue, setAudienceValue] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setStatus(null);
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const template = templates.find((item) => item.id === templateId);
    if (!template) {
      setStatus("Escolha um template antes de continuar.");
      setLoading(false);
      return;
    }
    const scheduledAt = String(form.get("scheduled_at") ?? "").trim();
    const audience = resolveCampaignAudience(audienceKind, audienceValue);
    if (audienceKind !== "active" && !audienceValue) {
      setStatus("Escolha uma audiência antes de continuar.");
      setLoading(false);
      return;
    }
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
          audience,
          ...(scheduledAt
            ? { scheduled_at: new Date(scheduledAt).toISOString() }
            : {}),
        }),
      });
      const payload = (await response.json()) as { message?: string };
      if (!response.ok) {
        setStatus(payload.message ?? "Não foi possível preparar a campanha.");
        return;
      }
      formElement.reset();
      setStatus("Campanha preparada. Revise o preflight antes de enviar.");
      router.refresh();
    } catch {
      setStatus("Não foi possível preparar a campanha.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      id="nova-campanha"
      onSubmit={submit}
      className="grid scroll-mt-6 gap-5 rounded-2xl border border-border bg-card p-5 shadow-sm lg:grid-cols-[minmax(0,1fr)_15rem]"
    >
      <div className="lg:col-span-2">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-primary">
              Comece aqui
            </p>
            <h2 className="mt-1 text-lg font-bold">Preparar nova campanha</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              A campanha fica em rascunho ou agendada; nenhum e-mail é enviado
              nesta etapa.
            </p>
          </div>
          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-semibold text-emerald-700">
            Modo seguro
          </span>
        </div>
        <div className="mt-5 flex items-center gap-2 overflow-x-auto pb-1 text-xs font-semibold">
          <span className="flex shrink-0 items-center gap-2 text-primary">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary text-[0.65rem] text-primary-foreground">
              1
            </span>{" "}
            Conteúdo
          </span>
          <span className="h-px w-8 shrink-0 bg-border" />
          <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[0.65rem]">
              2
            </span>{" "}
            Público
          </span>
          <span className="h-px w-8 shrink-0 bg-border" />
          <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[0.65rem]">
              3
            </span>{" "}
            Agendamento
          </span>
          <span className="h-px w-8 shrink-0 bg-border" />
          <span className="flex shrink-0 items-center gap-2 text-muted-foreground">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-muted text-[0.65rem]">
              4
            </span>{" "}
            Revisão
          </span>
        </div>
      </div>
      <div className="grid gap-5 lg:col-span-2 lg:grid-cols-[minmax(0,1fr)_15rem]">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-medium">
            Nome
            <input
              name="name"
              required
              className="rhub-control mt-1 w-full"
              placeholder="Newsletter de agosto"
            />
          </label>
          <label className="text-sm font-medium">
            Assunto
            <input
              name="subject"
              required
              className="rhub-control mt-1 w-full"
              placeholder="Novidades da RH Cursos"
            />
          </label>
          <label className="text-sm font-medium">
            Template
            <select
              name="template_id"
              value={templateId}
              onChange={(event) => setTemplateId(event.target.value)}
              required
              className="rhub-control mt-1 w-full"
            >
              {templates.length ? (
                templates.map((template) => (
                  <option key={template.id} value={template.id}>
                    {template.name}
                  </option>
                ))
              ) : (
                <option value="">Nenhum template publicado</option>
              )}
            </select>
          </label>
          <label className="text-sm font-medium">
            Agendar (opcional)
            <input
              name="scheduled_at"
              type="datetime-local"
              className="rhub-control mt-1 w-full"
            />
          </label>
          <label className="text-sm font-medium">
            Tipo de audiência
            <select
              value={audienceKind}
              onChange={(event) => {
                setAudienceKind(event.target.value as typeof audienceKind);
                setAudienceValue("");
              }}
              className="rhub-control mt-1 w-full"
            >
              <option value="active">Todos os contatos ativos</option>
              <option value="list">Uma lista</option>
              <option value="tag">Uma tag</option>
              <option value="segment">Um segmento</option>
            </select>
          </label>
          {audienceKind !== "active" ? (
            <label className="text-sm font-medium">
              Audiência
              <select
                value={audienceValue}
                onChange={(event) => setAudienceValue(event.target.value)}
                required
                className="rhub-control mt-1 w-full"
              >
                <option value="">Selecione</option>
                {(audienceKind === "list"
                  ? audiences.lists
                  : audienceKind === "tag"
                    ? audiences.tags
                    : audiences.segments
                ).map((item) => (
                  <option
                    key={item.id}
                    value={audienceKind === "segment" ? item.id : item.name}
                  >
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <div className="rounded-lg bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
              Todos os contatos com status ativo entram na prévia da audiência.
            </div>
          )}
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <Button type="submit" disabled={loading || !templates.length}>
              {loading ? "Preparando…" : "Preparar campanha"}
            </Button>
            {status ? (
              <p role="status" className="text-sm text-muted-foreground">
                {status}
              </p>
            ) : null}
          </div>
        </div>
        <aside
          className="rounded-xl bg-muted/55 p-4"
          aria-label="Próximos passos"
        >
          <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted-foreground">
            Próximos passos
          </p>
          <ol className="mt-3 space-y-3 text-xs leading-5 text-muted-foreground">
            <li>
              <strong className="text-foreground">1. Escolha o conteúdo</strong>
              <br />
              Use um template publicado.
            </li>
            <li>
              <strong className="text-foreground">2. Revise o público</strong>
              <br />A audiência ativa é capturada no preparo.
            </li>
            <li>
              <strong className="text-foreground">3. Faça o preflight</strong>
              <br />
              Confirme remetente e limites antes do envio.
            </li>
          </ol>
        </aside>
      </div>
    </form>
  );
}
