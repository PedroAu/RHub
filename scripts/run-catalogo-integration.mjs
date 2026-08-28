#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resetLocalDatabaseIfRequested } from "./lib/supabase-integration.mjs";

const vitestPath = fileURLToPath(
  new URL("../node_modules/vitest/vitest.mjs", import.meta.url),
);
resetLocalDatabaseIfRequested();
const values = Object.fromEntries(
  execFileSync("supabase", ["status", "-o", "env"], { encoding: "utf8" })
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const separator = line.indexOf("=");
      const raw = line.slice(separator + 1);
      return [
        line.slice(0, separator),
        raw.startsWith('"') && raw.endsWith('"') ? JSON.parse(raw) : raw,
      ];
    }),
);

const result = spawnSync(
  process.execPath,
  [vitestPath, "run", "tests/integration/catalogo-cursos.test.ts"],
  {
    env: {
      ...process.env,
      RUN_SUPABASE_INTEGRATION: "1",
      SUPABASE_URL: process.env.SUPABASE_URL ?? values.API_URL,
      SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ?? values.ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY:
        process.env.SUPABASE_SERVICE_ROLE_KEY ?? values.SERVICE_ROLE_KEY,
    },
    stdio: "inherit",
  },
);
if (result.error) throw result.error;
process.exit(result.status ?? 1);
