import type { KnowledgeClient, KnowledgeSearchQuery, KnowledgeSearchResult } from './types.ts';

const FILTER_KEYS = new Set([
  'category_code', 'sensitivity', 'published_from', 'published_to', 'entity_id',
  'fact_code', 'validation_status', 'entity_label', 'entity_key', 'observed_from',
  'observed_to', 'period_start_from', 'period_end_to', 'include_historical',
]);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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
  const { data, error } = await client.rpc('search_knowledge', {
    p_query: query.query ?? '', p_mode: query.mode ?? 'hybrid', p_filters: sanitizeFilters(query.filters),
    p_current_only: query.currentOnly ?? true, p_limit: assertSafeLimit(query.limit), p_cursor: query.cursor ?? null,
    p_query_embedding: query.embedding ? `[${query.embedding.join(',')}]` : null,
  });
  if (error) throw error;
  return (data ?? []) as KnowledgeSearchResult[];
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
