import { NextResponse } from "next/server";
import { createEmailTemplate, listEmailTemplates } from "@rhub/email/templates";
import { logEmailOperationalError } from "@/lib/email-operational-log";
import { createClient } from "@/lib/supabase/server";
import {
  templateErrorResponse,
  templateUnauthorizedResponse,
} from "./api-error";

async function authenticatedClient() {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return null;
  return { client, user };
}

export async function GET() {
  try {
    const auth = await authenticatedClient();
    if (!auth) return templateUnauthorizedResponse();
    const templates = await listEmailTemplates({
      client: auth.client,
      ownerId: auth.user.id,
    });
    return NextResponse.json(templates);
  } catch (error) {
    logEmailOperationalError("email_template_list_failed");
    return templateErrorResponse(
      error,
      "Não foi possível carregar os templates.",
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return templateUnauthorizedResponse();
    const body = await request.json();
    const result = await createEmailTemplate(body, {
      client: auth.client,
      ownerId: auth.user.id,
    });
    return NextResponse.json(result, { status: 201 });
  } catch (error) {
    logEmailOperationalError("email_template_create_failed");
    return templateErrorResponse(error, "Não foi possível criar o template.");
  }
}
