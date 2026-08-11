/**
 * Story 2.2 QA hardening: prove atomic sale writes against real PostgreSQL.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomInt } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { avancarStatusVenda, buscarVenda, criarVenda, editarVenda } from '@rhub/vendas';

const RUN = process.env.RUN_SUPABASE_INTEGRATION === '1';
const describeIf = RUN ? describe : describe.skip;
const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE;

if (RUN && (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE)) {
  throw new Error(
    'venda atomicity integration requires SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.'
  );
}

describeIf('venda atomicity and RPC authorization', () => {
  let serviceClient: SupabaseClient;
  let anonClient: SupabaseClient;
  let gestorClient: SupabaseClient;
  let gestorUserId: string | undefined;
  let canalId: string | undefined;
  let ofertaId: string | undefined;
  let entregaId: string | undefined;
  let clienteId: string | undefined;
  let vendaId: string | undefined;

  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  beforeAll(async () => {
    serviceClient = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE!);
    anonClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
    gestorClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);

    const gestorEmail = `venda-atomicidade-${suffix}@example.com`;
    const gestorPassword = 'VendaAtomicidade123!';
    const { data: gestorUser, error: gestorUserError } =
      await serviceClient.auth.admin.createUser({
        email: gestorEmail,
        password: gestorPassword,
        email_confirm: true,
      });
    if (gestorUserError) throw gestorUserError;
    gestorUserId = gestorUser.user.id;

    const { error: gestorSignInError } = await gestorClient.auth.signInWithPassword({
      email: gestorEmail,
      password: gestorPassword,
    });
    if (gestorSignInError) throw gestorSignInError;

    const { data: canal, error: canalError } = await serviceClient
      .from('canal')
      .insert([{ nome: `Canal Atomicidade ${suffix}` }])
      .select('id')
      .single();
    if (canalError) throw canalError;
    canalId = canal.id;

    const { data: oferta, error: ofertaError } = await serviceClient
      .from('oferta')
      .insert([
        {
          nome: `Oferta Atomicidade ${suffix}`,
          tipo: 'turma_aberta',
          modelo_preco: 'por_vaga',
        },
      ])
      .select('id')
      .single();
    if (ofertaError) throw ofertaError;
    ofertaId = oferta.id;

    const { data: entrega, error: entregaError } = await serviceClient
      .from('entrega')
      .insert([{ oferta_id: ofertaId, modalidade: 'remoto' }])
      .select('id')
      .single();
    if (entregaError) throw entregaError;
    entregaId = entrega.id;

    const { data: cliente, error: clienteError } = await serviceClient
      .from('cliente')
      .insert([
        {
          tipo_pessoa: 'PJ',
          documento: Array.from({ length: 14 }, () => randomInt(0, 10)).join(''),
          razao_social_ou_nome: `Cliente Atomicidade ${suffix}`,
          natureza: 'privado',
          endereco: {},
        },
      ])
      .select('id')
      .single();
    if (clienteError) throw clienteError;
    clienteId = cliente.id;
  });

  afterAll(async () => {
    const cleanupErrors: unknown[] = [];

    if (clienteId) {
      const { error } = await serviceClient.rpc('purge_cliente', { p_cliente_id: clienteId });
      if (error) cleanupErrors.push(error);
    }
    if (vendaId) {
      const { data, error } = await serviceClient
        .from('venda')
        .select('id')
        .eq('id', vendaId);
      if (error) cleanupErrors.push(error);
      if ((data ?? []).length > 0) cleanupErrors.push(new Error('purge_cliente_left_venda'));
    }
    if (entregaId) {
      const { error } = await serviceClient.from('entrega').delete().eq('id', entregaId);
      if (error) cleanupErrors.push(error);
    }
    if (ofertaId) {
      const { error } = await serviceClient.from('oferta').delete().eq('id', ofertaId);
      if (error) cleanupErrors.push(error);
    }
    if (canalId) {
      const { error } = await serviceClient.from('canal').delete().eq('id', canalId);
      if (error) cleanupErrors.push(error);
    }
    if (gestorUserId) {
      const { error } = await serviceClient.auth.admin.deleteUser(gestorUserId);
      if (error) cleanupErrors.push(error);
    }

    expect(cleanupErrors).toEqual([]);
  });

  it('nega execução da RPC de criação ao papel anon', async () => {
    const { data, error } = await anonClient.rpc('criar_venda_com_detalhes', {
      p_venda: {
        cliente_id: clienteId,
        canal_id: canalId,
        responsavel_nome: 'Anon',
        observacoes: `anon-${suffix}`,
      },
      p_itens: [
        {
          oferta_id: ofertaId,
          entrega_id: entregaId,
          valor: 100,
          quantidade: 1,
        },
      ],
      p_participantes: [{ nome: 'Anon' }],
    });

    expect(data).toBeNull();
    expect(error).not.toBeNull();
  });

  it('rejeita campos numéricos inválidos antes da escrita', async () => {
    const marker = `invalid-numeric-${suffix}`;
    const { error } = await gestorClient.rpc('criar_venda_com_detalhes', {
      p_venda: {
        cliente_id: clienteId,
        canal_id: canalId,
        responsavel_nome: 'Numérico inválido',
        observacoes: marker,
      },
      p_itens: [
        {
          oferta_id: ofertaId,
          entrega_id: entregaId,
          valor: -1,
          quantidade: 0,
        },
      ],
      p_participantes: [{ nome: 'Participante inválido' }],
    });

    expect(error).toMatchObject({ code: '22023' });

    const { error: textError } = await gestorClient.rpc('criar_venda_com_detalhes', {
      p_venda: {
        cliente_id: clienteId,
        canal_id: canalId,
        responsavel_nome: 'Numérico textual inválido',
      },
      p_itens: [
        {
          oferta_id: ofertaId,
          entrega_id: entregaId,
          valor: 'abc',
          quantidade: 1,
        },
      ],
      p_participantes: [{ nome: 'Participante inválido' }],
    });
    expect(textError).toMatchObject({ code: '22023' });

    const { data, error: lookupError } = await serviceClient
      .from('venda')
      .select('id')
      .eq('observacoes', marker);
    expect(lookupError).toBeNull();
    expect(data).toEqual([]);
  });

  it('reverte a venda-pai quando um item viola FK', async () => {
    const marker = `rollback-create-${suffix}`;

    await expect(
      criarVenda(
        {
          cliente_id: clienteId!,
          canal_id: canalId!,
          responsavel_nome: 'Responsável rollback',
          observacoes: marker,
          itens: [
            {
              oferta_id: '00000000-0000-4000-8000-999999999999',
              entrega_id: entregaId!,
              valor: 1000,
              quantidade: 1,
            },
          ],
          participantes: [{ nome: 'Participante rollback' }],
        },
        { client: gestorClient }
      )
    ).rejects.toMatchObject({ code: '23503' });

    const { data, error } = await serviceClient
      .from('venda')
      .select('id')
      .eq('observacoes', marker);
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it('persiste venda, item e participante juntos no caminho válido', async () => {
    const venda = await criarVenda(
      {
        cliente_id: clienteId!,
        canal_id: canalId!,
        responsavel_nome: 'Responsável original',
        observacoes: `valid-${suffix}`,
        itens: [
          {
            oferta_id: ofertaId!,
            entrega_id: entregaId!,
            valor: 1500,
            quantidade: 1,
          },
        ],
        participantes: [{ nome: 'Participante original' }],
      },
      { client: gestorClient }
    );
    vendaId = venda.id;

    expect(venda.itens).toHaveLength(1);
    expect(venda.participantes).toHaveLength(1);
  });

  it('reverte pai e filhos quando a substituição de item falha', async () => {
    await expect(
      editarVenda(
        vendaId!,
        {
          responsavel_nome: 'Nome que deve sofrer rollback',
          itens: [
            {
              oferta_id: '00000000-0000-4000-8000-999999999998',
              entrega_id: entregaId!,
              valor: 2000,
              quantidade: 1,
            },
          ],
        },
        { client: gestorClient }
      )
    ).rejects.toMatchObject({ code: '23503' });

    const venda = await buscarVenda(vendaId!, { client: gestorClient });
    expect(venda?.responsavel_nome).toBe('Responsável original');
    expect(venda?.itens).toHaveLength(1);
    expect(venda?.itens[0]?.oferta_id).toBe(ofertaId);
    expect(venda?.itens[0]?.valor).toBe(1500);
  });

  it('grava exatamente um evento append-only por transição de status', async () => {
    const { data: before, error: beforeError } = await serviceClient
      .from('transicao_status')
      .select('id, de_status, para_status')
      .eq('venda_id', vendaId!);
    expect(beforeError).toBeNull();
    expect(before).toHaveLength(1);
    expect(before?.[0]).toMatchObject({ de_status: null, para_status: 'Proposta' });

    await avancarStatusVenda(
      { venda_id: vendaId!, para_status: 'Pago' },
      { client: gestorClient }
    );

    const { data: after, error: afterError } = await serviceClient
      .from('transicao_status')
      .select('de_status, para_status')
      .eq('venda_id', vendaId!);
    expect(afterError).toBeNull();
    expect(after).toHaveLength(2);
    expect(
      after?.filter(
        (event) => event.de_status === 'Proposta' && event.para_status === 'Pago'
      )
    ).toHaveLength(1);

    const forged = await gestorClient.from('transicao_status').insert([
      {
        venda_id: vendaId,
        de_status: 'Pago',
        para_status: 'Proposta',
      },
    ]);
    expect(forged.error).not.toBeNull();
  });
});
