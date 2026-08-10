import type { RelatorioCapacidade } from '@rhub/capacidade';

const AREA_LABELS: Record<RelatorioCapacidade['area'], string> = {
  comercial: 'Comercial',
  marketing: 'Marketing',
  operacional: 'Operacional',
  financeira: 'Financeira',
};

const FAIXA_CONFIG: Record<
  RelatorioCapacidade['faixa'],
  { label: string; className: string }
> = {
  indisponivel: { label: 'Indisponível', className: 'bg-slate-100 text-slate-700' },
  dentro_meta: { label: 'Dentro da meta', className: 'bg-emerald-100 text-emerald-800' },
  atencao: { label: 'Atenção', className: 'bg-amber-100 text-amber-800' },
  sobrecarga: { label: 'Sobrecarga', className: 'bg-rose-100 text-rose-800' },
};

function formatHours(value: number) {
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} h`;
}

function formatPercent(value: number | null) {
  return value === null
    ? 'Indisponível'
    : `${value.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
}

export function ResumoCapacidade({ relatorio }: { relatorio: RelatorioCapacidade[] }) {
  return (
    <div className="space-y-6">
      <section aria-label="Resumo por área" className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {relatorio.map((item) => {
          const faixa = FAIXA_CONFIG[item.faixa];

          return (
            <article
              key={item.area}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-500">Área</p>
                  <h2 className="mt-1 text-xl font-semibold text-slate-900">
                    {AREA_LABELS[item.area]}
                  </h2>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-semibold ${faixa.className}`}>
                  {faixa.label}
                </span>
              </div>
              <p className="mt-5 text-3xl font-semibold text-slate-900">
                {formatPercent(item.ocupacao_percentual)}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                {item.colaboradores_ativos} colaborador(es) ativo(s)
              </p>
              {item.avaliar_contratacao ? (
                <p className="mt-4 rounded-xl bg-rose-50 px-3 py-2 text-sm font-medium text-rose-800">
                  Avaliar contratação: três meses consecutivos de sobrecarga.
                </p>
              ) : null}
            </article>
          );
        })}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Detalhamento da capacidade</h2>
          <p className="mt-1 text-sm text-slate-500">
            A meta produtiva corresponde a 80% da capacidade disponível.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50">
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Área</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Carga</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Capacidade</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Meta 80%</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Ocupação</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Lacuna</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Equiv. pessoa</th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Histórico</th>
              </tr>
            </thead>
            <tbody>
              {relatorio.map((item) => (
                <tr key={item.area} className="border-b border-slate-100">
                  <td className="px-4 py-4 text-sm font-medium text-slate-900">
                    {AREA_LABELS[item.area]}
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-700">{formatHours(item.carga_prevista)}</td>
                  <td className="px-4 py-4 text-sm text-slate-700">{formatHours(item.capacidade_disponivel)}</td>
                  <td className="px-4 py-4 text-sm text-slate-700">{formatHours(item.capacidade_produtiva_alvo)}</td>
                  <td className="px-4 py-4 text-sm font-semibold text-slate-900">
                    {formatPercent(item.ocupacao_percentual)}
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-700">{formatHours(item.lacuna_horas)}</td>
                  <td className="px-4 py-4 text-sm text-slate-700">
                    {item.equivalente_pessoa === null
                      ? 'Indisponível'
                      : item.equivalente_pessoa.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}
                  </td>
                  <td className="px-4 py-4 text-sm text-slate-700">
                    {item.meses_sobrecarga_consecutivos}/3 meses
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
