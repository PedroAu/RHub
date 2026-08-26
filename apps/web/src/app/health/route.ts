import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const dynamic = "force-dynamic";
const HEALTH_TIMEOUT_MS = 3_000;

function healthResponse(
  status: "ok" | "error",
  db: "connected" | "disconnected",
  code = 200,
) {
  return NextResponse.json(
    {
      status,
      db,
      ts: new Date().toISOString(),
    },
    {
      status: code,
      headers: { "Cache-Control": "no-store" },
    },
  );
}

export async function GET() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), HEALTH_TIMEOUT_MS);

  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? "",
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
      { global: { fetch: (input, init) => fetch(input, { ...init, signal: controller.signal }) } },
    );
    const { data, error } = await supabase.rpc("health_check");

    if (error || data !== true) {
      return healthResponse("error", "disconnected", 500);
    }

    return healthResponse("ok", "connected");
  } catch {
    return healthResponse("error", "disconnected", 500);
  } finally {
    clearTimeout(timeout);
  }
}
