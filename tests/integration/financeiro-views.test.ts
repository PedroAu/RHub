/**
 * Financeiro - Testes de Integração das Views e RPC (Story 3.5)
 *
 * Prova numericamente, contra Postgres real, as views/RPC do Epic 3/4 que
 * até aqui só tinham validação de shape (schema) e revisão manual de código
 * (gates retroativos CONCERNS da Wave 2/Closure C1). Esta suíte NÃO altera
 * nenhuma fórmula, view ou RPC — apenas fecha a lacuna de cobertura.
 *
 * Cada teste isola seus próprios registros (oferta/entrega/canal/cliente/
 * venda) para não interferir nos demais cenários, seguindo o padrão já
 * estabelecido em tests/integration/cliente.test.ts e rls.test.ts.
 *
 * Run with: supabase start && RUN_SUPABASE_INTEGRATION=1 npm test -- tests/integration/financeiro-views.test.ts
 */

import { beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { criarCliente, criarPagamento, criarVenda } from '@rhub/vendas';
import {
  criarCustoDireto,
  criarDespesaNaoDireta,
  listarLucroPorCanal,
  listarLucroPorCurso,
  listarMargemPorEntrega,
  listarPrevisaoFaturamento,
  listarReceitaConsolidada,
} from '@rhub/financeiro';

const RUN_SUPABASE_INTEGRATION = process.env.RUN_SUPABASE_INTEGRATION === '1';
const describeIf = RUN_SUPABASE_INTEGRATION ? describe : describe.skip;

const SUPABASE_URL = process.env.SUPABASE_URL || 'http://localhost:54321';
const SUPABASE_SERVICE_ROLE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE;

if (RUN_SUPABASE_INTEGRATION && !SUPABASE_SERVICE_ROLE) {
  throw new Error('SUPABASE_SERVICE_ROLE must be set to run tests/integration/financeiro-views.test.ts.');
}

let uniqueSeed = 0;

function proximoDocumento() {
  uniqueSeed += 1;
  // 14 dígitos sintéticos (formato CNPJ) únicos por execução — schema só valida length, não checksum.
  return String(Date.now() * 1000 + uniqueSeed).slice(-14).padStart(14, '0');
}

function proximoNome(prefixo: string) {
  uniqueSeed += 1;
  return `${prefixo} ${Date.now()}-${uniqueSeed}`;
}

/** Trunca um timestamptz para a data (UTC) e soma dias — espelha `::date + N days` do Postgres. */
function addDaysUtcDateOnly(isoTimestamp: string, days: number): string {
  const d = new Date(isoTimestamp);
  const truncated = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  truncated.setUTCDate(truncated.getUTCDate() + days);
  return truncated.toISOString().slice(0, 10);
}

describeIf('Financeiro - views e RPC de integração (Story 3.5)', () => {
  let serviceClient: SupabaseClient;

  beforeAll(() => {
    serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE!);
  });

  async function criarCanalFixture() {
    const { data, error } = await serviceClient
      .from('canal')
      .insert([{ nome: proximoNome('Canal Integração') }])
      .select()
      .single();
    if (error) throw error;
    return data as { id: string; nome: string };
  }

  async function criarOfertaFixture() {
    const { data, error } = await serviceClient
      .from('oferta')
      .insert([{ nome: proximoNome('Curso Integração'), tipo: 'turma_aberta', modelo_preco: 'por_vaga' }])
      .select()
      .single();
    if (error) throw error;
    return data as { id: string; nome: string };
  }

  async function criarEntregaFixture(ofertaId: string) {
    const { data, error } = await serviceClient
      .from('entrega')
      .insert([{ oferta_id: ofertaId, modalidade: 'presencial' }])
      .select()
      .single();
    if (error) throw error;
    return data as { id: string };
  }

  async function limpar(fixture: {
    vendaIds?: string[];
    despesaIds?: string[];
    entregaIds?: string[];
    ofertaIds?: string[];
    canalIds?: string[];
    clienteIds?: string[];
  }) {
    if (fixture.despesaIds?.length) {
      const { error } = await serviceClient.from('despesa_nao_direta').delete().in('id', fixture.despesaIds);
      if (error) throw error;
    }
    for (const vendaId of fixture.vendaIds ?? []) {
      const { error } = await serviceClient.rpc('purge_venda', { p_venda_id: vendaId });
      if (error) throw error;
    }
    if (fixture.entregaIds?.length) {
      // custo_direto cascateia automaticamente (ON DELETE CASCADE via entrega_id).
      const { error } = await serviceClient.from('entrega').delete().in('id', fixture.entregaIds);
      if (error) throw error;
    }
    if (fixture.ofertaIds?.length) {
      const { error } = await serviceClient.from('oferta').delete().in('id', fixture.ofertaIds);
      if (error) throw error;
    }
    if (fixture.canalIds?.length) {
      const { error } = await serviceClient.from('canal').delete().in('id', fixture.canalIds);
      if (error) throw error;
    }
    for (const clienteId of fixture.clienteIds ?? []) {
      const { error } = await serviceClient.rpc('purge_cliente', { p_cliente_id: clienteId });
      if (error) throw error;
    }
  }

  it('rejeita custo direto quando a entrega não existe (FK real)', async () => {
    const descricao = proximoNome('Custo FK inválida');

    await expect(
      criarCustoDireto(
        {
          entrega_id: '00000000-0000-4000-8000-999999999999',
          categoria: 'instrutor',
          descricao,
          valor: 500,
          data: '2026-08-11',
        },
        { client: serviceClient }
      )
    ).rejects.toMatchObject({ code: '23503' });

    const { data, error } = await serviceClient
      .from('custo_direto')
      .select('id')
      .eq('descricao', descricao);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  // ---------------------------------------------------------------------------
  // AC1 — vw_margem_entrega [Fonte: docs/qa/gates/3.3-margem-contribuicao.yml, TEST-331]
  // ---------------------------------------------------------------------------
  it('vw_margem_entrega: margem = receita_paga - custos_diretos; overhead do período fica fora', async () => {
    const canal = await criarCanalFixture();
    const oferta = await criarOfertaFixture();
    const entrega = await criarEntregaFixture(oferta.id);
    const cliente = await criarCliente(
      {
        tipo_pessoa: 'PJ',
        documento: proximoDocumento(),
        razao_social_ou_nome: 'Cliente AC1 Margem',
        natureza: 'publico',
      },
      { client: serviceClient }
    );

    const venda = await criarVenda(
      {
        cliente_id: cliente.id,
        canal_id: canal.id,
        responsavel_nome: 'Responsável AC1',
        itens: [{ oferta_id: oferta.id, entrega_id: entrega.id, valor: 5000, quantidade: 1 }],
        participantes: [{ nome: 'Participante AC1' }],
      },
      { client: serviceClient }
    );

    await criarPagamento(
      {
        venda_id: venda.id,
        forma: 'deposito',
        valor: 5000,
        vencimento: '2026-07-01',
        status: 'pago',
        parcela_num: 1,
      },
      { client: serviceClient }
    );

    await criarCustoDireto(
      { entrega_id: entrega.id, categoria: 'instrutor', valor: 1200, data: '2026-07-01' },
      { client: serviceClient }
    );
    await criarCustoDireto(
      { entrega_id: entrega.id, categoria: 'material', valor: 300, data: '2026-07-01' },
      { client: serviceClient }
    );

    // Overhead lançado no mesmo período — NÃO tem entrega_id, então não pode entrar na margem.
    const overhead = await criarDespesaNaoDireta(
      {
        tipo: 'overhead_fixo',
        categoria: 'aluguel',
        valor: 800,
        competencia: '2026-07-01',
      },
      { client: serviceClient }
    );

    try {
      const margens = await listarMargemPorEntrega({ client: serviceClient });
      const margemEntrega = margens.find((m) => m.entrega_id === entrega.id);

      expect(margemEntrega).toBeDefined();
      expect(margemEntrega?.receita_paga).toBe(5000);
      expect(margemEntrega?.custos_diretos).toBe(1500);
      expect(margemEntrega?.margem_contribuicao).toBe(3500);
    } finally {
      await limpar({
        vendaIds: [venda.id],
        despesaIds: [overhead.id],
        entregaIds: [entrega.id],
        ofertaIds: [oferta.id],
        canalIds: [canal.id],
        clienteIds: [cliente.id],
      });
    }
  });

  // ---------------------------------------------------------------------------
  // AC2(b) — vw_receita_consolidada [Fonte: docs/qa/gates/4.1-receita-consolidada.yml, TEST-411]
  // (a unidade da função pura aggregateReceita está em
  //  packages/financeiro/tests/receita-consolidada.util.test.ts)
  // ---------------------------------------------------------------------------
  it('vw_receita_consolidada: agrega receita paga por mês de competência', async () => {
    const canal = await criarCanalFixture();
    const oferta = await criarOfertaFixture();
    const entrega = await criarEntregaFixture(oferta.id);
    const cliente = await criarCliente(
      {
        tipo_pessoa: 'PJ',
        documento: proximoDocumento(),
        razao_social_ou_nome: 'Cliente AC2 Receita',
        natureza: 'publico',
      },
      { client: serviceClient }
    );

    // Ano distante e variável mantém o teste isolado mesmo durante execução concorrente.
    const baseYear = 2100 + Math.floor(Math.random() * 100_000);
    const competencias = [
      { vencimento: `${baseYear}-02-10`, competencia: `${baseYear}-02-01`, valor: 1000 },
      { vencimento: `${baseYear}-05-10`, competencia: `${baseYear}-05-01`, valor: 2500 },
      { vencimento: `${baseYear}-08-10`, competencia: `${baseYear}-08-01`, valor: 900 },
    ];

    const vendaIds: string[] = [];
    for (const item of competencias) {
      const venda = await criarVenda(
        {
          cliente_id: cliente.id,
          canal_id: canal.id,
          responsavel_nome: 'Responsável AC2',
          itens: [{ oferta_id: oferta.id, entrega_id: entrega.id, valor: item.valor, quantidade: 1 }],
          participantes: [{ nome: 'Participante AC2' }],
        },
        { client: serviceClient }
      );
      vendaIds.push(venda.id);

      await criarPagamento(
        {
          venda_id: venda.id,
          forma: 'deposito',
          valor: item.valor,
          vencimento: item.vencimento,
          status: 'pago',
          parcela_num: 1,
        },
        { client: serviceClient }
      );
    }

    try {
      const receitas = await listarReceitaConsolidada({ client: serviceClient });
      const porCompetencia = new Map(receitas.map((r) => [r.competencia, r]));

      for (const item of competencias) {
        const linha = porCompetencia.get(item.competencia);
        expect(linha, `competencia ${item.competencia} ausente em vw_receita_consolidada`).toBeDefined();
        expect(linha?.receita_paga).toBe(item.valor);
      }
    } finally {
      await limpar({
        vendaIds,
        entregaIds: [entrega.id],
        ofertaIds: [oferta.id],
        canalIds: [canal.id],
        clienteIds: [cliente.id],
      });
    }
  });

  // ---------------------------------------------------------------------------
  // AC3 — vw_lucro_por_curso [Fonte: docs/qa/gates/4.2-lucro-por-curso.yml, TEST-421]
  // ---------------------------------------------------------------------------
  it('vw_lucro_por_curso: agrega a soma das margens de contribuição das entregas do curso', async () => {
    const canal = await criarCanalFixture();
    const oferta = await criarOfertaFixture();
    const entregaA = await criarEntregaFixture(oferta.id);
    const entregaB = await criarEntregaFixture(oferta.id);
    const cliente = await criarCliente(
      {
        tipo_pessoa: 'PJ',
        documento: proximoDocumento(),
        razao_social_ou_nome: 'Cliente AC3 Lucro Curso',
        natureza: 'publico',
      },
      { client: serviceClient }
    );

    const vendaA = await criarVenda(
      {
        cliente_id: cliente.id,
        canal_id: canal.id,
        responsavel_nome: 'Responsável AC3',
        itens: [{ oferta_id: oferta.id, entrega_id: entregaA.id, valor: 4000, quantidade: 1 }],
        participantes: [{ nome: 'Participante AC3-A' }],
      },
      { client: serviceClient }
    );
    await criarPagamento(
      { venda_id: vendaA.id, forma: 'deposito', valor: 4000, vencimento: '2026-07-01', status: 'pago', parcela_num: 1 },
      { client: serviceClient }
    );
    await criarCustoDireto(
      { entrega_id: entregaA.id, categoria: 'instrutor', valor: 1000, data: '2026-07-01' },
      { client: serviceClient }
    );

    const vendaB = await criarVenda(
      {
        cliente_id: cliente.id,
        canal_id: canal.id,
        responsavel_nome: 'Responsável AC3',
        itens: [{ oferta_id: oferta.id, entrega_id: entregaB.id, valor: 2000, quantidade: 1 }],
        participantes: [{ nome: 'Participante AC3-B' }],
      },
      { client: serviceClient }
    );
    await criarPagamento(
      { venda_id: vendaB.id, forma: 'deposito', valor: 2000, vencimento: '2026-07-01', status: 'pago', parcela_num: 1 },
      { client: serviceClient }
    );
    await criarCustoDireto(
      { entrega_id: entregaB.id, categoria: 'material', valor: 500, data: '2026-07-01' },
      { client: serviceClient }
    );

    try {
      const lucros = await listarLucroPorCurso({ client: serviceClient });
      const lucroCurso = lucros.find((l) => l.oferta_id === oferta.id);

      expect(lucroCurso).toBeDefined();
      expect(lucroCurso?.receita_paga).toBe(6000);
      expect(lucroCurso?.custos_diretos).toBe(1500);
      expect(lucroCurso?.margem_contribuicao).toBe(4500);
    } finally {
      await limpar({
        vendaIds: [vendaA.id, vendaB.id],
        entregaIds: [entregaA.id, entregaB.id],
        ofertaIds: [oferta.id],
        canalIds: [canal.id],
        clienteIds: [cliente.id],
      });
    }
  });

  // ---------------------------------------------------------------------------
  // AC4 — vw_lucro_por_canal [Fonte: docs/qa/gates/4.3-lucro-por-canal.yml, TEST-431]
  // ---------------------------------------------------------------------------
  it('vw_lucro_por_canal: lucro_canal = receita_paga - custos_proporcionais; custo direto fica fora', async () => {
    const canal = await criarCanalFixture();
    const oferta = await criarOfertaFixture();
    const entrega = await criarEntregaFixture(oferta.id);
    const cliente = await criarCliente(
      {
        tipo_pessoa: 'PJ',
        documento: proximoDocumento(),
        razao_social_ou_nome: 'Cliente AC4 Lucro Canal',
        natureza: 'publico',
      },
      { client: serviceClient }
    );

    const venda = await criarVenda(
      {
        cliente_id: cliente.id,
        canal_id: canal.id,
        responsavel_nome: 'Responsável AC4',
        itens: [{ oferta_id: oferta.id, entrega_id: entrega.id, valor: 3000, quantidade: 1 }],
        participantes: [{ nome: 'Participante AC4' }],
      },
      { client: serviceClient }
    );
    await criarPagamento(
      { venda_id: venda.id, forma: 'deposito', valor: 3000, vencimento: '2026-07-01', status: 'pago', parcela_num: 1 },
      { client: serviceClient }
    );

    // Custo direto da entrega NÃO deve afetar o lucro por canal (é por-entrega, não por-canal).
    await criarCustoDireto(
      { entrega_id: entrega.id, categoria: 'instrutor', valor: 700, data: '2026-07-01' },
      { client: serviceClient }
    );

    const despesa = await criarDespesaNaoDireta(
      {
        tipo: 'proporcional',
        categoria: 'marketing',
        valor: 400,
        competencia: '2026-07-01',
        canal_id: canal.id,
      },
      { client: serviceClient }
    );

    try {
      const lucros = await listarLucroPorCanal({ client: serviceClient });
      const lucroCanal = lucros.find((l) => l.canal_id === canal.id);

      expect(lucroCanal).toBeDefined();
      expect(lucroCanal?.receita_paga).toBe(3000);
      expect(lucroCanal?.custos_proporcionais).toBe(400);
      expect(lucroCanal?.lucro_canal).toBe(2600);
    } finally {
      await limpar({
        vendaIds: [venda.id],
        despesaIds: [despesa.id],
        entregaIds: [entrega.id],
        ofertaIds: [oferta.id],
        canalIds: [canal.id],
        clienteIds: [cliente.id],
      });
    }
  });

  // ---------------------------------------------------------------------------
  // AC5 — RPC previsao_faturamento [Fonte: docs/qa/gates/4.4-previsao-faturamento.yml, TEST-441]
  // ---------------------------------------------------------------------------
  it('previsao_faturamento: janela empenho->pagamento e valor_a_receber para venda Empenhada', async () => {
    const canal = await criarCanalFixture();
    const oferta = await criarOfertaFixture();
    const entrega = await criarEntregaFixture(oferta.id);
    // natureza 'publico' é obrigatória: só esse caminho permite Proposta -> Empenhado.
    const cliente = await criarCliente(
      {
        tipo_pessoa: 'PJ',
        documento: proximoDocumento(),
        razao_social_ou_nome: 'Cliente AC5 Previsão',
        natureza: 'publico',
      },
      { client: serviceClient }
    );

    const venda = await criarVenda(
      {
        cliente_id: cliente.id,
        canal_id: canal.id,
        responsavel_nome: 'Responsável AC5',
        itens: [{ oferta_id: oferta.id, entrega_id: entrega.id, valor: 6000, quantidade: 1 }],
        participantes: [{ nome: 'Participante AC5' }],
      },
      { client: serviceClient }
    );

    await criarPagamento(
      { venda_id: venda.id, forma: 'boleto', valor: 2000, vencimento: '2026-08-01', status: 'liquidado', parcela_num: 1 },
      { client: serviceClient }
    );
    await criarPagamento(
      { venda_id: venda.id, forma: 'boleto', valor: 4000, vencimento: '2026-09-01', status: 'pendente', parcela_num: 2 },
      { client: serviceClient }
    );

    const { error: transicaoError } = await serviceClient
      .from('venda')
      .update({ status: 'Empenhado' })
      .eq('id', venda.id);
    if (transicaoError) throw transicaoError;

    try {
      const previsoes = await listarPrevisaoFaturamento({ diasMin: 15, diasMax: 30 }, { client: serviceClient });
      const previsao = previsoes.find((p) => p.venda_id === venda.id);

      expect(previsao).toBeDefined();
      expect(previsao?.status).toBe('Empenhado');
      expect(previsao?.valor_a_receber).toBe(6000);
      expect(previsao?.empenhado_em).not.toBeNull();

      const empenhadoEm = previsao!.empenhado_em as string;
      expect(previsao?.data_prevista_min).toBe(addDaysUtcDateOnly(empenhadoEm, 15));
      expect(previsao?.data_prevista_max).toBe(addDaysUtcDateOnly(empenhadoEm, 30));
    } finally {
      await limpar({
        vendaIds: [venda.id],
        entregaIds: [entrega.id],
        ofertaIds: [oferta.id],
        canalIds: [canal.id],
        clienteIds: [cliente.id],
      });
    }
  });
});
