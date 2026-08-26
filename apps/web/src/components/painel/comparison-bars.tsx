import type { LucroPorCanal, LucroPorCurso } from '@rhub/financeiro';

type ComparisonItem = LucroPorCurso | LucroPorCanal;

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

export function ComparisonBars({
  items,
  label,
  value,
}: {
  items: ComparisonItem[];
  label: (item: ComparisonItem) => string;
  value: (item: ComparisonItem) => number;
}) {
  if (items.length === 0) return null;

  const ordered = [...items].sort((left, right) => value(right) - value(left));
  const max = Math.max(...ordered.map(value), 1);

  return (
    <div className="space-y-3 px-4 py-4 sm:px-5" aria-label="Comparação visual">
      {ordered.map((item) => {
        const amount = value(item);
        const width = Math.max((amount / max) * 100, amount > 0 ? 4 : 0);

        return (
          <div key={label(item)} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0">
              <div className="mb-1 flex items-center justify-between gap-3 text-xs">
                <span className="truncate font-medium text-slate-700">{label(item)}</span>
                <span className="tabular-nums font-semibold text-slate-900">{formatCurrency(amount)}</span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${width}%` }}
                />
              </div>
            </div>
          </div>
        );
      })}
      <p className="text-xs text-slate-500">Barras ordenadas pelo resultado; a tabela abaixo preserva os valores exatos.</p>
    </div>
  );
}
