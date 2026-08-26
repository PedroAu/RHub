'use client';

export default function PainelError({ reset }: { reset: () => void }) {
  return (
    <main className="rhub-empty-state" role="alert">
      <h1 className="font-semibold text-slate-900">Não foi possível carregar o painel</h1>
      <p className="mt-1 text-sm text-slate-600">Verifique a conexão e tente novamente.</p>
      <button type="button" onClick={reset} className="mt-4 bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
        Tentar novamente
      </button>
    </main>
  );
}
