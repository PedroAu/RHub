'use client';

import { useState } from 'react';
import type { Venda } from '@rhub/shared';
import { anexarDocumentoVendaAction } from '@/app/(app)/vendas/actions';

const TIPO_OPCOES = [
  { value: 'empenho', label: 'Empenho' },
  { value: 'contrato', label: 'Contrato' },
  { value: 'nf', label: 'NF' },
  { value: 'outro', label: 'Outro' },
] as const;

export function FormularioDocumento({ vendas }: { vendas: Venda[] }) {
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');

  async function onAction(formData: FormData) {
    setError('');
    setSucesso('');
    try {
      await anexarDocumentoVendaAction(formData);
      setSucesso('Documento anexado com sucesso.');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Erro ao anexar documento.');
    }
  }

  return (
    <form action={onAction} className="grid gap-4 md:grid-cols-4">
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

      <select
        name="tipo"
        required
        defaultValue="empenho"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      >
        {TIPO_OPCOES.map((opcao) => (
          <option key={opcao.value} value={opcao.value}>
            {opcao.label}
          </option>
        ))}
      </select>

      <input
        name="file"
        type="file"
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />

      <div className="md:col-span-4 flex flex-col gap-3">
        <p className="text-xs uppercase tracking-[0.22em] text-slate-500">
          Arquivos em bucket privado com acesso via URL assinada.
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
          Anexar documento
        </button>
      </div>
    </form>
  );
}
