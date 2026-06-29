'use client';

import { useState } from 'react';
import type { Canal } from '@rhub/shared';
import { criarDespesaNaoDiretaAction } from '@/app/(app)/despesas/actions';
import type { CriarDespesaNaoDiretaInput } from '@rhub/financeiro';

const TIPOS = [
  { value: 'overhead_fixo', label: 'Overhead fixo' },
  { value: 'proporcional', label: 'Proporcional' },
] as const;

const CATEGORIAS = [
  { value: 'equipe', label: 'Equipe' },
  { value: 'aluguel', label: 'Aluguel' },
  { value: 'internet', label: 'Internet' },
  { value: 'energia', label: 'Energia' },
  { value: 'marketing', label: 'Marketing' },
  { value: 'impostos', label: 'Impostos' },
  { value: 'outro', label: 'Outro' },
] as const;

export function FormularioDespesaNaoDireta({ canais }: { canais: Canal[] }) {
  const [tipo, setTipo] = useState<CriarDespesaNaoDiretaInput['tipo']>('overhead_fixo');
  const [categoria, setCategoria] = useState<CriarDespesaNaoDiretaInput['categoria']>('equipe');
  const [descricao, setDescricao] = useState('');
  const [valor, setValor] = useState('');
  const [competencia, setCompetencia] = useState('');
  const [canalId, setCanalId] = useState('');
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setSucesso('');

    try {
      await criarDespesaNaoDiretaAction({
        tipo,
        categoria,
        descricao,
        valor: Number(valor),
        competencia,
        canal_id: canalId || undefined,
      });
      setSucesso('Despesa registrada.');
      setDescricao('');
      setValor('');
      setCompetencia('');
      setCanalId('');
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Erro ao registrar despesa.');
    }
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-4">
      <select
        value={tipo}
        onChange={(event) => setTipo(event.target.value as CriarDespesaNaoDiretaInput['tipo'])}
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      >
        {TIPOS.map((opcao) => (
          <option key={opcao.value} value={opcao.value}>
            {opcao.label}
          </option>
        ))}
      </select>
      <select
        value={categoria}
        onChange={(event) => setCategoria(event.target.value as CriarDespesaNaoDiretaInput['categoria'])}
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
        value={competencia}
        onChange={(event) => setCompetencia(event.target.value)}
        type="date"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />
      <select
        value={canalId}
        onChange={(event) => setCanalId(event.target.value)}
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 md:col-span-2"
      >
        <option value="">Canal opcional</option>
        {canais.map((canal) => (
          <option key={canal.id} value={canal.id}>
            {canal.nome}
          </option>
        ))}
      </select>
      <input
        value={descricao}
        onChange={(event) => setDescricao(event.target.value)}
        placeholder="Descrição"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 md:col-span-2"
      />

      <div className="md:col-span-4 flex flex-col gap-3">
        {error ? <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}
        {sucesso ? <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{sucesso}</div> : null}
        <button className="self-start rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white">
          Registrar despesa
        </button>
      </div>
    </form>
  );
}
