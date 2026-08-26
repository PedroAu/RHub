import { NextResponse } from 'next/server';
import { recordDecision } from '@rhub/knowledge';
import { createClient } from '@/lib/supabase/server';
import { logKnowledgeOperationalError } from '@/lib/knowledge-operational-log';

function stringField(value: unknown, maxLength: number): string | undefined {
  if (typeof value !== 'string') return undefined;
  const normalized = value.trim();
  return normalized.length > 0 && normalized.length <= maxLength ? normalized : undefined;
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    const { data: profile } = await supabase.from('profiles').select('papel').eq('id', user.id).maybeSingle();
    if (profile?.papel !== 'gestor_interno') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const body = await request.json() as Record<string, unknown>;
    const insightId = stringField(body.insightId, 80);
    const decision = stringField(body.decision, 4000);
    if (!insightId || !decision) return NextResponse.json({ error: 'decision_and_insight_required' }, { status: 400 });
    const data = await recordDecision(supabase, {
      insightId,
      decision,
      expectedOutcome: stringField(body.expectedOutcome, 4000),
      ownerId: stringField(body.ownerId, 80) ?? user.id,
      dueDate: stringField(body.dueDate, 10),
      createdBy: user.id,
    });
    return NextResponse.json({ data }, { status: 201 });
  } catch {
    logKnowledgeOperationalError('knowledge_decision_record_failed');
    return NextResponse.json({ error: 'knowledge_decision_record_failed' }, { status: 500 });
  }
}
