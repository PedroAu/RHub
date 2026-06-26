import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export async function GET() {
  try {
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    // Simple health check query
    const { error } = await supabase.from("profiles").select("*").limit(1);

    if (error) {
      return NextResponse.json(
        {
          status: "error",
          db: "disconnected",
          error: error.message,
          ts: new Date().toISOString(),
        },
        { status: 500 }
      );
    }

    return NextResponse.json({
      status: "ok",
      db: "connected",
      ts: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        db: "disconnected",
        error: error instanceof Error ? error.message : "Unknown error",
        ts: new Date().toISOString(),
      },
      { status: 500 }
    );
  }
}
