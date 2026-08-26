'use client';

import { useState } from 'react';
import { excluirEntregaAction } from '@/app/(app)/catalogo/turmas/actions';

export function BotaoExcluirEntrega({ entregaId }: { entregaId: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleExcluir = async () => {
    const confirmado = window.confirm(
      'Excluir esta turma? A exclusão só será concluída se não houver vendas ou custos vinculados.'
    );

    if (!confirmado) return;

    setLoading(true);
    setError('');

    try {
      const result = await excluirEntregaAction(entregaId);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      window.location.reload();
    } catch {
      setError('Não foi possível excluir a turma. Nenhum dado foi alterado.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleExcluir}
        disabled={loading}
        className="text-sm font-medium text-red-700 hover:text-red-900 disabled:cursor-not-allowed disabled:text-gray-400"
      >
        {loading ? 'Excluindo...' : 'Excluir'}
      </button>
      {error ? (
        <p className="max-w-64 text-right text-xs text-red-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
