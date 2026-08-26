import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { resetLocalDatabaseIfRequested } from './lib/supabase-integration.mjs';

const vitestPath = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));

resetLocalDatabaseIfRequested();

const localEnvironment = execFileSync('supabase', ['status', '-o', 'env'], {
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'inherit'],
});

const values = Object.fromEntries(
  localEnvironment
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const separator = line.indexOf('=');
      const key = line.slice(0, separator);
      const rawValue = line.slice(separator + 1);
      return [
        key,
        rawValue.startsWith('"') && rawValue.endsWith('"')
          ? JSON.parse(rawValue)
          : rawValue,
      ];
    })
);

for (let attempt = 1; attempt <= 40; attempt += 1) {
  try {
    const response = await fetch(
      `${values.API_URL}/rest/v1/knowledge_document?select=id&limit=1`,
      {
        headers: {
          apikey: values.SERVICE_ROLE_KEY,
          Authorization: `Bearer ${values.SERVICE_ROLE_KEY}`,
          'Accept-Profile': 'knowledge',
        },
      }
    );
    if (response.ok) break;
  } catch {
    // Containers may be running before PostgREST refreshes non-public schemas.
  }

  if (attempt === 40) {
    throw new Error('knowledge_integration_supabase_not_ready');
  }
  await new Promise((resolve) => setTimeout(resolve, 250));
}

const result = spawnSync(
  process.execPath,
  [vitestPath, 'run', 'packages/knowledge/tests/integration.test.ts', 'packages/knowledge/tests/decision-intelligence.integration.test.ts'],
  {
    env: {
      ...process.env,
      EPIC6_INTEGRATION: '1',
      SUPABASE_URL: process.env.SUPABASE_URL ?? values.API_URL,
      SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ?? values.ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY:
        process.env.SUPABASE_SERVICE_ROLE_KEY ?? values.SERVICE_ROLE_KEY,
    },
    stdio: 'inherit',
  }
);

if (result.error) throw result.error;
process.exit(result.status ?? 1);
