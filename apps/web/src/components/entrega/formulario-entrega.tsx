'use client';

import { useState } from 'react';
import { criarEntrega, Oferta, ModalidadeEnum } from '@rhub/catalogo';

const MODALIDADE_OPCOES = [
  { value: 'presencial', label: 'Presencial' },
  { value: 'telepresencial', label: 'Telepresencial' },
  { value: 'remoto', label: 'Remoto' },
  { value: 'hibrido', label: 'Híbrido' },
];

export function FormularioEntrega({ ofertas }: { ofertas: Oferta[] }) {
  const [ofertaId, setOfertaId] = useState(ofertas[0]?.id || '');
  const [modalidade, setModalidade] = useState('presencial');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [local, setLocal] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState(false);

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
      await criarEntrega({
        oferta_id: ofertaId,
        modalidade: modalidade as any,
        data_inicio: dataInicio || null,
        data_fim: dataFim || null,
        local: local || null,
      });

      setSucesso(true);
      setDataInicio('');
      setDataFim('');
      setLocal('');
      setModalidade('presencial');

      setTimeout(() => {
        window.location.reload();
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao criar turma');
    } finally {
      setLoading(false);
    }
  };

  const ofertaSelecionada = ofertas.find((o) => o.id === ofertaId);
  const isMentoria = ofertaSelecionada?.tipo === 'mentoria' || ofertaSelecionada?.tipo === 'consultoria';

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Curso (Oferta) *
        </label>
        <select
          value={ofertaId}
          onChange={(e) => setOfertaId(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {ofertas.filter((o) => o.ativo).map((oferta) => (
            <option key={oferta.id} value={oferta.id}>
              {oferta.nome}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Modalidade *
        </label>
        <select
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
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Data de Início {isMentoria ? '(opcional para mentorias)' : '*'}
        </label>
        <input
          type="date"
          value={dataInicio}
          onChange={(e) => setDataInicio(e.target.value)}
          required={!isMentoria}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Data de Fim {isMentoria ? '(opcional para mentorias)' : ''}
        </label>
        <input
          type="date"
          value={dataFim}
          onChange={(e) => setDataFim(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Local
        </label>
        <input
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
          <p className="text-sm text-green-800">✓ Turma criada com sucesso!</p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? 'Criando...' : 'Criar Turma'}
      </button>
    </form>
  );
}
