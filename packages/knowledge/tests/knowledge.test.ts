import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { categoryFromPath, classifyFile, isBlockedPath } from '../src/classifier';
import { chunkText } from '../src/chunking';
import { extractFile } from '../src/extraction';
import { extractFacts } from '../src/facts';
import { normalizeRelativePath, scanAndClassify, scanRoot, selectCurrentVersion } from '../src/ingestion';
import { compensateQuota, decideQuota, revalidateQuota, reserveQuota } from '../src/quota';
import { assessFilePriority, buildPrioritySummary, selectPriorityBatch } from '../src/prioritization';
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
    expect(classifyFile(file('Cursos/layout.psd')).classificationStatus).toBe('excluded');
    expect(classifyFile(file('Cursos/layout.psd')).quarantineReason).toBe('unsupported_extension');
    expect(classifyFile({ ...file('database/nota.xml'), rootKey: '05_FISCAL_NFE' }).categoryCode).toBe('nfe_xml');
    expect(classifyFile({ ...file('database/seg0'), rootKey: '05_FISCAL_NFE' }).classificationStatus).toBe('excluded');
  });

  it('quarantines certificates, credentials and temporary files before extraction', () => {
    expect(isBlockedPath('Documentos/certificado.pfx')).toBe(true);
    expect(isBlockedPath('Documentos/private-key.pem')).toBe(true);
    expect(classifyFile(file('Documentos/arquivo.tmp')).quarantineReason).toBe('blocked_sensitive_or_temporary');
  });
});

describe('Epic 6 decision priority', () => {
  it('ranks decision sources above contextual course assets and excludes unsupported files', () => {
    const invoice = classifyFile(file('NFe (XML)/nota.xml'));
    const courseAsset = classifyFile(file('Cursos/layout.psd'));
    const context = classifyFile(file('Cursos/material.pdf'));
    expect(assessFilePriority(invoice).priority).toBe('A');
    expect(assessFilePriority(courseAsset).priority).toBe('exclude');
    expect(assessFilePriority(context).priority).toBe('C');
    expect(assessFilePriority(classifyFile(file('Cursos/layout.xlsm'))).priority).toBe('exclude');
  });

  it('selects a deterministic, deduplicated batch within the Free budget', () => {
    const files = [
      classifyFile({ ...file('Boletos/boleto.pdf'), sizeBytes: 30, sha256: 'a'.repeat(64) }),
      classifyFile({ ...file('NFe (XML)/nota.xml'), sizeBytes: 20, sha256: 'b'.repeat(64) }),
      classifyFile({ ...file('NFe (XML)/copia.xml'), sizeBytes: 20, sha256: 'b'.repeat(64), modifiedAt: new Date('2025-01-01') }),
      classifyFile({ ...file('Cursos/material.pdf'), sizeBytes: 10, sha256: 'c'.repeat(64) }),
    ];
    const selected = selectPriorityBatch(files, { maxBytes: 50, maxPriority: 'A' });
    expect(selected.selected.map((file) => file.relativePath)).toEqual(['NFe (XML)/nota.xml', 'Boletos/boleto.pdf']);
    expect(selected.selectedBytes).toBe(50);
    expect(selected.deferred.length).toBe(2);
    expect(buildPrioritySummary(files).find((item) => item.key === 'exclude:cursos')).toBeUndefined();
  });

  it('can target a decision category for a bounded batch', () => {
    const files = [
      classifyFile(file('NFe (XML)/nota.xml')),
      classifyFile(file('Relatórios Financeiros/relatorio.pdf')),
    ];
    const selection = selectPriorityBatch(files, { categories: ['nfe_xml'], maxPriority: 'A' });
    expect(selection.selected.map((item) => item.categoryCode)).toEqual(['nfe_xml']);
    expect(selection.deferred.map((item) => item.categoryCode)).toEqual(['relatorios_financeiros']);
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

  it('scans only the explicitly authorized files from a curated manifest', async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), 'rhub-epic6-manifest-'));
    await mkdir(path.join(root, 'NFe (XML)'), { recursive: true });
    await mkdir(path.join(root, 'Cursos'), { recursive: true });
    await writeFile(path.join(root, 'NFe (XML)', 'nota.xml'), '<nota>42</nota>');
    await writeFile(path.join(root, 'Cursos', 'material.pdf'), 'contexto');
    const files = await scanAndClassify(
      { '01_RH-CURSOS_ATUAL': root, '02_RH-CURSOS_HISTORICO': root },
      { fileList: [{ rootKey: '01_RH-CURSOS_ATUAL', relativePath: 'NFe (XML)/nota.xml' }] },
    );
    expect(files).toHaveLength(1);
    expect(files[0].relativePath).toBe('NFe (XML)/nota.xml');
    expect(files[0].sha256).toHaveLength(64);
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

  it('keeps XML decimal points instead of treating them as thousands separators', () => {
    const facts = extractFacts('<NFe><infNFe><ide><nNF>1182</nNF><dhEmi>2021-07-09T16:20:00-03:00</dhEmi></ide><emit><xNome>Emitente</xNome></emit><dest><xNome>Destinatário</xNome></dest><det><prod><cProd>0058</cProd><vProd>800.00</vProd></prod></det><total><ICMSTot><vICMS>0.00</vICMS><vNF>800.00</vNF></ICMSTot></total></infNFe></NFe>', 'nota.xml', 'nfe_xml');
    expect(facts.find((fact) => fact.code === 'gross_amount')?.numericValue).toBe(800);
    expect(facts.find((fact) => fact.code === 'tax_amount')?.numericValue).toBe(0);
    expect(facts.find((fact) => fact.code === 'net_amount')?.numericValue).toBe(800);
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
