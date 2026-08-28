import path from 'node:path';
import { PUBLISHABLE_FILE_EXTENSIONS, type ClassifiedFile } from './types.ts';

export type DecisionPriority = 'A' | 'B' | 'C' | 'exclude';

export interface FilePriorityAssessment {
  priority: DecisionPriority;
  score: number;
  supportedForExtraction: boolean;
  reasonCodes: string[];
  decisionDomains: string[];
}

export interface PrioritySelectionOptions {
  maxBytes?: number;
  maxFiles?: number;
  maxPriority?: Exclude<DecisionPriority, 'exclude'>;
  categories?: string[];
}

export interface PrioritySelection {
  selected: ClassifiedFile[];
  deferred: ClassifiedFile[];
  excluded: ClassifiedFile[];
  selectedBytes: number;
  deferredBytes: number;
}

const PRIORITY_RANK: Record<DecisionPriority, number> = { A: 0, B: 1, C: 2, exclude: 3 };
const CATEGORY_PROFILE: Record<string, { priority: Exclude<DecisionPriority, 'exclude'>; score: number; domains: string[] }> = {
  nfe_xml: { priority: 'A', score: 100, domains: ['receita', 'faturamento', 'impostos'] },
  relatorios_financeiros: { priority: 'A', score: 98, domains: ['receita', 'custo', 'margem', 'caixa'] },
  nota_empenho: { priority: 'A', score: 94, domains: ['contratos', 'receita', 'faturamento'] },
  contratos: { priority: 'A', score: 92, domains: ['contratos', 'receita', 'risco'] },
  boletos: { priority: 'A', score: 90, domains: ['recebimento', 'caixa', 'inadimplencia'] },
  propostas_pdf: { priority: 'A', score: 88, domains: ['vendas', 'receita', 'conversao'] },
  inscricoes: { priority: 'B', score: 78, domains: ['vendas', 'demanda', 'conversao'] },
  avaliacoes: { priority: 'B', score: 76, domains: ['qualidade', 'retencao'] },
  lista_presenca: { priority: 'B', score: 74, domains: ['entrega', 'retencao', 'qualidade'] },
  ficha_inscricoes: { priority: 'B', score: 72, domains: ['vendas', 'demanda'] },
  declaracoes_optante_simples: { priority: 'B', score: 68, domains: ['risco', 'impostos'] },
  administrativo: { priority: 'B', score: 60, domains: ['operacao', 'risco'] },
  documentacao: { priority: 'C', score: 45, domains: ['contexto'] },
  documentos: { priority: 'C', score: 42, domains: ['contexto'] },
  cursos: { priority: 'C', score: 35, domains: ['contexto'] },
};

const STRUCTURED_EXTENSIONS = new Set(['.xml', '.csv', '.tsv', '.json', '.xls', '.xlsx']);
const TEXT_DOCUMENT_EXTENSIONS = new Set(['.txt', '.md', '.html', '.htm', '.doc', '.docx', '.ppt', '.pptx', '.pdf']);
const DECISION_NAME_TERMS = [
  'receita', 'faturamento', 'finance', 'financeiro', 'custo', 'margem', 'caixa', 'boleto',
  'contrato', 'proposta', 'empenho', 'nota', 'inscri', 'presen', 'avali', 'pagamento', 'venda',
];

function extensionOf(file: ClassifiedFile): string {
  return path.extname(file.relativePath).toLowerCase();
}

function priorityForCategory(categoryCode: string | null): Exclude<DecisionPriority, 'exclude'> {
  return CATEGORY_PROFILE[categoryCode ?? '']?.priority ?? 'C';
}

export function assessFilePriority(file: ClassifiedFile): FilePriorityAssessment {
  const extension = extensionOf(file);
  const supportedForExtraction = (PUBLISHABLE_FILE_EXTENSIONS as readonly string[]).includes(extension);
  const profile = CATEGORY_PROFILE[file.categoryCode ?? ''];
  const reasonCodes: string[] = [];
  const decisionDomains = profile?.domains ?? [];

  if (file.classificationStatus !== 'eligible') {
    return { priority: 'exclude', score: 0, supportedForExtraction, reasonCodes: ['outside_first_wave'], decisionDomains: [] };
  }
  if (!supportedForExtraction) {
    return { priority: 'exclude', score: 0, supportedForExtraction: false, reasonCodes: ['unsupported_extension'], decisionDomains };
  }

  let score = profile?.score ?? 20;
  if (profile) reasonCodes.push(`category_${profile.priority.toLowerCase()}`);
  if (STRUCTURED_EXTENSIONS.has(extension)) {
    score += 15;
    reasonCodes.push('structured_source');
  } else if (TEXT_DOCUMENT_EXTENSIONS.has(extension)) {
    score += 8;
    reasonCodes.push('text_extractable');
  }
  const normalizedName = file.relativePath.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  if (DECISION_NAME_TERMS.some((term) => normalizedName.includes(term))) {
    score += 5;
    reasonCodes.push('decision_signal_in_name');
  }
  if (file.sizeBytes > 50 * 1024 * 1024) {
    score -= 20;
    reasonCodes.push('large_source');
  } else if (file.sizeBytes > 10 * 1024 * 1024) {
    score -= 8;
    reasonCodes.push('sized_source');
  }
  if (!profile) reasonCodes.push('uncatalogued_category');
  return { priority: priorityForCategory(file.categoryCode), score, supportedForExtraction: true, reasonCodes, decisionDomains };
}

export function selectPriorityBatch(files: ClassifiedFile[], options: PrioritySelectionOptions = {}): PrioritySelection {
  const maxBytes = options.maxBytes ?? Number.POSITIVE_INFINITY;
  const maxFiles = options.maxFiles ?? Number.POSITIVE_INFINITY;
  const maxPriority = options.maxPriority ?? 'B';
  const categories = options.categories?.length ? new Set(options.categories) : null;
  if ((maxBytes !== Number.POSITIVE_INFINITY && !Number.isFinite(maxBytes)) || maxBytes < 0 || (maxFiles !== Number.POSITIVE_INFINITY && !Number.isFinite(maxFiles)) || maxFiles < 0) throw new Error('invalid_priority_budget');

  const assessments = new Map(files.map((file) => [file, assessFilePriority(file)]));
  const excluded = files.filter((file) => assessments.get(file)!.priority === 'exclude');
  const candidates = files
    .filter((file) => {
      const assessment = assessments.get(file)!;
      return assessment.priority !== 'exclude'
        && PRIORITY_RANK[assessment.priority] <= PRIORITY_RANK[maxPriority]
        && (!categories || categories.has(file.categoryCode ?? ''));
    })
    .sort((left, right) => {
      const leftAssessment = assessments.get(left)!;
      const rightAssessment = assessments.get(right)!;
      return rightAssessment.score - leftAssessment.score
        || right.modifiedAt.getTime() - left.modifiedAt.getTime()
        || left.sizeBytes - right.sizeBytes
        || (left.rootKey === right.rootKey ? 0 : left.rootKey === '01_RH-CURSOS_ATUAL' ? -1 : 1)
        || left.relativePath.localeCompare(right.relativePath);
    });

  const selected: ClassifiedFile[] = [];
  const seenDigests = new Set<string>();
  let selectedBytes = 0;
  for (const file of candidates) {
    if (file.sha256 && seenDigests.has(file.sha256)) {
      continue;
    }
    if (selected.length >= maxFiles || selectedBytes + file.sizeBytes > maxBytes) {
      continue;
    }
    selected.push(file);
    selectedBytes += file.sizeBytes;
    if (file.sha256) seenDigests.add(file.sha256);
  }
  const selectedSet = new Set(selected);
  const deferred = files.filter((file) => {
    const assessment = assessments.get(file)!;
    return assessment.priority !== 'exclude' && !selectedSet.has(file);
  });
  return {
    selected,
    deferred,
    excluded,
    selectedBytes,
    deferredBytes: deferred.reduce((total, file) => total + file.sizeBytes, 0),
  };
}

export function buildPrioritySummary(files: ClassifiedFile[]) {
  const summary = new Map<string, { priority: DecisionPriority; files: number; bytes: number }>();
  for (const file of files) {
    const assessment = assessFilePriority(file);
    const key = `${assessment.priority}:${file.categoryCode ?? 'none'}`;
    const current = summary.get(key) ?? { priority: assessment.priority, files: 0, bytes: 0 };
    current.files += 1;
    current.bytes += file.sizeBytes;
    summary.set(key, current);
  }
  return [...summary.entries()]
    .map(([key, value]) => ({ key, ...value }))
    .sort((left, right) => PRIORITY_RANK[left.priority] - PRIORITY_RANK[right.priority] || right.bytes - left.bytes || left.key.localeCompare(right.key));
}
