# Database tests

Every migration applied to a throwaway PostgreSQL 16 with what Supabase provides, and SQL tests run as the
roles the apps use (docs/worldwide/DESIGN.md 12.3). Nothing here touches the live project.

```sh
node supabase/tests/run.mjs                      # every migration, then every test (about 3 seconds)
node supabase/tests/run.mjs release-c-language.sql   # only that test (every migration still applied)
node supabase/tests/run.mjs --until 20261016230000   # the migrations up to that one only
node supabase/tests/run.mjs --verbose            # each migration's time and each test's "ok" lines
node supabase/tests/run.mjs --keep               # leave the database running until Ctrl-C, to poke at it
```

It exits 0 only when every migration applied and every test passed. The gate runs it (DESIGN 12.4, step 4).

## What a run does

1. Makes a cluster in a new temporary folder (`initdb`, UTF-8, `C.UTF-8`, the time zone UTC as on Supabase) and
   starts it on a Unix socket in that folder, with no TCP port. initdb refuses to run as root, so under uid 0
   the server runs as the `postgres` user through `runuser -u postgres --`, in a folder that user owns. It
   needs PostgreSQL 16: `PG_BIN` when set, else `/usr/lib/postgresql/16/bin`, else `pg_config --bindir`.
2. Applies `shim.sql` (below), then every file in `supabase/migrations` in name order, each in one
   transaction (`psql -1`, stopping at the first error, which rolls the whole file back), and records each
   in `supabase_migrations.schema_migrations` as Supabase does. The two `create extension` lines of
   `20261008170000_clean_expired_stories.sql:8-9` (pg_cron and pg_net, which a plain PostgreSQL does not
   have and which cannot be stubbed) are turned into comments while applying; the shim made their objects.
3. Applies `lib.sql` (the `tests` schema) and fills `tests.migration_grants` and `tests.migrations`.
4. Runs each `*.sql` file here other than `shim.sql` and `lib.sql`, in name order, each in its own psql
   session inside a transaction it rolls back, so no test sees another's rows.
5. Stops the server and removes the folder, also after an error or Ctrl-C. Nothing is left behind.

A test file fails when an assertion fails, when an error stops it, when it ends its own transaction, or when
it makes no assertion at all.

## The shim (`shim.sql`)

Shaped like Supabase's own objects as far as the migrations and tests can tell:

- Roles `anon`, `authenticated` (no login, no inherit), `service_role` (also skips row level security),
  `authenticator` (logs in, may become the three), `supabase_auth_admin` (owns `auth`; GoTrue writes
  `auth.users` as it), `supabase_storage_admin`, `supabase_realtime_admin`.
- In `public`, every new table, function and sequence made by `postgres` is granted to `anon`,
  `authenticated` and `service_role`, as on live, so a function a migration does not narrow is open to
  `anon` here exactly as there.
- `extensions` with pgcrypto and uuid-ossp.
- `auth.users` with every column GoTrue has (among them `raw_user_meta_data`, `email_change`,
  `phone_change`, `banned_until`, `deleted_at`), `auth.sessions`, and `auth.uid()`, `auth.role()`,
  `auth.email()` and `auth.jwt()` reading `request.jwt.claims` (and the older `request.jwt.claim.*`
  settings first) exactly as GoTrue's do.
- `storage.buckets` and `storage.objects` with row level security and every privilege for the API roles,
  and `storage.foldername()`, `filename()`, `extension()`.
- `realtime.messages(topic, extension, payload, event, private, updated_at, inserted_at, id)` with row
  level security, `realtime.topic()` reading the setting `realtime.topic`, and Supabase's `realtime.send()`.
- `cron.job`, `cron.job_run_details`, `cron.schedule()` (by name: the same name changes the job) and
  `cron.unschedule()`. Jobs are kept, never run.
- `net.http_post()`, which queues the request in `net.http_request_queue` and answers its id. Nothing is
  ever sent anywhere.
- `supabase_migrations.schema_migrations`.

What differs from live, so a test does not lean on it:

- `postgres` is a superuser here (on Supabase it is not), so the migrations are not checked for privileges
  only Supabase's own roles hold.
- pg_cron and pg_net are not installed: `pg_extension` has neither, so the files that schedule a job only
  "where Supabase Cron is installed" skip it (only `clean-expired-stories` is scheduled), and no job runs.
- No GoTrue, PostgREST, Storage or Realtime server runs: tests call SQL as the roles those servers use.
  PostgREST's pre-request check (`public.check_request()`, which the owner centre's switch-on sets on
  `authenticator`) does not run by itself: a test that needs it sets `request.headers` and `request.path`
  with `set_config` and calls it. `auth.identities`, refresh tokens and the MFA tables are not there; nor are
  pg_graphql, Vault and the other extensions the migrations do not use.
- `realtime.messages` is one table (on live, one partition per day); the collation is `C.UTF-8`, so sort
  order follows code points.

## Writing a test

A test is a psql script: `supabase/tests/<name>.sql`. Each package that adds a migration adds its own file
(`release-c-language.sql`, ...). It may use psql's features (`\set`, `\gset`), and psql runs from the
repository root, so `` \set golden `cat supabase/tests/golden/x.json` `` reads a file.

```sql
-- A person signs up (on_auth_user_created makes the profile) and reads it; anon may not accept the Terms.
select tests.new_user('zola@example.test', '{"full_name": "Zola", "role": "client"}') as zola \gset
select tests.act_as(:'zola');
select tests.is((select p.full_name from public.profiles p where p.id = auth.uid()), 'Zola', 'they read their profile');
select tests.act_as_anon();
select tests.throws($$select public.accept_terms('{}')$$, '42501', 'anon may not accept the Terms');
select tests.act_as_postgres();
-- A guard: applied again on today's database, the ghost-mode file stops at its checksum (P0001).
select tests.throws((select m.sql from tests.migrations m where m.name like '20261016090000%'), 'P0001',
                    'the ghost guard stops its file when a function it re-creates moved on');
select tests.is((select count(*)::integer from public.profiles), 1, 'the test sees only its own rows');
```

A refusal with a key (DESIGN 7.9) is checked with its hint, for example
`select tests.throws($$select ...$$, '22023', 'a malformed tag is refused', 'vt:errors.server.language.invalid');`.
Helpers that only set something are called as `select from set_config(...)`, so they print nothing.

Assertions (each counts once and answers its "ok" line):

| Helper | Passes when |
|---|---|
| `tests.ok(condition, message)` | the condition is true (false and null fail) |
| `tests.is(got, want, message)` | they are equal, null equal to null; shows both when not |
| `tests.throws(sql, sqlstate, message[, hint])` | running `sql` raises that SQLSTATE (any error when null) and, when given, exactly that hint (`vt:<key>`, DESIGN 7.9) |
| `tests.lives(sql, message)` | running `sql` raises nothing |

Acting as someone (until the end of the transaction or the next call): `tests.act_as(id[, claims])` (a
signed-in person, with GoTrue's claims; `claims` adds or replaces some, such as `session_id` or `aal`),
`tests.act_as_anon()` (signed out), `tests.act_as_service_role()` (Edge Functions), `tests.act_as_postgres()`
(the SQL editor: no role switch, no claims). They set `role` and `request.jwt.claims` as PostgREST does;
`set local role authenticated` with `set local request.jwt.claims = '...'` does the same by hand. To write
`auth.users` as GoTrue does, `set local session authorization supabase_auth_admin` and
`reset session authorization` after.

People: `tests.new_user(email, meta, confirmed, id, phone)` (all optional) makes an account the way GoTrue
does, as `supabase_auth_admin`, so the triggers on `auth.users` run as on live; `meta` is the app's sign-up
data (`full_name`, `role`, `terms`, `device`, ...). `tests.new_session(person[, aal])` makes a session for the
`session_id` claim.

Data run.mjs provides:

- `tests.migration_grants`: what the migrations grant and revoke for `anon`, `authenticated` and
  `service_role`, read from the migration files: per function, table, column or schema and privilege, the
  last statement in migration order and where it is (`<file>:<line>`). `smoke.sql` checks each against the
  database and calls every function `anon` is refused.
- `tests.migrations`: each applied migration's text. To check a guard, change what it checks, then
  `select tests.throws((select m.sql from tests.migrations m where m.name like '20261203100000%'), 'P0001', '...')`;
  the subtransaction rolls back whatever the file did before it stopped.
- `tests.function_named(signature)` and `tests.null_call(function)`: a function from a GRANT-style
  signature, and a call of it with every argument null.

Things that catch people out:

- A statement does not see what a function it calls writes. Check in the next statement
  (`select f(...) as x \gset`, then look).
- PostgreSQL folds a strict function called with a constant null into null before it checks the privilege,
  so `select f(null::uuid)` as `anon` answers null instead of being refused. Pass `(select null::uuid)`, as
  `tests.null_call()` does.
- Never `commit` or `rollback` in a test (savepoints are fine). The file then fails.
- `tests.throws` and `tests.lives` run the SQL as the current role; when it raises nothing, its effects stay.

## As a module

```js
import { startDatabase, withDatabase } from '../../supabase/tests/run.mjs';

const columns = await withDatabase((db) =>
  db.json("select table_name, column_name, data_type from information_schema.columns where table_schema = 'public'"),
);
```

`startDatabase({ migrations, until, lib, log })` resolves to `{ dir, socket, port, version, migrations,
psql(input, { args, env }), query(sql), json(select), stop() }`; `withDatabase(fn, options)` always stops it.
`json()` takes a select without its semicolon and answers its rows as objects. `migrations: false` gives the
shim alone; `lib: false` leaves out the `tests` schema. `listMigrations()`, `listTests()`, `runTest(db, name)`,
`readGrants(files)` and `splitStatements(sql)` are exported too.
