import { requireAuth } from '@rhub/auth';
import { buscarCliente, listarClientes } from '@rhub/vendas';
import { FormularioCliente } from '@/components/vendas/formulario-cliente';
import { ListaClientes } from '@/components/vendas/lista-clientes';

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

function getSingleValue(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function isUuid(value: string | undefined) {
  return typeof value === 'string'
    ? /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
    : false;
}

export default async function ClientesPage({
  searchParams,
}: {
  searchParams?: SearchParamsInput;
}) {
  await requireAuth();

  const params = (await searchParams) ?? {};
  const busca = getSingleValue(params.busca)?.trim() ?? '';
  const clienteId = getSingleValue(params.cliente);
  const clienteIdValido = isUuid(clienteId) ? clienteId : undefined;

  const [clientes, clienteEmEdicao] = await Promise.all([
    listarClientes({ busca: busca || undefined }),
    clienteIdValido ? buscarCliente(clienteIdValido) : Promise.resolve(null),
  ]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">
          Vendas
        </p>
        <h1 className="text-3xl font-bold text-slate-900">Clientes</h1>
        <p className="max-w-3xl text-slate-600">
          Cadastre empresas ou órgãos compradores, mantenha os dados fiscais centralizados e
          identifique rapidamente o fluxo esperado da venda.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">
              {clienteEmEdicao ? 'Editar cliente' : 'Novo cliente'}
            </h2>
            <p className="text-sm text-slate-500">
              {clienteEmEdicao
                ? 'Ajuste os dados do comprador e salve para atualizar o cadastro.'
                : 'Preencha os dados fiscais, contato e endereço do comprador.'}
            </p>
          </div>
        </div>
        <FormularioCliente cliente={clienteEmEdicao ?? undefined} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Clientes cadastrados</h2>
          <p className="mt-1 text-sm text-slate-500">
            Pesquise por nome ou CNPJ e revise a natureza do cliente antes de abrir uma venda.
          </p>
        </div>
        <ListaClientes
          clientes={clientes}
          filtrosIniciais={{
            busca,
            clienteEmEdicaoId: clienteEmEdicao?.id ?? '',
          }}
        />
      </section>
    </div>
  );
}
