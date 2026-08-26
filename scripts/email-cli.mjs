#!/usr/bin/env node
import { createClient } from "@supabase/supabase-js";
import process from "node:process";
import {
  EMAIL_CLI_USAGE,
  readSesConfiguration,
  SesTransportAdapter,
  runEmailCli,
} from "../packages/email/src/index.ts";

const args = process.argv.slice(2);
try {
  process.loadEnvFile?.(".env");
} catch {
  // Deployment environments provide variables directly; .env is optional.
}
if (args.length === 0 || args.includes("--help") || args.includes("-h")) {
  process.stdout.write(`${EMAIL_CLI_USAGE}\n`);
  process.exit(0);
}

const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey =
  process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const email = process.env.RHUB_EMAIL_MARKETING_EMAIL;
const password = process.env.RHUB_EMAIL_MARKETING_PASSWORD;

if (!url || !anonKey || !email || !password) {
  throw new Error(
    "email_cli_requires_SUPABASE_URL_SUPABASE_ANON_KEY_RHUB_EMAIL_MARKETING_EMAIL_RHUB_EMAIL_MARKETING_PASSWORD",
  );
}

const client = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const { data, error } = await client.auth.signInWithPassword({
  email,
  password,
});
if (error || !data.user) throw new Error("email_cli_authentication_failed");

const needsTransport =
  args[0] === "transactional" ||
  (args[0] === "campaigns" &&
    ["process", "process-due", "test-send"].includes(args[1])) ||
  (args[0] === "automations" && args[1] === "process-due");
const ses = needsTransport ? new SesTransportAdapter() : undefined;
await runEmailCli(args, {
  client,
  ownerId: data.user.id,
  transport: ses,
  from: ses ? readSesConfiguration().from : undefined,
});
