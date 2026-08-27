import { NextResponse } from "next/server";
import {
  deleteEmailContact,
  getEmailContactWithAudience,
  replaceEmailContactAudience,
  updateEmailContact,
  UpdateEmailContactSchema,
} from "@rhub/email";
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

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ contactId: string }> },
) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const { contactId } = await params;
    const body = await request.json();
    const input = UpdateEmailContactSchema.parse({ ...body, id: contactId });
    const { lists, tags, ...contactInput } = input;
    const hasContactChanges = Object.keys(contactInput).some(
      (key) => key !== "id",
    );
    const existing = hasContactChanges
      ? null
      : await getEmailContactWithAudience(contactId, {
          client: auth.client,
          ownerId: auth.user.id,
        });
    if (!hasContactChanges && !existing)
      return contactsError({ code: "PGRST116" });
    const contact = hasContactChanges
      ? await updateEmailContact(contactInput, {
          client: auth.client,
          ownerId: auth.user.id,
        })
      : existing!.contact;
    if (lists !== undefined || tags !== undefined) {
      await replaceEmailContactAudience(
        {
          id: contact.id,
          lists: lists ?? [],
          tags: tags ?? [],
        },
        { client: auth.client, ownerId: auth.user.id },
      );
    }
    return NextResponse.json(contact);
  } catch (error) {
    logEmailOperationalError("email_contact_update_failed");
    return contactsError(error, "Não foi possível atualizar o contato.");
  }
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ contactId: string }> },
) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const { contactId } = await params;
    const result = await getEmailContactWithAudience(contactId, {
      client: auth.client,
      ownerId: auth.user.id,
    });
    if (!result) return contactsError({ code: "PGRST116" });
    return NextResponse.json(result);
  } catch (error) {
    logEmailOperationalError("email_contact_list_failed");
    return contactsError(error, "Não foi possível carregar o contato.");
  }
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ contactId: string }> },
) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const { contactId } = await params;
    const result = await deleteEmailContact(contactId, {
      client: auth.client,
      ownerId: auth.user.id,
    });
    return NextResponse.json(result);
  } catch (error) {
    logEmailOperationalError("email_contact_delete_failed");
    return contactsError(error, "Não foi possível excluir o contato.");
  }
}
