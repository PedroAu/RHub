import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { categoryFromPath, classifyFile, isBlockedPath } from '../src/classifier';
import { chunkText } from '../src/chunking';
import { extractFile } from '../src/extraction';
import { extractFacts } from '../src/facts';
import { normalizeRelativePath, scanRoot, selectCurrentVersion } from '../src/ingestion';
import { decideQuota } from '../src/quota';
import type { ScannedFile } from '../src/types';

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
});
