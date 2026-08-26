import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  createEmailForm,
  getEmailFormByKey,
  submitEmailForm,
} from "../../packages/email/src/forms.ts";

const describeIf =
  process.env.RUN_SUPABASE_INTEGRATION === "1" ? describe : describe.skip;
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceRole =
  process.env.SUPABASE_SERVICE_ROLE_KEY ?? process.env.SUPABASE_SERVICE_ROLE;
if (
  process.env.RUN_SUPABASE_INTEGRATION === "1" &&
  (!url || !anonKey || !serviceRole)
)
  throw new Error("email_form_integration_requires_supabase_credentials");

describeIf("EMAIL-6 embedded forms", () => {
  let service: SupabaseClient;
  let userClient: SupabaseClient;
  let userId: string;
  beforeAll(async () => {
    service = createClient(url!, serviceRole!);
    userClient = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const login = `email6-${Date.now()}@example.com`;
    const { data, error } = await service.auth.admin.createUser({
      email: login,
      password: "TestPassword123!",
      email_confirm: true,
    });
    if (error) throw error;
    userId = data.user.id;
    const { error: signInError } = await userClient.auth.signInWithPassword({
      email: login,
      password: "TestPassword123!",
    });
    if (signInError) throw signInError;
  });
  afterAll(async () => {
    await userClient?.auth.signOut();
    if (userId) await service?.auth.admin.deleteUser(userId);
  });

  it("creates a form and accepts valid consented submissions without exposing internals", async () => {
    const form = await createEmailForm(
      {
        name: "Landing",
        origin: "landing",
        fields: [
          { name: "email", label: "E-mail", required: true, type: "email" },
          { name: "full_name", label: "Nome", required: false, type: "text" },
        ],
      },
      { client: userClient, ownerId: userId },
    );
    const loaded = await getEmailFormByKey(form.form_key, { client: service });
    const result = await submitEmailForm(
      loaded,
      {
        email: `form-${Date.now()}@example.com`,
        full_name: "Form user",
        consent: true,
      },
      { client: service, ownerId: userId },
    );
    expect(result.accepted).toBe(true);
    await expect(
      submitEmailForm(
        loaded,
        { email: "invalid", consent: true },
        { client: service, ownerId: userId },
      ),
    ).rejects.toThrow();
    await expect(
      submitEmailForm(
        loaded,
        { email: `no-consent-${Date.now()}@example.com` },
        { client: service, ownerId: userId },
      ),
    ).rejects.toThrow("form_consent_required");
  });
});
