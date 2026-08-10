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
    <div>
      <button
        onClick={handleLogout}
        disabled={loading || !!error}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:text-gray-900 disabled:text-gray-400 transition-colors"
        title={error || undefined}
      >
        {loading ? 'Saindo...' : error ? '❌ Erro' : 'Sair'}
      </button>
      {error && (
        <div className="absolute bg-red-100 border border-red-400 text-red-700 px-3 py-2 rounded text-xs mt-1 whitespace-nowrap">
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
