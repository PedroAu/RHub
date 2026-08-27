import { NextResponse } from "next/server";
import { apiError, type ApiErrorCode } from "@rhub/shared";

type ErrorMetadata = { code?: unknown; issues?: unknown; message?: unknown };

function metadata(error: unknown): ErrorMetadata {
  return error && typeof error === "object" ? (error as ErrorMetadata) : {};
}

function validationFields(error: unknown) {
  const issues = metadata(error).issues;
  if (!Array.isArray(issues)) return undefined;
  const result: Record<string, string[]> = {};
  for (const issue of issues) {
    if (!issue || typeof issue !== "object") continue;
    const path = Array.isArray((issue as { path?: unknown }).path)
      ? (issue as { path: unknown[] }).path.map(String).join(".")
      : "form";
    const key = path || "form";
    result[key] = [...(result[key] ?? []), "Valor inválido."];
  }
  return Object.keys(result).length ? result : undefined;
}

function classify(error: unknown): ApiErrorCode {
  const details = metadata(error);
  if (Array.isArray(details.issues) || error instanceof SyntaxError)
    return "validation_error";
  if (details.code === "23505") return "conflict";
  if (details.code === "42501") return "forbidden";
  if (["PGRST116", "P0002"].includes(String(details.code))) return "not_found";
  if (
    ["contact_not_found", "owner_id_required"].includes(String(details.message))
  )
    return "not_found";
  return "internal_error";
}

const messages: Record<ApiErrorCode, string> = {
  validation_error: "Revise os dados informados.",
  unauthorized: "É necessário entrar para gerenciar contatos.",
  forbidden: "Você não tem permissão para alterar estes contatos.",
  not_found: "O recurso de audiência não foi encontrado.",
  conflict: "Já existe um recurso de audiência com esses dados.",
  internal_error: "Não foi possível concluir esta operação de contatos.",
};

export function contactsUnauthorized() {
  const { body, status } = apiError("unauthorized", messages.unauthorized);
  return NextResponse.json(body, { status });
}

export function contactsError(
  error: unknown,
  fallback = messages.internal_error,
) {
  const code = classify(error);
  const { body, status } = apiError(
    code,
    code === "internal_error" ? fallback : messages[code],
    code === "validation_error" ? validationFields(error) : undefined,
  );
  return NextResponse.json(body, { status });
}
