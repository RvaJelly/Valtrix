# F2c. The fake held to the real schema: report

- **Package.** F2c, wave 0.2 (docs/worldwide/PLAN.md, "#### F2c."; DESIGN 12.1 "Held to the real schema", 12.3,
  15.4; `tooling.md` section 7).
- **Branch.** `worldwide-f2c`, from the wave base `8935e1ea658023ecf36d10c6ca30097777b8563e`. An earlier attempt
  had pushed four commits (`eb72b56` to `781e816`); this run read them against the spec, kept them, and added three
  (`74ba4ca`, `aae957d`, `e941001`). History was not rewritten.
- **Handover commit (the checks passed on it).** `e941001876cf1a20250109eb13703d7acec86ccb`.
- **Files.** Only what F2c owns: `e2e/fake/strict.mjs`, `e2e/tools/schema.mjs`, `e2e/tools/contract.mjs` (new),
  `e2e/tests/strict-fake.test.mjs`, `e2e/tests/contract-calls.test.mjs`, `e2e/tests/contract-functions.test.mjs`
  (new), and in `e2e/fake/server.mjs` the import of `strict.mjs` and the default `strict = holdToSchema()` (two lines
  and a comment). `git diff --name-only 8935e1e e941001` lists exactly these seven files.

## What changed

- **`e2e/tools/schema.mjs`.** Applies every migration through F2b's harness (`withDatabase(fn, { lib: false })` from
  `supabase/tests/run.mjs`, so the `tests` schema stays out) and reads the catalogue back into the git-ignored
  `e2e/fake/schema.json` (format 1, written atomically): every table and view of the database's own schemas, keyed
  `profiles` for public and `auth.users`, `private.account_bans` otherwise, with columns in order (type as Postgres
  prints it, how PostgREST writes it as JSON, nullability, default classified as now/today/uuid/uid/serial/value/sql,
  generated, identity), primary key, every unique column list an `on_conflict` can name, foreign keys, checks, and
  each API role's select/insert/update (whole table or the granted columns) and delete; the functions of public (what
  PostgREST serves as `/rpc`) with every overload's arguments (name, type, JSON kind, mode, default), return type
  (set or not, the columns of out/table arguments or a composite; PostgREST answers those as rows), volatility,
  security definer, language and which API role may execute it; the enum types; the storage buckets. It also records
  the migrations it was made from (names and a sha256 of names and bytes). `--out <file>`, `--check` (exit 1 when
  the file is missing or differs). About 2 s. Today: 43 public tables, 66 in all, 300 functions, 6 buckets, 40
  migrations.
- **`e2e/fake/strict.mjs`.** `holdToSchema()` plugs into `createFake()` (F2a's `strict` option) and makes the fake
  answer what PostgREST and Postgres answer against the real schema: a table the database does not have, or one
  outside public such as `auth.users`, `PGRST205` 404; an unknown column in a select, a filter, an order or an
  embedded resource `42703` 400 (a computed field, a function of the table's row type, reads as a column); a filter
  or order on an embed the select does not name `PGRST108`; an unknown column in an insert, update or upsert
  `PGRST204`; a value written to a generated or always-identity column `428C9`; an `on_conflict` that is not a
  primary key or unique constraint `42P10`; embeds only through foreign keys (none `PGRST200`, two `PGRST201`, a
  hint or a key column picks one, one-to-one where the key columns are unique); an unknown function or no overload
  that takes the call's argument names `PGRST202` 404 (`PGRST203` 300 for two); a column a function's rows do not
  have in the select, a filter or the order `42703`; a function the caller's role may not execute (service_role too)
  `42501`, 401 signed out and 403 otherwise; a column the role may not read `42501`; a bucket the database does not
  have "Bucket not found". Fixture rows naming a table or column the database lacks stop the fake with the list;
  every row gets the database's columns in its order with the defaults Postgres would fill in, identity and serial
  columns count up from the largest value in the rows, and every public table is served with rows or none.
  `privileges`: `'execute'` (the default: execute grants enforced, tables left to the fake's row security), `'read'`
  and `'all'` (the role's column grants too; the contract replays with `'all'`), `'none'`. A schema.json made from
  other migrations than `supabase/migrations` holds stops the fake with "run node e2e/tools/schema.mjs" (digest, not
  mtime); `e2e/run.mjs` and the gate write it first.
- **`e2e/fake/server.mjs` (the loading lines only).** `import { holdToSchema } from './strict.mjs'` and
  `createFake({ ..., strict = holdToSchema() })`: every fake is held to schema.json when the file exists;
  `strict: false` turns it off.
- **`e2e/tools/contract.mjs`, part 1, the apps' calls.** Reads `apps/*/src` with the apps' own TypeScript; the type
  checker tells a supabase-js builder, Storage, Auth and `functions.invoke` from anything else. Follows each chain of
  `.from()`, `.rpc()` and `storage.from()` through variables and reassignment, functions that return a builder,
  parameters (also generic ones) and wrappers whose parameters name the table or function (checked at each call),
  and works out names from constants, templates, `+`, `[...].join()`, conditionals, object properties, `for of` over
  literals, literal types and keys filled in with `row[key] = ...`. Fails on a table, column, embed, function,
  argument name or bucket not in schema.json; a required argument a call may leave out; a function neither anon nor
  authenticated may execute; a trigger function; a column a function's rows do not have; an Edge Function with no
  `supabase/functions/<name>/index.ts`; an Auth method the fake does not answer; a name it cannot work out. Then
  replays every chain through the apps' own supabase-js against a fake held to the schema with `privileges: 'all'`,
  as the signed-in person (signed out for a function only anon may execute), with placeholder values of each column's
  type and every value a constant can take, and each Storage and Auth call once: an answer other than the database's
  own (rows, no row, a row-security refusal, a duplicate key) fails, as does a method the fake does not model (csv,
  geojson, explain, rollback, setHeader, maxAffected). Today: coach 230 database and storage calls, 30 Auth, 2 Edge
  Function, 316 replays; client 142, 30, 2, 210 replays. A cross-check with `grep` over both apps found no
  `.from(`/`.rpc(`/`storage.from(` call the scanner missed.
- **`e2e/tools/contract.mjs`, part 2, the fixtures' functions.** Seeds the harness from the fixture rows
  (`session_replication_role = replica`, so triggers do not add rows the fake does not have), runs each call of each
  fixture RPC handler on the real function as the same person with the same arguments (rolled back after each), runs
  the handler on a fake made from the same fixtures, and compares keys and JSON types (`compareShapes`: same keys,
  same type, null goes with anything, an empty list with any list, uuid/date/timestamp/time strings must read the
  same way; lists compare their items merged). An answer with rows or a value on one side and none on the other
  differs; when both refuse, the code must match. Postgres's `now()` cannot be set, so the fixture rows move by whole
  weeks until the fixtures' clock is at or up to a week after the database's, and the fake runs at that clock. The
  calls are `RPC_CALLS` in the file and a fixture's own `contract` export; a handler with no call, a call no fixture
  answers, a handler for a function the database does not have, a fixture value its column cannot hold and a fixture
  row the database refuses fail. A call may name the fixture that will answer it (`answeredBy`) and waits, printed,
  until that fixture exists: `set_my_language` waits for F4's `e2e/fixtures/shared-language.mjs`. Differences found
  in today's fixtures are in `KNOWN` (45, each with its reason), listed on every run but not failing; an entry that
  no longer happens fails, so the list only shrinks. Today: 140 calls of 123 functions in 2 sets of fixtures; 112
  answers alike (27 of them with nothing to compare on either side), 2 refused alike, 26 differ, all known.
- **Tests.** `strict-fake.test.mjs` (14 tests) plants a schema and fixtures and checks each refusal above (the
  planted unknown column `42703` and unknown function `PGRST202` of the spec among them), embeds, computed fields,
  privileges, identity columns, fixture rows, storage, hooks answering first, a stale schema.json, and the real
  schema against the base fixtures. `contract-calls.test.mjs` (5) plants an app source and a schema and checks the
  scanner, wrappers, every kind of problem, the replay and placeholders. `contract-functions.test.mjs` (13) checks
  the comparison helpers, time shifting, SQL calls, planning (with `answeredBy`), `KNOWN` and, on the harness, a
  difference in shape and a one-sided empty answer.

## Checks

All on the handover commit `e941001` (`e941001876cf1a20250109eb13703d7acec86ccb`), clean tree, in this container
(Node 22.23.4, PostgreSQL 16, Playwright's Chromium from `/opt/pw-browsers`), 2 workers at most. Times are UTC on
3 December 2026.

| Check | Command | Result | Time |
|---|---|---|---|
| Spec: the database harness | `node supabase/tests/run.mjs` | pass, exit 0: "40 migrations applied in name order", "smoke.sql: 2478 assertions" | 05:58:05; 2.1 s |
| Spec: schema.json | `node e2e/tools/schema.mjs` | pass, exit 0: "wrote e2e/fake/schema.json: 43 public tables, 66 in all, 300 functions, 6 buckets, from 40 migrations" | 05:58:07; 1.9 s |
| Spec: the tests, a planted unknown column and function refused | `node --test --test-concurrency=2 'e2e/tests/**/*.test.mjs'` | pass, exit 0: 74 tests, 73 passed, 0 failed, 1 skipped (F2a's "english --train with no snapshots", since `snapshots/en/coach` exists); F2c's 32 among them, with "an unknown column is 42703 in a select, a filter, an order and an embedded resource" and "an unknown function is PGRST202, as are argument names no version takes" | 05:58:09; 12.1 s |
| Spec: the contract passes on today's apps | `node e2e/tools/contract.mjs` | pass, exit 0: coach 316 replays, client 210, no problem; functions: 112 answers alike (27 with nothing to compare), 2 refused alike, 26 differ, all of them among the 45 known; `set_my_language` printed as waiting for F4's fixture | 05:58:21; 11.2 s |
| Spec: smoke, both apps | `node e2e/run.mjs smoke --workers 2` | pass, exit 0: each app starts, signs in, subscribes to its inbox and opens every tab under the strict fake; the language steps print "not there yet" (no `i18n` script until F4) | 05:58:32; 11.4 s (both web exports cached from earlier runs of the same inputs) |
| Rule 10: the gate | `node scripts/worldwide-gate.mjs --workers 2` | pass, exit 0: "Gate passed in 3 min 20 s, 10 check(s) skipped (their packages have not landed)": F3's `raises.mjs --check`/`--check-map`, and F4's `npm run i18n`, `npm test`, hermesc and en-XA/ar-XB smoke per app; step 4 (harness, schema, e2e tests, contract) all ok; no `--strict` in wave 0.2 | 05:58:55 to 06:02:16; 3 min 20 s |
| Screens unchanged under the strict fake | `node e2e/run.mjs english --train --workers 2` | pass, exit 0: "the english-changes files changed since snapshots/en was last committed: none"; coach 186 and client 150 screens the same; "Passed" | about 05:48 to 05:53; 5 min 21 s |
| The wave's merge | `git merge-tree --write-tree` with `worldwide-f3`, then `worldwide-f4`, then the checks above on that tree | pass (see "For the conductor") | about 05:45 to 05:57 |

## Readings where the spec could be read more than one way

- "Embeds from the foreign keys": PostgREST's rules, as far as the apps use them: many-to-one and one-to-many
  through a foreign key, one-to-one where the key columns are unique, `!hint` by constraint name or key column,
  `PGRST200`/`PGRST201` otherwise. Many-to-many through a join table is not modelled: the strict fake answers
  `PGRST200` there, so the contract's replay would fail such a call (no app call uses one today).
- "Compares the result's keys and types": JSON types per key, recursively, with null matching anything (a fixture
  cannot always make every value non-null) and an empty list matching any list; an answer with nothing on one side
  and something on the other is a difference, since comparing nothing with something proves nothing. Values are not
  compared, except that strings in a recognisable form (uuid, date, timestamp, time) must be in the same form.
- "Passes on today's apps": the apps' calls pass with no exception. The fixtures' differences from the real functions
  are in F2a's files (`e2e/fixtures/base.mjs`, `e2e/fixtures/base/functions.mjs`), which F2c does not own, so they
  are listed in `KNOWN` with reasons rather than fixed or left failing (see "For the conductor").
- Which privileges a fake enforces: DESIGN 12.1 asks that the fake answer only what the database has; the screens'
  fakes enforce function EXECUTE grants by default, and table grants only for the contract (`'all'`), because F2a's
  `e2e/tests/fake.test.mjs` (not F2c's) reads and writes past table grants on purpose. Row security stays the fake's
  (`policies.mjs`).
- `service_role`: held to its grants like the other roles; the migrations leave 61 of the 300 function overloads
  not executable by it, so a test or replay that used the service role to get past grants would not match live.
  The contract replays as the signed-in person or signed out, never as the service role.
- The fixture clock: Postgres's `now()` cannot be set, so the rows move (whole weeks, so weekdays stay) rather than
  the database's clock.

## English changes

None. Nothing user-visible changed; no `english-changes/f2c.json`. `node e2e/run.mjs english --train --workers 2`
on this branch (every screen under the strict fake against `e2e/snapshots/en`) found every screen the same: coach
186, client 150, "Passed", 5 min 21 s (2026-12-03, finished 05:53 UTC).

## Left

Nothing in the spec. The fixtures' 45 known differences from the real functions are in files F2c does not own
(below); they are listed on every contract run and fail the run once fixed until their `KNOWN` entry comes out.

## For the conductor

- **The fixtures' differences from the database (`KNOWN`, 27 entries matching 45 differences).** All in F2a's
  `e2e/fixtures/base.mjs` and `e2e/fixtures/base/functions.mjs`, which no package of wave 0.2 owns.
  `node e2e/tools/contract.mjs --only functions --verbose` prints each with its reason. Fixture values the database
  refuses: `sessions.booked_by`/`cancelled_by` written as "trainer"/"client" instead of a person's uuid
  (`20261011120000_round3.sql:305`); `exercises.video_path` '' (the check wants null or a path in the trainer's
  folder); `voltrix_templates.equipment` 'dumbbells'/'none' (only 'gym' or 'home'); `nutrition_plans.meals` `{}`
  (fails `valid_plan_meals()`). These knock on to `assign_program`, `assign_workout`, `copy_program`,
  `copy_workout`, `use_voltrix_template`, `my_plan_workout(_v2)` and `my_nutrition_plans`. Handlers whose answer
  has another shape: `my_account_status` (adds `owner`), `report_content`, `start_call`, `update_call`,
  `book_series`, `book_slot`, `finish_workout` (leaves out `ticked`). Handlers that answer where the database
  refuses: `accept_terms` with version 2026-10-13 (the database publishes only 2026-10-11), `start_my_trial` for a
  trainer with no business name, `change_series`, `set_series_end`, `accept_trainer_invite` for someone else's
  email, `cancel_my_session` with a trainer who has no booking rules. `paused_people` answers every suspended
  person; the database only those the caller coaches or is coached by
  (`20261015090000_owner_centre.sql:1683-1685`). Whoever fixes one needs `KNOWN` in `e2e/tools/contract.mjs` too
  (F2c's file), since an entry that no longer happens fails the run.
- **Area fixtures that add an RPC handler must add its calls.** Contract part 2 fails on a handler with no call.
  The calls go in the fixture's own `export const contract = { fn: [{ as: '<auth.users id>' | null, args }] }`
  (null is signed out); PLAN's rules for fixtures do not say so yet, so the notes for the packages that add
  fixtures (from Train 1) should.
- **Wave 0.2 merge, tried here.** `git merge-tree` of this branch with `worldwide-f3`, then `worldwide-f4`: no
  conflict. On that tree (F1d, i18n only, left out): `node supabase/tests/run.mjs` passed (41 migrations,
  release-c-language.sql 140 assertions, smoke.sql 2497); `node e2e/tools/schema.mjs` wrote 302 functions;
  `node --test 'e2e/tests/**/*.test.mjs'` 73 passed, 1 skipped (F2a's "no snapshots" case), 0 failed;
  `node e2e/tools/contract.mjs` passed: both apps' calls (coach 318 replays, client 212, F4's language calls among
  them), and F4's `shared-language` fixture answers the three `set_my_language` calls of `RPC_CALLS` as the
  database does (an answer of the same shape; a malformed tag refused with 22023 by both; signed out refused with
  42501 by both); `node e2e/run.mjs smoke --workers 2` passed for both apps under the strict fake, language gate,
  switch to en-XA and ar-XB and back included (1 min 51 s). So the merge needs nothing from F2c. Until F4's
  fixture is on the branch, `set_my_language`'s calls are printed as waiting.
- **What changes for everyone.** Every `createFake()` is held to `e2e/fake/schema.json` when the file exists (the
  gate's step 4 and `e2e/run.mjs` write it; without it a fake is as before and the strict tests that need it are
  skipped). A fixture row with a column the database lacks stops the fake. `service_role` is held to its function
  grants: the migrations leave 61 of the 300 function overloads not executable by it, so a suite that calls one with
  the service key is refused, as live would. Compared with the fake before (column defaults read from the
  migrations' text), the strict fake's rows differ in 6 places, none on a screen (`english --train` found every
  screen the same): `private.account_bans.serious` false and `private.trainer_flags.updated_at` filled in where
  they were missing; on an insert with nothing given, `terms_acceptances.id` counts up from 1 and
  `notification_settings.quiet_from`/`quiet_to` read "22:00:00"/"06:00:00" as Postgres writes a time.
- **Table grants.** The screens' fakes enforce function grants only (`privileges: 'execute'`); table and column
  grants are enforced in the contract's replay. Enforcing them for every fake (`'read'` or `'all'`) needs F2a's
  `e2e/tests/fake.test.mjs` changed, which reads signed out and inserts ids past the grants on purpose.
- **A stale schema.json.** `e2e/run.mjs` writes it again when a migration file is newer than it; the fake checks a
  digest of the migrations' names and bytes, so after a branch switch that brings older files back it stops with
  "run node e2e/tools/schema.mjs" rather than answering from the wrong schema.
- `i18n/core/types.ts` and the other conductor files are not used or changed by this package.
