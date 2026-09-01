import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { requireAuth } from '@rhub/auth';
import type {
  Canal,
  Cliente,
  Entrega,
  Oferta,
  Venda,
  ItemVenda,
  Participante,
  Pagamento,
  Documento,
} from '@rhub/shared';
import { FormularioVenda } from '@/components/vendas/formulario-venda';
import { FormularioPagamento } from '@/components/vendas/formulario-pagamento';
import { FormularioStatusVenda } from '@/components/vendas/formulario-status-venda';
import { FormularioNotaFiscal } from '@/components/vendas/formulario-nota-fiscal';
import { FormularioDocumento } from '@/components/vendas/formulario-documento';
import { ListaVendas } from '@/components/vendas/lista-vendas';
import { ListaPagamentos } from '@/components/vendas/lista-pagamentos';
import { ListaDocumentos } from '@/components/vendas/lista-documentos';
import { PageHeader, SectionHeader, Surface } from '@/components/ui/layout';

async function createSupabaseClient() {
  const cookieStore = await cookies();

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        },
      },
    }
  );
}

async function loadSalesData() {
  const supabase = await createSupabaseClient();

  const [
    clientesResult,
    canaisResult,
    ofertasResult,
    entregasResult,
    vendasResult,
    itensResult,
    participantesResult,
    pagamentosResult,
    documentosResult,
  ] =
    await Promise.all([
      supabase.from('cliente').select('*').order('razao_social_ou_nome', { ascending: true }),
      supabase.from('canal').select('*').order('nome', { ascending: true }),
      supabase.from('oferta').select('*').order('nome', { ascending: true }),
      supabase.from('entrega').select('*').order('data_inicio', { ascending: true }),
      supabase.from('venda').select('*').order('created_at', { ascending: false }),
      supabase.from('item_venda').select('*'),
      supabase.from('participante').select('*'),
      supabase.from('pagamento').select('*').order('created_at', { ascending: false }),
      supabase.from('documento').select('*').order('uploaded_at', { ascending: false }),
    ]);

  const clientes = (clientesResult.data ?? []) as Cliente[];
  const canais = (canaisResult.data ?? []) as Canal[];
  const ofertas = (ofertasResult.data ?? []) as Oferta[];
  const entregas = (entregasResult.data ?? []) as Entrega[];
  const vendas = (vendasResult.data ?? []) as Venda[];
  const itens = (itensResult.data ?? []) as ItemVenda[];
  const participantes = (participantesResult.data ?? []) as Participante[];
  const pagamentos = (pagamentosResult.data ?? []) as Pagamento[];
  const documentos = (documentosResult.data ?? []) as Documento[];

  return {
    clientes,
    canais,
    ofertas,
    entregas,
    vendas,
    itens,
    participantes,
    pagamentos,
    documentos,
  };
}

export default async function VendasPage() {
  await requireAuth();
  const data = await loadSalesData();

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Vendas" title="Cadastro de vendas" description="Registre a venda central do RHub com cliente, turma, canal, responsável e participantes." />

      <Surface>
        <SectionHeader title="Nova venda" description="Use os dados já cadastrados em clientes, ofertas, turmas e canais." />
        <div className="p-5 sm:p-6">
        <FormularioVenda
          clientes={data.clientes}
          canais={data.canais}
          ofertas={data.ofertas}
          entregas={data.entregas}
        />
        </div>
      </Surface>

      <Surface>
        <SectionHeader title="Vendas registradas" description="Pipeline agrupado pelas etapas do ciclo do empenho, com cliente e resumo de cada venda." />
        <ListaVendas
          vendas={data.vendas}
          clientes={data.clientes}
          canais={data.canais}
          itens={data.itens}
          participantes={data.participantes}
        />
      </Surface>

      <Surface>
        <SectionHeader title="Pagamentos" description="Registre a forma, o vencimento e o status de cada parcela da venda." />
        <div className="p-5 sm:p-6">
        <FormularioPagamento vendas={data.vendas} />
        </div>
      </Surface>

      <Surface>
        <SectionHeader title="Pagamentos registrados" description="Lista resumida com forma, vencimento, status e parcela." />
        <ListaPagamentos pagamentos={data.pagamentos} vendas={data.vendas} />
      </Surface>

      <Surface>
        <SectionHeader title="Status do empenho" description="Avance uma venda pelo fluxo público ou privado permitido pelo PRD." />
        <div className="p-5 sm:p-6">
        <FormularioStatusVenda vendas={data.vendas} />
        </div>
      </Surface>

      <Surface>
        <SectionHeader title="Nota fiscal" description="Registre a NF na venda. A emissão continua manual no MVP." />
        <div className="p-5 sm:p-6">
        <FormularioNotaFiscal vendas={data.vendas} />
        </div>
      </Surface>

      <Surface>
        <SectionHeader title="Anexos da venda" description="Envie empenho, contrato e NF para armazenamento privado e download." />
        <div className="p-5 sm:p-6">
        <FormularioDocumento vendas={data.vendas} />
        </div>
      </Surface>

      <Surface>
        <SectionHeader title="Documentos registrados" description="Lista resumida com tipo e arquivo vinculado à venda." />
        <ListaDocumentos documentos={data.documentos} vendas={data.vendas} />
      </Surface>
    </div>
  );
}
