export default function PainelLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando painel estratégico">
      <div className="space-y-2">
        <div className="h-3 w-32 animate-pulse rounded bg-slate-200" />
        <div className="h-8 w-72 max-w-full animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded bg-slate-200" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-md border border-slate-200 bg-white" />)}
      </div>
      <div className="h-36 animate-pulse rounded-md border border-slate-200 bg-white" />
      <div className="grid gap-4 min-[1100px]:grid-cols-2">
        {Array.from({ length: 2 }, (_, index) => <div key={index} className="h-80 animate-pulse rounded-md border border-slate-200 bg-white" />)}
      </div>
      <div className="h-72 animate-pulse rounded-md border border-slate-200 bg-white" />
      <p className="sr-only">Carregando indicadores e tabelas do painel.</p>
    </div>
  );
}
