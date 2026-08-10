function singleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function formatDate(year: number, monthIndex: number, day: number) {
  return [year, String(monthIndex + 1).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

function periodoMensalPadrao(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  return {
    inicio: formatDate(year, month, 1),
    fim: formatDate(year, month, new Date(year, month + 1, 0).getDate()),
  };
}

function parseIsoDate(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));

  return date.getUTCFullYear() === year
    && date.getUTCMonth() === month - 1
    && date.getUTCDate() === day
    ? date
    : null;
}

export function normalizarPeriodoCapacidade(
  params: Record<string, string | string[] | undefined>,
  now = new Date(),
) {
  const fallback = periodoMensalPadrao(now);
  const inicio = singleValue(params.inicio) ?? fallback.inicio;
  const fim = singleValue(params.fim) ?? fallback.fim;
  const startDate = parseIsoDate(inicio);
  const endDate = parseIsoDate(fim);
  const days = startDate && endDate
    ? (endDate.getTime() - startDate.getTime()) / 86_400_000
    : Number.NaN;

  if (!Number.isFinite(days) || days < 0 || days > 366) return fallback;
  return { inicio, fim };
}
