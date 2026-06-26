---
name: feedback-local-pg-validation
description: How to statically validate Supabase migrations on this machine without a running Supabase, using a throwaway local Postgres + schema stubs
metadata:
  type: feedback
---

To validate Supabase migrations when no Supabase instance is running: spin up a throwaway local Postgres cluster and apply the migrations against it.

**Why:** This is a greenfield install — `supabase db push` is not possible, but syntax/constraint/trigger/view-logic bugs must still be caught before handoff. A real PG apply catches far more than eyeballing SQL.

**How to apply:**
- `initdb` + `pg_ctl` are available via Homebrew (`/opt/homebrew/bin`, PG 14). `supabase` and `psql` CLIs are also installed.
- Put `PGDATA` somewhere with a SHORT path — the scratchpad path is too long for the Unix socket (>103 bytes). Start PG with `-c listen_addresses=127.0.0.1 -k /tmp/<shortdir>` and connect over TCP `psql -h 127.0.0.1 -p <port>`.
- Before applying RHub migrations, create stubs the migrations depend on: schemas `extensions`/`auth`/`storage`, roles `authenticated`/`anon`/`service_role`, `extensions.gen_random_uuid` (pgcrypto in `extensions`), `auth.users` table, `auth.uid()` (read from `current_setting('request.jwt.claim.sub', true)`), and `storage.buckets`/`storage.objects` (objects with RLS enabled).
- Simulate an authenticated user in tests with `SELECT set_config('request.jwt.claim.sub', '<uuid>', true);` and reset to `''` for admin/service_role (uid NULL).
- Apply migrations in numeric order with `-v ON_ERROR_STOP=1`. Idempotent migrations should re-run cleanly (only benign `... does not exist, skipping` NOTICEs from DROP IF EXISTS).
- Tear down: `pg_ctl -D <PGDATA> stop` + `rm -rf` the data dir.
