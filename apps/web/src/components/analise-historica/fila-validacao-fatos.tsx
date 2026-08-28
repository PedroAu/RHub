"use client";

import { Fragment, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

export type PendingFact = {
  fact_id: string;
  document_id: string;
  document_version_id: string;
  fact_code: string;
  category_code: string;
  value_kind: "numeric" | "text" | "date" | "boolean" | "json";
  numeric_value: number | string | null;
  text_value: string | null;
  date_value: string | null;
  boolean_value: boolean | null;
  unit: string | null;
  currency: string | null;
  confidence: number | string | null;
  validation_status: "pending" | "validated" | "rejected";
  observed_at: string | null;
  source_path: string;
  page_start: number | null;
  page_end: number | null;
};

const FACT_LABELS: Record<string, string> = {
  issuer: "Emitente",
  recipient: "Destinatário",
  invoice_number: "Número da NFe",
  issue_date: "Data de emissão",
  service_code: "Código do item",
  gross_amount: "Valor bruto",
  tax_amount: "Impostos",
  net_amount: "Valor líquido",
  revenue: "Receita",
};

const REVIEW_STATUS_PRIORITY: Record<PendingFact["validation_status"], number> =
  {
    pending: 2,
    validated: 1,
    rejected: 0,
  };

function factLabel(code: string) {
  return FACT_LABELS[code] ?? code;
}

function formatValue(fact: PendingFact) {
  if (fact.value_kind === "numeric" && fact.numeric_value !== null) {
    const value = Number(fact.numeric_value);
    if (fact.currency === "BRL" || fact.unit === "BRL") {
      return value.toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
      });
    }
    return value.toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  }
  if (fact.value_kind === "date") return fact.date_value ?? "Data indisponível";
  if (fact.value_kind === "boolean")
    return fact.boolean_value === null
      ? "Booleano indisponível"
      : fact.boolean_value
        ? "Sim"
        : "Não";
  if (fact.value_kind === "text")
    return fact.text_value
      ? fact.text_value.slice(0, 180)
      : "Texto indisponível";
  return "Valor estruturado — revisar na evidência";
}

function factDate(fact: PendingFact) {
  return fact.date_value ?? fact.observed_at;
}

function displaySourcePath(path: string) {
  const marker = "/Backups/";
  const markerIndex = path.indexOf(marker);
  return markerIndex >= 0 ? path.slice(markerIndex + marker.length) : path;
}

export function FilaValidacaoFatos({ facts }: { facts: PendingFact[] }) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function review(factId: string, status: "validated" | "rejected") {
    setLoadingId(factId);
    setMessage(null);
    try {
      const response = await fetch(`/api/knowledge/facts/${factId}/validate`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ status, note: note.trim() || undefined }),
      });
      if (!response.ok) {
        setMessage(
          "Não foi possível registrar a revisão. O fato permanece pendente.",
        );
        return;
      }
      setMessage(status === "validated" ? "Fato validado." : "Fato rejeitado.");
      router.refresh();
    } catch {
      setMessage(
        "Não foi possível conectar ao serviço de validação. O fato permanece pendente.",
      );
    } finally {
      setLoadingId(null);
    }
  }

  const pendingFacts = facts.filter(
    (fact) => fact.validation_status === "pending",
  );
  const pendingDocumentIds = new Set(
    pendingFacts.map((fact) => fact.document_version_id),
  );

  if (pendingFacts.length === 0) {
    return (
      <p className="p-5 text-sm text-slate-600">
        Não há fatos pendentes nesta fila.
      </p>
    );
  }

  const documentDates = new Map<string, PendingFact>();
  for (const fact of facts) {
    if (fact.fact_code !== "issue_date" || !fact.date_value) continue;
    const current = documentDates.get(fact.document_version_id);
    if (
      !current ||
      REVIEW_STATUS_PRIORITY[fact.validation_status] >
        REVIEW_STATUS_PRIORITY[current.validation_status]
    ) {
      documentDates.set(fact.document_version_id, fact);
    }
  }

  const documentGroups = [...pendingDocumentIds].map((documentVersionId) =>
    facts.filter((fact) => fact.document_version_id === documentVersionId),
  );

  return (
    <div className="space-y-4 p-5">
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
        <p className="text-sm font-semibold text-amber-950">
          Revisão humana obrigatória
        </p>
        <p className="mt-1 text-sm text-amber-900">
          Confira valor, período e origem antes de decidir. O resumo inclui
          fatos já revisados da mesma NFe; as ações abaixo se aplicam somente
          aos pendentes. A análise só usa fatos validados; nenhum dado
          operacional é alterado.
        </p>
        <label
          htmlFor="fact-review-note"
          className="mt-3 block text-xs font-semibold text-amber-950"
        >
          Nota da revisão (opcional)
        </label>
        <input
          id="fact-review-note"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={1000}
          className="mt-1 w-full rounded-md border border-amber-300 bg-white px-3 py-2 text-sm text-slate-900"
          placeholder="Ex.: conferido na nota fiscal"
        />
      </div>

      <div
        className="grid gap-3 sm:grid-cols-3"
        aria-label="Resumo da fila de validação"
      >
        <div className="rounded-lg border border-border bg-white p-3">
          <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Fatos pendentes
          </span>
          <span className="text-xl font-semibold text-slate-900">
            {pendingFacts.length}
          </span>
        </div>
        <div className="rounded-lg border border-border bg-white p-3">
          <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Documentos para revisar
          </span>
          <span className="text-xl font-semibold text-slate-900">
            {pendingDocumentIds.size}
          </span>
        </div>
        <div className="rounded-lg border border-border bg-white p-3">
          <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
            Fatos rejeitados no histórico
          </span>
          <span className="text-xl font-semibold text-slate-900">
            {
              facts.filter((fact) => fact.validation_status === "rejected")
                .length
            }
          </span>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-border text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-3 py-3">Fato</th>
              <th className="px-3 py-3">Valor extraído</th>
              <th className="px-3 py-3">Data do fato/documento</th>
              <th className="px-3 py-3">Origem</th>
              <th className="px-3 py-3">Ação</th>
            </tr>
          </thead>
          {documentGroups.map((group) => {
            const first = group[0];
            const valueFor = (code: string) =>
              group
                .filter((fact) => fact.fact_code === code)
                .sort(
                  (a, b) =>
                    REVIEW_STATUS_PRIORITY[b.validation_status] -
                    REVIEW_STATUS_PRIORITY[a.validation_status],
                )[0];
            const documentDate = documentDates.get(first.document_version_id);
            const pendingCount = group.filter(
              (fact) => fact.validation_status === "pending",
            ).length;
            const validatedCount = group.filter(
              (fact) => fact.validation_status === "validated",
            ).length;
            const rejectedCount = group.filter(
              (fact) => fact.validation_status === "rejected",
            ).length;
            return (
              <tbody
                key={first.document_version_id}
                className="divide-y divide-border"
              >
                <tr className="bg-slate-50">
                  <td colSpan={5} className="px-3 py-4">
                    <div className="grid gap-2 text-sm md:grid-cols-5">
                      <div>
                        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Documento
                        </span>
                        <span className="font-semibold text-slate-900">
                          {factLabel(first.category_code)}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Emissão
                        </span>
                        <span className="text-slate-800">
                          {documentDate?.date_value ?? "Data não extraída"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Nº da NFe
                        </span>
                        <span className="text-slate-800">
                          {valueFor("invoice_number")?.text_value ??
                            "Não extraído"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Valor líquido
                        </span>
                        <span className="font-semibold text-slate-900">
                          {valueFor("net_amount")
                            ? formatValue(valueFor("net_amount") as PendingFact)
                            : "Não extraído"}
                        </span>
                      </div>
                      <div>
                        <span className="block text-xs font-semibold uppercase tracking-wide text-slate-500">
                          Revisão
                        </span>
                        <span className="text-slate-800">
                          {validatedCount} validados · {pendingCount} pendentes
                          {rejectedCount
                            ? ` · ${rejectedCount} rejeitados`
                            : ""}
                        </span>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-slate-500">
                      Emitente:{" "}
                      {valueFor("issuer")?.text_value ?? "não extraído"} ·
                      Destinatário:{" "}
                      {valueFor("recipient")?.text_value ?? "não extraído"} ·
                      Origem:{" "}
                      <code>{displaySourcePath(first.source_path)}</code>
                    </p>
                  </td>
                </tr>
                {group
                  .filter((fact) => fact.validation_status === "pending")
                  .map((fact) => (
                    <Fragment key={fact.fact_id}>
                      <tr className="align-top">
                        <td className="px-3 py-4">
                          <p className="font-semibold text-slate-900">
                            {factLabel(fact.fact_code)}
                          </p>
                          <p className="text-xs text-slate-500">
                            {fact.fact_code} · confiança{" "}
                            {fact.confidence === null
                              ? "indisponível"
                              : `${(Number(fact.confidence) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`}
                          </p>
                        </td>
                        <td className="max-w-xs px-3 py-4 font-medium text-slate-900 break-words">
                          {formatValue(fact)}
                        </td>
                        <td className="px-3 py-4 text-slate-600">
                          {factDate(fact) ??
                            (documentDate?.date_value
                              ? `${documentDate.date_value} (documento)`
                              : "Sem período")}
                        </td>
                        <td className="px-3 py-4 text-xs text-slate-600">
                          {fact.page_start
                            ? `p. ${fact.page_start}${fact.page_end && fact.page_end !== fact.page_start ? `–${fact.page_end}` : ""}`
                            : "Documento XML"}
                        </td>
                        <td className="px-3 py-4">
                          <div className="flex flex-wrap gap-2">
                            <Button
                              type="button"
                              size="sm"
                              variant="success"
                              isLoading={loadingId === fact.fact_id}
                              onClick={() => review(fact.fact_id, "validated")}
                            >
                              Validar
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="danger"
                              isLoading={loadingId === fact.fact_id}
                              onClick={() => review(fact.fact_id, "rejected")}
                            >
                              Rejeitar
                            </Button>
                          </div>
                        </td>
                      </tr>
                    </Fragment>
                  ))}
              </tbody>
            );
          })}
        </table>
      </div>
      {message ? (
        <p className="text-sm text-slate-600" role="status">
          {message}
        </p>
      ) : null}
      <p className="text-xs text-slate-500">
        Mostrando {pendingFacts.length} fatos pendentes. A fila é ordenada pela
        data de criação e pode ser atualizada após cada revisão.
      </p>
    </div>
  );
}
