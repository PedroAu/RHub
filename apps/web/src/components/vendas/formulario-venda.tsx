'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Canal, Cliente, Entrega, Oferta } from '@rhub/shared';
import { criarVendaAction } from '@/app/(app)/vendas/actions';
import type { CriarVendaInput } from '@rhub/vendas';

type ItemFormState = {
  oferta_id: string;
  entrega_id: string;
  valor: string;
  quantidade: string;
};

type ParticipanteFormState = {
  nome: string;
  email: string;
  cargo_setor: string;
};

type VendaFormState = {
  cliente_id: string;
  canal_id: string;
  responsavel_nome: string;
  responsavel_email: string;
  responsavel_cargo: string;
  observacoes: string;
  itens: ItemFormState[];
  participantes: ParticipanteFormState[];
};

const ITEM_PADRAO: ItemFormState = {
  oferta_id: '',
  entrega_id: '',
  valor: '',
  quantidade: '1',
};

const PARTICIPANTE_PADRAO: ParticipanteFormState = {
  nome: '',
  email: '',
  cargo_setor: '',
};

function createInitialState(): VendaFormState {
  return {
    cliente_id: '',
    canal_id: '',
    responsavel_nome: '',
    responsavel_email: '',
    responsavel_cargo: '',
    observacoes: '',
    itens: [ITEM_PADRAO],
    participantes: [PARTICIPANTE_PADRAO],
  };
}

function formatarEntrega(entrega: Entrega, oferta?: Oferta) {
  const partes = [
    oferta?.nome ?? `Oferta ${entrega.oferta_id.slice(0, 8)}`,
    entrega.data_inicio ? new Date(entrega.data_inicio).toLocaleDateString('pt-BR') : '',
    entrega.data_fim ? new Date(entrega.data_fim).toLocaleDateString('pt-BR') : '',
  ].filter(Boolean);

  return partes.join(' • ');
}

function itemEmBranco(item: ItemFormState) {
  return !item.oferta_id && !item.entrega_id && !item.valor.trim();
}

function participanteEmBranco(participante: ParticipanteFormState) {
  return (
    !participante.nome.trim() &&
    !participante.email.trim() &&
    !participante.cargo_setor.trim()
  );
}

export function FormularioVenda({
  clientes,
  canais,
  ofertas,
  entregas,
}: {
  clientes: Cliente[];
  canais: Canal[];
  ofertas: Oferta[];
  entregas: Entrega[];
}) {
  const router = useRouter();
  const [form, setForm] = useState<VendaFormState>(() => createInitialState());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState('');

  const entregaOptions = useMemo(
    () =>
      entregas.map((entrega) => ({
        id: entrega.id,
        oferta_id: entrega.oferta_id,
        label: formatarEntrega(entrega, ofertas.find((oferta) => oferta.id === entrega.oferta_id)),
      })),
    [entregas, ofertas]
  );

  function updateField<Key extends keyof Omit<VendaFormState, 'itens' | 'participantes'>>(
    key: Key,
    value: VendaFormState[Key]
  ) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function updateItem(index: number, key: keyof ItemFormState, value: string) {
    setForm((current) => ({
      ...current,
      itens: current.itens.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [key]: value } : item
      ),
    }));
  }

  function updateParticipante(index: number, key: keyof ParticipanteFormState, value: string) {
    setForm((current) => ({
      ...current,
      participantes: current.participantes.map((participante, participanteIndex) =>
        participanteIndex === index ? { ...participante, [key]: value } : participante
      ),
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setSucesso('');

    try {
      const payload: CriarVendaInput = {
        cliente_id: form.cliente_id,
        canal_id: form.canal_id,
        responsavel_nome: form.responsavel_nome,
        responsavel_email: form.responsavel_email,
        responsavel_cargo: form.responsavel_cargo,
        observacoes: form.observacoes,
        itens: form.itens
          .filter((item) => !itemEmBranco(item))
          .map((item) => ({
            oferta_id: item.oferta_id,
            entrega_id: item.entrega_id,
            valor: Number(item.valor),
            quantidade: Number(item.quantidade || '1'),
          })),
        participantes: form.participantes
          .filter((participante) => !participanteEmBranco(participante))
          .map((participante) => ({
            nome: participante.nome,
            email: participante.email,
            cargo_setor: participante.cargo_setor,
          })),
      };

      await criarVendaAction(payload);
      setSucesso('Venda criada com sucesso.');
      setForm(createInitialState());
      router.refresh();
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : 'Erro ao criar venda.'
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label htmlFor="venda-cliente" className="mb-1 block text-sm font-medium text-slate-700">Cliente *</label>
          <select
            id="venda-cliente"
            value={form.cliente_id}
            onChange={(event) => updateField('cliente_id', event.target.value)}
            required
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
          >
            <option value="">Selecione um cliente</option>
            {clientes.map((cliente) => (
              <option key={cliente.id} value={cliente.id}>
                {cliente.razao_social_ou_nome}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="venda-canal" className="mb-1 block text-sm font-medium text-slate-700">Canal</label>
          <select
            id="venda-canal"
            value={form.canal_id}
            onChange={(event) => updateField('canal_id', event.target.value)}
            required
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
          >
            <option value="">Selecione o canal</option>
            {canais.map((canal) => (
              <option key={canal.id} value={canal.id}>
                {canal.nome}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="venda-responsavel" className="mb-1 block text-sm font-medium text-slate-700">Responsável</label>
          <input
            id="venda-responsavel"
            type="text"
            value={form.responsavel_nome}
            onChange={(event) => updateField('responsavel_nome', event.target.value)}
            required
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
            placeholder="Nome de quem decide/paga"
          />
        </div>

        <div>
          <label htmlFor="venda-responsavel-email" className="mb-1 block text-sm font-medium text-slate-700">Email do responsável</label>
          <input
            id="venda-responsavel-email"
            type="email"
            value={form.responsavel_email}
            onChange={(event) => updateField('responsavel_email', event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
            placeholder="contato@cliente.com"
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="venda-responsavel-cargo" className="mb-1 block text-sm font-medium text-slate-700">Cargo/Setor do responsável</label>
          <input
            id="venda-responsavel-cargo"
            type="text"
            value={form.responsavel_cargo}
            onChange={(event) => updateField('responsavel_cargo', event.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
            placeholder="Ex: Diretoria, RH, Coordenação"
          />
        </div>

        <div className="md:col-span-2">
          <label htmlFor="venda-observacoes" className="mb-1 block text-sm font-medium text-slate-700">Observações</label>
          <textarea
            id="venda-observacoes"
            value={form.observacoes}
            onChange={(event) => updateField('observacoes', event.target.value)}
            rows={3}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-slate-900 outline-none transition focus:border-emerald-500"
            placeholder="Notas internas da venda"
          />
        </div>
      </div>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-slate-900">Itens da venda</h3>
          <button
            type="button"
            onClick={() => setForm((current) => ({ ...current, itens: [...current.itens, ITEM_PADRAO] }))}
            className="rounded-full border border-emerald-200 px-3 py-1 text-sm font-semibold text-emerald-700"
          >
            Adicionar item
          </button>
        </div>

        <div className="space-y-3">
          {form.itens.map((item, index) => (
            <div key={index} className="grid gap-3 rounded-xl bg-white p-4 md:grid-cols-4">
              <select
                value={item.oferta_id}
                onChange={(event) => updateItem(index, 'oferta_id', event.target.value)}
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              >
                <option value="">Oferta</option>
                {ofertas.map((oferta) => (
                  <option key={oferta.id} value={oferta.id}>
                    {oferta.nome}
                  </option>
                ))}
              </select>
              <select
                value={item.entrega_id}
                onChange={(event) => updateItem(index, 'entrega_id', event.target.value)}
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
              >
                <option value="">Turma / entrega</option>
                {entregaOptions.map((entrega) => (
                  <option key={entrega.id} value={entrega.id}>
                    {entrega.label}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                step="0.01"
                value={item.valor}
                onChange={(event) => updateItem(index, 'valor', event.target.value)}
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
                placeholder="Valor"
              />
              <input
                type="number"
                min="1"
                step="1"
                value={item.quantidade}
                onChange={(event) => updateItem(index, 'quantidade', event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
                placeholder="Qtd"
              />
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl border border-slate-200 bg-slate-50/80 p-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-lg font-semibold text-slate-900">Participantes</h3>
          <button
            type="button"
            onClick={() =>
              setForm((current) => ({
                ...current,
                participantes: [...current.participantes, PARTICIPANTE_PADRAO],
              }))
            }
            className="rounded-full border border-emerald-200 px-3 py-1 text-sm font-semibold text-emerald-700"
          >
            Adicionar participante
          </button>
        </div>

        <div className="space-y-3">
          {form.participantes.map((participante, index) => (
            <div key={index} className="grid gap-3 rounded-xl bg-white p-4 md:grid-cols-3">
              <input
                type="text"
                value={participante.nome}
                onChange={(event) => updateParticipante(index, 'nome', event.target.value)}
                required
                className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
                placeholder="Nome"
              />
              <input
                type="email"
                value={participante.email}
                onChange={(event) => updateParticipante(index, 'email', event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
                placeholder="Email"
              />
              <input
                type="text"
                value={participante.cargo_setor}
                onChange={(event) => updateParticipante(index, 'cargo_setor', event.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-2 text-slate-900"
                placeholder="Cargo/Setor"
              />
            </div>
          ))}
        </div>
      </section>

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
        disabled={loading || clientes.length === 0}
        className="rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:bg-slate-400"
      >
        {loading ? 'Salvando...' : 'Criar venda'}
      </button>
    </form>
  );
}
