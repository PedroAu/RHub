'use client';

import { useState } from 'react';
import type { EntregaComOferta, Oferta } from '@rhub/catalogo';
import {
  criarEntregaAction,
  editarEntregaAction,
} from '@/app/(app)/catalogo/turmas/actions';

const MODALIDADE_OPCOES = [
  { value: 'presencial', label: 'Presencial' },
  { value: 'telepresencial', label: 'Telepresencial' },
  { value: 'remoto', label: 'Remoto' },
  { value: 'hibrido', label: 'Híbrido' },
];

export function FormularioEntrega({
  ofertas,
  entrega,
}: {
  ofertas: Oferta[];
  entrega?: EntregaComOferta;
}) {
  const [ofertaId, setOfertaId] = useState(entrega?.oferta_id || ofertas[0]?.id || '');
  const [modalidade, setModalidade] = useState(entrega?.modalidade || 'presencial');
  const [dataInicio, setDataInicio] = useState(entrega?.data_inicio || '');
  const [dataFim, setDataFim] = useState(entrega?.data_fim || '');
  const [local, setLocal] = useState(entrega?.local || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState(false);
  const isEditing = Boolean(entrega);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSucesso(false);

    if (dataInicio && dataFim && new Date(dataFim) < new Date(dataInicio)) {
      setError('Data de fim deve ser posterior à data de início');
      return;
    }

    setLoading(true);

    try {
      const payload = {
        oferta_id: ofertaId,
        modalidade: modalidade as any,
        data_inicio: dataInicio || null,
        data_fim: dataFim || null,
        local: local || null,
      };

      if (entrega) {
        await editarEntregaAction(entrega.id, payload);
      } else {
        await criarEntregaAction(payload);
      }

      setSucesso(true);
      setTimeout(() => {
        if (entrega) {
          window.location.assign('/catalogo/turmas');
          return;
        }

        setDataInicio('');
        setDataFim('');
        setLocal('');
        setModalidade('presencial');
        window.location.reload();
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Erro ao ${isEditing ? 'atualizar' : 'criar'} turma`);
    } finally {
      setLoading(false);
    }
  };

  const ofertaSelecionada = ofertas.find((o) => o.id === ofertaId);
  const isMentoria = ofertaSelecionada?.tipo === 'mentoria' || ofertaSelecionada?.tipo === 'consultoria';

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
      <div>
        <label htmlFor="entrega-oferta" className="block text-sm font-medium text-gray-700 mb-1">
          Curso (Oferta) *
        </label>
        <select
          id="entrega-oferta"
          value={ofertaId}
          onChange={(e) => setOfertaId(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {ofertas
            .filter((oferta) => oferta.ativo || oferta.id === ofertaId)
            .map((oferta) => (
            <option key={oferta.id} value={oferta.id}>
              {oferta.nome}
            </option>
            ))}
        </select>
      </div>

      <div>
        <label htmlFor="entrega-modalidade" className="block text-sm font-medium text-gray-700 mb-1">
          Modalidade *
        </label>
        <select
          id="entrega-modalidade"
          value={modalidade}
          onChange={(e) => setModalidade(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {MODALIDADE_OPCOES.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="entrega-data-inicio" className="block text-sm font-medium text-gray-700 mb-1">
          Data de Início {isMentoria ? '(opcional para mentorias)' : '*'}
        </label>
        <input
          id="entrega-data-inicio"
          type="date"
          value={dataInicio}
          onChange={(e) => setDataInicio(e.target.value)}
          required={!isMentoria}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label htmlFor="entrega-data-fim" className="block text-sm font-medium text-gray-700 mb-1">
          Data de Fim {isMentoria ? '(opcional para mentorias)' : ''}
        </label>
        <input
          id="entrega-data-fim"
          type="date"
          value={dataFim}
          onChange={(e) => setDataFim(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label htmlFor="entrega-local" className="block text-sm font-medium text-gray-700 mb-1">
          Local
        </label>
        <input
          id="entrega-local"
          type="text"
          value={local}
          onChange={(e) => setLocal(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Ex: Sala 101, São Paulo"
        />
      </div>

      {isMentoria && (
        <div className="rounded-md bg-blue-50 p-3">
          <p className="text-xs text-blue-800">
            ℹ️ Datas são opcionais para mentorias. Sessões podem ser definidas depois (Fase 2).
          </p>
        </div>
      )}

      {error && (
        <div className="rounded-md bg-red-50 p-3">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {sucesso && (
        <div className="rounded-md bg-green-50 p-3">
          <p className="text-sm text-green-800">
            ✓ Turma {isEditing ? 'atualizada' : 'criada'} com sucesso!
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? (isEditing ? 'Salvando...' : 'Criando...') : isEditing ? 'Salvar Alterações' : 'Criar Turma'}
      </button>
    </form>
  );
}
