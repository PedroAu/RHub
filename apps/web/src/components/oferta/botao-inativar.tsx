'use client';

import { useState } from 'react';
import { inativarOfertaAction } from '@/app/(app)/catalogo/actions';

export function BotaoInativar({ ofertaId, onSuccess }: { ofertaId: string; onSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleInativar = async () => {
    if (!confirm('Tem certeza que deseja inativar esta oferta?')) return;

    setLoading(true);
    setError('');

    try {
      await inativarOfertaAction(ofertaId);
      onSuccess();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro ao inativar';
      setError(msg);
      setLoading(false);
    }
  };

  if (error) {
    return <span className="text-xs text-red-600">{error}</span>;
  }

  return (
    <button
      onClick={handleInativar}
      disabled={loading}
      className="text-sm text-red-600 hover:text-red-800 disabled:text-gray-400 transition-colors"
    >
      {loading ? 'Inativando...' : 'Inativar'}
    </button>
  );
}
