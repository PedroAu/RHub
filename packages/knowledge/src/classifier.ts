import path from 'node:path';
import { FIRST_WAVE_CATEGORIES, PUBLISHABLE_FILE_EXTENSIONS, SECOND_WAVE_CATEGORIES, type CategoryCode, type ClassifiedFile, type ScannedFile } from './types.ts';

const CATEGORY_ALIASES: Record<string, string> = {
  administrativo: 'administrativo',
  boletos: 'boletos',
  contratos: 'contratos',
  cursos: 'cursos',
  'declarações optante simples': 'declaracoes_optante_simples',
  'declaracao optante simples': 'declaracoes_optante_simples',
  declaracoes_optante_simples: 'declaracoes_optante_simples',
  documentacao: 'documentacao',
  documentação: 'documentacao',
  documentos: 'documentos',
  'ficha de inscricoes': 'ficha_inscricoes',
  'ficha de inscrições': 'ficha_inscricoes',
  'ficha de inscricao': 'ficha_inscricoes',
  ficha_inscricoes: 'ficha_inscricoes',
  inscricoes: 'inscricoes',
  inscrições: 'inscricoes',
  avaliacoes: 'avaliacoes',
  avaliações: 'avaliacoes',
  'lista de presenca': 'lista_presenca',
  'lista de presença': 'lista_presenca',
  lista_presenca: 'lista_presenca',
  'listas de presenca': 'lista_presenca',
  'listas de presença': 'lista_presenca',
  'nfe (xml)': 'nfe_xml',
  nfe: 'nfe_xml',
  nfe_xml: 'nfe_xml',
  'nota de empenho': 'nota_empenho',
  nota_empenho: 'nota_empenho',
  'notas de empenho': 'nota_empenho',
  'propostas (pdf)': 'propostas_pdf',
  propostas: 'propostas_pdf',
  propostas_pdf: 'propostas_pdf',
  proposta: 'propostas_pdf',
  'nfe emitidas': 'nfe_xml',
  danfe: 'nfe_xml',
  financeiro: 'relatorios_financeiros',
  'relatorios financeiros': 'relatorios_financeiros',
  relatorios_financeiros: 'relatorios_financeiros',
  'relatórios financeiros': 'relatorios_financeiros',
  'relatorio financeiro': 'relatorios_financeiros',
  'relatório financeiro': 'relatorios_financeiros',
  'relatorio financeiros': 'relatorios_financeiros',
  'relatório financeiros': 'relatorios_financeiros',
  planilhas: 'planilhas',
  recibos: 'recibos',
  'agenda de cursos': 'agenda_cursos',
  cadastro: 'cadastro',
  'justificativa de preco': 'justificativa_preco',
  'justificativa de preço': 'justificativa_preco',
  professores: 'professores',
};

const BLOCKED_EXTENSIONS = new Set(['.pfx', '.pem', '.key', '.cer', '.crt', '.der']);
const BLOCKED_NAME_PARTS = ['secret', 'credential', 'senha', 'password', 'token', 'private-key'];
const TEMP_PARTS = ['.tmp', '.temp', '~$', '/cache/', '/temp/', '/tmp/'];

function normalizeLabel(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase().replace(/[\\/]+/g, ' ');
}

const NORMALIZED_CATEGORY_ALIASES = new Map(
  Object.entries(CATEGORY_ALIASES).map(([alias, code]) => [normalizeLabel(alias), code]),
);

export function categoryFromPath(relativePath: string): string | null {
  const segments = relativePath.split(/[\\/]/).filter(Boolean).slice(0, -1);
  for (const segment of segments.reverse()) {
    const key = normalizeLabel(segment);
    const category = NORMALIZED_CATEGORY_ALIASES.get(key);
    if (category) return category;
  }
  return null;
}

export function classifyFile(file: ScannedFile): ClassifiedFile {
  const normalized = file.relativePath.toLowerCase();
  const extension = path.extname(normalized);
  const blocked = BLOCKED_EXTENSIONS.has(extension) || BLOCKED_NAME_PARTS.some((part) => normalized.includes(part)) || TEMP_PARTS.some((part) => normalized.includes(part));
  const categoryCode = categoryFromPath(file.relativePath) ?? (file.rootKey === '05_FISCAL_NFE' && extension === '.xml' ? 'nfe_xml' : null);
  if (file.scanError) {
    return { ...file, categoryCode, classificationStatus: 'quarantined', quarantineReason: `scan_error:${file.scanError}`, sensitivity: 'quarantined' };
  }
  if (blocked) {
    return { ...file, categoryCode, classificationStatus: 'quarantined', quarantineReason: 'blocked_sensitive_or_temporary', sensitivity: 'quarantined' };
  }
  if (!categoryCode) {
    return { ...file, categoryCode: null, classificationStatus: 'excluded', quarantineReason: 'unclassified_path', sensitivity: 'quarantined' };
  }
  const eligible = (FIRST_WAVE_CATEGORIES as readonly string[]).includes(categoryCode);
  const sensitivity = categoryCode === 'administrativo' || categoryCode === 'cursos' ? 'internal' : 'restricted';
  if (eligible && !(PUBLISHABLE_FILE_EXTENSIONS as readonly string[]).includes(extension)) {
    return { ...file, categoryCode, classificationStatus: 'excluded', quarantineReason: 'unsupported_extension', sensitivity };
  }
  return {
    ...file,
    categoryCode,
    classificationStatus: eligible ? 'eligible' : 'excluded',
    quarantineReason: eligible ? null : 'outside_first_wave',
    sensitivity,
  };
}

export function isKnownCategory(code: string): code is CategoryCode {
  return ([...FIRST_WAVE_CATEGORIES, ...SECOND_WAVE_CATEGORIES] as readonly string[]).includes(code);
}

export function isBlockedPath(relativePath: string): boolean {
  return classifyFile({
    rootKey: '01_RH-CURSOS_ATUAL', absolutePath: relativePath, relativePath, pathDisplay: relativePath,
    sizeBytes: 0, modifiedAt: new Date(0), mimeType: 'application/octet-stream', sha256: '0'.repeat(64),
  }).classificationStatus === 'quarantined';
}
