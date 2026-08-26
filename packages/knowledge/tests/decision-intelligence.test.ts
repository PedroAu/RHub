import { describe, expect, it } from 'vitest';
import {
  DEFAULT_DECISION_INDICATORS,
  aggregateIndicator,
  buildDecisionAnalysis,
  buildDecisionScenario,
  buildAlert,
  decisionSourceDigest,
  parseDecisionFact,
  resolveDecisionEntities,
  summarizeTrend,
  type DecisionFact,
} from '../src/decision-intelligence.ts';

const fact = (overrides: Partial<DecisionFact> = {}): DecisionFact => ({
  id: 'fact-1',
  factCode: 'net_amount',
  categoryCode: 'nfe_xml',
  valueKind: 'numeric',
  numericValue: 100,
  dateValue: null,
  confidence: 0.9,
  validationStatus: 'validated',
  sensitivity: 'internal',
  entityLabel: null,
  entityKey: null,
  observedAt: null,
  periodStart: '2026-01-15',
  periodEnd: '2026-01-15',
  documentId: 'document-1',
  documentVersionId: 'version-1',
  sourcePath: 'NFe/2026-01.xml',
  pageStart: 1,
  pageEnd: 1,
  createdAt: '2026-01-20T00:00:00.000Z',
  ...overrides,
});

describe('decision intelligence pure domain', () => {
  it('excludes pending, rejected, quarantined and low-confidence facts while preserving coverage', () => {
    const definition = DEFAULT_DECISION_INDICATORS[0];
    const snapshots = aggregateIndicator([
      fact(),
      fact({ id: 'fact-2', numericValue: 200, validationStatus: 'pending' }),
      fact({ id: 'fact-3', numericValue: 300, validationStatus: 'rejected' }),
      fact({ id: 'fact-4', numericValue: 400, sensitivity: 'quarantined' }),
      fact({ id: 'fact-5', numericValue: 500, confidence: 0.5 }),
    ], definition);

    expect(snapshots).toHaveLength(1);
    expect(snapshots[0]).toMatchObject({ value: 100, sampleCount: 5, eligibleCount: 1, coverage: 0.2, status: 'insufficient_data' });
    expect(snapshots[0].evidence).toHaveLength(1);
  });

  it('returns insufficient data instead of inventing a trend', () => {
    const definition = DEFAULT_DECISION_INDICATORS[0];
    const snapshots = aggregateIndicator([fact()], definition);
    expect(summarizeTrend(definition, snapshots)).toMatchObject({ direction: 'insufficient_data', delta: null, percentChange: null });
  });

  it('builds deterministic analysis and source digest regardless of input order', () => {
    const facts = [
      fact(),
      fact({ id: 'fact-2', periodStart: '2026-02-15', periodEnd: '2026-02-15', numericValue: 150 }),
    ];
    const first = buildDecisionAnalysis(facts, [DEFAULT_DECISION_INDICATORS[0]], '2026-02-25T00:00:00.000Z');
    const second = buildDecisionAnalysis([...facts].reverse(), [DEFAULT_DECISION_INDICATORS[0]], '2026-02-25T00:00:00.000Z');
    expect(first.snapshots).toEqual(second.snapshots);
    expect(first.trends).toEqual(second.trends);
    expect(decisionSourceDigest(facts)).toBe(decisionSourceDigest([...facts].reverse()));
  });

  it('rejects malformed or unauthorized fact rows at the parser boundary', () => {
    expect(parseDecisionFact({ fact_id: 'missing-required-fields' })).toBeNull();
    expect(parseDecisionFact({
      fact_id: 'fact-1', fact_code: 'net_amount', category_code: 'nfe_xml',
      value_kind: 'numeric', validation_status: 'validated', sensitivity: 'internal',
      document_id: 'document-1', document_version_id: 'version-1',
      numeric_value: '125.40', source_path: 'safe/source.xml',
    })).toMatchObject({ id: 'fact-1', numericValue: 125.4 });
    expect(parseDecisionFact({
      fact_id: 'fact-2', fact_code: 'net_amount', category_code: 'nfe_xml',
      value_kind: 'numeric', validation_status: 'validated', sensitivity: 'secret',
      document_id: 'document-1', document_version_id: 'version-1',
    })).toBeNull();
  });

  it('keeps alert state explicit and resolves accepted, candidate and unresolved entities', () => {
    const definition = DEFAULT_DECISION_INDICATORS[0];
    const snapshots = aggregateIndicator([
      fact(),
      fact({ id: 'fact-2', periodStart: '2026-02-15', periodEnd: '2026-02-15', numericValue: 150 }),
    ], definition);
    const trend = summarizeTrend(definition, snapshots);
    expect(buildAlert(definition, trend, snapshots).status).toBe('open');
    expect(resolveDecisionEntities([
      { id: 'a', entityType: 'cliente', rawLabel: 'José da Silva' },
      { id: 'b', entityType: 'cliente', rawLabel: 'José' },
      { id: 'c', entityType: 'cliente', rawLabel: 'Empresa inexistente' },
    ], [
      { key: 'cli-1', entityType: 'cliente', label: 'Jose da Silva' },
      { key: 'cli-2', entityType: 'cliente', label: 'José Santos' },
    ]).map((item) => item.status)).toEqual(['accepted', 'candidate', 'unresolved']);
  });

  it('projects a scenario without changing the baseline', () => {
    expect(buildDecisionScenario({ id: 'scenario-1', name: 'Base +10%', indicatorCode: 'historical_invoice_revenue', baselineValue: 100, assumptions: { multiplier: 1.1 }, confidence: 0.8 })).toMatchObject({ baselineValue: 100, projectedValue: 110, delta: 10, confidence: 0.8 });
  });
});
