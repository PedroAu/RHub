#!/usr/bin/env node
import { createClient } from '@supabase/supabase-js';
import { CAPACITY_CLI_USAGE, runCapacityCli } from '../packages/capacidade/src/cli.ts';

const args = process.argv.slice(2);
if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
  process.stdout.write(`${CAPACITY_CLI_USAGE}\n`);
  process.exit(0);
}

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const email = process.env.RHUB_CAPACITY_EMAIL;
const password = process.env.RHUB_CAPACITY_PASSWORD;

if (!url || !anonKey || !email || !password) {
  throw new Error(
    'capacity_cli_requires_SUPABASE_URL_SUPABASE_ANON_KEY_RHUB_CAPACITY_EMAIL_RHUB_CAPACITY_PASSWORD',
  );
}

const client = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { error } = await client.auth.signInWithPassword({ email, password });
if (error) throw error;

await runCapacityCli(args, { client });
