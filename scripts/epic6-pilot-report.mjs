#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js';
import { writeFile } from 'node:fs/promises';
import { buildPilotReport } from '../packages/knowledge/src/pilot-report.ts';

const args = process.argv.slice(2);
const runId = process.env.EPIC6_RUN_ID ?? args.find((arg) => arg.startsWith('--run-id='))?.slice('--run-id='.length);
const outputPath = process.env.EPIC6_REPORT_OUT ?? args.find((arg) => arg.startsWith('--out='))?.slice('--out='.length);
if (!runId) throw new Error('report_requires_run_id');
const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) throw new Error('report_requires_SUPABASE_URL_and_SUPABASE_SERVICE_ROLE_KEY');
const questions = (process.env.EPIC6_VERIFICATION_QUESTIONS ?? '').split('|');
const report = await buildPilotReport(createClient(url, key), runId, questions);
const serialized = `${JSON.stringify(report, null, 2)}\n`;
if (outputPath) await writeFile(outputPath, serialized, 'utf8');
else process.stdout.write(serialized);
