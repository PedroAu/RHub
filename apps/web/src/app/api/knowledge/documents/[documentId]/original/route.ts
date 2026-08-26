import { NextResponse } from "next/server";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { logKnowledgeOperationalError } from "@/lib/knowledge-operational-log";

const BUCKET = "knowledge-originals-private";
const SIGNED_URL_TTL_SECONDS = 300;

export async function GET(
  _request: Request,
  context: { params: Promise<{ documentId: string }> },
) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user)
      return NextResponse.json({ error: "unauthorized" }, { status: 401 });
    const { documentId } = await context.params;
    const { data: original, error: originalError } = await supabase.rpc(
      "get_knowledge_original",
      { p_document_id: documentId },
    );
    if (originalError) throw originalError;
    const record = Array.isArray(original) ? original[0] : original;
    if (!record)
      return NextResponse.json(
        { error: "document_not_found" },
        { status: 404 },
      );
    if (
      record.storage_state !== "uploaded" ||
      typeof record.storage_object_path !== "string" ||
      !record.storage_object_path ||
      record.storage_object_path.startsWith("/") ||
      record.storage_object_path.includes("..")
    ) {
      return NextResponse.json({ error: "original_on_hd" }, { status: 409 });
    }
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!url || !serviceRoleKey)
      return NextResponse.json(
        { error: "storage_signing_unavailable" },
        { status: 503 },
      );
    const admin = createSupabaseClient(url, serviceRoleKey);
    const { data: signed, error: signedError } = await admin.storage
      .from(BUCKET)
      .createSignedUrl(record.storage_object_path, SIGNED_URL_TTL_SECONDS);
    if (signedError) throw signedError;
    return NextResponse.json({
      data: { signedUrl: signed.signedUrl, expiresIn: SIGNED_URL_TTL_SECONDS },
    });
  } catch {
    logKnowledgeOperationalError("knowledge_original_signing_failed");
    return NextResponse.json(
      { error: "knowledge_original_unavailable" },
      { status: 500 },
    );
  }
}
