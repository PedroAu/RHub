import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { DEFAULT_EXTRACTOR_VERSION } from './ingestion.ts';
import type { ClassifiedFile, ExtractionResult } from './types.ts';

const TEXT_EXTENSIONS = new Set(['.txt', '.md', '.csv', '.tsv', '.json', '.xml', '.html', '.htm', '.svg']);
const ARCHIVE_XML_EXTENSIONS = new Set(['.docx', '.pptx', '.xlsx']);

function digest(value: string): string {
  return createHash('sha256').update(value, 'utf8').digest('hex');
}

function stripXml(value: string): string {
  return value.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();
}

function extractArchiveXml(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase();
  const listing = ext === '.docx' ? ['word/document.xml'] : execFileSync('unzip', ['-Z1', filePath], { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024 }).split(/\r?\n/).filter(Boolean);
  const members = ext === '.docx' ? listing : listing.filter((member) => ext === '.pptx' ? /^ppt\/slides\/slide\d+\.xml$/.test(member) : member === 'xl/sharedStrings.xml' || /^xl\/worksheets\/sheet\d+\.xml$/.test(member));
  return members.map((member) => {
    try { return execFileSync('unzip', ['-p', filePath, member], { encoding: 'utf8', maxBuffer: 50 * 1024 * 1024 }); } catch { return ''; }
  }).map(stripXml).filter(Boolean).join('\n');
}

function extractPdf(filePath: string): string {
  // Poppler can emit parser diagnostics containing document-specific details
  // (and otherwise pollutes the CLI's machine-readable JSON on stderr). The
  // stable extraction status/error code is persisted by the caller instead.
  return execFileSync('pdftotext', ['-layout', filePath, '-'], {
    encoding: 'utf8',
    maxBuffer: 100 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();
}

export async function extractFile(file: ClassifiedFile): Promise<ExtractionResult> {
  if (file.classificationStatus !== 'eligible') return { status: 'quarantined', extractorName: 'blocked-file-guard', extractorVersion: '1.0.0', text: null, textBytes: 0, tableBytes: 0, outputDigest: null, errorCode: file.quarantineReason ?? `classification_${file.classificationStatus}`, errorDetail: null };
  const ext = path.extname(file.absolutePath).toLowerCase();
  try {
    let text = '';
    let extractorName = 'plain-text';
    if (TEXT_EXTENSIONS.has(ext)) text = await readFile(file.absolutePath, 'utf8');
    else if (ARCHIVE_XML_EXTENSIONS.has(ext)) { extractorName = 'unzip-xml'; text = extractArchiveXml(file.absolutePath); }
    else if (ext === '.pdf') { extractorName = 'pdftotext'; text = extractPdf(file.absolutePath); }
    else if (ext === '.doc' || ext === '.ppt' || ext === '.xls') { extractorName = 'textutil'; text = execFileSync('textutil', ['-convert', 'txt', '-stdout', file.absolutePath], { encoding: 'utf8', maxBuffer: 100 * 1024 * 1024 }).trim(); }
    else return { status: 'unsupported', extractorName: 'extension-guard', extractorVersion: DEFAULT_EXTRACTOR_VERSION, text: null, textBytes: 0, tableBytes: 0, outputDigest: null, errorCode: 'unsupported_extension', errorDetail: null };
    const normalized = text.replace(/\u0000/g, '').replace(/\r\n/g, '\n').trim();
    if (!normalized) return { status: ext === '.pdf' ? 'needs_ocr' : 'failed', extractorName, extractorVersion: DEFAULT_EXTRACTOR_VERSION, text: null, textBytes: 0, tableBytes: 0, outputDigest: null, errorCode: ext === '.pdf' ? 'ocr_required' : 'empty_extraction', errorDetail: null };
    return { status: 'succeeded', extractorName, extractorVersion: DEFAULT_EXTRACTOR_VERSION, text: normalized, textBytes: Buffer.byteLength(normalized), tableBytes: 0, outputDigest: digest(normalized), errorCode: null, errorDetail: null };
  } catch (error) {
    // Child-process diagnostics may contain absolute paths or document
    // snippets; persist only a stable, non-content diagnostic label.
    return { status: 'failed', extractorName: 'local-extractor', extractorVersion: DEFAULT_EXTRACTOR_VERSION, text: null, textBytes: 0, tableBytes: 0, outputDigest: null, errorCode: 'extractor_error', errorDetail: error instanceof Error ? error.name : 'unknown_error' };
  }
}
