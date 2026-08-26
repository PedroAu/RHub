import { describe, expect, it } from "vitest";
import {
  buildEmailPreviewVariables,
  getEmailPreviewWidthClass,
  resizeEmailColumns,
  updateEmailColumnText,
} from "./email-editor-utils";

describe("EMAIL-4 editor visual", () => {
  it("configura de uma a quatro colunas preservando conteúdo existente", () => {
    const columns = resizeEmailColumns(
      [
        [
          { type: "text", text: "Conteúdo original" },
          { type: "text", text: "Complemento preservado" },
        ],
      ],
      3,
    );

    expect(columns).toHaveLength(3);
    expect(columns[0]?.[0]?.text).toBe("Conteúdo original");
    expect(columns[2]?.[0]?.text).toBe("Coluna 3");
    expect(updateEmailColumnText(columns, 1, "Agenda")[1]?.[0]?.text).toBe(
      "Agenda",
    );
    expect(updateEmailColumnText(columns, 0, "Atualizado")[0]?.[1]?.text).toBe(
      "Complemento preservado",
    );
    expect(resizeEmailColumns(columns, 99)).toHaveLength(4);
    expect(resizeEmailColumns(columns, 0)).toHaveLength(1);
  });

  it("mantém viewports desktop e mobile distintos", () => {
    expect(getEmailPreviewWidthClass("desktop")).toBe("max-w-[720px]");
    expect(getEmailPreviewWidthClass("mobile")).toBe("max-w-[375px]");
  });

  it("gera exemplos para variáveis comuns e campos personalizados", () => {
    expect(
      buildEmailPreviewVariables([
        "{{contact.email}}",
        "{{contact.custom_fields.empresa.nome}}",
      ]),
    ).toMatchObject({
      email: "ana@example.com",
      custom_fields: { empresa: { nome: "Exemplo" } },
    });
  });
});
