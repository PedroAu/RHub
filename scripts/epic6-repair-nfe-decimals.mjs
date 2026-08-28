import { createClient } from "@supabase/supabase-js";
import {
  extractFacts,
  factDedupeKey,
} from "../packages/knowledge/src/facts.ts";

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error("supabase_service_role_required");

const client = createClient(url, key, {
  auth: { autoRefreshToken: false, persistSession: false },
});
const PIPELINE_VERSION = "epic6-nfe-decimal-repair-1.0.0";
const EXTRACTOR_VERSION = "nfe-decimal-repair-1.0.0";
const TARGET_CODES = new Set(["gross_amount", "tax_amount", "net_amount"]);

function assertDb(response) {
  if (response.error) throw response.error;
  return response.data;
}

function now() {
  return new Date().toISOString();
}

const factCorpusLimit = 10000;
const decisionFacts =
  assertDb(
    await client.rpc("list_decision_facts", {
      p_period_start: null,
      p_period_end: null,
      p_limit: factCorpusLimit,
    }),
  ) ?? [];
if (decisionFacts.length >= factCorpusLimit)
  throw new Error("fact_corpus_truncated");
const nfeFacts = decisionFacts.filter(
  (fact) => fact.category_code === "nfe_xml",
);
const documentVersionIds = [
  ...new Set(nfeFacts.map((fact) => fact.document_version_id)),
];
if (documentVersionIds.length === 0) {
  console.log(JSON.stringify({ status: "no_nfe_documents", corrections: 0 }));
  process.exit(0);
}

const versions = assertDb(
  await client
    .schema("knowledge")
    .from("knowledge_document_version")
    .select("id,source_version_id,normalized_text,content_digest")
    .in("id", documentVersionIds),
);
const versionById = new Map(
  (versions ?? []).map((version) => [version.id, version]),
);
const factTypes = assertDb(
  await client
    .schema("warehouse")
    .from("fact_type")
    .select("id,code,category_code")
    .eq("category_code", "nfe_xml")
    .in("code", [...TARGET_CODES]),
);
const factTypeById = new Map(
  (factTypes ?? []).map((factType) => [factType.id, factType]),
);
const factTypeIds = [...factTypeById.keys()];
const records = assertDb(
  await client
    .schema("warehouse")
    .from("fact_record")
    .select(
      "id,fact_type_id,document_version_id,locator_id,validation_status,numeric_value",
    )
    .in("fact_type_id", factTypeIds)
    .in("document_version_id", documentVersionIds),
);
const recordIds = (records ?? []).map((record) => record.id);
const correctionEvents =
  recordIds.length === 0
    ? []
    : assertDb(
        await client
          .schema("warehouse")
          .from("fact_correction_event")
          .select("old_fact_id,new_fact_id")
          .in("old_fact_id", recordIds),
      );
const correctedOldIds = new Set(
  (correctionEvents ?? []).map((event) => event.old_fact_id),
);
const locatorIds = [
  ...new Set((records ?? []).map((record) => record.locator_id)),
];
const locators = assertDb(
  await client
    .schema("knowledge")
    .from("source_locator")
    .select("id,locator_digest")
    .in("id", locatorIds),
);
const locatorById = new Map(
  (locators ?? []).map((locator) => [locator.id, locator]),
);
const sourcePathByVersion = new Map(
  nfeFacts.map((fact) => [fact.document_version_id, fact.source_path]),
);

const mismatches = [];
for (const documentVersionId of documentVersionIds) {
  const version = versionById.get(documentVersionId);
  if (!version?.normalized_text) continue;
  const expected = new Map(
    extractFacts(
      version.normalized_text,
      sourcePathByVersion.get(documentVersionId) ?? "document.xml",
      "nfe_xml",
    )
      .filter((fact) => TARGET_CODES.has(fact.code))
      .map((fact) => [fact.code, fact]),
  );
  const documentRecords = (records ?? []).filter(
    (record) =>
      record.document_version_id === documentVersionId &&
      !correctedOldIds.has(record.id),
  );
  for (const record of documentRecords) {
    const factType = factTypeById.get(record.fact_type_id);
    const extracted = factType ? expected.get(factType.code) : undefined;
    const locator = locatorById.get(record.locator_id);
    if (
      !factType ||
      extracted?.numericValue === undefined ||
      !locator ||
      Number(record.numeric_value) === Number(extracted.numericValue)
    )
      continue;
    mismatches.push({ record, extracted, locator, version });
  }
}

if (mismatches.length === 0) {
  console.log(
    JSON.stringify({
      status: "already_correct_or_no_mismatch",
      nfeDocuments: documentVersionIds.length,
      corrections: 0,
    }),
  );
  process.exit(0);
}

const run = assertDb(
  await client
    .schema("private_ingestion")
    .from("ingestion_run")
    .insert({
      mode: "publish",
      status: "running",
      source_roots: [
        "01_RH-CURSOS_ATUAL",
        "02_RH-CURSOS_HISTORICO",
        "05_FISCAL_NFE",
      ],
      pipeline_version: PIPELINE_VERSION,
      extractor_manifest: { nfe_xml: EXTRACTOR_VERSION },
      counters: {
        repair_code: "nfe_xml_decimal_separator",
        candidates: mismatches.length,
      },
      bytes_scanned: 0,
      bytes_published: 0,
      error_summary: {},
    })
    .select("id")
    .single(),
);

const attempts = new Map();
let corrections = 0;
try {
  for (const item of mismatches) {
    let attempt = attempts.get(item.version.source_version_id);
    if (!attempt) {
      const timestamp = now();
      attempt = assertDb(
        await client
          .schema("private_ingestion")
          .from("extraction_attempt")
          .insert({
            run_id: run.id,
            source_version_id: item.version.source_version_id,
            extractor_name: "plain-text",
            extractor_version: EXTRACTOR_VERSION,
            status: "succeeded",
            started_at: timestamp,
            finished_at: timestamp,
            text_bytes: Buffer.byteLength(item.version.normalized_text),
            table_bytes: 0,
            output_digest: item.version.content_digest,
            error_code: null,
            error_detail: null,
          })
          .select("id")
          .single(),
      );
      attempts.set(item.version.source_version_id, attempt);
    }
    const dedupeKey = factDedupeKey(
      item.extracted,
      item.version.source_version_id,
      item.locator.locator_digest,
    );
    const correction = assertDb(
      await client.schema("private_ingestion").rpc("correct_fact_decimal", {
        p_old_fact_id: item.record.id,
        p_new_extraction_attempt_id: attempt.id,
        p_new_numeric_value: item.extracted.numericValue,
        p_extractor_name: "plain-text",
        p_extractor_version: EXTRACTOR_VERSION,
        p_dedupe_key: dedupeKey,
        p_source_digest: item.version.content_digest,
      }),
    );
    if (!correction.replayed) corrections += 1;
  }
  assertDb(
    await client
      .schema("private_ingestion")
      .from("ingestion_run")
      .update({
        status: "completed",
        finished_at: now(),
        counters: {
          repair_code: "nfe_xml_decimal_separator",
          candidates: mismatches.length,
          corrections,
        },
        bytes_published: 0,
      })
      .eq("id", run.id),
  );
  console.log(
    JSON.stringify({
      status: "completed",
      runId: run.id,
      nfeDocuments: documentVersionIds.length,
      candidates: mismatches.length,
      corrections,
      newFactsPending: corrections,
    }),
  );
} catch (error) {
  await client
    .schema("private_ingestion")
    .from("ingestion_run")
    .update({
      status: "completed_with_errors",
      finished_at: now(),
      error_summary: { codes: ["nfe_decimal_repair_failed"] },
    })
    .eq("id", run.id);
  throw error;
}
