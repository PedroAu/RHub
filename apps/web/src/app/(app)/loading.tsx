export default function AppLoading() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Carregando tela">
      <div className="space-y-2">
        <div className="h-3 w-28 animate-pulse rounded bg-slate-200" />
        <div className="h-8 w-64 max-w-full animate-pulse rounded bg-slate-200" />
        <div className="h-4 w-full max-w-xl animate-pulse rounded bg-slate-200" />
      </div>
      <div className="h-32 animate-pulse rounded-md border border-slate-200 bg-white" />
      <div className="h-64 animate-pulse rounded-md border border-slate-200 bg-white" />
      <p className="sr-only">Carregando dados da tela.</p>
    </div>
  );
}
