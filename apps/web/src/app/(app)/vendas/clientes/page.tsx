import { requireAuth } from '@rhub/auth';
import { buscarCliente, listarClientes } from '@rhub/vendas';
import { FormularioCliente } from '@/components/vendas/formulario-cliente';
import { ListaClientes } from '@/components/vendas/lista-clientes';
import { PageHeader, SectionHeader, Surface } from '@/components/ui/layout';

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
    <div className="space-y-6">
      <PageHeader eyebrow="Vendas" title="Clientes" description="Cadastre empresas ou órgãos compradores, mantenha os dados fiscais centralizados e identifique rapidamente o fluxo esperado da venda." />

      <Surface>
        <SectionHeader title={clienteEmEdicao ? 'Editar cliente' : 'Novo cliente'} description={clienteEmEdicao
          ? 'Ajuste os dados do comprador e salve para atualizar o cadastro.'
          : 'Preencha os dados fiscais, contato e endereço do comprador.'} />
        <div className="p-5 sm:p-6"><FormularioCliente cliente={clienteEmEdicao ?? undefined} /></div>
      </Surface>

      <Surface>
        <SectionHeader title="Clientes cadastrados" description="Pesquise por nome ou CNPJ e revise a natureza do cliente antes de abrir uma venda." />
        <ListaClientes
          clientes={clientes}
          filtrosIniciais={{
            busca,
            clienteEmEdicaoId: clienteEmEdicao?.id ?? '',
          }}
        />
      </Surface>
    </div>
  );
}
