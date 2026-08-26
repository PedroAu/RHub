import { NextResponse } from "next/server";
import { createEmailCampaign, listEmailCampaigns } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { logEmailOperationalError } from "@/lib/email-operational-log";

async function authenticatedClient() {
  const client = await createClient();
  const { data: { user } } = await client.auth.getUser();
  return user ? { client, user } : null;
}

export async function GET() {
  try {
    const auth = await authenticatedClient();
    if (!auth) return NextResponse.json({ message: "Não autenticado." }, { status: 401 });
    return NextResponse.json(await listEmailCampaigns({ client: auth.client, ownerId: auth.user.id }));
  } catch (error) {
    logEmailOperationalError("email_campaign_list_failed");
    return NextResponse.json({ message: "Não foi possível carregar as campanhas." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return NextResponse.json({ message: "Não autenticado." }, { status: 401 });
    const body = await request.json();
    const campaign = await createEmailCampaign({
      name: body.name,
      subject: body.subject,
      template_id: body.template_id,
      template_version_id: body.template_version_id,
      content_snapshot: body.content_snapshot,
      audience: body.audience ?? { status: "active" },
      scheduled_at: body.scheduled_at,
    }, { client: auth.client, ownerId: auth.user.id });
    return NextResponse.json(campaign, { status: 201 });
  } catch (error) {
    logEmailOperationalError("email_campaign_create_failed");
    return NextResponse.json({ message: "Não foi possível preparar a campanha. Verifique nome, assunto, template e audiência." }, { status: 400 });
  }
}
