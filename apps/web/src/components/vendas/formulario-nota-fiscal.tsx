'use client';

import { useState } from 'react';
import type { Venda } from '@rhub/shared';
import { atualizarNotaFiscalVendaAction } from '@/app/(app)/vendas/actions';

export function FormularioNotaFiscal({ vendas }: { vendas: Venda[] }) {
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');

  async function onAction(formData: FormData) {
    setError('');
    setSucesso('');
    try {
      await atualizarNotaFiscalVendaAction(formData);
      setSucesso('Nota fiscal registrada com sucesso.');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Erro ao registrar NF.');
    }
  }

  return (
    <form action={onAction} className="grid gap-4 md:grid-cols-5">
      <select
        name="venda_id"
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 md:col-span-2"
      >
        <option value="">Selecione a venda</option>
        {vendas.map((venda) => (
          <option key={venda.id} value={venda.id}>
            {venda.responsavel_nome || `Venda ${venda.id.slice(0, 8)}`}
          </option>
        ))}
      </select>
      <input
        name="numero"
        type="text"
        placeholder="Número"
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />
      <input
        name="data"
        type="date"
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />
      <input
        name="valor"
        type="number"
        min="0"
        step="0.01"
        placeholder="Valor"
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />
      <input
        name="status"
        type="text"
        defaultValue="registrada"
        placeholder="Status"
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 md:col-span-2"
      />

      <div className="md:col-span-5 flex flex-col gap-3">
        <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
          Emissão manual no MVP via portal ISS Fazenda DF.
        </p>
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
        <button
          type="submit"
          disabled={vendas.length === 0}
          className="self-start rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          Registrar NF
        </button>
      </div>
    </form>
  );
}
