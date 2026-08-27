import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createDynamicSegment,
  createEmailList,
  createEmailTag,
  deleteDynamicSegment,
  deleteEmailList,
  deleteEmailTag,
  listDynamicSegments,
  listEmailLists,
  listEmailTags,
  updateDynamicSegment,
  updateEmailList,
  updateEmailTag,
} from "@rhub/email";
import { createClient } from "@/lib/supabase/server";
import { logEmailOperationalError } from "@/lib/email-operational-log";
import { contactsError, contactsUnauthorized } from "../contacts/api-error";

async function authenticatedClient() {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  return user ? { client, user } : null;
}

const AudienceKindSchema = z.enum(["list", "tag", "segment"]);
const SegmentDefinitionSchema = z.object({
  all: z
    .array(
      z.object({
        field: z.string().trim().min(1),
        operator: z.enum(["eq", "neq", "contains", "exists"]),
        value: z.unknown().optional(),
      }),
    )
    .max(50)
    .default([]),
});
const AudienceInputSchema = z.object({
  type: AudienceKindSchema,
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  definition: SegmentDefinitionSchema.optional(),
});

export async function GET() {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const [lists, tags, segments] = await Promise.all([
      listEmailLists({ client: auth.client, ownerId: auth.user.id }),
      listEmailTags({ client: auth.client, ownerId: auth.user.id }),
      listDynamicSegments({ client: auth.client, ownerId: auth.user.id }),
    ]);
    return NextResponse.json({ lists, tags, segments });
  } catch (error) {
    logEmailOperationalError("email_audience_list_failed");
    return contactsError(error, "Não foi possível carregar as audiências.");
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const input = AudienceInputSchema.parse(await request.json());
    const options = { client: auth.client, ownerId: auth.user.id };
    if (input.type === "list")
      return NextResponse.json(
        await createEmailList({ name: input.name }, options),
        { status: 201 },
      );
    if (input.type === "tag")
      return NextResponse.json(
        await createEmailTag({ name: input.name }, options),
        { status: 201 },
      );
    if (!input.definition) throw new SyntaxError("segment_definition_required");
    return NextResponse.json(
      await createDynamicSegment(
        { name: input.name, definition: input.definition },
        options,
      ),
      { status: 201 },
    );
  } catch (error) {
    logEmailOperationalError("email_audience_create_failed");
    return contactsError(error, "Não foi possível criar a audiência.");
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const input = AudienceInputSchema.extend({ id: z.string().uuid() }).parse(
      await request.json(),
    );
    const options = { client: auth.client, ownerId: auth.user.id };
    if (input.type === "list")
      return NextResponse.json(
        await updateEmailList(input.id, { name: input.name }, options),
      );
    if (input.type === "tag")
      return NextResponse.json(
        await updateEmailTag(input.id, { name: input.name }, options),
      );
    if (!input.definition) throw new SyntaxError("segment_definition_required");
    return NextResponse.json(
      await updateDynamicSegment(
        input.id,
        { name: input.name, definition: input.definition },
        options,
      ),
    );
  } catch (error) {
    logEmailOperationalError("email_audience_update_failed");
    return contactsError(error, "Não foi possível atualizar a audiência.");
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await authenticatedClient();
    if (!auth) return contactsUnauthorized();
    const url = new URL(request.url);
    const type = AudienceKindSchema.parse(url.searchParams.get("type"));
    const id = z.string().uuid().parse(url.searchParams.get("id"));
    const options = { client: auth.client, ownerId: auth.user.id };
    if (type === "list")
      return NextResponse.json(await deleteEmailList(id, options));
    if (type === "tag")
      return NextResponse.json(await deleteEmailTag(id, options));
    return NextResponse.json(await deleteDynamicSegment(id, options));
  } catch (error) {
    logEmailOperationalError("email_audience_delete_failed");
    return contactsError(error, "Não foi possível remover a audiência.");
  }
}
