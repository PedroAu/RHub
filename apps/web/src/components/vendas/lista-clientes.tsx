'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import type { Cliente } from '@rhub/shared';
import { removerClienteAction } from '@/app/(app)/vendas/clientes/actions';

function formatarDocumento(documento: string) {
  const digits = documento.replace(/\D/g, '');
  if (digits.length === 14) {
    return digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  }

  if (digits.length === 11) {
    return digits.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  }

  return documento;
}

const NATUREZA_LABELS = {
  publico: {
    label: 'Público',
    className: 'bg-amber-100 text-amber-800',
  },
  privado: {
    label: 'Privado',
    className: 'bg-emerald-100 text-emerald-800',
  },
} as const;

export function ListaClientes({
  clientes: clientesIniciais,
  filtrosIniciais,
}: {
  clientes: Cliente[];
  filtrosIniciais: {
    busca: string;
    clienteEmEdicaoId: string;
  };
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [clientes, setClientes] = useState(clientesIniciais);
  const [busca, setBusca] = useState(filtrosIniciais.busca);
  const [buscaDebounced, setBuscaDebounced] = useState(filtrosIniciais.busca);
  const [error, setError] = useState('');
  const [removingId, setRemovingId] = useState<string | null>(null);
  const firstRenderRef = useRef(true);

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      setBuscaDebounced(busca);
    }, 300);

    return () => window.clearTimeout(timeout);
  }, [busca]);

  useEffect(() => {
    setClientes(clientesIniciais);
  }, [clientesIniciais]);

  useEffect(() => {
    setBusca(filtrosIniciais.busca);
    setBuscaDebounced(filtrosIniciais.busca);
  }, [filtrosIniciais.busca]);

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

    const query = params.toString();
    router.replace(query ? `/vendas/clientes?${query}` : '/vendas/clientes', {
      scroll: false,
    });
  }, [buscaDebounced, router, searchParams]);

  async function handleRemover(clienteId: string, nome: string) {
    const confirmed = window.confirm(
      `Remover "${nome}" do cadastro? A ação é bloqueada automaticamente se houver vendas vinculadas.`
    );

    if (!confirmed) {
      return;
    }

    setRemovingId(clienteId);
    setError('');

    const result = await removerClienteAction(clienteId);

    if (!result.ok) {
      setError(result.error);
      setRemovingId(null);
      return;
    }

    setClientes((current) => current.filter((cliente) => cliente.id !== clienteId));
    if (filtrosIniciais.clienteEmEdicaoId === clienteId) {
      router.replace('/vendas/clientes');
    }
    router.refresh();
    setRemovingId(null);
  }

  return (
    <div className="p-6">
      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <input
          type="search"
          value={busca}
          onChange={(event) => setBusca(event.target.value)}
          placeholder="Buscar por nome ou CNPJ"
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none transition focus:border-emerald-500 md:max-w-sm"
        />

        <p className="text-sm text-slate-500">
          {clientes.length} {clientes.length === 1 ? 'cliente encontrado' : 'clientes encontrados'}
        </p>
      </div>

      {error ? (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}

      {clientes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 px-6 py-12 text-center">
          <p className="text-base font-medium text-slate-700">Nenhum cliente encontrado</p>
          <p className="mt-2 text-sm text-slate-500">
            Ajuste a busca ou cadastre um novo comprador para iniciar as vendas do épico 2.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px]">
            <thead>
              <tr className="border-b border-slate-200">
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">
                  Cliente
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">
                  Documento
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">
                  Natureza
                </th>
                <th className="px-4 py-3 text-left text-sm font-semibold text-slate-900">
                  Contato
                </th>
                <th className="px-4 py-3 text-right text-sm font-semibold text-slate-900">
                  Ações
                </th>
              </tr>
            </thead>
            <tbody>
              {clientes.map((cliente) => {
                const natureza = NATUREZA_LABELS[cliente.natureza];
                const contato = [cliente.email, cliente.telefone].filter(Boolean).join(' • ');
                const cidadeEstado = [cliente.endereco?.cidade, cliente.endereco?.estado]
                  .filter(Boolean)
                  .join(' / ');

                return (
                  <tr key={cliente.id} className="border-b border-slate-100 align-top hover:bg-slate-50/70">
                    <td className="px-4 py-4">
                      <div className="font-medium text-slate-900">{cliente.razao_social_ou_nome}</div>
                      <div className="mt-1 text-sm text-slate-500">
                        {cliente.tipo_pessoa === 'PJ' ? 'Pessoa jurídica' : 'Pessoa física'}
                        {cidadeEstado ? ` • ${cidadeEstado}` : ''}
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      {formatarDocumento(cliente.documento)}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${natureza.className}`}
                      >
                        {natureza.label}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-600">
                      {contato || 'Sem contato informado'}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center justify-end gap-3">
                        <Link
                          href={`/vendas/clientes?cliente=${cliente.id}`}
                          className="text-sm font-semibold text-emerald-700 transition hover:text-emerald-900"
                        >
                          Editar
                        </Link>
                        <button
                          type="button"
                          onClick={() => handleRemover(cliente.id, cliente.razao_social_ou_nome)}
                          disabled={removingId === cliente.id}
                          className="text-sm font-semibold text-rose-700 transition hover:text-rose-900 disabled:cursor-not-allowed disabled:text-slate-400"
                        >
                          {removingId === cliente.id ? 'Removendo...' : 'Remover'}
                        </button>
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
