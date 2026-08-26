import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import {
  createEmailTemplate,
  duplicateEmailTemplate,
  getEmailTemplate,
  publishEmailTemplateVersion,
  saveEmailTemplateVersion,
} from "../../packages/email/src/templates.ts";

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
) {
  throw new Error("email_template_integration_requires_supabase_credentials");
}

describeIf("EMAIL-4 templates", () => {
  let service: SupabaseClient;
  let userClient: SupabaseClient;
  let userId: string;
  let login: string;

  beforeAll(async () => {
    service = createClient(url!, serviceRole!);
    userClient = createClient(url!, anonKey!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    login = `email4-${Date.now()}@example.com`;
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

  it("persists, versions, publishes, duplicates and protects all published history", async () => {
    const document = {
      variables: ["{{contact.email}}"],
      blocks: [{ type: "text" as const, text: "Olá {{contact.email}}" }],
    };
    const created = await createEmailTemplate(
      { name: "Boas-vindas", document },
      { client: userClient, ownerId: userId },
    );
    const firstPublished = await publishEmailTemplateVersion(
      created.template.id,
      created.version.id,
      { client: userClient, ownerId: userId },
    );
    expect(firstPublished.version.status).toBe("published");

    const editedDocument = {
      ...document,
      blocks: [
        { type: "text" as const, text: "Olá novamente {{contact.email}}" },
      ],
    };
    const version2 = await saveEmailTemplateVersion(
      {
        template_id: created.template.id,
        name: "Boas-vindas editado",
        document: editedDocument,
      },
      { client: userClient, ownerId: userId },
    );
    const reopened = await getEmailTemplate(created.template.id, {
      client: userClient,
      ownerId: userId,
    });
    expect(reopened.template.name).toBe("Boas-vindas editado");
    expect(reopened.template.current_version_id).toBe(version2.id);
    expect(reopened.version.id).toBe(version2.id);
    expect(reopened.version.document).toEqual(editedDocument);
    const published = await publishEmailTemplateVersion(
      created.template.id,
      version2.id,
      { client: userClient, ownerId: userId },
    );
    expect(published.template.status).toBe("published");
    expect(published.version.status).toBe("published");

    const { data: publishedHistory, error: historyError } = await service
      .from("email_template_version")
      .select("id,status,has_been_published")
      .eq("template_id", created.template.id)
      .order("version", { ascending: true });
    if (historyError) throw historyError;
    expect(publishedHistory).toEqual([
      expect.objectContaining({
        id: created.version.id,
        status: "published",
        has_been_published: true,
      }),
      expect.objectContaining({
        id: version2.id,
        status: "published",
        has_been_published: true,
      }),
    ]);

    const { error: historicalImmutableError } = await service
      .from("email_template_version")
      .update({ html: "<script>historical-mutation</script>" })
      .eq("id", created.version.id);
    expect(historicalImmutableError?.code).toBe("55000");
    const { error: historicalDeleteError } = await service
      .from("email_template_version")
      .delete()
      .eq("id", created.version.id);
    expect(historicalDeleteError?.code).toBe("55000");

    const copy = await duplicateEmailTemplate(created.template.id, {
      client: userClient,
      ownerId: userId,
    });
    expect(copy.template.name).toBe("Boas-vindas editado (cópia)");
    expect(copy.template.id).not.toBe(created.template.id);

    const { error: immutableError } = await service
      .from("email_template_version")
      .update({ html: "<script>blocked</script>" })
      .eq("id", published.version.id);
    expect(immutableError?.code).toBe("55000");

    const { error: aggregateDeleteError } = await service
      .from("email_template")
      .delete()
      .eq("id", created.template.id);
    expect(aggregateDeleteError).toBeNull();
    const { data: removedVersions, error: removedVersionsError } = await service
      .from("email_template_version")
      .select("id")
      .eq("template_id", created.template.id);
    if (removedVersionsError) throw removedVersionsError;
    expect(removedVersions).toEqual([]);
  });

  it("removes published template aggregates when their owner is deleted", async () => {
    const { data: fixtureOwner, error: ownerError } =
      await service.auth.admin.createUser({
        email: `email4-cascade-${Date.now()}@example.com`,
        password: "TestPassword123!",
        email_confirm: true,
      });
    if (ownerError) throw ownerError;

    const fixture = await createEmailTemplate(
      {
        name: "Fixture de cascade",
        document: {
          variables: [],
          blocks: [{ type: "text", text: "Conteúdo publicado" }],
        },
      },
      { client: service, ownerId: fixtureOwner.user.id },
    );
    await publishEmailTemplateVersion(fixture.template.id, fixture.version.id, {
      client: service,
      ownerId: fixtureOwner.user.id,
    });

    const { error: deleteOwnerError } = await service.auth.admin.deleteUser(
      fixtureOwner.user.id,
    );
    expect(deleteOwnerError).toBeNull();

    const [{ data: templates }, { data: versions }] = await Promise.all([
      service
        .from("email_template")
        .select("id")
        .eq("owner_id", fixtureOwner.user.id),
      service
        .from("email_template_version")
        .select("id")
        .eq("owner_id", fixtureOwner.user.id),
    ]);
    expect(templates).toEqual([]);
    expect(versions).toEqual([]);
  });
});
