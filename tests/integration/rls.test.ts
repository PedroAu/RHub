/**
 * RLS integration tests against a real local Supabase stack.
 *
 * The dedicated runner injects credentials from `supabase status -o env`.
 * No fallback JWT is accepted: a configured run must fail closed.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const RUN_SUPABASE_INTEGRATION = process.env.RUN_SUPABASE_INTEGRATION === '1';
const describeIf = RUN_SUPABASE_INTEGRATION ? describe : describe.skip;

const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE;

if (
  RUN_SUPABASE_INTEGRATION &&
  (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE)
) {
  throw new Error(
    'RLS integration requires SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY.'
  );
}

describeIf('RLS policies and anti-escalation', () => {
  let anonClient: SupabaseClient;
  let gestorClient: SupabaseClient;
  let serviceClient: SupabaseClient;
  let testUserId: string | undefined;
  let canalId: string | undefined;
  let ofertaId: string | undefined;
  let entregaId: string | undefined;

  const testUserPassword = 'TestPassword123!';
  const fixtureSuffix = `${Date.now()}-${Math.random().toString(36).slice(2)}`;

  beforeAll(async () => {
    anonClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
    gestorClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
    serviceClient = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE!);

    const email = `rls-${fixtureSuffix}@example.com`;
    const { data: userData, error: userError } = await serviceClient.auth.admin.createUser({
      email,
      password: testUserPassword,
      email_confirm: true,
    });
    if (userError) throw userError;
    testUserId = userData.user.id;

    const { error: signInError } = await gestorClient.auth.signInWithPassword({
      email,
      password: testUserPassword,
    });
    if (signInError) throw signInError;

    const { data: canal, error: canalError } = await serviceClient
      .from('canal')
      .insert([{ nome: `Canal RLS ${fixtureSuffix}` }])
      .select('id')
      .single();
    if (canalError) throw canalError;
    canalId = canal.id;

    const { data: oferta, error: ofertaError } = await serviceClient
      .from('oferta')
      .insert([
        {
          nome: `Oferta RLS ${fixtureSuffix}`,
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
      .insert([{ oferta_id: ofertaId, modalidade: 'presencial' }])
      .select('id')
      .single();
    if (entregaError) throw entregaError;
    entregaId = entrega.id;
  });

  afterAll(async () => {
    await gestorClient?.auth.signOut();

    if (entregaId) {
      await serviceClient.from('entrega').delete().eq('id', entregaId);
    }
    if (ofertaId) {
      await serviceClient.from('oferta').delete().eq('id', ofertaId);
    }
    if (canalId) {
      await serviceClient.from('canal').delete().eq('id', canalId);
    }
    if (testUserId) {
      await serviceClient.auth.admin.deleteUser(testUserId);
    }
  });

  it.each([
    ['canal', () => canalId],
    ['oferta', () => ofertaId],
    ['entrega', () => entregaId],
  ])('nega ao anônimo o registro real de %s', async (table, getId) => {
    const { data, error } = await anonClient
      .from(table)
      .select('id')
      .eq('id', getId()!)
      .maybeSingle();

    expect(data).toBeNull();
    if (error) {
      expect(error.code).toBe('42501');
    }
  });

  it.each([
    ['canal', () => canalId],
    ['oferta', () => ofertaId],
    ['entrega', () => entregaId],
  ])('permite ao gestor autenticado ler o registro de %s', async (table, getId) => {
    const { data, error } = await gestorClient
      .from(table)
      .select('id')
      .eq('id', getId()!)
      .single();

    expect(error).toBeNull();
    expect(data?.id).toBe(getId());
  });

  it('impede o usuário de endereçar a coluna papel do próprio perfil', async () => {
    const { error } = await gestorClient
      .from('profiles')
      .update({ papel: 'admin' })
      .eq('id', testUserId!);

    expect(error).toMatchObject({ code: '42501' });

    const { data: profile, error: readError } = await serviceClient
      .from('profiles')
      .select('papel')
      .eq('id', testUserId!)
      .single();
    expect(readError).toBeNull();
    expect(profile.papel).toBe('gestor_interno');
  });

  it('mantém edição dos campos permitidos do próprio perfil', async () => {
    const { error } = await gestorClient
      .from('profiles')
      .update({ nome: 'Gestor RLS' })
      .eq('id', testUserId!);
    expect(error).toBeNull();

    const { data, error: readError } = await gestorClient
      .from('profiles')
      .select('nome, papel')
      .eq('id', testUserId!)
      .single();
    expect(readError).toBeNull();
    expect(data).toEqual({ nome: 'Gestor RLS', papel: 'gestor_interno' });
  });
});
