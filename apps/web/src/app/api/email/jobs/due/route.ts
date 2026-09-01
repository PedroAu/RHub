import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import {
  processDueAutomationRuns,
  processDueEmailCampaigns,
  readSesConfiguration,
  SesTransportAdapter,
} from "@rhub/email";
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
    const now = new Date();
    const nowIso = now.toISOString();
    const [
      { data: campaignOwners, error: campaignOwnerError },
      { data: automationOwners, error: automationOwnerError },
      { data: scheduledOwners, error: scheduledOwnerError },
    ] = await Promise.all([
      client
        .from("email_campaign")
        .select("owner_id")
        .eq("status", "scheduled")
        .lte("scheduled_at", nowIso)
        .limit(100),
      client
        .from("email_automation_run")
        .select("owner_id")
        .in("status", ["running", "waiting"])
        .or(`next_run_at.is.null,next_run_at.lte.${nowIso}`)
        .limit(100),
      client
        .from("email_automation")
        .select("owner_id")
        .eq("lifecycle", "active")
        .eq("trigger", "scheduled_date")
        .limit(100),
    ]);
    if (campaignOwnerError) throw campaignOwnerError;
    if (automationOwnerError) throw automationOwnerError;
    if (scheduledOwnerError) throw scheduledOwnerError;

    const configuration = readSesConfiguration();
    const transport = new SesTransportAdapter({ configuration });
    const owners = new Set([
      ...(campaignOwners ?? []).map((row) => row.owner_id as string),
      ...(automationOwners ?? []).map((row) => row.owner_id as string),
      ...(scheduledOwners ?? []).map((row) => row.owner_id as string),
    ]);
    const results = [];
    for (const ownerId of owners) {
      const campaigns = await processDueEmailCampaigns(
        {
          from: configuration.from,
          configuration_set: configuration.configuration_set,
          now,
          limit: 25,
        },
        transport,
        { client, ownerId },
      );
      const automations = await processDueAutomationRuns({
        client,
        ownerId,
        from: configuration.from,
        transport,
        now,
        limit: 50,
      });
      results.push({ owner_id: ownerId, campaigns, automations });
    }
    return NextResponse.json({ processed_owners: owners.size, results });
  } catch {
    logEmailOperationalError("email_due_job_failed");
    return NextResponse.json({ error: "job_failed" }, { status: 500 });
  }
}
