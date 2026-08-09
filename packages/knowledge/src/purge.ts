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

export async function executeDocumentPurge(client: Client, requestId: string, documentId: string) {
  const { data: purgeRequest, error: requestError } = await client.schema('private_ingestion').from('purge_request')
    .select('id,target_type,target_id,status,requested_by,approved_by').eq('id', requestId).single();
  if (requestError) throw requestError;
  if (purgeRequest.target_type !== 'document' || purgeRequest.target_id !== documentId || !['approved', 'executing', 'completed'].includes(purgeRequest.status) || (purgeRequest.requested_by && purgeRequest.requested_by === purgeRequest.approved_by)) {
    throw new Error('purge_request_not_approved_for_document');
  }
  if (purgeRequest.status === 'completed') return { request: purgeRequest, document: null };
  let payload: { storage_object_paths?: unknown } = {};
  if (purgeRequest.status === 'approved') {
    const prepared = await client.schema('private_ingestion').rpc('prepare_purge_target', { p_request_id: requestId });
    if (prepared.error) throw prepared.error;
    payload = (prepared.data ?? {}) as { storage_object_paths?: unknown };
  } else {
    const versions = await client.schema('knowledge').from('knowledge_document_version').select('source_version_id').eq('document_id', documentId);
    if (versions.error) throw versions.error;
    const sourceIds = (versions.data ?? []).map((row) => row.source_version_id);
    const sources = sourceIds.length ? await client.schema('private_ingestion').from('source_file_version').select('storage_object_path').in('id', sourceIds) : { data: [], error: null };
    if (sources.error) throw sources.error;
    payload.storage_object_paths = (sources.data ?? []).map((row) => row.storage_object_path).filter(Boolean);
  }
  const paths = Array.isArray(payload.storage_object_paths) ? payload.storage_object_paths.filter((value): value is string => typeof value === 'string' && value.length > 0) : [];
  if (paths.length > 0) {
    const removed = await client.storage.from('knowledge-originals-private').remove(paths);
    if (removed.error) throw removed.error;
  }
  const runDigest = digest({ requestId, documentId, paths });
  const finalized = await client.schema('private_ingestion').rpc('finalize_purge_target', {
    p_request_id: requestId, p_result_digest: runDigest, p_storage_removed: true, p_storage_object_count: paths.length,
  });
  if (finalized.error) throw finalized.error;
  return { request: finalized.data, document: null };
}

/** Execute any approved purge target. Re-running a completed request is safe. */
export async function executePurge(client: Client, requestId: string) {
  const { data: request, error } = await client.schema('private_ingestion').from('purge_request')
    .select('id,target_type,target_id,status,requested_by,approved_by').eq('id', requestId).single();
  if (error) throw error;
  if (request.requested_by && request.requested_by === request.approved_by) throw new Error('purge_self_approval_forbidden');
  if (request.status === 'completed') return { request, affectedCounts: {} };
  if (!['approved', 'executing'].includes(request.status)) throw new Error('purge_request_not_approved');
  if (request.target_type === 'document') return executeDocumentPurge(client, requestId, request.target_id);
  let payload: { storage_object_paths?: unknown; affected_counts?: Record<string, number> } = {};
  if (request.status === 'approved') {
    const prepared = await client.schema('private_ingestion').rpc('prepare_purge_target', { p_request_id: requestId });
    if (prepared.error) throw prepared.error;
    payload = (prepared.data ?? {}) as { storage_object_paths?: unknown; affected_counts?: Record<string, number> };
  } else {
    const source = request.target_type === 'storage_object'
      ? await client.schema('private_ingestion').from('source_file_version').select('storage_object_path').eq('id', request.target_id)
      : { data: [], error: null };
    if (source.error) throw source.error;
    payload.storage_object_paths = (source.data ?? []).map((row) => row.storage_object_path).filter(Boolean);
  }
  const paths = Array.isArray(payload.storage_object_paths) ? payload.storage_object_paths.filter((value): value is string => typeof value === 'string' && value.length > 0) : [];
  if (paths.length > 0) {
    const removed = await client.storage.from('knowledge-originals-private').remove(paths);
    if (removed.error) throw removed.error;
  }
  const runDigest = digest({ requestId, targetType: request.target_type, targetId: request.target_id, paths });
  const finalized = await client.schema('private_ingestion').rpc('finalize_purge_target', {
    p_request_id: requestId, p_result_digest: runDigest, p_storage_removed: true, p_storage_object_count: paths.length,
  });
  if (finalized.error) throw finalized.error;
  return { request: finalized.data, affectedCounts: payload.affected_counts ?? {} };
}
