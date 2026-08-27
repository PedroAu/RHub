import { NextResponse } from "next/server";
import { z } from "zod";
import {
  addEmailContact,
  CreateEmailContactSchema,
  EmailContactFilterSchema,
  listEmailContacts,
} from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { logEmailOperationalError } from "@/lib/email-operational-log";
import { contactsError, contactsUnauthorized } from "./api-error";

async function authenticatedClient() {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  return user ? { client, user } : null;
}

const ContactQuerySchema = z.object({
  status: z.string().optional(),
  origin: z.string().optional(),
  list: z.string().optional(),
  tags: z.array(z.string()).optional(),
  dynamic_segment_id: z.string().uuid().optional(),
  limit: z.coerce.number().int().positive().max(1_000).default(250),
});

export async function GET(request: Request) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const url = new URL(request.url);
    const filter = EmailContactFilterSchema.parse(
      ContactQuerySchema.parse({
        status: url.searchParams.get("status") || undefined,
        origin: url.searchParams.get("origin") || undefined,
        list: url.searchParams.get("list") || undefined,
        tags: url.searchParams.getAll("tag").filter(Boolean),
        dynamic_segment_id:
          url.searchParams.get("dynamic_segment_id") || undefined,
        limit: url.searchParams.get("limit") || undefined,
      }),
    );
    const contacts = await listEmailContacts(filter, {
      client: auth.client,
      ownerId: auth.user.id,
    });
    return NextResponse.json({ contacts });
  } catch (error) {
    logEmailOperationalError("email_contact_list_failed");
    return contactsError(error, "Não foi possível carregar os contatos.");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const input = CreateEmailContactSchema.parse(await request.json());
    const contact = await addEmailContact(input, {
      client: auth.client,
      ownerId: auth.user.id,
    });
    return NextResponse.json(contact, { status: 201 });
  } catch (error) {
    logEmailOperationalError("email_contact_create_failed");
    return contactsError(error, "Não foi possível cadastrar o contato.");
  }
}
