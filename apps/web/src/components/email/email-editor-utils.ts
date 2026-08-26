import type { EmailBlock } from "@rhub/email";

type ColumnsBlock = Extract<EmailBlock, { type: "columns" }>;

export type EmailPreviewDevice = "desktop" | "mobile";

export function resizeEmailColumns(
  columns: ColumnsBlock["columns"],
  requestedCount: number,
): ColumnsBlock["columns"] {
  const count = Math.min(4, Math.max(1, Math.trunc(requestedCount)));
  return Array.from({ length: count }, (_item, index) =>
    columns[index]?.length
      ? columns[index]
      : [{ type: "text", text: `Coluna ${index + 1}` }],
  );
}

export function updateEmailColumnText(
  columns: ColumnsBlock["columns"],
  columnIndex: number,
  text: string,
): ColumnsBlock["columns"] {
  return columns.map((column, index) =>
    index === columnIndex
      ? [{ type: "text", text }, ...column.slice(1)]
      : column,
  );
}

export function getEmailPreviewWidthClass(device: EmailPreviewDevice) {
  return device === "mobile" ? "max-w-[375px]" : "max-w-[720px]";
}

export function buildEmailPreviewVariables(variables: string[]) {
  const result: Record<string, unknown> = {
    full_name: "Ana",
    email: "ana@example.com",
    custom_fields: {},
  };

  for (const variable of variables) {
    const path = variable.slice(2, -2).replace(/^contact\./, "");
    const parts = path.split(".").filter(Boolean);
    let current = result;
    parts.forEach((part, index) => {
      if (index === parts.length - 1) {
        if (current[part] === undefined) current[part] = "Exemplo";
        return;
      }
      if (!current[part] || typeof current[part] !== "object") {
        current[part] = {};
      }
      current = current[part] as Record<string, unknown>;
    });
  }

  return result;
}
