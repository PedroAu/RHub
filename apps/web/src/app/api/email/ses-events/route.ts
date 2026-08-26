import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { processSesEvent } from "@rhub/email";
import {
  authorizeEmailEventWebhook,
  authorizeSesSnsNotification,
  isSnsSubscriptionConfirmation,
  readSnsSubscribeUrl,
  unwrapSesNotification,
} from "@/lib/email-public-request";
import { logEmailOperationalWarning } from "@/lib/email-operational-log";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 256_000) {
    return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
  }
  let payload: unknown;
  try {
    const body = await request.text();
    if (new TextEncoder().encode(body).byteLength > 256_000)
      return NextResponse.json({ error: "payload_too_large" }, { status: 413 });
    payload = JSON.parse(body);
  } catch {
    return NextResponse.json({ error: "event_invalid" }, { status: 400 });
  }
  const bearerAuthorized = authorizeEmailEventWebhook(
    request.headers.get("authorization"),
    process.env.EMAIL_SES_EVENT_WEBHOOK_SECRET,
  );
  const snsAuthorized = bearerAuthorized
    ? false
    : await authorizeSesSnsNotification(
      payload,
      process.env.EMAIL_SES_SNS_TOPIC_ARN,
      fetch,
      (reason) => console.warn("email_sns_authorization_failed", reason),
    );
  if (!bearerAuthorized && !snsAuthorized) {
    logEmailOperationalWarning("email_sns_event_unauthorized");
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (snsAuthorized && isSnsSubscriptionConfirmation(payload)) {
    const subscribeUrl = readSnsSubscribeUrl(payload);
    if (!subscribeUrl)
      return NextResponse.json(
        { error: "subscription_confirmation_invalid" },
        { status: 400 },
      );
    try {
      const confirmation = await fetch(subscribeUrl, { method: "GET" });
      if (!confirmation.ok)
        return NextResponse.json(
          { error: "subscription_confirmation_failed" },
          { status: 502 },
        );
      return NextResponse.json({ accepted: true, subscription: "confirmed" });
    } catch {
      return NextResponse.json(
        { error: "subscription_confirmation_failed" },
        { status: 502 },
      );
    }
  }
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !url) {
    return NextResponse.json(
      { error: "event_receiver_unavailable" },
      { status: 503 },
    );
  }

  try {
    const event = unwrapSesNotification(payload);
    const client = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const result = await processSesEvent(event, { client });
    return NextResponse.json({
      accepted: true,
      duplicate: result.duplicate,
      status: result.status,
    });
  } catch {
    logEmailOperationalWarning("email_ses_event_rejected");
    return NextResponse.json({ error: "event_invalid" }, { status: 400 });
  }
}
