'use client';

import { useState } from 'react';
import type { Documento, Venda } from '@rhub/shared';
import { obterUrlDocumentoAction } from '@/app/(app)/vendas/actions';

const TIPO_LABELS: Record<Documento['tipo'], string> = {
  empenho: 'Empenho',
  contrato: 'Contrato',
  nf: 'NF',
  outro: 'Outro',
};

export function ListaDocumentos({
  documentos,
  vendas,
}: {
  documentos: Documento[];
  vendas: Venda[];
}) {
  const [loadingDocumentoId, setLoadingDocumentoId] = useState<string | null>(null);
  const vendasPorId = new Map(vendas.map((venda) => [venda.id, venda]));

  async function abrirDocumento(documentoId: string) {
    setLoadingDocumentoId(documentoId);
    try {
      const url = await obterUrlDocumentoAction(documentoId);
      window.open(url, '_blank', 'noopener,noreferrer');
    } finally {
      setLoadingDocumentoId(null);
    }
  }

  if (documentos.length === 0) {
    return (
      <div className="px-6 py-12 text-center">
        <p className="text-base font-medium text-slate-700">Nenhum documento anexado</p>
        <p className="mt-2 text-sm text-slate-500">
          Envie empenho, contrato ou NF para completar o histórico da venda.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[760px]">
        <thead>
          <tr className="border-b border-slate-200">
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Venda</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Tipo</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Arquivo</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Enviado em</th>
            <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">Ação</th>
          </tr>
        </thead>
        <tbody>
          {documentos.map((documento) => {
            const venda = vendasPorId.get(documento.venda_id);

            return (
              <tr key={documento.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                <td className="px-4 py-4 text-sm text-slate-900">
                  {venda?.responsavel_nome || `Venda ${documento.venda_id.slice(0, 8)}`}
                </td>
                <td className="px-4 py-4 text-sm text-slate-700">{TIPO_LABELS[documento.tipo]}</td>
                <td className="px-4 py-4 text-sm text-slate-700">{documento.storage_path}</td>
                <td className="px-4 py-4 text-sm text-slate-700">
                  {new Date(documento.uploaded_at).toLocaleString('pt-BR')}
                </td>
                <td className="px-4 py-4">
                  <button
                    type="button"
                    onClick={() => abrirDocumento(documento.id)}
                    disabled={loadingDocumentoId === documento.id}
                    className="text-sm font-semibold text-emerald-700 transition hover:text-emerald-900 disabled:cursor-not-allowed disabled:text-slate-400"
                  >
                    {loadingDocumentoId === documento.id ? 'Abrindo...' : 'Download'}
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
