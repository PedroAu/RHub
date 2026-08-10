// Formato padrão de resposta de erro da API (architecture.md §16.3).
// Todo Route Handler e Server Action que retorna erro ao cliente usa este
// envelope — nunca vazar mensagens cruas do Postgres/Supabase (podem expor
// schema ou dados) nem stack traces.

export type ApiErrorCode =
  | "validation_error" // input reprovado no Zod (§9.1 — validação na borda)
  | "unauthorized" // sem sessão válida
  | "forbidden" // sessão válida, mas RLS/papel negou (§5)
  | "not_found"
  | "conflict" // ex.: transição de status inválida (§4.4), documento duplicado
  | "internal_error"; // erro inesperado — detalhes só no log server-side

export interface ApiErrorResponse {
  error: {
    code: ApiErrorCode;
    /** Mensagem segura para exibir ao usuário (pt-BR, sem detalhes internos). */
    message: string;
    /** Erros de campo (validation_error): caminho do campo → mensagens. */
    fieldErrors?: Record<string, string[]>;
  };
}

const HTTP_STATUS: Record<ApiErrorCode, number> = {
  validation_error: 422,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  internal_error: 500,
};

export function apiError(
  code: ApiErrorCode,
  message: string,
  fieldErrors?: Record<string, string[]>,
): { body: ApiErrorResponse; status: number } {
  return {
    body: { error: { code, message, ...(fieldErrors ? { fieldErrors } : {}) } },
    status: HTTP_STATUS[code],
  };
}
