import { readFile } from "node:fs/promises";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  addEmailContact,
  createDynamicSegment,
  deleteEmailContact,
  exportEmailContacts,
  importEmailContactsCsv,
  listEmailContacts,
  updateEmailContact,
} from "./contacts.ts";
import type {
  CreateEmailContactInput,
  EmailContactFilter,
  EmailServiceOptions,
  UpdateEmailContactInput,
} from "./types.ts";
import {
  createEmailTemplate,
  duplicateEmailTemplate,
  getEmailTemplate,
  listEmailTemplates,
  publishEmailTemplateVersion,
  renderEmailDocument,
  saveEmailTemplateVersion,
} from "./templates.ts";
import {
  cancelEmailCampaign,
  confirmEmailMonthlyQuota,
  createEmailCampaign,
  duplicateEmailCampaign,
  dryRunEmailCampaign,
  listEmailCampaigns,
  processEmailCampaign,
  processDueEmailCampaigns,
  sendCampaignTestAudience,
} from "./campaigns.ts";
import { submitTransactionalEmail } from "./transactional.ts";
import type { EmailTransportAdapter } from "./transport.ts";
import {
  createEmailAutomation,
  listAutomationRuns,
  listAutomationRunsByContact,
  listEmailAutomations,
  processDueAutomationRuns,
  transitionEmailAutomation,
  triggerEmailAutomation,
} from "./automations.ts";
import {
  createInactiveReengagementCampaign,
  getEmailDeliveryMetrics,
  listInactiveEmailContacts,
  runEmailRetention,
  unsubscribeEmailContact,
} from "./observability.ts";

const USAGE = `Uso: npm run email:cli -- <grupo> <comando> [opções]

Comandos:
  contacts add --email <email> --origin <origem> --consent <json> [--name <nome>] [--status <status>] [--lists <a|b>] [--tags <a|b>] [--custom-fields <json>] [--preferences <json>] [--frequency-cap <n>]
  contacts update --id <uuid> [--email <email>] [--name <nome>] [--status <status>] [--origin <origem>] [--consent <json>] [--lists <a|b>] [--tags <a|b>] [--custom-fields <json>] [--preferences <json>] [--frequency-cap <n>]
  contacts list [--status <status>] [--origin <origem>] [--list <nome>] [--tags <a|b>]
  contacts import-csv --file <arquivo.csv> [--update-existing]
  contacts export [--status <status>] [--origin <origem>] [--list <nome>] [--tags <a|b>] [--file <arquivo.json>]
  contacts delete --id <uuid>
  contacts unsubscribe --id <uuid>
  segments create --name <nome> --definition <json>
  templates create --name <nome> --document <json>
  templates list
  templates get --template-id <uuid>
  templates save --template-id <uuid> --document <json>
  templates publish --template-id <uuid> --version-id <uuid>
  templates duplicate --template-id <uuid>
  templates render --document <json> [--variables <json>]
  campaigns create --name <nome> --template-id <uuid> --version-id <uuid> --subject <assunto> --audience <json> --content <json> [--scheduled-at <iso>]
  campaigns list
  campaigns process --id <uuid> [--category <categoria>]
  campaigns process-due [--limit <n>] [--category <categoria>]
  campaigns cancel --id <uuid>
  campaigns duplicate --id <uuid>
  campaigns dry-run --id <uuid>
  campaigns test-send --id <uuid> --contact-ids <uuid|uuid> [--category <categoria>]
  quota confirm [--month <AAAA-MM>]
  automations create --name <nome> --trigger <tipo> --steps <json> [--trigger-config <json>] [--goal <texto>] [--exit-condition <json>] [--reentry-policy <allow|deny>]
  automations list
  automations transition --id <uuid> --lifecycle <estado>
  automations trigger --id <uuid> --contact-id <uuid> [--trigger-key <chave>]
  automations runs --id <uuid>
  automations timeline --contact-id <uuid>
  automations process-due [--limit <n>]
  observability metrics [--from <iso>] [--to <iso>] [--campaign-id <uuid>] [--segment-id <uuid>]
  observability inactive --inactive-since <iso> [--segment-id <uuid>]
  observability retention [--months <n>]
  observability reengage --inactive-since <iso> --name <nome> --template-id <uuid> --version-id <uuid> --subject <assunto> --content <json> [--segment-id <uuid>] [--scheduled-at <iso>]
  transactional send --event-type <tipo> --recipient <email> --template <uuid> --variables <json> --idempotency-key <chave>`;

type Flags = Record<string, string | boolean>;

const COMMAND_OPTIONS: Record<string, ReadonlySet<string>> = {
  "contacts add": new Set([
    "email",
    "origin",
    "name",
    "status",
    "lists",
    "tags",
    "custom-fields",
    "preferences",
    "frequency-cap",
    "consent",
  ]),
  "contacts update": new Set([
    "id",
    "email",
    "origin",
    "name",
    "status",
    "lists",
    "tags",
    "custom-fields",
    "preferences",
    "frequency-cap",
    "consent",
  ]),
  "contacts list": new Set(["status", "origin", "list", "tags"]),
  "contacts import-csv": new Set(["file", "update-existing"]),
  "contacts export": new Set(["status", "origin", "list", "tags", "file"]),
  "contacts delete": new Set(["id"]),
  "contacts unsubscribe": new Set(["id"]),
  "segments create": new Set(["name", "definition"]),
  "templates create": new Set(["name", "document"]),
  "templates list": new Set([]),
  "templates get": new Set(["template-id"]),
  "templates save": new Set(["template-id", "document"]),
  "templates publish": new Set(["template-id", "version-id"]),
  "templates duplicate": new Set(["template-id"]),
  "templates render": new Set(["document", "variables"]),
  "campaigns create": new Set([
    "name",
    "template-id",
    "version-id",
    "subject",
    "audience",
    "content",
    "scheduled-at",
  ]),
  "campaigns list": new Set([]),
  "campaigns process": new Set(["id", "category"]),
  "campaigns process-due": new Set(["limit", "category"]),
  "campaigns cancel": new Set(["id"]),
  "campaigns duplicate": new Set(["id"]),
  "campaigns dry-run": new Set(["id"]),
  "campaigns test-send": new Set(["id", "contact-ids", "category"]),
  "quota confirm": new Set(["month"]),
  "automations create": new Set([
    "name",
    "trigger",
    "steps",
    "trigger-config",
    "goal",
    "exit-condition",
    "reentry-policy",
  ]),
  "automations list": new Set([]),
  "automations transition": new Set(["id", "lifecycle"]),
  "automations trigger": new Set(["id", "contact-id", "trigger-key"]),
  "automations runs": new Set(["id"]),
  "automations timeline": new Set(["contact-id"]),
  "automations process-due": new Set(["limit"]),
  "observability metrics": new Set(["from", "to", "campaign-id", "segment-id"]),
  "observability inactive": new Set(["inactive-since", "segment-id"]),
  "observability retention": new Set(["months"]),
  "observability reengage": new Set([
    "inactive-since",
    "name",
    "template-id",
    "version-id",
    "subject",
    "content",
    "segment-id",
    "scheduled-at",
  ]),
  "transactional send": new Set([
    "event-type",
    "recipient",
    "template",
    "variables",
    "idempotency-key",
  ]),
};

export function parseEmailCliArgs(argv: string[]) {
  const [group, command, ...tokens] = argv;
  const flags: Flags = {};
  for (let index = 0; index < tokens.length; index += 1) {
    const token = tokens[index];
    if (!token?.startsWith("--"))
      throw new Error(`argumento_invalido:${token ?? ""}`);
    const separator = token.indexOf("=");
    if (separator > 2) {
      flags[token.slice(2, separator)] = token.slice(separator + 1);
      continue;
    }
    if (
      tokens[index + 1] === undefined ||
      tokens[index + 1]?.startsWith("--")
    ) {
      flags[token.slice(2)] = true;
      continue;
    }
    flags[token.slice(2)] = tokens[index + 1] as string;
    index += 1;
  }
  return { group, command, flags };
}

function required(flags: Flags, name: string) {
  const value = flags[name];
  if (typeof value !== "string" || !value.trim())
    throw new Error(`opcao_obrigatoria:${name}`);
  return value.trim();
}

function optional(flags: Flags, name: string) {
  const value = flags[name];
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function numberFlag(flags: Flags, name: string) {
  const value = Number(required(flags, name));
  if (!Number.isInteger(value) || value < 1)
    throw new Error(`numero_invalido:${name}`);
  return value;
}

function jsonFlag<T>(flags: Flags, name: string): T {
  try {
    return JSON.parse(required(flags, name)) as T;
  } catch {
    throw new Error(`json_invalido:${name}`);
  }
}

function listFlag(flags: Flags, name: string) {
  return optional(flags, name)
    ?.split(/[|;]/)
    .map((value) => value.trim())
    .filter(Boolean);
}

function contactInput(flags: Flags): CreateEmailContactInput {
  return {
    email: required(flags, "email"),
    origin: required(flags, "origin"),
    full_name: optional(flags, "name"),
    status: optional(flags, "status") as CreateEmailContactInput["status"],
    lists: listFlag(flags, "lists"),
    tags: listFlag(flags, "tags"),
    custom_fields: optional(flags, "custom-fields")
      ? jsonFlag(flags, "custom-fields")
      : undefined,
    preferences: optional(flags, "preferences")
      ? jsonFlag(flags, "preferences")
      : undefined,
    frequency_cap: optional(flags, "frequency-cap")
      ? numberFlag(flags, "frequency-cap")
      : undefined,
    consent: jsonFlag(flags, "consent"),
  };
}

export type EmailCliOperations = {
  add: typeof addEmailContact;
  update: typeof updateEmailContact;
  list: typeof listEmailContacts;
  importCsv: typeof importEmailContactsCsv;
  export: typeof exportEmailContacts;
  delete: typeof deleteEmailContact;
  unsubscribe: typeof unsubscribeEmailContact;
  createSegment: typeof createDynamicSegment;
  createTemplate: typeof createEmailTemplate;
  listTemplates: typeof listEmailTemplates;
  getTemplate: typeof getEmailTemplate;
  saveTemplate: typeof saveEmailTemplateVersion;
  publishTemplate: typeof publishEmailTemplateVersion;
  duplicateTemplate: typeof duplicateEmailTemplate;
  createCampaign: typeof createEmailCampaign;
  listCampaigns: typeof listEmailCampaigns;
  processCampaign: typeof processEmailCampaign;
  processDueCampaigns: typeof processDueEmailCampaigns;
  cancelCampaign: typeof cancelEmailCampaign;
  duplicateCampaign: typeof duplicateEmailCampaign;
  dryRunCampaign: typeof dryRunEmailCampaign;
  sendTestAudience: typeof sendCampaignTestAudience;
  confirmQuota: typeof confirmEmailMonthlyQuota;
  createAutomation: typeof createEmailAutomation;
  listAutomations: typeof listEmailAutomations;
  transitionAutomation: typeof transitionEmailAutomation;
  triggerAutomation: typeof triggerEmailAutomation;
  listAutomationRuns: typeof listAutomationRuns;
  listAutomationRunsByContact: typeof listAutomationRunsByContact;
  processDueAutomations: typeof processDueAutomationRuns;
  getMetrics: typeof getEmailDeliveryMetrics;
  listInactive: typeof listInactiveEmailContacts;
  runRetention: typeof runEmailRetention;
  createReengagement: typeof createInactiveReengagementCampaign;
};

const defaultOperations: EmailCliOperations = {
  add: addEmailContact,
  update: updateEmailContact,
  list: listEmailContacts,
  importCsv: importEmailContactsCsv,
  export: exportEmailContacts,
  delete: deleteEmailContact,
  unsubscribe: unsubscribeEmailContact,
  createSegment: createDynamicSegment,
  createTemplate: createEmailTemplate,
  listTemplates: listEmailTemplates,
  getTemplate: getEmailTemplate,
  saveTemplate: saveEmailTemplateVersion,
  publishTemplate: publishEmailTemplateVersion,
  duplicateTemplate: duplicateEmailTemplate,
  createCampaign: createEmailCampaign,
  listCampaigns: listEmailCampaigns,
  processCampaign: processEmailCampaign,
  processDueCampaigns: processDueEmailCampaigns,
  cancelCampaign: cancelEmailCampaign,
  duplicateCampaign: duplicateEmailCampaign,
  dryRunCampaign: dryRunEmailCampaign,
  sendTestAudience: sendCampaignTestAudience,
  confirmQuota: confirmEmailMonthlyQuota,
  createAutomation: createEmailAutomation,
  listAutomations: listEmailAutomations,
  transitionAutomation: transitionEmailAutomation,
  triggerAutomation: triggerEmailAutomation,
  listAutomationRuns,
  listAutomationRunsByContact,
  processDueAutomations: processDueAutomationRuns,
  getMetrics: getEmailDeliveryMetrics,
  listInactive: listInactiveEmailContacts,
  runRetention: runEmailRetention,
  createReengagement: createInactiveReengagementCampaign,
};

function filterFromFlags(flags: Flags): EmailContactFilter {
  return {
    status: optional(flags, "status") as EmailContactFilter["status"],
    origin: optional(flags, "origin"),
    list: optional(flags, "list"),
    tags: listFlag(flags, "tags"),
  };
}

export async function runEmailCli(
  argv: string[],
  options: {
    client: SupabaseClient;
    ownerId?: string;
    transport?: EmailTransportAdapter;
    from?: string;
    write?: (value: string) => void;
    operations?: EmailCliOperations;
  },
) {
  const { group, command, flags } = parseEmailCliArgs(argv);
  const commandKey = `${group ?? ""} ${command ?? ""}`.trim();
  const allowed = COMMAND_OPTIONS[commandKey];
  if (!allowed) throw new Error(`comando_invalido:${commandKey}\n${USAGE}`);
  const unsupported = Object.keys(flags).find((flag) => !allowed.has(flag));
  if (unsupported) throw new Error(`opcao_desconhecida:${unsupported}`);
  const write =
    options.write ?? ((value: string) => process.stdout.write(value));
  const operations = options.operations ?? defaultOperations;
  const serviceOptions: EmailServiceOptions = {
    client: options.client,
    ownerId: options.ownerId,
  };
  let result: unknown;

  switch (commandKey) {
    case "contacts add":
      result = await operations.add(contactInput(flags), serviceOptions);
      break;
    case "contacts update": {
      const input: UpdateEmailContactInput = {
        id: required(flags, "id"),
        email: optional(flags, "email"),
        origin: optional(flags, "origin"),
        full_name: optional(flags, "name"),
        status: optional(flags, "status") as UpdateEmailContactInput["status"],
        lists: listFlag(flags, "lists"),
        tags: listFlag(flags, "tags"),
        custom_fields: optional(flags, "custom-fields")
          ? jsonFlag(flags, "custom-fields")
          : undefined,
        preferences: optional(flags, "preferences")
          ? jsonFlag(flags, "preferences")
          : undefined,
        frequency_cap: optional(flags, "frequency-cap")
          ? numberFlag(flags, "frequency-cap")
          : undefined,
        consent: optional(flags, "consent")
          ? jsonFlag(flags, "consent")
          : undefined,
      };
      result = await operations.update(input, serviceOptions);
      break;
    }
    case "contacts list":
      result = await operations.list(filterFromFlags(flags), serviceOptions);
      break;
    case "contacts import-csv": {
      const csv = await readFile(required(flags, "file"), "utf8");
      result = await operations.importCsv(csv, {
        ...serviceOptions,
        updateExisting: flags["update-existing"] === true,
      });
      break;
    }
    case "contacts export": {
      const contacts = await operations.export(
        filterFromFlags(flags),
        serviceOptions,
      );
      const serialized = `${JSON.stringify(contacts, null, 2)}\n`;
      if (optional(flags, "file")) {
        const { writeFile } = await import("node:fs/promises");
        await writeFile(required(flags, "file"), serialized, { flag: "wx" });
        result = { exported: contacts.length, file: required(flags, "file") };
      } else {
        result = contacts;
      }
      break;
    }
    case "contacts delete":
      result = await operations.delete(required(flags, "id"), serviceOptions);
      break;
    case "contacts unsubscribe":
      result = await operations.unsubscribe(
        required(flags, "id"),
        serviceOptions,
      );
      break;
    case "segments create":
      result = await operations.createSegment(
        {
          name: required(flags, "name"),
          definition: jsonFlag(flags, "definition"),
        },
        serviceOptions,
      );
      break;
    case "templates create":
      result = await operations.createTemplate(
        {
          name: required(flags, "name"),
          document: jsonFlag(flags, "document"),
        },
        serviceOptions,
      );
      break;
    case "templates list":
      result = await operations.listTemplates(serviceOptions);
      break;
    case "templates get":
      result = await operations.getTemplate(
        required(flags, "template-id"),
        serviceOptions,
      );
      break;
    case "templates save":
      result = await operations.saveTemplate(
        {
          template_id: required(flags, "template-id"),
          document: jsonFlag(flags, "document"),
        },
        serviceOptions,
      );
      break;
    case "templates publish":
      result = await operations.publishTemplate(
        required(flags, "template-id"),
        required(flags, "version-id"),
        serviceOptions,
      );
      break;
    case "templates duplicate":
      result = await operations.duplicateTemplate(
        required(flags, "template-id"),
        serviceOptions,
      );
      break;
    case "templates render":
      result = {
        html: renderEmailDocument(
          jsonFlag(flags, "document"),
          optional(flags, "variables") ? jsonFlag(flags, "variables") : {},
        ),
      };
      break;
    case "campaigns create":
      result = await operations.createCampaign(
        {
          name: required(flags, "name"),
          template_id: required(flags, "template-id"),
          template_version_id: required(flags, "version-id"),
          subject: required(flags, "subject"),
          audience: jsonFlag(flags, "audience"),
          content_snapshot: jsonFlag(flags, "content"),
          scheduled_at: optional(flags, "scheduled-at"),
        },
        serviceOptions,
      );
      break;
    case "campaigns list":
      result = await operations.listCampaigns(serviceOptions);
      break;
    case "campaigns process":
      if (!options.transport || !options.from)
        throw new Error("campaign_transport_not_configured");
      result = await operations.processCampaign(
        required(flags, "id"),
        { from: options.from, category: optional(flags, "category") },
        options.transport,
        serviceOptions,
      );
      break;
    case "campaigns process-due":
      if (!options.transport || !options.from)
        throw new Error("campaign_transport_not_configured");
      result = await operations.processDueCampaigns(
        {
          from: options.from,
          category: optional(flags, "category"),
          limit: optional(flags, "limit")
            ? numberFlag(flags, "limit")
            : undefined,
        },
        options.transport,
        serviceOptions,
      );
      break;
    case "campaigns cancel":
      result = await operations.cancelCampaign(
        required(flags, "id"),
        serviceOptions,
      );
      break;
    case "campaigns duplicate":
      result = await operations.duplicateCampaign(
        required(flags, "id"),
        serviceOptions,
      );
      break;
    case "campaigns dry-run":
      result = await operations.dryRunCampaign(
        required(flags, "id"),
        serviceOptions,
      );
      break;
    case "campaigns test-send":
      if (!options.transport || !options.from)
        throw new Error("campaign_transport_not_configured");
      result = await operations.sendTestAudience(
        required(flags, "id"),
        listFlag(flags, "contact-ids") ?? [],
        { from: options.from, category: optional(flags, "category") },
        options.transport,
        serviceOptions,
      );
      break;
    case "quota confirm":
      result = await operations.confirmQuota(
        { month: optional(flags, "month") },
        serviceOptions,
      );
      break;
    case "automations create":
      result = await operations.createAutomation(
        {
          name: required(flags, "name"),
          trigger: required(flags, "trigger") as never,
          steps: jsonFlag(flags, "steps"),
          trigger_config: optional(flags, "trigger-config")
            ? jsonFlag(flags, "trigger-config")
            : undefined,
          goal: optional(flags, "goal"),
          exit_condition: optional(flags, "exit-condition")
            ? jsonFlag(flags, "exit-condition")
            : undefined,
          reentry_policy: optional(flags, "reentry-policy") as
            | "allow"
            | "deny"
            | undefined,
        },
        serviceOptions,
      );
      break;
    case "automations list":
      result = await operations.listAutomations(serviceOptions);
      break;
    case "automations transition":
      result = await operations.transitionAutomation(
        required(flags, "id"),
        required(flags, "lifecycle") as never,
        serviceOptions,
      );
      break;
    case "automations trigger":
      result = await operations.triggerAutomation(
        {
          automation_id: required(flags, "id"),
          contact_id: required(flags, "contact-id"),
          trigger_key: optional(flags, "trigger-key"),
        },
        serviceOptions,
      );
      break;
    case "automations runs":
      result = await operations.listAutomationRuns(
        required(flags, "id"),
        serviceOptions,
      );
      break;
    case "automations timeline":
      result = await operations.listAutomationRunsByContact(
        required(flags, "contact-id"),
        serviceOptions,
      );
      break;
    case "automations process-due":
      result = await operations.processDueAutomations({
        ...serviceOptions,
        transport: options.transport,
        from: options.from,
        limit: optional(flags, "limit")
          ? numberFlag(flags, "limit")
          : undefined,
      });
      break;
    case "observability metrics":
      result = await operations.getMetrics(
        {
          from: optional(flags, "from"),
          to: optional(flags, "to"),
          campaign_id: optional(flags, "campaign-id"),
          segment_id: optional(flags, "segment-id"),
        },
        serviceOptions,
      );
      break;
    case "observability inactive":
      result = await operations.listInactive(
        {
          inactiveSince: required(flags, "inactive-since"),
          filter: optional(flags, "segment-id")
            ? { dynamic_segment_id: required(flags, "segment-id") }
            : undefined,
        },
        serviceOptions,
      );
      break;
    case "observability retention":
      result = await operations.runRetention(
        {
          months: optional(flags, "months")
            ? numberFlag(flags, "months")
            : undefined,
        },
        serviceOptions,
      );
      break;
    case "observability reengage":
      result = await operations.createReengagement(
        {
          inactiveSince: required(flags, "inactive-since"),
          name: required(flags, "name"),
          template_id: required(flags, "template-id"),
          template_version_id: required(flags, "version-id"),
          subject: required(flags, "subject"),
          content_snapshot: jsonFlag(flags, "content"),
          segment_id: optional(flags, "segment-id"),
          scheduled_at: optional(flags, "scheduled-at"),
        },
        serviceOptions,
      );
      break;
    case "transactional send":
      result = await submitTransactionalEmail(
        {
          event_type: required(flags, "event-type"),
          recipient: required(flags, "recipient"),
          template: required(flags, "template"),
          variables: jsonFlag(flags, "variables"),
          idempotency_key: required(flags, "idempotency-key"),
        },
        {
          ...serviceOptions,
          transport: options.transport,
          from: options.from,
        },
      );
      break;
    default:
      throw new Error(`comando_invalido:${commandKey}\n${USAGE}`);
  }

  write(`${JSON.stringify(result, null, 2)}\n`);
  return result;
}

export { USAGE as EMAIL_CLI_USAGE };
