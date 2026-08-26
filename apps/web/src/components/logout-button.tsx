'use client';

import { useState } from 'react';

export function LogoutButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogout = async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch('/api/auth/logout', { method: 'POST' });
      if (!response.ok) {
        throw new Error('Falha ao fazer logout');
      }
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Erro ao fazer logout';
      setError(errorMessage);
      setLoading(false);
      console.error('Erro ao fazer logout:', err);
    }
  };

  return (
    <div className="relative shrink-0">
      <button
        onClick={handleLogout}
        disabled={loading || !!error}
        className="min-h-10 rounded-md border border-border px-3 py-2 text-sm font-semibold text-foreground transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:text-muted-foreground"
        title={error || undefined}
      >
        {loading ? 'Saindo...' : error ? '❌ Erro' : 'Sair'}
      </button>
      {error && (
        <div role="alert" className="absolute right-0 z-10 mt-2 w-max max-w-[18rem] rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-xs text-danger">
          {error}
          <button
            onClick={handleLogout}
            className="ml-2 font-semibold underline hover:text-red-900"
          >
            Tentar novamente
          </button>
          <button
            onClick={() => setError(null)}
            className="ml-2 font-bold hover:text-red-900"
          >
            ✕
          </button>
        </div>
      )}
    </div>
  );
}
