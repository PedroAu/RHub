import type { SupabaseClient } from '@supabase/supabase-js';

export const SOURCE_ROOT_KEYS = ['01_RH-CURSOS_ATUAL', '02_RH-CURSOS_HISTORICO', '05_FISCAL_NFE'] as const;
export type SourceRootKey = (typeof SOURCE_ROOT_KEYS)[number];
export type SourceRootMap = Partial<Record<SourceRootKey, string>>;

export const FIRST_WAVE_CATEGORIES = [
  'administrativo', 'boletos', 'contratos', 'cursos', 'declaracoes_optante_simples',
  'documentacao', 'documentos', 'ficha_inscricoes', 'inscricoes', 'avaliacoes',
  'lista_presenca', 'nfe_xml', 'nota_empenho', 'propostas_pdf', 'relatorios_financeiros',
] as const;
export type CategoryCode = (typeof FIRST_WAVE_CATEGORIES)[number];

export const SECOND_WAVE_CATEGORIES = [
  'planilhas', 'recibos', 'agenda_cursos', 'cadastro', 'justificativa_preco', 'professores',
] as const;

/** Extensions for which the local extractor can produce publishable text. */
export const PUBLISHABLE_FILE_EXTENSIONS = [
  '.txt', '.md', '.csv', '.tsv', '.json', '.xml', '.html', '.htm',
  '.svg', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.pdf',
] as const;
export type PublishableFileExtension = (typeof PUBLISHABLE_FILE_EXTENSIONS)[number];

export type ClassificationStatus = 'discovered' | 'classified' | 'eligible' | 'quarantined' | 'excluded';
export type ExtractionStatus = 'succeeded' | 'needs_ocr' | 'unsupported' | 'failed' | 'quarantined';

export interface ScannedFile {
  rootKey: SourceRootKey;
  absolutePath: string;
  relativePath: string;
  pathDisplay: string;
  sizeBytes: number;
  modifiedAt: Date;
  mimeType: string;
  sha256: string;
  scanError?: string;
}

export interface ClassifiedFile extends ScannedFile {
  categoryCode: string | null;
  classificationStatus: ClassificationStatus;
  quarantineReason: string | null;
  sensitivity: 'internal' | 'restricted' | 'quarantined';
}

export interface ExtractionResult {
  status: ExtractionStatus;
  extractorName: string;
  extractorVersion: string;
  text: string | null;
  textBytes: number;
  tableBytes: number;
  outputDigest: string | null;
  errorCode: string | null;
  errorDetail: string | null;
}

export interface SourceVersionCandidate {
  id?: string;
  sourceFileId: string;
  rootKey: SourceRootKey;
  sha256: string;
  modifiedAt: Date;
  discoveredAt: Date;
  lifecycleStatus: 'candidate' | 'current' | 'superseded' | 'invalid';
}

export interface Chunk {
  ordinal: number;
  text: string;
  tokenCount: number;
  locator: {
    charStart: number;
    charEnd: number;
    locatorDigest: string;
  };
}

export interface EmbeddingProvider {
  readonly modelName: string;
  readonly modelRevision: string;
  readonly dimension: number;
  embed(texts: string[]): Promise<number[][]>;
  embedQuery?(text: string): Promise<number[]>;
}

export interface KnowledgeSearchQuery {
  query?: string;
  mode?: 'text' | 'semantic' | 'hybrid';
  filters?: Record<string, string | undefined>;
  currentOnly?: boolean;
  limit?: number;
  cursor?: string;
  embedding?: number[];
}

export interface KnowledgeSearchResult {
  document_id: string;
  document_version_id: string;
  chunk_id: string;
  title: string;
  snippet: string;
  text_score: number | null;
  semantic_score: number | null;
  category_code: string;
  sensitivity: string;
  source_path: string;
  page_start: number | null;
  page_end: number | null;
  original_state: string;
  published_at: string;
}

export type KnowledgeClient = SupabaseClient;
