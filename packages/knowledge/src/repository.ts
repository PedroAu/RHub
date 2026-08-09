import type { KnowledgeClient, KnowledgeSearchQuery, KnowledgeSearchResult } from './types.ts';

const FILTER_KEYS = new Set([
  'category_code', 'sensitivity', 'published_from', 'published_to', 'entity_id',
  'fact_code', 'validation_status', 'entity_label', 'entity_key', 'observed_from',
  'observed_to', 'period_start_from', 'period_end_to', 'include_historical',
]);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface KnowledgeSearchCursor {
  publishedAt: string;
  chunkId: string;
  textScore: number;
  semanticScore: number;
}

export function encodeSearchCursor(cursor: KnowledgeSearchCursor): string {
  return Buffer.from(JSON.stringify(cursor), 'utf8').toString('base64url');
}

export function cursorForResult(result: KnowledgeSearchResult): string {
  return encodeSearchCursor({ publishedAt: result.published_at, chunkId: result.chunk_id, textScore: score(result.text_score), semanticScore: score(result.semantic_score) });
}

export function decodeSearchCursor(cursor?: string | null): KnowledgeSearchCursor | null {
  if (!cursor) return null;
  try {
    const value = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as KnowledgeSearchCursor;
    if (typeof value.publishedAt !== 'string' || typeof value.chunkId !== 'string') return null;
    return value;
  } catch { return null; }
}

function score(value: number | null): number { return value ?? 0; }

function compareResults(a: KnowledgeSearchResult, b: KnowledgeSearchResult, mode: KnowledgeSearchQuery['mode']): number {
  if (mode === 'text') return score(b.text_score) - score(a.text_score) || Date.parse(b.published_at) - Date.parse(a.published_at) || b.chunk_id.localeCompare(a.chunk_id);
  if (mode === 'semantic') return score(b.semantic_score) - score(a.semantic_score) || Date.parse(b.published_at) - Date.parse(a.published_at) || b.chunk_id.localeCompare(a.chunk_id);
  return score(b.semantic_score) - score(a.semantic_score) || score(b.text_score) - score(a.text_score) || Date.parse(b.published_at) - Date.parse(a.published_at) || b.chunk_id.localeCompare(a.chunk_id);
}

export function rankKnowledgeResults(rows: KnowledgeSearchResult[], mode: KnowledgeSearchQuery['mode'] = 'hybrid'): KnowledgeSearchResult[] {
  return [...rows].sort((a, b) => compareResults(a, b, mode));
}

function isAfterCursor(row: KnowledgeSearchResult, cursor: KnowledgeSearchCursor, mode: KnowledgeSearchQuery['mode']): boolean {
  return compareResults(row, { ...row, published_at: cursor.publishedAt, chunk_id: cursor.chunkId, text_score: cursor.textScore, semantic_score: cursor.semanticScore }, mode) > 0;
}

function assertSafeLimit(limit = 20): number {
  if (!Number.isFinite(limit)) return 20;
  return Math.min(Math.max(Math.trunc(limit), 1), 100);
}

export function sanitizeFilters(filters: Record<string, string | undefined> = {}): Record<string, string> {
  const safe: Record<string, string> = {};
  for (const [key, rawValue] of Object.entries(filters)) {
    if (!FILTER_KEYS.has(key) || typeof rawValue !== 'string') continue;
    const value = rawValue.trim().slice(0, 200);
    if (!value) continue;
    if ((key.endsWith('_from') || key.endsWith('_to') || key === 'published_from' || key === 'published_to') && !ISO_DATE.test(value)) continue;
    if (key === 'entity_id' && !UUID.test(value)) continue;
    if (key === 'include_historical' && value !== 'true') continue;
    safe[key] = value;
  }
  return safe;
}

export async function searchKnowledge(client: KnowledgeClient, query: KnowledgeSearchQuery): Promise<KnowledgeSearchResult[]> {
  const mode = query.mode ?? 'hybrid';
  const cursor = decodeSearchCursor(query.cursor);
  const { data, error } = await client.rpc('search_knowledge', {
    p_query: query.query ?? '', p_mode: mode, p_filters: sanitizeFilters(query.filters),
    p_current_only: query.currentOnly ?? true,
    // Fetch a full bounded window when using a composite cursor so rows tied
    // on published_at are not dropped by the legacy timestamp RPC contract.
    p_limit: cursor ? 100 : assertSafeLimit(query.limit), p_cursor: cursor ? null : query.cursor ?? null,
    p_query_embedding: query.embedding ? `[${query.embedding.join(',')}]` : null,
  });
  if (error) throw error;
  let rows = rankKnowledgeResults((data ?? []) as KnowledgeSearchResult[], mode);
  if (cursor) rows = rows.filter((row) => isAfterCursor(row, cursor, mode));
  return rows.slice(0, assertSafeLimit(query.limit));
}

export async function searchFacts(client: KnowledgeClient, filters: Record<string, string | undefined> = {}, limit = 50) {
  const { data, error } = await client.rpc('search_warehouse_facts', { p_filters: sanitizeFilters(filters), p_limit: assertSafeLimit(limit), p_cursor: null });
  if (error) throw error;
  return data ?? [];
}

export async function getKnowledgeDocument(client: KnowledgeClient, documentId: string, versionId?: string) {
  const { data, error } = await client.rpc('get_knowledge_document', { p_document_id: documentId, p_version_id: versionId ?? null });
  if (error) throw error;
  return data;
}

export async function validateWarehouseFact(client: KnowledgeClient, factId: string, status: 'validated' | 'rejected', note?: string) {
  const { data, error } = await client.rpc('validate_warehouse_fact', { p_fact_id: factId, p_new_status: status, p_note: note ?? null });
  if (error) throw error;
  return data;
}
