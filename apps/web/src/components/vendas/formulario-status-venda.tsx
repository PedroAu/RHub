'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Venda } from '@rhub/shared';
import { avancarStatusVendaAction } from '@/app/(app)/vendas/actions';
import type { AvancarStatusVendaInput } from '@rhub/vendas';

const STATUS_OPCOES: Array<{ value: AvancarStatusVendaInput['para_status']; label: string }> = [
  { value: 'Proposta', label: 'Proposta' },
  { value: 'Empenhado', label: 'Empenhado' },
  { value: 'Realizado', label: 'Curso Realizado' },
  { value: 'NFEmitida', label: 'NF Emitida' },
  { value: 'Liquidado', label: 'Liquidado' },
  { value: 'Pago', label: 'Pago' },
];

export function FormularioStatusVenda({ vendas }: { vendas: Venda[] }) {
  const router = useRouter();
  const [vendaId, setVendaId] = useState('');
  const [paraStatus, setParaStatus] =
    useState<AvancarStatusVendaInput['para_status']>('Empenhado');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSucesso('');

    try {
      const payload: AvancarStatusVendaInput = {
        venda_id: vendaId,
        para_status: paraStatus,
      };

      await avancarStatusVendaAction(payload);
      setSucesso('Status atualizado com sucesso.');
      setVendaId('');
      setParaStatus('Empenhado');
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Erro ao atualizar status.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-[2fr_1fr_auto]">
      <select
        value={vendaId}
        onChange={(event) => setVendaId(event.target.value)}
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      >
        <option value="">Selecione a venda</option>
        {vendas.map((venda) => (
          <option key={venda.id} value={venda.id}>
            {venda.responsavel_nome || `Venda ${venda.id.slice(0, 8)}`}
          </option>
        ))}
      </select>
      <select
        value={paraStatus}
        onChange={(event) => setParaStatus(event.target.value as AvancarStatusVendaInput['para_status'])}
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      >
        {STATUS_OPCOES.map((opcao) => (
          <option key={opcao.value} value={opcao.value}>
            {opcao.label}
          </option>
        ))}
      </select>
      <button
        type="submit"
        disabled={loading || vendas.length === 0}
        className="rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
      >
        {loading ? 'Atualizando...' : 'Atualizar status'}
      </button>

      <div className="md:col-span-3 flex flex-col gap-3">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        ) : null}
        {sucesso ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {sucesso}
          </div>
        ) : null}
      </div>
    </form>
  );
}
