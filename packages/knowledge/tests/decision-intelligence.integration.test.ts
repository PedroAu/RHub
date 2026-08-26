import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DECISION_INDICATORS,
  publishDecisionAnalysis,
  recordDecision,
  recordScenario,
  buildDecisionScenario,
  type DecisionFact,
} from '../src/decision-intelligence.ts';

const enabled = process.env.EPIC6_INTEGRATION === '1';
const describeIntegration = enabled ? describe : describe.skip;

function client(): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('decision_integration_requires_supabase');
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

const baseFact = (id: string, periodStart: string, value: number): DecisionFact => ({
  id,
  factCode: 'net_amount',
  categoryCode: 'nfe_xml',
  valueKind: 'numeric',
  numericValue: value,
  dateValue: null,
  confidence: 0.95,
  validationStatus: 'validated',
  sensitivity: 'internal',
  entityLabel: 'Cliente fixture',
  entityKey: 'fixture-client',
  observedAt: null,
  periodStart,
  periodEnd: periodStart,
  documentId: '00000000-0000-0000-0000-000000000001',
  documentVersionId: '00000000-0000-0000-0000-000000000002',
  sourcePath: `fixture/${id}.xml`,
  pageStart: 1,
  pageEnd: 1,
  createdAt: '2026-08-25T00:00:00.000Z',
});

describeIntegration('decision intelligence Supabase contract', () => {
  it('publishes a deterministic run, alerts, scenario and human decision without touching operational tables', async () => {
    const service = client();
    const facts = [baseFact('di-fixture-1', '2025-01-15', 100), baseFact('di-fixture-2', '2025-02-15', 200)];
    const result = await publishDecisionAnalysis(service, { facts, definitions: [DEFAULT_DECISION_INDICATORS[0]] });
    expect(result.runId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(result.analysis.snapshots).toHaveLength(2);
    expect(result.analysis.alerts[0]?.status).toBe('open');

    const replay = await publishDecisionAnalysis(service, { facts, definitions: [DEFAULT_DECISION_INDICATORS[0]] });
    expect(replay.runId).toBe(result.runId);
    expect(replay.replayed).toBe(true);

    const { data: alertRows, error: alertError } = await service.schema('analytics').from('alert').select('id').eq('run_id', result.runId);
    expect(alertError).toBeNull();
    expect(alertRows).toHaveLength(1);

    const scenario = buildDecisionScenario({ id: crypto.randomUUID(), name: 'Fixture +20%', baselineRunId: result.runId, indicatorCode: DEFAULT_DECISION_INDICATORS[0].code, baselineValue: 200, assumptions: { multiplier: 1.2 }, confidence: 0.8 });
    const storedScenario = await recordScenario(service, { scenario });
    expect(storedScenario.indicator_code).toBe(DEFAULT_DECISION_INDICATORS[0].code);

    const { data: insight } = await service.schema('analytics').from('insight').select('id').eq('run_id', result.runId).limit(1).maybeSingle();
    expect(insight?.id).toBeTruthy();
    const decision = await recordDecision(service, { insightId: insight!.id, decision: 'Investigar a origem do crescimento', expectedOutcome: 'Confirmar recorrência', createdBy: null });
    expect(decision.decision).toContain('Investigar');
  });

  it('does not expose the analytics catalog to anon', async () => {
    const url = process.env.SUPABASE_URL;
    const anonKey = process.env.SUPABASE_ANON_KEY;
    if (!url || !anonKey) throw new Error('decision_integration_requires_anon');
    const anon = createClient(url, anonKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data, error } = await anon.schema('analytics').from('indicator_definition').select('code');
    // The analytics schema is intentionally not exposed to anon. Depending on
    // PostgREST version this is surfaced as an empty result or a schema-level
    // permission error; both prove that no catalog rows are reachable.
    expect(data ?? []).toEqual([]);
    if (error) expect(error.code).toBe('42501');
  });
});
