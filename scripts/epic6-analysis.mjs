#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { buildCatalogDigest, buildDecisionAnalysis, buildDecisionScenario, listActiveDecisionIndicators, listDecisionFacts, parseDecisionFact, persistDecisionScenario, publishDecisionAnalysis, recordDecision } from '../packages/knowledge/src/decision-intelligence.ts';

const args = process.argv.slice(2);
const flag = (name) => args.find((item) => item.startsWith(`--${name}=`))?.slice(name.length + 3);
const has = (name) => args.includes(`--${name}`);
const command = flag('command') ?? args.find((item) => !item.startsWith('--')) ?? 'report';
const periodStart = flag('period-start');
const periodEnd = flag('period-end');
const factsFile = flag('facts-file') ?? process.env.DECISION_FACTS_FILE;
const mode = has('publish') ? 'publish' : 'dry_run';
const indicatorCode = flag('indicator') ?? 'historical_invoice_revenue';

function print(report) {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}

async function fixtureFacts() {
  if (!factsFile) return [];
  const parsed = JSON.parse(await readFile(factsFile, 'utf8'));
  if (!Array.isArray(parsed)) throw new Error('decision_facts_file_must_be_array');
  return parsed.map(parseDecisionFact).filter((fact) => fact !== null);
}

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
const client = url && key ? createClient(url, key) : null;

if (mode === 'publish' && !client) throw new Error('publish_requires_SUPABASE_URL_and_SUPABASE_SERVICE_ROLE_KEY');

if (command === 'catalog') {
  if (!client) {
    print({ status: 'dry_run', definitions: buildDecisionAnalysis([]).definitions });
  } else {
    print({ status: 'ok', definitions: await listActiveDecisionIndicators(client) });
  }
} else if (command === 'resolve') {
  if (!client) {
    print({ status: 'dry_run', resolved: 0, candidates: 0, unresolved: 0, note: 'Conecte o CLI ao Supabase para consultar vínculos auditáveis.' });
  } else {
    const { data, error } = await client.schema('knowledge').from('document_entity_link').select('match_status');
    if (error) throw error;
    const counts = (data ?? []).reduce((result, row) => ({ ...result, [row.match_status]: (result[row.match_status] ?? 0) + 1 }), {});
    print({ status: 'ok', resolved: counts.confirmed ?? 0, candidates: counts.candidate ?? 0, unresolved: counts.rejected ?? 0 });
  }
} else if (command === 'scenario') {
  const baselineValue = flag('baseline') === undefined ? null : Number(flag('baseline'));
  if (baselineValue !== null && !Number.isFinite(baselineValue)) throw new Error('scenario_baseline_must_be_number');
  const multiplier = flag('multiplier') === undefined ? 1 : Number(flag('multiplier'));
  const additive = flag('additive') === undefined ? 0 : Number(flag('additive'));
  if (!Number.isFinite(multiplier) || !Number.isFinite(additive)) throw new Error('scenario_assumptions_must_be_number');
  const scenario = buildDecisionScenario({ id: flag('id') ?? (mode === 'publish' ? randomUUID() : 'scenario-dry-run'), name: flag('name') ?? 'Cenário local', indicatorCode, baselineRunId: flag('baseline-run-id'), baselineValue, assumptions: { multiplier, additive }, confidence: Number(flag('confidence') ?? 0) });
  const persisted = mode === 'publish' ? await persistDecisionScenario(client, scenario) : null;
  print({ status: mode === 'publish' ? 'completed' : 'dry_run', scenario: persisted ?? scenario });
} else if (command === 'decision') {
  if (!client) throw new Error('decision_requires_SUPABASE_URL_and_SUPABASE_SERVICE_ROLE_KEY');
  const insightId = flag('insight-id');
  const decision = flag('decision');
  if (!insightId || !decision) throw new Error('decision_requires_insight_id_and_decision');
  const result = await recordDecision(client, { insightId, decision, expectedOutcome: flag('expected-outcome'), dueDate: flag('due-date') });
  print({ status: 'completed', decision: result });
} else {
  let facts;
  if (factsFile) facts = await fixtureFacts();
  else if (client) facts = await listDecisionFacts(client, { periodStart, periodEnd });
  else facts = [];
  const result = mode === 'publish' ? await publishDecisionAnalysis(client, { periodStart, periodEnd, facts }) : { runId: null, analysis: buildDecisionAnalysis(facts) };
  const { analysis } = result;
  const payload = {
    status: mode === 'publish' ? 'completed' : 'dry_run',
    command,
    runId: result.runId,
    replayed: result.replayed ?? false,
    factsConsidered: analysis.factsConsidered,
    validatedFacts: analysis.validatedFacts,
    dataQuality: analysis.dataQuality,
    catalogDigest: buildCatalogDigest(analysis.definitions),
    snapshots: analysis.snapshots,
    trends: analysis.trends,
    alerts: analysis.alerts,
    insights: analysis.insights,
  };
  if (command === 'trend') print({ ...payload, snapshots: undefined, alerts: undefined, insights: undefined });
  else if (command === 'alert') print({ ...payload, snapshots: undefined, trends: undefined, insights: undefined });
  else print(payload);
}
