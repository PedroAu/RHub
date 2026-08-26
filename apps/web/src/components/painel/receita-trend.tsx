import type { ReceitaConsolidada } from '@rhub/financeiro';

function formatCurrency(value: number) {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    maximumFractionDigits: 0,
  });
}

function formatCompetencia(value: string) {
  return new Date(value).toLocaleDateString('pt-BR', {
    month: 'short',
    year: '2-digit',
  });
}

export function ReceitaTrend({ receitas }: { receitas: ReceitaConsolidada[] }) {
  if (receitas.length === 0) return null;

  const points = receitas.map((item, index) => ({
    x: receitas.length === 1 ? 50 : (index / (receitas.length - 1)) * 100,
    value: item.receita_paga,
  }));
  const max = Math.max(...points.map((point) => point.value), 1);
  const polyline = points
    .map((point) => `${point.x},${100 - (point.value / max) * 82 - 9}`)
    .join(' ');

  return (
    <div className="px-4 pb-4 pt-2 sm:px-5">
      <div className="rounded-md bg-slate-50 p-3">
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="h-36 w-full overflow-visible"
          role="img"
          aria-label="Linha de evolução da receita paga por período"
        >
          <line x1="0" x2="100" y1="90" y2="90" stroke="currentColor" className="text-slate-200" strokeWidth="0.8" />
          <polyline points={polyline} fill="none" stroke="currentColor" className="text-primary" strokeWidth="2.2" vectorEffect="non-scaling-stroke" />
          {points.map((point, index) => (
            <circle key={`${point.x}-${index}`} cx={point.x} cy={100 - (point.value / max) * 82 - 9} r="2.2" fill="currentColor" className="text-primary" vectorEffect="non-scaling-stroke">
              <title>{`${formatCompetencia(receitas[index].competencia)}: ${formatCurrency(point.value)}`}</title>
            </circle>
          ))}
        </svg>
        <div className="mt-2 flex justify-between gap-2 text-[0.6875rem] text-slate-500">
          {receitas.map((item) => <span key={item.competencia}>{formatCompetencia(item.competencia)}</span>)}
        </div>
      </div>
      <p className="mt-2 text-xs text-slate-500">A linha mostra apenas receita paga; os demais estados permanecem na tabela.</p>
    </div>
  );
}
