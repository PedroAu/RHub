import { NextResponse } from "next/server";
import { importEmailContactsCsv } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { logEmailOperationalError } from "@/lib/email-operational-log";
import { contactsError, contactsUnauthorized } from "../api-error";

async function authenticatedClient() {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  return user ? { client, user } : null;
}

export async function POST(request: Request) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof Blob) || !file.size)
      throw new SyntaxError("csv_required");
    if ("name" in file && !String(file.name).toLowerCase().endsWith(".csv"))
      throw new SyntaxError("csv_required");
    if (file.size > 5 * 1024 * 1024) throw new SyntaxError("csv_too_large");
    const report = await importEmailContactsCsv(await file.text(), {
      client: auth.client,
      ownerId: auth.user.id,
      updateExisting: form.get("updateExisting") === "true",
    });
    return NextResponse.json(report, { status: 201 });
  } catch (error) {
    logEmailOperationalError("email_contact_import_failed");
    return contactsError(error, "Não foi possível importar o CSV.");
  }
}
