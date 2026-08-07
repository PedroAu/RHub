import type { SupabaseClient } from '@supabase/supabase-js';
import { chunkText } from './chunking.ts';
import { extractFacts, factDedupeKey } from './facts.ts';
import { extractFile } from './extraction.ts';
import { buildSanitizedCounters, scanAndClassify, selectCurrentVersion } from './ingestion.ts';
import { decideQuota, type QuotaMeasurement } from './quota.ts';
import type { ClassifiedFile, EmbeddingProvider, SourceRootKey } from './types.ts';

type Epic6Client = SupabaseClient;

export interface IngestionOptions {
  roots: Record<SourceRootKey, string>;
  mode?: 'dry_run' | 'publish';
  pipelineVersion?: string;
  extractorManifest?: Record<string, string>;
  embeddingProvider?: EmbeddingProvider;
  quota?: Omit<QuotaMeasurement, 'estimatedDbDelta' | 'estimatedStorageDelta'> & Partial<Pick<QuotaMeasurement, 'estimatedDbDelta' | 'estimatedStorageDelta'>>;
}

export interface IngestionReport {
  runId: string | null;
  mode: 'dry_run' | 'publish';
  status: 'dry_run' | 'completed' | 'completed_with_errors' | 'quota_blocked' | 'failed';
  filesScanned: number;
  eligible: number;
  quarantined: number;
  excluded: number;
  extracted: number;
  failed: number;
  needsOcr: number;
  factsPublished: number;
  chunksPublished: number;
  bytesScanned: number;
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

async function publishOne(client: Epic6Client, runId: string, file: ClassifiedFile, options: IngestionOptions): Promise<{ facts: number; chunks: number; bytes: number }> {
  const sourceFile = await insertOrGet(client, 'private_ingestion', 'source_file', {
    root_key: file.rootKey, relative_path: file.relativePath, path_display: file.pathDisplay,
    category_code: file.categoryCode, classification_status: file.classificationStatus, quarantine_reason: file.quarantineReason,
  }, 'root_key,relative_path');
  if (file.classificationStatus !== 'eligible' || !file.sha256) return { facts: 0, chunks: 0, bytes: 0 };

  const sourceVersion = await insertOrGet(client, 'private_ingestion', 'source_file_version', {
    source_file_id: sourceFile.id, sha256: file.sha256, size_bytes: file.sizeBytes, mime_type: file.mimeType,
    modified_at: file.modifiedAt.toISOString(), discovered_at: new Date().toISOString(), version_rank: 0,
    lifecycle_status: 'current', storage_state: 'on_hd', quarantine_reason: null,
  }, 'source_file_id,sha256');
  await client.schema('private_ingestion').from('source_file_version').update({ lifecycle_status: 'superseded' }).eq('source_file_id', sourceFile.id).neq('id', sourceVersion.id).eq('lifecycle_status', 'current');
  await client.schema('private_ingestion').from('source_file').update({ latest_version_id: sourceVersion.id }).eq('id', sourceFile.id);

  const extraction = await extractFile(file);
  const extractionTimestamp = new Date().toISOString();
  const attempt = await insertOrGet(client, 'private_ingestion', 'extraction_attempt', {
    run_id: runId, source_version_id: sourceVersion.id, extractor_name: extraction.extractorName,
    extractor_version: extraction.extractorVersion, status: extraction.status, started_at: extractionTimestamp, finished_at: extractionTimestamp,
    text_bytes: extraction.textBytes, table_bytes: extraction.tableBytes, output_digest: extraction.outputDigest,
    error_code: extraction.errorCode, error_detail: extraction.errorDetail,
  }, 'run_id,source_version_id,extractor_name,extractor_version');
  if (extraction.status !== 'succeeded' || !extraction.text) return { facts: 0, chunks: 0, bytes: extraction.textBytes };

  const document = await insertOrGet(client, 'knowledge', 'knowledge_document', {
    source_file_id: sourceFile.id, title: file.relativePath.split('/').pop() ?? file.relativePath,
    category_code: file.categoryCode, sensitivity: file.sensitivity,
  }, 'source_file_id');
  const documentVersion = await insertOrGet(client, 'knowledge', 'knowledge_document_version', {
    document_id: document.id, source_version_id: sourceVersion.id, extraction_attempt_id: attempt.id,
    normalized_text: extraction.text, content_digest: extraction.outputDigest, publication_status: 'published', is_current: true,
    sensitivity: file.sensitivity, published_at: new Date().toISOString(),
  }, 'source_version_id');
  await client.schema('knowledge').from('knowledge_document_version').update({ is_current: false, publication_status: 'superseded' }).eq('document_id', document.id).neq('id', documentVersion.id).eq('is_current', true);
  await client.schema('knowledge').from('knowledge_document').update({ current_version_id: documentVersion.id }).eq('id', document.id);

  const chunks = chunkText(extraction.text);
  let chunksPublished = 0;
  for (const chunk of chunks) {
    const locator = await insertOrGet(client, 'knowledge', 'source_locator', {
      document_version_id: documentVersion.id, char_start: chunk.locator.charStart, char_end: chunk.locator.charEnd, locator_digest: chunk.locator.locatorDigest,
    }, 'document_version_id,locator_digest');
    const savedChunk = await insertOrGet(client, 'knowledge', 'knowledge_chunk', {
      document_version_id: documentVersion.id, locator_id: locator.id, ordinal: chunk.ordinal, text: chunk.text,
      search_vector: undefined, chunker_name: 'word-window', chunker_version: '1.0.0', token_count: chunk.tokenCount, status: 'ready', sensitivity: file.sensitivity,
    }, 'document_version_id,ordinal,chunker_version');
    chunksPublished += 1;
    if (options.embeddingProvider) {
      const [embedding] = await options.embeddingProvider.embed([chunk.text]);
      if (embedding.length !== options.embeddingProvider.dimension || embedding.length !== 384) throw new Error('embedding_dimension_must_be_384');
      const vectorDigest = Buffer.from(new Float32Array(embedding).buffer).toString('hex').slice(0, 64).padEnd(64, '0');
      const model = await insertOrGet(client, 'knowledge', 'embedding_model', {
        model_name: options.embeddingProvider.modelName, model_revision: options.embeddingProvider.modelRevision,
        execution_location: 'local', dimension: 384, distance_metric: 'cosine', normalized: true, active: true,
      }, 'model_name,model_revision,dimension');
      await insertOrGet(client, 'knowledge', 'chunk_embedding', { chunk_id: savedChunk.id, model_id: model.id, embedding: `[${embedding.join(',')}]`, vector_digest: vectorDigest }, 'chunk_id,model_id');
    }
  }
  const facts = extractFacts(extraction.text, file.relativePath);
  let factsPublished = 0;
  for (const fact of facts) {
    const locator = await client.schema('knowledge').from('source_locator').select('id,locator_digest').eq('document_version_id', documentVersion.id).order('created_at', { ascending: true }).limit(1).single();
    if (locator.error) throw locator.error;
    const factType = await client.schema('warehouse').from('fact_type').select('id').eq('code', fact.code).maybeSingle();
    if (!factType.data) continue;
    await insertOrGet(client, 'warehouse', 'fact_record', {
      fact_type_id: factType.data.id, document_version_id: documentVersion.id, locator_id: locator.data.id,
      extraction_attempt_id: attempt.id, entity_label: fact.entityLabel ?? null, value_kind: fact.valueKind,
      numeric_value: fact.numericValue ?? null, text_value: fact.textValue ?? null, date_value: fact.dateValue ?? null,
      boolean_value: null, json_value: null, unit: fact.unit ?? null, currency: fact.currency ?? null,
      confidence: fact.confidence, validation_status: 'pending', sensitivity: file.sensitivity,
      extractor_name: extraction.extractorName, extractor_version: extraction.extractorVersion,
      dedupe_key: factDedupeKey(fact, sourceVersion.id, locator.data.locator_digest),
    }, 'dedupe_key');
    factsPublished += 1;
  }
  return { facts: factsPublished, chunks: chunksPublished, bytes: extraction.textBytes };
}

export async function runIngestion(client: Epic6Client, options: IngestionOptions): Promise<IngestionReport> {
  const mode = options.mode ?? 'dry_run';
  const files = await scanAndClassify(options.roots);
  const base = { runId: null, mode, filesScanned: files.length, eligible: files.filter((f) => f.classificationStatus === 'eligible').length, quarantined: files.filter((f) => f.classificationStatus === 'quarantined').length, excluded: files.filter((f) => f.classificationStatus === 'excluded').length, extracted: 0, failed: 0, needsOcr: 0, factsPublished: 0, chunksPublished: 0, bytesScanned: files.reduce((total, file) => total + file.sizeBytes, 0), errors: [] as string[] };
  if (mode === 'dry_run') return { ...base, status: 'dry_run' };
  const run = await insertOrGet(client, 'private_ingestion', 'ingestion_run', { mode, status: 'running', source_roots: Object.keys(options.roots), pipeline_version: options.pipelineVersion ?? 'epic6-local-1.0.0', extractor_manifest: options.extractorManifest ?? {}, counters: buildSanitizedCounters(files), bytes_scanned: base.bytesScanned, bytes_published: 0, error_summary: {} }, 'id');
  const quotaMeasurement = options.quota ? {
    ...options.quota,
    estimatedDbDelta: options.quota.estimatedDbDelta ?? base.bytesScanned,
    estimatedStorageDelta: options.quota.estimatedStorageDelta ?? 0,
  } : undefined;
  const quotaDecision = decideQuota(quotaMeasurement);
  if (quotaDecision !== 'allow') {
    await client.schema('private_ingestion').from('quota_snapshot').insert({ run_id: run.id, db_bytes_used: quotaMeasurement?.dbBytesUsed ?? 0, storage_bytes_used: quotaMeasurement?.storageBytesUsed ?? 0, estimated_db_delta: quotaMeasurement?.estimatedDbDelta ?? base.bytesScanned, estimated_storage_delta: quotaMeasurement?.estimatedStorageDelta ?? 0, guard_ratio: quotaMeasurement?.guardRatio ?? 0.8, decision: quotaDecision, provider_payload: { measured: Boolean(quotaMeasurement) } });
    await client.schema('private_ingestion').from('ingestion_run').update({ status: quotaDecision === 'quota_blocked' ? 'quota_blocked' : 'paused', finished_at: new Date().toISOString(), error_summary: { codes: [`quota_${quotaDecision}`] } }).eq('id', run.id);
    return { ...base, runId: run.id, status: 'quota_blocked', errors: [`quota_${quotaDecision}`] };
  }
  await client.schema('private_ingestion').from('quota_snapshot').insert({ run_id: run.id, db_bytes_used: quotaMeasurement!.dbBytesUsed, storage_bytes_used: quotaMeasurement!.storageBytesUsed, estimated_db_delta: quotaMeasurement!.estimatedDbDelta, estimated_storage_delta: quotaMeasurement!.estimatedStorageDelta, guard_ratio: quotaMeasurement!.guardRatio, decision: 'allow', provider_payload: { measured: true } });
  const report: IngestionReport = { ...base, runId: run.id, status: 'completed' };
  for (const file of files) {
    try {
      const result = await publishOne(client, run.id, file, options);
      report.factsPublished += result.facts;
      report.chunksPublished += result.chunks;
      if (result.bytes > 0) report.extracted += 1;
    } catch (error) {
      report.failed += 1;
      report.errors.push(errorCode(error));
    }
  }
  report.status = report.failed > 0 ? 'completed_with_errors' : 'completed';
  await client.schema('private_ingestion').from('ingestion_run').update({ status: report.status, finished_at: new Date().toISOString(), counters: { ...buildSanitizedCounters(files), extracted: report.extracted, failed: report.failed, facts: report.factsPublished, chunks: report.chunksPublished }, bytes_published: report.chunksPublished, error_summary: { codes: report.errors.slice(0, 25) } }).eq('id', run.id);
  return report;
}

export { selectCurrentVersion };
