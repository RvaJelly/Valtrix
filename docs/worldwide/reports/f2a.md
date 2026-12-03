# F2a. Web app harness: report

Branch `worldwide-f2a`, from the wave base `e074a3fa82795e7f04107b132de0d6ffd376c044`. The checks below passed on
the handover commit `7aabb7540b066e3b0700b1e556ac9ed7585c551e`, which is the first handover
(`55f51def931fe2aca73500a86a6ba51f7c8a82a9`) plus the review fixes listed under "Fixes after review".

## What changed

Everything is under `e2e/`. No file in `apps/`, `site/`, `i18n/`, `supabase/`, `scripts/` or `.github/` changed
(`git diff --stat e074a3fa -- . ':!e2e'` is empty).

- `package.json`, `package-lock.json`, `.gitignore`: playwright 1.63.0, prettier 3.8.1, pngjs 7.0.0, pixelmatch 7.2.0
  and 29 `@expo-google-fonts/noto-*` packages, all at exact versions (see "Readings" for why there is one per script
  and not one per class). Ignored: `node_modules/`, `out/`, `.cache/`, `fake/schema.json`.
- `run.mjs`: `export`, `smoke`, `sweep`, `english` (`--base <commit>`, `--train [ids]`, `--write`), `suite <name>`,
  `coverage`. Options: `--app`, `--locale` (repeatable), `--width` (repeatable), `--screens <glob>`,
  `--shard <i>/<n>`, `--workers <n>` (2 by default), `--twice` (sweep: every screen opened a second time in a fresh
  context and its screenshot and text compared), `--id`, `--force` (export), `--verbose`. When
  `e2e/tools/schema.mjs` exists and a migration is newer than `fake/schema.json`, it runs it first.
- `lib/export.mjs`: `npx expo export --platform web --clear` with the fake's address and key,
  `EXPO_PUBLIC_I18N_PSEUDO=1`, `EXPO_PUBLIC_I18N_ALL=1`, `EXPO_NO_DOTENV=1` and a TMPDIR of its own; `npm run i18n`
  first when the app has that script (today neither does). Cached in `e2e/.cache/export/<app>/<hash>`, the hash of
  the build settings and of the files git tracks or would track under `apps/<app>` and `i18n/` (`git ls-files
  --cached --others --exclude-standard`), without `src/i18n/generated` (what `npm run i18n` writes), `.env` files and
  folders such as `node_modules`; the two newest builds of each app are kept.
- `fake/`: `server.mjs` (`createFake` per screen; `attach` to a Playwright context through `context.route` and
  `context.routeWebSocket`, so parallel screens share no server and no port; `listen` on a real port for tools and
  tests; `mergeFixtures`, which fails on a duplicate primary key (composite keys too), RPC, Edge Function or stored
  file; `ctx.refuse(key)` for an error answer whose sentence comes from `i18n/en/errors/server.json`, `ctx.fail` for
  the database's own errors), `postgrest.mjs` (select with embeds, `!inner` and hints, every filter and modifier the
  apps use, `or`/`and`/`not`, order with nulls first or last, range and limit, `count=exact`, head, single and
  maybe-single, insert, upsert with `on_conflict` and ignore-duplicates, update, delete, `return=representation`,
  RPC, `PGRST202` for an unknown function, `PGRST205` for an unknown table, `23505`, `PGRST116`; column names are
  not checked, reading 8), `db.mjs` and
  `migrations.mjs` (tables, columns, defaults, primary and foreign keys read from `supabase/migrations`),
  `policies.mjs` (row security as the newest select policies say), `auth.mjs` (password, refresh, user, sign-up with
  the profile trigger, verify with the code `123456` or a link `e2e:<person>`, resend, recover, otp, settings,
  logout), `storage.mjs` (public, signed, upload, download, list, remove), `realtime.mjs` (Phoenix join, heartbeat,
  `access_token`, the private-channel checks for `inbox:`, `chat:` and `call:`, broadcast and presence, both
  serializer versions).
- `fixtures/base.mjs`, `fixtures/base/functions.mjs`, `fixtures/ids.mjs`, `fixtures/files/`: two trainers (Thandi
  Mokoena, Johan van Wyk); clients Sipho Ndlovu, Lerato Dlamini, ليلى حسن, Pieter Botha (invited), Karen Smit
  (archived) and Kagiso Molefe (no trainer); one person per start-up gate (Nomsa setting up, David after his trial,
  Ruan and Ayesha suspended, Zanele and Thabo on older Terms, Lindiwe in her trial); sessions, a program with
  workouts and a plan, a workout log, a check-in, a pack, messages, a missed call, a reel and a story with their
  media, booking hours. Clock: Monday 16 November 2026 09:00 Africa/Johannesburg. 123 database functions answered
  from these rows with the keys and order of the newest migration (reads computed from the tables, writes change
  them), and the one Edge Function the apps call outside the owner centre (`turn-credentials`, answered as it is
  while the relay is not set up). `fixtures/call-ringing.mjs`: a call ringing now, for the call screens only. Ids are
  UUIDs with a prefix per fixture (`fixtures/ids.mjs`): `ba5e` for the base, `ca11` for the ringing call (rule 9).
- `screens/coach/routes.mjs` (62 states) and `screens/client/routes.mjs` (50 states): every route except the owner
  centre, by URL, with `as`, `fixtures`, `hooks` (`lib/hooks.mjs`: a request that never arrives, an older database
  answering `42703`) and `storage` (`lib/phone.mjs`: what the phone kept, such as a Terms acceptance still waiting
  for the database).
- `lib/browser.mjs`: Chromium with `fonts/fonts.conf` as `FONTCONFIG_FILE`, `en-ZA`, `Africa/Johannesburg`, reduced
  motion, the page clock at the fixtures' clock, the saved login supabase-js reads, every outside request stopped and
  recorded, console messages, page errors and dialogs recorded; the ready condition. Widths: 360 (an Android phone),
  390 (an iPhone, with an iPhone user agent), 1280 (a computer).
- `lib/record.mjs`: the full-height screenshot (the viewport grown to the content of the main scroll view), visible
  text, dialogs, accessibility tree (`ariaSnapshot()`), `pixelmatch` at 0.1 with `video` and `canvas` masked plus
  each state's own masks.
- `lib/harness.mjs`, `lib/report.mjs` (`out/<run>/report.html`), `lib/coverage.mjs`, `lib/english.mjs`,
  `lib/serve.mjs`, `lib/paths.mjs`, `lib/peek.mjs` (one screen, for debugging).
- `checks/layout.mjs` (sideways scrolling, outside the screen, cut-off text, console errors and warnings, outside
  requests; the rules of `site/tests/e2e.mjs:120-288`), `checks/bidi.mjs`, `checks/fonts.mjs` (with a small reader
  of the fonts' name tables), `fonts/fonts.conf`.
- `suites/smoke.mjs`, `suites/sweep.mjs`, `known.json` (13 entries).
- `tests/`: `layout.test.mjs` (9), `bidi.test.mjs` (5), `fonts.test.mjs` (3), `fake.test.mjs` (9, through the apps'
  own supabase-js), `fixtures.test.mjs` (8), `run.test.mjs` (8).

## Fixes after review

On top of the first handover `55f51def`, three commits (`497c601`, `ad6d6f0`, `7aabb75`), all under `e2e/`:

1. **Duplicates across every fixture file (blocking).** A screen state loads the base and its own area's file only,
   so two area files of one train were never merged anywhere, and the same RPC, row, Edge Function or stored file in
   both passed. `tests/fixtures.test.mjs` now imports every top-level `e2e/fixtures/*.mjs` (not `ids.mjs`, not the
   `base/` folder, whose functions `base.mjs` already spreads into its `rpc`) and runs `mergeFixtures` over all of
   them with the migrations' schema. Planted in a temporary folder: two area files sharing an RPC, a row id, an Edge
   Function or a stored file each fail, naming both files; two files that share nothing pass. Also planted in the
   real `e2e/fixtures/` (and removed): `client-home.mjs` and `coach-clients.mjs` both answering `area_fn` failed the
   test with "Fixture coach-clients: RPC area_fn is already defined by client-home". A second test holds each file's
   row ids (the `id` column) to one four-hex prefix that no other file uses (`ba5e` base, `ca11` call-ringing); a
   planted file with two prefixes, and two files sharing one, fail.
2. **`english --train` with no ids** reads the english-changes files changed, committed or not, since
   `e2e/snapshots/en` was last committed (on a merge branch, the previous merge's regenerate commit, so the files of
   the train's packages), and logs which. An app with no `snapshots/en/<app>` is skipped with one line
   (`coach: no snapshots yet: run english --write (nothing to compare with)`) and the run passes without opening a
   browser; before, every screen failed. A screen state with no snapshot of its own (new in the train) is logged as
   `new` and does not fail: conductor step 3 runs `english --train` before `english --write`, so a state an area
   package adds could never have one. `--train f1a f2a` works as before.
3. **Package ids** from the branch name may have hyphens (`worldwide-fz-a`, `worldwide-fz-lock`, `worldwide-rel-1`).
   A detached checkout says "this checkout is detached; pass --id <package>"; any other branch name still needs
   `--id`. This fix was made on a branch named `fix-f2a`, so its `english --base` run below passed `--id f2a`.
4. **The build key** is the hash of git's file list (`lib/export.mjs` above), so the output of
   `npm run i18n` (DESIGN Appendix A: untracked) never changes it between back-to-back runs, and a fresh base worktree
   gets the same key as this checkout when no input differs (the `english --base` run below: both `c7c60661d57d3c05`).
   A symlinked `node_modules`, which `node_modules/` in `.gitignore` does not match, is left out too. Planted in a
   temporary git repository (`tests/run.test.mjs`): a generated folder, `dist/`, `.env`, a linked `node_modules` and
   a file outside the app leave the hash alone; a new untracked app file and a changed catalogue change it. The keys
   changed once with this fix (coach `c7c60661d57d3c05`, client `fb75e6e6d5d96bcc`).
5. **Determinism.** When a screen's page time is already past the recording moment (the fixtures' clock plus 20 s)
   once it is ready and its `act` has run, the sweep fails it with a `determinism` failure naming the page time,
   instead of moving the moment silently. Planted in `tests/layout.test.mjs`: an `act` that runs the page clock 25 s
   on fails; the same page without it passes. Today's screens are far from it: in the client's `--twice` sweep below
   the slowest screen took 1.6 s to get ready.
6. **Reading 8** said the fake answers an unknown column with `42703`. It does not; corrected below.

Not changed in code, and why:

- The fake still does not answer `42703` for an unknown column (the reviewer's optional fix): holding the fake to
  the real columns is F2c's `strict.mjs` (through `createFake`'s `strict` option), and doing it here, before
  `schema.json`, would overlap F2c and could change today's screens through embeds, aliases and JSON paths.
- The base database functions' English refusals and the departures from DESIGN 12.1 are conductor follow-ups for
  `TRAINS.md`, which is the conductor's; they are listed under "For the conductor".

## Checks

All run on 3 December 2026 on the handover commit `7aabb754`, in this container (4 CPUs shared with another
package), with 2 workers, the apps' `node_modules` linked from the main checkout and `npm ci` in `e2e/`. The first
handover's runs (2 December, on `55f51def`) gave the same results.

| Command | Result | Time |
|---|---|---|
| `node --test 'e2e/tests/**/*.test.mjs'` | pass: 42 tests, 0 failed (35 before, plus the 7 of the fixes) | 10.5 s |
| `node e2e/run.mjs coverage` | pass: coach 62 of 62 routes, client 50 of 50 (both counting `+not-found`), each route listed with the file that covers it | 0.2 s |
| `node e2e/run.mjs export --force` | pass: both apps built from scratch (coach `c7c60661d57d3c05`, client `fb75e6e6d5d96bcc`, the keys of the new hash); `export` again right after reuses both | 70 s |
| `node e2e/run.mjs smoke --app coach` | pass: start, sign in, Realtime `inbox:<Thandi>` `SUBSCRIBED`, the five tabs, console clean throughout; the language steps reported as not there yet (no `i18n` script in the app) | 6.1 s |
| `node e2e/run.mjs smoke --app client` | pass: the same with `inbox:<Sipho>` and the client's five tabs | 6.2 s |
| `node e2e/run.mjs sweep --app coach --locale en` | pass: 62 states at 360, 390 and 1280 (186 screens); 12 failures, all in `known.json`; no `determinism` failure | 169 s |
| `node e2e/run.mjs sweep --app client --locale en` | pass: 50 states at three widths (150 screens); 5 failures, all in `known.json`; no `determinism` failure | 138 s |
| `node e2e/run.mjs sweep --app coach --locale en --twice` | pass: 186 screens, each opened twice with identical screenshots and text; 12 failures, all in `known.json` | 358 s |
| `node e2e/run.mjs sweep --app client --locale en --twice` | pass: 150 screens, each opened twice with identical screenshots and text; 5 failures, all in `known.json` | 284 s |
| `node e2e/run.mjs english --base e074a3fa82795e7f04107b132de0d6ffd376c044 --id f2a` | pass: base checked out in a git worktree; both builds have the same input hash (coach `c7c60661d57d3c05`, client `fb75e6e6d5d96bcc`), so the base reused this checkout's builds and needed no install; all 336 English screens (coach 186, client 150) the same in text, dialogs, accessibility tree and pixels; no `english-changes/f2a.json`; the base worktree removed after. `--id f2a` because this fix was made on a branch named `fix-f2a` | 629 s |
| `node e2e/run.mjs english --train` (conductor step 3, as written) | pass: no ids given, no english-changes files; both apps print `no snapshots yet: run english --write` | 0.1 s |
| `git diff --stat e074a3fa -- . ':!e2e' ':!docs/worldwide/reports/f2a.md'` | empty: nothing outside `e2e/` and this report changed | |

Also tried, with a snapshot written to `e2e/snapshots/en/coach/` for the occasion and removed after (not
committed): `english --train --app coach --screens welcome,sign-in --width 360` passed with `welcome` the same and
`sign-in` reported as `new`; with the `welcome` snapshot edited, it failed on `english-text` and
`english-accessibility`.

The `--twice` runs are the PLAN's sweep plus a second opening of every screen in a fresh context, which is how "two
runs give identical screenshots" is checked. The `english --base` run is a third pair of runs of every English
screen, compared pixel by pixel.

What the tests plant and catch: a page that scrolls sideways, a list wider than its window, text cut off by an
ellipsis (named by its test id) and by a line clamp, something outside the screen, an outside request (also
stopped) and a console error; and pages that must pass (a clean page, an element in a sideways carousel, a console
line the state expects); an unisolated fixture value in Arabic text and in an aria-label, and isolated ones that
pass; a glyph drawn in a machine font, and every script drawn in the harness fonts whatever family a page asks for;
the fake through supabase-js (every Auth call the apps make, select with embeds and every filter, count and single,
row security, insert, update, upsert, delete and `23505`, RPC and `PGRST202`, Storage, Edge Functions, Realtime
`SUBSCRIBED` and a refused foreign inbox); duplicate fixture ids (composite keys too), RPC names, Edge Functions and
stored files failing, between any two files of `e2e/fixtures/` and not only against the base, and a file whose row
ids use two prefixes or another file's prefix; every base database function running for a trainer and a client; a
screen still not recorded when the recording moment has passed; `run.mjs` options, shards, globs, coverage,
`known.json` matching, the English comparison, package ids from branch names, `english --train` with no snapshots,
and the build key ignoring generated, ignored and linked files.

## Readings and choices

1. **Time: `clock.install`, not `setFixedTime`.** DESIGN 12.1 and the PLAN say `page.clock.setFixedTime`. With a
   fixed time `Date.now()` never moves, so React Native's `Animated` timing never finishes: every fade-in (the coach
   Today cards, sheets) stayed at opacity 0 and the screens recorded blank. The harness installs the clock at the
   fixtures' clock (`page.clock.install({ time })`), lets it run while the screen loads, then pauses it at the
   fixtures' clock plus 20 seconds (`RECORD_AFTER_MS`) before recording, so timers, stopwatches and progress bars show
   the same on every run. `Date.now()`, `new Date()` and timers all read the fake clock. Two opens of all 336 English
   screens give identical screenshots.
2. **One story mask.** A photo story's progress bars fill from the moment the photo loaded, which is not the same
   page time on every run. The two `stories` states mask the row of bars (`STORY_BARS` in `lib/record.mjs`, matched
   by shape, not text, so it holds in every locale). Nothing else is masked beyond `video` and `canvas` (the caret is
   hidden by Playwright's `caret: 'hide'`).
3. **Fonts: one package per script.** DESIGN 6.2's classes each span several scripts (Indic is 10 scripts; CJK is
   four), and `@expo-google-fonts` ships one package per Noto family, so a class cannot come from one package.
   `package.json` has one package per script the classes name, plus Noto Sans (Latin, Cyrillic, Greek), Noto Kufi
   Arabic and Noto Nastaliq Urdu for the headings and Urdu of 6.2, Symbols, Symbols 2, Math and Color Emoji: 29.
   `fonts.conf` allows only these and the apps' own web fonts.
4. **The ready condition** counts only `[aria-label="Loading"]` elements that are visible: the stack navigator keeps
   earlier screens in the page with `display: none`, and their skeletons would otherwise hold every screen opened
   over them.
5. **Locales on the web** are chosen with `?locale=<code>` on the URL (DESIGN 11); the English sweep adds nothing.
6. **The fake per browser context.** Each screen gets its own fake, attached to its context with `context.route`
   and `context.routeWebSocket` at `http://127.0.0.1:54321` (the address the builds are made with), so two workers
   never share rows and nothing listens on a port during a sweep. `listen()` serves the same fake on a real port
   (the fake tests use it, and F2c's tools can).
7. **Builds.** `EXPO_NO_DOTENV=1` keeps the machine's `.env` out of a harness build, and the export runs with a
   TMPDIR of its own: Metro's cache did not notice a changed `EXPO_PUBLIC_*` value, so a cache shared with a normal
   build served the real project's address. `--clear` is passed as well.
8. **Schema.** Until F2c's `schema.json` and `strict.mjs` exist, the fake takes tables, columns, defaults, keys and
   foreign keys from `supabase/migrations` (`fake/migrations.mjs`), answers an unknown table with `PGRST205` and an
   unknown function with `PGRST202`, and fixture rows get the migrations' defaults. It does **not** check column
   names (corrected after review; the first version of this report said it answered `42703`): a select of an
   unknown column answers it as `null`, a filter on one matches no row, and an insert or update writes it (probed:
   `GET /rest/v1/profiles?select=id,no_such_column` answers 200 with `no_such_column: null`). Only a state's hooks
   answer `42703` (`lib/hooks.mjs`: `missingColumns`, `olderDatabase`). Unknown columns are accepted until F2c's
   `strict.mjs` plugs in through `createFake`'s `strict` option; neither the conductor nor F2c should count on the
   fake to catch a misspelt column before then.
9. **Error sentences.** `i18n/en/errors/server.json` does not exist yet (F3). `ctx.refuse(key)` reads it and fails
   loudly when a key is missing; the base database functions that refuse today use `ctx.fail` with the sentence the
   migration's `raise` has, which is what the apps show today. Once F3 lands, the functions F3 gives keys can move to
   `ctx.refuse`.
10. **`known.json`** is `{ about, failures: [{ app, check, element, screens, detail }] }`, matched by app, check and
    element. An element is its test id (or the test id of the nearest element that has one) plus tag, role and
    label, and its text. A console failure's element is its first line with digits written `#`. `screens` and
    `detail` are for reading only. The 13 entries: 12 texts cut off at 360 or 390 (names in chat headers, last
    messages, a program's week line, two booking rules' labels, a goal, a tile title, a reel caption) and the
    `expo-audio` warning on the coach call screen at 390, where the iPhone user agent makes expo-audio warn that iOS
    browsers cannot set the volume. The site's rules count an ellipsis as cut-off text, so single-line names that
    end in "…" by design are entries too.
11. **The smoke suite's language steps** run once an app has an `i18n` script (wave 1). Until then they are reported
    as "not there yet", never as passed. When they run they open settings, press `[data-testid="settings-language"]`,
    choose `[data-testid="language-af"]`, expect `<html lang="af">`, then open `?locale=ar-XB` and expect
    `<html dir="rtl">`, and back.
12. **Routes that do not stay where they were opened**, recorded as they are today: the coach `admin` route moves to
    `/owner/people`, which tells a trainer who does not run Voltrix that the page is not available (the owner centre
    itself is out of scope); the client `sessions` route opens `/plan`; the invite link opens Welcome, with the
    invite noted, for someone signed out. Coverage also leaves out `+html` and `+middleware` files (neither app has one).
13. **`english --base`** checks the base out with `git worktree add --detach` into `e2e/.cache/base/<sha>` and
    removes it after. It gives the base app `node_modules` only when the base's build is not cached already: the
    same inputs make the same build hash, so for this package both sides use the same build and no install happens.
    When `node_modules` is needed it is hard-linked (`cp -al`, a real folder for Metro, no second copy on disk) when
    `package-lock.json` is unchanged, `npm ci` otherwise. The package id comes from `--id` or from the branch
    `worldwide-<id>` (hyphens allowed); a detached checkout, or a branch with another name, needs `--id`.
14. **The sweep's console check** fails warnings as well as errors and page errors, as the site's rules
    do; `expectConsole` on a state or a hook lists messages a state causes on purpose (the hooks that make a
    request fail).
15. **`english --train`** with ids reads those packages' english-changes files; with none (conductor step 3 writes
    the command so), the files changed since `e2e/snapshots/en` was last committed. It compares text, dialogs and
    the accessibility tree with `snapshots/en` (no pixels: the snapshots hold no screenshots). An app with no
    snapshots is skipped with one line and a state with no snapshot is reported as `new`, so the wave 0.1 merge
    (no snapshots at all) and a train that adds states pass step 3, and `english --write` then writes them.
    `--write` does not remove the snapshot of a state that no longer exists.

## Left

- `snapshots/en/` is the conductor's (`node e2e/run.mjs english --write`); not written here. Until it is written,
  `english --train` prints `no snapshots yet` for each app and passes.
- "Keys per screen" in `out/` (DESIGN 12.1) needs the key map the i18n packages add; the sweep writes text, dialogs,
  accessibility tree and screenshot per screen today.
- `fake/strict.mjs`, `tools/schema.mjs`, `tools/contract.mjs` and the contract test are F2c's. `run.mjs` already
  calls `tools/schema.mjs` when it exists; `server.mjs` takes a `strict` option for F2c to fill.
- Nothing else.

## English changes

None. No app file changed, and `english --base` found no difference.

## For the conductor

1. DESIGN 12.1 and PLAN F2a say `setFixedTime`; it leaves every `Animated` fade at its first frame. The harness uses
   `clock.install` and pauses at the fixtures' clock plus 20 s (reading 1). The DESIGN text could say so.
2. DESIGN 12.1 says the site suite already uses `CSS.getPlatformFontsForNode`; `site/tests/e2e.mjs` does not. The
   harness's font check is new code.
3. "One `@expo-google-fonts/noto-*` package per script class" cannot be met as written (reading 3); the harness has
   one per script.
4. `known.json` keys hold the English text of an element without a test id, so they match only `en` sweeps. An
   `en-XA` or `ar-XB` sweep of the same screens will report these 12 cut-off texts under their pseudo text; a test id
   on those elements (an app change, for the area packages) would make the entries hold in every locale.
5. The smoke suite's language steps expect `data-testid="settings-language"` on the settings row and
   `data-testid="language-<code>"` on each language in the picker (reading 11). The package that adds the language
   setting should use those ids, or change `suites/smoke.mjs` with it.
6. Record in `TRAINS.md` (conductor step 5) these departures from DESIGN 12.1 and PLAN F2a, with their reasons:
   (a) the clock is `page.clock.install` at the fixtures' clock, paused at the fixtures' clock plus 20 s before
   recording, not `setFixedTime`: with a fixed time the coach home's "Up next" and Lerato cards (every `Animated`
   fade) stay at opacity 0 (reading 1); a screen not ready by that moment now fails the `determinism` check, and the
   DESIGN 12.1 wording on `setFixedTime` could be updated; (b) 29 per-script `@expo-google-fonts/noto-*` packages,
   not one per script class (reading 3); (c) the fake is attached to each browser context through `context.route`
   and `context.routeWebSocket` at `http://127.0.0.1:54321`, not served on that port (`listen()` exists for tools;
   reading 6); (d) `known.json` elements are keyed by English text, so they match only `en` sweeps (item 4).
7. Follow-up for `TRAINS.md`: the base database functions refuse with English typed into `ctx.fail`
   (`e2e/fixtures/base/functions.mjs` lines 701, 758, 766, 1058, 1124, 1139, 1338 and 1553: "Unknown app.", "No such
   chat.", "No such call.", "No such client.", "No such request." twice, "That code has expired or is not right.",
   "Booking is off."), the sentences of today's migrations' `raise`s. Rule 9 and DESIGN 12.1 want a key whose
   sentence comes from `i18n/en/errors/server.json`, which F3 writes. After F3 merges, assign switching them to
   `ctx.refuse('<key>')` to a package that owns `e2e/fixtures/base/**` (after F2a merges, no package does).
8. `english --train` (conductor step 3) needs no ids: it reads the english-changes files changed since
   `snapshots/en` was last committed, and logs which. At the wave 0.1 merge it prints `no snapshots yet` for both
   apps and passes; `english --write` then writes `e2e/snapshots/en`. A state an area package adds is reported as
   `new` until the next `--write`.
9. `english --base` on a detached checkout, or on a branch not named `worldwide-<id>`, needs `--id <package>`.
10. Helpers later packages will use: `lib/hooks.mjs` (`unreachable`, `profileUnreachable`, `missingColumns`,
   `olderDatabase`, `combine`), `lib/phone.mjs` (`termsKnown`, `termsPending`), `fixtures/ids.mjs` (`fixtureId`),
   `fixtures/base.mjs` (`ids`, `people`, `TERMS` through `fixtures/base/functions.mjs`), and the state fields `as`,
   `fixtures`, `hooks`, `storage`, `act`, `masks`, `expectConsole`, `clock`, `colorScheme`.
