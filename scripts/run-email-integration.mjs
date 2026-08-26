import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resetLocalDatabaseIfRequested } from "./lib/supabase-integration.mjs";

const vitestPath = fileURLToPath(
  new URL("../node_modules/vitest/vitest.mjs", import.meta.url),
);
const integrationFiles = [
  "tests/integration/email-contacts.test.ts",
  "tests/integration/email-templates.test.ts",
  "tests/integration/email-campaigns.test.ts",
  "tests/integration/email-forms.test.ts",
  "tests/integration/email-automations.test.ts",
  "tests/integration/email-transactional.test.ts",
  "tests/integration/email-observability.test.ts",
  "tests/integration/email-acceptance-harness.test.ts",
];

function readLocalEnvironment() {
  const output = execFileSync("supabase", ["status", "-o", "env"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  });
  return Object.fromEntries(
    output
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && line.includes("="))
      .map((line) => {
        const separator = line.indexOf("=");
        const key = line.slice(0, separator);
        const rawValue = line.slice(separator + 1);
        return [
          key,
          rawValue.startsWith('"') && rawValue.endsWith('"')
            ? JSON.parse(rawValue)
            : rawValue,
        ];
      }),
  );
}

const hasExternalEnvironment = Boolean(
  process.env.SUPABASE_URL &&
  process.env.SUPABASE_ANON_KEY &&
  (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_ROLE),
);

const values = hasExternalEnvironment
  ? {
      API_URL: process.env.SUPABASE_URL,
      ANON_KEY: process.env.SUPABASE_ANON_KEY,
      SERVICE_ROLE_KEY:
        process.env.SUPABASE_SERVICE_ROLE_KEY ??
        process.env.SUPABASE_SERVICE_ROLE,
    }
  : (() => {
      resetLocalDatabaseIfRequested();
      return readLocalEnvironment();
    })();

for (let attempt = 1; attempt <= 40; attempt += 1) {
  try {
    const response = await fetch(
      `${values.API_URL}/rest/v1/email_contact?select=id&limit=1`,
      {
        headers: {
          apikey: values.SERVICE_ROLE_KEY,
          Authorization: `Bearer ${values.SERVICE_ROLE_KEY}`,
        },
      },
    );
    if (response.ok) break;
  } catch {
    // PostgREST can start after the database containers report healthy.
  }
  if (attempt === 40) throw new Error("email_integration_supabase_not_ready");
  await new Promise((resolve) => setTimeout(resolve, 250));
}

const result = spawnSync(
  process.execPath,
  [
    vitestPath,
    "run",
    ...integrationFiles,
    "--maxWorkers=1",
    "--testTimeout=20000",
  ],
  {
    env: {
      ...process.env,
      RUN_SUPABASE_INTEGRATION: "1",
      SUPABASE_URL: process.env.SUPABASE_URL ?? values.API_URL,
      SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ?? values.ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY:
        process.env.SUPABASE_SERVICE_ROLE_KEY ?? values.SERVICE_ROLE_KEY,
      SUPABASE_SERVICE_ROLE:
        process.env.SUPABASE_SERVICE_ROLE ?? values.SERVICE_ROLE_KEY,
    },
    stdio: "inherit",
  },
);

if (result.error) throw result.error;
process.exit(result.status ?? 1);
