import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { randomInt } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  criarColaboradorCapacidade,
  criarIndisponibilidadeCapacidade,
  criarItemCargaCapacidade,
  criarTipoAtividadeCapacidade,
  gerarRelatorioCapacidade,
} from '@rhub/capacidade';

const RUN_SUPABASE_INTEGRATION = process.env.RUN_SUPABASE_INTEGRATION === '1';
const describeIf = RUN_SUPABASE_INTEGRATION ? describe : describe.skip;
const SUPABASE_URL = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const SUPABASE_SERVICE_ROLE = process.env.SUPABASE_SERVICE_ROLE ?? process.env.SUPABASE_SERVICE_ROLE_KEY;

if (RUN_SUPABASE_INTEGRATION && (!SUPABASE_URL || !SUPABASE_ANON_KEY || !SUPABASE_SERVICE_ROLE)) {
  throw new Error('Capacity integration requires Supabase URL, anon key and service role key.');
}

function weekdaysBetween(start: string, end: string) {
  const cursor = new Date(`${start}T00:00:00Z`);
  const limit = new Date(`${end}T00:00:00Z`);
  let count = 0;

  while (cursor <= limit) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) count += 1;
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  return count;
}

function isoDate(year: number, month: number, day: number) {
  return [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');
}

function firstWeekday(year: number, month: number) {
  for (let day = 1; day <= 7; day += 1) {
    const value = isoDate(year, month, day);
    const weekday = new Date(`${value}T00:00:00Z`).getUTCDay();
    if (weekday !== 0 && weekday !== 6) return value;
  }
  throw new Error('weekday_not_found');
}

describeIf('Story 5.2 — integração de capacidade e RLS', () => {
  let serviceClient: SupabaseClient;
  let anonClient: SupabaseClient;
  const operationalYear = randomInt(2400, 7000);
  const marketingYear = operationalYear + 1;
  const cleanup = {
    itemIds: [] as string[],
    tipoIds: [] as string[],
    indisponibilidadeIds: [] as string[],
    colaboradorIds: [] as string[],
    userIds: [] as string[],
  };

  beforeAll(() => {
    serviceClient = createClient(SUPABASE_URL!, SUPABASE_SERVICE_ROLE!);
    anonClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
  });

  afterAll(async () => {
    if (cleanup.itemIds.length) {
      await serviceClient.from('item_carga_capacidade').delete().in('id', cleanup.itemIds);
    }
    if (cleanup.indisponibilidadeIds.length) {
      await serviceClient
        .from('indisponibilidade_capacidade')
        .delete()
        .in('id', cleanup.indisponibilidadeIds);
    }
    if (cleanup.tipoIds.length) {
      await serviceClient.from('tipo_atividade_capacidade').delete().in('id', cleanup.tipoIds);
    }
    if (cleanup.colaboradorIds.length) {
      await serviceClient.from('colaborador_capacidade').delete().in('id', cleanup.colaboradorIds);
    }
    for (const userId of cleanup.userIds) {
      await serviceClient.auth.admin.deleteUser(userId);
    }
  });

  it('nega leitura anônima e permite cadastro ao gestor autenticado', async () => {
    const seeded = await criarColaboradorCapacidade({
      nome: 'Seed RLS Capacity',
      area: 'financeira',
      jornada_semanal_horas: 40,
    }, { client: serviceClient });
    cleanup.colaboradorIds.push(seeded.id);

    const anonymousRead = await anonClient.from('colaborador_capacidade').select('*');
    expect(anonymousRead.data ?? []).toHaveLength(0);

    const anonymousWrite = await anonClient
      .from('colaborador_capacidade')
      .insert([{ nome: 'Anon', area: 'financeira', jornada_semanal_horas: 40 }]);
    expect(anonymousWrite.error).not.toBeNull();

    const email = `capacity-${Date.now()}@example.com`;
    const password = 'CapacityTest123!';
    const { data: created, error: createError } = await serviceClient.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (createError) throw createError;
    cleanup.userIds.push(created.user.id);

    const authenticatedClient = createClient(SUPABASE_URL!, SUPABASE_ANON_KEY!);
    const { error: signInError } = await authenticatedClient.auth.signInWithPassword({ email, password });
    if (signInError) throw signInError;

    const collaborator = await criarColaboradorCapacidade({
      nome: 'Gestor RLS Capacity',
      area: 'comercial',
      jornada_semanal_horas: 40,
    }, { client: authenticatedClient });
    cleanup.colaboradorIds.push(collaborator.id);

    expect(collaborator.area).toBe('comercial');
  });

  it('calcula indisponibilidade, faixas e o gatilho de três meses no PostgreSQL', async () => {
    const marchStart = isoDate(operationalYear, 3, 1);
    const marchEnd = isoDate(operationalYear, 3, 31);
    const unavailableDate = firstWeekday(operationalYear, 3);
    const baseline = await gerarRelatorioCapacidade(marchStart, marchEnd, { client: serviceClient });
    const operationalBaseline = baseline.find((row) => row.area === 'operacional');

    const collaborator = await criarColaboradorCapacidade({
      nome: 'Operação Capacity Integration',
      area: 'operacional',
      jornada_semanal_horas: 40,
      vigencia_inicio: isoDate(operationalYear, 1, 1),
    }, { client: serviceClient });
    cleanup.colaboradorIds.push(collaborator.id);

    const activityType = await criarTipoAtividadeCapacidade({
      area: 'operacional',
      nome: `Sessão integração ${Date.now()}`,
      esforco_padrao_horas: 1,
    }, { client: serviceClient });
    cleanup.tipoIds.push(activityType.id);

    for (const data of [1, 2, 3].map((month) => isoDate(operationalYear, month, 15))) {
      const item = await criarItemCargaCapacidade({
        tipo_atividade_id: activityType.id,
        data,
        quantidade: 10_000,
      }, { client: serviceClient });
      cleanup.itemIds.push(item.id);
    }

    const { error: updateEffortError } = await serviceClient
      .from('tipo_atividade_capacidade')
      .update({ esforco_padrao_horas: 500 })
      .eq('id', activityType.id);
    if (updateEffortError) throw updateEffortError;

    const unavailable = await criarIndisponibilidadeCapacidade({
      colaborador_id: collaborator.id,
      data: unavailableDate,
      motivo: 'ausencia',
      horas: 8,
    }, { client: serviceClient });
    cleanup.indisponibilidadeIds.push(unavailable.id);

    await expect(criarIndisponibilidadeCapacidade({
      colaborador_id: collaborator.id,
      data: unavailableDate,
      motivo: 'bloqueio',
      horas: 1,
    }, { client: serviceClient })).rejects.toMatchObject({ code: '23514' });

    const report = await gerarRelatorioCapacidade(
      marchStart,
      marchEnd,
      { client: serviceClient },
    );
    const operational = report.find((row) => row.area === 'operacional');
    const expectedCapacity = weekdaysBetween(marchStart, marchEnd) * 8 - 8;

    expect(operational).toBeDefined();
    expect(operational!.capacidade_disponivel - (operationalBaseline?.capacidade_disponivel ?? 0))
      .toBe(expectedCapacity);
    expect(operational!.capacidade_produtiva_alvo - (operationalBaseline?.capacidade_produtiva_alvo ?? 0))
      .toBeCloseTo(expectedCapacity * 0.8, 2);
    expect(operational!.carga_prevista - (operationalBaseline?.carga_prevista ?? 0))
      .toBe(10_000);
    expect(operational?.faixa).toBe('sobrecarga');
    expect(operational?.meses_sobrecarga_consecutivos).toBe(3);
    expect(operational?.avaliar_contratacao).toBe(true);
  });

  it('serializa indisponibilidades concorrentes e preserva o limite diário', async () => {
    const data = firstWeekday(operationalYear, 4);
    const collaborator = await criarColaboradorCapacidade({
      nome: `Concorrência Capacity ${Date.now()}`,
      area: 'operacional',
      jornada_semanal_horas: 40,
      vigencia_inicio: isoDate(operationalYear, 1, 1),
    }, { client: serviceClient });
    cleanup.colaboradorIds.push(collaborator.id);

    const results = await Promise.allSettled([
      criarIndisponibilidadeCapacidade({
        colaborador_id: collaborator.id,
        data,
        motivo: 'ferias',
        horas: 5,
      }, { client: serviceClient }),
      criarIndisponibilidadeCapacidade({
        colaborador_id: collaborator.id,
        data,
        motivo: 'feriado',
        horas: 5,
      }, { client: serviceClient }),
    ]);

    expect(results.map((result) => result.status).sort()).toEqual([
      'fulfilled',
      'rejected',
    ]);

    const rejected = results.find((result) => result.status === 'rejected');
    if (rejected?.status === 'rejected') {
      expect(String(rejected.reason?.message ?? rejected.reason)).toContain(
        'indisponibilidade_excede_jornada_diaria_media',
      );
    }

    const persisted = results.find((result) => result.status === 'fulfilled');
    if (persisted?.status === 'fulfilled') {
      cleanup.indisponibilidadeIds.push(persisted.value.id);
    }

    const { data: rows, error } = await serviceClient
      .from('indisponibilidade_capacidade')
      .select('horas')
      .eq('colaborador_id', collaborator.id)
      .eq('data', data);
    if (error) throw error;

    expect(rows).toHaveLength(1);
    expect(Number(rows?.[0]?.horas)).toBe(5);
  });

  it('zera a sequência quando o mês imediatamente anterior não está sobrecarregado', async () => {
    const januaryStart = isoDate(marketingYear, 1, 1);
    const januaryEnd = isoDate(marketingYear, 1, 31);
    const marchStart = isoDate(marketingYear, 3, 1);
    const marchEnd = isoDate(marketingYear, 3, 31);
    const januaryBaselineReport = await gerarRelatorioCapacidade(
      januaryStart,
      januaryEnd,
      { client: serviceClient },
    );
    const januaryBaseline = januaryBaselineReport.find((row) => row.area === 'marketing');

    const collaborator = await criarColaboradorCapacidade({
      nome: 'Marketing Capacity Integration',
      area: 'marketing',
      jornada_semanal_horas: 40,
      vigencia_inicio: marchStart,
    }, { client: serviceClient });
    cleanup.colaboradorIds.push(collaborator.id);

    const activityType = await criarTipoAtividadeCapacidade({
      area: 'marketing',
      nome: `Campanha integração ${Date.now()}`,
      esforco_padrao_horas: 1,
    }, { client: serviceClient });
    cleanup.tipoIds.push(activityType.id);

    for (const data of [isoDate(marketingYear, 1, 15), isoDate(marketingYear, 3, 15)]) {
      const item = await criarItemCargaCapacidade({
        tipo_atividade_id: activityType.id,
        data,
        quantidade: 10_000,
      }, { client: serviceClient });
      cleanup.itemIds.push(item.id);
    }

    const report = await gerarRelatorioCapacidade(
      marchStart,
      marchEnd,
      { client: serviceClient },
    );
    const marketing = report.find((row) => row.area === 'marketing');

    const januaryReport = await gerarRelatorioCapacidade(
      januaryStart,
      januaryEnd,
      { client: serviceClient },
    );
    const januaryMarketing = januaryReport.find((row) => row.area === 'marketing');

    expect(januaryMarketing!.capacidade_disponivel - (januaryBaseline?.capacidade_disponivel ?? 0))
      .toBe(0);
    expect(januaryMarketing?.ocupacao_percentual).toBeNull();
    expect(marketing?.faixa).toBe('sobrecarga');
    expect(marketing?.meses_sobrecarga_consecutivos).toBe(1);
    expect(marketing?.avaliar_contratacao).toBe(false);
  });
});
