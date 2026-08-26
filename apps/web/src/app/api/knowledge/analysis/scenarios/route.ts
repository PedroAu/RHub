import { randomUUID } from 'node:crypto';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { buildDecisionScenario, recordScenario } from '@rhub/knowledge';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { logKnowledgeOperationalError } from '@/lib/knowledge-operational-log';

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    const { data: profile } = await supabase.from('profiles').select('papel').eq('id', user.id).maybeSingle();
    if (profile?.papel !== 'gestor_interno') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !key) return NextResponse.json({ error: 'scenario_unavailable' }, { status: 503 });
    const body = await request.json() as Record<string, unknown>;
    const name = typeof body.name === 'string' ? body.name.trim().slice(0, 160) : '';
    const indicatorCode = typeof body.indicatorCode === 'string' ? body.indicatorCode.trim().slice(0, 120) : '';
    const baselineValue = body.baselineValue === null || body.baselineValue === undefined ? null : Number(body.baselineValue);
    const multiplier = body.multiplier === undefined ? 1 : Number(body.multiplier);
    const additive = body.additive === undefined ? 0 : Number(body.additive);
    if (!name || !indicatorCode || (baselineValue !== null && !Number.isFinite(baselineValue)) || !Number.isFinite(multiplier) || !Number.isFinite(additive)) {
      return NextResponse.json({ error: 'scenario_invalid' }, { status: 400 });
    }
    const scenario = buildDecisionScenario({ id: randomUUID(), name, indicatorCode, baselineRunId: typeof body.baselineRunId === 'string' ? body.baselineRunId : null, baselineValue, assumptions: { multiplier, additive }, confidence: Number(body.confidence ?? 0) });
    const admin = createSupabaseClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
    const data = await recordScenario(admin, { scenario, createdBy: user.id });
    return NextResponse.json({ data }, { status: 201 });
  } catch {
    logKnowledgeOperationalError('knowledge_scenario_write_failed');
    return NextResponse.json({ error: 'scenario_failed' }, { status: 500 });
  }
}

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    const { data: profile } = await supabase.from('profiles').select('papel').eq('id', user.id).maybeSingle();
    if (profile?.papel !== 'gestor_interno') return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const { data, error } = await supabase.schema('analytics').from('scenario').select('*').order('created_at', { ascending: false }).limit(100);
    if (error) throw error;
    return NextResponse.json({ data: data ?? [] });
  } catch {
    logKnowledgeOperationalError('knowledge_scenario_read_failed');
    return NextResponse.json({ error: 'scenario_read_failed' }, { status: 500 });
  }
}
