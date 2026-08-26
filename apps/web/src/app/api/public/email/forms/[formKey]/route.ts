import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { getEmailFormByKey, submitEmailForm } from "@rhub/email";
import {
  fingerprintEmailFormRequest,
  resolveEmailFormCorsOrigin,
} from "@/lib/email-public-request";

function publicHeaders(request: Request) {
  const allowedOrigin = resolveEmailFormCorsOrigin(
    request.headers.get("origin"),
    request.url,
  );
  return {
    ...(allowedOrigin ? { "access-control-allow-origin": allowedOrigin } : {}),
    "access-control-allow-methods": "POST, OPTIONS",
    "access-control-allow-headers": "content-type",
    vary: "Origin",
  };
}

export async function OPTIONS(request: Request) {
  const origin = resolveEmailFormCorsOrigin(
    request.headers.get("origin"),
    request.url,
  );
  if (!origin)
    return NextResponse.json({ error: "origin_not_allowed" }, { status: 403 });
  return new NextResponse(null, {
    status: 204,
    headers: publicHeaders(request),
  });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ formKey: string }> },
) {
  const origin = request.headers.get("origin");
  if (origin && !resolveEmailFormCorsOrigin(origin, request.url)) {
    return NextResponse.json({ error: "origin_not_allowed" }, { status: 403 });
  }
  const contentLength = Number(request.headers.get("content-length") ?? "0");
  if (contentLength > 32_000)
    return NextResponse.json(
      { error: "payload_too_large" },
      { status: 413, headers: publicHeaders(request) },
    );
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!serviceKey || !url)
    return NextResponse.json(
      { error: "form_unavailable" },
      { status: 503, headers: publicHeaders(request) },
    );
  try {
    const { formKey } = await context.params;
    const client = createClient(url, serviceKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const form = await getEmailFormByKey(formKey, { client });
    const { data: allowed, error: limitError } = await client.rpc(
      "reserve_email_form_submission",
      {
        p_form_id: form.id,
        p_fingerprint: fingerprintEmailFormRequest(request, formKey),
        p_limit: Number(process.env.EMAIL_FORM_RATE_LIMIT ?? "10"),
        p_window_seconds: 60,
      },
    );
    if (limitError) throw limitError;
    if (!allowed) {
      return NextResponse.json(
        { error: "rate_limited" },
        { status: 429, headers: publicHeaders(request) },
      );
    }
    const contentType = request.headers.get("content-type") ?? "";
    const payload = contentType.includes("application/json")
      ? await request.json()
      : Object.fromEntries((await request.formData()).entries());
    const result = await submitEmailForm(form, payload, {
      client,
      ownerId: form.owner_id,
    });
    return NextResponse.json(
      { accepted: result.accepted },
      { headers: publicHeaders(request) },
    );
  } catch {
    return NextResponse.json(
      { error: "submission_invalid" },
      { status: 400, headers: publicHeaders(request) },
    );
  }
}
