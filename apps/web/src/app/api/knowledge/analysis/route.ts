import { NextResponse } from 'next/server';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { getLatestDecisionAnalysis, publishDecisionAnalysis } from '@rhub/knowledge';
import { createClient } from '@/lib/supabase/server';
import { logKnowledgeOperationalError } from '@/lib/knowledge-operational-log';

async function authenticatedGestor() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, forbidden: false };
  const { data: profile } = await supabase.from('profiles').select('papel').eq('id', user.id).maybeSingle();
  return { supabase, user, forbidden: profile?.papel !== 'gestor_interno' };
}

export async function GET() {
  try {
    const { supabase, user, forbidden } = await authenticatedGestor();
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (forbidden) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const data = await getLatestDecisionAnalysis(supabase);
    return NextResponse.json({ data });
  } catch {
    logKnowledgeOperationalError('knowledge_analysis_read_failed');
    return NextResponse.json({ error: 'knowledge_analysis_unavailable' }, { status: 500 });
  }
}

function isoDate(value: unknown): string | undefined {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return undefined;
    return value;
}

export async function POST(request: Request) {
  try {
    const { supabase, user, forbidden } = await authenticatedGestor();
    if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
    if (forbidden) return NextResponse.json({ error: 'forbidden' }, { status: 403 });
    const serviceUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!serviceUrl || !serviceKey) return NextResponse.json({ error: 'analysis_publish_unavailable' }, { status: 503 });
    const body = await request.json() as Record<string, unknown>;
    const admin = createSupabaseClient(serviceUrl, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
    const data = await publishDecisionAnalysis(admin, {
      requestedBy: user.id,
      periodStart: isoDate(body.periodStart),
      periodEnd: isoDate(body.periodEnd),
    });
    return NextResponse.json({ data }, { status: data.replayed ? 200 : 201 });
  } catch {
    logKnowledgeOperationalError('knowledge_analysis_publish_failed');
    return NextResponse.json({ error: 'knowledge_analysis_publish_failed' }, { status: 500 });
  }
}
