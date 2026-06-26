'use client';

import { useState } from 'react';
import { Oferta } from '@rhub/catalogo';
import { BotaoInativar } from './botao-inativar';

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

export function ListaOfertas({ ofertas: ofertasInitial }: { ofertas: Oferta[] }) {
  const [ofertas, setOfertas] = useState(ofertasInitial);
  const [mostrarInativas, setMostrarInativas] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState<string>('');

  const ofertasFiltradas = ofertas.filter(
    (o) =>
      (mostrarInativas || o.ativo) &&
      (filtroTipo === '' || o.tipo === filtroTipo)
  );

  const handleInativar = (id: string) => {
    setOfertas(ofertas.map((o) => (o.id === id ? { ...o, ativo: false } : o)));
  };

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center gap-4">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={mostrarInativas}
            onChange={(e) => setMostrarInativas(e.target.checked)}
            className="rounded border-gray-300"
          />
          <span className="text-sm text-gray-600">Mostrar inativas</span>
        </label>

        <select
          value={filtroTipo}
          onChange={(e) => setFiltroTipo(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-md text-sm"
        >
          <option value="">Todos os tipos</option>
          {Object.entries(TIPO_LABELS).map(([tipo, { label }]) => (
            <option key={tipo} value={tipo}>
              {label}
            </option>
          ))}
        </select>
      </div>

      {ofertasFiltradas.length === 0 ? (
        <div className="text-center py-12">
          <p className="text-gray-500">Nenhuma oferta encontrada</p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full">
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
              {ofertasFiltradas.map((oferta) => {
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
                      {oferta.ativo && (
                        <BotaoInativar ofertaId={oferta.id} onSuccess={() => handleInativar(oferta.id)} />
                      )}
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
