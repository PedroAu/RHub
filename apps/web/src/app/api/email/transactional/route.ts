import { NextResponse } from "next/server";
import {
  readSesConfiguration,
  SesTransportAdapter,
  submitTransactionalEmail,
  transactionalPublicError,
} from "@rhub/email";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  try {
    const sesConfiguration = readSesConfiguration();
    const transport = new SesTransportAdapter({
      configuration: sesConfiguration,
    });
    const result = await submitTransactionalEmail(await request.json(), {
      client,
      ownerId: user.id,
      transport,
      from: sesConfiguration.from,
    });
    return NextResponse.json(result, { status: result.duplicate ? 200 : 202 });
  } catch (error) {
    return NextResponse.json(
      {
        error: transactionalPublicError(error),
      },
      { status: 400 },
    );
  }
}
