import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { runEmailRetention } from "@rhub/email";
import { authorizeEmailEventWebhook } from "@/lib/email-public-request";
import { logEmailOperationalError } from "@/lib/email-operational-log";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function GET(request: Request) {
  if (
    !authorizeEmailEventWebhook(
      request.headers.get("authorization"),
      process.env.CRON_SECRET,
    )
  ) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    return NextResponse.json({ error: "job_unavailable" }, { status: 503 });
  }
  try {
    const client = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const result = await runEmailRetention({}, { client });
    return NextResponse.json(result);
  } catch {
    logEmailOperationalError("email_retention_job_failed");
    return NextResponse.json({ error: "job_failed" }, { status: 500 });
  }
}
