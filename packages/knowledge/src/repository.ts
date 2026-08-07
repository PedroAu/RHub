import type { KnowledgeClient, KnowledgeSearchQuery, KnowledgeSearchResult } from './types.ts';

function assertSafeLimit(limit = 20): number {
  if (!Number.isFinite(limit)) return 20;
  return Math.min(Math.max(Math.trunc(limit), 1), 100);
}

export async function searchKnowledge(client: KnowledgeClient, query: KnowledgeSearchQuery): Promise<KnowledgeSearchResult[]> {
  const { data, error } = await client.rpc('search_knowledge', {
    p_query: query.query ?? '', p_mode: query.mode ?? 'hybrid', p_filters: query.filters ?? {},
    p_current_only: query.currentOnly ?? true, p_limit: assertSafeLimit(query.limit), p_cursor: query.cursor ?? null,
    p_query_embedding: query.embedding ? `[${query.embedding.join(',')}]` : null,
  });
  if (error) throw error;
  return (data ?? []) as KnowledgeSearchResult[];
}

export async function searchFacts(client: KnowledgeClient, filters: Record<string, string | undefined> = {}, limit = 50) {
  const { data, error } = await client.rpc('search_warehouse_facts', { p_filters: filters, p_limit: assertSafeLimit(limit), p_cursor: null });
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
