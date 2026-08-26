'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Oferta } from '@rhub/catalogo';
import { BotaoInativar } from './botao-inativar';
import { aplicarInativacaoNaLista } from './oferta-filters';

const TIPO_LABELS: Record<string, { label: string; cor: string }> = {
  turma_aberta: { label: 'Turma Aberta', cor: 'bg-blue-100 text-blue-800' },
  in_company: { label: 'In Company', cor: 'bg-purple-100 text-purple-800' },
  mentoria: { label: 'Mentoria', cor: 'bg-green-100 text-green-800' },
  consultoria: { label: 'Consultoria', cor: 'bg-orange-100 text-orange-800' },
  material: { label: 'Material', cor: 'bg-gray-100 text-gray-800' },
  assinatura: { label: 'Assinatura', cor: 'bg-pink-100 text-pink-800' },
};

const MODELO_LABELS: Record<string, string> = {
  por_vaga: 'Por vaga',
  por_grupo: 'Por grupo',
  por_projeto: 'Por projeto',
  por_hora: 'Por hora',
  recorrente: 'Recorrente',
};

export function ListaOfertas({
  ofertas: ofertasInitial,
  filtrosIniciais,
}: {
  ofertas: Oferta[];
  filtrosIniciais: {
    busca: string;
    filtroTipo: string;
    mostrarInativas: boolean;
  };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [ofertas, setOfertas] = useState(ofertasInitial);
  const [mostrarInativas, setMostrarInativas] = useState(filtrosIniciais.mostrarInativas);
  const [filtroTipo, setFiltroTipo] = useState<string>(filtrosIniciais.filtroTipo);
  const [busca, setBusca] = useState(filtrosIniciais.busca);
  const [buscaDebounced, setBuscaDebounced] = useState(filtrosIniciais.busca);
  const firstRenderRef = useRef(true);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setBuscaDebounced(busca);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [busca]);

  useEffect(() => {
    setOfertas(ofertasInitial);
  }, [ofertasInitial]);

  useEffect(() => {
    setBusca(filtrosIniciais.busca);
    setBuscaDebounced(filtrosIniciais.busca);
    setFiltroTipo(filtrosIniciais.filtroTipo);
    setMostrarInativas(filtrosIniciais.mostrarInativas);
  }, [filtrosIniciais]);

  useEffect(() => {
    if (firstRenderRef.current) {
      firstRenderRef.current = false;
      return;
    }

    const params = new URLSearchParams(searchParams.toString());

    if (buscaDebounced.trim()) {
      params.set('busca', buscaDebounced.trim());
    } else {
      params.delete('busca');
    }

    if (filtroTipo) {
      params.set('tipo', filtroTipo);
    } else {
      params.delete('tipo');
    }

    if (mostrarInativas) {
      params.set('inativas', '1');
    } else {
      params.delete('inativas');
    }

    const query = params.toString();
    router.replace(query ? `/catalogo?${query}` : '/catalogo', { scroll: false });
  }, [buscaDebounced, filtroTipo, mostrarInativas, router, searchParams]);

  const handleInativar = (id: string) => {
    setOfertas((current) => aplicarInativacaoNaLista(current, id, mostrarInativas));
  };

  return (
    <div className="p-6">
      <div className="mb-6 grid items-end gap-3 sm:grid-cols-[minmax(16rem,1fr)_auto_minmax(12rem,auto)]">
        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
          Buscar por nome
          <input
            type="search"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Ex.: Gestão trabalhista"
            className="rhub-control w-full"
          />
        </label>

        <label className="flex min-h-10 items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={mostrarInativas}
            onChange={(e) => setMostrarInativas(e.target.checked)}
            className="rounded border-gray-300"
          />
          <span className="text-sm text-gray-600">Mostrar inativas</span>
        </label>

        <label className="grid gap-1.5 text-xs font-semibold text-slate-700">
          Tipo de oferta
          <select
            value={filtroTipo}
            onChange={(e) => setFiltroTipo(e.target.value)}
            className="rhub-control w-full"
          >
            <option value="">Todos os tipos</option>
            {Object.entries(TIPO_LABELS).map(([tipo, { label }]) => (
              <option key={tipo} value={tipo}>
                {label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {ofertas.length === 0 ? (
        <div className="rhub-empty-state">
          <p className="text-slate-500">Nenhuma oferta encontrada</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="rhub-table">
            <thead>
              <tr className="border-b border-gray-200">
                <th className="text-left py-3 px-4 font-semibold text-gray-900 text-sm">
                  Nome
                </th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900 text-sm">
                  Tipo
                </th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900 text-sm">
                  Modelo de Preço
                </th>
                <th className="text-left py-3 px-4 font-semibold text-gray-900 text-sm">
                  Status
                </th>
                <th className="text-right py-3 px-4 font-semibold text-gray-900 text-sm">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {ofertas.map((oferta) => {
                const tipoInfo = TIPO_LABELS[oferta.tipo] || { label: oferta.tipo, cor: 'bg-gray-100 text-gray-800' };
                return (
                  <tr key={oferta.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-3 px-4 text-sm text-gray-900">{oferta.nome}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-block px-3 py-1 rounded-full text-xs font-medium ${tipoInfo.cor}`}>
                        {tipoInfo.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-600">
                      {MODELO_LABELS[oferta.modelo_preco]}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`text-xs font-medium ${oferta.ativo ? 'text-green-700' : 'text-gray-500'}`}>
                        {oferta.ativo ? '✓ Ativa' : 'Inativa'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-3">
                        <Link
                          href={`/catalogo/ofertas/${oferta.id}`}
                          className="text-sm font-medium text-blue-700 hover:text-blue-900"
                        >
                          Editar
                        </Link>
                        {oferta.ativo && (
                          <BotaoInativar
                            ofertaId={oferta.id}
                            onSuccess={() => handleInativar(oferta.id)}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
