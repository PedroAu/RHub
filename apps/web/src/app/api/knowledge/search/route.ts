import { NextResponse } from 'next/server';
import { searchKnowledge } from '@rhub/knowledge';
import { createClient } from '@/lib/supabase/server';

function asLimit(value: unknown, fallback = 20): number {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? Math.min(Math.max(Math.trunc(parsed), 1), 100) : fallback;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });

    const body = await request.json() as Record<string, unknown>;
    const query = typeof body.query === 'string' ? body.query.trim() : '';
    const mode = body.mode === 'semantic' || body.mode === 'text' ? body.mode : 'hybrid';
    const filters = body.filters && typeof body.filters === 'object' ? body.filters as Record<string, string | undefined> : {};
    const embedding = Array.isArray(body.embedding) && body.embedding.length === 384 && body.embedding.every((item) => typeof item === 'number')
      ? body.embedding as number[]
      : undefined;
    if (!query && !embedding) return NextResponse.json({ error: 'query_or_embedding_required' }, { status: 400 });

    const results = await searchKnowledge(supabase, {
      query, mode, filters, currentOnly: body.currentOnly !== false,
      limit: asLimit(body.limit), cursor: typeof body.cursor === 'string' ? body.cursor : undefined, embedding,
    });
    return NextResponse.json({ data: results });
  } catch (error) {
    console.error('knowledge search failed', error instanceof Error ? error.message : 'unknown_error');
    return NextResponse.json({ error: 'knowledge_search_failed' }, { status: 500 });
  }
}
