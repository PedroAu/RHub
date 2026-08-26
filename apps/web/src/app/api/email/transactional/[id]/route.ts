import { NextResponse } from "next/server";
import { getTransactionalResult } from "@rhub/email";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    return NextResponse.json(
      await getTransactionalResult((await context.params).id, {
        client,
        ownerId: user.id,
      }),
    );
  } catch {
    return NextResponse.json(
      { error: "transactional_not_found" },
      { status: 404 },
    );
  }
}
