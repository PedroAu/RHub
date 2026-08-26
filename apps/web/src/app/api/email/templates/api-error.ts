import { NextResponse } from "next/server";
import { apiError, type ApiErrorCode } from "@rhub/shared";

type ErrorWithMetadata = {
  code?: unknown;
  message?: unknown;
  issues?: unknown;
};

function errorMetadata(error: unknown): ErrorWithMetadata {
  return error && typeof error === "object" ? (error as ErrorWithMetadata) : {};
}

function fieldErrors(error: unknown): Record<string, string[]> | undefined {
  const issues = errorMetadata(error).issues;
  if (!Array.isArray(issues)) return undefined;

  const result: Record<string, string[]> = {};
  for (const issue of issues) {
    if (!issue || typeof issue !== "object") continue;
    const path = Array.isArray((issue as { path?: unknown }).path)
      ? (issue as { path: unknown[] }).path.map(String).join(".")
      : "template";
    const key = path || "template";
    result[key] = [...(result[key] ?? []), "Valor inválido."];
  }
  return Object.keys(result).length ? result : undefined;
}

function classifyError(error: unknown): ApiErrorCode {
  const metadata = errorMetadata(error);
  const code = typeof metadata.code === "string" ? metadata.code : "";
  const message = typeof metadata.message === "string" ? metadata.message : "";

  if (Array.isArray(metadata.issues) || error instanceof SyntaxError)
    return "validation_error";
  if (["PGRST116", "P0002"].includes(code)) return "not_found";
  if (code === "23505") return "conflict";
  if (code === "42501") return "forbidden";
  if (
    ["template_name_required", "template_url_protocol_invalid"].includes(
      message,
    ) ||
    message.startsWith("template_variable_missing:")
  )
    return "validation_error";
  return "internal_error";
}

const SAFE_MESSAGES: Record<ApiErrorCode, string> = {
  validation_error: "Os dados do template são inválidos.",
  unauthorized: "É necessário entrar para acessar os templates.",
  forbidden: "Você não tem permissão para alterar este template.",
  not_found: "Template não encontrado.",
  conflict: "Já existe um template com esses dados.",
  internal_error: "Não foi possível processar o template.",
};

export function templateUnauthorizedResponse() {
  const { body, status } = apiError("unauthorized", SAFE_MESSAGES.unauthorized);
  return NextResponse.json(body, { status });
}

export function templateErrorResponse(error: unknown, fallbackMessage: string) {
  const code = classifyError(error);
  const { body, status } = apiError(
    code,
    code === "internal_error" ? fallbackMessage : SAFE_MESSAGES[code],
    code === "validation_error" ? fieldErrors(error) : undefined,
  );
  return NextResponse.json(body, { status });
}
