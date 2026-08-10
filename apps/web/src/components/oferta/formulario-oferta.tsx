'use client';

import { useState } from 'react';
import type { Oferta } from '@rhub/catalogo';
import {
  criarOfertaAction,
  editarOfertaAction,
} from '@/app/(app)/catalogo/actions';

const TIPO_OPCOES = [
  { value: 'turma_aberta', label: 'Turma Aberta' },
  { value: 'in_company', label: 'In Company' },
  { value: 'mentoria', label: 'Mentoria' },
  { value: 'consultoria', label: 'Consultoria' },
  { value: 'material', label: 'Material', disabled: true },
  { value: 'assinatura', label: 'Assinatura', disabled: true },
];

const MODELO_OPCOES = [
  { value: 'por_vaga', label: 'Por vaga' },
  { value: 'por_grupo', label: 'Por grupo' },
  { value: 'por_projeto', label: 'Por projeto' },
  { value: 'por_hora', label: 'Por hora' },
  { value: 'recorrente', label: 'Recorrente' },
];

export function FormularioOferta({ oferta }: { oferta?: Oferta }) {
  const [nome, setNome] = useState(oferta?.nome || '');
  const [tipo, setTipo] = useState(oferta?.tipo || 'turma_aberta');
  const [modeloPreco, setModeloPreco] = useState(oferta?.modelo_preco || 'por_vaga');
  const [descricao, setDescricao] = useState(oferta?.descricao || '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sucesso, setSucesso] = useState(false);
  const isEditing = Boolean(oferta);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSucesso(false);
    setLoading(true);

    try {
      const payload = {
        nome,
        tipo: tipo as any,
        modelo_preco: modeloPreco as any,
        descricao: descricao || null,
      };

      if (oferta) {
        await editarOfertaAction(oferta.id, payload);
      } else {
        await criarOfertaAction(payload);
      }

      setSucesso(true);

      setTimeout(() => {
        if (oferta) {
          window.location.assign('/catalogo');
          return;
        }

        setNome('');
        setTipo('turma_aberta');
        setModeloPreco('por_vaga');
        setDescricao('');
        window.location.reload();
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Erro ao ${isEditing ? 'atualizar' : 'criar'} oferta`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-md">
      <div>
        <label htmlFor="oferta-nome" className="block text-sm font-medium text-gray-700 mb-1">
          Nome da Oferta *
        </label>
        <input
          id="oferta-nome"
          type="text"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Ex: Python Avançado"
        />
      </div>

      <div>
        <label htmlFor="oferta-tipo" className="block text-sm font-medium text-gray-700 mb-1">
          Tipo de Oferta *
        </label>
        <select
          id="oferta-tipo"
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {TIPO_OPCOES.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
              {opt.disabled ? ' (Fase 2)' : ''}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="oferta-modelo-preco" className="block text-sm font-medium text-gray-700 mb-1">
          Modelo de Preço *
        </label>
        <select
          id="oferta-modelo-preco"
          value={modeloPreco}
          onChange={(e) => setModeloPreco(e.target.value)}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          {MODELO_OPCOES.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="oferta-descricao" className="block text-sm font-medium text-gray-700 mb-1">
          Descrição
        </label>
        <textarea
          id="oferta-descricao"
          value={descricao}
          onChange={(e) => setDescricao(e.target.value)}
          rows={3}
          className="w-full px-3 py-2 border border-gray-300 rounded-md text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="Descrição opcional da oferta..."
        />
      </div>

      {error && (
        <div className="rounded-md bg-red-50 p-3">
          <p className="text-sm text-red-800">{error}</p>
        </div>
      )}

      {sucesso && (
        <div className="rounded-md bg-green-50 p-3">
          <p className="text-sm text-green-800">
            ✓ Oferta {isEditing ? 'atualizada' : 'criada'} com sucesso!
          </p>
        </div>
      )}

      <button
        type="submit"
        disabled={loading}
        className="w-full bg-blue-600 text-white py-2 px-4 rounded-md font-medium hover:bg-blue-700 disabled:bg-gray-400 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? (isEditing ? 'Salvando...' : 'Criando...') : isEditing ? 'Salvar Alterações' : 'Criar Oferta'}
      </button>
    </form>
  );
}
