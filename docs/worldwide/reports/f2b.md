# F2b. Database harness: report

- **Package.** F2b, wave 0.1 (docs/worldwide/PLAN.md, "#### F2b."; DESIGN 12.3).
- **Branch.** `worldwide-f2b`, from the wave base `e074a3fa82795e7f04107b132de0d6ffd376c044`.
- **Handover commit (the checks passed on it).** `4d438cb6fda65be3aebdc1169c8c67589c94be3f`.
- **Files.** Only `supabase/tests/**` (new): `run.mjs`, `shim.sql`, `lib.sql`, `smoke.sql`, `README.md`, and this
  report. `git diff --name-only e074a3f 4d438cb` lists exactly the five harness files.

## What changed

- **`supabase/tests/run.mjs`.** Makes a throwaway PostgreSQL 16 cluster in a `mkdtemp` folder, Unix socket only
  (no TCP), time zone UTC, `C.UTF-8`. Under uid 0 `initdb` and `postgres` run through `runuser -u postgres --` in
  a folder that user owns; as any other user they run directly (checked). The server is a child of the Node
  process, not a daemon, so it is always reaped. Applies `shim.sql`, then every file in `supabase/migrations` in
  name order, each in one transaction (`psql -1`, `ON_ERROR_STOP`; a failure rolls the file back and stops the
  run, naming the file and line), recording each in `supabase_migrations.schema_migrations`. The two
  `create extension` lines of `20261008170000_clean_expired_stories.sql:8-9` are turned into comments while
  applying (line numbers kept). Then `lib.sql`, then each `supabase/tests/*.sql` (other than `shim.sql` and
  `lib.sql`) in its own psql session inside a transaction it rolls back. A file fails on a failed assertion, an
  error, ending its own transaction, or making no assertion. It stops the server and removes the folder on
  success, failure, an exception, Ctrl-C or SIGTERM. Options: test names, `--until <migration>`, `--verbose`,
  `--keep` (stay up until Ctrl-C, printing how to connect), `--help`. PostgreSQL from `PG_BIN`, else
  `/usr/lib/postgresql/16/bin`, else `pg_config --bindir`, version 16 required. Exported for F2c and others:
  `startDatabase`, `withDatabase` (handle with `psql`, `query`, `json`, `stop`), `runTest`, `listMigrations`,
  `listTests`, `migrationText`, `readGrants`, `splitStatements`, `findPostgres`.
- **The migrations' grants.** `readGrants()` reads every GRANT and REVOKE in the migrations with a small SQL
  lexer (comments, strings, quoted names and dollar bodies handled), and keeps, per function, table, column or
  schema, API role (`anon`, `authenticated`, `service_role`) and privilege, the last statement in migration
  order with its `<file>:<line>`. A statement it cannot read stops the run, so nothing is skipped silently.
  `run.mjs` loads the result into `tests.migration_grants` (1,760 rows today) and each applied migration's text
  into `tests.migrations` (for guard tests).
- **`supabase/tests/shim.sql`.** The DESIGN 12.3 list: roles `anon`, `authenticated`, `service_role`,
  `authenticator`; `auth.users` with every GoTrue column (35, among them `raw_user_meta_data`, `email_change`,
  `phone_change`, `banned_until`, `deleted_at`), `auth.sessions`, `auth.uid()`, `jwt()`, `role()` (and
  `email()`) exactly as GoTrue reads `request.jwt.claims`; `realtime.messages` with row level security,
  Supabase's `realtime.send()`, `realtime.topic()`; `cron.job`, `cron.job_run_details`, `cron.schedule()`,
  `cron.unschedule()` (jobs kept, never run); `net.http_post()` (queues in `net.http_request_queue`, sends
  nothing); `storage.buckets`, `storage.objects`, `storage.foldername()`. Beyond the list, because the
  migrations or faithful tests need them: Supabase's default privileges in `public` (every new table, function
  and sequence granted to the three API roles, without which "anon is refused where today's grants refuse it"
  could not match live; `owner_centre.sql` section 15 relies on it), `supabase_auth_admin` (owns `auth`; GoTrue
  writes `auth.users` as it, and `owner_guard_auth_user()` checks for it), `supabase_storage_admin`,
  `supabase_realtime_admin`, `extensions` with pgcrypto and uuid-ossp, `storage.filename()`/`extension()`,
  `supabase_migrations.schema_migrations`.
- **`supabase/tests/lib.sql`.** Schema `tests`: `tests.ok(condition, message)`, `tests.is(got, want, message)`,
  `tests.throws(sql, sqlstate, message[, hint])` (for `vt:<key>` hints, DESIGN 7.9), `tests.lives(sql, message)`;
  `tests.act_as(person[, claims])`, `act_as_anon()`, `act_as_service_role()`, `act_as_postgres()` (role and
  `request.jwt.claims` as PostgREST sets them); `tests.new_user(...)` and `tests.new_session(...)` (run as
  `supabase_auth_admin`, as GoTrue does, so the `auth.users` triggers run as on live);
  `tests.function_named(signature)`, `tests.null_call(function)`. Counts and failures live in
  transaction-local settings, so assertions work under any role.
- **`supabase/tests/smoke.sql`.** 2,478 assertions: the migrations and their record; the shim's roles and
  defaults; `auth.uid()`/`jwt()`/`role()` following `request.jwt.claims` (and the older one-claim setting first);
  the storage, Realtime, cron and pg_net stand-ins; every function, table, column and schema the migrations
  grant or revoke for an API role exists and has exactly that privilege (1,764 checks); the reverse (no
  function or table in `public` is narrowed by a statement the harness did not read); `anon` refused by calling
  each of the 248 refused functions (trigger functions by privilege only) and reading each of the 58 refused tables; a sign-up insert into
  `auth.users` as `supabase_auth_admin` making a client profile through `on_auth_user_created`, with the Terms
  recorded and the device hashes taken out; a signed-in person reading only their own profile, refused
  `record_terms()` directly, accepting the Terms through `accept_terms()` (which calls `record_terms()`), a box
  not ticked and an unpublished version refused, a file in their own storage folder allowed and in another's
  refused, and `my_inbox_since()` finding what `send_to_inbox()` sent through `realtime.send()`.
- **`supabase/tests/README.md`.** How to run it, what a run does, what the shim provides and how it differs
  from live, how to write a test (helpers, a runnable example, the guard recipe, pitfalls), the module API.

## Checks

All on the handover commit `4d438cb`, in this container (Node 22.23.4, PostgreSQL 16.15, running as root).

| Check | Command | Result | Time |
|---|---|---|---|
| Spec: the 40 migrations apply in name order, each in one transaction; `smoke.sql` passes | `node supabase/tests/run.mjs` | pass, exit 0: "40 migrations applied in name order, each in one transaction (1.3 s)", "smoke.sql: 2478 assertions" | 2026-12-02 22:27:55 UTC; 2.6 s wall |
| Spec: under two minutes, no process or folder left | the same run, then `ls /tmp \| grep voltrix-db` and `ps -eo stat,cmd \| grep -E "postgres\|runuser\|psql"` | pass: 2.6 s; no folder, no process | 22:27:55 UTC |
| Planted failures are caught | six temporary test files (a false and a null assertion; an error after a failure; a `commit`; no assertion; failures inside a `do` block and from `tests.throws`; a revoke the harness did not read, then `smoke.sql`) with `node supabase/tests/run.mjs zz-*.sql smoke.sql`, removed after | pass: each fails with its own message, smoke still passes, exit 1, nothing left | about 22:29 UTC; 2.7 s |
| A failing migration stops the run | a temporary `supabase/migrations/20261016235900_zz_planted.sql` (`select 1/0` on line 3), removed after | pass: "did not apply (rolled back)", file and line named, exit 1, nothing left; a half-applied file was also checked to leave no table | about 22:29 UTC |
| Interrupted runs clean up | SIGINT and SIGTERM after 0.4 s (initdb), 1.3 s (migrations), 2.0 s (tests) | pass: exit 130 / 143, no folder, no process (no zombie either) | about 22:30 UTC |
| Not as root (as on a CI runner) | `runuser -u postgres -- env HOME=<copy> TMPDIR=<copy> node <copy>/supabase/tests/run.mjs` on a copy of `supabase/` | pass, exit 0, 2.9 s, nothing left | about 22:30 UTC |
| Three runs at once | three `node supabase/tests/run.mjs` in parallel | pass, all three, 3.6 to 3.8 s, nothing left | about 22:31 UTC |
| `--help`, `--keep`, `--until`, unknown test or option, the module API, the README example verbatim | by hand | pass | during the work |
| Rule 10: `node scripts/worldwide-gate.mjs` | | not run: the gate does not exist on the wave base (F2d makes it in this wave; PLAN says its gate applies from wave 0.2) | |

## Readings where the spec could be read more than one way

- "A signed-in person ... calls `record_terms`": `record_terms` is revoked from `authenticated`
  (`20261011130000_terms.sql:246`), so the person reaches it the way the apps do, through `accept_terms()`, and
  smoke also asserts that calling `record_terms()` directly is refused (today's grants). The sign-up path calls it
  through `handle_new_user()`, also checked.
- "Every function granted to `authenticated` exists with its grants": read as every function (and table,
  column, schema) the migrations grant or revoke for any of the three API roles, checked against the last
  statement about each privilege, plus the reverse check so a missed statement cannot hide.
- "`anon` is refused": both the privilege in the catalogue and a real call. Calls pass each null through a
  subquery, because PostgreSQL folds a strict function called with a constant null to null before checking the
  privilege (found while building this; written into the README). Trigger functions are checked by privilege
  only, since they cannot be called directly.
- The two `create extension` lines: any line that is exactly one of those two statements is commented out, in
  any migration (today only `20261008170000_clean_expired_stories.sql:8-9`); smoke asserts that exactly those
  two were dropped from that file.
- `net.http_post()` is not granted to the API roles (live's grant is not known here; leaving it out can only
  make a test fail, never pass, on something live might refuse).

## English changes

None. Nothing user-visible changed; no `english-changes/f2b.json`.

## Left

Nothing in the spec. The gate (F2d) runs `node supabase/tests/run.mjs` in step 4; it needs PostgreSQL 16 and the
`C.UTF-8` locale, both on GitHub's Ubuntu 24.04 runners, and works as a normal user.

## For the conductor

- F2c: use `withDatabase()` from `supabase/tests/run.mjs` (README "As a module"). `lib: false` keeps the `tests`
  schema out of `schema.json`; the shim's own schemas (`extensions`, `cron`, `net`, `supabase_migrations`,
  `realtime`, `storage`, `auth`) are there too and are Supabase's, not the apps'.
- F3, V1, V2, O1 (tests with their migrations): `tests.throws(sql, code, message, hint)` checks `vt:` hints;
  `tests.migrations` holds each applied migration's text for guard tests (README recipe); `--until` applies the
  chain only up to a migration, for golden outputs recorded before a change.
- Differences from live that a test must not lean on (README): `postgres` is a superuser here; no PostgREST,
  GoTrue, Storage or Realtime server runs (the pre-request `check_request()` is called by hand when needed);
  pg_cron and pg_net are not installed, so the migrations' "only where Supabase Cron is installed" schedules are
  skipped; collation `C.UTF-8`.
- `i18n/core/types.ts` is not used by this package.
