import { NextResponse } from "next/server";
import { validateWarehouseFact } from "@rhub/knowledge";
import { createClient } from "@/lib/supabase/server";
import { logKnowledgeOperationalError } from "@/lib/knowledge-operational-log";

export async function POST(
  request: Request,
  context: { params: Promise<{ factId: string }> },
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user)
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const { factId } = await context.params;
    const body = (await request.json()) as Record<string, unknown>;
    if (body.status !== "validated" && body.status !== "rejected")
      return NextResponse.json({ error: "invalid_status" }, { status: 400 });
    const note =
      typeof body.note === "string" ? body.note.slice(0, 1000) : undefined;
    return NextResponse.json({
      data: await validateWarehouseFact(supabase, factId, body.status, note),
    });
  } catch {
    logKnowledgeOperationalError("knowledge_fact_validation_failed");
    return NextResponse.json(
      { error: "warehouse_validation_failed" },
      { status: 500 },
    );
  }
}
