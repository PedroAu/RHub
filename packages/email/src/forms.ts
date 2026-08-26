import { randomBytes } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  addEmailContact,
  normalizeEmail,
  updateEmailContact,
} from "./contacts.ts";
import type { EmailServiceOptions } from "./types.ts";

export const EmailFormFieldSchema = z.object({
  name: z.string().regex(/^[a-z][a-z0-9_]{0,40}$/),
  label: z.string().min(1).max(120),
  required: z.boolean().default(false),
  type: z.enum(["text", "email"]).default("text"),
});
export const EmailFormSchema = z.object({
  id: z.string().uuid(),
  owner_id: z.string().uuid(),
  name: z.string().min(1),
  form_key: z.string().min(20),
  fields: z.array(EmailFormFieldSchema),
  origin: z.string().min(1),
  consent_required: z.boolean(),
  allow_update: z.boolean(),
  active: z.boolean(),
  created_at: z.string(),
  updated_at: z.string(),
});
export type EmailForm = z.infer<typeof EmailFormSchema>;

export function emailFormConsentGranted(value: unknown) {
  return value === true || value === "true" || value === "on";
}

function throwOnError(error: unknown): asserts error is null | undefined {
  if (error) throw error;
}

export async function createEmailForm(
  input: {
    name: string;
    fields: Array<z.input<typeof EmailFormFieldSchema>>;
    origin: string;
    consent_required?: boolean;
    allow_update?: boolean;
  },
  { client, ownerId }: EmailServiceOptions,
) {
  if (!ownerId) throw new Error("owner_id_required");
  const fields = z.array(EmailFormFieldSchema).parse(input.fields);
  const { data, error } = await client
    .from("email_form")
    .insert([
      {
        owner_id: ownerId,
        name: input.name.trim(),
        form_key: randomBytes(24).toString("base64url"),
        fields,
        origin: input.origin.trim(),
        consent_required: input.consent_required ?? true,
        allow_update: input.allow_update ?? false,
        active: true,
      },
    ])
    .select("*")
    .single();
  throwOnError(error);
  return EmailFormSchema.parse(data);
}

export function generateEmailFormSnippet(
  formKey: string,
  baseUrl: string,
  options: { consentRequired?: boolean } = {},
) {
  if (!/^[A-Za-z0-9_-]{20,}$/.test(formKey))
    throw new Error("form_key_invalid");
  const endpoint = new URL(
    `/api/public/email/forms/${formKey}`,
    baseUrl,
  ).toString();
  const required = (options.consentRequired ?? true) ? " required" : "";
  return `<form data-rhub-email-form="${formKey}" action="${endpoint}" method="post"><input name="email" type="email" required /><input name="full_name" type="text" /><label><input name="consent" type="checkbox"${required} /> Aceito receber comunicações</label><button type="submit">Enviar</button></form>`;
}

export async function getEmailFormByKey(
  formKey: string,
  { client }: EmailServiceOptions,
) {
  const { data, error } = await client
    .from("email_form")
    .select("*")
    .eq("form_key", formKey)
    .eq("active", true)
    .single();
  throwOnError(error);
  return EmailFormSchema.parse(data);
}

export async function submitEmailForm(
  form: EmailForm,
  payload: Record<string, unknown>,
  options: EmailServiceOptions,
) {
  const normalized: Record<string, string> = {};
  for (const field of form.fields) {
    const value = payload[field.name];
    if (field.required && (typeof value !== "string" || !value.trim()))
      throw new Error(`form_required:${field.name}`);
    if (value !== undefined && typeof value !== "string")
      throw new Error(`form_value_invalid:${field.name}`);
    if (typeof value === "string") normalized[field.name] = value.trim();
  }
  if (form.consent_required && !emailFormConsentGranted(payload.consent))
    throw new Error("form_consent_required");
  if (!normalized.email) throw new Error("form_required:email");
  const email = normalizeEmail(normalized.email);
  const consentGranted = emailFormConsentGranted(payload.consent);
  const { data: existing, error } = await options.client
    .from("email_contact")
    .select("id")
    .eq("owner_id", form.owner_id)
    .eq("email_normalized", email)
    .maybeSingle();
  throwOnError(error);
  const input = {
    email,
    full_name: normalized.full_name,
    origin: form.origin,
    consent: {
      granted: consentGranted,
      source: `form:${form.form_key}`,
      method: "embed",
    },
    custom_fields: Object.fromEntries(
      Object.entries(normalized).filter(
        ([key]) => !["email", "full_name"].includes(key),
      ),
    ),
  };
  const contact =
    existing?.id && form.allow_update
      ? await updateEmailContact(
          { id: existing.id as string, ...input },
          { ...options, ownerId: form.owner_id },
        )
      : existing?.id
        ? { id: existing.id as string }
        : await addEmailContact(input, { ...options, ownerId: form.owner_id });
  return { accepted: true, contact_id: contact.id };
}

export type PublicFormClient = SupabaseClient;
