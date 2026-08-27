import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import {
  CreateEmailContactSchema,
  DynamicSegmentDefinitionSchema,
  DynamicSegmentSchema,
  CreateEmailNamedAudienceSchema,
  EmailContactFilterSchema,
  EmailContactSchema,
  EmailNamedAudienceSchema,
  EmailContactStatusSchema,
  UpdateEmailContactSchema,
  type CsvImportReport,
  type CreateEmailContactInput,
  type DynamicSegment,
  type DynamicSegmentDefinition,
  type EmailContact,
  type EmailContactFilter,
  type EmailNamedAudience,
  type EmailServiceOptions,
  type UpdateEmailContactInput,
} from "./types.ts";

const EmailInputSchema = z.string().trim().min(3).max(320).email();

export function normalizeEmail(value: string): string {
  return EmailInputSchema.parse(value).toLowerCase();
}

function throwOnError(error: unknown): asserts error is null | undefined {
  if (error) throw error;
}

function ownerPayload(ownerId?: string) {
  return ownerId ? { owner_id: ownerId } : {};
}

function nullableText(value?: string) {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function contactPayload(input: CreateEmailContactInput, ownerId?: string) {
  const parsed = CreateEmailContactSchema.parse(input);
  const email = normalizeEmail(parsed.email);
  return {
    ...ownerPayload(ownerId),
    email,
    email_normalized: email,
    full_name: nullableText(parsed.full_name),
    status: parsed.status ?? "active",
    origin: parsed.origin.trim(),
    consent: parsed.consent,
    custom_fields: parsed.custom_fields ?? {},
    preferences: parsed.preferences ?? {},
    frequency_cap: parsed.frequency_cap ?? null,
  };
}

async function ensureNamedRelation(
  client: SupabaseClient,
  table: "email_list" | "email_tag",
  name: string,
  ownerId?: string,
) {
  const key = table === "email_list" ? "name" : "name";
  const query = client.from(table).select("id").eq(key, name).limit(1);
  const scoped = ownerId ? query.eq("owner_id", ownerId) : query;
  const { data: existing, error: readError } = await scoped.maybeSingle();
  throwOnError(readError);
  if (existing?.id) return existing.id as string;

  const { data, error } = await client
    .from(table)
    .insert([{ ...ownerPayload(ownerId), name }])
    .select("id")
    .single();
  throwOnError(error);
  return data.id as string;
}

type NamedAudienceTable = "email_list" | "email_tag";

function namedAudienceSchema(table: NamedAudienceTable) {
  return table === "email_list"
    ? EmailNamedAudienceSchema
    : EmailNamedAudienceSchema.extend({
        name: z.string().trim().min(1).max(80),
      });
}

function namedAudienceInputSchema(table: NamedAudienceTable) {
  return table === "email_list"
    ? CreateEmailNamedAudienceSchema
    : CreateEmailNamedAudienceSchema.extend({
        name: z.string().trim().min(1).max(80),
      });
}

async function createNamedAudience(
  table: NamedAudienceTable,
  input: { name: string },
  { client, ownerId }: EmailServiceOptions,
): Promise<EmailNamedAudience> {
  if (!ownerId) throw new Error("owner_id_required");
  const parsed = namedAudienceInputSchema(table).parse(input);
  const { data, error } = await client
    .from(table)
    .insert([{ owner_id: ownerId, name: parsed.name }])
    .select("*")
    .single();
  throwOnError(error);
  return namedAudienceSchema(table).parse(data);
}

async function listNamedAudience(
  table: NamedAudienceTable,
  { client, ownerId }: EmailServiceOptions,
): Promise<EmailNamedAudience[]> {
  if (!ownerId) throw new Error("owner_id_required");
  const { data, error } = await client
    .from(table)
    .select("*")
    .eq("owner_id", ownerId)
    .order("name");
  throwOnError(error);
  return z.array(namedAudienceSchema(table)).parse(data ?? []);
}

async function updateNamedAudience(
  table: NamedAudienceTable,
  id: string,
  input: { name: string },
  { client, ownerId }: EmailServiceOptions,
): Promise<EmailNamedAudience> {
  if (!ownerId) throw new Error("owner_id_required");
  const parsed = namedAudienceInputSchema(table).parse(input);
  const { data, error } = await client
    .from(table)
    .update({ name: parsed.name })
    .eq("id", id)
    .eq("owner_id", ownerId)
    .select("*")
    .single();
  throwOnError(error);
  return namedAudienceSchema(table).parse(data);
}

async function deleteNamedAudience(
  table: NamedAudienceTable,
  id: string,
  { client, ownerId }: EmailServiceOptions,
): Promise<{ id: string; deleted: boolean }> {
  if (!ownerId) throw new Error("owner_id_required");
  const { data, error } = await client
    .from(table)
    .delete()
    .eq("id", id)
    .eq("owner_id", ownerId)
    .select("id")
    .maybeSingle();
  throwOnError(error);
  return { id, deleted: Boolean(data?.id) };
}

export function createEmailList(
  input: { name: string },
  options: EmailServiceOptions,
) {
  return createNamedAudience("email_list", input, options);
}

export function listEmailLists(options: EmailServiceOptions) {
  return listNamedAudience("email_list", options);
}

export function updateEmailList(
  id: string,
  input: { name: string },
  options: EmailServiceOptions,
) {
  return updateNamedAudience("email_list", id, input, options);
}

export function deleteEmailList(id: string, options: EmailServiceOptions) {
  return deleteNamedAudience("email_list", id, options);
}

export function createEmailTag(
  input: { name: string },
  options: EmailServiceOptions,
) {
  return createNamedAudience("email_tag", input, options);
}

export function listEmailTags(options: EmailServiceOptions) {
  return listNamedAudience("email_tag", options);
}

export function updateEmailTag(
  id: string,
  input: { name: string },
  options: EmailServiceOptions,
) {
  return updateNamedAudience("email_tag", id, input, options);
}

export function deleteEmailTag(id: string, options: EmailServiceOptions) {
  return deleteNamedAudience("email_tag", id, options);
}

async function syncRelations(
  client: SupabaseClient,
  contactId: string,
  input: { lists?: string[]; tags?: string[] },
  ownerId?: string,
) {
  for (const name of input.lists ?? []) {
    const listId = await ensureNamedRelation(
      client,
      "email_list",
      name.trim(),
      ownerId,
    );
    const { error } = await client
      .from("email_contact_list")
      .upsert([{ contact_id: contactId, list_id: listId }], {
        onConflict: "contact_id,list_id",
        ignoreDuplicates: true,
      });
    throwOnError(error);
  }
  for (const name of input.tags ?? []) {
    const tagId = await ensureNamedRelation(
      client,
      "email_tag",
      name.trim(),
      ownerId,
    );
    const { error } = await client
      .from("email_contact_tag")
      .upsert([{ contact_id: contactId, tag_id: tagId }], {
        onConflict: "contact_id,tag_id",
        ignoreDuplicates: true,
      });
    throwOnError(error);
  }
}

export async function addEmailContact(
  input: CreateEmailContactInput,
  { client, ownerId }: EmailServiceOptions,
): Promise<EmailContact> {
  const payload = contactPayload(input, ownerId);
  const { data, error } = await client
    .from("email_contact")
    .insert([payload])
    .select("*")
    .single();
  throwOnError(error);
  const contact = EmailContactSchema.parse(data);
  await syncRelations(client, contact.id, input, ownerId);
  return contact;
}

export async function updateEmailContact(
  input: UpdateEmailContactInput,
  { client, ownerId }: EmailServiceOptions,
): Promise<EmailContact> {
  const parsed = UpdateEmailContactSchema.parse(input);
  const { id, ...changes } = parsed;
  const payload: Record<string, unknown> = {};
  if (changes.email !== undefined) {
    const email = normalizeEmail(changes.email);
    payload.email = email;
    payload.email_normalized = email;
  }
  if (changes.full_name !== undefined)
    payload.full_name = nullableText(changes.full_name);
  if (changes.status !== undefined) payload.status = changes.status;
  if (changes.origin !== undefined) payload.origin = changes.origin.trim();
  if (changes.consent !== undefined) payload.consent = changes.consent;
  if (changes.custom_fields !== undefined)
    payload.custom_fields = changes.custom_fields;
  if (changes.preferences !== undefined)
    payload.preferences = changes.preferences;
  if (changes.frequency_cap !== undefined)
    payload.frequency_cap = changes.frequency_cap;

  const query = client.from("email_contact").update(payload).eq("id", id);
  const scoped = ownerId ? query.eq("owner_id", ownerId) : query;
  const { data, error } = await scoped.select("*").single();
  throwOnError(error);
  const contact = EmailContactSchema.parse(data);
  if (changes.lists || changes.tags)
    await syncRelations(client, contact.id, changes, ownerId);
  return contact;
}

export async function listEmailContacts(
  filter: EmailContactFilter = {},
  { client, ownerId }: EmailServiceOptions,
): Promise<EmailContact[]> {
  const parsed = EmailContactFilterSchema.parse(filter);
  let query = client
    .from("email_contact")
    .select("*")
    .is("deleted_at", null)
    .order("created_at");
  if (ownerId) query = query.eq("owner_id", ownerId);
  if (parsed.status) query = query.eq("status", parsed.status);
  if (parsed.origin) query = query.eq("origin", parsed.origin);

  if (parsed.list) {
    const listQuery = client
      .from("email_list")
      .select("id")
      .eq("name", parsed.list)
      .limit(1);
    const listScoped = ownerId ? listQuery.eq("owner_id", ownerId) : listQuery;
    const { data: list, error: listError } = await listScoped.maybeSingle();
    throwOnError(listError);
    if (!list?.id) return [];
    const { data: memberships, error: membershipError } = await client
      .from("email_contact_list")
      .select("contact_id")
      .eq("list_id", list.id);
    throwOnError(membershipError);
    const ids = (memberships ?? []).map((item) => item.contact_id as string);
    if (!ids.length) return [];
    query = query.in("id", ids);
  }

  if (parsed.tags?.length) {
    for (const tag of parsed.tags) {
      const tagQuery = client
        .from("email_tag")
        .select("id")
        .eq("name", tag)
        .limit(1);
      const tagScoped = ownerId ? tagQuery.eq("owner_id", ownerId) : tagQuery;
      const { data: tagRow, error: tagError } = await tagScoped.maybeSingle();
      throwOnError(tagError);
      if (!tagRow?.id) return [];
      const { data: memberships, error: membershipError } = await client
        .from("email_contact_tag")
        .select("contact_id")
        .eq("tag_id", tagRow.id);
      throwOnError(membershipError);
      const ids = (memberships ?? []).map((item) => item.contact_id as string);
      if (!ids.length) return [];
      query = query.in("id", ids);
    }
  }

  const requestedLimit = parsed.limit ?? 15_000;
  const pageSize = Math.min(1_000, requestedLimit);
  const rows: unknown[] = [];
  for (let offset = 0; offset < requestedLimit; offset += pageSize) {
    const { data, error } = await query.range(
      offset,
      Math.min(offset + pageSize, requestedLimit) - 1,
    );
    throwOnError(error);
    rows.push(...(data ?? []));
    if ((data ?? []).length < pageSize) break;
  }
  let contacts = z.array(EmailContactSchema).parse(rows);
  if (parsed.dynamic_segment_id) {
    const { data: segment, error: segmentError } = await client
      .from("email_dynamic_segment")
      .select("*")
      .eq("id", parsed.dynamic_segment_id)
      .eq("owner_id", ownerId)
      .maybeSingle();
    throwOnError(segmentError);
    if (!segment) return [];
    const definition = DynamicSegmentSchema.parse(segment).definition;
    const eventsByContact = definition.all.some((rule) =>
      rule.field.startsWith("events."),
    )
      ? await loadContactEvents(contacts, { client, ownerId })
      : new Map<string, Set<string>>();
    contacts = contacts.filter((contact) =>
      matchesDynamicSegment(
        contact,
        definition,
        eventsByContact.get(contact.id),
      ),
    );
  }
  return contacts;
}

export async function exportEmailContacts(
  filter: EmailContactFilter = {},
  options: EmailServiceOptions,
): Promise<EmailContact[]> {
  return listEmailContacts(filter, options);
}

export async function deleteEmailContact(
  id: string,
  { client, ownerId }: EmailServiceOptions,
): Promise<{ id: string; deleted: boolean }> {
  const query = client.from("email_contact").delete().eq("id", id);
  const scoped = ownerId ? query.eq("owner_id", ownerId) : query;
  const { data, error } = await scoped.select("id").maybeSingle();
  throwOnError(error);
  return { id, deleted: Boolean(data?.id) };
}

export async function getEmailContactWithAudience(
  id: string,
  { client, ownerId }: EmailServiceOptions,
): Promise<{ contact: EmailContact; lists: string[]; tags: string[] } | null> {
  if (!ownerId) throw new Error("owner_id_required");
  const contactId = z.string().uuid().parse(id);
  const { data, error } = await client
    .from("email_contact")
    .select("*")
    .eq("id", contactId)
    .eq("owner_id", ownerId)
    .is("deleted_at", null)
    .maybeSingle();
  throwOnError(error);
  if (!data) return null;
  const contact = EmailContactSchema.parse(data);
  const [
    { data: listRows, error: listError },
    { data: tagRows, error: tagError },
  ] = await Promise.all([
    client
      .from("email_contact_list")
      .select("list_id")
      .eq("contact_id", contact.id),
    client
      .from("email_contact_tag")
      .select("tag_id")
      .eq("contact_id", contact.id),
  ]);
  throwOnError(listError);
  throwOnError(tagError);
  const listIds = (listRows ?? []).map((row) => String(row.list_id));
  const tagIds = (tagRows ?? []).map((row) => String(row.tag_id));
  const [lists, tags] = await Promise.all([
    listIds.length
      ? client
          .from("email_list")
          .select("name")
          .eq("owner_id", ownerId)
          .in("id", listIds)
      : Promise.resolve({ data: [], error: null }),
    tagIds.length
      ? client
          .from("email_tag")
          .select("name")
          .eq("owner_id", ownerId)
          .in("id", tagIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  throwOnError(lists.error);
  throwOnError(tags.error);
  return {
    contact,
    lists: (lists.data ?? []).map((row) => String(row.name)).sort(),
    tags: (tags.data ?? []).map((row) => String(row.name)).sort(),
  };
}

export async function replaceEmailContactAudience(
  input: { id: string; lists: string[]; tags: string[] },
  { client, ownerId }: EmailServiceOptions,
): Promise<void> {
  if (!ownerId) throw new Error("owner_id_required");
  const id = z.string().uuid().parse(input.id);
  const lists = z
    .array(z.string().trim().min(1).max(120))
    .max(100)
    .parse(input.lists);
  const tags = z
    .array(z.string().trim().min(1).max(80))
    .max(100)
    .parse(input.tags);
  const { data: contact, error: contactError } = await client
    .from("email_contact")
    .select("id")
    .eq("id", id)
    .eq("owner_id", ownerId)
    .maybeSingle();
  throwOnError(contactError);
  if (!contact?.id) throw new Error("contact_not_found");
  const { error: listDeleteError } = await client
    .from("email_contact_list")
    .delete()
    .eq("contact_id", id);
  throwOnError(listDeleteError);
  const { error: tagDeleteError } = await client
    .from("email_contact_tag")
    .delete()
    .eq("contact_id", id);
  throwOnError(tagDeleteError);
  await syncRelations(client, id, { lists, tags }, ownerId);
}

export async function createDynamicSegment(
  input: { name: string; definition: DynamicSegmentDefinition },
  { client, ownerId }: EmailServiceOptions,
): Promise<DynamicSegment> {
  if (!ownerId) throw new Error("owner_id_required");
  const definition = DynamicSegmentDefinitionSchema.parse(input.definition);
  const payload = {
    owner_id: ownerId,
    name: input.name.trim(),
    definition,
  };
  const { data, error } = await client
    .from("email_dynamic_segment")
    .insert([payload])
    .select("*")
    .single();
  throwOnError(error);
  return DynamicSegmentSchema.parse(data);
}

export async function listDynamicSegments({
  client,
  ownerId,
}: EmailServiceOptions): Promise<DynamicSegment[]> {
  if (!ownerId) throw new Error("owner_id_required");
  const { data, error } = await client
    .from("email_dynamic_segment")
    .select("*")
    .eq("owner_id", ownerId)
    .order("name");
  throwOnError(error);
  return z.array(DynamicSegmentSchema).parse(data ?? []);
}

export async function updateDynamicSegment(
  id: string,
  input: { name: string; definition: DynamicSegmentDefinition },
  { client, ownerId }: EmailServiceOptions,
): Promise<DynamicSegment> {
  if (!ownerId) throw new Error("owner_id_required");
  const payload = {
    name: z.string().trim().min(1).max(120).parse(input.name),
    definition: DynamicSegmentDefinitionSchema.parse(input.definition),
  };
  const { data, error } = await client
    .from("email_dynamic_segment")
    .update(payload)
    .eq("id", z.string().uuid().parse(id))
    .eq("owner_id", ownerId)
    .select("*")
    .single();
  throwOnError(error);
  return DynamicSegmentSchema.parse(data);
}

export async function deleteDynamicSegment(
  id: string,
  { client, ownerId }: EmailServiceOptions,
): Promise<{ id: string; deleted: boolean }> {
  if (!ownerId) throw new Error("owner_id_required");
  const parsedId = z.string().uuid().parse(id);
  const { data, error } = await client
    .from("email_dynamic_segment")
    .delete()
    .eq("id", parsedId)
    .eq("owner_id", ownerId)
    .select("id")
    .maybeSingle();
  throwOnError(error);
  return { id: parsedId, deleted: Boolean(data?.id) };
}

function readPath(
  contact: EmailContact,
  path: string,
  events: Set<string> = new Set(),
): unknown {
  const [root, ...parts] = path.split(".");
  if (root === "events") return events.has((parts[0] ?? "").toLowerCase());
  const base: unknown =
    root === "custom_fields"
      ? contact.custom_fields
      : root === "preferences"
        ? contact.preferences
        : root === "consent"
          ? contact.consent
          : contact[root as keyof EmailContact];
  return parts.reduce<unknown>((value, key) => {
    if (!value || typeof value !== "object") return undefined;
    return (value as Record<string, unknown>)[key];
  }, base);
}

export function matchesDynamicSegment(
  contact: EmailContact,
  definition: DynamicSegmentDefinition,
  events?: Set<string>,
): boolean {
  return definition.all.every((rule) => {
    const actual = readPath(contact, rule.field, events);
    switch (rule.operator) {
      case "exists":
        return actual !== undefined && actual !== null;
      case "eq":
        return actual === rule.value;
      case "neq":
        return actual !== rule.value;
      case "contains":
        return typeof actual === "string"
          ? actual
              .toLowerCase()
              .includes(String(rule.value ?? "").toLowerCase())
          : Array.isArray(actual) && actual.includes(rule.value);
      default:
        return false;
    }
  });
}

async function loadContactEvents(
  contacts: EmailContact[],
  { client, ownerId }: EmailServiceOptions,
) {
  const result = new Map<string, Set<string>>();
  if (!contacts.length) return result;
  if (!ownerId) throw new Error("owner_id_required");
  const { data, error } = await client.rpc("email_contact_event_types", {
    p_owner_id: ownerId,
    p_contact_ids: contacts.map((contact) => contact.id),
  });
  throwOnError(error);
  for (const row of data ?? []) {
    if (!row.contact_id) continue;
    const set = result.get(row.contact_id as string) ?? new Set<string>();
    set.add(String(row.event_type).toLowerCase());
    result.set(row.contact_id as string, set);
  }
  return result;
}

export function canSendWithinFrequencyCap(
  frequencyCap: number | null,
  recentEligibleSends: number,
): { allowed: boolean; reason: string | null } {
  if (frequencyCap === null) return { allowed: true, reason: null };
  if (!Number.isInteger(recentEligibleSends) || recentEligibleSends < 0) {
    throw new Error("recent_eligible_sends_invalid");
  }
  return recentEligibleSends < frequencyCap
    ? { allowed: true, reason: null }
    : { allowed: false, reason: "frequency_cap_exceeded" };
}

type CsvRow = Record<string, string>;

function parseCsvRows(csv: string): CsvRow[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const delimiter =
    (csv.split(/\r?\n/, 1)[0]?.match(/;/g)?.length ?? 0) >
    (csv.split(/\r?\n/, 1)[0]?.match(/,/g)?.length ?? 0)
      ? ";"
      : ",";
  for (let index = 0; index < csv.length; index += 1) {
    const char = csv[index];
    const next = csv[index + 1];
    if (char === '"' && quoted && next === '"') {
      field += '"';
      index += 1;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === delimiter && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && next === "\n") index += 1;
      row.push(field);
      if (row.some((value) => value.length > 0)) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }
  row.push(field);
  if (row.some((value) => value.length > 0)) rows.push(row);
  const headers = (rows.shift() ?? []).map((header) =>
    header.trim().toLowerCase(),
  );
  return rows.map((values) =>
    Object.fromEntries(
      headers.map((header, index) => [header, values[index]?.trim() ?? ""]),
    ),
  );
}

function rowToContact(row: CsvRow): CreateEmailContactInput {
  const custom_fields = Object.fromEntries(
    Object.entries(row)
      .filter(([key]) => key.startsWith("custom_") || key.startsWith("field:"))
      .map(([key, value]) => [key.replace(/^custom_|^field:/, ""), value]),
  );
  const split = (value: string | undefined) =>
    value
      ? value
          .split(/[|;]/)
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
  const consentValue = (row.consent_granted ?? row.consentimento ?? "")
    .trim()
    .toLowerCase();
  if (!["true", "false", "1", "0", "sim", "nao", "não"].includes(consentValue))
    throw new Error("consent_required");
  return CreateEmailContactSchema.parse({
    email: row.email ?? row["e-mail"] ?? "",
    full_name: row.full_name || row.nome || row.name || undefined,
    origin: row.origin || row.origem || "csv",
    status: row.status || undefined,
    lists: split(row.lists || row.listas),
    tags: split(row.tags || row.etiquetas),
    consent: {
      granted: ["true", "1", "sim"].includes(consentValue),
      source: row.consent_source || row.origem || row.origin || "csv",
      method: row.consent_method || "csv",
      captured_at: row.consent_captured_at || undefined,
    },
    custom_fields,
  });
}

export async function importEmailContactsCsv(
  csv: string,
  {
    client,
    ownerId,
    updateExisting = false,
  }: EmailServiceOptions & { updateExisting?: boolean },
): Promise<CsvImportReport> {
  const rows = parseCsvRows(csv);
  const report: CsvImportReport = {
    imported: 0,
    rejected: 0,
    duplicates: 0,
    updated: 0,
    rejected_rows: [],
  };
  const seen = new Set<string>();
  for (const [index, row] of rows.entries()) {
    const rowNumber = index + 2;
    let input: CreateEmailContactInput;
    try {
      input = rowToContact(row);
      const normalized = normalizeEmail(input.email);
      if (seen.has(normalized)) {
        report.duplicates += 1;
        continue;
      }
      seen.add(normalized);
      const existingQuery = client
        .from("email_contact")
        .select("id")
        .eq("email_normalized", normalized)
        .limit(1);
      const existingScoped = ownerId
        ? existingQuery.eq("owner_id", ownerId)
        : existingQuery;
      const { data: existing, error: existingError } =
        await existingScoped.maybeSingle();
      throwOnError(existingError);
      if (existing?.id) {
        if (!updateExisting) {
          report.duplicates += 1;
          continue;
        }
        await updateEmailContact(
          { id: existing.id as string, ...input },
          { client, ownerId },
        );
        report.updated += 1;
      } else {
        await addEmailContact(input, { client, ownerId });
        report.imported += 1;
      }
    } catch (error) {
      report.rejected += 1;
      report.rejected_rows.push({
        row: rowNumber,
        email: row.email || row["e-mail"],
        reason:
          error instanceof z.ZodError ? "linha_invalida" : "falha_persistencia",
      });
    }
  }
  return report;
}

export { parseCsvRows };
