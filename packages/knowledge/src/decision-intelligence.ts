import { createHash } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';

export type DecisionAggregation = 'sum' | 'average';
export type DecisionSnapshotStatus = 'ready' | 'insufficient_data';
export type InsightSeverity = 'low' | 'medium' | 'high';
export type InsightDirection = 'increase' | 'decrease';
export type DecisionIndicatorState = 'draft' | 'approved' | 'deprecated';
export type EntityResolutionStatus = 'accepted' | 'candidate' | 'unresolved';
export type DecisionAlertStatus = 'open' | 'closed' | 'insufficient_data';

export interface DecisionIndicatorDefinition {
  code: string;
  version: number;
  label: string;
  question?: string;
  description: string;
  formulaKey?: string;
  factCode: string;
  categoryCode: string;
  unit: string | null;
  currency: string | null;
  aggregation: DecisionAggregation;
  dimensions?: string[];
  minimumCoverage?: number;
  minConfidence: number;
  minimumSampleSize: number;
  state?: DecisionIndicatorState;
  active?: boolean;
  trendThreshold?: number;
}

export interface DecisionFact {
  id: string;
  factCode: string;
  categoryCode: string;
  valueKind: 'numeric' | 'text' | 'date' | 'boolean' | 'json';
  numericValue: number | null;
  dateValue: string | null;
  confidence: number;
  validationStatus: 'pending' | 'validated' | 'rejected';
  sensitivity: 'internal' | 'restricted' | 'quarantined';
  entityLabel: string | null;
  entityKey: string | null;
  entityResolutionStatus?: EntityResolutionStatus;
  observedAt: string | null;
  periodStart: string | null;
  periodEnd: string | null;
  documentId: string;
  documentVersionId: string;
  sourcePath: string;
  pageStart: number | null;
  pageEnd: number | null;
  createdAt: string;
}

export interface IndicatorSnapshot {
  indicatorCode: string;
  indicatorVersion: number;
  label: string;
  description: string;
  periodStart: string;
  periodEnd: string;
  value: number | null;
  unit: string | null;
  currency: string | null;
  dimensionKey?: string;
  dimensionLabel?: string | null;
  numerator?: number | null;
  denominator?: number | null;
  sampleCount: number;
  eligibleCount: number;
  coverage: number;
  confidence: number;
  status: DecisionSnapshotStatus;
  evidence: Array<{
    factId: string;
    documentId: string;
    documentVersionId: string;
    sourcePath: string;
    pageStart: number | null;
    pageEnd: number | null;
    entityKey?: string | null;
  }>;
  outputDigest?: string;
}

export interface IndicatorTrend {
  indicatorCode: string;
  label: string;
  direction: InsightDirection | 'stable' | 'insufficient_data';
  previousPeriod: string | null;
  currentPeriod: string | null;
  previousValue: number | null;
  currentValue: number | null;
  delta: number | null;
  percentChange: number | null;
  confidence: number;
  threshold?: number;
}

export interface DecisionAlert {
  code: string;
  indicatorCode: string;
  status: DecisionAlertStatus;
  severity: InsightSeverity | null;
  direction: IndicatorTrend['direction'];
  threshold: number;
  percentChange: number | null;
  confidence: number;
  evidence: IndicatorSnapshot['evidence'];
}

export interface DecisionInsight {
  code: string;
  indicatorCode: string;
  severity: InsightSeverity;
  direction: InsightDirection;
  title: string;
  summary: string;
  recommendation: string;
  confidence: number;
  impactScore: number;
  urgencyScore: number;
  priorityScore: number;
  assumptions?: string[];
  gaps?: string[];
  evidence: Array<{
    period: string;
    value: number;
    sourceCount: number;
  }>;
}

export interface DecisionDataQuality {
  totalFacts: number;
  numericFacts: number;
  validatedFacts: number;
  eligibleFacts: number;
  rejectedFacts: number;
  pendingFacts: number;
  quarantinedFacts: number;
  factsWithoutPeriod: number;
  validationCoverage: number;
  averageConfidence: number;
}

export interface DecisionAnalysis {
  generatedAt: string;
  factsConsidered: number;
  validatedFacts: number;
  definitions: DecisionIndicatorDefinition[];
  snapshots: IndicatorSnapshot[];
  trends: IndicatorTrend[];
  alerts: DecisionAlert[];
  insights: DecisionInsight[];
  dataQuality: DecisionDataQuality;
}

export interface EntityResolutionInput {
  id: string;
  entityType: string;
  rawLabel: string;
  rawKey?: string | null;
  sourcePath?: string | null;
}

export interface CanonicalEntity {
  key: string;
  entityType: string;
  label: string;
  aliases?: string[];
}

export interface EntityResolution {
  inputId: string;
  entityType: string;
  rawLabel: string;
  entityKey: string | null;
  canonicalLabel: string | null;
  status: EntityResolutionStatus;
  method: 'key' | 'normalized_label' | 'candidate' | 'unresolved';
  confidence: number;
  sourcePath: string | null;
}

export interface DecisionScenario {
  id: string;
  name: string;
  baselineRunId: string | null;
  indicatorCode: string;
  assumptions: Record<string, number | string | boolean>;
  baselineValue: number | null;
  projectedValue: number | null;
  delta: number | null;
  confidence: number;
  createdAt: string;
}

export const DEFAULT_DECISION_INDICATORS: DecisionIndicatorDefinition[] = [
  {
    code: 'historical_invoice_revenue',
    version: 1,
    label: 'Receita faturada histórica',
    question: 'Quanto foi faturado por mês?',
    description: 'Soma dos valores líquidos de NFe validadas por mês de emissão.',
    formulaKey: 'sum_numeric_fact',
    factCode: 'net_amount',
    categoryCode: 'nfe_xml',
    unit: 'BRL',
    currency: 'BRL',
    aggregation: 'sum',
    dimensions: ['period'],
    minimumCoverage: 0.75,
    minConfidence: 0.75,
    minimumSampleSize: 1,
    state: 'approved',
    active: true,
    trendThreshold: 0.2,
  },
  {
    code: 'historical_reported_revenue',
    version: 1,
    label: 'Receita reportada histórica',
    question: 'Qual receita foi reportada por mês?',
    description: 'Soma da receita registrada em relatórios financeiros validados.',
    formulaKey: 'sum_numeric_fact',
    factCode: 'revenue',
    categoryCode: 'relatorios_financeiros',
    unit: 'BRL',
    currency: 'BRL',
    aggregation: 'sum',
    dimensions: ['period'],
    minimumCoverage: 0.75,
    minConfidence: 0.75,
    minimumSampleSize: 1,
    state: 'approved',
    active: true,
    trendThreshold: 0.2,
  },
  {
    code: 'historical_committed_amount',
    version: 1,
    label: 'Valor empenhado histórico',
    question: 'Quanto foi empenhado por mês?',
    description: 'Soma dos valores de empenhos validados por mês de observação.',
    formulaKey: 'sum_numeric_fact',
    factCode: 'committed_amount',
    categoryCode: 'nota_empenho',
    unit: 'BRL',
    currency: 'BRL',
    aggregation: 'sum',
    dimensions: ['period'],
    minimumCoverage: 0.75,
    minConfidence: 0.75,
    minimumSampleSize: 1,
    state: 'approved',
    active: true,
    trendThreshold: 0.2,
  },
  {
    code: 'historical_proposed_amount',
    version: 1,
    label: 'Valor proposto histórico',
    question: 'Qual valor foi proposto por mês?',
    description: 'Soma dos valores de propostas validadas por mês da proposta.',
    formulaKey: 'sum_numeric_fact',
    factCode: 'proposed_amount',
    categoryCode: 'propostas_pdf',
    unit: 'BRL',
    currency: 'BRL',
    aggregation: 'sum',
    dimensions: ['period'],
    minimumCoverage: 0.75,
    minConfidence: 0.75,
    minimumSampleSize: 1,
    state: 'approved',
    active: true,
    trendThreshold: 0.2,
  },
  {
    code: 'historical_attendance_rate',
    version: 1,
    label: 'Taxa de presença histórica',
    question: 'Qual foi a presença média por mês?',
    description: 'Média das taxas de presença extraídas de listas validadas.',
    formulaKey: 'average_numeric_fact',
    factCode: 'attendance_rate',
    categoryCode: 'lista_presenca',
    unit: 'percent',
    currency: null,
    aggregation: 'average',
    dimensions: ['period'],
    minimumCoverage: 0.75,
    minConfidence: 0.75,
    minimumSampleSize: 1,
    state: 'approved',
    active: true,
    trendThreshold: 0.2,
  },
  {
    code: 'historical_evaluation_score',
    version: 1,
    label: 'Nota de avaliação histórica',
    question: 'Qual foi a nota média por mês?',
    description: 'Média das notas de avaliação validadas.',
    formulaKey: 'average_numeric_fact',
    factCode: 'score',
    categoryCode: 'avaliacoes',
    unit: 'score',
    currency: null,
    aggregation: 'average',
    dimensions: ['period'],
    minimumCoverage: 0.75,
    minConfidence: 0.75,
    minimumSampleSize: 1,
    state: 'approved',
    active: true,
    trendThreshold: 0.2,
  },
];

function round(value: number, digits = 4): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function periodForFact(fact: DecisionFact): string | null {
  const value = fact.periodStart ?? fact.observedAt ?? fact.dateValue;
  if (!value || !/^\d{4}-\d{2}-\d{2}/.test(value)) return null;
  return value.slice(0, 7);
}

function dimensionForFact(fact: DecisionFact, definition: DecisionIndicatorDefinition): { key: string; label: string | null } {
  const dimensions = definition.dimensions ?? ['period'];
  if (dimensions.every((dimension) => dimension === 'period')) return { key: 'all', label: null };
  const key = fact.entityKey?.trim() || 'unresolved';
  return { key, label: fact.entityLabel?.trim() || null };
}

function periodBounds(period: string): { start: string; end: string } {
  const [year, month] = period.split('-').map(Number);
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const end = new Date(Date.UTC(nextYear, nextMonth - 1, 0)).toISOString().slice(0, 10);
  return { start: `${period}-01`, end };
}

function eligibleForIndicator(fact: DecisionFact, definition: DecisionIndicatorDefinition): boolean {
  return fact.factCode === definition.factCode
    && fact.categoryCode === definition.categoryCode
    && fact.valueKind === 'numeric'
    && fact.numericValue !== null
    && Number.isFinite(fact.numericValue)
    && fact.validationStatus === 'validated'
    && fact.sensitivity !== 'quarantined'
    && fact.confidence >= definition.minConfidence
    && ((definition.dimensions ?? ['period']).every((dimension) => dimension === 'period') || (fact.entityResolutionStatus ?? (fact.entityKey ? 'accepted' : 'unresolved')) === 'accepted')
    && definition.state !== 'deprecated';
}

function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length;
}

function qualityForFacts(facts: DecisionFact[]): DecisionDataQuality {
  const numericFacts = facts.filter((fact) => fact.valueKind === 'numeric' && fact.numericValue !== null && Number.isFinite(fact.numericValue)).length;
  const validatedFacts = facts.filter((fact) => fact.validationStatus === 'validated').length;
  const eligibleFacts = facts.filter((fact) => fact.validationStatus === 'validated' && fact.sensitivity !== 'quarantined' && fact.confidence >= 0.75).length;
  return {
    totalFacts: facts.length,
    numericFacts,
    validatedFacts,
    eligibleFacts,
    rejectedFacts: facts.filter((fact) => fact.validationStatus === 'rejected').length,
    pendingFacts: facts.filter((fact) => fact.validationStatus === 'pending').length,
    quarantinedFacts: facts.filter((fact) => fact.sensitivity === 'quarantined').length,
    factsWithoutPeriod: facts.filter((fact) => periodForFact(fact) === null).length,
    validationCoverage: facts.length === 0 ? 0 : round(validatedFacts / facts.length),
    averageConfidence: round(average(facts.map((fact) => fact.confidence))),
  };
}

export function aggregateIndicator(
  facts: DecisionFact[],
  definition: DecisionIndicatorDefinition,
): IndicatorSnapshot[] {
  const candidates = facts.filter((fact) => fact.factCode === definition.factCode && fact.categoryCode === definition.categoryCode);
  const periods = new Map<string, { period: string; dimensionKey: string; dimensionLabel: string | null; all: DecisionFact[]; eligible: DecisionFact[] }>();
  for (const fact of candidates) {
    const period = periodForFact(fact);
    if (!period) continue;
    const dimension = dimensionForFact(fact, definition);
    const groupKey = `${period}|${dimension.key}`;
    const group = periods.get(groupKey) ?? { period, dimensionKey: dimension.key, dimensionLabel: dimension.label, all: [], eligible: [] };
    group.all.push(fact);
    if (eligibleForIndicator(fact, definition)) group.eligible.push(fact);
    periods.set(groupKey, group);
  }

  return [...periods.values()].sort((a, b) => `${a.period}|${a.dimensionKey}`.localeCompare(`${b.period}|${b.dimensionKey}`)).map((group) => {
    const period = group.period;
    const values = group.eligible.map((fact) => fact.numericValue as number);
    const value = values.length === 0 ? null : definition.aggregation === 'sum' ? values.reduce((sum, item) => sum + item, 0) : average(values);
    const bounds = periodBounds(period);
    const coverage = group.all.length === 0 ? 0 : round(group.eligible.length / group.all.length);
    const status = group.eligible.length >= definition.minimumSampleSize
      && coverage >= (definition.minimumCoverage ?? 0)
      ? 'ready' : 'insufficient_data';
    const evidence = group.eligible.map((fact) => ({
      factId: fact.id,
      documentId: fact.documentId,
      documentVersionId: fact.documentVersionId,
      sourcePath: fact.sourcePath,
      pageStart: fact.pageStart,
      pageEnd: fact.pageEnd,
      entityKey: fact.entityKey,
    })).sort((a, b) => a.factId.localeCompare(b.factId));
    const snapshot = {
      indicatorCode: definition.code,
      indicatorVersion: definition.version,
      label: definition.label,
      description: definition.description,
      periodStart: bounds.start,
      periodEnd: bounds.end,
      value: value === null ? null : round(value, definition.unit === 'BRL' ? 2 : 4),
      unit: definition.unit,
      currency: definition.currency,
      dimensionKey: group.dimensionKey,
      dimensionLabel: group.dimensionLabel,
      numerator: definition.aggregation === 'sum' ? value : values.reduce((sum, item) => sum + item, 0),
      denominator: values.length,
      sampleCount: group.all.length,
      eligibleCount: group.eligible.length,
      coverage,
      confidence: round(average(group.eligible.map((fact) => fact.confidence))),
      status,
      evidence,
    } satisfies IndicatorSnapshot;
    return { ...snapshot, outputDigest: createHash('sha256').update(JSON.stringify(snapshot)).digest('hex') };
  });
}

export function summarizeTrend(
  definition: DecisionIndicatorDefinition,
  snapshots: IndicatorSnapshot[],
): IndicatorTrend {
  const threshold = definition.trendThreshold ?? 0.2;
  const ready = snapshots.filter((snapshot) => snapshot.status === 'ready' && snapshot.value !== null);
  if (ready.length < 2) {
    return { indicatorCode: definition.code, label: definition.label, direction: 'insufficient_data', previousPeriod: null, currentPeriod: null, previousValue: null, currentValue: null, delta: null, percentChange: null, confidence: ready[0]?.confidence ?? 0, threshold };
  }
  const previous = ready[ready.length - 2];
  const current = ready[ready.length - 1];
  const previousValue = previous.value as number;
  const currentValue = current.value as number;
  const delta = round(currentValue - previousValue, definition.unit === 'BRL' ? 2 : 4);
  const percentChange = previousValue === 0 ? null : round(delta / Math.abs(previousValue));
  const direction = delta === 0 ? 'stable' : delta > 0 ? 'increase' : 'decrease';
  return { indicatorCode: definition.code, label: definition.label, direction, previousPeriod: previous.periodStart, currentPeriod: current.periodStart, previousValue, currentValue, delta, percentChange, confidence: round((previous.confidence + current.confidence) / 2), threshold };
}

export function buildAlert(definition: DecisionIndicatorDefinition, trend: IndicatorTrend, snapshots: IndicatorSnapshot[]): DecisionAlert {
  const threshold = definition.trendThreshold ?? 0.2;
  const hasSignal = trend.direction === 'increase' || trend.direction === 'decrease';
  const magnitude = trend.percentChange === null ? 0 : Math.abs(trend.percentChange);
  const status: DecisionAlertStatus = trend.direction === 'insufficient_data'
    ? 'insufficient_data'
    : hasSignal && magnitude >= threshold ? 'open' : 'closed';
  const severity = status !== 'open' ? null : magnitude >= 0.5 ? 'high' : magnitude >= 0.3 ? 'medium' : 'low';
  const current = snapshots.find((snapshot) => snapshot.periodStart === trend.currentPeriod && snapshot.status === 'ready');
  return {
    code: `${definition.code}:${trend.currentPeriod ?? 'insufficient_data'}`,
    indicatorCode: definition.code,
    status,
    severity,
    direction: trend.direction,
    threshold,
    percentChange: trend.percentChange,
    confidence: trend.confidence,
    evidence: current?.evidence ?? [],
  };
}

export function buildInsight(
  definition: DecisionIndicatorDefinition,
  trend: IndicatorTrend,
  snapshots: IndicatorSnapshot[],
): DecisionInsight | null {
  if (trend.direction !== 'increase' && trend.direction !== 'decrease') return null;
  const threshold = definition.trendThreshold ?? 0.2;
  if (trend.percentChange === null || Math.abs(trend.percentChange) < threshold || trend.currentValue === null) return null;
  const magnitude = Math.min(Math.abs(trend.percentChange), 1);
  const severity: InsightSeverity = magnitude >= 0.5 ? 'high' : magnitude >= 0.3 ? 'medium' : 'low';
  const directionLabel = trend.direction === 'increase' ? 'aumentou' : 'caiu';
  const action = trend.direction === 'increase' ? 'investigue o que sustentou o crescimento e avalie sua repetição' : 'priorize um diagnóstico da queda antes de comprometer novos recursos';
  const currentSnapshot = snapshots.find((snapshot) => snapshot.periodStart === trend.currentPeriod);
  const impactScore = round(Math.min(magnitude, 1));
  const urgencyScore = round(Math.min(0.5 + magnitude / 2, 1));
  return {
    code: `${definition.code}:${trend.direction}:${trend.currentPeriod}`,
    indicatorCode: definition.code,
    severity,
    direction: trend.direction,
    title: `${definition.label} ${directionLabel} ${Math.round(Math.abs((trend.percentChange ?? 0) * 100))}%`,
    summary: `O indicador ${definition.label.toLocaleLowerCase('pt-BR')} ${directionLabel} entre ${trend.previousPeriod} e ${trend.currentPeriod}.`,
    recommendation: `Antes de decidir, ${action}.`,
    confidence: trend.confidence,
    impactScore,
    urgencyScore,
    priorityScore: round(impactScore * trend.confidence * urgencyScore),
    assumptions: ['Comparação entre os dois últimos períodos elegíveis do snapshot.'],
    gaps: snapshots.filter((snapshot) => snapshot.status === 'insufficient_data').map((snapshot) => snapshot.periodStart),
    evidence: currentSnapshot ? [{ period: currentSnapshot.periodStart, value: currentSnapshot.value as number, sourceCount: currentSnapshot.eligibleCount }] : [],
  };
}

export function normalizeEntityLabel(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR').replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
}

export function resolveDecisionEntities(inputs: EntityResolutionInput[], canonicalEntities: CanonicalEntity[]): EntityResolution[] {
  return inputs.map((input) => {
    const normalizedLabel = normalizeEntityLabel(input.rawLabel);
    const sameType = canonicalEntities.filter((entity) => entity.entityType === input.entityType);
    const byKey = input.rawKey ? sameType.find((entity) => entity.key === input.rawKey) : undefined;
    const byLabel = sameType.find((entity) => [entity.label, ...(entity.aliases ?? [])].some((label) => normalizeEntityLabel(label) === normalizedLabel));
    const partialMatches = sameType.filter((entity) => [entity.label, ...(entity.aliases ?? [])].some((label) => {
      const candidate = normalizeEntityLabel(label);
      return candidate !== normalizedLabel && (candidate.includes(normalizedLabel) || normalizedLabel.includes(candidate));
    }));
    const match = byKey ?? byLabel ?? (partialMatches.length === 1 ? partialMatches[0] : undefined);
    const candidate = !byKey && !byLabel && partialMatches.length > 0;
    return {
      inputId: input.id,
      entityType: input.entityType,
      rawLabel: input.rawLabel,
      entityKey: match?.key ?? null,
      canonicalLabel: match?.label ?? null,
      status: byKey || byLabel ? 'accepted' : candidate ? 'candidate' : 'unresolved',
      method: byKey ? 'key' : byLabel ? 'normalized_label' : candidate ? 'candidate' : 'unresolved',
      confidence: byKey ? 1 : byLabel ? 0.95 : candidate ? 0.65 : 0,
      sourcePath: input.sourcePath ?? null,
    };
  });
}

export function buildCatalogDigest(definitions: DecisionIndicatorDefinition[]): string {
  const normalized = definitions.map((definition) => ({
    code: definition.code,
    version: definition.version,
    formulaKey: definition.formulaKey ?? null,
    factCode: definition.factCode,
    categoryCode: definition.categoryCode,
    dimensions: [...(definition.dimensions ?? ['period'])].sort(),
    minimumCoverage: definition.minimumCoverage ?? 0,
    minConfidence: definition.minConfidence,
    minimumSampleSize: definition.minimumSampleSize,
    state: definition.state ?? 'approved',
  })).sort((a, b) => `${a.code}:${a.version}`.localeCompare(`${b.code}:${b.version}`));
  return createHash('sha256').update(JSON.stringify(normalized)).digest('hex');
}

export function buildDecisionScenario(input: {
  id: string;
  name: string;
  baselineRunId?: string | null;
  indicatorCode: string;
  baselineValue: number | null;
  assumptions: Record<string, number | string | boolean>;
  confidence?: number;
  createdAt?: string;
}): DecisionScenario {
  const multiplier = typeof input.assumptions.multiplier === 'number' ? input.assumptions.multiplier : 1;
  const additive = typeof input.assumptions.additive === 'number' ? input.assumptions.additive : 0;
  const projectedValue = input.baselineValue === null ? null : round(input.baselineValue * multiplier + additive, 4);
  return {
    id: input.id,
    name: input.name.trim(),
    baselineRunId: input.baselineRunId ?? null,
    indicatorCode: input.indicatorCode,
    assumptions: input.assumptions,
    baselineValue: input.baselineValue,
    projectedValue,
    delta: projectedValue === null || input.baselineValue === null ? null : round(projectedValue - input.baselineValue, 4),
    confidence: round(Math.max(0, Math.min(input.confidence ?? 0, 1))),
    createdAt: input.createdAt ?? new Date().toISOString(),
  };
}

export function buildDecisionAnalysis(
  facts: DecisionFact[],
  definitions: DecisionIndicatorDefinition[] = DEFAULT_DECISION_INDICATORS,
  generatedAt = new Date().toISOString(),
): DecisionAnalysis {
  const snapshots = definitions.flatMap((definition) => aggregateIndicator(facts, definition));
  const trends = definitions.map((definition) => summarizeTrend(definition, snapshots.filter((snapshot) => snapshot.indicatorCode === definition.code)));
  const alerts = definitions.map((definition) => buildAlert(definition, trends.find((trend) => trend.indicatorCode === definition.code) as IndicatorTrend, snapshots.filter((snapshot) => snapshot.indicatorCode === definition.code)));
  const insights = definitions.flatMap((definition) => {
    const trend = trends.find((item) => item.indicatorCode === definition.code);
    return trend ? (buildInsight(definition, trend, snapshots.filter((snapshot) => snapshot.indicatorCode === definition.code)) ?? []) : [];
  }).sort((a, b) => b.priorityScore - a.priorityScore);
  return { generatedAt, factsConsidered: facts.length, validatedFacts: facts.filter((fact) => fact.validationStatus === 'validated').length, definitions, snapshots, trends, alerts, insights, dataQuality: qualityForFacts(facts) };
}

export function decisionSourceDigest(facts: DecisionFact[]): string {
  return createHash('sha256').update(JSON.stringify(facts.map((fact) => ({
    id: fact.id,
    factCode: fact.factCode,
    categoryCode: fact.categoryCode,
    status: fact.validationStatus,
    sensitivity: fact.sensitivity,
    confidence: fact.confidence,
    entityKey: fact.entityKey,
    period: periodForFact(fact),
    valueKind: fact.valueKind,
    value: fact.numericValue ?? fact.dateValue,
    documentVersionId: fact.documentVersionId,
  })).sort((a, b) => a.id.localeCompare(b.id)))).digest('hex');
}

function asString(value: unknown): string | null { return typeof value === 'string' && value.trim() ? value : null; }
function asNumber(value: unknown): number | null { return typeof value === 'number' && Number.isFinite(value) ? value : typeof value === 'string' && value.trim() && Number.isFinite(Number(value)) ? Number(value) : null; }

export function parseDecisionFact(value: unknown): DecisionFact | null {
  if (!value || typeof value !== 'object') return null;
  const row = value as Record<string, unknown>;
  const id = asString(row.fact_id);
  const factCode = asString(row.fact_code);
  const categoryCode = asString(row.category_code);
  const documentId = asString(row.document_id);
  const documentVersionId = asString(row.document_version_id);
  if (!id || !factCode || !categoryCode || !documentId || !documentVersionId) return null;
  const valueKind = asString(row.value_kind);
  if (!['numeric', 'text', 'date', 'boolean', 'json'].includes(valueKind ?? '')) return null;
  const validationStatus = asString(row.validation_status);
  if (!['pending', 'validated', 'rejected'].includes(validationStatus ?? '')) return null;
  const sensitivity = asString(row.sensitivity);
  if (!['internal', 'restricted', 'quarantined'].includes(sensitivity ?? '')) return null;
  return {
    id, factCode, categoryCode, valueKind: valueKind as DecisionFact['valueKind'], numericValue: asNumber(row.numeric_value), dateValue: asString(row.date_value), confidence: asNumber(row.confidence) ?? 0, validationStatus: validationStatus as DecisionFact['validationStatus'], sensitivity: sensitivity as DecisionFact['sensitivity'], entityLabel: asString(row.entity_label), entityKey: asString(row.entity_key), entityResolutionStatus: row.entity_resolution_status === 'accepted' || row.entity_resolution_status === 'candidate' || row.entity_resolution_status === 'unresolved' ? row.entity_resolution_status : undefined, observedAt: asString(row.observed_at), periodStart: asString(row.period_start), periodEnd: asString(row.period_end), documentId, documentVersionId, sourcePath: asString(row.source_path) ?? 'origem não informada', pageStart: asNumber(row.page_start), pageEnd: asNumber(row.page_end), createdAt: asString(row.created_at) ?? new Date(0).toISOString(),
  };
}

export interface DecisionAnalysisClient extends SupabaseClient {
  schema: SupabaseClient['schema'];
}

function definitionFromRow(row: Record<string, unknown>): DecisionIndicatorDefinition {
  return {
    code: String(row.code), version: Number(row.version), label: String(row.label),
    question: typeof row.question === 'string' ? row.question : undefined,
    description: String(row.description), formulaKey: typeof row.formula_key === 'string' ? row.formula_key : undefined,
    factCode: String(row.fact_code), categoryCode: String(row.category_code),
    unit: typeof row.unit === 'string' ? row.unit : null, currency: typeof row.currency === 'string' ? row.currency : null,
    aggregation: row.aggregation === 'average' ? 'average' : 'sum',
    dimensions: Array.isArray(row.dimensions) ? row.dimensions.filter((item): item is string => typeof item === 'string') : ['period'],
    minimumCoverage: Number(row.minimum_coverage ?? 0), minConfidence: Number(row.min_confidence ?? 0),
    minimumSampleSize: Number(row.minimum_sample_size ?? 1),
    state: row.state === 'draft' || row.state === 'deprecated' ? row.state : 'approved',
    active: row.active !== false, trendThreshold: Number(row.trend_threshold ?? 0.2),
  };
}

export async function listDecisionFacts(client: DecisionAnalysisClient, options: { periodStart?: string; periodEnd?: string; limit?: number } = {}): Promise<DecisionFact[]> {
  const { data, error } = await client.rpc('list_decision_facts', { p_period_start: options.periodStart ?? null, p_period_end: options.periodEnd ?? null, p_limit: Math.min(Math.max(Math.trunc(options.limit ?? 5000), 1), 10000) });
  if (error) throw error;
  const rows: unknown[] = Array.isArray(data) ? data : [];
  return rows.map(parseDecisionFact).filter((fact): fact is DecisionFact => fact !== null);
}

export async function listActiveDecisionIndicators(client: DecisionAnalysisClient): Promise<DecisionIndicatorDefinition[]> {
  const { data, error } = await client.schema('analytics').from('indicator_definition').select('*').eq('active', true).order('code').order('version');
  if (error) throw error;
  if (!data?.length) return DEFAULT_DECISION_INDICATORS;
  return data.map((row) => definitionFromRow(row as Record<string, unknown>));
}

export async function publishDecisionAnalysis(client: DecisionAnalysisClient, options: { requestedBy?: string | null; periodStart?: string; periodEnd?: string; facts?: DecisionFact[]; definitions?: DecisionIndicatorDefinition[]; parentRunId?: string | null; pipelineVersion?: string } = {}) {
  const facts = options.facts ?? await listDecisionFacts(client, options);
  const definitions = options.definitions ?? await listActiveDecisionIndicators(client);
  const analysis = buildDecisionAnalysis(facts, definitions);
  const sourceDigest = decisionSourceDigest(facts);
  const pipelineVersion = options.pipelineVersion ?? 'decision-intelligence-1.0.0';
  const catalogDigest = buildCatalogDigest(definitions);
  const existing = await client.schema('analytics').from('analysis_run').select('id,status').eq('source_digest', sourceDigest).eq('pipeline_version', pipelineVersion).eq('catalog_digest', catalogDigest).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data?.status === 'completed') return { runId: existing.data.id as string, analysis, replayed: true };
  const { data: run, error: runError } = await client.schema('analytics').from('analysis_run').insert({ status: 'running', pipeline_version: pipelineVersion, catalog_digest: catalogDigest, period_start: options.periodStart ?? null, period_end: options.periodEnd ?? null, fact_count: analysis.factsConsidered, validated_fact_count: analysis.validatedFacts, source_digest: sourceDigest, requested_by: options.requestedBy ?? null, parent_run_id: options.parentRunId ?? null }).select('id').single();
  if (runError) throw runError;
  const markFailed = async (error: unknown) => {
    const errorCode = typeof error === 'object' && error && 'code' in error && typeof error.code === 'string' ? error.code : error instanceof Error ? error.name : 'analysis_publish_failed';
    await client.schema('analytics').from('analysis_run').update({ status: 'failed', completed_at: new Date().toISOString(), metadata: { error_code: errorCode, catalog_digest: catalogDigest } }).eq('id', run.id);
  };
  try {
    const { data: definitionRows, error: definitionError } = await client.schema('analytics').from('indicator_definition').select('id,code,version').in('code', definitions.map((definition) => definition.code));
    if (definitionError) throw definitionError;
    const definitionIds = new Map((definitionRows ?? []).map((row) => [`${row.code}:${row.version}`, row.id]));
    const snapshotRows = analysis.snapshots.map((snapshot) => ({ run_id: run.id, indicator_definition_id: definitionIds.get(`${snapshot.indicatorCode}:${snapshot.indicatorVersion}`), period_start: snapshot.periodStart, period_end: snapshot.periodEnd, dimension_key: snapshot.dimensionKey ?? 'all', dimension_label: snapshot.dimensionLabel ?? null, value: snapshot.value, unit: snapshot.unit, currency: snapshot.currency, numerator: snapshot.numerator ?? null, denominator: snapshot.denominator ?? null, sample_count: snapshot.sampleCount, eligible_count: snapshot.eligibleCount, coverage: snapshot.coverage, confidence: snapshot.confidence, status: snapshot.status, evidence: snapshot.evidence, output_digest: snapshot.outputDigest ?? null }));
    if (snapshotRows.some((row) => !row.indicator_definition_id)) throw new Error('decision_indicator_definition_missing');
    if (snapshotRows.length) {
      const { error } = await client.schema('analytics').from('indicator_snapshot').insert(snapshotRows);
      if (error) throw error;
    }
    if (analysis.insights.length) {
      const { error: insightError } = await client.schema('analytics').from('insight').insert(analysis.insights.map((insight) => ({ run_id: run.id, indicator_code: insight.indicatorCode, code: insight.code, severity: insight.severity, title: insight.title, summary: insight.summary, recommendation: insight.recommendation, confidence: insight.confidence, impact_score: insight.impactScore, urgency_score: insight.urgencyScore, priority_score: insight.priorityScore, assumptions: insight.assumptions ?? [], gaps: insight.gaps ?? [], evidence: insight.evidence })));
      if (insightError) throw insightError;
    }
    if (analysis.alerts.length) {
      const { error: alertError } = await client.schema('analytics').from('alert').insert(analysis.alerts.map((alert) => ({ run_id: run.id, indicator_code: alert.indicatorCode, code: alert.code, status: alert.status, severity: alert.severity, direction: alert.direction, threshold: alert.threshold, percent_change: alert.percentChange, confidence: alert.confidence, evidence: alert.evidence })));
      if (alertError) throw alertError;
    }
    const { error: completeError } = await client.schema('analytics').from('analysis_run').update({ status: 'completed', completed_at: new Date().toISOString(), metadata: { data_quality: analysis.dataQuality, insight_count: analysis.insights.length, alerts: analysis.alerts, catalog_digest: catalogDigest } }).eq('id', run.id);
    if (completeError) throw completeError;
    return { runId: run.id as string, analysis, replayed: false };
  } catch (error) {
    await markFailed(error);
    throw error;
  }
}

export async function getLatestDecisionAnalysis(client: DecisionAnalysisClient) {
  const { data: run, error: runError } = await client.schema('analytics').from('analysis_run').select('*').eq('status', 'completed').order('completed_at', { ascending: false }).limit(1).maybeSingle();
  if (runError) throw runError;
  if (!run) return null;
  const [{ data: definitions, error: definitionError }, { data: snapshots, error: snapshotError }, { data: persistedAlerts, error: alertError }, { data: insights, error: insightError }] = await Promise.all([
    client.schema('analytics').from('indicator_definition').select('*').eq('active', true).order('code').order('version'),
    client.schema('analytics').from('indicator_snapshot').select('*').eq('run_id', run.id).order('period_start'),
    client.schema('analytics').from('alert').select('*').eq('run_id', run.id).order('severity'),
    client.schema('analytics').from('insight').select('*').eq('run_id', run.id).order('priority_score', { ascending: false }),
  ]);
  if (definitionError) throw definitionError;
  if (snapshotError) throw snapshotError;
  if (alertError) throw alertError;
  if (insightError) throw insightError;
  const definitionMap = new Map((definitions ?? []).map((row) => [row.id, row]));
  const normalizedSnapshots = (snapshots ?? []).map((row) => {
    const definition = definitionMap.get(row.indicator_definition_id);
    return {
      ...row,
      definition,
      indicatorCode: definition?.code ?? row.indicator_definition_id,
      indicatorVersion: definition?.version ?? 0,
      label: definition?.label ?? row.indicator_definition_id,
      description: definition?.description ?? '',
      periodStart: row.period_start,
      periodEnd: row.period_end,
      value: row.value === null ? null : Number(row.value),
      unit: row.unit,
      currency: row.currency,
      sampleCount: row.sample_count,
      eligibleCount: row.eligible_count,
      coverage: Number(row.coverage),
      confidence: Number(row.confidence),
      status: row.status,
      dimensionKey: row.dimension_key ?? 'all',
      dimensionLabel: row.dimension_label ?? null,
      numerator: row.numerator === null || row.numerator === undefined ? null : Number(row.numerator),
      denominator: row.denominator === null || row.denominator === undefined ? null : Number(row.denominator),
      outputDigest: row.output_digest ?? undefined,
      evidence: Array.isArray(row.evidence) ? row.evidence : [],
    };
  });
  const normalizedDefinitions = (definitions ?? []).map((definition) => definitionFromRow(definition as Record<string, unknown>));
  const trends = normalizedDefinitions.map((definition) => summarizeTrend(definition, normalizedSnapshots.filter((snapshot) => snapshot.indicatorCode === definition.code)));
  const alerts = persistedAlerts?.length ? persistedAlerts : Array.isArray(run.metadata?.alerts) ? run.metadata.alerts : normalizedDefinitions.map((definition) => buildAlert(definition, trends.find((trend) => trend.indicatorCode === definition.code) as IndicatorTrend, normalizedSnapshots.filter((snapshot) => snapshot.indicatorCode === definition.code)));
  return { run, definitions: normalizedDefinitions, snapshots: normalizedSnapshots, trends, alerts, dataQuality: run.metadata?.data_quality ?? null, insights: insights ?? [] };
}

export async function recordDecision(client: DecisionAnalysisClient, input: { insightId: string; decision: string; expectedOutcome?: string; ownerId?: string; dueDate?: string; createdBy?: string }) {
  const { data, error } = await client.schema('analytics').from('decision_record').insert({ insight_id: input.insightId, decision: input.decision.trim(), expected_outcome: input.expectedOutcome?.trim() || null, owner_id: input.ownerId ?? null, due_date: input.dueDate ?? null, created_by: input.createdBy ?? null }).select('*').single();
  if (error) throw error;
  return data;
}

export async function recordScenario(client: DecisionAnalysisClient, input: {
  scenario: DecisionScenario;
  createdBy?: string | null;
}) {
  const { data, error } = await client.schema('analytics').from('scenario').insert({
    id: input.scenario.id,
    baseline_run_id: input.scenario.baselineRunId,
    name: input.scenario.name,
    indicator_code: input.scenario.indicatorCode,
    assumptions: input.scenario.assumptions,
    baseline_value: input.scenario.baselineValue,
    projected_value: input.scenario.projectedValue,
    delta: input.scenario.delta,
    confidence: input.scenario.confidence,
    created_by: input.createdBy ?? null,
  }).select('*').single();
  if (error) throw error;
  return data;
}

export async function persistDecisionScenario(client: DecisionAnalysisClient, scenario: DecisionScenario, createdBy?: string | null) {
  const { data, error } = await client.schema('analytics').from('scenario').insert({ id: scenario.id, baseline_run_id: scenario.baselineRunId, name: scenario.name, indicator_code: scenario.indicatorCode, assumptions: scenario.assumptions, baseline_value: scenario.baselineValue, projected_value: scenario.projectedValue, delta: scenario.delta, confidence: scenario.confidence, created_by: createdBy ?? null }).select('*').single();
  if (error) throw error;
  return data;
}

export async function listDecisionScenarios(client: DecisionAnalysisClient, limit = 50) {
  const { data, error } = await client.schema('analytics').from('scenario').select('*').order('created_at', { ascending: false }).limit(Math.min(Math.max(Math.trunc(limit), 1), 100));
  if (error) throw error;
  return data ?? [];
}
