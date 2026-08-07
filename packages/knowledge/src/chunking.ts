import { createHash } from 'node:crypto';
import type { Chunk } from './types.ts';

export interface ChunkingOptions {
  targetTokens?: number;
  overlapTokens?: number;
  version?: string;
}

function tokenCount(text: string): number {
  return text.trim() ? text.trim().split(/\s+/u).length : 0;
}

export function chunkText(text: string, options: ChunkingOptions = {}): Chunk[] {
  const target = options.targetTokens ?? 900;
  const overlap = Math.min(options.overlapTokens ?? 120, target - 1);
  const words = text.split(/\s+/u).filter(Boolean);
  const chunks: Chunk[] = [];
  let startWord = 0;
  let charCursor = 0;
  while (startWord < words.length) {
    const endWord = Math.min(startWord + target, words.length);
    const piece = words.slice(startWord, endWord).join(' ');
    const charStart = text.indexOf(words[startWord], charCursor);
    const charEnd = charStart + piece.length;
    const locatorDigest = createHash('sha256').update(`${charStart}:${charEnd}:${piece}`).digest('hex');
    chunks.push({ ordinal: chunks.length, text: piece, tokenCount: tokenCount(piece), locator: { charStart, charEnd, locatorDigest } });
    if (endWord >= words.length) break;
    startWord = endWord - overlap;
    charCursor = Math.max(charEnd - piece.length, 0);
  }
  return chunks;
}
