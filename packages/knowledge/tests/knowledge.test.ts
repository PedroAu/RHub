import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { categoryFromPath, classifyFile, isBlockedPath } from '../src/classifier';
import { chunkText } from '../src/chunking';
import { extractFile } from '../src/extraction';
import { extractFacts } from '../src/facts';
import { normalizeRelativePath, scanRoot, selectCurrentVersion } from '../src/ingestion';
import { compensateQuota, decideQuota, revalidateQuota, reserveQuota } from '../src/quota';
import { decodeSearchCursor, encodeSearchCursor, rankKnowledgeResults } from '../src/repository';
import type { KnowledgeSearchResult, ScannedFile } from '../src/types';

function file(relativePath: string): ScannedFile {
  return { rootKey: '01_RH-CURSOS_ATUAL', absolutePath: relativePath, relativePath, pathDisplay: relativePath, sizeBytes: 1, modifiedAt: new Date('2026-01-01'), mimeType: 'text/plain', sha256: 'a'.repeat(64) };
}

describe('Epic 6 classifier', () => {
  it('maps Portuguese category labels and keeps only the first wave eligible', () => {
    expect(categoryFromPath('Contratos/contrato-1.pdf')).toBe('contratos');
    expect(categoryFromPath('Declarações Optante Simples/declaração.pdf')).toBe('declaracoes_optante_simples');
    expect(categoryFromPath('Relatório Financeiros/relatorio.pdf')).toBe('relatorios_financeiros');
    expect(categoryFromPath('Listas de Presença/lista.pdf')).toBe('lista_presenca');
    expect(categoryFromPath('Notas de Empenho/nota.pdf')).toBe('nota_empenho');
    expect(categoryFromPath('nfe_xml/nota.xml')).toBe('nfe_xml');
    expect(categoryFromPath('relatorios_financeiros/relatorio.pdf')).toBe('relatorios_financeiros');
    expect(classifyFile(file('Contratos/contrato-1.pdf')).classificationStatus).toBe('eligible');
    expect(classifyFile(file('Professores/prof-1.pdf')).classificationStatus).toBe('excluded');
  });

  it('quarantines certificates, credentials and temporary files before extraction', () => {
    expect(isBlockedPath('Documentos/certificado.pfx')).toBe(true);
    expect(isBlockedPath('Documentos/private-key.pem')).toBe(true);
    expect(classifyFile(file('Documentos/arquivo.tmp')).quarantineReason).toBe('blocked_sensitive_or_temporary');
  });
});

describe('Epic 6 ingestion', () => {
  it('rejects traversal and selects the most recent version with current-root precedence', () => {
    expect(() => normalizeRelativePath('../secreto')).toThrow('unsafe_relative_path');
    expect(() => normalizeRelativePath('/absolute/secreto')).toThrow('unsafe_relative_path');
    expect(() => normalizeRelativePath('C:\\absolute\\secreto')).toThrow('unsafe_relative_path');
    const selected = selectCurrentVersion([
      { sourceFileId: '1', rootKey: '02_RH-CURSOS_HISTORICO', sha256: 'b'.repeat(64), modifiedAt: new Date('2026-01-02'), discoveredAt: new Date('2026-01-03'), lifecycleStatus: 'candidate' },
      { sourceFileId: '1', rootKey: '01_RH-CURSOS_ATUAL', sha256: 'a'.repeat(64), modifiedAt: new Date('2026-01-02'), discoveredAt: new Date('2026-01-03'), lifecycleStatus: 'candidate' },
    ]);
    expect(selected?.rootKey).toBe('01_RH-CURSOS_ATUAL');
    expect(selectCurrentVersion([
      { sourceFileId: '1', rootKey: '01_RH-CURSOS_ATUAL', sha256: 'a'.repeat(64), modifiedAt: new Date('2026-01-02'), discoveredAt: new Date('2026-01-04'), lifecycleStatus: 'candidate' },
      { sourceFileId: '1', rootKey: '01_RH-CURSOS_ATUAL', sha256: 'b'.repeat(64), modifiedAt: new Date('2026-01-02'), discoveredAt: new Date('2026-01-05'), lifecycleStatus: 'candidate' },
      { sourceFileId: '2', rootKey: '02_RH-CURSOS_HISTORICO', sha256: 'c'.repeat(64), modifiedAt: new Date('2026-01-02'), discoveredAt: new Date('2026-01-06'), lifecycleStatus: 'candidate' },
    ])).toBeNull();
  });

  it('scans files without following symlinks and preserves relative paths', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'rhub-epic6-'));
    await mkdir(path.join(root, 'Documentos'), { recursive: true });
    await writeFile(path.join(root, 'Documentos', 'arquivo.txt'), 'conteúdo');
    const files = await scanRoot(root, '01_RH-CURSOS_ATUAL');
    expect(files).toHaveLength(1);
    expect(files[0].relativePath).toBe('Documentos/arquivo.txt');
    expect(files[0].sha256).toHaveLength(64);
    await writeFile(path.join(root, '._FinderMetadata'), 'not a document');
    expect((await scanRoot(root, '01_RH-CURSOS_ATUAL')).some((item) => item.relativePath.startsWith('._'))).toBe(false);
  });

  it('does not open blocked files during scan', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'rhub-epic6-blocked-'));
    await writeFile(path.join(root, 'certificado.pfx'), 'private material');
    const files = await scanRoot(root, '01_RH-CURSOS_ATUAL');
    expect(files[0].sha256).toBe('');
  });
});

describe('Epic 6 extraction and chunks', () => {
  it('extracts text, hashes normalized output and chunks deterministically', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'rhub-epic6-extract-'));
    const absolutePath = path.join(root, 'Documentos', 'nota.txt');
    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, 'primeira linha\r\nsegunda linha');
    const result = await extractFile({ ...file('Documentos/nota.txt'), absolutePath, classificationStatus: 'eligible', categoryCode: 'documentos', quarantineReason: null, sensitivity: 'restricted' });
    expect(result.status).toBe('succeeded');
    expect(result.outputDigest).toHaveLength(64);
    const chunks = chunkText(`${result.text} ${'palavra '.repeat(1000)}`, { targetTokens: 100, overlapTokens: 10 });
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunkText(`${result.text} ${'palavra '.repeat(1000)}`, { targetTokens: 100, overlapTokens: 10 })).toEqual(chunks);
  });

  it('does not read excluded or blocked files when called directly', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'rhub-epic6-excluded-'));
    const absolutePath = path.join(root, 'Professores', 'arquivo.txt');
    await mkdir(path.dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, 'conteúdo que não deve ser publicado');
    const result = await extractFile({ ...file('Professores/arquivo.txt'), absolutePath, classificationStatus: 'excluded', categoryCode: null, quarantineReason: null, sensitivity: 'quarantined' });
    expect(result.status).toBe('quarantined');
    expect(result.errorCode).toBe('classification_excluded');
  });

  it('emits measurable facts only for the document category being processed', () => {
    expect(extractFacts('Valor total: R$ 1.234,56 em 07/08/2026.', 'nota.txt', 'boletos').map((fact) => fact.code)).toEqual(['amount', 'due_date']);
    expect(extractFacts('Valor total: R$ 1.234,56 em 07/08/2026.', 'nota.txt', 'documentos')).toEqual([]);
  });
});

describe('Epic 6 quota guard', () => {
  it('fails closed without a measurement and pauses before the configured guard', () => {
    expect(decideQuota()).toBe('unknown');
    expect(decideQuota({ dbBytesUsed: 800, storageBytesUsed: 0, dbLimitBytes: 1000, storageLimitBytes: 1000, estimatedDbDelta: 1, estimatedStorageDelta: 0, guardRatio: 0.8 })).toBe('pause');
    expect(decideQuota({ dbBytesUsed: 0, storageBytesUsed: 0, dbLimitBytes: 1000, storageLimitBytes: 1000, estimatedDbDelta: 1, estimatedStorageDelta: 0, guardRatio: 0.8 })).toBe('allow');
    expect(decideQuota({ dbBytesUsed: 0, storageBytesUsed: 0, dbLimitBytes: 1000, storageLimitBytes: 1000, estimatedDbDelta: -1, estimatedStorageDelta: 0, guardRatio: 0.8 })).toBe('unknown');
    expect(decideQuota({ dbBytesUsed: Number.NaN, storageBytesUsed: 0, dbLimitBytes: 1000, storageLimitBytes: 1000, estimatedDbDelta: 1, estimatedStorageDelta: 0, guardRatio: 0.8 })).toBe('unknown');
  });

  it('reserves and compensates quota per batch without losing the guard', () => {
    const measurement = { dbBytesUsed: 0, storageBytesUsed: 0, dbLimitBytes: 1000, storageLimitBytes: 1000, estimatedDbDelta: 0, estimatedStorageDelta: 0, guardRatio: 0.8 };
    const reservation = reserveQuota(measurement, 100, 20);
    expect(revalidateQuota(measurement, reservation)).toBe('allow');
    const settled = compensateQuota(reservation, 40, 5);
    expect(settled.releasedDbBytes).toBe(60);
    expect(settled.releasedStorageBytes).toBe(15);
    expect(revalidateQuota({ ...measurement, dbBytesUsed: 790 }, { ...reservation, releasedDbBytes: 0 })).toBe('pause');
  });
});

describe('Epic 6 search ranking and provenance', () => {
  const row = (chunk_id: string, text_score: number, published_at: string): KnowledgeSearchResult => ({ document_id: 'd', document_version_id: 'v', chunk_id, title: 't', snippet: 's', text_score, semantic_score: null, category_code: 'boletos', sensitivity: 'restricted', source_path: 'a.txt', page_start: null, page_end: null, original_state: 'on_hd', published_at });

  it('uses text score before timestamp and round-trips a composite cursor', () => {
    const rows = [row('b', 0.2, '2026-01-02T00:00:00Z'), row('a', 0.9, '2026-01-01T00:00:00Z')];
    expect(rankKnowledgeResults(rows, 'text').map((item) => item.chunk_id)).toEqual(['a', 'b']);
    const token = encodeSearchCursor({ publishedAt: rows[0].published_at, chunkId: 'b', textScore: 0.2, semanticScore: 0 });
    expect(decodeSearchCursor(token)?.chunkId).toBe('b');
  });

  it('attaches extracted facts to their own source ranges', () => {
    const facts = extractFacts('Valor total: R$ 10,00 e depois Valor total: R$ 20,00 em 07/08/2026.', 'boleto.txt', 'boletos');
    expect(facts.filter((fact) => fact.code === 'amount').map((fact) => fact.locator?.charStart)).toEqual([13]);
    expect(facts.find((fact) => fact.code === 'due_date')?.locator?.charStart).toBeGreaterThan(0);
  });
});
