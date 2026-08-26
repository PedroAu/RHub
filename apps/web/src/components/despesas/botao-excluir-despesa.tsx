'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { excluirCustoDiretoAction, excluirDespesaNaoDiretaAction } from '@/app/(app)/despesas/actions';

export function BotaoExcluirDespesa({ id, tipo }: { id: string; tipo: 'custo_direto' | 'despesa_nao_direta' }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const demonstrative = tipo === 'custo_direto' ? 'este custo direto' : 'esta despesa não direta';
  const object = tipo === 'custo_direto' ? 'o custo direto' : 'a despesa não direta';

  async function handleExcluir() {
    const confirmado = window.confirm(
      `Excluir ${demonstrative}? A operação é permanente e atualizará os indicadores financeiros.`
    );

    if (!confirmado) return;

    setLoading(true);
    setError('');

    try {
      const result =
        tipo === 'custo_direto' ? await excluirCustoDiretoAction(id) : await excluirDespesaNaoDiretaAction(id);

      if (!result.ok) {
        setError(result.error);
        return;
      }

      router.replace('/despesas');
      router.refresh();
    } catch {
      setError(`Não foi possível excluir ${object}. Nenhum dado foi alterado.`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="inline-flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleExcluir}
        disabled={loading}
        className="text-sm font-semibold text-rose-700 transition hover:text-rose-900 disabled:cursor-not-allowed disabled:text-slate-400"
      >
        {loading ? 'Excluindo...' : 'Excluir'}
      </button>
      {error ? (
        <p className="max-w-64 text-right text-xs text-rose-700" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}
