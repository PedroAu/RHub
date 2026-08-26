import { createHash } from "node:crypto";
import { isAbsolute, relative, resolve } from "node:path";
import type {
  EmailTransportAdapter,
  EmailTransportMessage,
  EmailTransportResult,
} from "../../src/transport.ts";
import type { SupabaseClient } from "@supabase/supabase-js";

export const ACCEPTANCE_CONFIRMATION = "EMAIL_ACCEPTANCE_ONLY";
export const MAX_CONTACTS = 15_000;
export const TRANSACTIONAL_P95_LIMIT_MS = 120_000;

const REAL_TRANSPORT_ENV = [
  "AWS_ACCESS_KEY_ID",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_SESSION_TOKEN",
  "AWS_PROFILE",
  "AWS_WEB_IDENTITY_TOKEN_FILE",
  "AWS_CONTAINER_CREDENTIALS_FULL_URI",
  "AWS_CONTAINER_CREDENTIALS_RELATIVE_URI",
  "EMAIL_FROM_ADDRESS",
  "SES_CONFIGURATION_SET",
  "SES_ENVIRONMENT",
  "SES_IDENTITY_VERIFIED",
  "SES_PRODUCTION_APPROVED",
] as const;

export type AcceptanceTarget = "test" | "acceptance";

export type EmailAcceptanceConfig = {
  target: AcceptanceTarget;
  transport: "fake";
  supabaseUrl: string;
  anonKey: string;
  serviceRoleKey: string;
  reportPath: string;
  overwriteReport: boolean;
  runId: string;
  runFingerprint: string;
  contactCount: number;
  contactBatchSize: number;
  quotaTotal: number;
  quotaOperations: number;
  concurrency: number;
  transactionalSamples: number;
  fakeLatencyMs: number;
  localTarget: boolean;
};

function required(env: NodeJS.ProcessEnv, name: string) {
  const value = env[name]?.trim();
  if (!value) throw new Error(`acceptance_config_required:${name}`);
  return value;
}

function integer(
  env: NodeJS.ProcessEnv,
  name: string,
  fallback: number,
  minimum: number,
  maximum: number,
) {
  const raw = env[name]?.trim();
  const value = raw ? Number(raw) : fallback;
  if (!Number.isInteger(value) || value < minimum || value > maximum)
    throw new Error(`acceptance_config_invalid:${name}`);
  return value;
}

function isLocalHostname(hostname: string) {
  return (
    hostname === "localhost" ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname === "host.docker.internal"
  );
}

function safeReportPath(value: string, cwd: string) {
  if (isAbsolute(value))
    throw new Error("acceptance_report_path_must_be_relative");
  const path = resolve(cwd, value);
  const fromWorkspace = relative(cwd, path);
  if (fromWorkspace.startsWith("..") || isAbsolute(fromWorkspace))
    throw new Error("acceptance_report_path_outside_workspace");
  if (!fromWorkspace.startsWith("output/email-acceptance/"))
    throw new Error("acceptance_report_path_must_use_output_directory");
  if (!path.endsWith(".json"))
    throw new Error("acceptance_report_path_must_be_json");
  return path;
}

export function readEmailAcceptanceConfig(
  env: NodeJS.ProcessEnv,
  cwd = process.cwd(),
): EmailAcceptanceConfig {
  if (required(env, "EMAIL_ACCEPTANCE_CONFIRM") !== ACCEPTANCE_CONFIRMATION)
    throw new Error("acceptance_confirmation_invalid");
  const target = required(env, "EMAIL_ACCEPTANCE_TARGET");
  if (target !== "test" && target !== "acceptance")
    throw new Error("acceptance_target_invalid");
  if (required(env, "EMAIL_ACCEPTANCE_TRANSPORT") !== "fake")
    throw new Error("acceptance_fake_transport_required");
  if (env.NODE_ENV === "production" || env.VERCEL_ENV === "production")
    throw new Error("acceptance_production_runtime_forbidden");
  const configuredRealTransport = REAL_TRANSPORT_ENV.filter((name) =>
    env[name]?.trim(),
  );
  if (configuredRealTransport.length)
    throw new Error("acceptance_real_transport_configuration_forbidden");

  const supabaseUrl = required(env, "SUPABASE_URL");
  let parsedUrl: URL;
  try {
    parsedUrl = new URL(supabaseUrl);
  } catch {
    throw new Error("acceptance_supabase_url_invalid");
  }
  if (!["http:", "https:"].includes(parsedUrl.protocol))
    throw new Error("acceptance_supabase_url_invalid");
  if (/(^|[.-])(prod|production)([.-]|$)/i.test(parsedUrl.hostname))
    throw new Error("acceptance_production_target_forbidden");

  const runId = required(env, "EMAIL_ACCEPTANCE_RUN_ID");
  if (!/^[a-z0-9][a-z0-9-]{2,47}$/.test(runId))
    throw new Error("acceptance_run_id_invalid");
  const contactCount = integer(
    env,
    "EMAIL_ACCEPTANCE_CONTACTS",
    MAX_CONTACTS,
    1,
    MAX_CONTACTS,
  );
  const quotaTotal = integer(
    env,
    "EMAIL_ACCEPTANCE_QUOTA_TOTAL",
    MAX_CONTACTS,
    1,
    MAX_CONTACTS,
  );
  if (
    target === "acceptance" &&
    (contactCount !== MAX_CONTACTS || quotaTotal !== MAX_CONTACTS)
  )
    throw new Error("acceptance_full_capacity_required");
  const transactionalSamples = integer(
    env,
    "EMAIL_ACCEPTANCE_TRANSACTIONAL_SAMPLES",
    100,
    1,
    Math.min(contactCount, 1_000),
  );
  const quotaOperations = integer(
    env,
    "EMAIL_ACCEPTANCE_QUOTA_OPERATIONS",
    Math.min(150, quotaTotal),
    1,
    quotaTotal,
  );

  return {
    target,
    transport: "fake",
    supabaseUrl,
    anonKey: required(env, "SUPABASE_ANON_KEY"),
    serviceRoleKey: required(env, "SUPABASE_SERVICE_ROLE_KEY"),
    reportPath: safeReportPath(
      required(env, "EMAIL_ACCEPTANCE_REPORT_PATH"),
      cwd,
    ),
    overwriteReport: env.EMAIL_ACCEPTANCE_OVERWRITE === "1",
    runId,
    runFingerprint: createHash("sha256")
      .update(runId)
      .digest("hex")
      .slice(0, 12),
    contactCount,
    contactBatchSize: integer(
      env,
      "EMAIL_ACCEPTANCE_CONTACT_BATCH_SIZE",
      500,
      1,
      1_000,
    ),
    quotaTotal,
    quotaOperations,
    concurrency: integer(env, "EMAIL_ACCEPTANCE_CONCURRENCY", 10, 1, 50),
    transactionalSamples,
    fakeLatencyMs: integer(
      env,
      "EMAIL_ACCEPTANCE_FAKE_LATENCY_MS",
      5,
      0,
      5_000,
    ),
    localTarget: isLocalHostname(parsedUrl.hostname),
  };
}

export function deterministicContactFixture(
  runId: string,
  ownerId: string,
  index: number,
) {
  const sequence = String(index + 1).padStart(5, "0");
  const email = `acceptance-${runId}-${sequence}@example.invalid`;
  return {
    owner_id: ownerId,
    email,
    email_normalized: email,
    full_name: `Fixture ${sequence}`,
    status: "active",
    origin: `acceptance-${runId}`,
    consent: {
      granted: true,
      source: "acceptance-harness",
      method: "deterministic-fixture",
    },
    custom_fields: { cohort: index % 2 === 0 ? "even" : "odd" },
    preferences: { transactional: true },
    frequency_cap: 10,
  };
}

export function quotaChunks(total: number, operations: number) {
  const base = Math.floor(total / operations);
  const remainder = total % operations;
  return Array.from(
    { length: operations },
    (_unused, index) => base + (index < remainder ? 1 : 0),
  );
}

type IsolationQueryResult = {
  count: number | null;
  status: number;
  error: { code?: string } | null;
};

export function classifyIsolationResult(
  result: IsolationQueryResult,
): "zero_rows" | "access_denied" | null {
  if (
    result.error === null &&
    result.status >= 200 &&
    result.status < 300 &&
    result.count === 0
  )
    return "zero_rows";
  if (
    [401, 403].includes(result.status) ||
    ["42501", "PGRST301", "PGRST302"].includes(result.error?.code ?? "")
  )
    return "access_denied";
  return null;
}

const ACCEPTANCE_OWNER_DELETE_ORDER = [
  "email_transactional_request",
  "email_delivery",
  "email_dynamic_segment",
  "email_template",
  "email_contact",
  "email_contact_audit",
  "email_monthly_quota",
  "email_campaign_audit",
  "email_operational_alert",
] as const;

const ACCEPTANCE_OWNER_VERIFY_TABLES = [
  "email_contact",
  "email_contact_audit",
  "email_dynamic_segment",
  "email_monthly_quota",
  "email_campaign_audit",
  "email_operational_alert",
  "email_transactional_request",
  "email_delivery",
  "email_template",
  "email_template_version",
] as const;

export async function cleanupAcceptanceOwners(
  service: SupabaseClient,
  ownerIds: string[],
) {
  if (!ownerIds.length) return { isolatedOwnersRemoved: 0, residualRows: 0 };
  for (const table of ACCEPTANCE_OWNER_DELETE_ORDER) {
    const { error } = await service
      .from(table)
      .delete()
      .in("owner_id", ownerIds);
    if (error) throw new Error(`acceptance_cleanup_delete_failed:${table}`);
  }
  for (const ownerId of [...ownerIds].reverse()) {
    const { error } = await service.auth.admin.deleteUser(ownerId, false);
    if (error) throw new Error("acceptance_cleanup_auth_delete_failed");
    const lookup = await service.auth.admin.getUserById(ownerId);
    if (!lookup.error) throw new Error("acceptance_cleanup_auth_user_residual");
  }
  for (const table of ACCEPTANCE_OWNER_VERIFY_TABLES) {
    const { count, error } = await service
      .from(table)
      .select("owner_id", { count: "exact", head: true })
      .in("owner_id", ownerIds);
    if (error) throw new Error(`acceptance_cleanup_verify_failed:${table}`);
    if (count !== 0) throw new Error(`acceptance_cleanup_residual:${table}`);
  }
  return { isolatedOwnersRemoved: ownerIds.length, residualRows: 0 };
}

export function percentile(values: number[], quantile: number) {
  if (!values.length) throw new Error("percentile_values_required");
  if (quantile < 0 || quantile > 1)
    throw new Error("percentile_quantile_invalid");
  const sorted = [...values].sort((left, right) => left - right);
  const index = Math.max(0, Math.ceil(quantile * sorted.length) - 1);
  return Number(sorted[index]!.toFixed(2));
}

export async function boundedMap<T, R>(
  items: T[],
  concurrency: number,
  operation: (item: T, index: number) => Promise<R>,
) {
  const results = new Array<R>(items.length);
  let cursor = 0;
  async function worker() {
    while (cursor < items.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await operation(items[index]!, index);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, () => worker()),
  );
  return results;
}

export class AcceptanceFakeTransport implements EmailTransportAdapter {
  sent = 0;
  private readonly latencyMs: number;

  constructor(latencyMs: number) {
    this.latencyMs = latencyMs;
  }

  async send(_message: EmailTransportMessage): Promise<EmailTransportResult> {
    if (this.latencyMs)
      await new Promise((resolveDelay) =>
        setTimeout(resolveDelay, this.latencyMs),
      );
    this.sent += 1;
    return { provider_message_id: `acceptance-fake-${this.sent}` };
  }
}

const FORBIDDEN_REPORT_KEYS =
  /(email|recipient|password|secret|token|key|supabase_url|owner_id|template_id|delivery_id|provider_message_id)/i;
const EMAIL_VALUE = /[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9.-]+\.[a-z]{2,}/i;

export function assertSanitizedAcceptanceReport(
  report: unknown,
  forbiddenValues: string[] = [],
) {
  const visit = (value: unknown, path: string): void => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => visit(item, `${path}[${index}]`));
      return;
    }
    if (value && typeof value === "object") {
      for (const [key, item] of Object.entries(value)) {
        if (FORBIDDEN_REPORT_KEYS.test(key))
          throw new Error(`acceptance_report_forbidden_key:${path}.${key}`);
        visit(item, `${path}.${key}`);
      }
      return;
    }
    if (typeof value !== "string") return;
    if (EMAIL_VALUE.test(value) || /bearer\s|eyJ[a-zA-Z0-9_-]+\./i.test(value))
      throw new Error(`acceptance_report_forbidden_value:${path}`);
    for (const forbidden of forbiddenValues.filter((item) => item.length >= 4))
      if (value.includes(forbidden))
        throw new Error(`acceptance_report_forbidden_value:${path}`);
  };
  visit(report, "report");
}
