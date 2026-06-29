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
    <div className="space-y-8">
      <div className="flex flex-col gap-2">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-emerald-700">
          Vendas
        </p>
        <h1 className="text-3xl font-bold text-slate-900">Cadastro de vendas</h1>
        <p className="max-w-3xl text-slate-600">
          Registre a venda central do RHub com cliente, turma, canal, responsável e participantes.
        </p>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Nova venda</h2>
            <p className="text-sm text-slate-500">
              Use os dados já cadastrados em clientes, ofertas, turmas e canais.
            </p>
          </div>
        </div>
        <FormularioVenda
          clientes={data.clientes}
          canais={data.canais}
          ofertas={data.ofertas}
          entregas={data.entregas}
        />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Vendas registradas</h2>
          <p className="mt-1 text-sm text-slate-500">
            Lista resumida com cliente, status e participantes para acompanhar o pipeline.
          </p>
        </div>
        <ListaVendas
          vendas={data.vendas}
          clientes={data.clientes}
          canais={data.canais}
          itens={data.itens}
          participantes={data.participantes}
        />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Pagamentos</h2>
            <p className="text-sm text-slate-500">
              Registre a forma, o vencimento e o status de cada parcela da venda.
            </p>
          </div>
        </div>
        <FormularioPagamento vendas={data.vendas} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Pagamentos registrados</h2>
          <p className="mt-1 text-sm text-slate-500">
            Lista resumida com forma, vencimento, status e parcela.
          </p>
        </div>
        <ListaPagamentos pagamentos={data.pagamentos} vendas={data.vendas} />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Status do empenho</h2>
            <p className="text-sm text-slate-500">
              Avance uma venda pelo fluxo público ou privado permitido pelo PRD.
            </p>
          </div>
        </div>
        <FormularioStatusVenda vendas={data.vendas} />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Nota fiscal</h2>
            <p className="text-sm text-slate-500">
              Registre a NF na venda. A emissão continua manual no MVP.
            </p>
          </div>
        </div>
        <FormularioNotaFiscal vendas={data.vendas} />
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-semibold text-slate-900">Anexos da venda</h2>
            <p className="text-sm text-slate-500">
              Envie empenho, contrato e NF para armazenamento privado e download.
            </p>
          </div>
        </div>
        <FormularioDocumento vendas={data.vendas} />
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-5">
          <h2 className="text-xl font-semibold text-slate-900">Documentos registrados</h2>
          <p className="mt-1 text-sm text-slate-500">
            Lista resumida com tipo e arquivo vinculado à venda.
          </p>
        </div>
        <ListaDocumentos documentos={data.documentos} vendas={data.vendas} />
      </section>
    </div>
  );
}
