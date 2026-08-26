import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { performance } from "node:perf_hooks";
import { createClient } from "@supabase/supabase-js";
import {
  createDynamicSegment,
  listEmailContacts,
  updateEmailContact,
} from "../packages/email/src/contacts.ts";
import {
  createEmailTemplate,
  publishEmailTemplateVersion,
} from "../packages/email/src/templates.ts";
import { reserveMonthlyQuota } from "../packages/email/src/campaigns.ts";
import { submitTransactionalEmail } from "../packages/email/src/transactional.ts";
import {
  AcceptanceFakeTransport,
  MAX_CONTACTS,
  TRANSACTIONAL_P95_LIMIT_MS,
  assertSanitizedAcceptanceReport,
  boundedMap,
  classifyIsolationResult,
  cleanupAcceptanceOwners,
  deterministicContactFixture,
  percentile,
  quotaChunks,
  readEmailAcceptanceConfig,
} from "../packages/email/tests/support/acceptance-harness.ts";

const config = readEmailAcceptanceConfig(process.env);
const service = createClient(config.supabaseUrl, config.serviceRoleKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const anonymous = createClient(config.supabaseUrl, config.anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const createdUsers = [];
let primaryClient;
let observerClient;
let primaryUserId;
let observerUserId;
let stage = "bootstrap";
const startedAt = new Date().toISOString();

function safeFailure(stageName) {
  return { stage: stageName, code: "acceptance_stage_failed", count: 1 };
}

async function createIsolatedOwner(label) {
  const login = `email-acceptance-${config.runId}-${label}@example.invalid`;
  const password = `A-${randomBytes(24).toString("base64url")}9!`;
  const { data, error } = await service.auth.admin.createUser({
    email: login,
    password,
    email_confirm: true,
  });
  if (error) throw error;
  createdUsers.push(data.user.id);
  const client = createClient(config.supabaseUrl, config.anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: signInError } = await client.auth.signInWithPassword({
    email: login,
    password,
  });
  if (signInError) throw signInError;
  return { client, userId: data.user.id };
}

async function insertContacts() {
  const durations = [];
  for (
    let offset = 0;
    offset < config.contactCount;
    offset += config.contactBatchSize
  ) {
    const batch = Array.from(
      {
        length: Math.min(config.contactBatchSize, config.contactCount - offset),
      },
      (_unused, index) =>
        deterministicContactFixture(
          config.runId,
          primaryUserId,
          offset + index,
        ),
    );
    const start = performance.now();
    const { error } = await primaryClient.from("email_contact").insert(batch);
    if (error) throw error;
    durations.push(performance.now() - start);
  }
  const { count, error } = await primaryClient
    .from("email_contact")
    .select("id", { count: "exact", head: true })
    .eq("owner_id", primaryUserId)
    .eq("origin", `acceptance-${config.runId}`);
  if (error) throw error;
  if (count !== config.contactCount)
    throw new Error("acceptance_contact_count_mismatch");
  return {
    requested: config.contactCount,
    persisted: count,
    rejected: 0,
    full_capacity_covered: config.contactCount === MAX_CONTACTS,
    batches: durations.length,
    batch_latency_ms: {
      p50: percentile(durations, 0.5),
      p95: percentile(durations, 0.95),
      p99: percentile(durations, 0.99),
    },
  };
}

async function verifyIsolation() {
  const queries = [observerClient, anonymous].map((client) =>
    client
      .from("email_contact")
      .select("id", { count: "exact", head: true })
      .eq("owner_id", primaryUserId),
  );
  const [observerResult, anonymousResult] = await Promise.all(queries);
  const observerIsolation = classifyIsolationResult(observerResult);
  const anonymousIsolation = classifyIsolationResult(anonymousResult);
  if (!observerIsolation || !anonymousIsolation)
    throw new Error("acceptance_owner_isolation_failed");
  return {
    authenticated_other_owner: observerIsolation,
    anonymous: anonymousIsolation,
  };
}

async function verifyDynamicSegmentRecalculation() {
  const segment = await createDynamicSegment(
    {
      name: "Acceptance cohort segment",
      definition: {
        all: [
          {
            field: "custom_fields.cohort",
            operator: "eq",
            value: "even",
          },
        ],
      },
    },
    { client: primaryClient, ownerId: primaryUserId },
  );
  const before = await listEmailContacts(
    { dynamic_segment_id: segment.id, limit: config.contactCount },
    { client: primaryClient, ownerId: primaryUserId },
  );
  const target = deterministicContactFixture(config.runId, primaryUserId, 0);
  const targetContact = before.find(
    (contact) => contact.email === target.email,
  );
  if (!targetContact) throw new Error("acceptance_segment_target_missing");
  await updateEmailContact(
    {
      id: targetContact.id,
      custom_fields: { cohort: "odd" },
    },
    { client: primaryClient, ownerId: primaryUserId },
  );
  const after = await listEmailContacts(
    { dynamic_segment_id: segment.id, limit: config.contactCount },
    { client: primaryClient, ownerId: primaryUserId },
  );
  const expectedBefore = Math.ceil(config.contactCount / 2);
  if (before.length !== expectedBefore || after.length !== expectedBefore - 1)
    throw new Error("acceptance_segment_recalculation_mismatch");
  return {
    matched_before: before.length,
    matched_after: after.length,
    recalculated_without_duplicates: true,
    full_capacity_covered: config.contactCount === MAX_CONTACTS,
  };
}

async function exerciseQuota() {
  const chunks = quotaChunks(config.quotaTotal, config.quotaOperations);
  const results = await boundedMap(chunks, config.concurrency, (requested) =>
    reserveMonthlyQuota(
      { requested, month: "2099-12" },
      { client: primaryClient, ownerId: primaryUserId },
    ),
  );
  const failures = results.filter((result) => !result.allowed).length;
  const { data: persisted, error } = await primaryClient
    .from("email_monthly_quota")
    .select("used, monthly_limit")
    .eq("owner_id", primaryUserId)
    .eq("month", "2099-12")
    .single();
  if (error) throw error;
  const fullCapacity = config.quotaTotal === MAX_CONTACTS;
  const overflow = fullCapacity
    ? await reserveMonthlyQuota(
        { requested: 1, month: "2099-12" },
        { client: primaryClient, ownerId: primaryUserId },
      )
    : null;
  if (failures || persisted.used !== config.quotaTotal)
    throw new Error("acceptance_quota_count_mismatch");
  if (fullCapacity && overflow?.allowed)
    throw new Error("acceptance_quota_overflow_not_blocked");
  return {
    requested: config.quotaTotal,
    persisted: persisted.used,
    limit: persisted.monthly_limit,
    operations: config.quotaOperations,
    concurrency: config.concurrency,
    operation_failures: failures,
    full_capacity_covered: fullCapacity,
    overflow_blocked: fullCapacity ? !overflow?.allowed : null,
  };
}

async function exerciseTransactional() {
  const template = await createEmailTemplate(
    {
      name: "Acceptance fixture",
      document: { variables: [], blocks: [{ type: "text", text: "Fixture" }] },
    },
    { client: primaryClient, ownerId: primaryUserId },
  );
  await publishEmailTemplateVersion(template.template.id, template.version.id, {
    client: primaryClient,
    ownerId: primaryUserId,
  });
  const transport = new AcceptanceFakeTransport(config.fakeLatencyMs);
  const samples = Array.from(
    { length: config.transactionalSamples },
    (_, index) => index,
  );
  const durations = await boundedMap(
    samples,
    config.concurrency,
    async (index) => {
      const recipient = deterministicContactFixture(
        config.runId,
        primaryUserId,
        index,
      ).email;
      const start = performance.now();
      const submission = await submitTransactionalEmail(
        {
          event_type: "acceptance.fixture",
          recipient,
          template: template.version.id,
          variables: {},
          idempotency_key: `acceptance-${config.runId}-${String(index).padStart(6, "0")}`,
        },
        {
          client: primaryClient,
          ownerId: primaryUserId,
          from: "acceptance-sender@example.invalid",
          transport,
        },
      );
      if (submission.duplicate || submission.result.status !== "sent")
        throw new Error("acceptance_transactional_result_invalid");
      return performance.now() - start;
    },
  );
  const p95 = percentile(durations, 0.95);
  if (transport.sent !== config.transactionalSamples)
    throw new Error("acceptance_fake_transport_count_mismatch");
  if (p95 > TRANSACTIONAL_P95_LIMIT_MS)
    throw new Error("acceptance_transactional_p95_exceeded");
  return {
    samples: durations.length,
    failures: 0,
    fake_transport_calls: transport.sent,
    metric: "submission_call_to_initial_result_ms",
    percentiles_ms: {
      p50: percentile(durations, 0.5),
      p95,
      p99: percentile(durations, 0.99),
    },
    p95_limit_ms: TRANSACTIONAL_P95_LIMIT_MS,
    p95_within_limit: true,
  };
}

async function cleanup() {
  await primaryClient?.auth.signOut();
  await observerClient?.auth.signOut();
  const cleanup = await cleanupAcceptanceOwners(service, createdUsers);
  return {
    isolated_owners_removed: cleanup.isolatedOwnersRemoved,
    residual_rows: cleanup.residualRows,
    verified: true,
  };
}

let contacts;
let isolation;
let dynamicSegment;
let quota;
let transactional;
let failure;
let cleanupResult = {
  isolated_owners_removed: 0,
  residual_rows: null,
  verified: false,
};

try {
  stage = "owner_setup";
  const primary = await createIsolatedOwner("primary");
  primaryClient = primary.client;
  primaryUserId = primary.userId;
  const observer = await createIsolatedOwner("observer");
  observerClient = observer.client;
  observerUserId = observer.userId;
  if (observerUserId === primaryUserId)
    throw new Error("acceptance_owner_collision");

  stage = "contact_capacity";
  contacts = await insertContacts();
  stage = "owner_isolation";
  isolation = await verifyIsolation();
  stage = "dynamic_segment_recalculation";
  dynamicSegment = await verifyDynamicSegmentRecalculation();
  stage = "quota_capacity";
  quota = await exerciseQuota();
  stage = "transactional_latency";
  transactional = await exerciseTransactional();
} catch {
  failure = safeFailure(stage);
} finally {
  try {
    stage = "cleanup";
    cleanupResult = await cleanup();
  } catch {
    failure ??= safeFailure(stage);
  }
}

const passed = !failure && cleanupResult.verified;
const report = {
  schema_version: 1,
  generated_at: new Date().toISOString(),
  started_at: startedAt,
  target: config.target,
  evidence_scope: config.localTarget
    ? "local_readiness_only"
    : config.target === "acceptance"
      ? "acceptance_environment_evidence"
      : "test_environment_readiness",
  acceptance_claim: false,
  transport: "fake",
  run_fingerprint: config.runFingerprint,
  configuration: {
    contact_count: config.contactCount,
    contact_batch_size: config.contactBatchSize,
    quota_total: config.quotaTotal,
    quota_operations: config.quotaOperations,
    concurrency: config.concurrency,
    transactional_samples: config.transactionalSamples,
    fake_latency_ms: config.fakeLatencyMs,
  },
  checks: {
    contacts,
    isolation,
    dynamic_segment: dynamicSegment,
    quota,
    transactional,
    cleanup: cleanupResult,
  },
  failures: failure ? [failure] : [],
  result: passed ? "pass" : "fail",
  notes: [
    "This report contains no PII, credentials, target URL or database identifiers.",
    config.localTarget
      ? "A local run proves readiness only and is not acceptance evidence."
      : "This harness evidence does not grant product, QA, SES/DNS or pilot acceptance.",
  ],
};

assertSanitizedAcceptanceReport(report, [
  config.supabaseUrl,
  config.anonKey,
  config.serviceRoleKey,
  primaryUserId ?? "",
  observerUserId ?? "",
]);
await mkdir(dirname(config.reportPath), { recursive: true });
await writeFile(config.reportPath, `${JSON.stringify(report, null, 2)}\n`, {
  flag: config.overwriteReport ? "w" : "wx",
  mode: 0o600,
});
process.stdout.write(
  `${JSON.stringify({ result: report.result, evidence_scope: report.evidence_scope, acceptance_claim: false, report_path: config.reportPath })}\n`,
);
process.exit(passed ? 0 : 1);
