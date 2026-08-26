import { NextResponse } from "next/server";
import { searchFacts } from "@rhub/knowledge";
import { createClient } from "@/lib/supabase/server";
import { logKnowledgeOperationalError } from "@/lib/knowledge-operational-log";

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user)
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const body = (await request.json()) as Record<string, unknown>;
    const filters =
      body.filters && typeof body.filters === "object"
        ? (body.filters as Record<string, string | undefined>)
        : {};
    const rawLimit =
      typeof body.limit === "number" ? body.limit : Number(body.limit ?? 50);
    const limit = Number.isFinite(rawLimit)
      ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100)
      : 50;
    return NextResponse.json({
      data: await searchFacts(supabase, filters, limit),
    });
  } catch {
    logKnowledgeOperationalError("knowledge_facts_search_failed");
    return NextResponse.json(
      { error: "warehouse_search_failed" },
      { status: 500 },
    );
  }
}
