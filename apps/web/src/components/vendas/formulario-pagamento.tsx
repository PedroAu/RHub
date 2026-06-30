'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Venda } from '@rhub/shared';
import { criarPagamentoAction } from '@/app/(app)/vendas/actions';
import type { CriarPagamentoInput } from '@rhub/vendas';

const FORMA_OPCOES = [
  { value: 'deposito', label: 'Depósito' },
  { value: 'boleto', label: 'Boleto' },
  { value: 'empenho', label: 'Empenho' },
  { value: 'cartao', label: 'Cartão' },
];

const STATUS_OPCOES = [
  { value: 'pendente', label: 'Pendente' },
  { value: 'liquidado', label: 'Liquidado' },
  { value: 'pago', label: 'Pago' },
];

export function FormularioPagamento({ vendas }: { vendas: Venda[] }) {
  const router = useRouter();
  const [vendaId, setVendaId] = useState('');
  const [forma, setForma] = useState<CriarPagamentoInput['forma']>('boleto');
  const [valor, setValor] = useState('');
  const [vencimento, setVencimento] = useState('');
  const [status, setStatus] = useState<CriarPagamentoInput['status']>('pendente');
  const [parcelaNum, setParcelaNum] = useState('1');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSucesso('');

    try {
      const payload: CriarPagamentoInput = {
        venda_id: vendaId,
        forma,
        valor: Number(valor),
        vencimento,
        status,
        parcela_num: Number(parcelaNum),
      };

      await criarPagamentoAction(payload);
      setSucesso('Pagamento registrado com sucesso.');
      setVendaId('');
      setForma('boleto');
      setValor('');
      setVencimento('');
      setStatus('pendente');
      setParcelaNum('1');
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Erro ao registrar pagamento.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-5">
      <select
        value={vendaId}
        onChange={(event) => setVendaId(event.target.value)}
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
        value={forma}
        onChange={(event) => setForma(event.target.value as CriarPagamentoInput['forma'])}
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      >
        {FORMA_OPCOES.map((opcao) => (
          <option key={opcao.value} value={opcao.value}>
            {opcao.label}
          </option>
        ))}
      </select>
      <input
        type="number"
        min="0"
        step="0.01"
        value={valor}
        onChange={(event) => setValor(event.target.value)}
        placeholder="Valor"
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />
      <input
        type="date"
        value={vencimento}
        onChange={(event) => setVencimento(event.target.value)}
        required
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />
      <select
        value={status}
        onChange={(event) => setStatus(event.target.value as CriarPagamentoInput['status'])}
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      >
        {STATUS_OPCOES.map((opcao) => (
          <option key={opcao.value} value={opcao.value}>
            {opcao.label}
          </option>
        ))}
      </select>
      <input
        type="number"
        min="1"
        step="1"
        value={parcelaNum}
        onChange={(event) => setParcelaNum(event.target.value)}
        placeholder="Parcela"
        className="rounded-xl border border-slate-300 px-3 py-2 text-slate-900"
      />

      <div className="md:col-span-5 flex flex-col gap-3">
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
          disabled={loading || vendas.length === 0}
          className="self-start rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {loading ? 'Registrando...' : 'Registrar pagamento'}
        </button>
      </div>
    </form>
  );
}
