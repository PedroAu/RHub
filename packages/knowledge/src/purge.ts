import type { SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';

type Client = SupabaseClient;

function digest(value: unknown): string { return createHash('sha256').update(JSON.stringify(value)).digest('hex'); }

export async function requestPurge(client: Client, input: { targetType: 'document' | 'version' | 'fact' | 'chunk' | 'storage_object'; targetId: string; reasonCode: string; requestedBy?: string }) {
  const { data, error } = await client.schema('private_ingestion').from('purge_request').insert({ target_type: input.targetType, target_id: input.targetId, reason_code: input.reasonCode.slice(0, 120), requested_by: input.requestedBy ?? null }).select().single();
  if (error) throw error;
  return data;
}

export async function executeDocumentPurge(client: Client, requestId: string, documentId: string) {
  const { data: document, error: documentError } = await client.schema('knowledge').from('knowledge_document').select('id,current_version_id').eq('id', documentId).single();
  if (documentError) throw documentError;
  await client.schema('private_ingestion').from('purge_request').update({ status: 'executing' }).eq('id', requestId);
  const { data: versions, error: versionsError } = await client.schema('knowledge').from('knowledge_document_version').select('id,source_version_id').eq('document_id', documentId);
  if (versionsError) throw versionsError;
  const versionIds = (versions ?? []).map((version) => version.id);
  if (versionIds.length > 0) {
    await client.schema('knowledge').from('knowledge_chunk').update({ status: 'purged', text: '[conteúdo expurgado]' }).in('document_version_id', versionIds);
    await client.schema('knowledge').from('knowledge_document_version').update({ normalized_text: null, publication_status: 'invalid', is_current: false }).in('id', versionIds);
    await client.schema('warehouse').from('fact_record').update({ validation_status: 'rejected', sensitivity: 'quarantined', value_kind: 'text', text_value: '[conteúdo expurgado]', numeric_value: null, date_value: null, boolean_value: null, json_value: null }).in('document_version_id', versionIds);
  }
  await client.schema('knowledge').from('knowledge_document').update({ deleted_at: new Date().toISOString(), current_version_id: null }).eq('id', documentId);
  const runDigest = digest({ requestId, documentId, versionIds });
  await client.schema('private_ingestion').from('purge_event').insert({ request_id: requestId, target_type: 'document', target_id: documentId, action: 'deleted_content', affected_counts: { versions: versionIds.length }, run_digest: runDigest });
  const { data: completed, error: completeError } = await client.schema('private_ingestion').from('purge_request').update({ status: 'completed', completed_at: new Date().toISOString(), result_digest: runDigest }).eq('id', requestId).select().single();
  if (completeError) throw completeError;
  return { request: completed, document };
}
