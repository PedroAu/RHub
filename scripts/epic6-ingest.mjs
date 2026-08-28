#!/usr/bin/env node
import { readFile, stat } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import { localEmbeddingProviderFromEnv } from "../packages/knowledge/src/embeddings.ts";
import { runIngestion } from "../packages/knowledge/src/publisher.ts";

const args = new Set(process.argv.slice(2));
const currentRoot =
  process.env.RHUB_EPIC6_CURRENT_ROOT ??
  "/Volumes/NO NAME/Backups/01_RH-CURSOS_ATUAL";
const historyRoot =
  process.env.RHUB_EPIC6_HISTORY_ROOT ??
  "/Volumes/NO NAME/Backups/02_RH-CURSOS_HISTORICO";
const fiscalRoot =
  process.env.RHUB_EPIC6_FISCAL_ROOT ??
  "/Volumes/NO NAME/Backups/05_FISCAL_NFE";
const mode = args.has("--publish") ? "publish" : "dry_run";
const parentRunId =
  process.env.EPIC6_PARENT_RUN_ID ??
  [...args]
    .find((arg) => arg.startsWith("--parent-run-id="))
    ?.slice("--parent-run-id=".length);
const priorityMaxBytes =
  process.env.EPIC6_PRIORITY_MAX_BYTES ??
  [...args]
    .find((arg) => arg.startsWith("--priority-max-bytes="))
    ?.slice("--priority-max-bytes=".length);
const priorityMaxFiles =
  process.env.EPIC6_PRIORITY_MAX_FILES ??
  [...args]
    .find((arg) => arg.startsWith("--priority-max-files="))
    ?.slice("--priority-max-files=".length);
const priorityMaxPriority =
  process.env.EPIC6_PRIORITY_MAX_PRIORITY ??
  [...args]
    .find((arg) => arg.startsWith("--priority-max-priority="))
    ?.slice("--priority-max-priority=".length);
const priorityCategories =
  process.env.EPIC6_PRIORITY_CATEGORIES ??
  [...args]
    .find((arg) => arg.startsWith("--priority-categories="))
    ?.slice("--priority-categories=".length);
const manifestPath =
  process.env.EPIC6_MANIFEST ??
  [...args]
    .find((arg) => arg.startsWith("--manifest="))
    ?.slice("--manifest=".length);

function positiveNumber(raw, label, fallback) {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isFinite(value) || value <= 0)
    throw new Error(`invalid_${label}`);
  return value;
}

async function assertDirectory(rootKey, rootPath) {
  try {
    const details = await stat(rootPath);
    if (!details.isDirectory()) throw new Error("not_a_directory");
  } catch (error) {
    const code =
      error?.code === "ENOENT"
        ? "missing"
        : error?.message === "not_a_directory"
          ? "not_a_directory"
          : "unreadable";
    throw new Error(`epic6_root_${code}:${rootKey}`);
  }
}

async function assertSupabaseReachable(url, key) {
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    throw new Error("publish_requires_valid_SUPABASE_URL");
  }
  if (!["http:", "https:"].includes(parsed.protocol))
    throw new Error("publish_requires_http_SUPABASE_URL");
  const endpoint = new URL("/rest/v1/", parsed);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch(endpoint, {
      headers: { apikey: key },
      signal: controller.signal,
    });
    if (response.status >= 500) throw new Error(`http_${response.status}`);
  } catch (error) {
    const reason = error?.name === "AbortError" ? "timeout" : "unreachable";
    throw new Error(`publish_supabase_${reason}:${parsed.host}`);
  } finally {
    clearTimeout(timeout);
  }
}

const options = {
  mode,
  roots: {
    "01_RH-CURSOS_ATUAL": currentRoot,
    "02_RH-CURSOS_HISTORICO": historyRoot,
    "05_FISCAL_NFE": fiscalRoot,
  },
  pipelineVersion: "epic6-local-cli-1.0.0",
  parentRunId,
};

if (manifestPath) {
  const parsedManifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const fileList = Array.isArray(parsedManifest)
    ? parsedManifest
    : parsedManifest?.files;
  if (!Array.isArray(fileList))
    throw new Error("manifest_must_contain_files_array");
  options.fileList = fileList;
}

if (mode === "publish") {
  options.priority = {
    maxBytes: positiveNumber(
      priorityMaxBytes,
      "priority_max_bytes",
      50 * 1024 * 1024,
    ),
    maxFiles: positiveNumber(
      priorityMaxFiles,
      "priority_max_files",
      Number.POSITIVE_INFINITY,
    ),
    maxPriority: priorityMaxPriority ?? "A",
    categories: priorityCategories
      ? priorityCategories
          .split(",")
          .map((value) => value.trim())
          .filter(Boolean)
      : undefined,
  };
}

await Promise.all(
  Object.entries(options.roots).map(([rootKey, rootPath]) =>
    assertDirectory(rootKey, rootPath),
  ),
);

let client = null;
if (mode === "publish") {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const numbers = [
    "dbBytesUsed",
    "storageBytesUsed",
    "dbLimitBytes",
    "storageLimitBytes",
    "guardRatio",
  ];
  if (!url || !key)
    throw new Error(
      "publish_requires_SUPABASE_URL_and_SUPABASE_SERVICE_ROLE_KEY",
    );
  const quota = Object.fromEntries(
    numbers.map((name) => [
      name,
      Number(
        process.env[
          `EPIC6_${name.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}`
        ],
      ),
    ]),
  );
  if (Object.values(quota).some((value) => !Number.isFinite(value)))
    throw new Error("publish_requires_EPIC6_quota_measurements");
  if (
    Object.entries(quota).some(
      ([name, value]) => name !== "guardRatio" && value < 0,
    ) ||
    quota.guardRatio <= 0 ||
    quota.guardRatio > 1
  ) {
    throw new Error("publish_requires_valid_EPIC6_quota_measurements");
  }
  await assertSupabaseReachable(url, key);
  options.quota = quota;
  options.embeddingProvider = localEmbeddingProviderFromEnv();
  client = createClient(url, key);
}

const report = await runIngestion(client, options);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (
  report.status === "failed" ||
  report.status === "paused" ||
  report.status === "quota_blocked"
)
  process.exitCode = 2;
