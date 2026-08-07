import { createHash } from 'node:crypto';
import type { EmbeddingProvider } from './types.ts';

export interface LocalE5EmbeddingOptions {
  modelPath: string;
  modelRevision?: string;
  modelName?: string;
}

/**
 * Local-only adapter for intfloat/multilingual-e5-small (384 dimensions).
 * `modelPath` must point to a pre-provisioned Transformers.js/ONNX model or a
 * locally cached model identifier. Remote model downloads are deliberately
 * disabled so document text never leaves the controlled environment.
 */
export class LocalE5EmbeddingProvider implements EmbeddingProvider {
  readonly modelName: string;
  readonly modelRevision: string;
  readonly dimension = 384;
  private readonly modelPath: string;
  private extractorPromise?: Promise<any>;

  constructor(options: LocalE5EmbeddingOptions) {
    this.modelPath = options.modelPath;
    this.modelName = options.modelName ?? 'intfloat/multilingual-e5-small';
    this.modelRevision = options.modelRevision ?? 'pilot-384';
  }

  private async extractor(): Promise<any> {
    this.extractorPromise ??= (async () => {
      const transformers = await import('@huggingface/transformers');
      transformers.env.allowRemoteModels = false;
      transformers.env.allowLocalModels = true;
      // The pilot provisions the quantized ONNX artifact (`model_quantized.onnx`)
      // to keep local memory and disk usage compatible with the Free-tier guard.
      // Explicit dtype selection also prevents Transformers.js from looking for
      // the much larger fp32 `model.onnx` when the provider is offline.
      return transformers.pipeline('feature-extraction', this.modelPath, { dtype: 'q8', local_files_only: true, revision: this.modelRevision });
    })();
    return this.extractorPromise;
  }

  private async embedPrefixed(texts: string[], prefix: 'query' | 'passage'): Promise<number[][]> {
    const output = await (await this.extractor())(texts.map((text) => `${prefix}: ${text}`), { pooling: 'mean', normalize: true });
    const rows = output.tolist() as unknown;
    if (!Array.isArray(rows)) throw new Error('embedding_output_invalid');
    const normalizedRows = rows.length > 0 && typeof rows[0] === 'number' ? [rows] : rows;
    const vectors = normalizedRows.map((row) => Array.from(row as number[]));
    if (vectors.some((vector) => vector.length !== this.dimension || vector.some((value) => !Number.isFinite(value)))) throw new Error('embedding_dimension_must_be_384');
    return vectors;
  }

  async embed(texts: string[]): Promise<number[][]> {
    return this.embedPrefixed(texts, 'passage');
  }

  async embedQuery(text: string): Promise<number[]> {
    const [vector] = await this.embedPrefixed([text], 'query');
    return vector;
  }
}

export function localEmbeddingProviderFromEnv(env: NodeJS.ProcessEnv = process.env): LocalE5EmbeddingProvider | undefined {
  const modelPath = env.EPIC6_EMBEDDING_MODEL_PATH?.trim();
  return modelPath ? new LocalE5EmbeddingProvider({ modelPath, modelRevision: env.EPIC6_EMBEDDING_MODEL_REVISION }) : undefined;
}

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
