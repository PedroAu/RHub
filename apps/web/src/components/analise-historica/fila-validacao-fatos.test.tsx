import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { FilaValidacaoFatos, type PendingFact } from "./fila-validacao-fatos";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}));

const fact: PendingFact = {
  fact_id: "fact-1",
  document_id: "document-1",
  document_version_id: "version-1",
  fact_code: "net_amount",
  category_code: "nfe_xml",
  value_kind: "numeric",
  numeric_value: 125.4,
  text_value: null,
  date_value: null,
  boolean_value: null,
  unit: "BRL",
  currency: "BRL",
  confidence: 0.9,
  validation_status: "pending",
  observed_at: "2026-08-27",
  source_path: "fiscal/documento.xml",
  page_start: 1,
  page_end: 1,
};

describe("FilaValidacaoFatos", () => {
  it("orienta quando não há fatos pendentes", () => {
    expect(renderToStaticMarkup(<FilaValidacaoFatos facts={[]} />)).toContain(
      "Não há fatos pendentes",
    );
  });

  it("exibe revisão explícita com o valor extraído", () => {
    const html = renderToStaticMarkup(<FilaValidacaoFatos facts={[fact]} />);
    expect(html).toContain("Revisão humana obrigatória");
    expect(html).toContain("R$");
    expect(html).toContain("Validar");
    expect(html).toContain("Rejeitar");
    expect(html).not.toContain("Valor textual/estruturado");
  });

  it("mantém contexto já validado ao exibir pendências do mesmo documento", () => {
    const html = renderToStaticMarkup(
      <FilaValidacaoFatos
        facts={[
          fact,
          {
            ...fact,
            fact_id: "fact-2",
            fact_code: "issue_date",
            value_kind: "date",
            numeric_value: null,
            date_value: "2026-08-27",
            unit: null,
            currency: null,
            validation_status: "validated",
          },
        ]}
      />,
    );
    expect(html).toContain("2026-08-27");
    expect(html).toContain("Valor líquido");
    expect(html).not.toContain("Data não extraída");
  });

  it("prioriza o fato corrigido pendente no resumo do documento", () => {
    const html = renderToStaticMarkup(
      <FilaValidacaoFatos
        facts={[
          {
            ...fact,
            fact_id: "old-fact",
            numeric_value: 80000,
            validation_status: "rejected",
          },
          fact,
        ]}
      />,
    );
    expect(html).toContain("125,40");
    expect(html).not.toContain("80.000,00");
  });

  it("mantém a data pendente corrigida quando o fato rejeitado vem depois", () => {
    const html = renderToStaticMarkup(
      <FilaValidacaoFatos
        facts={[
          {
            ...fact,
            fact_id: "pending-date",
            fact_code: "issue_date",
            value_kind: "date",
            numeric_value: null,
            date_value: "2026-08-27",
            unit: null,
            currency: null,
            validation_status: "pending",
          },
          {
            ...fact,
            fact_id: "rejected-date",
            fact_code: "issue_date",
            value_kind: "date",
            numeric_value: null,
            date_value: "2025-01-01",
            unit: null,
            currency: null,
            validation_status: "rejected",
          },
        ]}
      />,
    );
    expect(html).toContain("2026-08-27");
    expect(html).not.toContain("2025-01-01");
  });
});
