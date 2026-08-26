import { NextResponse } from "next/server";
import {
  getEmailTemplate,
  saveEmailTemplateVersion,
} from "@rhub/email/templates";
import { logEmailOperationalError } from "@/lib/email-operational-log";
import { createClient } from "@/lib/supabase/server";
import {
  templateErrorResponse,
  templateUnauthorizedResponse,
} from "../api-error";

async function authenticatedClient() {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return null;
  return { client, user };
}

type RouteContext = { params: Promise<{ templateId: string }> };

export async function GET(_request: Request, context: RouteContext) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return templateUnauthorizedResponse();
    const { templateId } = await context.params;
    const result = await getEmailTemplate(templateId, {
      client: auth.client,
      ownerId: auth.user.id,
    });
    return NextResponse.json(result);
  } catch (error) {
    logEmailOperationalError("email_template_load_failed");
    return templateErrorResponse(
      error,
      "Não foi possível carregar o template.",
    );
  }
}

export async function PUT(request: Request, context: RouteContext) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return templateUnauthorizedResponse();
    const { templateId } = await context.params;
    const body = await request.json();
    await saveEmailTemplateVersion(
      {
        template_id: templateId,
        name: body.name,
        document: body.document,
      },
      { client: auth.client, ownerId: auth.user.id },
    );
    const result = await getEmailTemplate(templateId, {
      client: auth.client,
      ownerId: auth.user.id,
    });
    return NextResponse.json(result);
  } catch (error) {
    logEmailOperationalError("email_template_save_failed");
    return templateErrorResponse(error, "Não foi possível salvar o template.");
  }
}
