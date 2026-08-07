import type { SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';

type Client = SupabaseClient;

function digest(value: unknown): string { return createHash('sha256').update(JSON.stringify(value)).digest('hex'); }

export async function requestPurge(client: Client, input: { targetType: 'document' | 'version' | 'fact' | 'chunk' | 'storage_object'; targetId: string; reasonCode: string; requestedBy?: string }) {
  const { data, error } = await client.schema('private_ingestion').from('purge_request').insert({ target_type: input.targetType, target_id: input.targetId, reason_code: input.reasonCode.slice(0, 120), requested_by: input.requestedBy ?? null }).select().single();
  if (error) throw error;
  return data;
}

export async function approvePurge(client: Client, requestId: string, approvedBy: string) {
  const { data: request, error: requestError } = await client.schema('private_ingestion').from('purge_request')
    .select('requested_by').eq('id', requestId).eq('status', 'requested').single();
  if (requestError) throw requestError;
  if (request.requested_by && request.requested_by === approvedBy) throw new Error('purge_self_approval_forbidden');
  const { data, error } = await client.schema('private_ingestion').from('purge_request')
    .update({ status: 'approved', approved_by: approvedBy, approved_at: new Date().toISOString() })
    .eq('id', requestId).eq('status', 'requested').select().single();
  if (error) throw error;
  return data;
}

function assertResponse(response: { error: unknown }): void {
  if (response.error) throw response.error;
}

export async function executeDocumentPurge(client: Client, requestId: string, documentId: string) {
  const { data: purgeRequest, error: requestError } = await client.schema('private_ingestion').from('purge_request')
    .select('id,target_type,target_id,status,requested_by,approved_by').eq('id', requestId).single();
  if (requestError) throw requestError;
  if (purgeRequest.target_type !== 'document' || purgeRequest.target_id !== documentId || purgeRequest.status !== 'approved' || (purgeRequest.requested_by && purgeRequest.requested_by === purgeRequest.approved_by)) {
    throw new Error('purge_request_not_approved_for_document');
  }
  const { data: document, error: documentError } = await client.schema('knowledge').from('knowledge_document').select('id,current_version_id').eq('id', documentId).single();
  if (documentError) throw documentError;
  const executingResponse = await client.schema('private_ingestion').from('purge_request').update({ status: 'executing' }).eq('id', requestId).eq('status', 'approved').select('id').single();
  if (executingResponse.error) throw executingResponse.error;
  const { data: versions, error: versionsError } = await client.schema('knowledge').from('knowledge_document_version').select('id,source_version_id').eq('document_id', documentId);
  if (versionsError) throw versionsError;
  const versionIds = (versions ?? []).map((version) => version.id);
  let chunkCount = 0;
  let factCount = 0;
  if (versionIds.length > 0) {
    const chunkRows = await client.schema('knowledge').from('knowledge_chunk').select('id').in('document_version_id', versionIds);
    if (chunkRows.error) throw chunkRows.error;
    chunkCount = chunkRows.data?.length ?? 0;
    const chunkIds = (chunkRows.data ?? []).map((row) => row.id);
    if (chunkIds.length > 0) {
      const embeddingsResponse = await client.schema('knowledge').from('chunk_embedding').delete().in('chunk_id', chunkIds);
      assertResponse(embeddingsResponse);
    }
    const chunksResponse = await client.schema('knowledge').from('knowledge_chunk').update({ status: 'purged', text: '[conteúdo expurgado]' }).in('document_version_id', versionIds);
    assertResponse(chunksResponse);
    const versionsResponse = await client.schema('knowledge').from('knowledge_document_version').update({ normalized_text: null, publication_status: 'invalid', is_current: false }).in('id', versionIds);
    assertResponse(versionsResponse);
    const factRows = await client.schema('warehouse').from('fact_record').select('id').in('document_version_id', versionIds);
    if (factRows.error) throw factRows.error;
    factCount = factRows.data?.length ?? 0;
    const factsResponse = await client.schema('warehouse').from('fact_record').update({ validation_status: 'rejected', sensitivity: 'quarantined', value_kind: 'text', text_value: '[conteúdo expurgado]', numeric_value: null, date_value: null, boolean_value: null, json_value: null }).in('document_version_id', versionIds);
    assertResponse(factsResponse);
  }
  const documentResponse = await client.schema('knowledge').from('knowledge_document').update({ deleted_at: new Date().toISOString(), current_version_id: null }).eq('id', documentId);
  assertResponse(documentResponse);
  const runDigest = digest({ requestId, documentId, versionIds });
  const eventResponse = await client.schema('private_ingestion').from('purge_event').insert({ request_id: requestId, target_type: 'document', target_id: documentId, action: 'deleted_content', affected_counts: { versions: versionIds.length, chunks: chunkCount, facts: factCount }, run_digest: runDigest });
  assertResponse(eventResponse);
  const { data: completed, error: completeError } = await client.schema('private_ingestion').from('purge_request').update({ status: 'completed', completed_at: new Date().toISOString(), result_digest: runDigest }).eq('id', requestId).select().single();
  if (completeError) throw completeError;
  return { request: completed, document };
}
