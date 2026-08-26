'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Canal, DespesaNaoDireta } from '@rhub/shared';
import { criarDespesaNaoDiretaAction, editarDespesaNaoDiretaAction } from '@/app/(app)/despesas/actions';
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

export function FormularioDespesaNaoDireta({ canais, despesa }: { canais: Canal[]; despesa?: DespesaNaoDireta }) {
  const router = useRouter();
  const [tipo, setTipo] = useState<CriarDespesaNaoDiretaInput['tipo']>(despesa?.tipo ?? 'overhead_fixo');
  const [categoria, setCategoria] = useState<CriarDespesaNaoDiretaInput['categoria']>(despesa?.categoria ?? 'equipe');
  const [descricao, setDescricao] = useState(despesa?.descricao ?? '');
  const [valor, setValor] = useState(despesa ? String(despesa.valor) : '');
  const [competencia, setCompetencia] = useState(despesa?.competencia.slice(0, 10) ?? '');
  const [canalId, setCanalId] = useState(despesa?.canal_id ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');
  const isEditing = Boolean(despesa);

  useEffect(() => {
    setTipo(despesa?.tipo ?? 'overhead_fixo');
    setCategoria(despesa?.categoria ?? 'equipe');
    setDescricao(despesa?.descricao ?? '');
    setValor(despesa ? String(despesa.valor) : '');
    setCompetencia(despesa?.competencia.slice(0, 10) ?? '');
    setCanalId(despesa?.canal_id ?? '');
    setError('');
    setSucesso('');
  }, [despesa]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSucesso('');

    try {
      const payload: CriarDespesaNaoDiretaInput = {
        tipo,
        categoria,
        descricao,
        valor: Number(valor),
        competencia,
        canal_id: canalId || undefined,
      };

      if (despesa) {
        const result = await editarDespesaNaoDiretaAction(despesa.id, payload);
        if (!result.ok) {
          setError(result.error);
          return;
        }

        setSucesso('Despesa atualizada.');
        router.replace('/despesas');
        router.refresh();
      } else {
        await criarDespesaNaoDiretaAction(payload);
        setSucesso('Despesa registrada.');
        setDescricao('');
        setValor('');
        setCompetencia('');
        setCanalId('');
        router.refresh();
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : `Erro ao ${isEditing ? 'atualizar' : 'registrar'} despesa.`
      );
    } finally {
      setLoading(false);
    }
  }

  function cancelarEdicao() {
    router.replace('/despesas');
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4 md:grid-cols-4">
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
        Tipo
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
      </label>
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
        Categoria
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
      </label>
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
        Valor
        <input
        value={valor}
        onChange={(event) => setValor(event.target.value)}
        type="number"
        min="0"
        step="0.01"
        placeholder="Valor"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
        />
      </label>
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
        Competência
        <input
        value={competencia}
        onChange={(event) => setCompetencia(event.target.value)}
        type="date"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
        />
      </label>
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700 md:col-span-2">
        Canal (opcional)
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
      </label>
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700 md:col-span-2">
        Descrição
        <input
        value={descricao}
        onChange={(event) => setDescricao(event.target.value)}
        placeholder="Descrição"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 md:col-span-2"
        />
      </label>

      <div className="md:col-span-4 flex flex-col gap-3">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
        ) : null}
        {sucesso ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {sucesso}
          </div>
        ) : null}
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={loading}
            className="self-start rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {loading
              ? isEditing
                ? 'Salvando...'
                : 'Registrando...'
              : isEditing
                ? 'Salvar alterações'
                : 'Registrar despesa'}
          </button>
          {isEditing ? (
            <button
              type="button"
              onClick={cancelarEdicao}
              disabled={loading}
              className="rounded-xl border border-slate-300 px-4 py-3 text-sm font-semibold text-slate-700 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              Cancelar edição
            </button>
          ) : null}
        </div>
      </div>
    </form>
  );
}
