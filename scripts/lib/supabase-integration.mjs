import { execFileSync } from 'node:child_process';

export function resetLocalDatabaseIfRequested() {
  if (process.env.SUPABASE_INTEGRATION_RESET !== '1') {
    console.warn(
      '[supabase] Preserving the local database. Set SUPABASE_INTEGRATION_RESET=1 to reset it before integration tests.',
    );
    return;
  }

  execFileSync('supabase', ['db', 'reset', '--local', '--no-seed'], {
    stdio: 'inherit',
  });
}
