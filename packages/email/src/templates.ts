import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { EmailServiceOptions } from "./types.ts";

const VariableSchema = z
  .string()
  .regex(/^\{\{contact\.(email|full_name|custom_fields\.[a-zA-Z0-9_.-]+)\}\}$/);
export const EmailBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("text"), text: z.string().max(20_000) }),
  z.object({
    type: z.literal("image"),
    src: z.string().url(),
    alt: z.string().max(300),
  }),
  z.object({
    type: z.literal("button"),
    label: z.string().min(1).max(200),
    href: z.string().url(),
  }),
  z.object({
    type: z.literal("columns"),
    columns: z
      .array(z.array(z.object({ type: z.literal("text"), text: z.string() })))
      .min(1)
      .max(4),
  }),
  z.object({ type: z.literal("divider") }),
  z.object({
    type: z.literal("spacer"),
    height: z.number().int().min(1).max(300),
  }),
  z.object({
    type: z.literal("social"),
    links: z
      .array(z.object({ label: z.string().min(1), href: z.string().url() }))
      .max(10),
  }),
]);

export const EmailDocumentSchema = z.object({
  blocks: z.array(EmailBlockSchema).max(100),
  variables: z.array(VariableSchema).max(100).default([]),
});

export const EmailTemplateSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  name: z.string().min(1),
  status: z.enum(["draft", "published", "archived"]),
  current_version_id: z.string().uuid().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const EmailTemplateVersionSchema = z.object({
  id: z.string().uuid(),
  template_id: z.string().uuid(),
  owner_id: z.string().uuid(),
  version: z.number().int().positive(),
  status: z.enum(["draft", "published"]),
  document: EmailDocumentSchema,
  html: z.string(),
  created_at: z.string(),
});

export const EmailTemplateIdSchema = z.string().uuid();

export type EmailDocument = z.infer<typeof EmailDocumentSchema>;
export type EmailBlock = z.infer<typeof EmailBlockSchema>;
export type EmailTemplate = z.infer<typeof EmailTemplateSchema>;
export type EmailTemplateVersion = z.infer<typeof EmailTemplateVersionSchema>;

function safeUrl(value: string) {
  const url = new URL(value);
  if (!["http:", "https:", "mailto:"].includes(url.protocol))
    throw new Error("template_url_protocol_invalid");
  return url.toString();
}

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ]!,
  );
}

export function resolveTemplateVariables(
  value: string,
  variables: Record<string, unknown>,
  options: { allowMissing?: boolean } = {},
) {
  return value.replace(
    /\{\{contact\.(email|full_name|custom_fields\.[a-zA-Z0-9_.-]+)\}\}/g,
    (_match, path: string) => {
      const result = path.split(".").reduce<unknown>((current, key) => {
        if (!current || typeof current !== "object") return undefined;
        return (current as Record<string, unknown>)[key];
      }, variables);
      if (result === undefined || result === null) {
        if (options.allowMissing) return `{{contact.${path}}}`;
        throw new Error(`template_variable_missing:${path}`);
      }
      return escapeHtml(String(result));
    },
  );
}

function renderBlock(
  block: EmailBlock,
  variables: Record<string, unknown>,
  options: { allowMissing?: boolean },
): string {
  switch (block.type) {
    case "text":
      return `<p>${resolveTemplateVariables(escapeHtml(block.text), variables, options)}</p>`;
    case "image":
      return `<img src="${escapeHtml(safeUrl(block.src))}" alt="${escapeHtml(block.alt)}" style="max-width:100%;height:auto" />`;
    case "button":
      return `<p><a href="${escapeHtml(safeUrl(block.href))}" style="display:inline-block;padding:12px 18px">${escapeHtml(block.label)}</a></p>`;
    case "columns":
      return `<table role="presentation" style="width:100%;table-layout:fixed"><tr>${block.columns.map((column) => `<td style="vertical-align:top;word-break:break-word">${column.map((item) => renderBlock(item, variables, options)).join("")}</td>`).join("")}</tr></table>`;
    case "divider":
      return "<hr />";
    case "spacer":
      return `<div style="height:${block.height}px" aria-hidden="true"></div>`;
    case "social":
      return `<p>${block.links.map((link) => `<a href="${escapeHtml(safeUrl(link.href))}">${escapeHtml(link.label)}</a>`).join(" · ")}</p>`;
  }
}

export function renderEmailDocument(
  document: EmailDocument,
  variables: Record<string, unknown> = {},
  options: { allowMissing?: boolean } = {},
) {
  const parsed = EmailDocumentSchema.parse(document);
  for (const variable of parsed.variables) {
    const path = variable.slice(2, -2).replace(/^contact\./, "");
    if (
      !options.allowMissing &&
      path &&
      path.split(".").reduce<unknown>((current, key) => {
        if (!current || typeof current !== "object") return undefined;
        return (current as Record<string, unknown>)[key];
      }, variables) === undefined
    )
      throw new Error(`template_variable_missing:${path}`);
  }
  return `<!doctype html><html><body>${parsed.blocks.map((block) => renderBlock(block, variables, options)).join("")}</body></html>`;
}

function throwOnError(error: unknown): asserts error is null | undefined {
  if (error) throw error;
}

export async function createEmailTemplate(
  input: { name: string; document: EmailDocument },
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required");
  const document = EmailDocumentSchema.parse(input.document);
  const html = renderEmailDocument(document, {}, { allowMissing: true });
  const { data, error } = await client.rpc(
    "create_email_template_with_version",
    {
      p_owner_id: ownerId,
      p_name: input.name.trim(),
      p_document: document,
      p_html: html,
    },
  );
  throwOnError(error);
  const parsed = z
    .object({
      template: EmailTemplateSchema,
      version: EmailTemplateVersionSchema,
    })
    .parse(data);
  return {
    template: parsed.template,
    version: parsed.version,
  };
}

export async function listEmailTemplates({
  client,
  ownerId,
}: EmailServiceOptions) {
  let query = client
    .from("email_template")
    .select("*")
    .order("updated_at", { ascending: false });
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query;
  throwOnError(error);
  return z.array(EmailTemplateSchema).parse(data ?? []);
}

export async function getEmailTemplate(
  templateId: string,
  { client, ownerId }: EmailServiceOptions,
) {
  const id = EmailTemplateIdSchema.parse(templateId);
  let templateQuery = client.from("email_template").select("*").eq("id", id);
  if (ownerId) templateQuery = templateQuery.eq("owner_id", ownerId);
  const { data: templateData, error: templateError } =
    await templateQuery.single();
  throwOnError(templateError);
  const template = EmailTemplateSchema.parse(templateData);

  let versionQuery = client
    .from("email_template_version")
    .select("*")
    .eq("template_id", id);
  if (template.current_version_id)
    versionQuery = versionQuery.eq("id", template.current_version_id);
  else
    versionQuery = versionQuery.order("version", { ascending: false }).limit(1);
  if (ownerId) versionQuery = versionQuery.eq("owner_id", ownerId);
  const { data: versionData, error: versionError } =
    await versionQuery.single();
  throwOnError(versionError);

  return {
    template,
    version: EmailTemplateVersionSchema.parse(versionData),
  };
}

export async function saveEmailTemplateVersion(
  input: { template_id: string; name?: string; document: EmailDocument },
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required");
  const templateId = EmailTemplateIdSchema.parse(input.template_id);
  const name = input.name === undefined ? undefined : input.name.trim();
  if (name !== undefined && !name) throw new Error("template_name_required");
  const document = EmailDocumentSchema.parse(input.document);
  const html = renderEmailDocument(document, {}, { allowMissing: true });
  const { data, error } = await client.rpc("save_email_template_version", {
    p_owner_id: ownerId,
    p_template_id: templateId,
    p_name: name ?? null,
    p_document: document,
    p_html: html,
  });
  throwOnError(error);
  return EmailTemplateVersionSchema.parse(data);
}

export async function publishEmailTemplateVersion(
  templateId: string,
  versionId: string,
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required");
  const { data, error } = await client.rpc("publish_email_template_version", {
    p_owner_id: ownerId,
    p_template_id: EmailTemplateIdSchema.parse(templateId),
    p_version_id: EmailTemplateIdSchema.parse(versionId),
  });
  throwOnError(error);
  return z
    .object({
      template: EmailTemplateSchema,
      version: EmailTemplateVersionSchema,
    })
    .parse(data);
}

export async function duplicateEmailTemplate(
  templateId: string,
  { client, ownerId }: EmailServiceOptions,
) {
  let query = client
    .from("email_template")
    .select(
      "*, email_template_version!email_template_version_template_id_fkey(*)",
    )
    .eq("id", templateId)
    .limit(1);
  if (ownerId) query = query.eq("owner_id", ownerId);
  const { data, error } = await query.single();
  throwOnError(error);
  const source = EmailTemplateSchema.parse(data);
  const versions = z
    .array(EmailTemplateVersionSchema)
    .parse(data.email_template_version);
  const latest = versions.sort((a, b) => b.version - a.version)[0];
  if (!latest) throw new Error("template_version_missing");
  return createEmailTemplate(
    { name: `${source.name} (cópia)`, document: latest.document },
    { client, ownerId },
  );
}
