import { createHash } from 'node:crypto';
import type { EmbeddingProvider } from './types.ts';

/**
 * Deterministic test/local fallback. It is intentionally not advertised as a
 * semantic model and must not be persisted as the pilot model. Production
 * callers should inject a local multilingual-e5-small provider; if unavailable,
 * the service uses full-text search instead of silently storing fake vectors.
 */
export class DeterministicEmbeddingProvider implements EmbeddingProvider {
  readonly modelName = 'rhub-deterministic-test';
  readonly modelRevision = '1';
  readonly dimension: number;

  constructor(dimension = 384) { this.dimension = dimension; }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((text) => {
      const values = Array.from({ length: this.dimension }, (_, index) => {
        const hash = createHash('sha256').update(`${index}:${text}`).digest();
        return (hash[index % hash.length] / 255) * 2 - 1;
      });
      const norm = Math.sqrt(values.reduce((sum, value) => sum + value * value, 0)) || 1;
      return values.map((value) => value / norm);
    });
  }
}
