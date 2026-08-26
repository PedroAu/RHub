'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { CustoDireto, Entrega } from '@rhub/shared';
import { criarCustoDiretoAction, editarCustoDiretoAction } from '@/app/(app)/despesas/actions';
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

export function FormularioCustoDireto({ entregas, custo }: { entregas: Entrega[]; custo?: CustoDireto }) {
  const router = useRouter();
  const [entregaId, setEntregaId] = useState(custo?.entrega_id ?? '');
  const [categoria, setCategoria] = useState<CriarCustoDiretoInput['categoria']>(custo?.categoria ?? 'instrutor');
  const [descricao, setDescricao] = useState(custo?.descricao ?? '');
  const [valor, setValor] = useState(custo ? String(custo.valor) : '');
  const [data, setData] = useState(custo?.data.slice(0, 10) ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');
  const isEditing = Boolean(custo);

  useEffect(() => {
    setEntregaId(custo?.entrega_id ?? '');
    setCategoria(custo?.categoria ?? 'instrutor');
    setDescricao(custo?.descricao ?? '');
    setValor(custo ? String(custo.valor) : '');
    setData(custo?.data.slice(0, 10) ?? '');
    setError('');
    setSucesso('');
  }, [custo]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSucesso('');

    try {
      const payload: CriarCustoDiretoInput = {
        entrega_id: entregaId,
        categoria,
        descricao,
        valor: Number(valor),
        data,
      };

      if (custo) {
        const result = await editarCustoDiretoAction(custo.id, payload);
        if (!result.ok) {
          setError(result.error);
          return;
        }

        setSucesso('Custo direto atualizado.');
        router.replace('/despesas');
        router.refresh();
      } else {
        await criarCustoDiretoAction(payload);
        setSucesso('Custo direto registrado.');
        setEntregaId('');
        setDescricao('');
        setValor('');
        setData('');
        router.refresh();
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : `Erro ao ${isEditing ? 'atualizar' : 'registrar'} custo.`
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
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700 md:col-span-2">
        Entrega *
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
      </label>
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
        Categoria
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
        Data
        <input
        value={data}
        onChange={(event) => setData(event.target.value)}
        type="date"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
        />
      </label>
      <label className="grid gap-1.5 text-xs font-semibold text-slate-700 md:col-span-4">
        Descrição
        <input
        value={descricao}
        onChange={(event) => setDescricao(event.target.value)}
        placeholder="Descrição"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900 md:col-span-4"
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
            className="self-start rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:bg-slate-400"
          >
            {loading
              ? isEditing
                ? 'Salvando...'
                : 'Registrando...'
              : isEditing
                ? 'Salvar alterações'
                : 'Registrar custo direto'}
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
