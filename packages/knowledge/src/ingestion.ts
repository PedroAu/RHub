import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { open, readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import { classifyFile } from './classifier.ts';
import type { ClassifiedFile, ScannedFile, SourceRootKey, SourceRootMap, SourceVersionCandidate } from './types.ts';

export const DEFAULT_EXTRACTOR_VERSION = 'epic6-local-1.0.0';

export function normalizeRelativePath(value: string): string {
  if (value.startsWith('/') || /^[A-Za-z]:[\\/]/.test(value)) throw new Error('unsafe_relative_path');
  const normalized = value.replace(/\\/g, '/').replace(/^\.\//, '');
  const parts = normalized.split('/').filter(Boolean);
  if (parts.some((part) => part === '..' || part === '.')) throw new Error('unsafe_relative_path');
  return parts.join('/');
}

export async function sha256File(filePath: string): Promise<string> {
  const handle = await open(filePath, constants.O_RDONLY | constants.O_NOFOLLOW);
  try { return await sha256Handle(handle); } finally { await handle.close(); }
}

async function sha256Handle(handle: Awaited<ReturnType<typeof open>>): Promise<string> {
  const hash = createHash('sha256');
  for await (const chunk of handle.createReadStream()) hash.update(chunk);
  return hash.digest('hex');
}

function mimeForExtension(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const types: Record<string, string> = {
    '.pdf': 'application/pdf', '.xml': 'application/xml', '.json': 'application/json', '.csv': 'text/csv',
    '.txt': 'text/plain', '.md': 'text/markdown', '.doc': 'application/msword', '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    '.xls': 'application/vnd.ms-excel', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    '.ppt': 'application/vnd.ms-powerpoint', '.pptx': 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  };
  return types[ext] ?? 'application/octet-stream';
}

export interface CuratedFileEntry {
  rootKey: SourceRootKey;
  relativePath: string;
  expectedSha256?: string;
}

export interface ScanAndClassifyOptions {
  hashEligibleCategories?: readonly string[];
  fileList?: readonly CuratedFileEntry[];
}

async function scanCuratedFile(root: string, rootKey: SourceRootKey, entry: CuratedFileEntry, options: ScanAndClassifyOptions): Promise<ScannedFile> {
  const relativePath = normalizeRelativePath(entry.relativePath);
  const absolutePath = path.resolve(root, relativePath);
  const relativeCheck = path.relative(root, absolutePath);
  if (relativeCheck.startsWith('..') || path.isAbsolute(relativeCheck)) throw new Error('unsafe_manifest_path');
  let metadata: Awaited<ReturnType<typeof stat>>;
  try {
    metadata = await stat(absolutePath);
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : 'stat_failed';
    return { rootKey, absolutePath, relativePath, pathDisplay: absolutePath, sizeBytes: 0, modifiedAt: new Date(0), mimeType: mimeForExtension(absolutePath), sha256: '', scanError: code };
  }
  const candidate: ScannedFile = { rootKey, absolutePath, relativePath, pathDisplay: absolutePath, sizeBytes: metadata.size, modifiedAt: metadata.mtime, mimeType: mimeForExtension(absolutePath), sha256: '' };
  const classification = classifyFile(candidate);
  if (classification.classificationStatus !== 'eligible' || (options.hashEligibleCategories?.length && !options.hashEligibleCategories.includes(classification.categoryCode ?? ''))) return candidate;
  try {
    const handle = await open(absolutePath, constants.O_RDONLY | constants.O_NOFOLLOW);
    try {
      const descriptorMetadata = await handle.stat();
      if (!descriptorMetadata.isFile()) throw new Error('ingestion_entry_not_regular_file');
      const sha256 = await sha256Handle(handle);
      if (entry.expectedSha256 && entry.expectedSha256.toLowerCase() !== sha256) throw new Error('manifest_sha256_mismatch');
      return { ...candidate, sizeBytes: descriptorMetadata.size, modifiedAt: descriptorMetadata.mtime, sha256 };
    } finally {
      await handle.close();
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'manifest_sha256_mismatch') throw error;
    const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : error instanceof Error ? error.message : 'hash_failed';
    return { ...candidate, scanError: code };
  }
}

async function scanCuratedFiles(rootMap: SourceRootMap, fileList: readonly CuratedFileEntry[], options: ScanAndClassifyOptions): Promise<ScannedFile[]> {
  const seen = new Set<string>();
  const ordered = [...fileList].sort((left, right) => left.rootKey.localeCompare(right.rootKey) || left.relativePath.localeCompare(right.relativePath));
  const files: ScannedFile[] = [];
  for (const entry of ordered) {
    if (!Object.prototype.hasOwnProperty.call(rootMap, entry.rootKey)) throw new Error('invalid_manifest_root_key');
    const normalizedPath = normalizeRelativePath(entry.relativePath);
    const key = `${entry.rootKey}:${normalizedPath}`;
    if (seen.has(key)) throw new Error('duplicate_manifest_file');
    seen.add(key);
    const root = rootMap[entry.rootKey];
    if (!root) throw new Error('invalid_manifest_root_key');
    files.push(await scanCuratedFile(root, entry.rootKey, { ...entry, relativePath: normalizedPath }, options));
  }
  return files;
}

async function walk(root: string, current: string, output: ScannedFile[], rootKey: SourceRootKey, options: ScanAndClassifyOptions = {}): Promise<void> {
  const entries = await readdir(current, { withFileTypes: true });
  for (const entry of entries) {
    // macOS Finder resource forks/metadata are not user documents and may
    // return ENXIO on removable volumes. Ignore them before stat/open.
    if (entry.name.startsWith('._') || entry.name === '.DS_Store') continue;
    const absolutePath = path.join(current, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      await walk(root, absolutePath, output, rootKey, options);
      continue;
    }
    if (!entry.isFile()) continue;
    const relativePath = normalizeRelativePath(path.relative(root, absolutePath));
    let metadata: Awaited<ReturnType<typeof stat>>;
    try {
      metadata = await stat(absolutePath);
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : 'stat_failed';
      output.push({ rootKey, absolutePath, relativePath, pathDisplay: absolutePath, sizeBytes: 0, modifiedAt: new Date(0), mimeType: mimeForExtension(absolutePath), sha256: '', scanError: code });
      continue;
    }
    const candidate: ScannedFile = { rootKey, absolutePath, relativePath, pathDisplay: absolutePath, sizeBytes: metadata.size, modifiedAt: metadata.mtime, mimeType: mimeForExtension(absolutePath), sha256: '' };
    // Classification happens before content access. Blocked/quarantined files
    // are recorded by metadata only and are never opened or hashed.
    const classification = classifyFile(candidate);
    if (classification.classificationStatus !== 'eligible') {
      output.push(candidate);
      continue;
    }
    if (options.hashEligibleCategories?.length && !options.hashEligibleCategories.includes(classification.categoryCode ?? '')) {
      output.push(candidate);
      continue;
    }
    let handle: Awaited<ReturnType<typeof open>>;
    try {
      handle = await open(absolutePath, constants.O_RDONLY | constants.O_NOFOLLOW);
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : 'open_failed';
      output.push({ ...candidate, scanError: code });
      continue;
    }
    try {
      const descriptorMetadata = await handle.stat();
      if (!descriptorMetadata.isFile()) throw new Error('ingestion_entry_not_regular_file');
      output.push({ ...candidate, sizeBytes: descriptorMetadata.size, modifiedAt: descriptorMetadata.mtime, sha256: await sha256Handle(handle) });
    } catch (error) {
      const code = error && typeof error === 'object' && 'code' in error ? String((error as { code?: unknown }).code) : 'hash_failed';
      output.push({ ...candidate, scanError: code });
    } finally {
      await handle.close();
    }
  }
}

export async function scanRoot(root: string, rootKey: SourceRootKey, options: ScanAndClassifyOptions = {}): Promise<ScannedFile[]> {
  const metadata = await stat(root);
  if (!metadata.isDirectory()) throw new Error(`ingestion_root_not_directory:${rootKey}`);
  const output: ScannedFile[] = [];
  await walk(root, root, output, rootKey, options);
  return output.sort((a, b) => a.relativePath.localeCompare(b.relativePath));
}

export async function scanAndClassify(rootMap: SourceRootMap, options: ScanAndClassifyOptions = {}): Promise<ClassifiedFile[]> {
  if (options.fileList) return (await scanCuratedFiles(rootMap, options.fileList, options)).map(classifyFile);
  const files = (await Promise.all((Object.entries(rootMap) as [SourceRootKey, string][]).map(([key, root]) => scanRoot(root, key, options)))).flat();
  return files.map(classifyFile);
}

export function selectCurrentVersion(candidates: SourceVersionCandidate[]): SourceVersionCandidate | null {
  if (candidates.length === 0) return null;
  const ordered = [...candidates].sort((a, b) => {
    const modified = b.modifiedAt.getTime() - a.modifiedAt.getTime();
    if (modified !== 0) return modified;
    if (a.rootKey !== b.rootKey) {
      const precedence = { '01_RH-CURSOS_ATUAL': 0, '05_FISCAL_NFE': 1, '02_RH-CURSOS_HISTORICO': 2 } as Record<SourceRootKey, number>;
      return precedence[a.rootKey] - precedence[b.rootKey];
    }
    const discovered = b.discoveredAt.getTime() - a.discoveredAt.getTime();
    if (discovered !== 0) return discovered;
    return a.sha256.localeCompare(b.sha256);
  });
  const tiedByModified = ordered.filter((item) => item.modifiedAt.getTime() === ordered[0].modifiedAt.getTime());
  const tiedInSelectedRoot = tiedByModified.filter((item) => item.rootKey === ordered[0].rootKey);
  // A same-root timestamp tie with different content is ambiguous. A tie
  // across roots is resolved by the current-root precedence above.
  if (tiedInSelectedRoot.length > 1) return null;
  return ordered[0];
}

export function buildSanitizedCounters(files: ClassifiedFile[]) {
  return files.reduce<Record<string, number>>((counters, file) => {
    const key = `${file.classificationStatus}:${file.categoryCode ?? 'none'}`;
    counters[key] = (counters[key] ?? 0) + 1;
    return counters;
  }, {});
}
