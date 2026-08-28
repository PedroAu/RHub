#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { createClient } from "@supabase/supabase-js";
import {
  CATALOGO_CLI_USAGE,
  runCatalogoCli,
} from "../packages/catalogo/src/cli.ts";

const args = process.argv.slice(2);
if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
  process.stdout.write(`${CATALOGO_CLI_USAGE}\n`);
  process.exit(0);
}

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const email = process.env.RHUB_CATALOGO_EMAIL;
const password = process.env.RHUB_CATALOGO_PASSWORD;

if (!url || !anonKey || !email || !password) {
  throw new Error(
    "catalogo_cli_requires_SUPABASE_URL_SUPABASE_ANON_KEY_RHUB_CATALOGO_EMAIL_RHUB_CATALOGO_PASSWORD",
  );
}

const client = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { error } = await client.auth.signInWithPassword({ email, password });
if (error) throw new Error("catalogo_cli_authentication_failed");

await runCatalogoCli(args, { client, readFile });
