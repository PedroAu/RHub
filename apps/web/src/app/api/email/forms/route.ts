import { NextResponse } from "next/server";
import { createEmailForm } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const form = await createEmailForm(await request.json(), {
      client,
      ownerId: user.id,
    });
    return NextResponse.json(form, { status: 201 });
  } catch {
    return NextResponse.json({ error: "invalid_form" }, { status: 400 });
  }
}
