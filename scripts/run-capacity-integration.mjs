import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const vitestPath = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));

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
      const value = rawValue.startsWith('"') && rawValue.endsWith('"')
        ? JSON.parse(rawValue)
        : rawValue;

      return [key, value];
    }),
);

const result = spawnSync(
  process.execPath,
  [vitestPath, 'run', 'tests/integration/capacidade.test.ts'],
  {
    env: {
      ...process.env,
      RUN_SUPABASE_INTEGRATION: '1',
      SUPABASE_URL: process.env.SUPABASE_URL ?? values.API_URL,
      SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY ?? values.ANON_KEY,
      SUPABASE_SERVICE_ROLE_KEY:
        process.env.SUPABASE_SERVICE_ROLE_KEY ?? values.SERVICE_ROLE_KEY,
    },
    stdio: 'inherit',
  },
);

if (result.error) {
  throw result.error;
}

process.exit(result.status ?? 1);
