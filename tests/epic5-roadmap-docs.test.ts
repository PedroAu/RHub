import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const storyArtifacts = [
  ['5.1', 'docs/research/5.1-roi-canal-data-readiness.md', 'docs/specs/5.1-roi-canal-metric.md'],
  ['5.2', 'docs/decisions/5.2-metrica-carga-area.md'],
  ['5.3', 'docs/specs/5.3-document-templates.md'],
  ['5.4', 'docs/specs/5.4-logistica-escopo.md'],
  ['5.5', 'docs/research/5.5-nfse-portal-viability.md'],
  ['5.6', 'docs/decisions/5.6-materiais-assinaturas-decision.md'],
] as const;

describe('Epic 5 roadmap deliverables', () => {
  it.each(storyArtifacts)('has a traceable deliverable for Story %s', (_story, ...artifacts) => {
    for (const artifact of artifacts) {
      const absolutePath = path.join(repoRoot, artifact);
      expect(existsSync(absolutePath), artifact).toBe(true);
      expect(readFileSync(absolutePath, 'utf8')).toMatch(/Status|status/i);
    }
  });

  it('keeps undecided features gated and recognizes Story 5.2 as authorized Phase 2', () => {
    const stories = [1, 2, 3, 4, 5, 6].map((id) =>
      readFileSync(path.join(repoRoot, `docs/stories/5.${id}.${['roi-por-canal', 'capacidade-contratacao', 'geracao-automatica-de-documentos', 'logistica-entrega', 'emissao-de-nfs-e', 'produtos-novos-materiais-e-assinaturas'][id - 1]}.story.md`), 'utf8'),
    );

    for (const [index, story] of stories.entries()) {
      if (index === 1) {
        expect(story).toMatch(/PHASE 2 AUTHORIZED/);
      } else {
        expect(story).toMatch(/OUT OF MVP/);
      }
      expect(story).toMatch(/Precondição de desbloqueio|precondição/i);
    }
  });

  it('records the approved ROI acquisition contract for Story 5.1', () => {
    const decision = readFileSync(
      path.join(repoRoot, 'docs/specs/5.1-roi-canal-metric.md'),
      'utf8',
    );

    expect(decision).toMatch(/Status:\*\* `APPROVED/);
    expect(decision).toMatch(/resultado_incremental_canal \/ investimento_marketing_canal/);
    expect(decision).toMatch(/ROAS/);
    expect(decision).toMatch(/coorte mensal/i);
    expect(decision).toMatch(/investimento de marketing igual a zero[\s\S]*`indisponível`/i);
  });
});
