'use client';

import { useState } from 'react';
import type { Entrega } from '@rhub/shared';
import { criarCustoDiretoAction } from '@/app/(app)/despesas/actions';
import type { CriarCustoDiretoInput } from '@rhub/financeiro';

const CATEGORIAS = [
  { value: 'instrutor', label: 'Instrutor' },
  { value: 'transmissao', label: 'Transmissão' },
  { value: 'transporte', label: 'Transporte' },
  { value: 'aluguel_espaco', label: 'Aluguel de espaço' },
  { value: 'coffee', label: 'Coffee break' },
  { value: 'material', label: 'Material' },
  { value: 'estadia', label: 'Estadia' },
] as const;

export function FormularioCustoDireto({ entregas }: { entregas: Entrega[] }) {
  const [entregaId, setEntregaId] = useState('');
  const [categoria, setCategoria] = useState<CriarCustoDiretoInput['categoria']>('instrutor');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [data, setData] = useState('');
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSucesso('');

    try {
      await criarCustoDiretoAction({
        entrega_id: entregaId,
        categoria,
        descricao,
        valor: Number(valor),
        data,
      });
      setSucesso('Custo direto registrado.');
      setEntregaId('');
      setDescricao('');
      setValor('');
      setData('');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Erro ao registrar custo.');
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-4">
      <select
        value={entregaId}
        onChange={(event) => setEntregaId(event.target.value)}
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 md:col-span-2"
      >
        <option value="">Selecione a entrega</option>
        {entregas.map((entrega) => (
          <option key={entrega.id} value={entrega.id}>
            {entrega.oferta_id.slice(0, 8)} • {entrega.id.slice(0, 8)}
          </option>
        ))}
      </select>
      <select
        value={categoria}
        onChange={(event) => setCategoria(event.target.value as CriarCustoDiretoInput['categoria'])}
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      >
        {CATEGORIAS.map((opcao) => (
          <option key={opcao.value} value={opcao.value}>
            {opcao.label}
          </option>
        ))}
      </select>
      <input
        value={valor}
        onChange={(event) => setValor(event.target.value)}
        type="number"
        min="0"
        step="0.01"
        placeholder="Valor"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />
      <input
        value={data}
        onChange={(event) => setData(event.target.value)}
        type="date"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />
      <input
        value={descricao}
        onChange={(event) => setDescricao(event.target.value)}
        placeholder="Descrição"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 md:col-span-4"
      />

      <div className="md:col-span-4 flex flex-col gap-3">
        {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
        {sucesso ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{sucesso}</div> : null}
        <button className="self-start rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white">
          Registrar custo direto
        </button>
      </div>
    </form>
  );
}
