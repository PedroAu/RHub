#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js';
import { localEmbeddingProviderFromEnv } from '../packages/knowledge/src/embeddings.ts';
import { runIngestion } from '../packages/knowledge/src/publisher.ts';

const args = new Set(process.argv.slice(2));
const currentRoot = process.env.RHUB_EPIC6_CURRENT_ROOT ?? '/Volumes/NO NAME/Backups/01_RH-CURSOS_ATUAL';
const historyRoot = process.env.RHUB_EPIC6_HISTORY_ROOT ?? '/Volumes/NO NAME/Backups/02_RH-CURSOS_HISTORICO';
const mode = args.has('--publish') ? 'publish' : 'dry_run';
const parentRunId = process.env.EPIC6_PARENT_RUN_ID ?? [...args].find((arg) => arg.startsWith('--parent-run-id='))?.slice('--parent-run-id='.length);

const options = {
  mode,
  roots: { '01_RH-CURSOS_ATUAL': currentRoot, '02_RH-CURSOS_HISTORICO': historyRoot },
  pipelineVersion: 'epic6-local-cli-1.0.0',
  parentRunId,
};

let client = null;
if (mode === 'publish') {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const numbers = ['dbBytesUsed', 'storageBytesUsed', 'dbLimitBytes', 'storageLimitBytes', 'guardRatio'];
  if (!url || !key) throw new Error('publish_requires_SUPABASE_URL_and_SUPABASE_SERVICE_ROLE_KEY');
  const quota = Object.fromEntries(numbers.map((name) => [name, Number(process.env[`EPIC6_${name.replace(/[A-Z]/g, (letter) => `_${letter}`).toUpperCase()}`])]));
  if (Object.values(quota).some((value) => !Number.isFinite(value))) throw new Error('publish_requires_EPIC6_quota_measurements');
  options.quota = quota;
  options.embeddingProvider = localEmbeddingProviderFromEnv();
  client = createClient(url, key);
}

const report = await runIngestion(client, options);
process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
if (report.status === 'failed' || report.status === 'paused' || report.status === 'quota_blocked') process.exitCode = 2;
