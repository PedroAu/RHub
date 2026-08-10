'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Cliente, NaturezaCliente, TipoPessoa } from '@rhub/shared';
import {
  criarClienteAction,
  editarClienteAction,
} from '@/app/(app)/vendas/clientes/actions';

const TIPO_PESSOA_OPCOES: Array<{ value: TipoPessoa; label: string }> = [
  { value: 'PJ', label: 'Pessoa jurídica' },
  { value: 'PF', label: 'Pessoa física' },
];

const NATUREZA_OPCOES: Array<{
  value: NaturezaCliente;
  label: string;
  resumo: string;
}> = [
  {
    value: 'publico',
    label: 'Público',
    resumo: 'Fluxo padrão do empenho: Proposta → Empenhado → Realizado → NFEmitida → Liquidado → Pago.',
  },
  {
    value: 'privado',
    label: 'Privado',
    resumo: 'Fluxo curto: Proposta → Pago.',
  },
];

type ClienteFormState = {
  tipoPessoa: TipoPessoa;
  documento: string;
  razaoSocialOuNome: string;
  inscricaoEstadual: string;
  natureza: NaturezaCliente;
  email: string;
  telefone: string;
  cep: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cidade: string;
  estado: string;
};

function getInitialState(cliente?: Cliente): ClienteFormState {
  return {
    tipoPessoa: cliente?.tipo_pessoa ?? 'PJ',
    documento: cliente?.documento ?? '',
    razaoSocialOuNome: cliente?.razao_social_ou_nome ?? '',
    inscricaoEstadual: cliente?.inscricao_estadual ?? '',
    natureza: cliente?.natureza ?? 'publico',
    email: cliente?.email ?? '',
    telefone: cliente?.telefone ?? '',
    cep: cliente?.endereco?.cep ?? '',
    logradouro: cliente?.endereco?.logradouro ?? '',
    numero: cliente?.endereco?.numero ?? '',
    complemento: cliente?.endereco?.complemento ?? '',
    bairro: cliente?.endereco?.bairro ?? '',
    cidade: cliente?.endereco?.cidade ?? '',
    estado: cliente?.endereco?.estado ?? '',
  };
}

export function FormularioCliente({ cliente }: { cliente?: Cliente }) {
  const router = useRouter();
  const [form, setForm] = useState<ClienteFormState>(() => getInitialState(cliente));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');

  useEffect(() => {
    setForm(getInitialState(cliente));
    setError('');
    setSucesso('');
  }, [cliente]);

  const naturezaAtual = NATUREZA_OPCOES.find((item) => item.value === form.natureza) ?? NATUREZA_OPCOES[0];
  const isEditing = Boolean(cliente);

  function updateField<Key extends keyof ClienteFormState>(key: Key, value: ClienteFormState[Key]) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSucesso('');

    try {
      const payload = {
        tipo_pessoa: form.tipoPessoa,
        documento: form.documento,
        razao_social_ou_nome: form.razaoSocialOuNome,
        inscricao_estadual: form.inscricaoEstadual,
        natureza: form.natureza,
        email: form.email,
        telefone: form.telefone,
        endereco: {
          cep: form.cep,
          logradouro: form.logradouro,
          numero: form.numero,
          complemento: form.complemento,
          bairro: form.bairro,
          cidade: form.cidade,
          estado: form.estado,
        },
      };

      if (cliente) {
        await editarClienteAction(cliente.id, payload);
        setSucesso('Cliente atualizado com sucesso.');
        router.replace('/vendas/clientes');
        router.refresh();
      } else {
        await criarClienteAction(payload);
        setSucesso('Cliente criado com sucesso.');
        setForm(getInitialState());
        router.refresh();
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : `Erro ao ${isEditing ? 'atualizar' : 'criar'} cliente.`
      );
    } finally {
      setLoading(false);
    }
  }

  function handleCancelarEdicao() {
    setForm(getInitialState());
    setError('');
    setSucesso('');
    router.replace('/vendas/clientes');
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.8fr]">
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="cliente-tipo-pessoa" className="mb-1 block text-sm font-medium text-slate-700">Tipo de pessoa</label>
            <select
              id="cliente-tipo-pessoa"
              value={form.tipoPessoa}
              onChange={(event) => updateField('tipoPessoa', event.target.value as TipoPessoa)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none ring-0 transition focus:border-emerald-500"
            >
              {TIPO_PESSOA_OPCOES.map((opcao) => (
                <option key={opcao.value} value={opcao.value}>
                  {opcao.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cliente-documento" className="mb-1 block text-sm font-medium text-slate-700">
              {form.tipoPessoa === 'PJ' ? 'CNPJ' : 'CPF'}
            </label>
            <input
              id="cliente-documento"
              type="text"
              value={form.documento}
              onChange={(event) => updateField('documento', event.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
              placeholder={form.tipoPessoa === 'PJ' ? '00.000.000/0000-00' : '000.000.000-00'}
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="cliente-razao-nome" className="mb-1 block text-sm font-medium text-slate-700">
              {form.tipoPessoa === 'PJ' ? 'Razão social' : 'Nome completo'}
            </label>
            <input
              id="cliente-razao-nome"
              type="text"
              value={form.razaoSocialOuNome}
              onChange={(event) => updateField('razaoSocialOuNome', event.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
              placeholder={form.tipoPessoa === 'PJ' ? 'Ex: Secretaria de Educação' : 'Ex: Joana Silva'}
            />
          </div>

          <div>
            <label htmlFor="cliente-inscricao-estadual" className="mb-1 block text-sm font-medium text-slate-700">
              Inscrição estadual
            </label>
            <input
              id="cliente-inscricao-estadual"
              type="text"
              value={form.inscricaoEstadual}
              onChange={(event) => updateField('inscricaoEstadual', event.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
              placeholder="Opcional"
            />
          </div>

          <div>
            <label htmlFor="cliente-natureza" className="mb-1 block text-sm font-medium text-slate-700">Natureza</label>
            <select
              id="cliente-natureza"
              value={form.natureza}
              onChange={(event) => updateField('natureza', event.target.value as NaturezaCliente)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
            >
              {NATUREZA_OPCOES.map((opcao) => (
                <option key={opcao.value} value={opcao.value}>
                  {opcao.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="cliente-email" className="mb-1 block text-sm font-medium text-slate-700">Email</label>
            <input
              id="cliente-email"
              type="email"
              value={form.email}
              onChange={(event) => updateField('email', event.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
              placeholder="contato@cliente.com.br"
            />
          </div>

          <div>
            <label htmlFor="cliente-telefone" className="mb-1 block text-sm font-medium text-slate-700">Telefone</label>
            <input
              id="cliente-telefone"
              type="text"
              value={form.telefone}
              onChange={(event) => updateField('telefone', event.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
              placeholder="(61) 99999-0000"
            />
          </div>
        </div>

        <aside className="rounded-2xl border border-emerald-100 bg-emerald-50/70 p-4">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-emerald-700">
            Fluxo de venda
          </p>
          <h3 className="mt-2 text-lg font-semibold text-slate-900">{naturezaAtual.label}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{naturezaAtual.resumo}</p>
        </aside>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div>
          <label htmlFor="cliente-cep" className="mb-1 block text-sm font-medium text-slate-700">CEP</label>
          <input
            id="cliente-cep"
            type="text"
            value={form.cep}
            onChange={(event) => updateField('cep', event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
            placeholder="00000-000"
          />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="cliente-logradouro" className="mb-1 block text-sm font-medium text-slate-700">Logradouro</label>
          <input
            id="cliente-logradouro"
            type="text"
            value={form.logradouro}
            onChange={(event) => updateField('logradouro', event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
          />
        </div>
        <div>
          <label htmlFor="cliente-numero" className="mb-1 block text-sm font-medium text-slate-700">Número</label>
          <input
            id="cliente-numero"
            type="text"
            value={form.numero}
            onChange={(event) => updateField('numero', event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
          />
        </div>
        <div className="md:col-span-2">
          <label htmlFor="cliente-complemento" className="mb-1 block text-sm font-medium text-slate-700">Complemento</label>
          <input
            id="cliente-complemento"
            type="text"
            value={form.complemento}
            onChange={(event) => updateField('complemento', event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
          />
        </div>
        <div>
          <label htmlFor="cliente-bairro" className="mb-1 block text-sm font-medium text-slate-700">Bairro</label>
          <input
            id="cliente-bairro"
            type="text"
            value={form.bairro}
            onChange={(event) => updateField('bairro', event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
          />
        </div>
        <div>
          <label htmlFor="cliente-cidade" className="mb-1 block text-sm font-medium text-slate-700">Cidade</label>
          <input
            id="cliente-cidade"
            type="text"
            value={form.cidade}
            onChange={(event) => updateField('cidade', event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
          />
        </div>
        <div>
          <label htmlFor="cliente-estado" className="mb-1 block text-sm font-medium text-slate-700">UF</label>
          <input
            id="cliente-estado"
            type="text"
            value={form.estado}
            onChange={(event) => updateField('estado', event.target.value.toUpperCase())}
            maxLength={2}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
            placeholder="DF"
          />
        </div>
      </div>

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

      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={loading}
          className="rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-400"
        >
          {loading
            ? isEditing
              ? 'Salvando...'
              : 'Criando...'
            : isEditing
              ? 'Salvar alterações'
              : 'Criar cliente'}
        </button>

        {isEditing ? (
          <button
            type="button"
            onClick={handleCancelarEdicao}
            className="rounded-xl border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:text-slate-900"
          >
            Cancelar edição
          </button>
        ) : null}
      </div>
    </form>
  );
}
