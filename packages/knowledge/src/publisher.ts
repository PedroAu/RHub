import type { SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'node:crypto';
import { chunkText } from './chunking.ts';
import { extractFacts, factDedupeKey } from './facts.ts';
import { extractFile } from './extraction.ts';
import { buildSanitizedCounters, scanAndClassify, selectCurrentVersion, sha256File } from './ingestion.ts';
import { decideQuota, type QuotaMeasurement } from './quota.ts';
import type { ClassifiedFile, EmbeddingProvider, SourceRootKey } from './types.ts';

type Epic6Client = SupabaseClient;

export interface IngestionOptions {
  roots: Record<SourceRootKey, string>;
  mode?: 'dry_run' | 'publish';
  pipelineVersion?: string;
  extractorManifest?: Record<string, string>;
  parentRunId?: string;
  embeddingProvider?: EmbeddingProvider;
  quota?: Omit<QuotaMeasurement, 'estimatedDbDelta' | 'estimatedStorageDelta'> & Partial<Pick<QuotaMeasurement, 'estimatedDbDelta' | 'estimatedStorageDelta'>>;
}

export interface IngestionReport {
  runId: string | null;
  mode: 'dry_run' | 'publish';
  status: 'dry_run' | 'completed' | 'completed_with_errors' | 'paused' | 'quota_blocked' | 'failed';
  filesScanned: number;
  eligible: number;
  quarantined: number;
  excluded: number;
  extracted: number;
  failed: number;
  needsOcr: number;
  unsupported: number;
  ambiguous: number;
  replayed: number;
  factsPublished: number;
  chunksPublished: number;
  bytesScanned: number;
  bytesPublished: number;
  errors: string[];
}

function errorCode(error: unknown): string {
  if (error instanceof Error) return error.message.slice(0, 160);
  if (typeof error === 'object' && error !== null && 'message' in error) return String((error as { message?: unknown }).message).slice(0, 160);
  return 'unknown_error';
}

async function insertOrGet(client: Epic6Client, schema: string, table: string, payload: Record<string, unknown>, onConflict: string) {
  const { data, error } = await client.schema(schema).from(table).upsert(payload, { onConflict, ignoreDuplicates: false }).select().single();
  if (error) throw error;
  return data as Record<string, any>;
}

function assertDb(error: unknown): void {
  if (error) throw error;
}

type PublishResult = { facts: number; chunks: number; bytes: number; extractionStatus: string | null; errorCode?: string | null };

async function ensureEmbeddingModel(client: Epic6Client, provider: EmbeddingProvider) {
  const active = provider.modelName === 'intfloat/multilingual-e5-small';
  if (active) {
    const deactivate = await client.schema('knowledge').from('embedding_model').update({ active: false })
      .eq('model_name', provider.modelName).eq('dimension', 384).neq('model_revision', provider.modelRevision).eq('active', true);
    assertDb(deactivate.error);
  }
  return insertOrGet(client, 'knowledge', 'embedding_model', {
    model_name: provider.modelName, model_revision: provider.modelRevision,
    execution_location: 'local', dimension: 384, distance_metric: 'cosine', normalized: true, active,
  }, 'model_name,model_revision,dimension');
}

async function persistEmbedding(client: Epic6Client, chunkId: string, provider: EmbeddingProvider, model: Record<string, any>, text: string): Promise<void> {
  const [embedding] = await provider.embed([text]);
  if (embedding.length !== provider.dimension || embedding.length !== 384 || embedding.some((value) => !Number.isFinite(value))) throw new Error('embedding_dimension_must_be_384');
  const vectorDigest = createHash('sha256').update(Buffer.from(new Float32Array(embedding).buffer)).digest('hex');
  await insertOrGet(client, 'knowledge', 'chunk_embedding', { chunk_id: chunkId, model_id: model.id, embedding: `[${embedding.join(',')}]`, vector_digest: vectorDigest }, 'chunk_id,model_id');
}

async function backfillEmbeddings(client: Epic6Client, documentVersionId: string, provider: EmbeddingProvider): Promise<void> {
  const model = await ensureEmbeddingModel(client, provider);
  const chunksResponse = await client.schema('knowledge').from('knowledge_chunk').select('id,text').eq('document_version_id', documentVersionId).eq('status', 'ready').order('ordinal', { ascending: true });
  assertDb(chunksResponse.error);
  for (const chunk of chunksResponse.data ?? []) {
    const existing = await client.schema('knowledge').from('chunk_embedding').select('id').eq('chunk_id', chunk.id).eq('model_id', model.id).maybeSingle();
    assertDb(existing.error);
    if (!existing.data) await persistEmbedding(client, chunk.id, provider, model, chunk.text);
  }
}

async function publishOne(client: Epic6Client, runId: string, file: ClassifiedFile, options: IngestionOptions): Promise<PublishResult> {
  const sourceFile = await insertOrGet(client, 'private_ingestion', 'source_file', {
    root_key: file.rootKey, relative_path: file.relativePath, path_display: file.pathDisplay,
    category_code: file.categoryCode, classification_status: file.classificationStatus, quarantine_reason: file.quarantineReason,
  }, 'root_key,relative_path');
  if (file.classificationStatus !== 'eligible' || !file.sha256) return { facts: 0, chunks: 0, bytes: 0, extractionStatus: null };

  const existingVersionResponse = await client.schema('private_ingestion').from('source_file_version')
    .select('id,source_file_id,sha256,size_bytes,mime_type,modified_at,discovered_at,version_rank,lifecycle_status,storage_state')
    .eq('source_file_id', sourceFile.id).eq('sha256', file.sha256).maybeSingle();
  assertDb(existingVersionResponse.error);
  const sourceVersion = existingVersionResponse.data ?? await insertOrGet(client, 'private_ingestion', 'source_file_version', {
    source_file_id: sourceFile.id, sha256: file.sha256, size_bytes: file.sizeBytes, mime_type: file.mimeType,
    modified_at: file.modifiedAt.toISOString(), discovered_at: new Date().toISOString(), version_rank: 0,
    lifecycle_status: 'candidate', storage_state: 'on_hd', quarantine_reason: null,
  }, 'source_file_id,sha256');

  // A relative path/category is the logical document identity across the
  // current and historical roots. Keep both source_file rows for provenance,
  // but select one winning version using the documented root precedence.
  const siblingFilesResponse = await client.schema('private_ingestion').from('source_file')
    .select('id,root_key').eq('relative_path', file.relativePath).eq('category_code', file.categoryCode);
  assertDb(siblingFilesResponse.error);
  const siblingFiles = siblingFilesResponse.data ?? [];
  const siblingIds = siblingFiles.map((sibling) => sibling.id);
  const rootBySourceFile = new Map(siblingFiles.map((sibling) => [sibling.id, sibling.root_key]));
  const versionsResponse = await client.schema('private_ingestion').from('source_file_version')
    .select('id,source_file_id,sha256,modified_at,discovered_at,lifecycle_status')
    .in('source_file_id', siblingIds);
  assertDb(versionsResponse.error);
  const candidates = (versionsResponse.data ?? []).map((version) => ({
    id: version.id,
    sourceFileId: version.source_file_id,
    rootKey: rootBySourceFile.get(version.source_file_id) ?? file.rootKey,
    sha256: version.sha256,
    modifiedAt: new Date(version.modified_at),
    discoveredAt: new Date(version.discovered_at),
    lifecycleStatus: version.lifecycle_status,
  }));
  const selected = selectCurrentVersion(candidates);
  if (!selected) {
    // Keep the previous current version searchable and leave the ambiguous
    // candidate for a later review instead of promoting an arbitrary file.
    return { facts: 0, chunks: 0, bytes: 0, extractionStatus: 'ambiguous' };
  }
  const previousCurrent = candidates.find((candidate) => candidate.lifecycleStatus === 'current' && candidate.id !== selected.id);
  const supersedeResponse = await client.schema('private_ingestion').from('source_file_version').update({ lifecycle_status: 'superseded' })
    .in('source_file_id', siblingIds).neq('id', selected.id).eq('lifecycle_status', 'current');
  assertDb(supersedeResponse.error);
  const selectedUpdate = await client.schema('private_ingestion').from('source_file_version').update({
    lifecycle_status: 'current',
    version_rank: candidates.filter((candidate) => candidate.modifiedAt.getTime() > new Date(selected.modifiedAt).getTime()).length,
    supersedes_version_id: previousCurrent?.id ?? null,
  }).eq('id', selected.id);
  assertDb(selectedUpdate.error);
  const latestResponse = await client.schema('private_ingestion').from('source_file').update({ latest_version_id: selected.id }).eq('id', selected.sourceFileId);
  assertDb(latestResponse.error);
  const siblingDocumentResponse = await client.schema('knowledge').from('knowledge_document').select('id').in('source_file_id', siblingIds).neq('source_file_id', selected.sourceFileId);
  assertDb(siblingDocumentResponse.error);
  const siblingDocumentIds = (siblingDocumentResponse.data ?? []).map((row) => row.id);
  if (siblingDocumentIds.length > 0) {
    const siblingVersionsUpdate = await client.schema('knowledge').from('knowledge_document_version').update({ is_current: false, publication_status: 'superseded' }).in('document_id', siblingDocumentIds).eq('is_current', true);
    assertDb(siblingVersionsUpdate.error);
    const siblingDocumentsUpdate = await client.schema('knowledge').from('knowledge_document').update({ current_version_id: null }).in('id', siblingDocumentIds);
    assertDb(siblingDocumentsUpdate.error);
  }
  if (selected.id !== sourceVersion.id) return { facts: 0, chunks: 0, bytes: 0, extractionStatus: 'superseded' };

  const existingDocumentResponse = await client.schema('knowledge').from('knowledge_document').select('id,deleted_at').eq('source_file_id', sourceFile.id).maybeSingle();
  assertDb(existingDocumentResponse.error);
  if (existingDocumentResponse.data?.deleted_at) {
    // A legally purged document is not resurrected merely because its HD copy
    // is encountered again in a later scan.
    return { facts: 0, chunks: 0, bytes: 0, extractionStatus: 'purged' };
  }

  const existingPublishedVersion = await client.schema('knowledge').from('knowledge_document_version').select('id,publication_status').eq('source_version_id', sourceVersion.id).eq('publication_status', 'published').maybeSingle();
  assertDb(existingPublishedVersion.error);
  if (existingPublishedVersion.data) {
    if (options.embeddingProvider) await backfillEmbeddings(client, existingPublishedVersion.data.id, options.embeddingProvider);
    return { facts: 0, chunks: 0, bytes: 0, extractionStatus: 'replayed' };
  }

  let extraction = await extractFile(file);
  try {
    if (await sha256File(file.absolutePath) !== file.sha256) {
      extraction = { status: 'failed', extractorName: 'source-stability-guard', extractorVersion: '1.0.0', text: null, textBytes: 0, tableBytes: 0, outputDigest: null, errorCode: 'source_changed_during_extraction', errorDetail: null };
    }
  } catch {
    extraction = { status: 'failed', extractorName: 'source-stability-guard', extractorVersion: '1.0.0', text: null, textBytes: 0, tableBytes: 0, outputDigest: null, errorCode: 'source_unavailable_after_extraction', errorDetail: null };
  }
  const extractionTimestamp = new Date().toISOString();
  const attempt = await insertOrGet(client, 'private_ingestion', 'extraction_attempt', {
    run_id: runId, source_version_id: sourceVersion.id, extractor_name: extraction.extractorName,
    extractor_version: extraction.extractorVersion, status: extraction.status, started_at: extractionTimestamp, finished_at: extractionTimestamp,
    text_bytes: extraction.textBytes, table_bytes: extraction.tableBytes, output_digest: extraction.outputDigest,
    error_code: extraction.errorCode, error_detail: extraction.errorDetail,
  }, 'run_id,source_version_id,extractor_name,extractor_version');
  if (extraction.status !== 'succeeded' || !extraction.text) return { facts: 0, chunks: 0, bytes: extraction.textBytes, extractionStatus: extraction.status, errorCode: extraction.errorCode };

  const document = await insertOrGet(client, 'knowledge', 'knowledge_document', {
    source_file_id: sourceFile.id, title: file.relativePath.split('/').pop() ?? file.relativePath,
    category_code: file.categoryCode, sensitivity: file.sensitivity,
  }, 'source_file_id');
  const documentVersion = await insertOrGet(client, 'knowledge', 'knowledge_document_version', {
    document_id: document.id, source_version_id: sourceVersion.id, extraction_attempt_id: attempt.id,
    normalized_text: extraction.text, content_digest: extraction.outputDigest, publication_status: 'published', is_current: true,
    sensitivity: file.sensitivity, published_at: new Date().toISOString(),
  }, 'source_version_id');
  const supersedeVersionsResponse = await client.schema('knowledge').from('knowledge_document_version').update({ is_current: false, publication_status: 'superseded' }).eq('document_id', document.id).neq('id', documentVersion.id).eq('is_current', true);
  assertDb(supersedeVersionsResponse.error);
  const currentDocumentResponse = await client.schema('knowledge').from('knowledge_document').update({ current_version_id: documentVersion.id }).eq('id', document.id);
  assertDb(currentDocumentResponse.error);

  const chunks = chunkText(extraction.text);
  let chunksPublished = 0;
  const embeddingModel = options.embeddingProvider ? await ensureEmbeddingModel(client, options.embeddingProvider) : null;
  for (const chunk of chunks) {
    const locator = await insertOrGet(client, 'knowledge', 'source_locator', {
      document_version_id: documentVersion.id, char_start: chunk.locator.charStart, char_end: chunk.locator.charEnd, locator_digest: chunk.locator.locatorDigest,
    }, 'document_version_id,locator_digest');
    const savedChunk = await insertOrGet(client, 'knowledge', 'knowledge_chunk', {
      document_version_id: documentVersion.id, locator_id: locator.id, ordinal: chunk.ordinal, text: chunk.text,
      search_vector: undefined, chunker_name: 'word-window', chunker_version: '1.0.0', token_count: chunk.tokenCount, status: 'ready', sensitivity: file.sensitivity,
    }, 'document_version_id,ordinal,chunker_version');
    chunksPublished += 1;
    if (options.embeddingProvider && embeddingModel) await persistEmbedding(client, savedChunk.id, options.embeddingProvider, embeddingModel, chunk.text);
  }
  const facts = extractFacts(extraction.text, file.relativePath, file.categoryCode ?? undefined);
  let factsPublished = 0;
  for (const fact of facts) {
    const locator = await client.schema('knowledge').from('source_locator').select('id,locator_digest').eq('document_version_id', documentVersion.id).order('created_at', { ascending: true }).limit(1).single();
    if (locator.error) throw locator.error;
    const factType = await client.schema('warehouse').from('fact_type').select('id,allowed_value_kind').eq('code', fact.code).eq('category_code', file.categoryCode).eq('active', true).maybeSingle();
    if (factType.error) throw factType.error;
    if (!factType.data) continue;
    if (factType.data.allowed_value_kind !== fact.valueKind) continue;
    await insertOrGet(client, 'warehouse', 'fact_record', {
      fact_type_id: factType.data.id, document_version_id: documentVersion.id, locator_id: locator.data.id,
      extraction_attempt_id: attempt.id, entity_label: fact.entityLabel ?? null, value_kind: fact.valueKind,
      numeric_value: fact.numericValue ?? null, text_value: fact.textValue ?? null, date_value: fact.dateValue ?? null,
      boolean_value: null, json_value: null, unit: fact.unit ?? null, currency: fact.currency ?? null, observed_at: fact.dateValue ?? null,
      confidence: fact.confidence, validation_status: 'pending', sensitivity: file.sensitivity,
      extractor_name: extraction.extractorName, extractor_version: extraction.extractorVersion,
      dedupe_key: factDedupeKey(fact, sourceVersion.id, locator.data.locator_digest),
    }, 'dedupe_key');
    factsPublished += 1;
  }
  return { facts: factsPublished, chunks: chunksPublished, bytes: extraction.textBytes, extractionStatus: extraction.status };
}

export async function runIngestion(client: Epic6Client, options: IngestionOptions): Promise<IngestionReport> {
  const mode = options.mode ?? 'dry_run';
  const files = await scanAndClassify(options.roots);
  const base = { runId: null, mode, filesScanned: files.length, eligible: files.filter((f) => f.classificationStatus === 'eligible').length, quarantined: files.filter((f) => f.classificationStatus === 'quarantined').length, excluded: files.filter((f) => f.classificationStatus === 'excluded').length, extracted: 0, failed: 0, needsOcr: 0, unsupported: 0, ambiguous: 0, replayed: 0, factsPublished: 0, chunksPublished: 0, bytesScanned: files.reduce((total, file) => total + file.sizeBytes, 0), bytesPublished: 0, errors: [] as string[] };
  if (mode === 'dry_run') return { ...base, status: 'dry_run' };
  const run = await insertOrGet(client, 'private_ingestion', 'ingestion_run', { mode, status: 'running', source_roots: Object.keys(options.roots), pipeline_version: options.pipelineVersion ?? 'epic6-local-1.0.0', extractor_manifest: options.extractorManifest ?? {}, parent_run_id: options.parentRunId ?? null, counters: buildSanitizedCounters(files), bytes_scanned: base.bytesScanned, bytes_published: 0, error_summary: {} }, 'id');
  const quotaMeasurement = options.quota ? {
    ...options.quota,
    estimatedDbDelta: options.quota.estimatedDbDelta ?? base.bytesScanned,
    estimatedStorageDelta: options.quota.estimatedStorageDelta ?? 0,
  } : undefined;
  const quotaDecision = decideQuota(quotaMeasurement);
  if (quotaDecision !== 'allow') {
    const snapshot = await client.schema('private_ingestion').from('quota_snapshot').insert({ run_id: run.id, db_bytes_used: quotaMeasurement?.dbBytesUsed ?? 0, storage_bytes_used: quotaMeasurement?.storageBytesUsed ?? 0, estimated_db_delta: quotaMeasurement?.estimatedDbDelta ?? base.bytesScanned, estimated_storage_delta: quotaMeasurement?.estimatedStorageDelta ?? 0, guard_ratio: quotaMeasurement?.guardRatio ?? 0.8, decision: quotaDecision, provider_payload: { measured: Boolean(quotaMeasurement) } });
    assertDb(snapshot.error);
    const runStatus = quotaDecision === 'pause' ? 'paused' : 'quota_blocked';
    const update = await client.schema('private_ingestion').from('ingestion_run').update({ status: runStatus, finished_at: new Date().toISOString(), error_summary: { codes: [`quota_${quotaDecision}`] } }).eq('id', run.id);
    assertDb(update.error);
    return { ...base, runId: run.id, status: runStatus, errors: [`quota_${quotaDecision}`] };
  }
  const snapshot = await client.schema('private_ingestion').from('quota_snapshot').insert({ run_id: run.id, db_bytes_used: quotaMeasurement!.dbBytesUsed, storage_bytes_used: quotaMeasurement!.storageBytesUsed, estimated_db_delta: quotaMeasurement!.estimatedDbDelta, estimated_storage_delta: quotaMeasurement!.estimatedStorageDelta, guard_ratio: quotaMeasurement!.guardRatio, decision: 'allow', provider_payload: { measured: true } });
  assertDb(snapshot.error);
  const report: IngestionReport = { ...base, runId: run.id, status: 'completed' };
  for (const file of files) {
    try {
      const result = await publishOne(client, run.id, file, options);
      report.factsPublished += result.facts;
      report.chunksPublished += result.chunks;
      report.bytesPublished += result.bytes;
      if (result.extractionStatus === 'succeeded') report.extracted += 1;
      if (result.extractionStatus === 'needs_ocr') report.needsOcr += 1;
      if (result.extractionStatus === 'unsupported') report.unsupported += 1;
      if (result.extractionStatus === 'ambiguous') report.ambiguous += 1;
      if (result.extractionStatus === 'replayed') report.replayed += 1;
      if (result.extractionStatus === 'failed') report.failed += 1;
      if (result.errorCode) report.errors.push(result.errorCode);
    } catch (error) {
      report.failed += 1;
      report.errors.push(errorCode(error));
    }
  }
  report.status = report.failed > 0 || report.needsOcr > 0 || report.unsupported > 0 || report.ambiguous > 0 ? 'completed_with_errors' : 'completed';
  const updateRunResponse = await client.schema('private_ingestion').from('ingestion_run').update({ status: report.status, finished_at: new Date().toISOString(), counters: { ...buildSanitizedCounters(files), extracted: report.extracted, failed: report.failed, needs_ocr: report.needsOcr, unsupported: report.unsupported, ambiguous: report.ambiguous, replayed: report.replayed, facts: report.factsPublished, chunks: report.chunksPublished }, bytes_published: report.bytesPublished, error_summary: { codes: report.errors.slice(0, 25) } }).eq('id', run.id);
  assertDb(updateRunResponse.error);
  return report;
}

export { selectCurrentVersion };
