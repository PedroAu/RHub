import type { SupabaseClient } from '@supabase/supabase-js';
import { FIRST_WAVE_CATEGORIES, SECOND_WAVE_CATEGORIES } from './types.ts';

type Client = SupabaseClient;

export interface PilotReport {
  reportVersion: '1.0.0';
  generatedAt: string;
  runId: string;
  run: Record<string, unknown>;
  coverage: Record<string, { eligible: number; quarantined: number; excluded: number }>;
  extraction: Record<string, number>;
  facts: Record<string, number>;
  artifacts: { documents: number; chunks: number; embeddings: number; activeModels: number };
  quota: unknown[];
  verificationQuestions: string[];
  decision: 'pending_po_review';
}

async function count(client: Client, schema: string, table: string, filters: Array<[string, string]> = []): Promise<number> {
  let query = client.schema(schema).from(table).select('*', { count: 'exact', head: true });
  for (const [column, value] of filters) query = query.eq(column, value);
  const { count: total, error } = await query;
  if (error) throw error;
  return total ?? 0;
}

async function countFactsForRun(client: Client, runId: string, status: string): Promise<number> {
  const attempts = await client.schema('private_ingestion').from('extraction_attempt').select('id').eq('run_id', runId);
  if (attempts.error) throw attempts.error;
  const attemptIds = (attempts.data ?? []).map((attempt) => attempt.id);
  if (attemptIds.length === 0) return 0;
  const query = client.schema('warehouse').from('fact_record')
    .select('id', { count: 'exact', head: true })
    .in('extraction_attempt_id', attemptIds)
    .eq('validation_status', status);
  const { count: total, error } = await query;
  if (error) throw error;
  return total ?? 0;
}

export async function buildPilotReport(client: Client, runId: string, verificationQuestions: string[] = []): Promise<PilotReport> {
  const runResponse = await client.schema('private_ingestion').from('ingestion_run').select('*').eq('id', runId).single();
  if (runResponse.error) throw runResponse.error;
  const quotaResponse = await client.schema('private_ingestion').from('quota_snapshot').select('measured_at,db_bytes_used,storage_bytes_used,estimated_db_delta,estimated_storage_delta,guard_ratio,decision').eq('run_id', runId).order('measured_at', { ascending: false });
  if (quotaResponse.error) throw quotaResponse.error;

  const categories = [...FIRST_WAVE_CATEGORIES, ...SECOND_WAVE_CATEGORIES];
  const counters = (runResponse.data.counters ?? {}) as Record<string, unknown>;
  const coverage: PilotReport['coverage'] = {};
  for (const category of categories) {
    coverage[category] = {
      eligible: Number(counters[`eligible:${category}`] ?? 0),
      quarantined: Number(counters[`quarantined:${category}`] ?? 0),
      excluded: Number(counters[`excluded:${category}`] ?? 0),
    };
  }
  const extraction: Record<string, number> = {};
  for (const status of ['succeeded', 'needs_ocr', 'unsupported', 'failed', 'quarantined']) {
    extraction[status] = await count(client, 'private_ingestion', 'extraction_attempt', [['run_id', runId], ['status', status]]);
  }
  const facts: Record<string, number> = {};
  for (const status of ['pending', 'validated', 'rejected']) facts[status] = await countFactsForRun(client, runId, status);
  return {
    reportVersion: '1.0.0', generatedAt: new Date().toISOString(), runId,
    run: {
      id: runResponse.data.id, status: runResponse.data.status, mode: runResponse.data.mode,
      source_roots: runResponse.data.source_roots, counters: runResponse.data.counters,
      bytes_scanned: runResponse.data.bytes_scanned, bytes_published: runResponse.data.bytes_published,
      error_summary: runResponse.data.error_summary, parent_run_id: runResponse.data.parent_run_id,
    },
    coverage, extraction, facts,
    artifacts: {
      documents: await count(client, 'knowledge', 'knowledge_document'),
      chunks: await count(client, 'knowledge', 'knowledge_chunk'),
      embeddings: await count(client, 'knowledge', 'chunk_embedding'),
      activeModels: await count(client, 'knowledge', 'embedding_model', [['active', 'true']]),
    },
    quota: quotaResponse.data ?? [],
    verificationQuestions: verificationQuestions.map((question) => question.trim().slice(0, 240)).filter(Boolean).slice(0, 20),
    decision: 'pending_po_review',
  };
}
