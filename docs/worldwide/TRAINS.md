# Release C: train log

Kept by the conductor (PLAN.md, "The conductor"). One entry per step: date, base commit, packages and their
handover SHAs, merge commit, gate result with times, follow-ups. Times are UTC.

## P0. The design on GitHub (2 December 2026)

- The design, plan, decisions and inventories were committed and pushed before this step (a33d7d8, 0873c49).
- This commit adds the wave 0.1 contract `i18n/core/types.ts` (verbatim from PLAN.md) and `i18n/tsconfig.json`
  (`core/**/*.ts` and `data/*.ts`, ES2023, Bundler resolution so `.ts` and JSON imports type-check the way Node 22's
  type stripping runs them, `noEmit`, `types: []`).
- Checks: `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json` passes (TypeScript 6.0.3).

## Wave 0.1 (started 2 December 2026)

- Base: the commit that adds this entry (its parent is P0, cab850e).
- Packages, in parallel: F1a, F1b, F1c, F2a, F2b, F2d. Owned files checked: no path is listed by two packages
  (F1a has `i18n/tests/fixtures/engine/**` and `i18n/tools/lib/**` without `lib/targets/**`; F1b has
  `i18n/tests/fixtures/cldr/**`, `i18n/data/**`, `i18n/package.json`; F1c `i18n/eslint/**` and the apps'
  `eslint.config.js`; F2a `e2e/**`; F2b `supabase/tests/**`; F2d `scripts/`, the two workflows, `.nvmrc`,
  `i18n/legal-pin.json`).
- Each package is reviewed against DESIGN.md before it merges (conductor step 5).

### Wave 0.1 packages and reviews

| Package | Handover | Report | Review |
|---|---|---|---|
| F1a engine, build, checks | 8bdbc30 | d57281d | 1 blocking (functions packs lost region and digit data when pruned), fixed; second review: merge |
| F1b CLDR data, plurals, formatters | c2b6367 | 41581bb | 3 blocking (pseudo-locale sources, Indian grouping in parseNumber, zone aliases), fixed; second review: merge |
| F1c literal guards | 4cc3122 | 41ae22d | 3 blocking, fixed; 1 blocking (rule level hard-coded in a test, would break FZ-lock), fixed; third review: merge |
| F2a web app harness | 7aabb75 | 1f7511a | 1 blocking (duplicate fixture definitions across area files not caught), fixed; second review: merge |
| F2b database harness | 4d438cb | d9ac850 | merge on first review |
| F2d gate, workflows, pins | 5af6c2e | 0936556 | merge on first review |

Every package's changed files are inside its Owns list (checked with `git diff --name-only e074a3f <report>`). The
first run stopped on 2 December at a usage limit with four fix rounds unfinished; they were resumed on 3 December.

### Merge

- `worldwide-merge-0.1` from e074a3f, packages merged with `--no-ff` (F1a, F1b, F2a, F2b, F2d, then F1c when its
  last review passed); c43716e adds F1d to PLAN.md (below).
- Gate before F1c, `node scripts/worldwide-gate.mjs --train --workers 2`: passed in 10 min 59 s, 30 checks run, 15
  skipped for later packages, 3 not run (W1's targets).
- Merge checks with all six: `check.mjs --twins`, `literals.mjs --check`, `e2e/run.mjs english --train` passed. Then
  regenerated: `check.mjs --twins --write` (133 files, no change), `literals.mjs --write` (no change),
  `build.mjs --site --store --native` (all three skipped until W1), `e2e/run.mjs english --write` (112 snapshots, 62
  coach and 50 client screens): a2befa2.
- Gate on a2befa2, `node scripts/worldwide-gate.mjs --train --workers 2` (3 December): passed in 14 min 11 s, 13
  checks skipped for later packages (F3, F4, F2c), W1's three targets not run.
- Published: `worldwide` fast-forwarded to `worldwide-merge-0.1` (the commit that adds this line). Wave 0.2 starts
  from it.

### Differences from DESIGN.md, kept (reasons in each report)

- F1a: `i18n/locales.json` is an array of 101 language objects, the two pseudo-locales included (`pseudo: true`,
  `formatsFrom`, `pluralFrom`). Group ids are written `g1`, `g2` (`--group` takes 3, g3 or G3). The file formats of
  `status/`, `review/`, `glossary/` and `groups.json` are defined in `i18n/README.md`.
- F1b: the plural rules are compiled from cldr-core 48.0.0 by `cldr.mjs`; make-plural 8.1.0 is a cross-check that
  fails on any disagreement (DESIGN 1.8 says "compiled with make-plural"). No narrow month names (no skeleton uses
  them). Thin languages take unit, relative-time and list patterns from root, which translators cannot change; only
  `lists.orWord` is a gap. Rounding differs from today's `Math.round` for negative halves and binary halves (golden.json
  leaves both out).
- F1c: `scope.cjs` leaves out `legal-content.ts`; a file's `i18n-ignore` count may rise when its `no-literal-text`
  falls by at least as much; a new file with only an `i18n-ignore` fails `--check`; `no-static-fonts` also counts
  `Type.*`; a bare `eslint-disable` is counted; `no-literal-text` reads more code places and shapes than 10.2 lists.
  Baseline: 6556 findings in 353 files.
- F2a: the clock is `page.clock.install` paused at the fixtures' clock plus 20 s, not `setFixedTime` (which leaves
  React Native's Animated fades at opacity 0); 29 per-script `@expo-google-fonts/noto-*` packages, not one per script
  class; the fake is attached to each browser context through `context.route` and `routeWebSocket`, not served on a
  port; `known.json` keys elements without a test id by their English text, so its entries hold only in `en` sweeps.
- F2d: `worldwide-sr-*` branches run in translation mode (PLAN Trains 5 to 8); W1's three build targets are "not run"
  and `--strict` accepts them, because W1 runs beside the Train 1 packages that use `--strict`.

### Follow-ups

- X1 (Train 1): switch the eight English `ctx.fail` refusals in `e2e/fixtures/base/functions.mjs` (lines 701, 758, 766,
  1058, 1124, 1139, 1338, 1553) to `ctx.refuse('<key>')` once F3's `errors/server.json` exists; X1's Owns gains that
  file for those lines only.
- V1: a functions pack keeps only what server messages read through `render.ts` (number, operand, date, time,
  relative). Server code that calls `formatters.list`, `money`, `unit`, `timeRange` or `zoneCity` directly on a
  functions pack gets fallbacks; V1 extends the pruning battery if it needs them.
- Minor, for a later owner of the file: F1c `--keys` misses template keys in `<T k={`...`}>` (walk.cjs:1270-1274);
  F2a `english --base` lets every pixel difference on a screen through once its english-changes file lists anything for
  that screen (english.mjs:110), and WebSockets to other hosts are not stopped (browser.mjs:73-84); F2b reads grant
  signatures as written, so two spellings of one function become two rows (run.mjs:241-298); F2d's e2e checks do not
  name e2e/node_modules as a requirement, the tester build takes Node 22 rather than `.nvmrc`, and a translation
  branch naming an unknown language passes with a warning.
- After Train 0: set the repository variable `WORLDWIDE_GATE_STRICT=1`, so CI runs the gate with `--strict`.
- F1c's report line 260 says 6566 findings; the right number is 6556.

### Notes for wave 0.2

- F1d is new (PLAN.md, wave 0.2): F1b's report listed what F5 needs from the formatters and the contract (litres,
  narrow weekday names, a timer format, the formatters' clock).
- F4: `createI18n` needs `keys: en.keys` with every non-English `.i18n` bundle, which carries no key list; peek bundles
  and `en.ts` carry their own (`createI18n({ locale, dir, bundle: readBundle(text, KEY_HASH), keys: en.keys, plural,
  formatters })`). `peek()` passes `PEEK_HASH` from `./generated/keys`. `import { bundles, peeks, locales } from
  './generated/loaders'` type-checks with the apps' tsconfig unchanged. Keep the `scripts.i18n` entry in each app's
  `package.json`: the gate and F2a's smoke read it to decide whether the language build, hermesc and the pseudo-locale
  runs happen. The smoke suite's language steps expect `data-testid="settings-language"` on the Settings row and
  `data-testid="language-<code>"` in the picker, then `html` `lang` and `dir`. Voltrix lint rules skip `src/i18n/**`.
- F3: write each function signature in grants one way, as Postgres prints it, without argument names (F2b's harness
  keys grants by the text as written). `tests.throws(sql, sqlstate, message, hint)` checks `vt:` hints;
  `node supabase/tests/run.mjs --until <migration>` applies the chain up to a file, for golden output.
- F2c: `import { withDatabase } from 'supabase/tests/run.mjs'` (pass `lib: false` to keep the tests schema out of
  `schema.json`). Today the fake accepts unknown columns (a select returns them as null); `strict.mjs` is what changes
  that. `e2e/lib/hooks.mjs` has `missingColumns` and `olderDatabase` for states that need a `42703`.

## Wave 0.2 (started 3 December 2026)

- Base: the commit that adds this entry (its parent is fc57031, wave 0.1 published).
- Packages, in parallel: F2c, F3, F4, F1d. Owned files checked: no path is listed by two packages (F1d has
  `i18n/data/**` without `error-map.json`, which is F3's; F2c has `e2e/fake/strict.mjs`, `e2e/tools/{schema,contract}.mjs`,
  its tests and the loading lines of `e2e/fake/server.mjs`; F4 has the apps' runtime files, `i18n/en/language/`, the
  smoke suite's language steps and its own suite, screens and fixtures; F3 has the new migration, its SQL test,
  `raises.mjs`, `error-map.json` and `errors/server.json`). Only F4 changes the apps' `package.json`.
- Notes for the packages: "Notes for wave 0.2" above.

### Wave 0.2 packages and reviews

| Package | Handover | Report | Review |
|---|---|---|---|
| F4 app runtime and language picker | add38db | f04e348 | 5 blocking, fixed; 3 more in F2a's files (below), sent to M02; F4's own code passes |
| F3 server language and error map | 8d611d9 | 0dd033e | 1 blocking (`--check-map` failed every later migration with a hinted refusal), fixed; second review: merge |
| F2c fake held to the schema | e941001 | e078881 | merge on first review (an earlier attempt stopped at a usage limit; resumed from its pushed branch) |
| F1d litres, narrow weekdays, timer | 2c4ef6e | be93ad7 | merge on first review |

Changed files are inside each Owns list, with one decision: F4 also changes the route counts F2a pinned in
`e2e/tests/run.test.mjs` (62 to 64 coach, 50 to 52 client, and an assertion that the two language routes exist),
because the plan adds `language.tsx` and `(app)/settings/language.tsx` to each app. Accepted as part of F4.

### Merge

- `worldwide-merge-0.2` from 8935e1e: F1d, F2c, F3, F4 merged with `--no-ff` (d660c37). M02 (PLAN.md, wave 0.2)
  starts from the commit that adds this entry and is merged before the merge checks.
- M02 (handover 6d6f177, report 7fad8d0; one blocking finding in its first review, fixed; second review: merge)
  merged (ed7d648). Merge checks passed (`check.mjs --twins`, `literals.mjs --check`, `english --train` with f4's
  changes). Regenerated (f21bf8e): `raises.mjs --write` (no change), twins 133 to 143 files (F4's identical new files),
  literal counts lowered (no-literal-text 5855 to 5851), English snapshots (67 coach and 56 client screens).
- Gate on f21bf8e failed at step 1: F1a's `twins.test.mjs` pinned the list at 133. Sent back to F1a, which made the
  test hold as the list grows (handover 2479319, report 76a6e9b, review: merge); merged again (23f7dfe). Every other
  check had passed on f21bf8e (`--only` the rest: 32 min 36 s).
- Gate on 23f7dfe, `node scripts/worldwide-gate.mjs --train --workers 2` (3 December): passed in 32 min 14 s, nothing
  skipped, W1's three targets not run.
- Published: `worldwide` fast-forwarded to `worldwide-merge-0.2` (the commit that adds this line).

### Sent to M02

- The ten signed-out states (coach welcome, sign-in, sign-up, forgot-password; client the same plus invite-link and
  invite-link-cut) now show the language gate, so their snapshots would stop drawing those screens. M02 seeds
  `voltrix.language` for them and drops the 20 `language.picker.title` entries from `english-changes/f4.json`.
- `e2e/checks/fonts.mjs` rejects "Noto Sans Medium" (the Language page's header title at weight 500 in `en-XA`), which
  would fail the `--train` sweep six times.
- `e2e/fake/server.mjs` sends `vt:<key>` without `errors.server.` and fills plural sentences with a regular expression.
- F2c's minors: `KNOWN` matches by broad substrings, the 32-variant cap drops variants silently, part 2 depends on the
  wall clock, `schemaNow` writes `schema.json` non-atomically.
- F4's minor: Home can keep offering the language the app just adopted from the account.

### Differences from DESIGN.md, kept

- F4: an account that never chose a language is not sent a choice dated at the epoch (DESIGN 2.5 and 2.8 say both get
  today's look, kept). The server gives a null locale today's look already (DESIGN 4.1), so the result is the same.
- F3: `--check-map` finds the committed state as the longest run of migrations whose build matches the committed files,
  and prints hinted refusals of newer migrations as pending (`--write` adds them at the next train merge). In Release C
  functions, `raise sqlstate` and `raise <condition>` with a message need a `vt:` hint too; only `sqlstate 'PGRST'` is
  exempt. Text groups in the map's patterns are `[\s\S]*`, so a name with a line break matches.
- F2c: fakes enforce function EXECUTE grants by default and table and column grants only in the contract replay,
  because F2a's `fake.test.mjs` reads and writes past table grants on purpose. `KNOWN` lists 45 differences between
  F2a's base fixtures and the real functions (27 entries); a fixture package that fixes one also updates `KNOWN`.
- F1d: seven languages (ur, ps, sw, st, tn, rw, ig) have no narrow day names in CLDR 48 and take root's Latin letters.

### Follow-ups

- X1: `lookup()` in `i18n/tools/raises.mjs` is the model for `lib/error-lookup.ts`; port the patterns as written.
  Once X1 wires `plainError`, count 1 of two count sentences becomes singular and fixed numbers follow the format
  locale; X1's english-changes file lists them where a screen state shows them.
- V1 and later migration packages: hinted refusals of a new migration show as pending in `--check-map` until the
  conductor's `raises.mjs --write` at the merge.
- F2b's harness reads raises only in dollar-quoted bodies, and an argument named like a type keeps the word in its
  type (F3's review, minor).
- PLAN rule 9 now says a fixture that adds an RPC handler also exports `contract` calls for it (F2c).

### Notes for wave 0.3

- Tests the plan asks for but does not list under Owns may be added at these paths only: F6a `apps/*/tests/dir-*.test.ts`
  (identical in both apps); F6b and F6c none beyond their suites; F5 `apps/*/tests/{format,phone}-*.test.ts` as listed;
  F7 `i18n/tests/fonts-*.test.*` as listed.
- F7: `apps/*/tests/language-provider.test.ts` (M02) stands in for every import of `provider.tsx` it has no stand-in for
  with a deep no-op, so F7's font calls in `start()` run in the test, but `start()` must not wait on a yes or no from
  F7's own modules (`if (!(await loadScriptFonts(code))) return;` breaks the test, which F7 does not own). Load fonts
  without making the language switch depend on the answer; a font that fails to load falls back as DESIGN 6.3 says.
- F7 and F4's runtime: Voltrix lint rules skip `src/i18n/**`; `no-static-fonts` counts `Fonts.*` and `Type.*` inside
  `StyleSheet.create` (8 places today), which F6a, F6b and F6c clear in their own files with `themed()`.
- F5: `fmt()` and `useI18n().formats` come from F4's `src/i18n/runtime.ts` and `index.tsx`; F1d added `liter`,
  `weekdayNarrow` and `timer(seconds)` to the formatters, and `createFormatters` takes the clock as a fifth argument
  (`golden.json`'s this-year vectors depend on it). `minutesSeconds` maps to `timer`. Phone numbers: one dependency,
  `libphonenumber-js`, through `npx expo install` (only F5 changes the apps' `package.json` in this wave).
- Everyone: the signed-out screens seed English in the harness (`languageSaved('en')`, M02); a state that should show
  the language gate seeds nothing. The fake's refusals carry `vt:errors.server.<key>` hints and render plurals through
  `i18n/core`, as the database does. New SQL should read the clock with `now()`, not `current_date` or
  `localtimestamp`, so the contract replay stays independent of the day it runs.

## Wave 0.3 (started 3 December 2026)

- Base: the commit that adds this entry (its parent is 24cd7fa, wave 0.2 published).
- Packages, in parallel: F5, F6a, F6b, F6c, F7. Owned files checked: no path is listed by two packages. F7 changes
  only the `applyScript` and font-loading calls in `src/i18n/provider.tsx` and only the font declarations in
  `public/index.html`; F5 owns only `UNITS`, `LENGTHS` and `UnitPickers` in `settings-parts.tsx`; F6b and F6c own the
  coach and client copies of files that differ between the apps (none of theirs is in `i18n/twins.json`). Only F5
  changes the apps' `package.json`.
- Notes for the packages: "Notes for wave 0.3" above.

### Wave 0.3 packages and reviews

| Package | Handover | Report | Review |
|---|---|---|---|
| F6a right to left, identical files | 27bdd6a | 22d03f4 | merge on first review |
| F6b right to left, coach files | 2827851 | 6bd34ca | merge on first review |
| F6c right to left, client files | b4f7fca | 0891b97 | merge on first review |
| F7 scripts and fonts | 6ae5585 (code), 3a75865, faa3a8b | c8f1520 | ownership only (accepted below); no code change asked in three reviews |
| F5 region formats | d125891 | pending | ownership (accepted below) and minors, fixed in two rounds; the second fix run's checks were cut off by a machine restart and run again |

Changed files are inside each Owns list, with these decisions:

- F5 and F7 each add a route (`i18n-check.tsx`, `scripts-check.tsx`) to both apps, so each changes the route counts
  F2a pinned in `e2e/tests/run.test.mjs`, and F7 adds `e2e/screens/{coach,client}/scripts.mjs` (one signed-out state
  for `/scripts-check` in each app, which F2a's coverage check needs for a new route). Accepted as part of F5 and F7,
  as F4's change was in wave 0.2. With both merged the test pins 66 coach and 54 client routes and requires
  `language.tsx`, `(app)/settings/language.tsx`, `i18n-check.tsx` and `scripts-check.tsx` in both apps.
- F6b and F6c each merge F6a's handover 27bdd6a unchanged (they import `dir.tsx` and `e2e/suites/rtl.mjs`). F6a merges
  first; each one's own diff from 27bdd6a is inside its Owns list.

### Merge

- `worldwide-merge-0.3` from 9d59e92: F6a, F6b, F6c, F7 and F5 (d125891, its code; the report follows) merged with
  `--no-ff` in that order (5dac903). `e2e/tests/run.test.mjs` resolved to 66 coach and 54 client routes with both
  check pages required. M03a and M03b (PLAN.md, wave 0.3) start from the commit that adds this entry and are merged
  before the merge checks.
- `.github/workflows/worldwide-checks.yml`: on a package's branch (and a merge branch) a failing gate now leaves a
  warning and the run passes, as DESIGN 12.4 says ("reports and blocks nothing"); work in progress was sending the
  owner failure emails. Pushes to `worldwide` still fail on a failing `--train` gate.

### Sent to M03a and M03b

- M03a: the 33 `no-physical-sides` warnings in files no F6 package owned; sheets opened from the owner centre stay left
  to right (a Modal is a portal on the web and its own root on a phone); undo and redo mirror; suite cases for the
  owner centre, a sheet in it, the legal reader and the visibility pill; `english --base` losing its build to a newer
  one (`e2e/lib/export.mjs`); page errors without a stack recorded as empty (`e2e/lib/browser.mjs`); `node_modules/`
  in `.gitignore` missing a symlinked `node_modules` (F6b's history has one, removed in the next commit).
- M03b: ink outside the line box (Urdu Bold `headline` and `button`, Pashto's Kufi headings); `fontFamily:
  Fonts.<role>` losing its weight in the system-font languages on iOS and the web (about 140 lines and `familyFor`),
  with a lint rule so it cannot come back; `longDate` and `shortDate` not following a `now` in another year;
  `/i18n-check` running 457 of 803 vectors in a test export.
- Decision on Urdu's line height (F7's reviews left it to the conductor): raise it, measured by the suite, rather than
  wait for the Urdu screenshot review; DESIGN 6.2's numbers follow M03b's report.

### Differences from DESIGN.md, kept

- F6b, F6c: the wide-window sidebar's line sits on its end side, against the screens, in both directions (DESIGN 5.5
  says "start side", which for a sidebar on the right in right to left would be the window's edge). React
  Navigation's own web hairline is drawn transparent.
- F6c: Home's email address is in `LtrOnly` (DESIGN 5.4 names phone numbers and invite codes): an address's two parts
  would swap places in a right-to-left row. X1, K1 and the translators treat email addresses as left to right.
- F5: `/i18n-check` shows the vectors of languages a build lacks as "Not run", never as passing (until M03b).

### Follow-ups

- X1 (`ui.tsx`, `chips.tsx`): react-native-web 0.21 drops `accessibilityState`, so on the web `Toggle`, the segmented
  tabs and the chips carry no `aria-checked`, `aria-selected` or `aria-disabled`; pass the `aria-*` props beside it
  (an English accessibility-tree change, listed in X1's english-changes file). Also DESIGN 6.4's `fitFont` and
  `StatStrip` on `charWidth()`, and upper-casing in JavaScript on Android in `tr` and `az` (F7's report).
- The owner of `src/app/(app)/_layout.tsx` (both apps): the `settings/units` title literal "Workouts and units" can go
  (the page sets its own, `format.app.page.title`).
- The places of `formats.md` 3.7 and the helpers outside the format core (`waNumber`, `isPhoneNumber`,
  `lib/days.ts`, `lib/sessions.ts`, `lib/chat.ts`, `lib/food.ts` and the rest) move onto `lib/format.ts` and
  `lib/phone.ts` in their owners' packages (F5's report).
- `store/check.mjs` counts currencies by reading `{ code: '` inside coach `lib/money.ts`'s `CURRENCIES`; a package that
  changes that list keeps the shape or changes the check.
- react-native-web calls `onLayout` handlers from an earlier render; a handler that reads props or state can act on
  stale values (F6b's `session-form.tsx` calls through a ref). Packages that add `onLayout` logic do the same.
- `"screen": ""` entries in english-changes files (wording no harness state shows): the freeze's generated list
  (section 16) gets a heading for them.

### Second merge step: F5's last run, M03a, M03b

- F5's last fix run (handover 801c3b4, report 7e6d2cb; review: merge; only tests and docs changed after d125891),
  M03a (handover 87a2aff, report 43301ce; one blocking finding in each of its first two reviews, both its own, fixed;
  third review: merge) and M03b (handover 4c9b54a, report f14bbea; merge on first review) merged (9181c95, 577956c,
  fbeb053) with no conflict. Both apps then reported no physical side, so `voltrix/no-physical-sides` became an error
  in both `eslint.config.js` (conductor). `no-static-fonts` and M03b's `font-with-weight` are errors too.
- DESIGN 6.2's line heights now carry M03b's measured numbers (headings of Armenian, Georgian and Arabic, Nastaliq's
  `headline` and `button`).
- Sent to M03c (PLAN.md, wave 0.3), from the commit that adds this entry: `systemFont()` giving no weight for 400 (and
  Android's 500), so a regular span inside heavier text inherits the heavier weight in system-font languages (M03b's
  review); `signedNumber` writing `-` and no `±` in English where today's code writes U+2212 and `±` (F5's review);
  no `timer` sample on `/scripts-check` (M03b's review); `checksPass` still accepting "Not run" (M03b); a toast raised
  from the owner centre drawing right to left (M03a); the owner centre's 8 font lines outside the lint's scope (M03b);
  `i18n/.gitignore`'s extra line kept for `cldr-data.test.mjs` (M03a).

### More follow-ups

- X2: in `ar-XB` the legal reader's bullet rows mirror while the English sentences stay left-aligned; DESIGN 8 puts the
  documents inside `LtrOnly` with `langProps('en')`, which settles it.
- The owner centre has no fixtures in the fake (`owner_*` calls answer PGRST202), so the right-to-left cases of the
  owner centre and a sheet opened from it measure its load-problem notes, not its lists. Its pages are outside the
  sweep (decision 19, English only); `LtrOnly` wraps its whole stack. A package that gives the owner centre fixtures
  adds the list, person-sheet and hold-preview cases.
- The literal scanner (`walk.cjs`, `literals.mjs`) does not count `fontOf()` inside `StyleSheet.create`, so the scripts
  suite's `fixedFonts()` would miss one; the lint rule refuses it as an error, which covers it.
- `expo lint` keeps a cache in `.expo/cache`; a run made before `npm run i18n` caches unresolved-import errors for
  `src/i18n/generated` until the cache is deleted (the gate installs first, so it is not affected).

### Third merge step: M03c

- M03c (handover 27388fb, report f59d38e) merged (f00d471). Its code passed every review; each of its three reviews
  had one blocking finding, the same one, which only the conductor could settle: files and lines outside its Owns
  list that item (f) needs once `no-physical-sides` and `font-with-weight` check the owner centre. Accepted as part of
  M03c: `i18n/eslint/index.cjs` (`excluded()` knows which rule asks, so the owner centre is checked by the drawing
  rules and still skipped by the word rules), `i18n/tests/eslint-rules.test.cjs`, `i18n/tests/literals-scanner.test.mjs`
  and its owner-centre sample (the expectations the scope change turns over), and both apps'
  `components/owner/announcements.tsx` and the sides in `components/owner/parts.tsx` (7 physical sides per app the
  rule then found; each draws as before inside `LtrOnly`). Burmese's timer factor sits in `LANGUAGE_RULES.my`
  rather than in the class's factors (the narrower place, kept).
- DESIGN 6.2 (Burmese timer x1.7, the timer samples) and 4.4 (English keeps U+2212 and `±0` on request) now say what
  M03c built.

### Train gate

- Step 3 on f00d471 and 71f7b01: `twins`, `literals --check` and `english --train` (F5, F6a, F6b, F6c, F7, M03a, M03b,
  M03c) passed; the writes are 465eb1f ("Merge step: regenerate (wave 0.3)").
- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on 465eb1f failed one check, the sweep's `ar-XB`
  bidi check on the coach session's "Booked by" row: `FAIL coach session ar-XB 360/390/1280: bidi Sipho (Sipho, in
  Voltrix · <U+200F><U+202E>just now<U+202C>)`. The other three sweep shards, run on their own, failed nothing else.
  Cause: F5's `ago()` returns a catalogue message for "just now", and the row still joins it to the bare name in code
  C4 extracts in Train 2. Sent to M03d (PLAN.md, wave 0.3), from the commit that adds this entry: the name isolated as
  a message argument is, nothing else changed; `known.json` gains nothing.

### Fourth merge step: M03d

- M03d (handover 21a2c6c, report 2865375; review: merge on first review, its code unchanged) merged (c16939c).
  `twins`, `literals --check` and `english --train` passed; the writes are 2f70e91 ("Merge step: regenerate (wave
  0.3, after M03d)": the coach session's English snapshot). The train gate (`--train --strict --workers 2`) then ran
  on 2f70e91; its result is in the entry that publishes wave 0.3.
- M03d's review found two more places of the shape its report lists, for K2: client `workouts/[id].tsx:293-300`
  (`prescription()`) and `components/exercise-card.tsx:48-57` (`targetLine()`) join `weightLabel()`'s message to
  `reps`, which a trainer types (`reps text`). With the report's list (client `(tabs)/index.tsx:815` for K1,
  `(tabs)/plan.tsx:827` for K2, coach `components/request-rows.tsx:116` for C2, and the rest it names), each owner makes
  the sentence one message (rule 8, `assembled`); until then a fixture that reaches one fails the bidi check there.
- Sent to M03e (PLAN.md, wave 0.3), from the commit that adds this entry: the English diff skips the pixels of any
  screen with a listed change (`compareEnglish`), so a change that keeps the words could hide a pixel change; the
  owner centre's dates and "just now" follow the person's language and formats since F5, where decision 19 keeps it
  English and unchanged.

### Wave 0.3 published

- The train gate (`node scripts/worldwide-gate.mjs --train --strict --workers 2`) passed on 2f70e91 in 46 min 58 s:
  every check ok, the four sweep shards included; `build.mjs --site`, `--store` and `--native --check` not run until
  W1 writes their targets, as in wave 0.2 (the combined `build.mjs` check ran ok).
- `worldwide` fast-forwarded from 9d59e92 to the commit that adds this entry (2f70e91, then M03e's plan and this log,
  docs only). M03e merges into `worldwide-merge-0.3` and is published the same way before Train 1 starts; then the
  repository variable `WORLDWIDE_GATE_STRICT=1`.

### Fifth merge step: M03e

- M03e (handover 77b1794, report d576cb7; review: merge on first review, no finding) merged (a80da1a). `twins`,
  `literals --check` and `english --train` passed; the writes changed nothing. The train gate (`--train --strict --workers 2`) passed on a80da1a in 44 min 03 s (every check ok, the four sweep shards included; the three W1 targets not run).
- Since M03e the English diff compares a screen's pixels unless its words (bidi marks left out) changed or a `pixels`
  entry names it: an `assembled` or marks-only entry no longer covers a pixel difference (DESIGN 12.1 now says so).
  The owner centre's dates, times and "just now" go through `inEnglish()` (`lib/format.ts`, `src/i18n/runtime.ts`):
  English with region ZA's formats, whatever the person's language.
- Kept: the shared blocks' own words on owner-centre pages (a sheet's close label, a toast's action) follow the app
  language once X1 translates them; decision 19 covers the owner centre's own texts. The owner centre's refusals stay
  English through X1's extra lines, its `plainError` calls (Train 1 decisions).
- `worldwide` fast-forwarded to the commit that adds this entry. Train 0 is complete.

### Notes for Train 1

- X1 also owns `src/lib/owner-alerts.tsx`'s urgent-report toast call (both apps, line 122 at the wave 0.3 merge):
  `toast(words, { ltr: true, action: ... })`, so it draws left to right like the owner centre whose English it carries
  (`toast.tsx` takes `ltr` since M03c), with a case in `e2e/suites/rtl.mjs` raised through `fake.realtime.broadcast()`
  if a fixture can answer `ownerReport`.
- Coach `lib/money.ts:59` (DESIGN 4.4's fourth hand-made sign) belongs to its Train 2 owner; adopting `signedNumber`
  there changes no English if it asks for today's sign.
- `voltrix/no-physical-sides`, `no-static-fonts` and `font-with-weight` are errors in both apps, the owner centre
  included: a style names a font through `...fontOf('<role>')`, never `fontFamily: Fonts.<role>`.
- REL-1: the scripts check does not yet draw the native digits a person can choose on the Units and formats page
  (Devanagari in Hindi, Gurmukhi, Gujarati, Tamil, Telugu, Kannada, Malayalam, Odia, Thai, Khmer, Chinese `hanidec`)
  in the `timer` style; the full sweep adds a sample for each before release. Done in Train 5 by M5c, the first way
  (the format-pack asset); the offer card reads the peek bundle and the pack, about 20 KB, and never the full bundle.

## Train 1. Shared screens, server texts, web

Started 2026-12-04. The train base is the `worldwide` commit that adds this section, right after 3e64a94 (Train 0
complete: waves 0.1 to 0.3 and their follow-ups M02, M03a to M03e). Packages, two at a time: X1, X2, X3, X4, X5, V1,
V2, W1, each on `worldwide-<id>` from the train base, each reading this section, "Notes for Train 1" and every bullet
above that names it. CI runs the gate with `--strict` from here on: the repository variable cannot be set from the
conductor's session (GitHub's Actions settings are out of its reach), so `worldwide-checks.yml` now runs `--strict`
unless `WORLDWIDE_GATE_STRICT` is `0`. That change is the commit after this section's, and the train base is that
commit.

### Ownership check

- Two readers expanded every Owns list of PLAN.md's Train 1 (with the extra lines this file gives X1) to repository
  paths: no file is owned by two Train 1 packages. The decisions below settle what the lists leave open.

### Decisions for Train 1

- Harness: an area whose screens are the same in both apps may keep its data in one `e2e/fixtures/shared-<area>.mjs`,
  imported by both apps' `e2e/screens/<app>/<area>.mjs`, as Train 0's `shared-formats.mjs` and `shared-language.mjs`
  do (an RPC handler is defined once across all fixtures, rule 9). That file is the package's in place of
  `e2e/fixtures/<app>-<area>.mjs`.
- `e2e/tools/contract.mjs`: a package whose fixture makes one of `KNOWN`'s differences go away removes that entry,
  and only that (removals only; X1 `my_account_status`, X2 `accept_terms`, X3 `start_call` and `update_call`, X4
  `report_content`, V2 `use_voltrix_template`, or any other entry its own fixture fixes, named in its report).
  At the merge, two removals that meet in one hunk are resolved by keeping both, the only hand edit the conductor
  makes, logged here.
- `i18n/twins.json` stays the conductor's (rule 5): a package that adds a file identical in both apps leaves it out;
  the merge step's `check.mjs --twins --write` adds it.
- X5 and V1: X5's `lib/push.ts` calls `set_push_device_formats`, which V1's migration creates. X5 adds no fixture
  handler for it (on X5's branch the contract replay has no function to run; the app's PGRST202 path is what the
  sweep sees); after the merge it is listed under follow-ups.
- V1 may extend the pruning tests in `i18n/tests/build.test.mjs` and, if its pack needs it, `i18n/tools/lib/prune.mjs`
  (TRAINS wave 0.1: "V1 extends the pruning battery if it needs them"); no other Train 1 package touches them.
- V1's golden `push_render` rows (recorded before the change) and V2's test that each catalogue text equals the
  server's English go in new files of the package's choosing, named in its report.
- W1: the invite messages' quotes of the client app's button and tab have no keys to point to until K1 (Train 3). W1
  gives each quote its own key with today's English (rule 4) and lists them in its report; K1 also owns those keys in
  W1's catalogue and turns each into a `{@key}` reference to its own label.
- X1 also owns the owner centre's five `plainError` calls in both apps (at the train base
  `components/owner/parts.tsx:69` and `:200`, `lib/owner.ts:30`, `:494` and `:498`): each becomes `inEnglish(() =>
  plainError(...))`, so the owner centre's refusals stay English once `plainError` is translated, and `:200`'s
  comparison compares English with English (decision 19; M03e's `inEnglish`). Only those call lines and the import
  change.
- An extraction package whose `assembled` sentence moves pixels on a screen whose words stay the same lists a `pixels`
  entry for that screen too (DESIGN 12.1 since M03e).
- W1's first outputs of `build.mjs --site --store --native` are `site/src/i/l/en.json`, `site/src/i/l/index.json` and
  both apps' `config/locales/en.json`; `store/listings/en.json` and `store/whats-new/en.txt` stay as they are (W1's
  Not), and `--check` reproduces them.

### Train 1 packages and reviews

| Package | Handover | Report | Review |
|---|---|---|---|
| X1 shared blocks, account, holds, app errors | 5308ee6 | 713985b | one blocking finding (the owner centre's blocks kept in English, against Train 0's "Kept" note), fixed by following the note; second review: merge |
| X2 legal chrome and short texts | d15b077 | a44f7b6 | merge on first review |
| X3 chat and calls | 988ec76 | bd06c18 | one blocking finding (the call screen's menu given a translated name), fixed; second review: merge |
| X4 reels, stories, comments, reports | c894079 | cc4dabb | merge on first review |
| X5 notifications, notices, food, calendar link | e52a37e | c8d522b | its own findings fixed in two rounds; the two left need lines outside its list (sent to M1a); third review: its code needs no change |
| V1 push words and the calendar feed | eaa7819 | ac8c236 | merge on first review |
| V2 emails and content by key | c52433d | 3a49a61 | merge on first review |
| W1 web shell, invite page, store, permissions | fdbbb25 | 586250e | three blocking findings, each needing lines outside its list (below); sent back with them, it applied them as its own commit; third review: merge |

Every review found the changed files inside the package's Owns list (with this section's decisions), except W1's
`i18n/en/shared/offline.json` (accepted below). No file is changed by two packages.

### Merge

- `worldwide-merge-1` from the train base 0a1b2ad: X1, X2, X3, X4, X5, V1 and V2 (each at its report commit) merged
  with `--no-ff` in that order (5b1c8ee, c882a4a, 71b833f, a851ac9, dd834b1, c750e4a, cc7c35e), with no conflict.
  On the merged tree both apps' `npm run i18n` and `npx tsc --noEmit` pass, and `check.mjs` reads 1,361 English
  messages with no error or warning.
- W1 (586250e) merged with `--no-ff` as 0ecb410, with no conflict. `check.mjs` reads 1,409 English messages with no
  error or warning; `check.mjs --twins` lists 148 files with none differing (five more identical files wait for the
  merge step's `--write`); `build.mjs --site --store --native --check` passes. M1a and M1b start from the commit that
  adds the section below and merge before the merge step.

### W1: lines given and decisions

- W1 is given the lines of "The patch" at the end of its report (`docs/worldwide/reports/w1.md` on `worldwide-w1`,
  against e1007c9): `i18n/tools/lib/sources.mjs` and `i18n/tools/lib/app.mjs` (a language is listed for an app only
  when it has translations of that app's own keys, so the `af` and `ar` site seeds list no language in the apps'
  harness builds), `i18n/tools/lib/checks.mjs` (`DIGIT_ALLOW` gains Appendix C's "30 days" and the store
  descriptions' numbers), `i18n/README.md` (the `--site`, `--store`, `--native` row), `site/build.mjs` (the
  `VOLTRIX_SITE` object carries `aliases`; the licence loop copies the two Noto licences to `fonts/`) and
  `site/tests/invite-smoke.test.mjs` (the pinned key list), with the lines of its own files that depend on them. W1
  applies them as its own commit, runs every check of its spec with the gate, and reports.
- `i18n/en/shared/offline.json` (the offline page's three messages, which `offline.web.ts` posts) is W1's: none of
  W1's own namespaces reaches the app bundles.

### Differences from DESIGN.md, kept

- W1: a language Google Play has no listing language for gets no Play listing (DESIGN Appendix C says "or the language
  code itself"): Play refuses a code it does not know, and the whole upload would fail. Before REL-4, check
  `PLAY_LANGUAGES` and the listing calls (`GET` the edit's listings, `PATCH` a language Play has, `PUT` a new one)
  against the real Play API (W1's tests use a fake Play).
- X2: a Terms version's date shows the weekday in English ("Version Tuesday 13 October 2026", listed in `x2.json`):
  of the contract's date styles only `full` has a year. A `yMMMMd` style in the i18n contract would bring back today's
  English; FZ-g decides whether it is worth a contract change.
- X1: the owner centre follows Train 0's "Kept" note: the shared blocks' own words there (a sheet's close label,
  "(optional)", the skeleton's spoken "Loading") are in the app language, and a `Text` inside `LtrOnly` lays out left
  to right. Its data stay English (decision 19; the Home numbers go to M1b).
- X1, beside the entry above: on a phone, a dialog opened from the owner centre (`lib/confirm.ts:13`) shows its Cancel
  button in the app language, like the other blocks' own words. Owner-centre callers do not wrap `confirm()` in
  `inEnglish()`.
- X1 and X5: some times reach messages as text arguments, formatted by `time24()` or `minutesSeconds()`. These are the
  hold screen's `shared.hold.suspended.until` and `maintenance.back` (`components/hold-screen.tsx:128,149-153`), the
  email code's wait `shared.account.code.askAgainIn` (`components/email-code.tsx:308`), and the quiet-hours lines
  `shared.notify.quiet.line`, `quiet.fromSpoken` and `quiet.untilSpoken` (`lib/push-rules.ts:130-141`). The contract
  (`i18n/core/types.ts:36`) has no time style that writes `time24()`'s 'midnight' (`format.app.time.midnight`), and no
  timer part. FZ-g decides whether that contract change is worth making. If it is made, the conductor switches these
  calls, because no Train 2 or 3 package owns the identical files. Until then, a language that inflects after a
  preposition uses a label form in its style guide.
- X5 and V1, beside the X2 entry above. X5: in Messages from Voltrix, the warning day and the end of free access
  (`i18n/en/shared/notices.json:193,268`) use `full`, so they show the English weekday too ('Wednesday 25 November
  2026'). V1: `server.push` `series.new.*`, `series.moved.*`, `sessions.new.*` and `sessions.cancelled.*`
  (`push.json:72-79`) use `{first, date, dayMonthShort}`, which never shows a year (`i18n/core/format/index.ts:38`),
  while today's `push_day()` adds the year when the day is in another year (`round4_notifications.sql:220-230`). Today's
  look keeps the database's words, and so the year. Every other look loses the year from the day V1 deploys, including
  English readers with a 12-hour phone or a region other than ZA. FZ-g decides both styles before REL-4. If the change
  is made: add a DateStyle `dayMonthShortOrYear` in `i18n/core/types.ts:7-9` and `message.ts:47`; map it to
  `['dayMonthShort', 'dayMonthShortYear']` in `format/index.ts` DATE_KEYS (fallback 'd MMM y'); add
  `dates.dayMonthShortYear` = `best('yMMMd')` and its pseudo fallback in `i18n/tools/cldr.mjs` (next to `:658` and
  `:883`); regenerate `i18n/data/cldr` and add golden rows. Then FZ-a switches the eight keys and updates their notes.
  The English in today's look does not change.
- X2: `legal.chrome.part.sections` takes the section numbers as `ltr` arguments, written the way the English document
  numbers its sections (Latin digits, like the part's letter), not as number arguments in the reader's digits (DESIGN
  4.4). The numbers point into the English document. FZ-a keeps them `ltr`: number arguments would also need
  `legal-document.tsx:470-471`, which no later package owns.
- X2 kept 5 `i18n-ignore` lines in `apps/*/src/components/privacy-policy.tsx:49-54,63,152`: the website's English
  document names and 'Our other documents'. They stay because `site/tests/legal.test.mjs:87-140`, which no package owns,
  reads them from the component. The apps pass their own words. The lines could go only if that test read
  `englishDocs()` instead.
- X3: three screen-reader labels take a translated message as a text argument, against DESIGN 1.9 and 10.2.
  `shared.chat.line.spoken` and `line.spokenCallBack` take `{line}`, the call line as shown (`chat/[id].tsx:813-816`).
  `shared.chat.list.row` takes `{preview}`, the last message as the row shows it, which may be the app's own call line
  or its 'Say hi', photo or reel words (`chat-list.tsx:144`). Each is a list that a screen reader reads item by item,
  each item is the whole message shown beside it, and nothing has to agree with it. Codes would copy every call-line and
  preview select into these labels. `list.row` already selects on who. `voltrix/no-concat-text` cannot see these,
  because the value goes through a variable.
- X3: the Chats list recognises a shared reel by `my_chats.last_body = '🎬 Reel'` (`isReelPreview`,
  `apps/*/src/lib/stand-ins.ts:40-42`), not by `shared_reel` (DESIGN 7.8), because `my_chats` returns no such column and
  no Release C migration adds one. So a text typed as exactly '🎬 Reel' shows the app's reel words in the person's
  language. This ends when a later migration adds `last_shared_reel` (or the message kind) to `my_chats`; then
  `previewOf()` reads that column and `isReelPreview()` goes.
- X4: a person with no name gets the initials of the words shown for them: 'VM' in English as before, and in a
  translation the initials of that language's 'Voltrix member' ('[Ɱ' in en-XA). The likers list passes the raw name and
  so draws Avatar's 'V', as at the base. If FZ-s or a translation review finds these initials odd, X4's identical files
  can pass the raw name instead, which changes 'VM' to 'V' in English (`comments-sheet.tsx:638,655`,
  `reel-card.tsx:23,38`, `reel-view.tsx:73,141`, `stories-row.tsx:82`, `share-sheet.tsx:211-222`).
- X4 reading, kept: a count standing alone beside an icon is `compactCount(n)` = `fmt().number(n, 'compact')`, with no
  message (`reel-view.tsx:119,125`). `{n, number, compact}` with `"n": "compact"` is for counts inside a sentence (C7
  and K5's stories pill). The reel's counts are not spoken, as at the base (`reel-view.tsx:180`).
- X5: MacroBar draws the number and the gram unit in two Texts (`components/day-summary.tsx:139-146`), so the number
  always comes first, against CLDR in a language like sw ('gramu 77'). A translation can spell the unit
  (`shared.food.macro.unit`, `macro.ofTarget`). The fix needs unit parts in `i18n/core` and a MacroBar that draws them:
  a cf package, only if a language's screenshot review or REL-1 asks for it. The English does not change.
- V2: the emails' plain-text button line is `server.email.link.line` '{label}: {url}', and it takes the translated
  button words as a text argument (`supabase/functions/send-email/handler.ts:497-500`; DESIGN 1.9 refuses a `t()` result
  as an argument). It is a label form: the label stands alone before the colon, and nothing agrees with it, as with X3's
  screen-reader lists. It is kept instead of turning one key into six. If a translation review finds a language where it
  does not work, the fix is one `<kind>.buttonLine` message per kind quoting `{@server.email.<kind>.button}`.
  `send-email` has no later owner, so that would be a cf package.
- V2: in Release C the client app shows built-in exercises in its plan and live workout by their stored English name,
  because its plan reads (`my_plan_workout_v2`, `20261009143721_block_keeps_coaching_and_weight_units.sql:107-121`)
  carry no `exercises.key`. K2 uses `exerciseName(row)` only where a row has a key, and never matches by name (DESIGN
  7.7). Adding the key needs a new `_v2` read in a migration outside Release C's four files: a follow-up after Release C
  that REL-1's release report names.

### Sent to M1a and M1b

- M1a (the gate and the harness): the `ar-XB` bidi check takes a message's own words that a fixture also stores
  (Messages from Voltrix) for a typed value (X5, 9 screens), with a `chat-list-reel` state so the Chats list's reel
  preview is swept; food rows join the food's name and brand with the servings message (X5, 15 screens; the lines are
  lent from C3 and K4); the readiness wait misses loading views labelled in another language, X5's calendar link page
  among them, and a reel's spinner, and the `rtl` suite's call case does not wait for its screen (X1, X4, X5, and W1's
  flake); `contract.mjs`'s KNOWN entries for `accept_terms`, `my_account_status`, `start_call`, `update_call` and
  `report_content` (X1, X2, X3; `report_content`, which no reader raised, is decided here: the base handler answers
  fields the database does not); the English diff's failure detail hiding an unlisted change behind a listed one (X1).
- M1b (app fixes): the owner Home's numbers and badges (X1); the link dialogs shown before the language is active (X1);
  the Terms gate's language marks (X2); the legal header's `pixels` entry and `site/lib/legal.mjs`'s comment (X2); one
  copy of the refusal lookup and the stand-in check (X3, X4); a food with no name stored in the client's language (X5);
  a reworded health question showing the old translation (V2).
- Not taken: running `scripts/tests/web-app.test.mjs` in the gate on the harness's web export (W1's report, For the
  conductor 13). W1's spec ran it, and no later package owns `sw.js` or `offline.web.ts`.

### Follow-ups

Each bullet names the packages it is for. Where one differs from a spec in PLAN.md (C4 and K3's `leadLabel`, C3 and K4's
`healthQuestion`), the bullet wins.

- C2, C3, C4, C5, C6, C7, K1, K2, K3, K4 (loading placeholders): when you put a placeholder's
  `accessibilityLabel="Loading"` into a catalogue, also give that view `testID="loading"`. `e2e/lib/browser.mjs` counts
  that test id (M1a); without it, the readiness wait misses the placeholder outside `en`. C2: coach
  `(tabs)/index.tsx:764`. C3: coach `components/client-overview.tsx:928` and `client-progress.tsx:148`. C4: coach
  `sessions/[id].tsx:971`. C5: coach `earnings.tsx:270`. C6: coach `components/give-program-sheet.tsx:526`. C7: coach
  `settings/privacy.tsx:24`. K1: client `src/app/_layout.tsx:124`, in place of the unused `testID="app-starting"`. K2:
  client `workouts/[id].tsx:169`, `workouts/live.tsx:808` and `workouts/log/[id].tsx:215`. K3: client `book.tsx:501`,
  `trainers/[id].tsx:196`, `trainers/index.tsx:257` and `components/trainer-week.tsx:434`. K4: client `habits.tsx:438`,
  `health.tsx:127`, `progress/check-in.tsx:328` and `progress/photos.tsx:251`, in place of the unused
  `photos-today-loading`.
- C1 and K1 (`(auth)/sign-in.tsx`, `(auth)/sign-up.tsx`): `plainError()` now returns the person's language, so comparing
  its result with an exported English constant fails in every other language. C1: replace `text === SUSPENDED` in coach
  `sign-in.tsx:53,56` with `isWords(text, SUSPENDED)` or a comparison of `errorKey(error)` (`lib/errors.ts`), and do the
  same for `CANT_MAKE_ACCOUNT` (`sign-up.tsx:92`) and `NO_MORE_FREE_DAYS` (`components/subscribe-view.tsx:99`). C1 also
  moves the English of `lib/save-error.ts` (`PLAN_NOT_ACTIVE` at `:9`, and `:15`, `:16`, `:45`) into its catalogue,
  built with `words(COACH_NOT_ACTIVE)` for the store build, and makes `addFailure` (`:56`) compare a key or a flag, not
  words. Each of these gets the unit test of extraction step 4. K1: do the same at client `sign-in.tsx:57,60` and
  `sign-up.tsx:92`.
- C3 (`lib/progress.ts:220-231`): `replyErrorMessage` returns the database's raw sentence or its own English. Send it
  through `plainError(error, <fallback from your catalogue>)`, so that DESIGN 7.9's lookup gives the 22023 and 42501
  sentences by key. Add the unit test of extraction step 4.
- C1 (coach `components/app-lock.tsx:26-62`), K1 (client `components/app-lock.tsx:26-66`), C7 (coach
  `components/settings-parts.tsx:355-385`, BiometricRow) and K5 (client `settings-parts.tsx:318-348`): call
  `biometricKind()` instead of `biometricName()` (`lib/biometrics.ts`). Write each sentence ('Unlock with …', 'Turn on …
  for Voltrix', '… didn't work, so it is still off.', 'Use … to open Voltrix.') as one message in your own catalogue,
  with `{kind, select, faceId {Face ID} touchId {Touch ID} face {…} fingerprint {…} other {…}}` and the argument
  declared `code` (DESIGN 1.9). The lock screen's default 'Face ID or fingerprint' becomes the case for a null kind, or
  a key of its own.
- Conductor, at Train 3's merge step (after C1, C3, C7, K1, K4 and K5 have merged): remove the helpers nothing calls any
  more. These are `biometricName()` (`src/lib/biometrics.ts:24-41`, both apps) with the keys
  `shared.account.biometrics.faceUnlock`, `.fingerprint` and `.other` (`i18n/en/shared/account.json:259-273`), and
  `FOOD_CREDIT`, `readCredit()` and its `onLanguageChange` listener (`src/lib/food.ts:332-341`, both apps). No Train 2
  or 3 package owns these files.
- C7 and K5 (`settings/help.tsx:20-57`, both apps): show the four document names with `readerTitle('terms' | 'health' |
  'community' | 'privacy')` from `@/components/legal/legal-reader` (X2's `legal.chrome.doc.*`). Do not use
  `legalDoc(id).title`, which stays the English document's title, or the literal 'Privacy Policy' (`:44`). Move the
  private-testing line (`:57`) into your own catalogue with today's English (`legal.chrome.contactSoon` has the same
  sentence).
- C2 (coach `src/app/(app)/_layout.tsx`) and K1 (client `src/app/(app)/_layout.tsx`): header titles that name another
  page. Coach `:99` 'Privacy Policy' and `:131` 'Community Rules', and client `:104` 'Community Rules': use
  `readerTitle('privacy' | 'community')`, or drop the option, since the pages set their own title. Coach `:86`
  'Settings' and `:88` 'Notifications', and client `:67` and `:69`: make them keys whose text is
  `{@shared.notify.label.settings}` and `{@shared.notify.label.notifications}`, or use those shared keys directly, so
  that X5's sentences quoting these titles always match them.
- FZ-a (`i18n/en/shared/notify.json:223-237,485`): the notes of `label.settings`, `ask.where` and `reminder.off` call
  Settings a tab, but it is a page opened from Home's settings button. The `fit` of `label.settings` is a page title. No
  English changes.
- FZ-a (`i18n/en/shared/notify.json:379-387`): change `messageText.off` to 'Shows “{@server.push.chat.newMessage}”
  instead' and delete `messageText.placeholder`, so the quoted words are always the push's own words (V1's
  `server.push`). The English does not change. `node i18n/tools/check.mjs` must resolve the reference across namespaces.
- C1 (`components/subscribe-view.tsx:5,65`): Subscribe's six lines are short legal texts (DESIGN 8.2), not
  `coach/start.json` keys. Call `useShortTexts()` from `@/components/legal/legal-document`. Before filtering by `when`,
  give each `SUBSCRIPTION_LINES` entry its key by index: `legal.short.subscription.` + trialStart, freeUntilPayments,
  noAutomaticCharge, cancel, noCommission, agreePartB (the order of `scripts/legal/lib/short.mjs:23`). Show
  `short.pick(t(key), line.text)`, with `{...short.lang}` on each line and `short.head` above the list, as
  `terms-gate.tsx` does.
- C7 and K5 (`stories/[author].tsx`: coach `:223-334`, client `:227-346`). Make the likes pill one plural message,
  `{count, plural, one {{count, number, compact} like} other {{count, number, compact} likes}}` with `"count":
  "compact"`; its English stays byte for byte. Make the spoken 'See who liked your story, N likes' one plural with
  `{count, number}`, and list the change if grouping changes its English. 'See likes', 'No likes yet', 'Your story',
  'Like story', 'Unlike story' and 'More options' become keys. For 'Story from ${name}' (coach `:240`, client `:246`)
  and the header (coach `:289`, client `:301`), select on who, as X4's `whoOf` does, with a whole no-name sentence.
  Never put `authorName()`'s 'Voltrix member' inside a sentence (DESIGN 1.9, 7.8).
- C7 and K5 (`reel/[id].tsx`, `lib/posts.ts`): give keys to the reel page's 'Reel' header and 'Close' label (coach
  `:120,127`, client `:131,138`). Rebuild `timeAgo` (coach `lib/posts.ts:69-76`, client `:68-75`) on `fmt()`, keeping
  its signature `timeAgo(iso, now?)` and giving the same output in both apps, because X4's identical files call it
  (`comments-sheet.tsx:645`, `likers-sheet.tsx:79`, `reel-view.tsx:147`). Keep `authorName()` English and unchanged:
  `comments-sheet.tsx:346` and `post-menu.tsx:66` pass it to the owner centre's English sheets (decision 19). Only the
  stories page's own call moves to a key.
- K3 (`trainers/[id].tsx:235,421`, `lib/trainers.ts:142-144`): pass `PersonMenu` the name as the server sent it,
  `trainer.full_name || trainer.business_name || ''`, never `displayName()`'s English 'Trainer', which the menu reads as
  a real name ('Report Trainer' in every language). Note that the sheet title is then empty for a trainer with no name
  (`report-sheet.tsx:352-357`). Give the 'Trainer' fallback a key where it shows on its own.
- C6 and K2 (workout videos). C6: give keys to 'Workout video' and 'Demo video' as passed to the viewer (coach
  `workouts/[id].tsx:386,544`) and to the Videos sheet's words (`components/workout-video.tsx:115-155,182`). Throw
  `lib/workout-videos.ts:157`'s `VideoError` with translated text, because `plainError` in `video-viewer.tsx` shows an
  app error's message as it is. Make the Videos-sheet row fit a long exercise name at 360 px without cutting it, and add
  a `programs` state with a long exercise name. K2: give keys to the titles passed to `PlanVideo`
  (`exercise-card.tsx:210`, `workouts/[id].tsx:215,343`) and to `lib/workout-videos.ts:15`'s error, thrown with
  translated text. Show exercise names through `exerciseName(row)`.
- C6 (coach `workouts/[id].tsx:86`, `lib/templates.ts:85`) and K2 (client `workouts/[id].tsx:293`,
  `components/exercise-card.tsx:50`): when the 'sets × reps' line becomes one message (with M03d's note, fourth merge
  step), pass reps that are only a number or a range (`plannedReps`' pattern, `lib/active-workout.ts:251-256`) as number
  arguments (`{reps, number}` or `{from, number}–{to, number}`), so they show in the reader's digits. Pass any other
  reps text as stored. Never write native digits into `reps`: the client parses it with ASCII digits.
- C6 (`lib/templates.ts:67-72`, harness `programs`): `startFromTemplate` calls `use_voltrix_template_v2` with `{
  p_template, p_name, p_program, p_texts: templateTexts(slug) }`, and `use_voltrix_template` on PGRST202 (DESIGN 15.4).
  `e2e/fixtures/coach-programs.mjs` answers `use_voltrix_template_v2` (one handler across fixtures, rule 9) and lists
  calls with and without `p_texts` in its `contract` export. They must compare without a new KNOWN entry: use a template
  row the database accepts. The KNOWN entry for `use_voltrix_template` (`e2e/tools/contract.mjs:1571`) stays unless your
  rows make it go away; then remove only that entry.
- C5 and C6 (exercise keys): C6 adds `key` to `EXERCISE_COLUMNS` (coach `lib/workouts.ts:39`) and to the embedded
  `exercises(...)` of `WORKOUT_EXERCISE_COLUMNS` (`:80`). C5 (the exercise library, `exercises/index.tsx:52`, sorted by
  the name shown) and C6 (workouts and programs) show names with `exerciseName({ name, key })`. C6's template pages show
  a template's exercises with `templateExerciseName(name)`, and the template's names, notes and word reps from
  `content.templates.<slug>.*` or `templateTexts(slug)`, by position.
- C3 (`lib/client-health.ts:9-15`, `clients/[id]/health.tsx`) and K4 (`lib/my-health.ts:10-19`, `health.tsx`): call
  `healthQuestion(q.key, q.question)`, the shipped signature, with the server's English for the form's version as the
  fallback. After M1b, the translation shows only when its English equals that fallback. When `english` is true, render
  the text with `langProps('en')` under the translated line of DESIGN 7.7. K4 saves with `save_health_form_v2(...,
  p_locale: healthLocale())` and calls `save_health_form` on PGRST202.
- C3 (coach `components/client-nutrition.tsx:542,545,548`) and K4 (client `(tabs)/nutrition.tsx:377,378,387`,
  `nutrition/search.tsx:90`): make each diary row's spoken label and its subtitle one message of your catalogue, kind
  `assembled` (rule 8). The label is name, amount and kcal. The subtitle is brand · amount, with a variant for no brand,
  and may wrap to two lines as X5's `shared.food.row.subtitle` does. Pass the amount as a `unitText()` result, or as
  `{amount, number}` with the unit as a `code` (g, ml, serving). Never pass `formatAmount()`'s servings message (DESIGN
  1.9). Draw every stored food name through `foodName()` (`lib/food.ts`, added by M1b), as plan meals use `mealName()`;
  K4's search prefill is empty when `foodName()` maps the name. M1a's `isolate()` on these lines goes once each line is
  one message.
- C3 (coach `nutrition/check.tsx:97`) and K4 (client `nutrition/search.tsx:207`): replace `{FOOD_CREDIT}. South African
  products show first.` with one message of your catalogue, read at render, that quotes the credit by reference
  (`{@shared.food.credit}. …`). Its second sentence follows the format region (DESIGN 4.10), not South Africa: for
  example 'Products from your region show first.', or a label form with `fmt().regionName(region)`. List the English
  change, and stop importing `FOOD_CREDIT`.
- C3 (`components/client-nutrition.tsx:62`): a new plan's four prefilled meal names are the trainer's own editable words
  in the trainer's language, saved and shown as typed (DESIGN 7.7). Keep the prefill translated, and say so in your
  report. Do not save them as 'Meal N' or with `inEnglish()`.
- C4 (coach `lib/reminders.ts:33-37`) and K3 (client `lib/reminders.ts:33`): build `leadLabel` on `unitText(n, 'minute'
  | 'hour' | 'day')` (a CLDR duration, which handles plurals), not on a catalogue plural as PLAN's 'Also' says. X5's
  `shared.notify.row.lead`, `row.onLead`, `reminder.on` and `reminder.web` take its result as the text argument
  `{lead}`, and a `t()` result there breaks DESIGN 1.9. Keep today's English, or list the change ('1 hour' becomes '1
  hr' in the short width).
- K4 (`lib/nutrition.ts:28,46,53,66,72`): the diary functions throw Errors with English words, which `plainError()`
  shows as they are. So the food sheet's own `shared.food.sheet.saveFailed` and `removeFailed` never show. Throw errors
  without user-facing words (a code), so that the sheet's fallback shows. Use `shared.food.sheet.enterAmount` for the
  amount case, or throw words from your own catalogue, and list any English change.
- O1 (`components/announcement-banner.tsx:42,70`, both apps): with the `current_announcements_v2` call, pass each row's
  language column to `AnnouncementCard` as `lang` ('en' for v1 rows), so a translated title and body carry their own
  language (DESIGN 7.6). The card already takes `lang` (`:78-96`).
- C1 to C7 and K1 to K5 (`i18n/tools/provenance.mjs`): a text whose numbers became `{n, number}` or plural arguments
  (DESIGN 4.4) does not match the base's literal digits, so it shows as 'neither'. List it in your english-changes file
  with screen "", as X1 to X5 did.
- FZ-s and FX-a (`Notice` in `components/ui.tsx:807-863,1799-1815`): a Notice's action button does not shrink, and it
  moves under the words only when `fontScale > 1.15`. FZ-s lists in `defects.md` each Notice with an action whose words
  are squeezed, or whose row runs off the screen, in en-XA at 360 px. FX-a puts the action under the words when it does
  not fit beside them, then removes the workaround at `report-sheet.tsx:189-190` (`flexWrap: 'wrap'` and its comment)
  and lists the pixels entries for the screens that change.
- FZ-g (`i18n/en/content/templates.json:4-6,14-19,42-43`): the workout names repeat their template's name ('Foundations
  A', 'Strength Base A, heavy', 'Glutes and Legs 2') instead of quoting `content.templates.<slug>.name`, and their text
  must equal the stored English, so FZ-a only adds notes. List Foundations, Strength Base and Glutes and Legs as
  glossary terms, naming those workout keys where they show, so that each translation writes the template name the same
  way in the workouts.
- K1 (W1's catalogue, `i18n/en/site/invite.json`): the quote keys are `site.invite.quote.inviteCode` ("I have an invite
  code") and `site.invite.quote.home` ("Home"), `translate: false`, quoted by `site.invite.openNote` and
  `site.invite.iosNote`. Turn each into a `{@key}` reference to the client app's own button and tab label, as Decisions
  for Train 1 says.
- C1 to C7 and K1 to K5 (`store/claims.md`): `node store/check.mjs`, which the gate runs, checks that each proof file
  still has the words a claim's note quotes in parentheses (for example client `book.tsx` ("Uses your pack · ") and
  `health.tsx` ("Saved. Your trainers can see it.")). A package that moves such words into its catalogue changes that
  row's quoted words to the key the file now names (a `t('…')` call keeps the key in the file), and only that row; no
  package owns the rest of `store/claims.md`.
- C2 (coach `src/lib/chat-live.tsx:229-235`) and K5 (the client's copy): `ring()` can push a second `/call` screen for a
  call that is already on screen, when the first screen was opened by its address and `currentCall()` is not set yet
  (M1a's report, For the conductor 3; seen in the coach's `rtl` call case in one run of three, which now waits for the
  visible screen). One call has one screen: `ring()` recognises the call on screen by its id. Add a unit test, or a
  harness state that opens a call by its address and then rings it. K5 checks the client's copy, which did not show the
  race.

### Notes for the freeze and the release

- Freeze question for FZ-g and FZ-a: on an English 12-hour clock, a `{x, time, short}` argument inside a message writes
  00:00 as '12:00 AM', where `lib/format.ts` `time24()` writes 'midnight' (DECISIONS.md:61). Today this shows in X3's
  screen-reader labels (`shared.chat.line.spoken`, `line.spokenCallBack`, `bubble.*`, noted in `x3.json:71`) and in any
  other message with a time argument. If FZ-g decides that 'midnight' covers these, the conductor makes the message time
  formatter say `format.app.time.midnight` at 00:00 on an English h12 clock before FZ-lock.
- Under the V1 row. The report's sentence on `fit` (`docs/worldwide/reports/v1.md:88`) is wrong: the `server.push`
  `title.*` keys are `row`, the messages and the subtitle key `chat.newMessages` are `body`, and no key is `header`. The
  catalogue stands. `server.push` has 96 keys (no-name sentences and stand-in titles have keys of their own) against
  PLAN's 69 strings, and `server.calendar` has 6 keys and 7 texts against PLAN's 9, because the HTTP error texts stay
  English (DESIGN 7.4). There is no `english-changes/v1.json`, because no English changed. The golden files are
  `supabase/tests/golden/push-render-scenario.sql`, `push-render.mjs`, `push-render.json` (recorded before the change,
  35515c3) and `push-render-i18n.json`. A later change to `push_render()` re-records them with `node
  supabase/tests/golden/push-render.mjs` (and `--i18n`), and `--check` compares.
- FZ-s: `shared.account.code.sending` ('Sending a new code…', `components/email-code.tsx:302`) is not swept: it shows
  only while a request is out, and the harness records a screen only when nothing is in flight
  (`e2e/lib/browser.mjs:138-139`). Mark it 'used off screen' at that place in `docs/worldwide/freeze/unused.md`, not
  'unused'.
- FZ-s and REL-1 (full sweeps in shards): size the workers so that pages are ready before the 20 s recording moment.
  Under load, chat-photo was ready at 21.6 to 22.5 s and failed the determinism check
  (`docs/worldwide/reports/x3.md:204-207`, and once in X5's). Before treating a determinism failure as a defect, rerun
  the failing state alone.
- REL-1: no harness state or test reaches X2's `legalShort` summary display or `TermsPayload` `shown: 'summary'` while
  no `i18n/status/<l>.json` sets `legalShort: summary`. If any visible language sets it at release, sweep the
  `legal-gate*`, `legal-post-rules` and `legal-reader-*` states in that language before REL-4. Check that accepting
  sends `p_terms.shown` 'summary', and 'english' after Show the English.
- REL-1 and REL-4: no language other than English is visible yet, so the functions have been tested only with packs
  built inside the tests (`send-push/localize.test.ts:42-47`, `send-email/handler.test.ts:544-575`). Once a language is
  visible, build with `node i18n/tools/build.mjs --functions`. Then render the cases of
  `supabase/tests/golden/push-render-i18n.json`, one `calendar_feed_v2` answer and each email kind (code, link, both,
  change of address) from the real packs of one right-to-left and one left-to-right language. Check that nothing falls
  back to English for a key the pack has and nothing throws, and say so in the release report. REL-4's watch of the
  first push notifications and calendar refreshes includes one person in that language. The Send Email Hook stays off
  until Ryan turns it on (Needs Ryan 3).
- REL-2 (`supabase/RELEASE-C-DEPLOY.md`): keep PLAN's order: the migrations, then `node i18n/tools/build.mjs
  --functions` (`_shared/i18n/` is generated and not in git), then send-push, calendar-feed and send-email. The
  read-only preflight also checks file 3's guards: `md5(prosrc)` of `public.use_voltrix_template(uuid,text,uuid)` on
  live equals 'c062770ae04d9d73b5feec0f286929a4', and `exercises.key` does not exist yet
  (`20261203120000_release_c_content.sql:90-96`). The roll-back lines can say that either order of database and
  functions is safe: an older send-push sends `data` and ignores `i18n`, a newer one keeps `data` when `i18n` is
  missing, and calendar-feed falls back to `calendar_feed()` on PGRST202.
- FZ-lock: entries in english-changes files may have app "server" and screen "" (V2's `v2.json`). `ENGLISH-CHANGES.md`
  lists them under the emails (send-email), not under an app screen. The current tools need no change:
  `e2e/lib/english.mjs` matches entries by app and screen, so these never match a screen.

### For the merge step

- Train 1 merge step (after W1, M1a and M1b): `node i18n/tools/check.mjs --twins --write` must add
  `src/components/not-available.tsx` and `src/lib/error-lookup.ts` (X1), `src/lib/stand-ins.ts` (X3) and
  `src/lib/content.ts` (V2), and `src/i18n/offline.web.ts` (W1, its report's For the conductor 6). Files under `tests/`
  are outside `twins.json` (`i18n/tools/lib/twins.mjs:5`), so X3's and X5's identical tests are not listed. Before Train
  2 starts, check the list again (PLAN.md:971-972).
- Train 1 merge step: `node i18n/tools/literals.mjs --write` lowers X3's and X5's files to 0 in both apps (the baseline
  still has their old counts, for example `call.tsx` 64 and `lib/food.ts` 25). The exceptions are the one `i18n-ignore`
  line each in `lib/call-page.ts`, `lib/food.ts` and `lib/notices.tsx`.
- Train 1 merge step: `node i18n/tools/raises.mjs --write` adds `public.set_push_device_formats` (V1) to the 'Raised by'
  notes of `errors.server.generic` and `errors.server.appSentSomethingUnexpected`, and `public.use_voltrix_template_v2`
  (V2) to `appSentSomethingUnexpected`, with no new key. Then `raises.mjs --check-map` reports nothing pending. M1a does
  not touch `i18n/en/errors/server.json`.
- Closes the follow-up of decision 'X5 and V1': X5's call (`apps/*/src/lib/push.ts:244`) and V1's
  `set_push_device_formats` (`20261203110000_release_c_push_calendar.sql:72-110`) agree on the merged tree, and both
  refusal keys exist. No fixture handler is added: the apps send formats only from builds that can push
  (`push.ts:56-62,239`), never in the web harness, and `contract.mjs` part 1 needs only the function in `schema.json`.
  Confirm in the merge gate (step 4) that `contract.mjs` reports no `set_push_device_formats` problem.

### M1b: lines given

- M1b's build (handover e5e4182, report 1926be7) leaves `npm test` red in both apps:
  `tests/content-seed.test.ts:182-183` (V2's test; no later package owns it) calls `healthQuestion(q.key, 'the server’s
  words')`, which under M1b's rule asserts the old behaviour. M1b is given those two lines in both apps: the fallback
  becomes `q.question` (its report's For the conductor 1).
- M1b is given the row of `src/components/language-list.tsx` (F4's file, identical in both apps: the `Pressable` at
  `:93-103` and the views inside it) and one new case in `e2e/suites/language.mjs` (F4's suite). On the web,
  `langProps(code)` on the row's `Pressable` makes react-native-web give the row that language's direction (M1b found
  the same on the Terms gate's rows, its report's For the conductor 9): in an English page a right-to-left language's
  row lays out right to left, and in `ar-XB` an English row left to right. DESIGN 2.2 asks for the language mark so that
  browsers read each name with the right voice, not for a direction per row. Each row keeps the page's direction and
  alignment (check mark, badge and the start of both names on the same sides as the other rows), and each name keeps its
  language mark. The new case fails on today's code in `en` and in `ar-XB`, and passes after the fix. English screens
  whose pixels change get `pixels` entries in `m1b.json`.
- Not given to M1b: the diary rows that show a stored food name without `foodName()` (its For the conductor 2) stay with
  C3 and K4 (Follow-ups, the food rows bullet), and K4 also gives client `nutrition/scan.tsx:43`'s prefill the same
  treatment as `search.tsx:90`.
- After its fix round (handover 357ee38, report b6157f9; second review: merge, with two minor findings), M1b is also
  given: in both apps' `tests/content-seed.test.ts`, the lines of the 8 health questions' test that assert each
  catalogue entry's English equals the question the database seeds (M1b's rule shows a translation only when the two
  match, and since `:182-183` pass `q.question` nothing checks it); in both apps' `src/components/legal/terms-gate.tsx`,
  `Lang`'s `View` (`:359`), which keeps the page's direction like `CheckRow`, so that `langProps('en')` cannot lay out
  the accept button's wrapper left to right in a right-to-left language.

### M1a and M1b

| Package | Handover | Report | Review |
|---|---|---|---|
| M1a the gate and the harness | 80f144b | 0c20fb7 | built across two container restarts; merge on first review, with three minor notes (below) |
| M1b app fixes | 3ad771d | 29c8c40 | its build left `npm test` red (a V2 test, lines given) and found the language picker's rows taking their language's direction (lines given); fixed; second review: merge with two minors, given and fixed; third review: merge |

Merged into `worldwide-merge-1` with `--no-ff`: M1a as 82b530b and M1b as 88a883a, with no conflict and no file changed
by both. Each review found every changed file inside the package's spec and the lines given here; M1b's
`tests/count-badge.test.ts` (both apps, new) is accepted as the spec's unit case for the badge. `check.mjs` reads 1,409
English messages with no error or warning.

Notes from M1a's and M1b's reports and reviews:

- Conductor, at Train 2's merge follow-up (no Train 2 or 3 package owns these identical files): `testID="loading"` on
  the loading views at `src/app/(app)/chat/[id].tsx:680` (`shared.chat.chat.loading`) and
  `src/components/comments-sheet.tsx:390` (`shared.social.comments.loading`), both apps. Their labels never matched the
  readiness wait's `[aria-label="Loading"]`, so they never held it in any language. The English does not change.
- The English diff can record a reel state while the reel's spinner is still on screen under CPU load (M1a's review:
  client `social-comments-options` at 1280 once; M1b's build: coach `social-share-refused` at 360 once; each passed when
  run again). After `page.clock.pauseAt` the harness waits at most 5 s (`e2e/lib/harness.mjs:114`) and then records. If
  it comes back at a train gate, the conductor makes that settle retry a screen whose reel spinner is in view instead of
  recording it.
- `e2e/fixtures/shared-chat.mjs` `callAnswers({ start: 'busy' })` writes the busy call row but not the chat's call line
  that the database's `finish_call(k.id, 'busy')` inserts (`20261008150000_chat_and_calls.sql:394-396`); the base
  `start_call` now does it. No recorded screen shows that line. For the chat harness's next owner.
- `contract.mjs` keeps 34 KNOWN entries (45 at the train base): `book_series`, `book_slot`, `cancel_my_session`,
  `finish_workout`, `my_plan_workout_v2`, `my_nutrition_plans`, seed values and others. Decisions for Train 1's rule
  goes on in Trains 2 and 3: a package whose fixture makes one of them go away removes that entry, and only that.
- `healthQuestion` and `foodName()` have no caller on a screen yet besides the food sheet: C3 and K4 (Follow-ups, the
  health and food rows bullets). M1a's `isolate()` on the food rows (coach `client-nutrition.tsx:543,549`, client
  `(tabs)/nutrition.tsx:379,388`) goes when C3 and K4 make each line one message; their entries then replace the 36 in
  `m1a.json`.
- Every `View` that carries a language mark now keeps the page's direction on the web (the language picker's rows, the
  Terms gate's check rows and accept button); only the legal document's `LtrOnly` takes its mark's direction. A later
  `View` with `langProps()` needs the same `keepDir`, or react-native-web lays it out in that language's direction.

### Merge step

- On 823f98a, `twins`, `literals --check` and `english --train` (X1 to X5, V1, V2, W1, M1a and M1b) passed. The
  writes are 9b2c90c ("Merge step: regenerate (Train 1, after W1, M1a and M1b)"):
  - the English snapshots of the new and changed screens (345 files);
  - `i18n/twins.json` with the five identical files "For the merge step" names (`not-available.tsx`,
    `error-lookup.ts`, `stand-ins.ts`, `content.ts`, `offline.web.ts`), so it lists every file identical in both
    apps before Train 2 (PLAN.md, Train 1's opening paragraph);
  - the literals baseline lowered for the Train 1 files;
  - `i18n/en/errors/server.json`, whose notes of `generic` and `appSentSomethingUnexpected` name
    `public.set_push_device_formats` (V1) and `public.use_voltrix_template_v2` (V2), with no new key.
  - `build.mjs --site --store --native` changed nothing.

### Train gate

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on 9b2c90c failed its first check, `node --test
  'i18n/tests/**/*.test.*'` (456 of 457 passed). The failing test is `i18n/tests/raises-check.test.mjs:200`, "the
  repository with a later Release C migration of hinted refusals". It imitates a later package with a migration that
  creates `public.set_push_device_formats`, which V1 has since created for real. After the writes named it in two
  notes, the imitation reads as dropping it: `errors.server.appSentSomethingUnexpected: its note drops
  public.set_push_device_formats`. The test is stale, not the tools or the map.
- Sent to M1c (PLAN.md, Train 1), from the commit that adds this entry: the test's later package creates a function no
  migration has. M1c merges into `worldwide-merge-1`, and the train gate runs again.
- Meanwhile the gate's 46 other checks run on 9b2c90c (`--only`, every check but `i18n-tests`); their result is in the
  entry that publishes Train 1.

### M1c

- M1c (handover 727cd2d, report 2188cb7; review: merge on first review, no finding) merged as 2b658e5. Its test's
  later migration now creates `public.later_package_check`, which no migration has. On the commit it started from,
  the test failed at its first `pending` assertion (`raises-check.test.mjs:226`), not at the `problems` one PLAN
  names: `checkMap` counts a function leaving a key's note as pending (`raises.mjs:1360-1368`). The cause and the fix
  are as given. Its own gate (`--strict --workers 2`) passed in 18 min 49 s, and again in the review.
- The train gate (`--train --strict --workers 2`) runs again on the commit that adds this entry. Before M1c, its other
  checks on 9b2c90c had passed up to `coverage` (41 of 46); `english --train` and the four sweep shards had not
  finished.

### Train 1 published

- The train gate (`node scripts/worldwide-gate.mjs --train --strict --workers 2`) passed on 4d870b5, in two runs on
  that commit: every check through `english --train` (30 min 02 s) and the sweep's shards 1 to 3 (22 min 38 s to 22
  min 54 s each) passed in the first, which the conductor's session stopped at its two-hour limit during shard 4;
  shard 4 then passed on its own (`--only sweep-4of4`, 22 min 52 s). `contract.mjs` reports no
  `set_push_device_formats` problem (the last item of "For the merge step"). The whole train gate now runs longer than
  two hours, so the conductor runs it in two parts from Train 2 on: every check but the sweep, then the four shards.
- `worldwide` fast-forwarded from 0a1b2ad to the commit that adds this entry (4d870b5, then this log, docs only).
  Train 1 is complete: X1 to X5, V1, V2, W1, M1a, M1b and M1c.

### Notes for Train 2

- Every bullet above for "C1 to C7" (the provenance rule and `store/claims.md`) or for "C2, C3, C4, C5, C6, C7, ..." (the
  loading placeholders) is for each Train 2 extraction package it covers, as if it named it.
- Every `View` that carries a language mark (`langProps()`, `{...short.lang}`) keeps the page's direction on the web
  with `keepDir` (M1a and M1b notes); only the legal document's `LtrOnly` takes its mark's direction.
- `contract.mjs`'s KNOWN rule of Decisions for Train 1 goes on: a package whose fixture makes one of the 34 entries go
  away removes that entry, and only that, named in its report.
- The English diff compares a screen's pixels unless its words changed or a `pixels` entry names it (M03e): an
  `assembled` sentence that moves pixels on a screen whose words stay the same needs a `pixels` entry too.
- State names are unique across `e2e/screens/coach` (`e2e/lib/harness.mjs:38`). F2a's `routes.mjs` already has `home`,
  `calendar`, `programs`, `settings` and `settings-*`: name your states `<area>-<what>`. Your sweep's `'<area>*'` also
  takes the route states of that name, and C7's `'settings*'` takes pages other packages draw (`settings-booking` and
  `settings-calendar` C4, `settings-prices` C5, `settings-legal` and `settings-privacy-policy` X2, `settings-messages`
  and `settings-notifications` X5, `settings-units` F5): your report names their unaccented texts in `en-XA` as text
  from a file another package owns.

## Train 2. Coach screens

Started 2026-12-09. The train base is the `worldwide` commit that adds this section, right after b17b038 (Train 1
complete: X1 to X5, V1, V2, W1, M1a and M1b). Packages, two at a time: C1, C2, C3, C4, C5, C6, C7, O1, each on
`worldwide-<id>` from the train base, each reading this section, "Notes for Train 2" and every bullet above that names
it (Train 1's "Follow-ups" above all).

### Ownership check

- Two readers expanded every Owns list of PLAN.md's Train 2 to repository paths (206 in all: C1 37, C2 28, C3 25, C4
  29, C5 24, C6 20, C7 29, O1 14). No path is owned by two Train 2 packages or by a Train 3 package. Every app file a
  list names exists at the train base; the rest are files the package creates (catalogues, harness files, new tests,
  O1's migration and test, the english-changes and report files). No C1 to C7 file is in `i18n/twins.json` or
  identical to its client copy; O1's six files are twins and O1 owns both copies of each. `i18n/twins.json` lists
  every file identical in both apps (PLAN.md, Train 1's opening paragraph): Train 1's merge step added the five it
  waited for.
- Every coach file with words on screen has an owner in Trains 0 to 3, or a rule that leaves it out (the owner
  centre). Coach `src/lib/supabase.ts` has no owner; its two error messages are never shown (Follow-ups for Train 3).
- The decisions below settle what the lists leave open.

### Decisions for Train 2

- New unit tests: a package adds the unit tests its spec or a bullet asks for as new files under `apps/coach/tests/`,
  named in its report (C1's sign-in, sign-up, subscribe and save-error comparisons; C2's `ring()`; C3's
  `replyErrorMessage`; `tests/whatsapp-*.test.ts` matches no file at the base and means new files). It changes no
  existing test file except the lines given here. C1 is given the `waNumber` lines of coach
  `tests/phone-whatsapp.test.ts` (`:33-45`), only if its change to `waNumber` (`lib/whatsapp.ts`) changes what they
  assert.
- Face and fingerprint unlock on the web: `src/lib/biometrics.web.ts` (both apps, identical, no owner) has no
  `biometricKind()`, and Metro gives the web that file, so a call of `biometricKind()` would throw on the web: C1's `AppLock`
  on every page, C7's `BiometricRow` on Settings › Account. C1 and C7 are each given the same three lines in both apps' copies,
  byte for byte, right after the file's first comment line, before `biometricName`:

  ```ts
  export async function biometricKind(): Promise<null> {
    return null;
  }
  ```

  followed by one blank line. At the merge the two identical changes meet in one hunk; if git does not take them as
  one, keeping one copy is the conductor's hand edit, logged here. The Train 3 removal of `biometricName()` (Train 1
  Follow-ups) includes the web file's.
- Stand-in words in C4's screens: C4 is given `src/lib/stand-ins.ts` (both apps, identical: the same change in each,
  no other line) for what DESIGN 7.8 asks of `Session` and `Busy`: a recogniser for each stand-in a coach screen
  shows (at the base `series_clashes` writes `Session` as a clash's name, `20261011120000_round3.sql:1020`, read by
  `lib/repeats.ts:63`), and its cases in `tests/stand-ins.test.ts` (both apps). A sentence about a clash with no name
  is its own whole branch (`select` on who), as X3's `whoIs()` sentences are. `Busy` appears only in the calendar feed
  (V1's) at the base; C4 adds nothing for it unless a coach screen shows it.
- Exercise keys (Train 1 Follow-ups, C5 and C6): C6 changes `lib/workouts.ts` as the bullet says, `key` in
  `EXERCISE_COLUMNS` (`:39`), in the `Exercise` type and in `WORKOUT_EXERCISE_COLUMNS`' embedded `exercises(...)`
  (`:76-80`). C5 does not change `lib/workouts.ts`: it calls `exerciseName(row)` with its rows (`ExerciseRow`'s `key`
  is optional, `lib/content.ts:34`), which shows the stored name until C6's columns are merged and the library's own
  name after. C5's fixture rows for built-in exercises carry their `key`; its report names the built-in names it
  shows unaccented in `en-XA` as waiting for C6's columns.
- C1's WhatsApp invite (`lib/whatsapp.ts:151-172`) quotes the client app's "I have an invite code" and "Home" by
  reference to W1's keys, `{@site.invite.quote.inviteCode}` and `{@site.invite.quote.home}` (references resolve when
  the catalogues are compiled, `i18n/tools/lib/compile.mjs:81-92`, across namespaces). K1 turns those two keys into
  references to the client's own labels (Train 1 Follow-ups), and every quote follows.
- `store/claims.md` (Train 1 Follow-ups): C7 changes row `:80`'s quoted words ("Clients only see how far away you
  are", `components/profile-editor.tsx`) to the key the file then names, and only that row. C2 keeps the name
  `NEED_KINDS` (row `:57`) and C7 keeps `APPEARANCE`, `UNITS` and `ACCENTS` (row `:84`), so no other row changes.
- C3 does not touch `docs/worldwide/english-changes/m1a.json`: its own `c3.json` lists the coach food rows' changes
  against the train base, and from then on its entries are the ones that describe those rows (M1a and M1b notes).
- Coach `lib/money.ts:59` (Notes for Train 1) was the hand-made minus of `amount()`; F5 rebuilt it on `fmt().money`
  (`:88-104` at the base). No Train 2 package has it.
- O1's harness: by Decisions for Train 1, O1 may keep its data in one `e2e/fixtures/shared-announcements.mjs` imported
  by both apps' `e2e/screens/<app>/announcements.mjs`. Today's announcement rows are in X5's
  `e2e/fixtures/shared-notify.mjs` and the v1 handler in `e2e/fixtures/base/functions.mjs:685`; O1 changes neither,
  defines `current_announcements_v2` once in its own fixture and lists its calls in that fixture's `contract` export.
  O1 changes each of its twin files the same way in both apps.
- `i18n/twins.json` stays the conductor's (rule 5), as in Train 1.
- `contract.mjs`: two removals that meet in one hunk at the merge are resolved by keeping both, the conductor's only
  other hand edit, logged here.

### For Train 2's merge step

- After the merge, a follow-up package gives `testID="loading"` to the loading views at `src/app/(app)/chat/[id].tsx:680`
  and `src/components/comments-sheet.tsx:390`, both apps (M1a and M1b notes); no Train 2 or 3 package owns them.
- If the English diff records a reel state with its spinner still on screen again, the conductor makes the settle
  wait of `e2e/lib/harness.mjs:114` retry while a reel spinner is in view (M1a and M1b notes).

- From the first reviews (2026-12-17), the conductor's at the merge step, so a second review does not block on
  them: for C6, `e2e/known.json` entries for `programs-workout-sets` and `programs-workout-row-menu` at 360 px in
  en, en-XA and ar-XB (the Sheet title wraps; a DESIGN 6.4 follow-up on `components/sheet.tsx`, not C6's file) and
  leaving `voltrix_templates` names out of `fixtureValues()` in `e2e/checks/bidi.mjs`, as M1a did in Train 1; for C4,
  the two `settings-booking@360` entries to drop, a `day` unit in `UnitId` and `fmt().unit` (core) so `leadLabel`
  can say "1 day", and `ProfileWait` taking a whole-sentence key (`components/settings-parts.tsx`, C7's file); for C2
  and C1, `subscribe-view.tsx` throwing `notYet()` instead of `new Error(NOT_YET)`, after which `NOT_YET` and its
  i18n-ignore go; for C1, the peek bundles' formatters (`apps/coach/src/i18n/runtime.ts`, the conductor's file).
  Each package's own blocking findings stay its own to fix.

### Follow-ups for Train 3

- K5 (client `src/lib/supabase.ts`) is also given coach `src/lib/supabase.ts:42,75`: the two `connectionError()`
  messages ('Network request timed out', 'Network request failed') are never shown (`lib/error-lookup.ts` maps them
  to the offline words), so each gets `// i18n-ignore: <reason>` in both apps, and the literals baseline drops their
  counts at Train 3's merge step.

### Train 2 packages and reviews

| Package | Handover | Report | Review |
|---|---|---|---|
| C3 client records | 60c2fde | 9ecb683 | three blocking findings (the Save as template field stored isolation marks; the same-month week range built a date from a bare day number; messages taking another t() result as a text argument), fixed; second review: merge, with two minor findings (`daysLabel`'s ' · ', `signedUnit`'s text surgery; below) |
| C4 calendar, sessions, booking and reminders | 363deff | e4e13d9 | merge on first review, with five minor findings (below) |
| C2 Home, messages, needs-you, news, requests, the app frame | d25fe53 | 0cc15c6 | one blocking finding (`ring()` deferring a call whose screen was only in the route, so a second call could be missed), fixed in 462bed3; second review: one blocking finding (the web back arrow's spoken label kept an English "back"), fixed in 37afdc9 and d25fe53; third review: merge, with three minor findings (below) |
| C6 programs, workouts and templates | 8ed7b06 | b5903cc | three blocking findings (`repsArgs()` missed "8-12" and "10 reps"; the two sheet-title known entries and the template names in `fixtureValues()`, both decided as the conductor's in f3e13a7), the first fixed; second review: merge, with two minor findings (below) |
| C1 start, sign-in, set-up, subscription and clients | 6b75b9f | 796399f | three blocking findings (the WhatsApp greeting passed as a text argument; the client row's status words passed as an argument; no harness state for the "Message language" view), fixed (c6f1420, 40029d6, 6b75b9f); second review: merge, with two minor findings (below) |
| C5 money and exercises | c59063a | ba8638b | merge on first review, with six minor findings (below) |
| C7 reels, posts, stories, profile and Settings | 1c6f2cb | 83db85c | merge on first review, with four minor findings (below) |
| O1 announcement translations | 9a236c0 | 5a27943 | merge on first review, with two minor findings (below) |

Every review found the changed files inside the package's Owns list (with "Decisions for Train 2"). No file is changed
by two packages, except both apps' `src/lib/biometrics.web.ts`, which C1 and C7 changed to the same bytes, as Decisions
for Train 2 allowed. The minor findings are below: kept, sent to M2a, M2b or M2c, or the merge step's.

### Merge

- `worldwide-merge-2` from the train base 780abc4: C3 (9ecb683), C4 (e4e13d9), C2 (0cc15c6), C6 (b5903cc), C1 (796399f),
  C5 (ba8638b), C7 (83db85c) and O1 (5a27943), each at its report commit, merged with `--no-ff` in that order (f13333a,
  4f818d6, cd4aa28, aa0d6ab, 360f56a, 1bfa8e8, 075744e, c924dff), with no conflict.
- - On c924dff both apps' `npm run i18n` pass (coach 3,033 keys, client 1,136) and `npx tsc --noEmit` passes in both.
  `check.mjs` reads 3,324 English messages with no error or warning; `check.mjs --twins` lists 153 files with none
  differing; `literals.mjs --check` passes. Both apps' `npm test` pass (coach 401, client 280), and so do the i18n tests
  (457), the e2e tests (101, 6 skipped) and the legal tests. Coach `npx expo lint` has 0 errors and 6 warnings, all
  `voltrix/no-literal-text`: `constants/theme.ts:243` (M2b's `i18n-ignore`), `lib/start-rules.ts:53` (M2b's
  `i18n-ignore`, a storage key prefix), and `lib/supabase.ts:32,42,74,75` (Follow-ups).
- `origin/worldwide` at f3e13a7 ("Release C log: conductor decisions after the first reviews", not an ancestor of
  c924dff: Train H's spec and log, the third bullet of "For Train 2's merge step", "After H1's first review" and "For
  Train H's merge step") merged with `--no-ff` as 5de7a4e, with no conflict. It changes only `PLAN.md` and `TRAINS.md`,
  so the checks above hold on 5de7a4e. "Sent to M2a, M2b and M2c" says where each item of "For Train 2's merge step"
  went.
- Decisions for Train 2, the two hand edits: none was needed. C1's and C7's `biometricKind()` lines met as one copy in
  both apps' `src/lib/biometrics.web.ts` (`:1-4`: the comment, `export async function biometricKind(): Promise<null> {`,
  `return null;`, `}`), and the two files are identical (`cmp`). `e2e/tools/contract.mjs` had no conflict (no conflict
  marker), so there were no two removals to keep.
- Checked on the merged tree, nothing left to do: C2's `ring()` fix (one call, one screen) is in
  `lib/chat-live.tsx:135-140` (the rtl flake check is M2a's); `clients/[id]/money.tsx` no longer reads `SESSION_STATUS`
  (`lib/sessions.ts:67` keeps the getters); `pay-sheet.tsx` gives an empty first name its own branch (`:129`,
  `personOf(first)`, `:132`, `:176`); C6's Stepper (`components/stepper.tsx`, which C4's Booking page used at the train
  base; C4 now draws its own HoldStepper there) takes whole messages for its spoken labels (`stepper.tsx:46,56,64`) and
  has no `numberOfLines` (replacing C5's CountStepper with it is M2b's); the header titles are messages
  (`(app)/_layout.tsx:102,104,110,116,122,147`); the tab bar, "New program", "New workout" and "Go back" are messages,
  and `app-status.tsx:32` reads `APP_STATUS_LABELS` (`lib/clients.ts:68`); C3's client page literals under the
  add-to-plan sheet are gone ("No plan yet" only in `coach/records.json:953`); `person-sheet.tsx` compares refusal keys
  (`:91`, `settledRefusal(e)`; `lib/clients.ts:111`); `request-sheet.tsx` has no English `SETTLED` left (`:27-28`,
  `settledOpening()` reads the opener's `settled`; the baseline write is below); session rows and `namesOf()` use C4's
  messages (`session-row.tsx:85,115`, `lib/sessions.ts:120`); `workout-video.tsx`'s label has no line limit (`:183`) and
  its own words are messages (`:41`); `sessions/[id].tsx` no longer reads `PAY_METHODS` (`:44`, type only); the
  save-error words are a message (`lib/save-error.ts:19`, `coach/start.json:597`); `modeLabel` and `leadLabel` pass no
  English into C7's Settings rows (`lib/booking-rules.ts:106-107`, `lib/reminders.ts:44`; leadLabel's "24 hours" is
  M2c's); `literals.mjs --file` gives 0 for client-overview.tsx, clients/[id]/index.tsx, requests.tsx,
  (tabs)/_layout.tsx, (tabs)/index.tsx, (tabs)/calendar.tsx, (tabs)/reels.tsx, (app)/_layout.tsx,
  clients/[id]/money.tsx, settings/index.tsx, lib/sessions.ts and (setup)/index.tsx, the other packages' files C1 and C7
  saw in English in `en-XA`.
- C2, C3 and C6 change no KNOWN entry and no row of `store/claims.md`. C2 keeps `NEED_KINDS` (`lib/needs-you.ts:27`,
  claims row `:57`). `coach-records.mjs` has no RPC handler. The `use_voltrix_template` KNOWN entry
  (`contract.mjs:1575`, the base template row ...0501, which the database refuses) stays, and contract passes with
  `use_voltrix_template_v2`. The claims rows naming C3's and C6's files quote none of their words.
- Exercise keys against an old database (C6's report, For the conductor 9): `EXERCISE_COLUMNS` (`lib/workouts.ts:83`)
  and `WORKOUT_EXERCISE_COLUMNS`' embedded `exercises(...)` (`:123`) select `exercises.key`, so against a database
  without `20261203120000_release_c_content.sql` they fail with 42703. No fallback: Release C's migrations are applied
  before any Release C build is published (REL-4's order), so no Release C app meets a database without the column.
  DESIGN 15.4's table gets a row for it, in the commit that adds this section.

### Differences from DESIGN.md, kept

- C3: `signedUnit()` takes formatted text apart (review minor 5). Kept as the review allowed, guarded by
  `tests/records-change.test.ts` in en-US, de-DE, fr-FR, ar-EG (Arabic digits), hi-IN (Devanagari digits) and ja-JP. The
  lasting fix is M2c's `sign` option.
- C3: the pose words of `progress.photoSpoken` and `photo.spoken` are not `{@…}` references. They are lowercase inside a
  sentence ("Naledi's front photo"), a reference would bring the label's capital ("Front"), and DESIGN 1.3's references
  are for quoting a label, which these are not. The rest of first-review finding 6 is fixed.
- C3: `daysLabel` has no count (`plan.anyDay`, `plan.everyDay`, otherwise CLDR short weekday names joined with ' · ';
  the separator is M2b's). `durationLabel` is `fmt().duration(…, 'short')`, a CLDR duration rather than a catalogue
  plural (as settled for `leadLabel`), passed as a `{duration}` text argument. It writes "1 h 5 min" where the base
  padded "1 h 05 min".
- C3: "the signed progress change with the sign option" is `signedUnit()` writing `signedNumber(…, 'always')` into
  CLDR's unit pattern, not a `{change, number, sign}` argument with the unit as a select. The message keeps one
  `{change}` argument, and "No change" and a lone dash stay message branches.
- C3: the stat strip's "3 days" and "2 weeks" are catalogue plurals (`stat.day`, `stat.week`, max 12), not CLDR
  durations, because `UnitId` has no day or week. Today, Yesterday, This week and Last week are branches on a `which`
  code. (M2c adds a day unit; these stay catalogue messages, as there is no week unit.)
- C3: `healthQuestion(q.key, q.question)` is the shipped signature (the Train 1 Follow-ups bullet wins over PLAN C3's
  `healthQuestion(key)`). The "shown in English" line (`healthForm.inEnglish`) stands once above the answers, not on
  every row (DESIGN 7.7).
- C3: a new plan's prefilled meal names are the translated MEALS labels, saved as typed. Only a blank meal is stored as
  "Meal N", shown through `mealName()` and saved back by `storedMealName()`. The food rows' amount is `{amount, number}`
  with the unit as a code (g, ml, serving) in one message, not `unitText()`. The food credit's "Products from your
  region show first." names no region. KCAL 500 and 10000 are arguments, and English writes "10 000" with a no-break
  space.
- C3: a lone "–" for an unknown value stays a literal in code where it stands alone (stat strip loading value, price not
  set, grams not set, a day with nothing logged, a length with no dates), as StatStrip writes it. Where it is a branch
  of a sentence, it is in the message (`measureChange`'s none). The `ar-XB` clip was worked around in the fixture
  (fffd440), not by shortening English or changing StatStrip or `pseudo.mjs` (M2c's `arParts` change now covers it).
- C3, shared keys used directly (C3's report, For the conductor 9): `shared.blocks.loading` (`client-overview.tsx:1021`,
  `client-progress.tsx:153`), `shared.blocks.cancel` (the days sheet's back label, `client-plan.tsx:617`) and
  `shared.food.macro.protein`, `.carbs` and `.fat` (the plan's stat strip labels, `client-nutrition.tsx:393-395`). Kept
  under rule 4, as Train 1's Follow-ups allowed C2 the shared titles X5 quotes: the shared key is the owner's own words
  for the same thing, and a copy would split the translation. No M2b item. C5's own key for its loading label (M2b, the
  earnings placeholder) stands too; from now on either way is allowed.
- C4: `leadLabel` is `unitText()` (the TRAINS follow-up, not PLAN C4's "as a plural"), and so are session lengths.
  English changes "1 day" → "24 hours" (22 entries; M2c brings "1 day" back) and "1½ hours" → "1.5 hours" (44 entries),
  and 99 lengths are written with a no-break space ("30 min").
- C4: the harness state `calendar-book-12-hour` opens the booking form on a 12-hour clock and presses 08:00 rather than
  giving the time in the link. The base crashes there (`timeKey()` read the formatted time), and a screen blank on the
  base cannot be compared in English (M2a's English diff item).
- C4: the choices for when a repeat ends are rows (`UntilRows` in `repeat-sheet.tsx`, a Group of ListRows with a check
  mark) instead of Chips, so the sheet mirrors in `ar-XB` (rtl-coach day-sheet failed on 4554ea6). The check mark glyph
  U+F21D is the only text added, with `pixels` entries for `calendar-book-until` and `calendar-session-repeat-until`.
- C4: Busy is written only into the calendar link's events (`calendar_feed`, `round3.sql:3098`, V1's), and no coach
  screen shows it. Reminders on a change of language were already handled at the base (`lib/notify.ts:27-33` calls
  `refreshReminders()` from `onLanguageChange()`, with `t.plain`). C4 adds nothing for either.
- C4, English change kept: `namesOf()` no longer names untitled sessions "Session" ("Sam Jones and 1 more" via
  `names.oneAndMore`, "2 sessions" via `names.untitled`). No harness screen shows it; `tests/session-keys.test.ts`
  covers it. Also the no-name fixes in `c4.json`: `hold.spoken`, `client.empty.title`, `repeatBookedOwn`,
  `form.pack.split`/`uses`, `price.fromPack`, `repeat.removeAsk.body`, `session.noShowAgain`, `session.bookAgainSpoken`.
- C2: label form with a translated argument (DESIGN 1.9, 10.2), like V2's `server.email.link.line`.
  `coach.home.need.checkIn` "Check-in waiting · {waited}" takes `{waited}` = `waitedFor()` (`unitText()` for minutes and
  hours, `coach.home.need.waitedDays` for days) as text. The argument stands alone after "·" and nothing agrees with it.
  Folding it in would mean a `{unit, select…}` with the core's short units written in the catalogue.
- C2: label form with a translated argument. `coach.home.update.spoken` "New: {line}, check with a doctor" takes
  `{line}` = `updateLine()` (`components/update-row.tsx`), the row's visible title. It is a screen-reader list of what
  the row shows, as X3's are, and folding it in would repeat every update sentence in a spoken copy.
- C2: label form with a translated argument. `coach.home.needRow.spoken` "{name}, {reason}" takes `{reason}` = the row's
  visible `need.*` message (`components/needs-you-row.tsx`). It is a screen-reader list, and folding it in would repeat
  every reason sentence.
- C2 (C2's report, For the conductor 4): `coach.home.account.trial.title` (`home.json:284`) keeps its own plurals beside
  C1's `coach.start.plan.trialLeft` and `freeDaysLeft` (`start.json:423-432`). A `{@key}` reference quotes a label and
  cannot carry the count argument; two catalogues wording the same count is translation memory's job.
- C2 and C4 (C2's report, For the conductor 5): `coach.home.today.toMark` (`home.json:118`) and
  `coach.calendar.tab.toMark` (`calendar.json:44`) have the same English, and both stay, for the same reason: each is a
  count plural.
- C5: PLAN C5 says `rangeLabel` uses `fmt().timeRange` or a date interval, but `fmt().timeRange` formats times of day,
  not days. The week range is a message with date arguments (`earnings.weekRange`: "5 – 11 Oct", "28 Sep – 4 Oct"). (A
  date interval style is a follow-up below.)
- C7: PLAN C7 asks `timeAgo` (`lib/posts.ts:69`) on `fmt()`. Minutes and hours use `fmt().unit(…, 'narrow')`, but days
  use the catalogue message `coach.social.ago.days`, because `fmt()`'s units have no day. (It stays a message after
  M2c's day unit.)
- C7: `ACCENTS[name].label` holds a key but keeps the name `label` (`store/check.mjs` counts `label: '` lines).
  ProfileWait keeps `what` beside the new `message` for C4's and C5's pages (M2b removes it). `authorName()` is
  unchanged and English, with an `i18n-ignore` (decision 19). `REPORT_REASONS` in `lib/posts.ts` (read by nothing) is
  removed and the `ReportReason` type kept. The "Clients see" placeholder's testID changed from
  `privacy-clients-see-loading` to `loading`. `findMe`'s timeout error code is `timeout` (`TIMEOUT`).
- C7, app lock: the biometric `kind` code argument cannot name `other` (`check.mjs` refuses it). The code list names the
  four kinds (faceId, touchId, face, fingerprint), and the row passes the phone's `other` to the messages' `other`
  branch.
- O1: English variants (en, en-*) are refused as translation keys, because the English is the message itself. A
  translation shows only on an exact `profiles.locale` match with no near-language fallback (DESIGN 1.11), so pt-PT gets
  English. Owner function refusals are English with no `vt:` hint (decision 19).
- O1: the banner reads `current_announcements` (v1) first and asks for v2 only when it has rows and the account is not
  English, keeping v1's rows on any error. With v2 first, the language suite (base and shared-language fixtures had no
  v2 handler) failed on the first gate run (4fd5063): Home in Afrikaans got a 404. M2a moves v2 into the base fixture
  and switches the order.
- O1: the sheet has no preview of the translation. Inside `LtrOnly` the app's Text forces `dir=ltr`, so an Arabic
  preview read in the wrong order, and DESIGN 7.6 asks only for a language and two fields.
- C1 and C5 have no "Differences from DESIGN.md, kept" section; their kept items are the ones above and in their
  reports' bodies.

- M2c: `peek(code)` reads the peeked language's whole bundle once, for its format pack (`src/i18n/runtime.ts`
  `peekPack()`, identical in both apps), so a peek's own formatters write that language's numbers, dates and units;
  DESIGN 1.12 says a peek shows a language "without reading that language's whole bundle" and that only the chosen
  language's full bundle is read (M2c's review, minor 1). Kept at the merge step: the read is one asset of about 130
  KB, cached, and only when a peek is asked for (the invite sheet's message language, Home's language offer card,
  which now waits for it). The lasting fix is in Follow-ups: a per-language format-pack asset beside the peek bundle,
  or a `formats` opt-in to `peek()` used only by the invite sheet, so the offer card reads the peek bundle alone
  again. Closed in Train 5 by M5c: the build writes a format-pack asset per language, `bundles/format/<code>.i18n`,
  and `peekPack()` reads that.
- The regeneration is 7c2ad47 (the english-changes records below) and the commit that adds this bullet ("Merge step:
  regenerate (Train 2)"):
  - `english --train --workers 2` on e1cbeb9 (coach 2,376 screens, client 807; 1 h 06 min): 1,509 same, 1,631 new
    (the states Train 2 added or renamed, both apps' `announcements-home-*` among them) and 45 DIFF, all 15 states at
    three widths whose english-changes records had gone stale, none a change in the apps. `settings-booking`,
    `formats-zone-search` and `formats-zone-sheet`: `c6.json`'s six stepper entries (`stepper.less`/`.more` with
    isolates) were superseded by C4's `HoldStepper` message, which quotes `{@coach.booking.hold.title}` and carries
    no isolate; the six entries go (c6: 516 → 510). `settings-notifications` and the ten `notify-settings*` states:
    `c7.json`'s eleven `coach.settings.reminder.onWeb` entries ("A notification 30 min before") now give the after
    the app renders (isolates around "30 min", a no-break space inside), each preceded by an entry in the
    accessibility tree's form with a plain space, since the tree writes U+00A0 as a space and `applied()` replaces
    in order (c7: 118 → 129). `notify-home`: `c4.json`'s entry whose three-line before no longer matched once
    `c2.json`'s Up-next entry had applied is trimmed to its one changed line, the isolated name. All 15 states
    re-checked with `english --train --screens`: pass.
  - `english --write --workers 2` on the same tree: 1,061 snapshot files, one per state of this checkout, each with
    its 360, 390 and 1280 px recordings (coach 792, client 269): 543 new (coach 532, client 11) and 66 changed
    (coach 63, client 3, each a word change the english-changes records name); no screen timed out, and no file was
    left for a state that no longer exists. 1 h 05 min.
  - `raises.mjs --write` changed nothing (`error-map.json`, `server.json`; `--check-map` reads 454 lookups),
    `build.mjs --site --store --native` changed nothing, `check.mjs --twins` lists 153 files with none differing,
    and `literals.mjs --write` is pass 2's baseline (above).
  - The conductor's remaining English diff shards all passed with no words changed: M2b 8/8 (394 same); M2c 3/8 to
    8/8 (393 or 394 same each, no DIFF; shards 1/8 and 2/8 above). The M2b and M2c verdicts stand.

### Sent to M2a, M2b and M2c

- M2a (the gate, the fake and the harness): the fake sends a function's single text or uuid answer as a bare string
  (C2's `answer_booking`, C1's `invite_code`, `invite_shared`, `answer_request`, `start_my_trial`), then C2's
  `approveAnswersJson` and C1's `textAnswers` hooks go; the fake computes `clients.app_status`, then C1's `appStatuses`
  hook goes (C1); a per-screen time limit in the sweep (C3); the English diff keeps the base's screenshot and a
  difference image on a DIFF (C3), and can list a screen blank on the base (C4); `pauseAt` loses a race with the page's
  clock (C4, C5's review); the reel spinner settle (For Train 2's merge step, C5); `testID="loading"` on the chat and
  comments loading views in both apps (For Train 2's merge step); `sessions.booked_by` written as a profile id in the
  base rows, the base handlers and three area fixtures, and contract's KNOWN rows 201 to 207 (C4); base specialties as
  stored English (C7); `current_announcements_v2` in the base fixture, the banner calling v2 first, and the `'everyone'`
  audience (O1); the base `use_voltrix_template` v1 making the workout (C6); owner states for the translation failures
  (O1's review); the `en-XA` sweep of `announcements*` (O1); settings states for ProfileWait's failure, the location
  errors and the photo-save failure (C7's review); `money-exercises-failed` settling on the base and the
  `money-sell-sold` flake (C5); the `rtl` call case three times under load (C1, C7, the conductor's first chain).
- - M2b (coach app fixes): C3's archive question quoting the owners' keys, `daysLabel`'s separator and the repeat line
  on `repeatLabel()` (C3, C4); `client-overview.tsx` on `owedLine()` (C5); the clash sentence and Up next label with an
  untitled branch, in the request sheet, the calendar and Home (C4 on C2's files, C2); `{@…}` references in
  `upNext.spoken` and `tab.homeWaiting` (C2's review); `subscribe-view.tsx` throwing `notYet()` and `NOT_YET` removed
  (C2, C1, f3e13a7); ProfileWait taking whole-sentence keys from C4's and C5's pages, then `what` and
  `coach.settings.wait.failed` removed (C4, C5, C7, f3e13a7); `PRICE_LABEL` on `formatMoney()` (C1); `PAY_METHODS`
  removed and `money-words.test.ts` testing the real functions (C5); the exercise form's spoken "Play demo video" (C6);
  `LIBRARY_COLUMNS` removed (C5); the earnings placeholder's own key and two plurals in `money.json` (C5's review);
  `PLAIN_REPS` capped at 3 digits in both groups and the reps word as a plural (C6's review); `name` arguments in
  `calendar.json` (C4's review); the invite preview's language and direction (C1's review); the `theme.ts:243` font
  stack's `i18n-ignore` (C7); `rangeText` exported from `lib/hours.ts` for the Booking page (C4); a program's copy named
  in the trainer's language by the app (`coach.programs.copyName`; a workout copy keeps the workout's name, so it needs
  nothing; C6's report, For the conductor 3); one set of muscle group and equipment names, `exercises.json` quoting
  `programs.json` (C5's report, For the conductor 3); the test at `tests/phone-whatsapp.test.ts:33-40` that compares a
  function with itself removed (C1's report, For the conductor 6); the exercise library's search matching the muscle
  group's word and a keyed row's stored English name (C5's review); C5's CountStepper (`components/pack-sheet.tsx:45`,
  drawn there and in `sell-pack-sheet.tsx`) replaced by C6's Stepper (C5's report, For the conductor 2); the
  `start-rules.ts:53` storage prefix's `i18n-ignore` (the merged tree's lint).
- M2c (format core, peek runtime and pseudo tool): a `day` unit (C3, C4, C7, f3e13a7), with `leadLabel` saying "1 day"
  again (C4); a `sign` option on `fmt().unit`, with `signedUnit()` on it (C3); `Peek.plain()`, with `whatsapp.ts`'s
  `plainText()` replaced (C1); peek bundles with their own formatters (C1, f3e13a7); `arParts` holding a plural branch
  to the message's max (C3); `cldr.mjs` failing when `languageNames` is missing from the English pack (O1).
- "For Train 2's merge step", item by item: the loading views' `testID="loading"` (M2a); the reel spinner settle (M2a);
  from f3e13a7's bullet, C6's six known entries and `voltrix_templates` left out of `fixtureValues()` (both the
  conductor's, pass 1 of the merge step below, so not M2a's), C4's `settings-booking@360` drop (pass 1), the day unit
  (M2c) and ProfileWait's whole-sentence key (M2b); C2's and C1's `notYet()` (M2b); C1's peek formatters (M2c; C1's
  report took them as already logged, and they were only in f3e13a7).

### Follow-ups

- Train 4 (FX-a), only if M2c's `arParts` change is refused: StatStrip (`components/ui.tsx`, X1's identical file)
  shrinks below 18 px on the web, where `adjustsFontSizeToFit` does nothing (DESIGN 6.4; `minimumFontScale` 0.7 at
  `ui.tsx:1341-1342`). Only one of the two is needed, and M2c takes `pseudo.mjs`.
- Train 3 (K4; the conductor at Train 3's merge step): `m1a.json`'s 32 client entries (`food-row.spoken` /
  `food-row.subtitle` on `notify-food-day`, `notify-food-edit`, `notify-food-no-target`, `notify-food-over`,
  `notify-food-target-failed` and `nutrition`) are replaced by K4's entries in Train 3, then removed.
- Train 4 (FX-a, identical files in both apps via defects.md): StatStrip draws a label in at most two lines
  (`numberOfLines={2}`) in `components/ui.tsx` (identical in both apps, X1's, no Train 2 or 3 owner). That is why C2's
  four stat labels (`coach.home.stats.activeClients`, `thisWeek`, `earned`, `workouts`) carry `"max": 18`. Lift the cap;
  then the max can go from `home.json`.
- Train 4 (FX-a): the compact EmptyState caps its title at two lines and its message at three (`ui.tsx:1597-1606`:
  `titleLines={2}`, `numberOfLines={3}`), which cuts longer languages. Home therefore draws its two compact empty states
  ("Nothing booked today", "Everyone's on track") as RoomyEmpty, and C5 draws its one compact empty row itself. Lift the
  caps.
- Train 4 (FX-a): ListRow raises `subtitleLines` to `Math.max(subtitleLines, 2)` at large text (`ui.tsx:1046`), so 0
  cannot mean unlimited as `titleLines={0}` does. C2 passes the second line of the account, needs-you, person, request
  and answered-request rows as a Text with no limit, and C7 uses 4. Let `subtitleLines={0}` mean unlimited.
- Train 4 (FX-a): if `ui.tsx` lifts its caps, revert the workarounds in the same package: RoomyEmpty in
  `(tabs)/index.tsx` back to EmptyState compact, `"max": 18` off the four stat labels in `home.json`, C2's unlimited
  Text for second lines, C5's own compact empty row in `exercises/index.tsx`, and C7's `subtitleLines` 4.
- Train 4 (FZ-s or FX-a): ListRow (`ui.tsx:1055` wraps `trailing` in a plain View): a trailing icon becomes part of the
  row's accessible name. The check mark on a chosen row reads as the Ionicons letter (U+F21D) after the words: on C4's
  until rows (`UntilRows` in `repeat-sheet.tsx`), F5's time-zone rows and the other check-mark rows of both apps. The
  state is already in `accessibilityState.selected`. Hide a decorative trailing icon from the tree (`aria-hidden`,
  `importantForAccessibility="no"`). This changes English tree lines (`c4.json`'s U+F21D entries on
  `calendar-book-until` and `calendar-session-repeat-until`).
- Train 4 (FX-a): Notice (`ui.tsx:807-819`) takes no testID, so C1's screens wrap a Notice in a View that carries one.
  Give Notice a `testID` prop.
- Train 4 (FX-a, with the Notice change): after Notice takes a testID, remove C1's wrapping Views in `connecting.tsx`,
  `update-pending.tsx` and `(auth)/sign-in.tsx` (testIDs `connecting-tried`, `update-tried`, `sign-in-link-sent`).
- Train 4 (FX-a): PageHeader's eyebrow is one line (the eyebrow Text at `ui.tsx:1181`, `numberOfLines={1}`). C6's
  template page (`templates/[slug].tsx:278-283`) draws its own copy of the eyebrow and title so that "Voltrix template ·
  Beginner" can wrap. Let the eyebrow wrap, then the page goes back to PageHeader.
- Train 4 (FX-a): `components/sheet.tsx:94` (identical in both apps, X1's) cuts a sheet's title at two lines
  (`numberOfLines={2}`). Let it wrap in full (DESIGN 6.4), then remove the six `known.json` entries for
  `programs-workout-sets`/`-row-menu` (added in pass 1 of the merge step).
- Train 4 (FX-a): the sell-pack sheet rests at a fractional height (134.53 px from the top at 390 px), so the base build
  differs from itself by up to 894 pixels between openings, and `c5.json` lists eight `money-sell*` states as `pixels`
  entries. Round the sheet's position to whole pixels in `sheet.tsx` (identical in both apps) or `sell-pack-sheet.tsx`,
  then remove those pixels entries.
- Train 3 (the conductor at Train 3's merge step, after K5): Train 3's removal of `biometricName()`
  (`src/lib/biometrics.ts:24-41` and `biometrics.web.ts:6`, both apps, plus the keys
  `shared.account.biometrics.faceUnlock`, `.fingerprint`, `.other`) can include the coach copies. The coach lock screen
  (`app-lock.tsx:33`) and C7's BiometricRow (`settings-parts.tsx:381`) now call `biometricKind()`. The client's
  `app-lock.tsx:31` and `settings-parts.tsx:327` still call `biometricName`.
- Train 3 (K5): K5 does in the client what C7 did in the coach: `ACCENTS[name].label` holds a key
  (`client.settings.accent.<name>`) and keeps the property name `label`, because `store/check.mjs:515-516` counts
  `label: '` lines in both apps. Client `theme.ts:10` still reads `label: 'Voltrix orange'`.
- Train 3 (K5): K5's client `timeAgo` (`apps/client/src/lib/posts.ts:68-75`, still the literals `'now'`, ``
  `${minutes}m` ``, `` `${hours}h` ``, `` `${days}d` ``) does what the coach's does: `fmt().unit(n, 'minute'|'hour',
  'narrow')`, a catalogue key for days, and one for now. X4's identical files call it, so both apps must give the same
  output.
- Train 3 (K5), already in "Follow-ups for Train 3": K5 also gets coach `src/lib/supabase.ts:42,75`. The two
  `connectionError()` messages ('Network request timed out', 'Network request failed') are never shown, so each gets `//
  i18n-ignore: <reason>` in both apps.
- Train 3 (K5), beside that bullet: the merged tree's coach `npx expo lint` also warns on `src/lib/supabase.ts:32`
  (`'AbortError'`, the name `connectionError()` gives its error) and `:74` (`'Authorization'`, the header `gateFetch`
  reads). Neither is ever shown, so K5 gives each the same `// i18n-ignore: <reason>`, in both apps (the client's file
  has the same lines).
- Train 3 (merge step), already in "Follow-ups for Train 3": the literals baseline drops the counts of coach and client
  `src/lib/supabase.ts` (after K5's `i18n-ignore` lines).
- Trains 5 to 8: the peek bundle grows by about 250 bytes of English: the three invite messages each carry the
  greeting's three branches. Watch the 8 KB `PEEK_MAX` (`i18n/tools/lib/app.mjs:13`) when
  `coach.clients.invite.message.*` is translated.
- Train 4 (English freeze wording review, FZ): "Free a session" (`coach.settings.rows.prices.free`, `settings.json:169`)
  keeps today's English but reads oddly. It is worth a writer's look.
- An M package after M2, before Train 4's English freeze: a date interval style in the format core (CLDR interval
  formats, e.g. "16–22 Nov", "Nov 16 – 22"). C3's plan week (`plan.weekTitle`, `plan.weekNote`: two whole
  `dayMonthShort` dates, which changed English '16 – 22 Nov' to '16 Nov – 22 Nov'), C4's week strips and C5's
  `earnings.weekRange` would then use it. It changes English, so it must land before the freeze. It is left out of M2
  because its callers (`plans.ts`, `client-plan.tsx`, `records.json`, `money.json`, calendar files) collide with M2b and
  it is a large core addition.
- Follow-up list: example numbers by country in coach `lib/phone.ts` (the conductor's). The invite sheet's bad-number
  placeholder (`EXAMPLE_NUMBER = '082 555 0101'`, `invite-sheet.tsx:28`) stays South African for every trainer until
  then, after which the sheet uses the trainer's country. It needs a data source, and `invite-sheet.tsx` is M2b's in
  this round.
- Follow-up list (harness): the harness build lists only en and the pseudo-languages, so no real other message language
  can be picked. A pseudo-language never puts `?l=` in the link, and the harness has no `INVITE_BASE`. The `?l=` invite
  link is covered only by `tests/whatsapp-invite.test.ts`, and a screen state would need a real language in the harness
  build.
- Follow-up list (at the next Expo SDK upgrade): the web back arrow (`app/(app)/_layout.tsx`, `webBack()` headerLeft
  with `t('coach.frame.backSpoken')`) draws `HeaderBackButton` from `'expo-router/react-navigation'`, which is marked
  deprecated ('copy the component into your codebase', to go in a future SDK). If an SDK upgrade drops it, a copy goes
  in that headerLeft.
- Follow-up list (owner centre): `apps/coach/src/app/(app)/owner/_layout.tsx` keeps `headerBackTitle: 'Back'` (`:59`)
  and `IconButton label="Back"` (`:75`) in English, which is correct under decision 19. If the owner centre is ever
  translated, check whether its web back arrow has the same ', back' problem.
- Follow-up list (owner centre): the owner announcements list's `titleLines={2}` (`:129`, with `subtitleLines={2}` at
  `:130` in `src/components/owner/announcements.tsx`, both apps) clips long announcement titles at 360 px. This is
  pre-existing and outside O1's part of the file. It is the owner centre (conductor, English only).
- Train 3, settings states: `e2e/tests/run.test.mjs` (F2a's, `:37`) pins `loadStates('coach', {screens: 'settings-*'})`
  to `routes.mjs`'s 13 states, so settings states are named `settings.<what>` (C7 renamed its states in 1c6f2cb). This
  clashes with "Notes for Train 2"'s `<area>-<what>` advice. Later packages adding settings states (e.g. K5's client
  harness) follow `settings.<what>`. The test is not changed: Train H's H1 owns its lines 48-50, and no package owns the
  rest.
- States of other harnesses on C2's screens: `needs-you`, `blocks-link-switch`, `notify-home` and `social-stories`
  belong to other harnesses but land on C2's screens. Their 28 English entries (isolating marks, the waited time's
  no-break space) sit in `docs/worldwide/english-changes/c2.json` under those screen names, and their text is C2's. A
  package that changes those states' fixtures may need to move them.
- Other packages' texts on C3's screens (C3's report, For the conductor 3): the 115 `records*` states show texts of C1
  (`lib/clients.ts`, `app-status.tsx`, `client-form.tsx`), C2 (the header's back link), C4 (`session-row.tsx`,
  `lib/sessions.ts`), C5 (`lib/paid.ts`, `paid-on.tsx`) and C6 (`days-form.tsx`). Each package lists its own change on
  the `records-*` screens in its own english-changes file, as the bullet above does for C2's screens.
- `i18n/tools/check.mjs` could warn on an English `fit: "header"` text over 23 graphemes whose key is a stack header
  title (`(app)/_layout.tsx`): at the 1.5x budget a longer title clips in a 360-px phone's header, as "Privacy and
  blocked people" did (merge-step pass 1). Train 4's checks, or the freeze.

- Train 5, before its packages, the conductor's tooling step (it named Train 4's FX-a until wave 4.2's step 1: FX-a's
  Owns list from `defects.md` left these files out; `tools/lib/app.mjs` and the loaders, or both apps'
  `src/i18n/runtime.ts`): `peekPack()` reads the peeked language's full bundle for its format pack (kept difference
  from DESIGN 1.12, above). Either the build writes
  a small format-pack asset per language beside the peek bundle and `peekPack()` reads that, or `peek()` takes a
  `formats` opt-in that only `components/invite-sheet.tsx` passes, so Home's language offer card
  (`components/language-offer.tsx`) reads the peek bundle alone again (M2c's review).
- Train 4 (FZ wording, `i18n/en/coach/clients.json`, C1's file): `archive.message` quotes
  `{@coach.clients.tab.archived.noGoal}`, whose note describes the Archived tab's status word; the note should say the
  archive question quotes it too, or the question should carry its own words (M2b's review).
- Harness (the conductor, with the merged harness): the sweep hang after `money-pack-ended` / `money-pack-unpaid` is
  reproducible (M2c's `ar-XB` train sweep at 13:12, the M2b reviewer's `money*` sweep at 18:52 on 2026-12-18, C3
  earlier): nothing is recorded for 28 minutes or more while the process lives. M2a's per-screen time limit turns it
  into a named failure; what the state waits for that never arrives under load is still to be found.
- Harness: `e2e/fixtures/coach-programs.mjs:341` (C6's) keeps a redundant JSON Refusal workaround, harmless since M2a's
  single-string answers (M2a's report).
- Train 4 (FX-a, X4's `components/reel-view.tsx`, both apps): the `en-XA` 360 px known entry for the author line "You"
  on the trainer's own reel (13 `social*` screens) goes if the author line gives the name room (the time stamp could
  move under a long name); otherwise it stays, a pseudo-language's expansion of a three-letter word (M2a's report).
- Harness (Train 4): the `programs-program-copied` known entries (`en-XA` 360 clipped title, `ar-XB` bidi at three
  widths) go if the fixture's copy state is recorded another way or `e2e/checks/bidi.mjs` learns that a name the app
  saved from a pseudo-language's `t.plain` rendering carries that language's marks; the app is right to save the
  rendered copy name (M2b's report).
- Train 3 (the K package that keys the client's tab badge, `apps/client/src/app/(app)/(tabs)/_layout.tsx:149`, a
  literal '99+' today): the client's tab bar needs the same room for its count as the coach's `tabBarIconStyle` gives
  (Train 2's "Train gate" entry), or the pseudo-language's "[99+ ]" is cut short the same way.

### Notes on the procedure (Train 2)

- On a detached checkout, `node e2e/run.mjs english --base <base>` reads the package id from the branch name and stops
  with exit 2 (`e2e/lib/english.mjs:43`, `packageId`). The conductor's first chain on 0ac53ad passed no `--id`, so its
  english step compared nothing. A run on a detached checkout takes `--id <package>`.
- The gate runs `npm test --prefix site`, so a fresh worktree needs `npm ci` in `site/` first. Each web export tries
  `cdp.expo.dev`, which this machine's network refuses; the exports finish anyway.
- The commits of `worldwide-c3` up to d1f91f3 end with earlier sessions' attribution lines, which name another model.
  Pushed history is not rewritten (rule 11).
- An earlier C3 session's `pkill -f "e2e/run.mjs english"` ended C4's English run once, at 00:19:09 UTC on 12 December.
  C4's session started it again, and C4's report says what ran when.
- C1's change to the second test of coach `tests/phone-whatsapp.test.ts` spans `:42-48`, not the decision's `:33-45`,
  because it adds one line. The change stays within that test.
- C1's step-1 sweep (`sweep --screens 'start*' --locale en` on base app code) could not pass whole. Base layout clipped
  the Clients rows' names and goals at 360/390 px, the person sheet's WhatsApp row at 360 px, and the invite message's
  eight-line clamp at every width. The harness was not the cause, and C1's code steps fixed all three.
- O1's harness: `owner_badge` and `owner_numbers` are answered by hooks in O1's fixture
  (`e2e/fixtures/shared-announcements.mjs`; no fixture had them before), and `owner_announcements` gets a handler there,
  outside `base/functions.mjs`.

### English shown in en-XA by decision, and English changes (Train 2)

- English shown in `en-XA` by decision, with no change: `components/legal/legal-content.ts` (the conductor's, out of
  literals scope per `i18n/eslint/scope.cjs`) shows the terms gate, Subscribe's short legal lines and "Agree and
  continue" in their English fallback on `start*` states, and the Community rules lines on C7's screens, until a
  language has the legal texts. The Owner centre row on Settings (`owner-entry.tsx:20,24`) stays English by decision 19.
- C5's English changes: "Nothing earned in September" → "Nothing earned in September 2026"
  (`money-earnings-quiet-month`); "0 items and more in another currency" → "Owed in another currency" (`money-owed*`);
  "For example: 4000" → "For example: 4 000" (`money-sell-example`, `moneyInput`); a Try again button on the exercise
  library's load error (`money-exercises-failed`).
- C1's English changes: a request with no name no longer says "Someone": "Accept Someone" → "Accept", "Decline Someone?"
  → "Decline this request?", "Report Someone" → "Report this person". The wrong-app screen with no email says "This
  account is set up as a client." "5 kg" is kept together with a no-break space. The invite sheet has a new "Message
  language" row and "Back to the message". The invite message shows whole: the "Show all" link is removed and the
  `start-invite-all` state is gone.

### For the merge step

The conductor writes in two passes on `worldwide-merge-2`. Pass 1 comes before M2a, M2b and M2c start: its writes are
made on a branch `m2-writes` and merged into `worldwide-merge-2`, so the three packages start with them. Pass 2 comes
after M2a, M2b and M2c are merged, and ends with the train gate and the publish.

- Pass 1: `e2e/known.json`: add entries for `programs-workout-sets` and `programs-workout-row-menu` at 360 px in `en`,
  `en-XA` and `ar-XB`: 6 layout findings, where `components/sheet.tsx:94` (`numberOfLines={2}`) cuts the long exercise
  name "Single-arm landmine press with a pause at the bottom" in the sheet's title, as it does on the base. They go when
  `sheet.tsx` lets the title wrap (Train 4 FX-a) (C6, f3e13a7).
- Pass 1: `e2e/known.json`: drop the two `settings-booking@360` entries (`booking-cancel` "Cancel in the app", 131 px of
  text in 116 px; `booking-hold` "Sessions a client can hold", 66 px of lines in 44 px; `known.json:33-48`, element
  lines 36 and 45, screens lines 38 and 47), if the sweeps on the merged tree pass without them. C4's row title now
  wraps (`titleLines={0}`) and the page draws HoldStepper itself, and C4's `sweep --screens 'settings-booking' --locale
  en --locale en-XA --width 360` records no failure. Rule 5: only the conductor removes entries. C7's report says its
  sweeps passed only with these entries, but C7 ran without C4's change: before dropping them, rerun `sweep --screens
  'settings*' --width 360` in `en` and `en-XA` on the merged tree. C7's Home `ghost-mode@360` entry stays (C4, C7,
  f3e13a7).
- Pass 1: `e2e/known.json`: drop the coach `clients@360` entries div "Get stronger after my knee healed" (`:63`) and div
  "Pieter Botha" (`:81`), if the sweeps on the merged tree pass without them. They no longer fail because the Clients
  rows wrap (`titleLines={0}`) (C1).
- Pass 1: `e2e/checks/bidi.mjs` `fixtureValues()` (`:42`) leaves out `voltrix_templates` (seeded content shown by key,
  DESIGN 7.7), with a case in `e2e/tests/bidi.test.mjs`. Today it takes the template names for typed values, which gives
  45 `ar-XB` findings on `programs-template`, `-template-open`, `-template-heavy` and `-template-give` at every width.
  This is the conductor's and done before M2 starts (not an M2a item), so M2b's and M2c's `programs*` sweeps pass in
  `ar-XB` (C6, f3e13a7).
- Pass 1: `node i18n/tools/literals.mjs --write`. `i18n/literals-baseline.json` still counts
  `apps/coach/src/components/request-sheet.tsx` at `no-literal-text` 19 (baseline `:689-690`, last written at Train 1's
  merge step, 9b2c90c). C2 removed the English `SETTLED` list and its five `i18n-ignore` lines, so the count drops,
  along with Train 2's other files (C2).
- Pass 1: `docs/worldwide/english-changes/m1a.json`: remove the 4 coach entries (`food-row.spoken` on
  `notify-client-food` (1) and `notify-client-food-over` (3)). `c3.json` now lists those rows as
  `coach.nutrition.diary.foodSpoken` on those screens and on `notify-client-chart`. C3 did not touch `m1a.json`
  (Decisions for Train 2) (C3).
- Pass 1: `docs/worldwide/english-changes/c6.json`: add to the 'why' of the three assembled entries (`workout.line`,
  `workout.itemSpoken`, `templateLine.exercise`) that a space now goes between the number and "rep"/"reps" ("10reps" →
  "10 reps"), and the grouping change ("3 × 1000" → "3 × 1,000"), which holds until M2b caps `PLAIN_REPS` (C6's review).
- Pass 1: `docs/worldwide/english-changes/c7.json`: add the two `assembled` entries that rule 8 asks for, each with
  screen "", the base expression as before and the message as after. (1) `coach.settings.rows.appearance.subtitle`,
  built at the base as `` `${APPEARANCE[...]} · ${ACCENTS[...].label}` `` in `lib/settings-rows.ts`. (2)
  `coach.settings.visibility.ghost.note`, at the base a bold `Ghost mode on.` Text + `{' '}` + `You’re out of the
  Trainers list.` (`components/visibility.tsx` GhostNote), now one `<T>` message with `<b>` (C7's review).
- Pass 1: `docs/worldwide/reports/c5.md:42`: correct the claim that the library search uses `searchMatches` 'on the
  shown name and muscle group', so that it describes what C5 shipped: `exercises/index.tsx:108` matches only the shown
  name, and a built-in exercise is no longer found by its stored English name in another language. M2b widens the
  search, and its report records the new behaviour (C5's review).
- Pass 1: one line in `docs/worldwide/inventory/tooling.md` appendix B: Playwright's accessibility tree writes a
  no-break space as a plain space. A package whose change puts a no-break space where the base had a plain one (a
  formatted value in a message) must make sure its english-changes entry never matches a tree line, and list the tree
  line whole (C3).
- Pass 1: `e2e/known.json`: add one entry for the Privacy page's header title in `en-XA` at 360 and 390 px (`h1`
  "[Þŕîṽáçý áñð ƀļöçķéð þéöþļé one two th]", 330 px of text in 292 px and in 322 px) on `settings-privacy` and the six
  `settings.privacy-*` states: 14 findings, `en` and `ar-XB` pass. The title is "Privacy and blocked people"
  (`coach.frame.title.privacy`, `fit: "header"`, a literal at the base, so the base's `en-XA` sweep showed English and
  passed); at the 1.5x header budget a 26-character title does not fit a phone's one-line header. M2b makes the title
  "Privacy", the Settings row's own title, by reference; the entry goes at pass 2 (C2's extraction; the writes agent's
  `settings*` sweep at 360 found it, and the conductor's sweep of `settings*privacy*` in three locales at every width
  confirmed the set).
- Pass 1 done (m2-writes 3e437fc, merged as 1bd2683): the workout-sheet title needs one entry, as `isKnown` matches app,
  check and element and the file keeps one entry per element (screens `programs-workout-sets@360` and
  `programs-workout-row-menu@360`; the sweep at 360 in `en`, `en-XA` and `ar-XB` then passes with the 6 findings known);
  the four `settings-booking@360` and `clients@360` entries are gone (sweeps of `*clients*` and `settings-booking` at
  360 in `en` and `en-XA` pass without them); `bidi.mjs` skips the whole `voltrix_templates` table (`programs-template*`
  in `ar-XB` passes, 33 states); `literals.mjs --write` took `no-literal-text` from 4168 to 1551, `no-plural-ternary`
  200 to 67, `no-concat-text` 107 to 63 and `i18n-ignore` 59 to 67 (`request-sheet.tsx` is gone from the baseline);
  `m1a.json` minus its 4 coach entries, the `c6.json` whys, the two `c7.json` assembled entries (the base's
  `settings-rows.ts:167` expression and the GhostNote JSX as before), `reports/c5.md:41-44` and `tooling.md` appendix B
  as listed. `check.mjs` 0 errors, `contract.mjs` 34 known differences and no new one, the e2e tests 107 pass.
- Pass 2: `node i18n/tools/literals.mjs --write` again, for the entries of `apps/coach/src/lib/rpc.ts`
  (`no-literal-text` 1, after M2b removes `NOT_YET`) and `apps/coach/src/constants/theme.ts` (after M2b's `i18n-ignore`
  on `:243`) (C2, C7).
- Pass 2: `e2e/known.json`: drop the Privacy header entry once M2b is merged (its element text no longer appears), and
  rerun `sweep --screens 'settings*privacy*'` in `en`, `en-XA` and `ar-XB` (M2b).
- Pass 2: `docs/worldwide/english-changes/c6.json`'s 'Play Demo video' change entry (no screen) and `m2b.json`'s change
  back to "Play demo video" both go, once both are merged: the English equals the train base's again (C6).
- Pass 2: `docs/worldwide/english-changes/c4.json`'s 22 "24 hours" screen entries and its no-key entry go, together with
  `m2c.json`'s "1 day" counterparts: the English equals the train base's again (C4, M2c).
- Pass 2, the usual regenerations on `worldwide-merge-2`, as at Train 1's merge step (9b2c90c): `node
  i18n/tools/check.mjs --twins` (and `--write` if needed: O1's twin files; `biometrics.web.ts` is identical in both
  apps). `node e2e/run.mjs english --train`, which reads every english-changes file: c1 to c7, o1.json and m2a to m2c,
  including entries that stand on other packages' screens (C3's on F2a's `client` and `client-health` and on X5's
  `notify-client-*`; C6's `pixels` entries on C4's Booking settings page; O1's 24 change entries on Home in Zulu and
  Arabic in both apps and on the `announcements-owner*` states). Then write the English snapshots of new and changed
  screens. `node i18n/tools/raises.mjs --write` for the new server functions' 'Raised by' notes in
  `i18n/en/errors/server.json` (O1's `owner_save_announcement_translations` and `current_announcements_v2`, if they
  raise), then `raises.mjs --check-map`, then `build.mjs --site --store --native` (C3, C6, O1).
- Pass 2: the train gate (`node scripts/worldwide-gate.mjs --train --strict --workers 2`) in two parts, then the
  publish: `worldwide` fast-forwards to `worldwide-merge-2`.

### Merge step

- M2a (bf4ec1b; review: merge, four minors), M2b (7c30109; merge, two minors) and M2c (52b9526; merge, three minors),
  each at its report commit, merged into `worldwide-merge-2` with `--no-ff` in that order (60b0b34, b80c084, 6ca3c5b),
  with no conflict. On 6ca3c5b `check.mjs` reads 3,322 English messages with no error or warning, `check.mjs --twins`
  lists 153 files with none differing and `literals.mjs --check` passes. The M2b and M2c verdicts stood on the
  conductor's remaining English diff shards (`english --id m2b --base c2d5c68 --shard 2/8, 4/8, 6/8, 8/8` and
  `--id m2c --shard 1/8 … 8/8`, run in the conductor's own worktrees of 7c30109 and 52b9526). Finished when this
  entry was written: M2b 2/8 (393 same, one DIFF `money-sell-no-way` 390, 894 px, the known sell-sheet pixel flake),
  4/8 and 6/8 (394 same each); M2c 1/8 (one DIFF `money-sell-paid-now` 390, 894 px, the same flake) and 2/8 (two
  DIFFs, `calendar-booking-preview-unsaved` 390, 174 px, and `money-sell-no-way` 390, 894 px, both known sheet pixel
  flakes, Train 4 FX-a). No words changed in any shard. The remaining shards (M2b 8/8; M2c 3/8 to 8/8) are recorded
  in the regeneration entry below.
- Pass 2's writes are the commit that adds this entry:
  - `components/invite-sheet.tsx` builds the message it sends with `inviteMessage(words, input)`, the input the preview
    takes; `lib/whatsapp.ts`'s `plainText()` goes with its test lines (`tests/whatsapp-invite.test.ts`,
    `tests/whatsapp-peek.test.ts` now check that the message is the preview's words written plain) (M2c's report 6.1
    and review).
  - The web header's back arrow (`app/(app)/_layout.tsx` `webBack()`) carries `testID="header-back"`, and `goBack()` in
    `e2e/fixtures/coach-records.mjs` and `e2e/fixtures/shared-blocks.mjs` finds it by that id before the library's
    "Go back" name: its spoken name is the language's `coach.frame.backSpoken` since C2, so `/back/i` found it in
    English only, and `records-client-leave-plan`, `-reply` and `-both` failed in `en-XA` at every width, on the base
    too (M2b's and M2c's reports, M2b's review).
  - `programs-program-given` (`e2e/screens/coach/programs.mjs`) waits for the give sheet's data (its one-line stand-in
    gone, Give enabled) before `justBeforeRecording` pauses the page's clock, as M2a's `money-sell-sold` does (M2a's
    report).
  - `e2e/fixtures/base/functions.mjs` `use_voltrix_template`: a workout template makes a workout for each entry of its
    body, named as given or as the template names it, and answers the first one's id, as `round2.sql:1134-1201` does
    (M2a's review, minor 1).
  - `settings.profile-location-denied`, `-location-failed` and `-photo-failed` end on the error text they show
    (`expectShown`), with `testID="profile-location-error"` and `"profile-photo-error"` on the two `ErrorText`s of
    `components/profile-editor.tsx`, instead of a fixed wait (M2a's review, minor 2).
  - `e2e/fake/strict.mjs`'s header says a computed field is answered by the fixture's function for it (M2a's
    `computed`), and with nothing where none is defined (M2a's review, minor 3).
  - `e2e/lib/english.mjs`: a screen listed `blank` on the base, whose base recording is blank, is not failed for the
    base's act step throwing (a blank base cannot do it): `timeoutFailures` then reads this checkout only; the header
    says so (M2a's review, minor 4).
  - `e2e/known.json`: the `en-XA` Privacy header entry (14 `settings*privacy*` screens) goes with M2b's shorter title.
    Entries added, with the element strings from pass 2's sweeps on the merged tree: `programs-program-copied`
    (`en-XA` at 360, `clipped h1[role="heading"] "[Home Strength (çöþý) one two three f]"`, 98 px of lines in 64 px;
    `ar-XB` at 360, 390 and 1280, `bidi Home Strength`: the copy's name was saved from the pseudo-language's `t.plain`
    rendering of `coach.programs.copyName`, marks included, as the app must, while a real language saves its own
    word) and the reel-view author line "You" on the trainer's own reel (`en-XA` at 360, `clipped
    [data-testid="reel-view"] div "[Ýöû one two three four ]"`, 177 px of text in 165 px, on `social-reel-mine`, the
    eleven `social-comments*` states and `social-menu-delete`; X4's `components/reel-view.tsx`, both apps; on the
    train base too). Both are pseudo-language findings with no change for a real language; their removal conditions
    are in Follow-ups (M2a's and M2b's reports). With them, pass 2's sweeps of `programs-program-copied`,
    `social-reel-mine`, `social-comments*`, `social-menu-delete`, `settings*privacy*`, `records-client-leave*`,
    `programs-program-given`, `settings.profile-*`, `blocks-leave-guard` and `programs-template*` in `en`, `en-XA`
    and `ar-XB` all pass: 377 screens ok, 17 matched by the three new entries (4, 1 and 11 + 1), nothing else
    reported (logs in the conductor's scratchpad `pass2/`).
  - `docs/worldwide/english-changes`: `c6.json`'s "Play Demo video" entry and `m2b.json`'s change back to "Play demo
    video" go, as do `c4.json`'s 22 "24 hours" screen entries and its no-key entry with `m2c.json`'s 23 "1 day"
    counterparts (`m2c.json` is `[]` now): the English equals the train base's again. `m2b.json` gains the screen-less
    entry for the repeat line at midnight on a 12-hour clock, "…at midnight" → "…at 12:00 am" (`repeatLabel()` has no
    midnight word; no harness state has a repeat at 00:00) (M2b's review).
  - `node i18n/tools/literals.mjs --write`: `no-literal-text` 1,551 → 1,548, `i18n-ignore` 67 → 69 (M2b's
    `constants/theme.ts:243` and `lib/start-rules.ts:53`).
  - `docs/worldwide/reports/m2c.md` section 1: the sentence on the packs' regeneration also names the `US` overlay of
    `es.json` and `es-419.json`, laid out again by `layerFor` with identical resolved values (M2c's review, minor 3).
  - `peekPack()` reading the peeked language's whole bundle (M2c's review, minor 1): kept, in "Differences from
    DESIGN.md, kept", with the lasting fix in Follow-ups. DESIGN 1.12 notes the difference.
- Not changed at pass 2: `clients.json`'s `archive.message` quoting `{@coach.clients.tab.archived.noGoal}` (M2b's
  review, minor 2) is a wording note for the file's owner, in Follow-ups.


### Train gate

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on 1a783d9, in two parts (Train 1's rule). Part 1,
  every check but the sweep's shards (`--only 1 --only 2 --only 3 --only 4` and step 5's other nine checks by name,
  43 checks), passed in 81 min 05 s: steps 1 to 4 in 1 min 29 s, 2 min 17 s, 34.0 s and 1 min 05 s; the two smokes,
  the five suites and `coverage` in 11 min 09 s; `english --train` (no english-changes file changed since 1a783d9, so
  every screen compares with its own snapshot) in 64 min 32 s, all 3,183 screens the same (coach 2,376, client 807).
  Part 2's first shard (`--only sweep-1of4`) failed on four screens, `chat-list`, `chat-list-search`,
  `chat-list-no-match` and `chat-list-reel` in `en-XA` (one width of each in that shard): `clipped div "[99+ ]" (40 px
  of text in 31 px)`, the Chat tab's unread count. The conductor stopped the run there; the other shards would have
  shown the same count at the other widths. The train base passes the same sweep (`sweep --screens 'chat-list'
  --locale en-XA` on 780abc4).
- The cause is C2's `coach.frame.tab.badge` (max 4) in the tab bar's own count: React Navigation's TabBarIcon places
  it as a Text by its end edge inside the icon's 31 px wrapper, and a box placed by one edge alone can be no wider
  than its wrapper lets it, in CSS and Yoga alike. The base's literal "99+" fit; the pseudo-language's "[99+ ]" is cut
  short. No package gate saw it: the sweep of every screen is a train check, and the Chat tab shows "99+" only in the
  `chat-list*` states (Nandi's hundred unread messages, `e2e/fixtures/shared-chat.mjs`). The fix is the commit that
  adds this entry: `(tabs)/_layout.tsx` gives `tabBarIconStyle` a 64 px width with margins that give the room back
  (`ICON_ROOM`, `ICON_GROW`) and moves the count's `end` by the same amount, so the icon and the count stay where they
  were (the phone bar's and the sidebar's screenshots match the base's to the pixel) and the count grows to its
  words. On that tree `sweep --screens 'chat-list'` in `en`, `en-XA` and `ar-XB` passes (18 screens ok, 3 matched by
  the Lerato row's known entry) and `sweep --screens 'home*'` passes (333
  screens ok); `tsc`, `expo lint`, the coach tests (406)
  and `literals --check` pass. The train gate runs again on that commit, in two parts; its result is in the entry that
  publishes Train 2.
- The gate ran again on cfdd6ab (`pass2/gate-both.sh`: part 1, then part 2 when part 1 passed). Part 1 passed in 80 min
  36 s: steps 1 to 4 in 1 min 29 s, 1 min 30 s, 34.9 s and 1 min 04 s; `english --train` in 64 min 47 s, all 3,183
  screens the same, no DIFF. Part 2, the four sweep shards (`--only sweep-1of4 … sweep-4of4`, 9,549 screens: 1,061
  states at three widths in `en`, `en-XA` and `ar-XB`), passed over two runs: shards 1 and 2 on 2026-12-19 (49 min 21 s
  and 51 min 11 s), then the weekly usage limit cut the thread off at 07:47 UTC with shard 3 at 196 screens, and shards
  3 and 4 ran again on 2026-12-21 (50 min 12 s and 50 min 10 s; the gate's own "passed in 100 min 21 s" is that run)
  after a one-screen warm-up, because the first screen after the machine's restart, coach `welcome` in `ar-XB` at 360
  px, hit the readiness timeout before the browser was warm (that start was stopped at 45 screens and set aside). The
  four shards together took 3 h 20 min 54 s: all 9,549 screens ok, no FAIL; 148 failures on those screens matched
  entries of `e2e/known.json` (ten elements, above all the clipped names "Thandi Mokoena", 66, and "Sipho Ndlovu",
  24; the log prints each as a `known:` line and the screen stays `ok`). Until Train H's publish commit this sentence
  said "none matched by a known entry": the conductor's misreading of the log.

### Train 2 published

- `worldwide` fast-forwarded from f3e13a7 (Train H's base, already merged into `worldwide-merge-2` as 5de7a4e) to the
  commit that adds this entry (cfdd6ab, then this log, docs only). Train 2 is complete: C1 to C7, O1, M2a, M2b and M2c.
  Train H's merge step is done on `worldwide-merge-h` (logged there, in this file once Train H publishes); its train
  gate runs next, then Train 3's base.

## Train H. Health and the step counter

Started 2026-12-17. Ryan asked that day: "We need to make the step counter work" (the client's Habits screen takes
steps typed by hand), as part of closing every gap against Everfit ("Voltrix 10 out of 10: everything we will add").
The train base is the `worldwide` commit that adds this section, right after 780abc4 (Train 2's base). Train 2 is
still running on its eight branches; Train H runs beside it with one package, H1, on `worldwide-h1`, reading PLAN.md
"## Train H", this section and "Notes for Train H".

### Ownership check

- H1's Owns list against PLAN.md's Train 2 lists (C1 to C7, O1): no path in common. Train 2's packages own coach
  files and O1's six twin files (announcements); H1 owns client habits and settings files, new files under
  `apps/client/src/lib/health/`, the client `app.json`, `package.json` and `package-lock.json` (no Train 2 package
  changes the client's), and new catalogue, harness, migration, test and store files. None of H1's files is in
  `i18n/twins.json`.
- Against Train 3 (K1 to K5, not started): `habits.tsx`, `settings/index.tsx` and `lib/habits.ts` will have a K
  owner. Trains merge in order (rule 3): Train H merges into `worldwide` before Train 3's base is cut, and that K
  package starts from the result and extracts the rest of those screens' English.

### Decisions for Train H

- Legal text stays with the conductor (rule 5, DESIGN 8): H1 writes the privacy wording it needs (what is read from
  Health Connect, who sees it, where it is stored, how to stop, POPIA special personal information) in its report
  under "For the conductor"; the conductor adds it through `scripts/legal` before the merge.
- H1 is the only package of this train now, so rule 7's one-package-per-wave for the client's `package.json` holds.
  It adds exactly `react-native-health-connect@5.2.0` and `expo-build-properties`.
- `android.minSdkVersion` becomes 26 for the client app (Health Connect's floor). Android 7 phones (2016) lose the
  client app; the coach app is unchanged.
- H1 creates the `client` catalogue namespace (`i18n/en/client/health.json`); Train 3's packages add their areas
  beside it, as Train 2's added `coach/*`.
- H1 creates `e2e/screens/client/habits.mjs` and `e2e/fixtures/client-habits.mjs` with the base's habits states and
  its own; they pass to Train 3's owner of `habits.tsx` with the file.
- No coach change, no `today-card.tsx` change, no background sync in H1 (H3 and H4 later).
- Merge order: Train 2's merge step first (its merge branch is `worldwide-merge-2`), then Train H's single merge,
  then Train 3's base.

### Notes for Train H

- The research behind the design, with sources, is at `/mnt/project-files/research/tenten-2026-12/health.md` and
  `health-verify.md` (read-only; trust only what you verify in the library's own docs and code). The corrections in
  `health-verify.md` matter: the 5.2.0 plugin adds the rationale intent filter and the usage alias but not the
  `android.permission.health.*` permissions; `react-native-health-connect` 6.x needs React Native 0.89 and the apps
  are on 0.86.3.
- The main checkout `/home/claude/valtrix` has `node_modules` for `apps/client` at the base's lockfile; after `npx
  expo install` changes the lockfile, run `npm ci` in your own `apps/client` instead of symlinking.
- One other package (Train 2) runs on this machine at the same time: 2 workers at most. The machine is stopped by
  usage limits after about two hours of work and a later attempt continues from `origin/worldwide-h1`: commit and
  push after every finished piece.
- Train 2's branches show how a package's catalogue, harness and fixture files look (`git fetch origin worldwide-c5`
  and `git show FETCH_HEAD --stat`); the English diff on a detached checkout needs `--id h1`.

### After H1's first review (conductor decisions, 2026-12-17 19:40 UTC)

- H1 may change `e2e/tests/run.test.mjs` lines 48 to 50 (the client route count 54 to 55 and the test's title), and
  nothing else in that file: the 55th client route is H1's `settings/health.tsx`. With that, the `--strict` gate must
  pass as committed on H1's handover.
- Decision 8 is H1's to implement in this train, not a follow-up: the optional `plugins/` config plugin in H1's Owns
  becomes `plugins/health-rationale.js`, registered in the client `app.json`. It changes `MainActivity.kt` (Expo's
  `withMainActivity` mod) so that, before `super.onCreate`, an intent whose action is
  `androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE` or `android.intent.action.VIEW_PERMISSION_USAGE` gets the data
  `voltrix:///settings/health` (and the `VIEW` action), so Expo Router opens Settings > Health from Health Connect's
  rationale link and Android 14's permission-usage link. Evidence the reviewer accepts, since the e2e harness cannot
  start MainActivity: a unit test under `apps/client/tests/` that runs the mod on a copy of the SDK 57 `MainActivity.kt`
  and checks the lines, and the prebuild check from H1's report extended to assert the lines are in the generated
  `MainActivity.kt`. Check the library's own docs for the intent names before writing them.
- The other "For the conductor" items of H1's report stay the conductor's at Train H's merge step (below).

### For Train H's merge step

- `e2e/fixtures/base/functions.mjs`: `client_habits` returns `steps_source` and `steps_synced_at`; then the wrapper
  block in `e2e/fixtures/client-habits.mjs` goes.
- `store/permissions-client.txt`: the `android.permission.health.READ_STEPS` line (the Android workflow stops on an
  unlisted permission). `store/data-safety.md`: the Fitness info row gains daily step totals from Health Connect.
- Privacy Policy: the Health Connect paragraph proposed in `reports/h1.md`, through `scripts/legal` (DESIGN 8); POPIA
  special personal information wording for the attorney's review.
- `(app)/_layout.tsx`: mount `startForegroundSync()` once and drop the two module-scope calls (`habits.tsx`,
  `lib/health/settings-row.ts`), unless H1's fix round did so in its own files.
- `errors/server.json`: nothing pending (`sync_health_steps` returns no rows without a person instead of raising).
- The coach rtl suite's `call ar-XB 1280 mirror` failed once under load during H1's gate and passed on rerun: the
  known ring() race, C2's fix.

### Merge step

- H1 (`worldwide-h1` at 0703c3c) merged into Train 2's merged result (cfdd6ab on `worldwide-merge-2`) as e64716a on
  `worldwide-merge-h`, with no conflict. The conductor's items of H1's report ("For the conductor") were each their
  own commit:
  - 118c6ff: `e2e/fixtures/base/functions.mjs` `client_habits` answers `steps_source` (`'manual'` when unset) and
    `steps_synced_at` (null), and `log_habit` sets `steps_source = 'manual'` on a steps call, as
    `20261217140000_health_steps.sql` does; the two wrapper blocks in `e2e/fixtures/client-habits.mjs` went.
  - 1336a15: `store/permissions-client.txt` lists `android.permission.health.READ_STEPS` with its reason, and
    `store/data-safety.md`'s Fitness info row gained the daily step totals read from Health Connect.
  - 517abce: `(app)/_layout.tsx` starts `startForegroundSync()` once in a `useEffect` and stops it when the layout
    goes (signing out); `startForegroundSync()` answers the stop now. The module-scope calls in `habits.tsx` and
    `lib/health/settings-row.ts` went. A sync still runs when the app starts or comes to the front, signed in.
  - 3e17c85 (the minors of H1's third review): the Settings row shows when `healthPossible()` or the phone is
    connected, so a connected person can always reach Stop counting, and Settings › Health treats `'unavailable'`
    as `'update'` when connected. The row reads the preference through `useRowState` (`healthPrefs`, from
    `useHealthPrefs()`, in `lib/settings-rows.ts`), as the other rows read their state, so its line follows the
    connection. The Habits card still shows nothing new on `'unavailable'` (`stepsCard`), as decision 2 says.
  - e4817e9: `raises.mjs --write` added `public.sync_health_steps` to the notes of `habitsLoggedLastMonth` and
    `appSentSomethingUnexpected` in `i18n/en/errors/server.json` (the item above said nothing was pending; two
    notes were); `error-map.json` was unchanged.
  - 854e283 (the state until round 1, below): the Privacy Policy, through `scripts/legal` (DESIGN 8). H1's paragraph
    went under What Voltrix keeps as
    a point in the page's form ("Steps from your phone (Android): if you turn on “Count my steps automatically”,
    …"), with "Settings, Health" as the page names settings pages and otherwise H1's words; a trainer-facing line
    went under Who sees what ("Steps from your phone: every trainer who coaches you sees each day's total with your
    other habits, and whether it came from your phone."). The build rewrote both apps' `legal-content.ts` and
    `out/`; `history/release-c-privacy-changes.json` logs the two lines with their reasons, `tests/content.test.mjs`
    checks them, and the README lists the new log for the attorney. The version stays 2026-10-13: the line is
    worded "if you turn on", so it is true for everyone who never does, steps typed by hand were already kept as
    habits, and the app asks for consent on its own sheet before anything is read. The README counts a change that
    needs a person's permission as one that matters, so whether it needs a new version (with What's changed and the
    server publish) is for the attorney; the point's `flag` says so. The POPIA wording (step counts as special
    personal information, consent as the basis) is the developers' reading and is for the attorney's review too.
  - 3ae2efc: `i18n/legal-pin.json` moved from e074a3fa to 854e283 (DESIGN 8.1); the gate's `legal-pin` check
    passes on it.
- The English of the legal change is recorded as Train 1 recorded English changes: `english-changes/mh.json` (this
  step's id is `mh`) had 24 `change` entries until round 1 (12 since, below): the two new lines in the visible text
  and in the accessibility tree
  of `settings-privacy-policy`, `legal-settings-privacy` and `legal-reader-privacy` in both apps. Each entry's
  `before` is the line above the new one and the line below, and its `after` puts the new line between them. Run
  through `compareEnglish` against `snapshots/en` with this step's en sweep, all 18 recordings were explained, and
  each would fail without the file. The Privacy Policy stays English in every language (DESIGN 8.1).
- `e2e/tests/run.test.mjs` needed no change: the route counts are right for the merged tree.
- Checks on 3ae2efc, all passed: `node --test 'i18n/tests/**/*.test.*'` (460); `check.mjs` (3,372 English
  messages, no error or warning) and `--twins` (153, none differ); `literals.mjs --check`; `raises.mjs --check` and
  `--check-map` (nothing pending); `build.mjs --site --store --native --check`; in `apps/client` and `apps/coach`
  `npm run i18n`, `tsc --noEmit`, `expo lint` (no errors) and `npm test` (317 and 406); `node --test
  'scripts/tests/*.test.mjs'` (35, one skipped without a web export); the legal tests (42) and `build.mjs --check`
  with `LEGAL_PRETTIER` from `e2e/node_modules`; `site/tests/legal.test.mjs` (17); `store/check.mjs`;
  `schema.mjs`; `contract.mjs`; `node --test 'e2e/tests/**/*.test.mjs'` (114, one skipped). The sweep with one
  worker in `en`, `en-XA` and `ar-XB` of `habits*` (the 21 states of `e2e/screens/client/habits.mjs`, Settings ›
  Health among them), `settings-privacy*` and `legal-*privacy` in both apps: 270 screens ok. `settings-health*`
  names no state (Settings › Health's states are `habits-settings-health*`), and `--screens` takes one glob list
  with commas, not repeated flags.
- What the conductor still does: the English snapshots of the client screens H1 added or changed (the `habits*`
  states, Settings and the Privacy Policy screens) with `english --train` and `--write`; then the train gate in two
  parts (every check but the sweep, then the four shards).
- Open: the POPIA wording and the version question for the attorney (above); Ryan's test on his Android phone
  (Habits › Count my steps automatically › allow › compare with his health app, and Health Connect's privacy link),
  then the Play Console Health apps declaration and the Data safety row (`store/health-connect.md`).
- Review round 1: merge, six minors, each done in its own commit:
  - 7076432: Settings › Health, connected with Health Connect gone, shows Get Health Connect only when
    `status === 'update'` (the installer can help only then) and nothing in its place on `'unavailable'`; the warning
    and Stop counting stay. No new English, same testIDs.
  - bbe04be: the Who sees what line went until package H4, when Voltrix Coach shows where a day's steps came from
    (the README asks that every line be true for the build that carries it); the What Voltrix keeps paragraph stays
    word for word and already says the trainers see the totals with the other habits. Its flag says Who sees what
    gains the source line with H4, and `release-c-privacy-changes.json`, the content test, the README and `mh.json`
    (12 entries, the paragraph's) follow. The en sweep of the six Privacy Policy screens, through `compareEnglish`
    against `snapshots/en`: all 18 recordings explained, and each fails without the file.
  - The same commit keeps version 2026-10-13 until Release C's own legal update before launch: the attorney's
    review, where the Terms' sections 1 and 15 and the address for service are already flagged, sets the new version
    and What's changed; nobody on the live apps sees the paragraph before then, because it ships with Release C.
  - d3f198f: DESIGN 8.1, DECISIONS and the gate's `legal-pin` error now carry the exception (the step counter's
    paragraph at version 2026-10-13, flagged for the attorney).
  - b1b7270: the pin moved to bbe04be in its own commit, after the legal commit, because a commit cannot name its own
    hash (a new version still moves it in the same reviewed commit); DESIGN 8.1 says so since d3f198f, and
    `legal-pin` passes.
  - The commit trailers stay as they are: they name the model that wrote each commit, as every package built on it
    since 2026-12-16 does.
- Review round 2: merge, three minors. The 854e283 and `mh.json` bullets above now say they describe the state until
  round 1, and the b1b7270 bullet names d3f198f for the DESIGN 8.1 wording (this commit). The third, that the Health
  page's not-connected branch shows Get Health Connect on `'unavailable'` too, needs no change: that branch shows the
  button only when `healthPossible()` is true, and `healthPossible()` is false once Health Connect has answered
  `'unavailable'` (`lib/health/health-connect.ts:30-32`, `known`), which `useHealthStatus` asks before the page shows
  anything.

- The regeneration is the commit that adds this bullet ("Merge step: regenerate (Train H)"), on db3417f, beside the
  Train 2 gate's last two shards (`--workers 1`): `english --train --app client` (h1 and mh applied, the two
  english-changes files changed since snapshots/en was committed at 1a783d9) on 870 screens: 807 same, 63 new (H1's
  21 states, `habits-*`), no DIFF, 34 min; `english --train --app coach` on the six Privacy Policy screens: 18 same.
  `english --write` for `habits-*` (client) and the Privacy Policy screens of both apps: 21 new snapshot files, 6
  changed (the paragraph in, no Who sees what line), the other habits states unchanged. `raises --check-map` and
  `build.mjs --site --store --native --check` pass. Train 2's publish commit is merged in next; then the train gate
  in two parts.

### Train gate

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on 77a89b9 (the regeneration ddced7f with Train 2's
  publish commit 805c596 merged in, a docs-only merge), in two parts (Train 1's rule), one after the other
  (`mh/gate-both.sh`), 2026-12-21 20:46 to 2026-12-22 01:30 UTC. Part 1, every check but the sweep's shards (43
  checks), passed in 84 min 56 s: steps 1 to 4 in 1 min 55 s, 2 min 21 s, 38.6 s and 1 min 14 s; the two smokes, the
  five suites and `coverage` in 12 min 22 s; `english --train` (no english-changes file changed since `snapshots/en`
  was committed at ddced7f, so every screen compares with its own snapshot) in 66 min 26 s, all 3,246 screens the same
  (coach 2,376, client 870: Train 2's 3,183 and H1's 63), no DIFF. Part 2, the four sweep shards (`--only sweep-1of4
  … sweep-4of4`; 9,738 screens: 1,082 states, Train 2's 1,061 and H1's 21, at three widths in `en`, `en-XA` and
  `ar-XB`), passed in 199 min 29 s (48 min 49 s, 49 min 46 s, 49 min 28 s and 51 min 26 s): all 9,738 screens ok
  (coach 7,128, client 2,610), no FAIL; 148 failures on those screens matched entries of `e2e/known.json`, the same
  ten elements and the same count as Train 2's gate (H1's 21 states add none).

### Train H published

- `worldwide` fast-forwarded from 805c596 (Train 2 published) to the commit that adds this entry (77a89b9, then this
  log, docs only). Train H's package H1 is complete and merged; H2 (iPhone, Apple Health, after the Apple Developer
  account), H3 (background sync; sleep, heart rate and weight) and H4 (the trainer's view in Voltrix Coach, now that
  Train 2 has merged) are specified when their turn comes, as PLAN's Train H section says. Train 3's base is the next
  commit, which adds its start entry.
- Follow-up for Train 9 (REL-1), from Ryan's rule of 2026-12-21 that both apps must work on every device (Android,
  iPhone, tablets, PC and web, small and large screens): the sweep checks 360, 390 and 1280 px only
  (`e2e/lib/browser.mjs:25`, `WIDTHS`), so no check sees a tablet. REL-1 adds a tablet width (768 px, a phone user
  agent, height 1024) to `WIDTHS` and to its full sweep of every screen, and any finding becomes a follow-up package
  as its Checks say. PLAN's REL-1 names it since this commit.

## Train 3. Client screens

Started 2026-12-22. The train base is the `worldwide` commit that adds this section, right after e585f3d (Train H
published: Train 2 and H1 merged). Packages, two at a time: K1, K2, K3, K4, K5
(started largest first: K3, K4, K2, K1, K5), each on `worldwide-<id>` from the train base, each reading this section,
"Notes for Train 3" and every bullet above that names it (Train 1's "Follow-ups", Train 2's "Follow-ups for Train 3"
and its "Follow-ups" above all).

### Ownership check

- Two readers expanded every Owns list of PLAN.md's Train 3 to repository paths: 112 client app paths (K1 27, K2 18,
  K3 23, K4 18, K5 26) and K3's new `tests/booking-keys.test.ts`. No path is owned by two Train 3 packages or by a
  Train 2 package: C1 to C7 own coach files, and O1's and M2a's client files (`components/announcement-banner.tsx`,
  `components/owner/announcements.tsx`, `lib/owner.ts`, the testID lines of `chat/[id].tsx` and
  `comments-sheet.tsx`) are in no K list. Every app path exists at the train base; the rest are files the packages
  create: nine catalogues (`client/start.json`, `home.json`, `workouts.json`, `booking.json`, `trainers.json`,
  `food.json`, `progress.json`, `settings.json`, `social.json`), the harness files of `start`, `workouts`, `booking`,
  `food` and `settings`, and the english-changes and report files.
- Where the readers differed, the tree settles it: the lists hold 112 app paths (the second reader's total of 133 is a
  slip; its own counts per package sum to 113 with the new test). 50 K paths have a coach copy, all differing, 25 of
  them K5's (the second reader; the first counted 22 for K5). Train H changed `habits.tsx` by 175 lines in and 12
  out (868 lines now; the first reader's 187 counts both). Its keyed Steps card makes 16 `t()` calls, 14 of them
  with a `client.health.*` key as the first argument (the readers counted one or the other).
- Size at the train base: `no-literal-text` findings K1 264, K2 305, K3 402, K4 351, K5 222 (PLAN 253, 308, 383,
  360, about 215; with every rule of the baseline 281, 334, 452, 377, 230); lines 4,614, 5,210, 5,221, 5,437, 5,004.
  K4's growth (5,242 in the plan) is H1's keyed code in `habits.tsx` and `lib/habits.ts`; Train H changed no client
  count in `i18n/literals-baseline.json`, last written at Train 2's merge step (ead05cd, e1cbeb9).
- Twins: no K path is in `i18n/twins.json` (153 files) or identical to its coach copy (`cmp`). The coach copies were
  Train 2's (C1 to C7; M2b's coach `lib/rpc.ts`, `constants/theme.ts:243` and `settings-parts.tsx`). The twins
  beside K files have no K owner: `lib/biometrics.ts` and `biometrics.web.ts` (X1; the conductor at the merge step),
  `lib/health.ts` (V2), `lib/chat.ts` (X3) and `lib/food.ts` (X5).
- Owners one after another (rule 3), not overlaps: H1 changed `habits.tsx` and `lib/habits.ts` (now K4's) and
  `settings/index.tsx` (K5's); Train H's merge step changed `(app)/_layout.tsx` (517abce, K1's) and
  `lib/settings-rows.ts` (3e17c85, K5's). Each K package starts from that result.
- Unowned: every client file with a count in `i18n/literals-baseline.json` is in a K list; the other client files'
  counts are `i18n-ignore` lines only, or the file is out of scope (`i18n/eslint/scope.cjs`: the owner centre,
  `legal-content.ts`, `src/i18n/**`). H1's files (`settings/health.tsx`, `components/health-consent-sheet.tsx`,
  `lib/health/**`, `i18n/en/client/health.json`, `plugins/health-rationale.js`, `tests/health-*`) are keyed and have
  no Train 3 owner. Client files with no words and no owner (`lib/start-rules.ts`, `profile-copy.ts`, `nav.ts`,
  `fresh-rule.ts`, `haptics(.web).ts`, `ionicons(.web).ts`, `sha256.ts`, `web-splash(.web).ts`,
  `constants/motion.ts`, `components/v-mark.tsx`) stay so; a change a package needs there goes to the conductor.
- Outside the lists, given below by name: K1 two entries of W1's `i18n/en/site/invite.json`, K4 H1's two habits
  harness files, K5 four lines of coach `src/lib/supabase.ts`. The decisions below settle what the lists leave open.

### Decisions for Train 3

- Every bullet above for "C1 to C7 and K1 to K5", for "K1 to K5", or for the loading placeholders' list is for each K
  package it covers, as if it named it alone. Where a bullet differs from PLAN.md's "Also" (K3's `leadLabel`, K4's
  `healthQuestion`, K2's exercise names), the bullet wins.
- Health and habits names: K4's `health.tsx` is `src/app/(app)/health.tsx` (the health form, route state `health`)
  and its `habits.tsx` is `src/app/(app)/habits.tsx`; `lib/my-health.ts` is K4's, while `lib/health.ts` (V2's twin)
  and `lib/health/**` and `settings/health.tsx` (H1's) are not. K4's habits and health form texts go into
  `client/progress.json` (areas 8 and 12), its food texts into `client/food.json`.
- What Train H left: in `habits.tsx` H1 keyed the Steps card and its consent sheet (`client.health.*`, `:319-379`,
  `:466`, `captionOf` at `:489-514`); the rest is base English for K4 to extract (61 `no-literal-text`, 3
  `no-plural-ternary`, 1 `no-concat-text`: Set steps, Add 1 000 steps, Last 7 days, the forms at `:668-808`, and the
  rest). `lib/habits.ts` (H1's `steps_source`, `steps_synced_at`, the 42703 fallback, `syncHealthSteps()`) has no
  words of H1's; its one finding is K4's. K5 keeps H1's `withHealthRow` (`settings/index.tsx:16,165`) and the
  merge step's `healthPrefs: useHealthPrefs()` (`lib/settings-rows.ts:26,61`) as they are and extracts the rest (14
  and 21 findings). K1 keeps `useEffect(() => startForegroundSync(), [])` (`(app)/_layout.tsx:31`).
- `i18n/en/client/health.json` and `docs/worldwide/english-changes/h1.json` stay H1's: no K package changes a
  `client.health.*` key or an `h1.json` entry. A change K4 needs in a Steps card text goes to the conductor; K4's own
  changes on `habits-*` states go into `k4.json`.
- Harness: K4 owns H1's `e2e/screens/client/habits.mjs` and `e2e/fixtures/client-habits.mjs` (Decisions for Train H)
  beside its `food` harness; new habits states go into `habits.mjs`, health form, food and progress states into
  `food.mjs`. The `habits-settings-*` states (Settings and Settings › Health) stay in `habits.mjs`, unchanged by K5,
  which sweeps them as text of K5's `settings/index.tsx` and H1's page. Each sweep takes its area's states and the
  route states of its own screens: K1 `start*,welcome,sign-in,sign-up,forgot-password,new-password,invite-link*,home`;
  K2 `workout*,plan`; K3 `booking*,book,sessions,trainer*,settings-trainer`; K4
  `food*,habits*,nutrition*,health,progress*,notify-food*`; K5 `settings*,chats*,reel*,post-new*,stories*,social*`
  and `habits-settings*` (so K5's own new states on its social screens, named `chats-<what>`, `reels-<what>` and the
  like, are swept).
- Client state names: `<area>-<what>`, except K5's settings states, named `settings.<what>` as C7's are (Train 2
  Follow-ups); `e2e/tests/run.test.mjs:37` pins only the coach and nobody changes it. K5's `settings*` also takes
  route states other packages draw (`settings-legal` and `settings-privacy-policy` X2, `settings-messages` and
  `settings-notifications` X5, `settings-units` F5, `settings-trainer` K3): K5's report names their unaccented texts.
- New unit tests, as in Train 2: new files under `apps/client/tests/`, named in the report: K1's sign-in and sign-up
  comparisons (step 4), K3's `tests/booking-keys.test.ts` (`lib/booking.ts:219-223`), K5's `ring()` (or a harness
  state). No package changes an existing client test file.
- Twins: no K file is a twin or identical to its coach copy, so each K package changes only the client copy. If a
  client file becomes identical to its coach copy, the conductor adds it to `i18n/twins.json` at the merge (rule 5)
  and records it; no package changes a coach file except the lines given here.
- K1, `i18n/en/site/invite.json` (W1's): K1 owns only `site.invite.quote.inviteCode` and `site.invite.quote.home`
  and turns each into a `{@key}` reference to its own "I have an invite code" button and Home tab label (Train 1
  Follow-ups and Merge step); C1's WhatsApp invite and W1's notes follow.
- K1, the tab badge (`(tabs)/_layout.tsx:149`, literal '99+'): when K1 keys it (one message with a `shown` code and
  `count`, as coach `coach.frame.tab.badge`), it gives the count the coach's room of cfdd6ab: `ICON_WRAP` 31,
  `ICON_ROOM` 64, `ICON_GROW` (coach `:75-77`), `tabBarIconStyle: { width: ICON_ROOM, marginHorizontal: -ICON_GROW }`
  (coach `:184`) and the badge style `...(sidebar ? { top: -4, end: -12 + ICON_GROW } : { end: -3 + ICON_GROW })` (coach
  `:190`; the client's `:125` has `null` off the sidebar today, the `null` cfdd6ab replaced in the coach), so the icon
  and the count stay where they are in `en`. A `pixels` entry is needed only if the `en` English diff shows a pixel
  change. K1 sweeps the client `chat-list*` states (X3's, `shared-chat.mjs`: a hundred unread) in `en-XA`.
- K1, lines moved since the bullets: loading `testID="loading"` at `src/app/_layout.tsx:125` in place of `app-starting`;
  header titles in `(app)/_layout.tsx` at `:71` 'Settings' and `:73` 'Notifications' (as `{@shared.notify.label.*}` or
  those keys), `:108` 'Community Rules' (`readerTitle('community')` or dropped), and `:74` 'Workouts and units' gets a
  key of K1's, as the coach's `coach.frame.title.units` (F5's page sets the same title itself, `settings/units.tsx:88`);
  Home's waiting line `(tabs)/index.tsx:815` (PLAN says `:812`) is one message with `{when, relative}` (kind
  `assembled`, a `pixels` entry if pixels move); the email fit is now `:1067-1077` (`emailSize()`, its comment
  `:1067-1069`) and the address stays `ltr` in `LtrOnly`. `app-lock.tsx:31` calls `biometricKind()`: the code list names
  four kinds and the phone's `other` goes to the `other` branch (C7's kept difference); `biometrics.web.ts` has
  `biometricKind()` already. `sign-in.tsx:57,60` and `sign-up.tsx:92` compare with `isWords()` or `errorKey()`. The tab
  labels keep today's English. No K1 row of `store/claims.md` quotes words.
- K2: loading test ids at `workouts/[id].tsx:169`, `workouts/live.tsx:808`, `workouts/log/[id].tsx:215`; keys for
  the `PlanVideo` titles (`exercise-card.tsx:210`, `workouts/[id].tsx:215,343`) and `lib/workout-videos.ts:15`'s
  error; `prescription()` (`workouts/[id].tsx:292-300`) and `targetLine()` (`exercise-card.tsx:48-57`) become one
  message each, reps that are a number or a range as number arguments (`lib/active-workout.ts:251-256`'s pattern),
  other reps as stored; `plan.tsx:826-827` is one message with `{when, relative}`. `exerciseName(row)` only where a
  row has a key, never matched by name (Train 1 kept difference). `durationLabel` (`lib/workout-log.ts:138`) takes
  C3's shape (coach `lib/progress.ts:253-257`): `fmt().duration(…, 'short')` as a `{duration}` argument, listing
  "1 h 05 min" becoming "1 h 5 min". `daysLabel` (`lib/plan.ts:128-134`) is K2's own choice, not C3's: the coach
  joins the short names with its separator key (`coach.records.plan.dayList.separator`, 'Mon · Wed · Fri'), while
  the client writes a list, 'Mon, Wed and Fri'. K2 keeps a list: keys for Any day and Every day, the short weekday
  names joined by `fmt().list(…, 'and')`, and `k2.json` lists the English that changes (in `en` for the United
  States, 'Mon, Wed, and Fri').
- K3: loading test ids at `book.tsx:501`, `trainers/[id].tsx:196`, `trainers/index.tsx:257`,
  `components/trainer-week.tsx:434`; `PersonMenu` gets `trainer.full_name || trainer.business_name || ''`
  (`trainers/[id].tsx:235,421`), and `displayName()`'s 'Trainer' (`lib/trainers.ts:142-144`) a key where it shows
  alone; `leadLabel` (`lib/reminders.ts:33`) on `unitText(n, 'minute' | 'hour' | 'day')`, so "1 day" stays (C4's
  kept difference). Reminders are already set again on a change of language (`lib/notify.ts:107-119`, X5's): K3
  adds nothing for that line of its "Also". K3's one place of `formats.md` 3.7 is `session-row.tsx:79`
  (`dayMonthShort(start).split(/\s/)[1]`), as PLAN's "Also" says; `lib/sessions.ts` (`formatTime`, `formatDay`,
  `:104,109`) and `isPhoneNumber` (`lib/trainers.ts:296-316`) are helpers in the inventory's tables, rebuilt in
  extraction step 4.
- K4: loading test ids at `habits.tsx:601` (Train H moved it from `:438`), `health.tsx:127`,
  `progress/check-in.tsx:328`, `progress/photos.tsx:251` (in place of `photos-today-loading`); the signed changes at
  `progress/index.tsx:85` and `habits.tsx:301` (PLAN says `:239`) use the sign option. The health form calls
  `healthQuestion(q.key, q.question)` (the bullet wins over PLAN's `healthQuestion(key)`) and saves with
  `save_health_form_v2(..., p_locale: healthLocale())`, `save_health_form` on PGRST202 (`lib/my-health.ts:37` still
  calls v1). The diary row is now `(tabs)/nutrition.tsx:378` (title), `:379` (subtitle) and `:388` (spoken label),
  one line below the bullet's: one `assembled` message each, `{amount, number}` with the unit as a code (C3's shape),
  `foodName()` for stored names, M1a's `isolate()` gone; `nutrition/search.tsx:90` and `nutrition/scan.tsx:43`
  prefill empty when `foodName()` maps the name. `search.tsx:207` becomes one message with C3's English,
  "{@shared.food.credit}. Products from your region show first." (listed), and `:23` stops importing `FOOD_CREDIT`.
  `lib/nutrition.ts:28,46,53,66,72` throw codes, not words.
- K5: `settings-parts.tsx:327` (BiometricRow) calls `biometricKind()` with whole sentences (C7's four-kind code
  list); `settings/help.tsx:20,28,36` and `:44` use `readerTitle(...)`, and `:57`'s private-testing line goes into
  K5's catalogue; `stories/[author].tsx` (`:227-346`) as the bullet says; `reel/[id].tsx:131,138` get keys;
  `timeAgo` (`lib/posts.ts:68-75`) is the coach's shape (`fmt().unit(…, 'narrow')` for minutes and hours, keys for
  days and now), same output in both apps; `ACCENTS[name].label` (`theme.ts:10`) holds `client.settings.accent.<name>`
  and keeps the name `label`; the Chats invite count (`(tabs)/chats.tsx:60,63`) is a plural; `lib/days.ts:9-33` on
  `fmt()` with its signatures kept (its helpers are in the inventory's helper table, `formats.md:118-124`; it has no
  3.7 place). K5 checks the client's `ring()` (`lib/chat-live.tsx:226-251`) against C2's fix (coach
  `chat-live.tsx:135-140`). `theme.ts` is the accent names and the font stack `SANS` (`:243`), which gets the coach's
  `// i18n-ignore: a font stack, not language` (coach `theme.ts:242`); `settings-parts.tsx` all but F5's units parts.
- K5, `lib/posts.ts` beyond `timeAgo` (11 findings at the train base): as C7 did in the coach, it removes
  `REPORT_REASONS` (`:48-55`, read by nothing: `report-sheet.tsx` imports owner-rules' list) and keeps the
  `ReportReason` type; `authorName()` (`:63-65`) stays English and unchanged, with the coach's `// i18n-ignore: English
  for the owner centre's English sheets (decision 19)` on `:64` (coach `posts.ts:60`; Train 1 Follow-ups).
- `i18n-ignore`: only for text that is not language (extraction step 5), besides `authorName()`'s (decision 19, as
  above). K5 is given coach `src/lib/supabase.ts:32,42,74,75` ('AbortError', 'Network request timed out',
  'Authorization', 'Network request failed'), the same lines as the client's: each gets the same `// i18n-ignore:
  <reason>` in both apps, and no other coach line.
- `store/claims.md`: K3 changes rows `:18` (`book.tsx`, "Uses your pack · ") and `:36` (`invite-code-sheet.tsx`,
  "You’re connected with "), K4 row `:33` (`health.tsx`, "Saved. Your trainers can see it."), each to the key the
  file then names, and only those rows. K5 keeps `APPEARANCE` and `ACCENTS` (row `:38`); K1 and K2 change none.
- `contract.mjs` KNOWN, removals only, each named in the report: K2 `my_plan_workout`, `my_plan_workout_v2`,
  `finish_workout`; K3 the two `book_slot` entries, `cancel_my_session`, `accept_trainer_invite`; K4
  `my_nutrition_plans` and the `nutrition_plans` 901 seed value. `book_series` is called only by coach
  `lib/repeats.ts`, so it is no K package's. Two removals in one hunk are both kept at the merge.
- `e2e/known.json` (the conductor's, removals only): K3's report says whether `trainer@360` and `trainer@390` ("Three
  moves for stronger knees") still fail, K5's whether `chats@360` ("Yes, by the boathouse. Bring water.") does.
- English changes: K4's `k4.json` lists the food rows on `nutrition` and the `notify-food-*` states (X5's), which
  replace `m1a.json`'s 32 client entries; K3's own changes on `trainer` and `trainers` go into `k3.json` beside
  `m2a.json`'s four.
- The conductor at Train 3's merge step: after K1 and K5, remove `biometricName()` (`lib/biometrics.ts:26-41`,
  `biometrics.web.ts:6`, both apps) and `shared.account.biometrics.faceUnlock`, `.fingerprint`, `.other`
  (`i18n/en/shared/account.json:259-273`); after K4, `FOOD_CREDIT`, `readCredit()` and its listener
  (`lib/food.ts:342-347`, both apps); after K5, the literals baseline (`literals.mjs --write`) records both apps'
  `lib/supabase.ts` at `no-literal-text` 4 → 0 and `i18n-ignore` 0 → 4, which `literals.mjs` allows because
  `no-literal-text` falls as much; `m1a.json`'s 32 client entries go once `k4.json` describes the rows.
- Not Train 3's: the `formats.md` 3.7 places of the twins `lib/chat.ts:276-277` (X3) and
  `components/day-summary.tsx:118` (X5) were Train 1's (`lib/food.ts` has none); X5's MacroBar, `ui.tsx`'s caps and the
  date interval style stay with Train 4 and the M package named in Train 2's Follow-ups. `legal-content.ts` and
  `owner-entry.tsx` show English in `en-XA` by decision: reports name them.

### Notes for Train 3

- Train 2's "Notes for Train 2" apply with K in place of C: `keepDir` on a `View` with a language mark, KNOWN
  removals only, a `pixels` entry for an `assembled` sentence that moves pixels, state names unique in
  `e2e/screens/client`. Texts whose numbers became arguments show as 'neither' in `provenance.mjs`: list them with
  screen "". An `onLayout` handler reads props and state through a ref (react-native-web calls stale handlers).
- Shared keys used directly (`shared.blocks.loading` and the like) are allowed, as in Train 2.
- `node e2e/run.mjs english --base <train base>` on a detached checkout takes `--id k<n>`; the gate needs `npm ci` in
  `site/` in a fresh worktree.

### Train 3 packages and reviews

| Package | Handover | Report | Review |
|---|---|---|---|
| K3 booking, sessions and trainers | f068c2c | 2dc5f94 | six blocking findings (`shareEmail()` handing isolation marks to the share sheet; `waiting-sheet.tsx:93` passing `ago()`, a t() result, into "Asked {ago}"; `distanceLabel()`'s t() result passed as a text argument; `trainer-week.tsx`'s day summary inside `daySpoken`; the settings trainer screens putting the stand-in inside sentences; 48 sweep failures outside `e2e/known.json`) and three minor, fixed (2bcc9df, 1c2a5b5, 932461d); second review: one blocking finding (the ask sheet's refusal key had no test) and four minor (`lib/booking.ts`'s `i18n-ignore` notes, Book's toast taking the name differently, no state for a trainer with no name, "Trainers in" as the town sheet's title), fixed (ecf6ea3, d8d6575, f068c2c); third review: merge, with two minor findings (K2's waiting-row subtitle cut at 360 px; `client.booking.answer.timeWords`; below) |
| K4 food, habits, health and progress | b68c15a | f8479b7 | two blocking findings (`health.tsx` and `progress/check-in.tsx` comparing `trainerTitle()`'s display text with the English stand-in; `replyWho()`'s stand-in with no unit test) and two minor (`client.progress.photos.full` and `client.food.custom.badBarcode` counting with no plural; `knownStandIns()` walking every string of `error-map.json`), fixed in b68c15a (first handover c03dfbe); second review: merge, with no finding |
| K2 workouts and Plan | fcb2209 | fa1b587 | two blocking findings (the live states started at page load, so the English check differed from run to run; the history row's date passed as formatted text) and three minor (the waiting row's spoken `{time}` as text, `lastTimeLine`'s separators, the exercise number in ASCII digits), fixed in fcb2209 (first handover de2fff3); second review: merge, with two minor findings (`lastTimeLine`'s separators; WaitingRow's ' · ' title; below) |
| K1 start, sign-in, invites and Home | 3fff901 | 6b7dc49 | merge on first review, with five minor findings (`k1.json`'s `tickAgain` 'before' and `answer.time` kind; `answerText()` repeating K3's `answerLine()`; Home's next-session day and range as text, and the year selects by the device clock; no harness state for the app lock; below) |
| K5 Chats tab, reels, Settings and the rest | 93bfab4 | 6585526 | one blocking finding (four `k5.json` entries carrying the whole catalogue entry as `after`, which `provenance.mjs` and `english.mjs` skipped without a word) and three minor (the reel author line "You" clipped in `en-XA` at 360 px on two screens, X4's file; `social-comments-report` at 1280 px differing in pixels only; `theme.note` and `calendar.inCoach` quoting labels as plain words), fixed in 8215cb5 and 93bfab4 (first handover 84d2ba6, made after the container restart; 33c1e5e before it); second review: merge, with two minor findings for the conductor (the `known.json` entry for the reel line; the coach's pixel differences between byte-identical builds and the intermittent `social-comments-report`; below) |

Every review found the changed files inside the package's Owns list (with "Decisions for Train 3"); K2's, K3's and K4's
new tests (`tests/workouts-words.test.ts`, `tests/booking-keys.test.ts`, `tests/food-plan-stand-in.test.ts`) and K1's
`tests/start-keys.test.ts` are new files the decisions allow. No file is changed by two packages, except
`store/claims.md`, where K3 changed rows `:18` and `:36` and K4 row `:33`, as given. The minor findings are below: kept,
sent to M3a or M3b, or the merge step's.

### Merge

- `worldwide-merge-3` from the train base 0a8b988: K4 (f8479b7), K3 (2dc5f94), K2 (fa1b587) and K1 (6b7dc49), each at
  its report commit, merged with `--no-ff` in that order (9fd7eb7, cba10d1, e74969a, 7dded19), with no conflict.
  `store/claims.md`, changed by K3 (rows `:18`, `:36`) and K4 (row `:33`), merged clean.
- K5 (6585526, handover 93bfab4) merged with `--no-ff` as 6f5ac82 after its second review, with no conflict: none of the
  32 files K5 changed was changed by K1 to K4 or by pass 1 (`comm` over the two `git diff --name-only` lists). The
  after-K5 edits of "For the merge step" follow in the next commit (the one that fills this row), with its checks.
- Checks on 7dded19 (the four merged; the merge worktree's `apps/client/node_modules` must be the one with
  `react-native-health-connect`, H1's dependency, or the client's `tsc` and two health tests fail; `expo lint` caches
  its results between runs, so after a `node_modules` change it runs with `--no-cache`): client `npm run i18n` 2,119
  keys, `tsc` clean, 332 tests pass, `expo lint` 0 errors; coach `npm run i18n` 3,031 keys (hash 81ecbfad31e30898, the
  base's), `tsc` clean, 406 tests pass, `expo lint` 0 errors; `check.mjs` 4,305 English messages with 0 errors and 0
  warnings; `check.mjs --twins` 153 files, none differing; `literals.mjs --check` passed (`no-literal-text` 226,
  `no-plural-ternary` 6, `no-concat-text` 2, `i18n-ignore` 73); `raises.mjs --check` (14 raises) and `--check-map` (454
  agree); i18n tests 460 pass; e2e tests 109 pass (6 skipped); scripts tests 35 pass; `store/check.mjs` passed
  (`contact.email` still empty, the review-notes placeholders); `contract.mjs --only functions` passed with 27 KNOWN
  differences (below); `i18n/tools/build.mjs --site --store --native --check` and `scripts/legal/build.mjs --check`
  pass (the generated files match).
- contract's KNOWN entries that stayed. Decisions for Train 3 expected K2, K3 and K4 to remove them, but each still
  differs, because a base fixture or handler row differs from the database, and the K packages own neither:
  `my_nutrition_plans` (`contract.mjs:1578`) and the `nutrition_plans` 901 seed value (`:1569`), both from `base.mjs`'s
  plan row, which `nutrition_plans_meals_check` refuses; the two `book_slot` entries (`:1587-1588`),
  `accept_trainer_invite` (`:1603-1608`) and `cancel_my_session` (`:1609-1614`), all four from
  `e2e/fixtures/base/functions.mjs` (`client-booking.mjs` defines no RPC handler); `my_plan_workout` and
  `my_plan_workout_v2` (`:1576-1577`), from `base.mjs`'s exercises rows, which the database refuses
  (`exercises_video_path_check`); `finish_workout` (`:1589`), because the base fake leaves out `ticked`. The exercises
  rows also keep the four `exercises` seed values (`:1563-1566`) and the four coach answers that follow from them
  (`assign_program`, `assign_workout`, `copy_program`, `copy_workout`, `:1571-1574`). `save_health_form_v2` compares
  without a KNOWN entry. No K package added a KNOWN entry. The fixes are M3a's: 17 entries go (K4's report 7.3 and 2;
  K3's report 4.3; K2's report 3.1); `use_voltrix_template` (`:1575`), `paused_people`, `book_series` and
  `start_my_trial` stay for their own reasons.
- The fake keeps no trainer with a blank business name (K3's report 4.9): the database's trainer functions require
  `business_name is not null` and the fake's `listTrainers` filters the same way, so the ask sheet's, the profile's and
  the invite card's "this trainer" sentences stay unreached by a state, as the conductor decided. They are checked by
  the catalogue tools and `tests/booking-keys.test.ts`.
- Checked on the merged tree, nothing left to do (one line each, with the line that shows it):
  - K2's `plan.tsx` no-name wording: "Book with Your" and "With Your trainer · asked …" are replaced by an `unknown`
    branch (`client/workouts.json:433` `{trainers, select, named {Book with {name}} unknown {Book with your trainer}
    other {Book a session}}`; `:513` `plan.request.line` `unknown {With your trainer · ...}`; `plan.tsx:805` `trainers:
    bookFirst === null ? 'many' : bookFirst ? 'named' : 'unknown'`; `:910` `firstOf(request, '')`; `:340`
    `firstNameOf(trainerNameOf(trainer))`) (K3's report 4.10).
  - K1's header titles and tab labels are keyed, which K2's, K3's and K4's `en-XA` sweeps saw in English before (Book a
    session, Trainers, Settings, Habits, Health form, Progress photos, Weekly check-in, History; Home, Plan, Nutrition,
    Chats, Reels): `(app)/_layout.tsx:83` `t('client.home.frame.title.book')`, `:84` `healthForm`, `:89` `history`,
    `:92-94` photos, check-in and habits; `(tabs)/_layout.tsx:94-98` `client.home.tab.home`, `.plan`, `.nutrition`,
    `.chats`, `.reels` (K2, K3, K4).
  - K2's Plan texts, which K3's `en-XA` states showed in English (Workouts, Sessions, "Book with Thandi", "WAITING FOR
    AN ANSWER", "With Thandi · asked …"), are extracted: `plan.tsx:803-806` `client.workouts.plan.book.title`, `:930`
    `client.workouts.plan.request.line` (K3).
  - `seen-by.tsx` (K4's) is keyed: `:35` `client.progress.seenBy.onlyYou` / `.trainers` (K2).
  - A session's status "Done" (K3's `lib/sessions.ts`, shown through `session-row`) is keyed: `lib/sessions.ts:77`
    `completed: 'client.booking.status.completed'` (K2).
  - The "Your trainer" stand-ins of K3's `trainerName()` and `trainerTitle()` are keyed and shown only where a name
    stands alone; K1's and K2's sentences pass '' and use their own `unknown` branch, and K2 uses `trainerTitle()` only
    for the chat screen's name parameter: `lib/sessions.ts:84` `yourTrainer()`; `lib/book-times.ts:141`
    `client.booking.trainer.unnamed`; `lib/trainers.ts:250`; `plan.tsx:370` `trainerTitle(one)` (K1, K2).
  - `formatDay()`'s "Today" and "Tomorrow" go through the core: `lib/sessions.ts:120-121` `relativeDay(date, today)` /
    `longDate(date, today)`, `lib/format.ts:140` `relativeDay` (`format.app.day.*`) (K1).
  - Home's components K1 saw in English are keyed: SessionRow (`session-row.tsx:73` `client.booking.row.subtitle`), the
    invite card (`invite-card.tsx:66` `client.trainers.invite.label`), the trainer circles (`trainer-circle.tsx:53`
    `client.trainers.circle.spoken`), the cancelled notice (`cancelled-notice.tsx:67`
    `client.booking.cancelled.notice`), the session sheet (`session-sheet.tsx:114` `client.booking.sheet.cancelTitle`)
    and the waiting sheet (`waiting-sheet.tsx:57` `client.booking.waiting.withdrawTitle`) (K1).
  - `store/claims.md` rows `:18` and `:36` (K3) and `:33` (K4) name keys (`client.booking.book.pack`,
    `client.trainers.code.connected`, `client.progress.health.saved`); row `:38` (`APPEARANCE`, `ACCENTS`) is kept for
    K5 (K3; Train 1 Follow-ups).
  - W1's `site/invite.json` `quote.inviteCode` (`:118`) and `quote.home` (`:124`) are `{@client.home.inviteCode}` and
    `{@client.home.tab.home}` (K1; Train 1 Follow-ups).
  - The client tab badge is keyed and has the coach's room for its count: `(tabs)/_layout.tsx:71-72` `ICON_ROOM = 64`,
    `ICON_GROW`, `:74` `client.home.tab.badge`, `:149` `tabBarIconStyle: { width: ICON_ROOM, marginHorizontal:
    -ICON_GROW }`, `:155` the badge's `end` with `ICON_GROW` (Train 2 Follow-ups).
  - The loading placeholders: K1 `src/app/_layout.tsx:125` `testID="loading"` in place of `app-starting`; K2
    `workouts/[id].tsx:202`, `workouts/live.tsx:837`, `workouts/log/[id].tsx:234`; K3 `book.tsx:548`,
    `trainers/[id].tsx:203`, `trainers/index.tsx:308`, `components/trainer-week.tsx:468`; K4 `habits.tsx:638`,
    `health.tsx:147`, `progress/check-in.tsx:373`, `progress/photos.tsx:249`, and `photos-today-loading` is gone (`grep`
    finds 0) (Train 1 Follow-ups).
  - K1's sign-in and sign-up compare with `isWords()` (`sign-in.tsx:58`, `sign-up.tsx:99`), tested by
    `apps/client/tests/start-keys.test.ts`; K1's app lock calls `biometricKind()` (`app-lock.tsx:36`) (Train 1
    Follow-ups).
  - K1's `(app)/_layout.tsx`: "Community Rules" through `readerTitle('community')` (`:109`), and the Settings and
    Notifications titles as `{@shared.notify.label.settings}` and `{@shared.notify.label.notifications}` (`:72`, `:74`;
    `home.json:18`, `:28`) (Train 1 Follow-ups).
  - K3's PersonMenu gets '' for no name (`trainers/[id].tsx:438`), and `displayName()`'s "Trainer" is keyed
    (`lib/trainers.ts:199` `client.trainers.unnamed`) (Train 1 Follow-ups).
  - K2's workout videos: the error is keyed (`lib/workout-videos.ts:17` `client.workouts.video.loadFailed`) and the
    titles are selected by kind (`exercise-card.tsx:220` `kind="demo"`); "sets × reps" is one message with reps as
    number arguments (`exercise-card.tsx:59` `repsArgs(target.reps)`, `lib/plan.ts:181-189`) (Train 1 Follow-ups).
  - K4's health form: `healthQuestion(q.key, q.question)` (`health.tsx:175`), `save_health_form_v2` with `p_locale:
    healthLocale()` (`my-health.ts:46`), `save_health_form` on PGRST202 (`:48`) (Train 1 Follow-ups).
  - K4's diary rows are assembled messages with `foodName()` (`(tabs)/nutrition.tsx:402`, `:404`
    `client.food.diary.row`, `:418` `rowSpoken`), and the search prefill is empty when `foodName()` maps the name
    (`nutrition/search.tsx:90`); the search credit is one message (`search.tsx:220`, `client/food.json:322`
    `{@shared.food.credit}. Products from your region show first.`); `FOOD_CREDIT` had no importer left, and pass 1
    removes it (below) (Train 1 Follow-ups).
  - K3's `leadLabel` is on `unitText()` (`lib/reminders.ts:43-45`) (Train 1 Follow-ups).
  - K4's `lib/nutrition.ts` throws the database's error or catalogue words, never English (`:25`, `:52`, `:72` `throw
    error`; `:34` `shared.food.sheet.noCalories`; `:59` `shared.food.sheet.amountTooSmall`) (Train 1 Follow-ups).
  - Texts whose numbers became arguments are listed with screen "" (counted with node: `k1.json` 458 entries, 36 with
    screen ""; `k2.json` 671, 32; `k3.json` 784, 86; `k4.json` 528, 68); K5's is still to come (Train 1 Follow-ups).
  - "Notes for Train 3" bullet 1 (`keepDir`, KNOWN removals only, `pixels` for assembled sentences, unique state names,
    'neither' texts with screen "", `onLayout` through a ref) was met by K1 to K4, by their reviews: the screen ""
    entries above, no KNOWN addition (only the rows that stayed, `:1563-1614`), the four ownership checks passed. Bullet
    2: shared keys are used directly (`book.tsx:548` `shared.blocks.loading`). Bullet 3: every package passed `--id` on
    its detached checkout, and `packageId` (`e2e/lib/english.mjs:47-54`) already stops with 'pass --id <package>; the
    branch … does not name one', so no tooling change is made.
  - K4 left H1's keyed Steps card and consent sheet (`client.health.*`, `captionOf`) unchanged; the habits and health
    form texts went to `client/progress.json`, and `client/health.json` and `h1.json` are unchanged. The signed change
    is at `habits.tsx:301` (PLAN says `:239`). Nothing of K4's spec is left; the removals that follow K4 are the
    conductor's (below) (K4's report 1, 6).
  - K3 added nothing to set reminders again on a change of language (PLAN K3 "Also"), because X5's
    `lib/notify.ts:107-119` already does it (K3's report 1; Decisions for Train 3).
  - K3's correction of a review fact: `loadBookingInfos()` is called, by `loadInfosFor()` (`lib/booking.ts:147`, the
    call at `:150`), which Home and Plan use. It stays and throws code-only errors (code `'malformed'`) with no
    `i18n-ignore` (K3's report 1b.2).
  - `book_slot`'s callers already read the database's shape: `book.tsx:249` `answer.kind === 'booked'`, and K3's hook
    (`client-booking.mjs:197`) answers like the database; only the base fake's handler (`functions.mjs:1722`) answers
    `{ status, … }`. So M3a's change of the fake moves no app code (K3's report 4.3).
  - Twins (Decisions for Train 3): no client file changed by K1 to K4 has become identical to its coach copy (`cmp` over
    `git diff --name-only 0a8b988..7dded19 -- apps/client/src`), so nothing is added to `i18n/twins.json`. Checked again
    after K5 (below).

### Differences from DESIGN.md, kept

- K3: `leadLabel` (`lib/reminders.ts:43-45`) is built on `unitText(n, 'minute' | 'hour' | 'day')` ("10 min", "1 hour",
  "1 day"), not a catalogue plural. The English is kept (C4's kept difference); the Train 1 bullet wins over PLAN K3's
  "as a plural".
- K3: the relative time of a sent request (`trainers/[id].tsx`, `client.trainers.page.sent`) is a select on its age:
  `now` as `{@format.app.ago.justNow}`, `recent` as `{when, relative}`, older as "on {when, date, dayMonthShort}". So
  "Request sent just now" and "on 12 Oct" stay, the coach's shape; `client.booking.waiting.asked` takes the same shape.
  PLAN K3's "Also" said plain `{when, relative}`.
- K3: `distanceLabel` is in km or miles by the weight unit (`unitText(…, 'kilometer' | 'mile')`), with "Under 1 km away"
  kept as a select: `distanceParts(km, unit)` returns `{ size: 'under' | 'over', distance }`. The English is kept.
- K3, readings: (1) the month under a session row's day is a catalogue select on the month's code
  (`client.booking.row.month`, `session-row.tsx:104`), because no date style gives a month alone; (2) "don’t" takes the
  typographic apostrophe (`booking-settings-trainer-archived`, listed in `k3.json`); (3) the no-name wording is fixed,
  not copied: 59 `change` sentence entries, 35 of them no-name. "your trainer" stands where English puts it, "this
  trainer" on a profile, the ask sheet and the invite card, and "Trainer" on a card or circle; standing alone,
  `client.booking.trainer.unnamed` reads "Your trainer" and `client.trainers.unnamed` "Trainer". "Message Your trainer"
  and "Your cancelled your session" are corrected. 1263 km becomes "1 263 km", and 12-hour times come from the format
  core; (4) `bookingRefusal` moved from `lib/booking.ts` (PLAN's `:219-223`) to `lib/book-times.ts`, and
  `NOT_TAKING_KEY` is exported beside `REFUSAL_KEYS`.
- K2: `ActiveWorkout.trainerName` (`lib/active-workout.ts:73`) used to hold `trainerLabel()`. A workout started before
  the update with a nameless trainer still holds "Your trainer" and shows "Note from Your trainer" until it is saved or
  discarded. New workouts store null (`active-workout.ts:342` `trainerName: trainerNameOf(item) || null`). A known
  limitation; no change is asked.
- K2: `lastTimeLine` (`components/exercise-card.tsx:37-52`) still writes the `{sets}` text argument of
  `client.workouts.card.lastTime` in code: numbers in the person's digits, joined by ' × ' and ' · '. The message's note
  says what `{sets}` holds, and the separators stay until messages can take a list (DESIGN 1.9; `fmt().list` would
  change the English). Follow-ups below (K2's review minor 1).
- K4, reading 1: `lib/nutrition.ts` "throw codes". The database's own error is thrown as it came (`plainError()` reads
  its code). The two mistakes that are not the database's (no calories, an amount of 0) throw the shared food sheet's
  sentences, `shared.food.sheet.noCalories` and `amountTooSmall` (`nutrition.ts:34`, `:59`), as the Follow-ups bullet
  allows.
- K4, reading 2: `max` is set only where three choices share a phone's width: the chart ranges `weight.chartRange` (11)
  and the poses `pose.front`, `side` and `back` (10, also the photos page's tabs). The other fixed-width places
  (measurement tiles, photo labels, the photo viewer's buttons) wrap instead.
- K5, reading 1: "Calendar link" in `client.settings.calendar.inCoach` stays plain words where DESIGN 1.3 would quote
  `{@coach.settings.rows.calendar.title}`: the sentence has a no-break space between the two words and the coach's label
  an ordinary one, so the reference would change the English (`provenance.mjs` reported 1 neither on the try), and it
  would be the first reference from a client catalogue into a coach one (none exists in `i18n/en/client`). `theme.note`
  quotes `{@client.settings.theme.system}` and the sentence's "Settings" quotes `{@shared.notify.label.settings}` (K5's
  review minor 4, fixed for two of the three in 93bfab4). FZ-b decides the third (Follow-ups).
- K5, reading 2: the sentences only a phone shows (Face ID and fingerprint on the lock row, the Android and iPhone reel
  words, the camera permission) have no web state, because `lib/biometrics.web.ts` answers null and a browser has no
  camera permission sentence; `apps/client/tests/settings-keys.test.ts` checks their English instead (rule 9 asks for a
  state where the harness can show the sentence) (K5's report 5).
- Twins, checked again after K5 (Decisions for Train 3): `cmp` over the 23 client source files K5 changed finds none
  identical to its coach copy, so nothing is added to `i18n/twins.json`. `lib/biometrics.ts` and
  `lib/biometrics.web.ts`, twins already, stay identical after the merge step's removal below.

### Sent to M3a and M3b

- M3a (the base fake and fixture, the contract, the harness and the English tool): `base.mjs`'s exercises rows that the
  database accepts, then the KNOWN `exercises` seed values, `assign_program`, `assign_workout`, `copy_program`,
  `copy_workout`, `my_plan_workout` and `my_plan_workout_v2` go (K2); the base fake's `finish_workout` returning
  `ticked`, then KNOWN `finish_workout` goes (K2); `base.mjs`'s `nutrition_plans` meals passing
  `nutrition_plans_meals_check`, then the 901 seed value and `my_nutrition_plans` go (K4); the base fake's `book_slot`
  answering `{ kind, starts_at, … }`, `accept_trainer_invite` refusing another email's invite with 22023,
  `cancel_my_session` refusing with 22023 for a trainer with no booking rules, then their four KNOWN entries go (K3);
  K3's no-name Plan states without the `noRequests` hook, so the no-name waiting row and "Book with your trainer" show
  (K3's report 1b.4, the conductor); a workouts state with a previous log, so `lastTimeLine` is drawn (K2); the
  harness's press fallbacks checked (every `press(page, id, english)` whose id is not in the app, as K3's
  `sessions-past` was; the conductor, below); optionally a harness state for the app lock (K1); `english.mjs` matching
  whole lines (K2); the readiness wait for the coach pixel flakes on byte-identical builds (K1, K3, K4) and for
  `social-comments-report` and `legal-signup-read-again` (K2); optionally the export refusing to run while `npm run
  i18n` rewrites the bundles (K3).
- M3b (client app fixes): one copy of the answer notice's sentences, option B (K1's and K3's reviews; the conductor's
  decision below): K3's uncalled `answerLine()` goes with `client.booking.answer.time`, `.training` and `.timeWords`,
  and K1's `answerText()` stays; Home's `client.home.next.spoken` taking the start as a date argument (K1's review); a
  "this year" helper in the format zone for `shortDate` and the year selects (K1's review); Plan's WaitingRow title as
  one message (K2's review); the client web header's "Go back" through the coach's `webBack()` (K2).
- M3c (after K5), not run: K5's report and review add no item that needs app or harness code. The `known.json` entries,
  the `biometricName()` removal and the literals baseline were the conductor's at the after-K5 commit; the coach's count
  messages and the label reference are FZ-b's, the comments sheet's pixels and the page title FX-a's, and the
  `calendar-book-blocked` scroll race M3a's (81a5c40). The after-K5 sweeps show nothing unaccented from `lib/days.ts` or
  the Settings page, so M3c's two "whatever is left" items are empty, and its one remaining item, the app lock state,
  goes to Train 4's harness work (Follow-ups). PLAN.md's M3c records the decision and keeps the spec for a later need.
- Not a package's: `FOOD_CREDIT`, `readCredit()` and the listener (both apps' `lib/food.ts`), removed in pass 1 (K4;
  Decisions for Train 3); K3's `booking.mjs` pressing the Past tab by its test id, fixed in pass 1 (below).

### Follow-ups

- Train 4 (FX-a; Train 2's Follow-ups already hold it): round the sell-pack sheet's position to whole pixels in
  `components/sheet.tsx` (identical in both apps) or `sell-pack-sheet.tsx`. The sheet rests at a fractional height
  (134.53 px at 390), and the `money-sell*` states differ from themselves by up to 894 px. M3a works only on the
  readiness wait (K3's report 4.4).
- Train 4 (FX-a): EmptyState's compact title (`components/ui.tsx:1603` `titleLines={2}`, identical in both apps) is
  capped at two lines. "No session booked" beside Book needs three in `en-XA` at 360 and 390 px, so Home builds the same
  Group/ListRow itself with `titleLines={0}` (`(tabs)/index.tsx:771-775`). Train 2's Follow-ups and Decisions for Train
  3 leave `ui.tsx`'s caps to FX-a, which reverts Home's own row to EmptyState in the same package, as it does for
  RoomyEmpty (K1's report 5.4).
- A later release (a core change): `lastTimeLine` (`exercise-card.tsx:37-52`, ' × ' and ' · ' at `:42`) still builds the
  `{sets}` argument of `client.workouts.card.lastTime` in code. Move the separators into the catalogue once messages can
  take a list, or through `<T>` pieces. Today a per-set message would pass a t() result into t()
  (`voltrix/no-concat-text`, DESIGN 1.9), and `fmt().list(…, 'unit')` would change the English to ', ' and read
  ambiguously with decimal commas (K2's review minor 1).
- Train 4 (freeze): `e2e/known.json`'s `reel-view` "You" author-line entries and the `programs-program-copied` entries
  from Train 2 stay until their conditions in Train 2's Follow-ups are met.
- Train 4, before its packages start (the conductor's tooling): `train.js` tells each package to keep its scratch files
  under `scratchpad/<id>-<runid>/`. The scratchpad is shared, and other sessions overwrote K1's `owned.txt` and K2's
  file list. The change is to the workflow script, not to a repository file (K1, K2, K3).
- The coach has the same device-clock year test at coach `(tabs)/calendar.tsx:193` (`last.getFullYear() !==
  today.getFullYear()`) and `lib/paid.ts:116` (`d.getFullYear() === now.getFullYear() ? 'thisYear' : 'otherYear'`).
  M3b changes the client's callers and the format twin; a later coach package uses M3b's helper there.
- A harness `press(page, testId, english)` that finds no test id falls back to the English words, so a state that
  pressed a text another package later keyed breaks only in `en-XA` and `ar-XB` (K3's `sessions-past`, below). M3a
  checks the client harness once; Train 4's freeze should grep both harnesses for fallbacks whose id is not in the app
  before its gate.
- Train 4 (FX-a): client `social-comments-report` at 1280 px (X4's comments sheet): 4,301 pixels with the same words in
  K5's author's and reviewer's full client English runs, the same in two later full runs and in 12 runs of the screen
  alone. Intermittent; read as the sheets' fractional resting height (the sell-pack item above). Expect it in a
  full-train English run; `k5.json` has no entry for it (K5's report 6; K5's review minor 2).
- Train 4 (FX-a): page titles that fit a phone's header in a long language. The after-K5 sweep found the client's
  Privacy page's title "Privacy and blocked people" (K1's `client.home.frame.title.privacy`, `app/(app)/_layout.tsx:78`,
  drawn by the Stack header as `h1[role="heading"]`) clipped in `en-XA` at 360 and 390 px (330 px of text in 292 and 322
  px); English and `ar-XB` fit. Both apps' Stack headers draw the title at 17 px on one line (`headerTitleStyle`), so a
  long language gets an ellipsis on a phone; the 7 states that open the page (`settings-privacy` and K5's six
  `settings.privacy-*`) fail the same way. FX-a gives the headers a title that shrinks or wraps (a `headerTitle`
  component with `numberOfLines` and a smaller size when long, in both apps), or shortens the longest titles; a
  `known.json` entry holds the screen meanwhile (After K5, below).
- Train 4 (FZ-b): the coach's `password.short`, `post.reelIntro`, `media.tooLong` and `media.tooBig` (C7) count with
  `{n, number}` beside "characters" and "seconds"; K5's client sentences are plurals, as the coach's sign-up and
  workout-video sentences are. Languages with more than two plural forms need the plural: FZ-b changes the coach's four
  (K5's report 6).
- Train 4 (FZ-b): `client.settings.calendar.inCoach`'s "Calendar link" as `{@coach.settings.rows.calendar.title}` needs
  the no-break space decided (the sentence's against the label's ordinary space) and would be the first client-to-coach
  reference; the coach's own `theme.note` (C7) has "Auto" as plain words where the client's now quotes
  `{@client.settings.theme.system}` (K5's review minor 4; Differences above).
- Train 4 (tooling, the conductor): `i18n/tools/provenance.mjs:544` and `e2e/lib/english.mjs:88` skip an english-changes
  entry whose `after` is not a string, without a word: K5's four entries carrying the whole catalogue object passed
  every check until the review read the file. A shape check of every english-changes file (DESIGN 12.1: `before` and
  `after` strings) belongs in `check.mjs`, or in both tools, before FZ-lock generates ENGLISH-CHANGES.md (K5's review
  blocking 1).
- Train 4 (harness): a state for the app lock (K1's review minor 5; M3a's optional item, not made; M3c's if an M3c had
  run): `lib/biometrics.web.ts`'s `biometricKind()` answers null in a browser, so the lock screen never shows in the
  harness; a state needs a hook there (a query or a fixture flag the web file reads). Both apps'
  `tests/settings-keys.test.ts` check the lock sentences' English meanwhile (K5's report 5).

- Train 4 (FX-a; the sheets' resting position): the coach's `social-comments-report` at 1280 px too. M3a's review
  saw it in 1 of 40 recordings of one build: the report sheet's scrolled content rests 1 px higher with `ready: true`
  (4,029 px), the sheet itself settled, so M3a's wait for the slide does not cure it; `english --base` passes it through
  its second recording, a `sweep --twice` of the state can still fail. If FX-a's rounding does not cover it, round or
  re-set the sheet scroll view's `scrollTop` before recording, or have the state's act scroll to a fixed end (M3a's
  review minor 1). M3b's review met it and the `money-sell*` states' differences in its coach English run (Merge step).
- Train 4 (tooling, the conductor): `english --base` passes two blank builds. When both builds crash at start, every
  screen compares the same; only the pace, about 25 s a screen, showed it in M3b's thrown-away run. A state blank on both
  sides and not listed `blank` should fail (the sweep catches it: "not ready", a page error). The cause there was an
  install copied with `cp -a` from `/home/claude/valtrix`, whose `apps/coach`, `site`, `i18n` and `e2e` installs hold
  stray `node_modules/node_modules` links that bundle React twice; link those installs, never copy them. An English run
  killed at the limit leaves its `e2e/.cache/base/<sha>` worktree registered, and the next run stops with a git error
  until the folder is deleted and `git worktree prune` has run (M3b's report 4, items 6 and 7).
- Train 4 (tooling, the conductor): a recording whose `ready` is false could be opened once more, as `english` opens a
  timed-out one now: the reel's spinner stood where "Turn sound on" is in one recording of the coach's
  `social-share-failed` at 390 px in M3a's full run and did not come back in 48 more (M3a's report 4 and 5).
- Train 4, before its waves (PLAN.md): a time-range argument in the format core, for M3b's four messages on 12-hour
  clocks and in `ar-XB`, and the coach's two year tests with `sameYear()` (M3b's report 4, items 1, 2 and 5; the coach
  item above).

### Notes on the procedure (Train 3)

- `npm run i18n` in an app while the harness exports that app breaks the export, because Metro rewrites the bundles
  mid-export (K3's first English run failed this way at 04:53). Do not run them together in one worktree. An optional
  harness guard is M3a's. The export is cached by its inputs' hash (`e2e/.cache/export/<app>/<hash>`), so once a sweep
  has exported, edits to the tree do not reach it.
- The two-app English diff takes over two hours with two workers, so run `english` per app (`--app coach`, then `--app
  client`) to stay inside the two-hour limit for background commands. K3's first two-app run was stopped by that limit
  after its coach half, and the client half ran again on its own; K1's single run was stopped by a 30-minute limit after
  917 coach screens.
- The coach half of the English diff was not rerun after K3's or K4's review fixes. K3 changed no coach file or coach
  catalogue after its first run (e32667c); K4's coach generated-catalogue hash is 81ecbfad31e30898, the base's, and its
  rerun of the 15 coach states its first run had marked found 13 the same and `money-sell-other-size` and `-paid-now` at
  390 differing again (the sheet flake). The merged tree's English diff (both apps) covers this.
- The scratchpad is shared by the train's sessions. Another session overwrote K1's `owned.txt` and K2's file list, and a
  K2 provenance run read K3's files and had to be repeated. Packages keep scratch files in a folder of their own (K3
  used `scratchpad/k3/`, K2 `scratchpad/k2-wf021/`). The `train.js` change is in the Follow-ups.
- Coach English-diff pixel differences on byte-identical coach exports, which are not changes: C5's `money-sell*` states
  differ at 390. K3's first run had six such states and its rerun four (`money-sell`, `-no-way` and `-no-price` at 390,
  `money-sell-example` at 1280; builds fd3f21540e492d09 and 8e22d67fd9f705cf), with 69 to 894 px in the sheet's chips;
  `k3.json` lists none of them. K4 saw `-other-size`, `-paid-now`, `-moves`, `-ends` and `-no-price`, with 2,371 same
  and 5 `english-pixels` failures. K1 saw `money-owed-mark-failed@1280` and `-nothing@1280` (811 px each, chips) and
  `calendar-booking-preview-unsaved@390` (174 px, which also differs when HEAD is compared with itself). K2's run 1 had
  `social-comments-report@1280` (4301 px, the sheet's slide not settled) and a timeout on `legal-signup-read-again@390`
  on the base build. The same flake as Train 2's Follow-ups (Train 4 FX-a); the readiness fix is M3a's.
- `node e2e/run.mjs english` needs `--id k<n>` on a detached checkout and also on a local branch whose name names no
  package (K4's fix ran on `fix-k4`). `packageId` (`e2e/lib/english.mjs:47-54`) already stops with 'pass --id <package>;
  the branch … does not name one', so no tooling change is made: packages pass `--id`. The gate needs `npm ci` in
  `site/` in a fresh worktree. This applies to the merge step's gate and English diff on `worldwide-merge-3`.
- K4's harness step 1 ran on the base's app (build 62dafc56): 357 screens with 3 failures in `food-search-unnamed`,
  because the step pressed a product by its brand, which the base never shows. `food-scan-unnamed` (f874464) replaced
  the state, and the rerun of the scan states passed 15 of 15. The package was built in two runs, and the conductor
  saved the first run's work (e985611, a89aeff).
- Commit trailers: K4's first-run commits e985611 and a89aeff carry the 'Claude Fable 5.1' Co-Authored-By line from the
  task text, and K4's later commits the system's Opus 5.5 and Claude-Session lines. K2's fcb2209 and fa1b587 carry Opus
  5.5, earlier K2 commits the Fable line. The K1 commits carry the agents' trailer and the merge commits the
  conductor's. No change, as in Train 2 (rule 11).
- No Prettier config is added (K2 asked). K2 found that `--single-quote --print-width 120 --bracket-same-line
  --trailing-comma all` leave its base files byte for byte unchanged; packages that format a file keep its style as
  they find it, and `expo lint` is the check.
- The merge step's verify sweep (`sweep --app client --screens 'booking*,plan*,home*' --locale en,en-XA,ar-XB
  --workers 2` on 7dded19, 957 screens ok): 24 screens failed from one cause. K3's `booking-plan-past`, `-missed`,
  `-done` and `-declined` pressed the Past tab with `press(page, 'sessions-past', 'Past')` (`booking.mjs:299`, `:318`,
  `:324`, `:339`): no `sessions-past` test id exists, so the press fell back to the English word, which worked on the
  base (a literal) and fails since K2 keyed it (`plan.tsx:72-73` `client.workouts.plan.when.past`; the Chips row's ids
  are `plan-when-<value>`, `plan.tsx:825` `testIDPrefix="plan-when-"`, `components/chips.tsx:92`). K2's own states
  press `plan-when-past` (`workouts.mjs:92`, `:123`). The `-missed`, `-done` and `-declined` screens also reported the
  readiness moment passing the 20 s recording moment under load, a consequence of the failed press. Fixed in pass 1
  (below). Neither package's own gate saw it: K3 ran on the base's literal, K2 does not run K3's states.
- The container restarted at 03:17 UTC on 23 December with K5, M3a and M3b building. A workflow does not survive a
  restart; the branches did, pushed after every step as the rule says (K5 at 33c1e5e, M3a 6001210, M3b b94c60d). The
  conductor unlocked the dead agents' worktrees (`git worktree unlock`, then `remove --force`, the nested
  `e2e/.cache/base/*` worktrees first), pruned, deleted the local package branches (a branch checked out anywhere blocks
  the next agent's checkout) and relaunched each package as a new run whose task names the branch head and the logs that
  survived under the shared scratchpad. K5's second run took the finished logs' results into its report (section 2,
  "earlier run") and reran only what was cut; M3a and M3b did the same.
- K5's three fix-round commits carry `Co-Authored-By: Claude Opus 5.6`: a workflow agent's own attribution instruction
  names the model it runs as and takes precedence over the trailer the task text asks for. The merge commits carry the
  conductor's trailer. Harmless; `train.js` can stop asking for a model-named trailer (Train 4's tooling).
- K5's first client English diff shared a scratch file with K1's (the shared scratchpad; Follow-ups above), so it was
  stopped and run again under its own name; no result in K5's report comes from the mixed file.
- The after-K5 sweep's recorded text of `settings-legal` and `settings-privacy-policy` shows that the branch's legal
  texts still carry the registered office address that `main` 81e0528 removed (the Release C base a372cae predates it).
  Nothing built from a `worldwide-*` branch is published or installed until `main` is merged in and the legal texts
  rebuilt (PLAN.md Train 9, REL-1, "Before it"); the sweep's records stay in the conductor's scratchpad.
- `npm run i18n` and `literals.mjs --write` after K5 left the client with no literal text to extract: the baseline's
  `no-literal-text`, `no-plural-ternary` and `no-concat-text` are 0 for every file in scope (After K5, below).
- Pass 2's English comparison (the merge step) showed two things about english-changes entries that the packages'
  own `english --base` runs cannot show. (1) The accessibility tree writes a no-break space as a plain space, so an
  entry whose `after` adds CLDR's no-break space ("30 min") must be whole-line (`lines: true`): without it the entry
  rewrites the `- button "…"` or `- text: …` line of the accessibility tree too, and the comparison fails on a line
  that reads the same (K3's 18 entries on the Settings row and the reminder sentence; 13 screens, 39 recordings). (2)
  An entry is written against its package's base, and the files apply in id order (k1 … k5, m1a, m3a, m3b): K5's
  isolation marks around "30 min" no longer matched once K3's entry had put the no-break space there, so K5's file
  gained a second entry with the no-break space for the visible text (11 screens). `simulate.py` (the conductor's,
  `release-c-conductor/`) applies the train's entries to a snapshot and compares with an `en` sweep record, so a fix is
  checked before the entries are edited.

### English shown in en-XA by decision, and English changes (Train 3)

- English shown in `en-XA` by decision: the health questions and their Yes/No show in English in `en-XA` and `ar-XB`, by
  DESIGN 7.7, because the pseudo-locales are not `healthNative`. They appear under the translated line
  `client.progress.health.inEnglish`, so the `en-XA` sweep shows them unaccented by design (K4). Home's unaccented texts
  in `en-XA` (K1's report 4.3) are data and design: the stories row's author names (`stories-row.tsx:85` is keyed), the
  reminder offer's lead ("10 min", K3's `leadLabel()` through `unitText`, which the pseudo-locale formats in English)
  and the language offer's two lines (its question in the offered language from its peek bundle,
  `language-offer.tsx:26`, and an English line with `langProps('en')`, `:53`). `literals --file` finds 0 in the three
  twins; the merge step's `home*` sweep passes in the three locales.
- K1's English changes: `k1.json` has 458 entries: 36 with screen "" (24 `assembled`, 12 `change` for the no-name
  sentences and "1 of 1 sets" → "1 of 1 set"), 398 per-screen isolation-mark changes on 45 client screens, and 24
  `pixels` entries. Among the assembled sentences, `client.home.today.reply.title` ("New reply from {name}", with "New
  reply from your trainer" for a trainer with no name, in place of `New reply from ${reply.trainer_name}` at
  `today-card.tsx:219`). The answer notice's "midnight" → "00:00" and its 12-hour time are listed as a `change` since
  pass 1 (below).
- K2's English changes: `k2.json` has 671 entries: 15 `assembled` (`client.workouts.workout.line`, `card.target`,
  `history.best.done`, `history.best.heaviest`, `history.log.line`, `live.saved.lifted`, `live.conflict.discard`,
  `live.finishNote`, `live.noteFrom`, `plan.ahead.carriesOn`, `rest.addSpoken`, `video.download`, `video.play`,
  `video.save`, `video.fileName`); 17 `change` entries with screen "" (the no-name sentences, `plan.week.spoken` no
  longer lower-cased, the US list "Mon, Wed, and Fri", `durationLabel` "1 h 05 min" → "1 h 5 min"); 629 per-screen
  changes, 614 of them isolation marks only and 15 also a space or a word; and 10 `pixels` entries for rows that now
  wrap at 360 px, plus `workouts-live-old`.
- K3's English change of wording: `client.trainers.list.townTitle` is now "Choose a town" (was "Trainers in"). `k3.json`
  has a sentence entry and two screen entries for `booking-trainers-towns` ("TRAINERS IN" → "CHOOSE A TOWN"). `k3.json`
  has 784 entries: 86 sentence entries (59 `change`, 27 `assembled`), 657 screen entries on 122 screens, 41 `pixels`.
- K3's no-name wording on screen: four harness states show it (`booking-book-nameless`, `-nameless-requested`,
  `booking-plan-nameless`, `booking-trainer-mine-nameless`). The ask sheet's and the trainer profile's "this trainer"
  sentences, and the invite card's, show in no state: a trainer a person can find or be invited by has a business name
  (the database's trainer functions require `business_name is not null`, and the fake's `listTrainers` filters the same
  way; the conductor's decision above).
- K4: `k4.json` (528 entries, 68 with screen "", 25 `pixels`) names X5's `notify-chart` state with a `pixels` entry
  (`k4.json:4747`). The state shows K4's Progress page: 11 pixels around "9 Nov" in K4's check-in line
  (`client.progress.checkIn.done`) at 1280, listed in c03dfbe.
- K5: `k5.json` (86 entries: 25 with screen "", 10 `pixels`). Words that change (`change`): a trainer with no name on
  the Chats tab's invite says "A trainer has invited you…" (was "Your trainer has invited you…": they are not yet the
  person's trainer); "Message your trainer" and "Messages and calls with your trainer show up here." where the base took
  the first word of its stand-in ("Message Your"); the spoken "Join video call with your trainer"; the spoken likes "1
  234 likes" (`{count, number}`). The rest is `assembled`: whole sentences with U+2068…U+2069 around names and lengths
  and U+2066…U+2069 around the version. `pixels`: `settings.archived` (the archived trainer's line, cut short at 360 px
  on the base, wraps and is 17 px taller) and nine `notify-settings*` and `settings-notifications` screens at 1280 px (9
  pixels around the reminder line's marks) (K5's report 4).
- English shown in `en-XA` by decision on K5's states: the binding legal text (the terms gate on
  `settings.profile-retry` and `settings.calendar-wait-failed`, the community rules on `post-new`; DESIGN 8.1), "Owner
  centre" and "People, reports and controls" (`owner-entry.tsx`, decision 19), and data (names, e-mail addresses,
  business names, a reel caption, dates and lengths). The other packages' texts K5's sweep saw unaccented on its states
  (the tab bar and page titles, the reminder chips, "Video call", "Free" and "Booked", "Book a session") are keyed in
  the merged tree by K1, K2 and K3: `(tabs)/_layout.tsx` reads `labels.*`, `_layout.tsx` `client.home.frame.title.*`,
  `lib/reminders.ts` CLDR units, and `grep` finds none of the literals (K5's report 3 and 6).

### For the merge step

The conductor writes in two passes on `worldwide-merge-3`, as at Train 2. Pass 1 comes before M3a and M3b start and is
the commit that adds this section, so the packages start with it. Pass 2 comes after K5, M3a, M3b (and M3c) are
merged, and ends with the train gate and the publish.

Verified first (on `worldwide-merge-3` at 7dded19, before pass 1; `merge3/sweep1.log` in the conductor's scratchpad):

- K3's 48 sweep failures, the waiting-request subtitle on Plan › Sessions (`[data-testid="plan-waiting-<id>"]` div "With
  Thandi · asked 50 min ago", 194 px in 178 px, cut at 360 px in `en`, `en-XA` and `ar-XB` on the 16 `booking-*` states
  that open Plan with K3's request): gone. K2's 7050113 ("waiting and history rows wrap") is in the merged tree
  (`plan.tsx:930-931` `subtitle={t('client.workouts.plan.request.line', asked)}` / `subtitleLines={0}`), and the sweep
  of `booking*`, `plan*` and `home*` in the three locales at 360, 390 and 1280 px reports no clipped finding and matches
  no `known.json` entry. No `known.json` entry is needed (K3's report 4.1; K3's review minor 1).
- The same sweep found the Past-tab press (Notes on the procedure, above): 24 screens, one cause, fixed in pass 1.
- Home in `en-XA` (the stories row, the reminder offer, the language offer; K1's report 4.3): `home*` passes in the
  three locales; the unaccented texts are data or by design ("English shown in en-XA by decision", above). The stories
  page (`stories/[author].tsx`) is K5's and waits.
- After K5, on the merged tree with the after-K5 edits (`merge3/sweep3.log`, 10:38 to 10:47 UTC): `sweep --app client
  --screens 'habits*,settings*,habits-settings*,social-reel-mine,social-menu-delete' --locale en-XA --workers 2`: 236
  screens, 218 ok, 2 known (`settings.archived`'s trainer name, the entry that stays), 16 failures from two causes: the
  reel author line on `social-reel-mine@360` and `social-menu-delete@360` (the `known.json` entry K5 asked for, added at
  this commit after the sweep had read the file), and the Privacy page's title on the 7 states that open that page
  (`settings-privacy` and K5's six `settings.privacy-*`) at 360 and 390 px, 14 screens (a second entry; Follow-ups
  FX-a). K4's habits states and K5's settings states show nothing unaccented from `lib/days.ts` or the Settings page:
  every line outside a message's brackets in the recorded text is data (names, initials, e-mail addresses, business
  names, a reel caption), a formatted value (dates, the reminder lengths) or the legal text, so M3c's two "whatever is
  left" items are empty (K4's report 3, K3's report 4.5).

Pass 1 (the commit that adds this section):

- `docs/worldwide/english-changes/m1a.json`: its 32 client entries (`food-row.spoken` / `food-row.subtitle` on
  `notify-food-day`, `notify-food-edit`, `notify-food-no-target`, `notify-food-over`, `notify-food-target-failed` and
  `nutrition`) go; the file is `[]`, as `m2c.json` is, which `english.mjs` reads. `k4.json` (528 entries) describes
  those rows now, and K4's client English diff passed reading `k4.json` alone (K4; Train 2 Follow-ups; Decisions for
  Train 3).
- `e2e/known.json`: the client entry `{ check clipped, element div "Three moves for stronger knees", screens
  trainer@360, trainer@390, detail '54 px of lines in 36 px' }` (`known.json:14-23`) goes: K3's sweep records `trainer`
  ok at both widths in `en`, `en-XA` and `ar-XB`, and the reel tile shows the caption whole (up to four lines). Rule 5:
  only the conductor removes entries. 12 entries stay. Checked by `sweep --app client --screens 'trainer' --locale
  en,en-XA,ar-XB --width 360 --width 390` on this commit: 9 screens ok, nothing clipped, no entry matched (`merge3/sweep2.log`) (K3).
- `e2e/screens/client/booking.mjs:299`, `:318`, `:324`, `:339`: `press(page, 'plan-when-past', 'Past')` in place of
  `'sessions-past'` (the Chips row's id, as K2's `workouts.mjs` presses it). Checked by `sweep --app client --screens
  'booking-plan-past,booking-plan-missed,booking-plan-done,booking-plan-declined' --locale en,en-XA,ar-XB` on this
  commit: 36 screens ok, no determinism finding (`merge3/sweep2.log`, 02:04 UTC).
- `node i18n/tools/literals.mjs --write`, as Train 2's pass 1 did: K1's, K2's, K3's and K4's counts fell. The baseline
  now reads `no-literal-text` 226 (was 1,548), `no-plural-ternary` 6 (67), `no-concat-text` 2 (63), `i18n-ignore` 73
  (69); the file loses the client files whose counts are 0 (247 lines). The `supabase.ts` part (`:368` and `:451`)
  comes with K5 (below) (K2).
- `docs/worldwide/english-changes/k1.json`: the `client.start.signUp.tickAgain` entry (`k1.json:321`) quoted 'before' as
  "…more than 10 minutes…". The base says 15: `sign-up.tsx:162` at 0a8b988 reads "It’s been more than 15 minutes, so
  please tick the boxes again.", and the code passes `SIGN_UP_TICKS_MS / 60_000` (`sign-up.tsx:174`). 'before' says 15
  minutes now (K1's review minor 1).
- `docs/worldwide/english-changes/k1.json`: the `client.home.answer.time` entry (`k1.json:2-10`) had `"kind":
  "assembled"`, but its English changes: the base's `time24()` wrote "midnight" and the message gives "00:00", and the
  time follows the person's hour cycle (`{at, time, short}`), so a 12-hour region reads "2:00 PM" where 14:00 stood.
  Its kind is `change` and 'why' names both (rule 8) (K1's review minor 2).
- `i18n/en/shared/food.json` `shared.food.error.barcode`: "Barcodes have {min, number} to {max, number} numbers. Check
  the number and try again." counted `{max}` with no plural (DESIGN 10.2); K4 fixed the same shape in
  `client.food.custom.badBarcode` and `client.progress.photos.full`. It is `{max, plural, one {Barcodes have {min,
  number} to # number.} other {Barcodes have {min, number} to # numbers.}} Check the number and try again.` now, a
  catalogue-only change (the callers pass `BARCODE_DIGITS`: `barcode-scanner.tsx:288` and `lib/food.ts:370`, both
  apps); `npm run i18n` in both apps regenerated the catalogues. The English does not change (max is 14) (K4's review
  minor 3).
- `FOOD_CREDIT`, `readCredit()` and its `onLanguageChange` listener go from both apps' `lib/food.ts` (`:338-347` at
  7dded19, byte-identical; the import loses `onLanguageChange`), and both apps' `tests/food-words.test.ts` lose their
  three `FOOD_CREDIT` assertions (`foodCredit()` is checked the same way). `grep` finds no other user in either app
  (K4's `search.tsx` and C3 stopped importing it). The twins stay identical (K4; Train 1 Follow-ups; Decisions for
  Train 3).
- `docs/worldwide/TRAINS.md`: this section's records, and `PLAN.md`'s M3a, M3b and M3c specs.
- Checks on this commit: client `npm run i18n` 2,119 keys and coach 3,031; `literals.mjs --write` (above); client `tsc`
  clean, `expo lint --no-cache` 0 errors, 332 tests pass (the two `food-words` tests changed); coach `tsc` clean, lint 0
  errors, 406 tests pass; `check.mjs` 4,305 English messages with 0 errors and 0 warnings; `check.mjs --twins` none
  differ; `literals.mjs --check` passed; `i18n/tools/build.mjs --site --store --native --check` passed; e2e tests 109
  pass; i18n tests 460 pass; `provenance.mjs --base 0a8b988 --files i18n/en/shared/food.json` reported the barcode
  message as 'neither', so `k4.json` gained a screen "" entry for it (529 entries; K4's review minor 3), after which it
  is listed (`merge3/pass1.log` in the conductor's scratchpad).

After K5 (with K5 merged, before pass 2):

- K5's own items, checked on the merged tree before K5's merge is recorded (each from Train 1's or Train 2's Follow-ups,
  still open at 7dded19):
  - K5's BiometricRow (client `settings-parts.tsx:318-348`) calls `biometricKind()` with whole sentences from C7's
    four-kind code list, in place of `biometricName()` (at 7dded19 still `biometricName().then(setName);` at `:327`;
    K5's branch at 33c1e5e imports `biometricKind` at `:26` and calls it at `:366`) (Train 1 Follow-ups).
  - K5 gives the two `connectionError()` messages ("Network request timed out", "Network request failed") in coach and
    client `src/lib/supabase.ts:42,75` a `// i18n-ignore: <reason>` each, because they are never shown
    (`lib/error-lookup.ts` maps them to the offline words), and the same for 'AbortError' (`:32`) and 'Authorization'
    (`:74`). Neither app had an `i18n-ignore` in `supabase.ts` at 7dded19; K5's branch has four in each (Train 2
    Follow-ups for Train 3 and Follow-ups).
  - `ACCENTS[name].label` holds a key (`client.settings.accent.<name>`) and keeps the property name `label`, because
    `store/check.mjs:515-516` counts `label: '` lines. Client `theme.ts:10` at 7dded19 still reads `label: 'Voltrix
    orange'` (Train 2 Follow-ups).
  - Client `timeAgo` (`lib/posts.ts:68-75`, the literals 'now', `${minutes}m`, `${hours}h`, `${days}d`) takes the
    coach's shape: `fmt().unit(n, 'minute' | 'hour', 'narrow')`, a key for days and one for now, the same output in both
    apps; the reel page's "Reel" header and "Close" label (`reel/[id].tsx:131,138`) get keys; `timeAgo(iso, now?)` is
    kept, and `authorName()` stays English and unchanged (decision 19) (Train 2 and Train 1 Follow-ups).
  - Settings states are named `settings.<what>`; `e2e/tests/run.test.mjs:37` pins only the coach's 13 settings states
    and is not changed (Train 2 Follow-ups).
  - `settings/help.tsx:20-57`: the four document names with `readerTitle('terms' | 'health' | 'community' | 'privacy')`,
    not `legalDoc(id).title` or the literal "Privacy Policy" (`:44`); the private-testing line (`:57`) in K5's catalogue
    with today's English (Train 1 Follow-ups).
  - `stories/[author].tsx:227-346`: the likes pill one plural message with a compact count; the spoken "See who liked
    your story, N likes" one plural; "See likes", "No likes yet", "Your story", "Like story", "Unlike story" and "More
    options" keyed; "Story from ${name}" (`:246`) and the header (`:301`) select on `who`, with a whole no-name
    sentence; `authorName()`'s "Voltrix member" never in a sentence (Train 1 Follow-ups).
  - The client's `ring()` (`lib/chat-live.tsx:226-251`) checked against C2's fix: one call has one `/call` screen, and
    `ring()` recognises the call on screen by its id, covered by a unit test or a harness state (K5's branch adds
    `tests/ring-screen.test.ts`) (Train 1 Follow-ups).
- `node i18n/tools/literals.mjs --write` again, after K5's `i18n-ignore` lines: both apps' `lib/supabase.ts` go from
  `no-literal-text` 4 → 0 and `i18n-ignore` 0 → 4, which `literals.mjs` allows because `no-literal-text` falls as much
  (Train 2 Follow-ups).
- Remove `biometricName()` (`lib/biometrics.ts:26`, `biometrics.web.ts:6`, both apps, twins) and
  `shared.account.biometrics.faceUnlock`, `.fingerprint` and `.other` (`i18n/en/shared/account.json:259-273`). K1's app
  lock uses `biometricKind()` (`app-lock.tsx:36`), as do the coach's app lock and BiometricRow; the last caller at
  7dded19 is K5's client `settings-parts.tsx:26` (import) and `:327`, which K5's branch replaces. Train 1's Follow-ups
  and Decisions for Train 3 give this to the conductor at Train 3's merge step after K5; if made as a package, it joins
  M3c (the conductor's twins, lent) (K1's report 5.3).
- `en-XA` on K4's habits states: "Today" and the weekday letters M T W T F S S come from K5's `lib/days.ts`
  (`relativeDay()`, `weekdayLetter()`; at 7dded19 `days.ts:21` `if (day === dayKey(today)) return 'Today';` and `:27-28`
  slicing `weekdayShort`). K5 puts `lib/days.ts:9-33` on `fmt()`. Rerun `node e2e/run.mjs sweep --app client --screens
  'habits*' --locale en-XA`; anything left goes to M3c (K4's report 3).
- `en-XA` on K4's `habits-settings-row` state and on K3's states: K5's Settings page (`settings/index.tsx`,
  `lib/settings-rows.ts`): "MY TRAINERS", "Join a trainer with a code", "No trainer yet" and so on (at 7dded19 literal:
  `settings/index.tsx:100` `<Section title="My trainers">`, `:124` `title="No trainer yet"`, `:207`). Recheck with the
  post-K5 `settings*` and `habits-settings*` sweeps; anything left goes to M3c (K4's report 3, K3's report 4.5).
- Twins: run the `cmp` check again over the client files K5 changed; a client file identical to its coach copy goes into
  `i18n/twins.json` (rule 5) and is recorded.
- No M3 package owns a K5 file until K5 is merged. K5's files (PLAN K5 and Decisions for Train 3): client
  `settings/index.tsx`, `settings/account.tsx`, `settings/appearance.tsx`, `settings/calendar.tsx`, `settings/help.tsx`,
  `settings/privacy.tsx`, `settings/profile.tsx` (the other settings screens are F5's, X5's and K3's:
  `settings/units.tsx`, `language.tsx`, `notifications.tsx`, `messages.tsx`, `trainer/[id].tsx`), `(tabs)/chats.tsx`,
  `(tabs)/reels.tsx`, `posts/new.tsx`, `reel/[id].tsx`, `stories/[author].tsx`, `components/delete-account.tsx`,
  `join-call.tsx`, `logo.tsx`, `settings-parts.tsx`, `constants/theme.ts`, `lib/chat-live.tsx`, `chat-role.ts`,
  `days.ts`, `media.ts`, `posts.ts`, `rpc.ts`, `settings-rows.ts`, `settings.tsx`, client and coach `lib/supabase.ts`,
  `client/settings.json`, `client/social.json`, `e2e/fixtures/client-settings.mjs` and
  `e2e/screens/client/settings.mjs`. M3a and M3b own none of them. K5's report and review add items, which go to M3c
  after K5's merge; this list and PLAN.md's M3c keep a marked place for them.
- Done at the after-K5 commit (the one that fills these placeholders):
  - `biometricName()` and its comment go from both apps' `lib/biometrics.ts` (`:24-41` at 6f5ac82) and
    `biometrics.web.ts` (`:6-8`), and `shared.account.biometrics.faceUnlock`, `.fingerprint` and `.other` from
    `i18n/en/shared/account.json` (`:259-273`); the twins stay identical. Coach `tests/settings-keys.test.ts:97-110`
    names the Android words as the messages' branches hold them ('face unlock', 'fingerprint', 'biometrics') and client
    `tests/settings-keys.test.ts:80` loses its `shared.account.biometrics.other` assertion. `grep` finds no other use in
    either app, the harness or the catalogues. `npm run i18n` regenerated both apps (client 2,292 keys, coach 3,028).
  - `node i18n/tools/literals.mjs --write`: `no-literal-text` 226 → 0, `no-plural-ternary` 6 → 0, `no-concat-text` 2 →
    0, `i18n-ignore` 73 → 82 (K5's eight `supabase.ts` lines and its client files' `i18n-ignore` lines, less the two
    Apple-name lines that went with `biometricName()`). The baseline keeps only `i18n-ignore` counts now.
  - `e2e/known.json`: two client entries, 14 in all. (1) `[data-testid="reel-view"] div "[Ýöû one two three four ]"` on
    `social-reel-mine@360` and `social-menu-delete@360` (177 px of text in 164 px, `en-XA` only; X4's
    `components/reel-view.tsx` author line beside K5's `timeAgo`, which the formats make longer in `en-XA`; the same
    finding as the coach's entry; Train 4 FX-a), as K5's report 6 and both reviews ask. (2) `h1[role="heading"]
    "[Þŕîṽáçý áñð ƀļöçķéð þéöþļé one two th]"` on the 7 states that open the Privacy page (`settings-privacy` and K5's
    six `settings.privacy-*`) at 360 and 390 px, 14 screens (330 px of text in 292 and 322 px, `en-XA` only): the page
    title keyed by K1, which K5's sweep saw as the base's English literal and K1's sweep never showed; Follow-ups FX-a.
    Entries added with sweep evidence, as Train 2's pass 2 did; rule 5's "only to remove" is read as "never a package".
  - Twins: none of K5's client files is identical to its coach copy (Differences above).
  - Checks on this commit (`merge3/afterk5.log`): client `tsc` clean, `expo lint --no-cache` 0 errors, 346 tests pass;
    coach `tsc` clean, lint 0 errors, 406 tests pass; `check.mjs` 4,478 English messages with 0 errors and 0 warnings;
    `check.mjs --twins` none differ; `literals.mjs --check` passed; `i18n/tools/build.mjs --site --store --native
    --check`, `raises.mjs --check` and `--check-map` passed; e2e tests 114 (1 skipped, of 115) pass; i18n tests 294
    pass; scripts tests 35 (1 skipped, of 36) pass; `store/check.mjs` passed; `contract.mjs --only functions` passed
    with its 27 KNOWN differences (M3a's merge brings them to 10); the legal build check passed.
  - M3c is not run: see "Sent to M3a and M3b" and PLAN.md's M3c.

Pass 2 (after K5, M3a, M3b and M3c are merged): `literals.mjs --write` for the M packages' lowered counts;
`e2e/known.json` entries the M packages make unneeded; the usual regenerations as at Train 2's pass 2 (`check.mjs
--twins`, `node e2e/run.mjs english --train` reading every english-changes file, k1 to k5 and m3a to m3c, per app,
then the English snapshots, `raises.mjs --write` and `--check-map` if a server function changed, `build.mjs --site
--store --native`); the train gate (`node scripts/worldwide-gate.mjs --train --strict --workers 2`, in two parts), then
the publish: `worldwide` fast-forwards to `worldwide-merge-3`. K5 adds nothing more to pass 2 (its
`known.json` entry is made above); `english --train` reads k1 to k5, m3a and m3b (no m3c). M3a's and M3b's reports add
the `routes.mjs:75` stopwatch fix, the English snapshots that change and the `m3a.json` and `m3b.json` entries on the
two booking screens, recorded at their merge.

### Merge step

- M3a (`worldwide-m3a` at 87f4aff; review: merge, three minors) merged into the after-K5 commit (4098f9a) as 9618f69 on
  `worldwide-merge-3`, with no conflict: M3a, M3b and the merge branch's own commits change no file in common (checked
  with `comm` over the three file lists). The review's checks: the 18 files are all in M3a's Owns list or its report and
  `m3a.json`; the strict gate passed in 24 min 14 s (a real `npm ci` in all five folders); `contract.mjs` passes with 10
  known differences (the 17 KNOWN rows M3a removes are gone, 151 answers alike, 12 refused alike); the sweeps of
  `booking*` (954 screens), `workout*,plan*` (549), `food*,nutrition*,notify-food*`, the coach's
  `programs*,templates*,workouts*` and `money*,calendar*` with `--twice` (519) all passed; the partial English base runs
  (636 client and 540 coach screens) passed, one coach screen as flaky; and a comparison of the base's harness with
  M3a's at 390 px found exactly the 7 client screens of `m3a.json` changed and none of the 792 coach states.
- M3a's items for the conductor and the review's minors, and what became of each:
  - `e2e/screens/client/routes.mjs:75` (`workout-live`): done at d83351a (pass 2, first part). The state takes
    `act: (page) => startedAtSetTime(page)` from `fixtures/client-workouts.mjs`, as the `workouts-live` states do, so
    the stopwatch reads the same on every run; the `en` sweep at 360, 390 and 1280 px reads 00:12 (the snapshot read
    00:19, 00:18 on a quick run). `m3a.json` gained the entry (`workout-live`, key "", 00:19 → 00:12): the stopwatch
    is a formatted value, not a message.
  - `e2e/lib/english.mjs` keeps the evidence of a flaky pass: done at d83351a (`diffEvidence(before, now)` before
    `bad` is emptied, so the base image and the diff image are written beside the screenshot). e2e tests 126 (1 skipped)
    pass.
  - The coach's `social-comments-report` at 1280 px: in 1 of 40 recordings the report sheet's content rests 1 px higher
    with `ready: true` (4,029 px differ); `english --base` passes it through its second recording, a `sweep --twice` may
    still fail. Follow-ups FX-a (the sheet's rounding), else round or re-set the sheet scroll view's `scrollTop` before
    recording, or have the state's act scroll to a fixed end.
  - The English snapshots of the seven screens of `m3a.json` change and `workouts-live-last-time` is new: pass 2's
    `english --write` (below).
  - M3b's waiting-row title on `booking-book-nameless-requested` and `booking-plan-nameless`: reconciled at pass 2
    (below).
  - M3c (the app lock state, with a hook in `lib/biometrics.web.ts`): not run (decided at the after-K5 commit); Train 4's
    harness follow-up.
  - The reel spinner (the coach's `social-share-failed` once in M3a's full English run, a progress bar where the reel's
    frame is): open; a recording whose `ready` is false could be opened once more, as a timed-out one is now. Tooling
    follow-up.
  - Train 4 FX-a's rounding of the sheet's position is still wanted for phones; the harness no longer depends on it.
- M3b (`worldwide-m3b` at ca54b7e; review: merge, no issue) merged as 31cc337, with no conflict. The review's checks: the 14 files are all in M3b's Owns list or its report and `m3b.json` (in `k3.json` only the three `client.booking.answer.*` entries went; `booking-keys.test.ts` named no `answerLine`); in `apps/client` `npm run i18n`, `tsc`, `expo lint` (0 errors) and 340 tests, in `apps/coach` the same and 406 tests; the two `lib/format.ts` identical; `check.mjs` (4,304 messages, no error or warning) and `--twins` (153, none differ); `literals.mjs --check`; `provenance.mjs` (5 texts, 5 listed, none in neither); the sweeps of `start*,home*` (477 screens), `workout*,plan*` (540), `booking*,book,sessions,trainer*`, `food*,nutrition*,notify-food*` and the coach's `notify-client-food*,records*,calendar*,earnings*,money*,owner*,chat*` (3,033), each in `en`, `en-XA` and `ar-XB`, all passed; the client English base run passed in two shards (885 + 885 screens the same); the coach English base run had 2,371 of 2,376 the same and five pixel-only differences (`money-sell`, `money-sell-paid-now`, `money-sell-ends` and `money-sell-no-price` at 390 px, 181 to 894 px, and `social-comments-report` at 1280 px, 4,029 px), the sell-pack sheet's fractional rest and the comments sheet's 1 px scroll rest that Train 2's and this train's Follow-ups record: two reruns of those states differed on a different set each time (32 then 34 of 36 the same), and every coach screen was the same at least once over the three runs, with no text or accessibility difference in any; the strict gate passed in 19 min 49 s.
- M3b's items for the conductor, and what became of each:
  - On a 12-hour clock the session rows under Plan's waiting row still use `timeRange()` ("10:00 – 11:00 am") while the
    waiting row reads "10:00 am–11:00 am" (state `booking-plan-12-hour`): a time-range argument in the format core would
    bring CLDR's interval back into the four messages. A pre-freeze M item; PLAN.md Train 4, "Before its waves".
  - In `ar-XB`, bare times inside a message follow the right-to-left line (Plan's waiting row draws 08:00–09:00 with the
    start on the right; the session rows under it, a time range alone, start on the left). The same range argument
    would settle it. With the item above.
  - `client.workouts.plan.request.title` is `assembled` with screen "": the two no-name Plan states M3a adds the row to
    needed `m3b.json` entries (the spoken line's "⁨10:00⁠–⁠11:00⁩" becomes "10:00–11:00"): added at pass 2 (below).
  - `workout-live`'s clock differing by a second between recordings: settled by M3a's item above.
  - The coach's `(tabs)/calendar.tsx:193` and `lib/paid.ts:116` can use `sameYear()`: Follow-ups (a coach M item).
  - `english --base` passes two blank builds (both builds crashing at start compare the same; only the pace, about 25 s
    a screen, showed it): a tooling follow-up, with the stray `node_modules/node_modules` links in the shared
    `/home/claude/valtrix` installs of `apps/coach`, `site`, `i18n` and `e2e` (a `cp -a` copy of such an install bundles
    React twice and the page stays blank), and an English run killed at the limit leaving its `e2e/.cache/base/<sha>`
    worktree registered (delete it and `git worktree prune`).
  - The spoken line of the next session says "today" and "tomorrow" in lower case inside the sentence now (M3b's
    `client.home.next.spoken`), an English change the entries list.
- Pass 2 on `worldwide-merge-3`:
  - `m3b.json` gained two entries (56 → 58): M3b's `client.workouts.plan.request.spoken` change on `booking-book-nameless-requested` and `booking-plan-nameless`, whose waiting row M3a adds (M3b's base had no row there, so M3b listed none). `english.mjs` applies the files in id order (k1 to k5, m1a, m3a, m3b), so `m3a.json` inserts the row with its base's spoken times and `m3b.json` rewrites them; M3b's `before` is inside M3a's `after`, checked before the entries were written.
  - `npm run i18n` in both apps (client 2,291 keys, coach 3,028); `literals.mjs --write` changed no count.
  - `node e2e/run.mjs english --train --app client --workers 2` (the entries of k1 to k5, m1a, m3a and m3b, the files
    changed since `snapshots/en` was last committed at ddced7f, Train H's regenerate): 1,956 screens, 831 the same,
    1,087 new (the states K1 to K5 added, 362 of them), 39 DIFF on 13 screens, no flaky pass (`merge3/english-train-
    client.log`, 16:02 to 16:48 UTC). The 39 were one finding (Notes on the procedure, above): K3's no-break-space
    entries on the Settings row (`settings`, `habits-settings-row`) and the reminder sentence (`settings-notifications`
    and the ten `notify-settings*` states) also rewrote the accessibility lines, where the browser writes a plain
    space, and K5's isolation-mark entries on the sentence no longer matched the no-break space K3's entry had put
    there first. Fix in the entries, not the apps: 18 K3 entries are whole-line now (`lines: true`; the same row text
    on five `booking-code*` states too) and `k5.json` has 11 more entries, the sentence with the no-break space
    (`client.settings.reminder.onWeb`, 97 entries now). `simulate.py` showed 0 differing fields on the 13 screens, and
    `english --train --app client --screens <the 18 states>` recorded 39 the same, 0 DIFF, 16 new, Passed.
  - `node e2e/run.mjs english --train --app coach --workers 2`: 2,376 screens, all the same, no DIFF, no flaky pass,
    Passed (16:14 to 17:10). M3b's coach change (`lib/format.ts`, the twin) shows no English difference.
  - `english --write --app client` (16:49 to 17:33): 1,956 screens; `e2e/snapshots/en/client` gained 362 files and
    73 changed (the screens of the train's entries: `home`, `call`, the `habits*`, `notify-*`, `settings*`, `social-*`
    states, `workout-live` and the others the k and m files name). `english --write --app coach` (17:11 to 18:04):
    2,376 screens; `e2e/snapshots/en/coach` is unchanged (no file differs), as the
    comparison said.
  - Checks on this tree (`merge3/pass2-static.log`, 16:02 to 16:06 UTC, the test counts read again after): client
    `tsc` clean, `expo lint --no-cache` 0 errors, 354 tests pass (M3b's `home-answer.test.ts` adds 8); coach `tsc` clean,
    lint 0 errors, 406 tests pass; `check.mjs` 4,477 English messages with 0 errors and 0 warnings; `check.mjs --twins`
    153 listed, none differ; `literals.mjs --check` passed; `i18n/tools/build.mjs --site --store --native --check`,
    `raises.mjs --check` and `--check-map` (454 lookups and renderings agree with the database's sentences) passed;
    e2e tests 125 pass (1 skipped, of 126); i18n tests 294 pass; scripts tests 35 pass (1 skipped, of 36);
    `store/check.mjs` passed; `contract.mjs --only functions` passed with its 10 KNOWN differences; the legal build
    check passed (41 short texts, 8 files, version 2026-10-13). `build.mjs --site --store --native` changed nothing;
    no server function changed, so `raises.mjs --write` had nothing to write.
  - This commit (this entry, the entries, the snapshots and PLAN.md's Train 4 list), pushed; the gate below names it.
- Notes on the procedure: the package commits' trailers name the model that wrote them (Claude Opus 5.6 in M3a's and
  M3b's), as Train H's merge step records; the conductor's commits carry the thread's trailers.

### Train gate

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on the pass-2 commit 8d22819 and, after the fix
  below, on 43eadb0, in parts (Train 1's rule), 2026-12-23 18:14 to 21:46 UTC, each part a background command of
  this thread. Those commands stop after two hours, so the gate's one `english` check (both apps in one command, 66 min
  at Train H, longer now with K1 to K5's 1,086 new client screens) no longer fits: it ran as two, `node e2e/run.mjs
  english --train --app <app> --workers 2`, and the sweep as eight shards (`--shards 8 --only sweep-<i>of8`), at most
  three parts at a time. Part 1 (`--only 1 --only 2 --only 3 --only 4` and step 5's `coach-smoke`, `client-smoke`,
  `suite-language`, `suite-rtl`, `suite-rtl-client`, `suite-rtl-coach`, `suite-scripts` and `coverage`), 44 checks,
  passed on 8d22819 in 19 min 11 s (the two smokes 29.6 s and 30.5 s; the suites 3 min 25 s, 2 min 22 s, 1 min 27 s,
  1 min 59 s and 1 min 59 s; `cldr.mjs --check` 44.2 s; the two `expo export`s 28.4 s and 48.0 s). `english --train`:
  the client on 8d22819, all 1,956 screens the same in 40 min 46 s; the coach on 43eadb0, all 2,376 the same in
  53 min 09 s; no DIFF, no new, none flaky (after pass 2's `--write` no english-changes file has changed since
  `snapshots/en` was committed, so every screen compares with its own snapshot).
- The sweep (12,996 screens: 1,444 states, coach 792 and client 652, at three widths in `en`, `en-XA` and `ar-XB`).
  Shard 1 on 8d22819 failed after 36 min 05 s on one screen of 1,625, the client's `announcements-home-zulu` in
  `ar-XB` at 360 px: `bidi Voltrix`, twice, on `client.home.connect.text` ("… add you in Voltrix Coach with this
  email …") and `client.home.everyone.title` ("Trainers on Voltrix"). The cause: `e2e/fixtures/shared-announcements.mjs`
  seeds the owner's business name as "Voltrix", a typed fixture value, and K1 (107b22b) moved those two Home texts
  from literals into the catalogue, so the pseudo-locale now wraps them in the override run, where `checks/bidi.mjs`
  found the value outside an isolate: a message's own words, which the check cannot tell from an argument. The fix,
  the conductor's at the gate (43eadb0, `e2e/checks/bidi.mjs` and `e2e/tests/bidi.test.mjs` only): the apps' names
  ("Voltrix", "Voltrix Coach") are left out of the values a sweep looks for, with a test; the three
  `announcements-home-*` states pass in `ar-XB` at every width. A scan of the 500 typed fixture values against the
  4,481 English texts found 14 that sit inside a message; the apps' name is the only one that fails today, as the
  eight shards show. On 43eadb0 the eight shards passed (35 min 36 s, 36 min 18 s, 37 min 56 s, 40 min 01 s,
  37 min 29 s, 39 min 51 s, 39 min 21 s and 37 min 14 s, up to three at a time): all 12,996 screens ok (coach 7,128,
  client 5,868), no FAIL; 156 failures on those screens matched entries of `e2e/known.json` (12 elements; the log
  prints each as a `known:` line and the screen stays `ok`). The `e2e-tests` check ran again on 43eadb0 (`--only
  e2e-tests`, ok in 52.6 s); part 1's other checks read no `e2e/checks` file and the english check compares `en`
  text only (the bidi check runs in `ar-XB` sweeps), so their runs on 8d22819 stand.

### Train 3 published

- `worldwide` fast-forwarded from 0a8b988 (Train 3 start entry) to the commit that adds this entry (43eadb0, then
  this log and PLAN.md's closing section, docs only). Train 3 is complete: K1 to K5, M3a and M3b merged; M3c was
  not run (the app-lock state is a Train 4 harness follow-up, PLAN.md). Train 4's base is the next commit, which adds
  its start entry.
- Ryan's go-ahead of 22 December ("Yes start building all of it", on the 21 December list) is in PLAN.md since this
  commit ("After the languages. Ryan's go-ahead of 22 December 2026"): the remaining features and his six new ideas,
  each a feature train specified when its turn comes, after the languages. His Desktop folder and the plan he reads
  already carried it (owner-folder 204e7dd).

## Train 4. English freeze

Started 2026-12-23. The train base is the `worldwide` commit that adds this section, right after 4910c9b (Train 3
published: K1 to K5, M3a and M3b merged). Four waves, each merged by the conductor before the next starts (PLAN.md
Train 4, DESIGN 14): wave 4.0 FZ-g (the glossary), with the conductor's two pre-wave packages M4a (the time-range
argument and the coach's year tests) and M4b (the harness and the tools of the freeze) beside it from the same base;
wave 4.1 FZ-a, FZ-b, FZ-c, FZ-s and M4c (added at wave 4.0's merge); wave 4.2 FX-a, FX-b and FX-c, specified from
`freeze/defects.md` when FZ-s has merged; wave 4.3 FZ-lock. Each package starts on `worldwide-<id>` from its wave's
base, reading this section, "Notes for Train 4" and every bullet above that names it (Train 2's "Follow-ups" and
Train 3's "Follow-ups" above all).

### Ownership check

- The catalogues at the base: 55 files, 4,477 English messages (`check.mjs`). FZ-a owns 30 files and 1,247 messages
  (`shared` 10 files 615, `errors/app.json` 31, `content` 5 files 162, `format` 2 files 152, `language` 4 files 19,
  `native` 12, `server` 3 files 156, `site` 25, `store` 2 files 8, `legal/chrome.json` 67); FZ-b the coach's 13 files,
  1,895 messages; FZ-c the client's 10 files, 1,158 messages, and the tab line of client `app/(app)/(tabs)/_layout.tsx`
  (`:128-142`). The 177 messages no reviewer owns are generated or binding: `errors/server.json` (136, from
  `raises.mjs`) and `legal/short.json` (41, the pinned legal texts). No file is in two lists.
- FZ-g, FZ-s and FZ-lock own files that do not exist yet: `i18n/glossary/en.json`; `docs/worldwide/freeze/defects.md`
  and `unused.md`; `i18n/en.lock.json`, `i18n/en-changes.json`, `i18n/groups.json`, `docs/worldwide/ENGLISH-CHANGES.md`
  (FZ-lock also both apps' `eslint.config.js`). FX-a, FX-b and FX-c take their files from `defects.md` (identical files
  to FX-a, with both copies; coach files to FX-b; client files to FX-c) and their catalogue additions from
  `i18n/en/shared/**`, `coach/**` and `client/**`: wave 4.1's reviewers have merged by then (owners one after another,
  rule 3).
- M4a and M4b (PLAN.md, "Before its waves"): M4a owns `i18n/core/**`, the four client messages of M3b (two in
  `client/home.json`, two in `client/workouts.json`; FZ-c's files in wave 4.1, after M4a has merged), the client lines
  that pass their times, and coach `calendar.tsx:193` and `paid.ts:116`; M4b owns `e2e/lib/**`, `e2e/suites/**`,
  `e2e/tools/**`, `e2e/tests/**`, the lock state in both settings harness files, `i18n/tools/provenance.mjs`,
  `i18n/tools/lib/checks.mjs` (the shape check) and both apps' `lib/biometrics.web.ts`. Nothing in common: the one file
  both tools families share, `i18n/tests/**`, takes new test files only.
- FZ-a, FZ-b and FZ-c share one spec heading in PLAN.md ("#### FZ-a, FZ-b, FZ-c. English review"), as FX-a to FX-c
  share wave 4.2's; the launcher's `extra` names it for each.
- M4c (wave 4.1, added at wave 4.0's merge) owns the core's date styles and midnight, `i18n/tools/cldr.mjs` and the
  date keys it regenerates, `i18n/tools/lib/{glossary,prune,shape}.mjs`, DESIGN 1.3, 1.5 and 1.7, and named keys in
  three of FZ-a's files (`server/push.json`, `legal/chrome.json`, `shared/notices.json`): the only files two
  packages of one wave share; FZ-a's "Not" line leaves those keys to M4c.

### Notes for Train 4

- Every english-changes entry has string `before` and `after` (`pixels` and `blank` entries excepted) and one `kind`;
  M4b's shape check refuses the rest. An entry whose `after` adds a no-break space, or whose line the accessibility
  tree normalises, is whole-line (`lines: true`): Playwright writes U+00A0 as a plain space in the accessibility tree
  (Train 3's merge step). Entries apply at the merge in id order (`fx-a`, `fx-b`, `fx-c`, `fz-a`, `fz-b`, `fz-c`,
  `m4a`, `m4b`), each wave's against snapshots the conductor rewrites (`english --write`) when the wave before it
  merged, so a wave's entries are written against its own base.
- `node e2e/run.mjs english --base <wave base> --id <id> --app <app> --shard 1/2` and `--shard 2/2` on a detached
  checkout, each shard its own background command with a log in the package's scratch folder (a whole app took
  105 to 108 minutes with the machine shared in wave 4.0, close to a command's two-hour limit; `--workers 2`). The
  strict gate needs `npm ci` in `site/` in a fresh worktree. Installs are linked from `/home/claude/valtrix` (never
  copied with `cp -a`: its `apps/coach`, `site`, `i18n` and `e2e` installs hold stray `node_modules/node_modules`
  links); the client's from `/home/claude/wt-merge-h/apps/client/node_modules` (it has `react-native-health-connect`).
- `e2e/known.json`: only the conductor edits it. The entries that FX-a's fixes clear (the sheets' resting position,
  the Privacy page title, the reel-view author line, the copied-program heading) come out at FX-a's merge.
- The reviews of wave 4.1 change English only through `english-changes` entries and a reason; a `content` message
  whose English must equal a stored or server value gets notes only (PLAN.md). The glossary decides the word where two
  catalogues differ; the reviewer of each namespace applies it.
- Package commits may carry the agent's own model trailer (Train 3's K5, M3a, M3b); the conductor's carry the thread's.

### Sent to M4a and M4b

- M4a: Train 3 "Merge step", M3b's items 1 and 2 (the time range and its direction) and the coach's year tests
  (Follow-ups, "Train 4, before its waves"). M4b: Follow-ups "Train 4 (tooling, the conductor)" (the english-changes
  shape, `english --base` on blank builds and the stale base worktree, a recording that is not ready), "Train 4
  (harness)" (the app lock state) and the press-fallback bullet. The `train.js` scratch-folder rule is done in the
  launcher itself (its environment text), not in a repository file.

### Train 4 packages and reviews

| Package | Handover | Report | Review |
|---|---|---|---|
| M4a time-range argument, coach year tests | 0b419cc | 96fa09e | merge on first review, with three minor findings in files M4a does not own (`prune.mjs` `METHODS` without `timeRange`, `shape.mjs` passing swapped range ends, DESIGN 1.3, 1.5 and 1.7 without the argument), all M4c's |
| M4b harness and tools of the freeze | 5886da2 | 5f266b0 | fix on first review (one blocking finding: `presses.mjs` took any template with a leading word as a test-id pattern, so the React key `p${i}` of `legal-document.tsx` hid every missing id beginning with "p"; two minors: other loose id matches, and two `english --base` runs racing for a dead run's base folder), fixed in the fix round at c27ebaa (report 30d7ee3); merge on the second review (30d7ee3; its tests, strict gate, `settings*` sweeps and both apps' `english --base` all passed) with one minor finding: a run killed between linking and removing the `.gone` marker leaves it for good, and later runs then say "another run (process null) uses the base worktree" (Follow-ups below) |
| FZ-g the English glossary | 059a1c8 | d14b73c | merge on first review, with five minor findings in the glossary's content (a `differs` key missing on `phoneSettings`, `decline` and `trainer`; `ghostMode`'s definition; `freeTrial` without the form "trial"), applied by the conductor at the merge |
| FZ-a shared, errors, content, format, language, native, server, site, store and `legal/chrome.json` | b9ab9ee | 1c328e3 | fix on the first review (one blocking finding: four `shared/social.json` messages the spec names kept their old English, held back because tests outside FZ-a's Owns list pinned them; two minors: "to accept" in the store descriptions, a timing-sensitive `english-base.test.mjs` case), fix on the second at 2669e93 (one of the four done; the fix round had left the other three and the store wording as a script in its report because it read TRAINS.md at the base and saw no loan), merge on the third at 1c328e3 with no finding (the review ran twice: a container restart cut off the first run; see the merge entry) |
| FZ-b coach | e1e1a01 | c474f8b | fix on the first review (one blocking finding: the branch failed its own gate, four assertions in two coach test files FZ-b did not own pinned the old English; two minors: `programs.give.alongside` and a few Settings messages writing a label in plain words that has its own key), merge on the second at c474f8b with no finding (the test files under the loan) |
| FZ-c client | a5f5f33 | 0947636 | merge on the first review, with four minor findings (two straight apostrophes in `social.stories.profile`, three small-letter branches of `settings.biometric.failed`, "Last 7 days" in digits, "Open Settings" typed in); three applied by the conductor at the merge, "Last 7 days" to FX-c |
| FZ-s the pseudo-locale sweep | 0d4bc73 | 3c4ed77 | fix on the first review (four blocking findings in `defects.md`: a `shot` command that does not exist, fixes under the wrong package, four cut placeholders missing from B8 and C2, entries without a line), merge on the second at 9fecebc with four minors (an `unused.md` count, A1's list, A7's "Yesterday", B12's list) applied by the conductor |
| M4c midnight, two date styles, the range argument's loose ends | abb99ba | eb409fb | fix on the first review (one blocking finding: three test files outside its Owns list, settled by the conductor's loan; three minors: no entries for the midnight change, DESIGN 4.3 without the two styles, three "Tuesday" comments), merge on the second at c952d56 with no finding (the fix round added the two midnight entries to `m4c.json`; the other two minors were the conductor's) |
| FX-a layout fixes in the files identical in both apps | cb9df5a | 1209979 | fix on the first review (one blocking finding: a `Text` holding a `<T>` could not see its words, so a check-in reply under an Arabic trainer's name still turned round as a whole in English; three minors: the `servings` key left for the glossary's sake, no unit test for `paragraphDir`, the open `peekPack()` item), fixed in the fix round at cb9df5a with a `text-direction.test.ts` in both apps; the second review at 1209979 found the code ready (gate 15 min 19 s, four `english --base` shards the same, 59 defect states looked at in `en-XA` and `ar-XB`) and gave fix for ownership alone, the two new test files; settled by the conductor's loan ("Loans (wave 4.2, step 1)") and merged without a third review |
| FX-b layout fixes in the coach's files | b6d056c | 5e72595 | fix on the first review (one blocking finding: the English of `coach.money.prices.ownSpoken` changed with no entry in `fx-b.json`, so `provenance.mjs` failed on it; one minor: no test of the free branch), fixed in the fix round at b6d056c (the entry, two assertions in `money-words.test.ts`); merge on the second review of 5e72595, with one minor finding: the coach's two example placeholders outside B8, cut at 360 even in English, settled by the conductor in pass 1 |
| FX-c layout fixes in the client's files | d062da9 | 4eae1d9 | merge on the first review, with two minor findings for the conductor ("e.g." beside the catalogue's "For example", now a rule in DECISIONS.md; `trainerLabel` deleted against the spec's letter, recorded below) |
| FZ-lock lock English | 6297e6f | e42b0ae | merge on the first review, with one minor finding (`ENGLISH-CHANGES.md` line 523 left out c3.json's "1 steps" to "1 step" of `coach.records.habits.rowSpoken`; the conductor added it to the row at the merge, the count of 280 unchanged). The reviewer regenerated the three lock files from `check.mjs --lock` and found them identical, saw the locked mode refuse a changed text, a removed note and an unused key in a scratch copy, planted a component to see the six rules report errors in both apps, and ran the gate in parts: part 1 17 min 17 s, `english --train` 1,959 and 2,379 the same, eight sweep shards 13,014 ok with 116 `known:` lines |

### Wave 4.0 merge

- The three packages change no file in common (`comm` over the three file lists against 215aca9: M4a 13 files, M4b 20,
  FZ-g 2). M4a (`worldwide-m4a` at 96fa09e; review: merge, three minors) merged as 8b4d1e6 and FZ-g (`worldwide-fz-g`
  at d14b73c; review: merge, five minors) as 119ef28 on `worldwide-merge-4`, while M4b's review still ran; M4b
  (`worldwide-m4b` at 30d7ee3 after its fix round; review: fix, then merge on the second review with one minor
  finding) merged as 2e1f00d once that verdict was in.
- FZ-g's review minors, applied by the conductor to `i18n/glossary/en.json` at the merge (the glossary is the
  conductor's once FZ-g has merged): `phoneSettings.differs` gains `shared.chat.call.control.openSettings`;
  `ghostMode`'s definition says what the setting does (a trainer leaves the Trainers list and only their own clients
  can open their profile; their stories and reels still show to everyone); `freeTrial.forms` gains "trial";
  `decline.differs` gains `errors.server.trainerSaidNoLast` (generated, stays); `trainer.differs` gains
  `coach.start.wrongApp.body`. After it: `check.mjs` 4,477 messages, 0 errors; `--twins` 153 listed, 0 differ;
  `--locale en` 0 errors, 15 digits warnings; `--glossary af` only "this language has no glossary", as expected before
  Train 5.
- FZ-g's freeze questions (report 3 and 5), M4a's items (report 4) and M4b's (report 4), and what became of each:
  - Midnight on an English 12-hour clock for message `time` arguments and M4a's range argument (the session rows write
    "midnight", M4a's four messages "12:00 am", as the spec asked): yes, in the core → M4c (wave 4.1).
  - `dayMonthShortOrYear`, a date style with the year when the date is in another year, for the eight `server.push`
    `series.*` and `sessions.*` messages (Train 1's follow-up): → M4c, with the CLDR data regenerated.
  - A full date without the weekday (`yMMMMd`) for the version dates of `legal/chrome.json` and `shared/notices.json`
    (X2's weekday is on 264 screens): → M4c.
  - `glossary.mjs` `hasWord()` folding U+00A0 (54 English messages hold one): → M4c.
  - No contract change for `time24()` and the timer text arguments: agreed, nothing to do.
  - The 28 terms whose wording differs between catalogues (FZ-g's report 2): to FZ-a, FZ-b and FZ-c through the
    launcher's `extra`; the glossary's word decides, the reviewer of each namespace applies it.
  - M4a: `prune.mjs:44` `METHODS` without `timeRange` (a server message using the argument would lose its interval
    patterns without an error), `shape.mjs` passing a translation with swapped range ends, DESIGN 1.3, 1.5 and 1.7
    without the argument: → M4c, whose Owns list grew by those files. No server message uses the argument today.
  - M4a: the coach `calendar.tsx` week label's `{year}` still reads `last.getFullYear()` on the phone's clock, a few
    lines below the changed line (matters only if a format zone is ever set): Follow-ups below.
  - M4a: the coach English diff's one mismatch (`social-comments` at 1280 px, the base's recording taken while the
    reel still loaded; three reruns passed): the reel spinner flake, traced and fixed in the harness by M4b.
  - M4b: the reel spinner flake open since Train 3 (M3a's report 4 and 5): on the web each loop of a reel's video
    fires `waiting` and the app draws its spinner for a moment, with `ready` true; `record.mjs` now watches for it and
    `sweep.mjs` records again (5886da2). The spinner shows to real users too: FX-a keeps `ready` true once the video
    has played (`components/reel-view.tsx:79`, both apps; wave 4.2's block in PLAN.md).
  - M4b: `presses.mjs` lists one fallback in 204 steps, `e2e/screens/client/settings.mjs:145`
    (`settings.reminder-blocked`) pressing `reminder-60`, else "1 hour" (ReminderPicker's Chips have no
    `testIDPrefix`; a real language would break it): FX-c (wave 4.2's block), then `presses.mjs --check` joins the
    gate at FX-c's merge.
  - M4b: `m4b.json`'s four entries describe the new `settings.app-lock` state, not wording: FZ-lock leaves them out of
    `ENGLISH-CHANGES.md` (its `extra` will say so). `english --write` adds the two `settings.app-lock` snapshots at
    this merge; until then `english --train` reports them as new.
  - M4b: a coach `english --base` took 105 to 108 minutes with the machine shared, close to a background command's
    two-hour limit: wave 4.1's packages run each app as `--shard 1/2` and `--shard 2/2`, each its own background
    command ("Notes for Train 4" updated). Two `english --base` runs in one checkout no longer share or remove each
    other's base worktree.
  - M4a and M4b: commits carry the agent's own model trailer: allowed ("Notes for Train 4").
  - The reviewer of M4a: a browser that closed mid-run marked the 183 remaining client screens `english-error`, and a
    second run of those passed; `english.mjs` could stop at the first "browser has been closed" error instead:
    Follow-ups below.
- M4c's spec went into PLAN.md under wave 4.1, whose heading and FZ-a's "Not" line name it: the eight `server.push`
  keys and the version-date messages of `legal/chrome.json` and `shared/notices.json` are M4c's in wave 4.1, not
  FZ-a's; the two packages share those three files, so wave 4.1's merge reads them with care. Wave 4.2's block names
  the two fixes M4b's report found.
- M4b's fix round (handover c27ebaa, report 30d7ee3; files `e2e/tools/presses.mjs`, `e2e/lib/english.mjs` and their
  two tests): `presses.mjs` counts a template as a test id only where it gives one, and its planted app now holds a
  React key `p${i}` beside three steps the old tool missed; `--verbose` marks a step `loose` when the apps hold its id
  only as a plain string (none today); what follows a real `testIDPrefix`, or fills a template's hole, is still not
  checked, as the tool's header now says. The base-folder race is closed with an exclusive removal through a marker
  file `<dir>.pid.<dead id>.gone` (a run killed in that instant leaves the marker and later runs make a base folder of
  their own), reproduced with four processes over 300 folders and kept as a test. The round re-ran the strict gate,
  the `settings*` sweeps, both apps' `english --base` in shards (coach 2,379, client 1,959, all the same) and
  `presses.mjs --verbose`: the fallback list is still the one `settings.mjs:145` step, FX-c's.
- Pass 2 checks on 2e1f00d (`npm run i18n`: client 2,291 keys, coach 3,028): `tsc`, `expo lint --no-cache` and `npm
  test` in both apps (client 355 tests, coach 410); `check.mjs` 4,477 messages, 0 errors; `--twins` 153 listed, 0
  differ; `--locale en` 0 errors, 15 digits warnings; `--glossary af` only "this language has no glossary"; `literals
  --check` 514 files in scope, i18n-ignore 82; `provenance.mjs --base 215aca9` over the two changed catalogues with
  `m4a.json` and `m4b.json`: 4 texts, all listed; `build.mjs --site --store --native --check`, `raises --check` and
  `--check-map`, `cldr.mjs --check` (105 files match CLDR 48, 99 languages), `node --test` for e2e (141 pass, 1
  skipped), i18n (307) and scripts (35, 1 skipped), `store/check.mjs`, `contract.mjs --only functions`,
  `scripts/legal/build.mjs --check` (8 files, 41 short texts): all pass. `presses.mjs` lists the one fallback
  (`settings.mjs:145`, FX-c's) and `--check` fails on it, as expected until FX-c merges.
- `english --train` against the snapshots of Train 3's pass 2 (8d22819), both apps as separate background runs: client
  1,956 screens the same and 3 new, coach 2,376 the same and 3 new (`settings.app-lock` at 360, 390 and 1,280 px in
  each app, M4b's harness state), 0 differences, 0 flaky; `m4a.json`'s `booking-plan-12-hour` entries applied.
  `english --write` then wrote 653 client and 793 coach snapshot files: one changed, the client's
  `booking-plan-12-hour.json` (the 12-hour range now reads "10:00 – 11:00 am" in text and aria at the three widths),
  and `settings.app-lock.json` was added in each app. The entries of `m4a.json` and `m4b.json` are now in the
  snapshots, so the gate's `english --train` applies nothing and compares the checkout with them as they are.
- Pass 2 is the commit that carries those three snapshot files, the filled log and this line; the gate ran on it (next
  entry).

### Train 4 wave 4.0 gate

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on the pass-2 commit 58c63fc, in parts as at Train 3
  (each part a background command of this thread, at most three at a time), 2026-12-24 18:43 to 22:14 UTC. Part 1
  (`--only 1 --only 2 --only 3 --only 4` and step 5's `coach-smoke`, `client-smoke`, `suite-language`, `suite-rtl`,
  `suite-rtl-client`, `suite-rtl-coach`, `suite-scripts` and `coverage`), 42 checks, passed in 18 min 09 s (the two
  smokes 28.1 s and 28.5 s; the suites 3 min 07 s, 2 min 16 s, 1 min 29 s, 2 min 02 s and 1 min 51 s; `cldr.mjs
  --check` 40.8 s; the two `expo export`s 22.9 s and 26.1 s; the e2e tests 1 min 18 s, now with M4b's `presses` and
  `english-base` tests). `english --train`, one command per app: the client all 1,959 screens the same in 41 min 22 s,
  the coach all 2,379 the same in 52 min 59 s; no DIFF, no new, none flaky (pass 2's `--write` put M4a's and M4b's
  changes into the snapshots, so every screen compares with its own).
- The sweep as eight shards (`--shards 8 --only sweep-<i>of8`): all eight passed (36 min 34 s, 35 min 32 s, 35 min 41
  s, 38 min 17 s, 36 min 54 s, 37 min 53 s, 38 min 23 s and 36 min 02 s), 13,014 screens ok (coach 7,137, client
  5,877; Train 3's 12,996 plus the `settings.app-lock` state in each app at three widths and three locales, 18
  screens), no FAIL; 156 failures on those screens matched entries of `e2e/known.json` (14 elements, unchanged this
  wave; the log prints each as a `known:` line and the screen stays `ok`). `presses.mjs --check` is not in the gate
  yet: it fails on the one `settings.mjs:145` fallback until FX-c merges (wave 4.2), as pass 2's checks above say.

### Wave 4.0 published

- `worldwide` fast-forwarded from 215aca9 (Train 4 start entry) to the commit that adds this entry (docs only after
  58c63fc). Wave 4.0 is complete: M4a, M4b (after one fix round) and FZ-g merged; the glossary's five review fixes
  applied; M4c specified for wave 4.1; the snapshots carry M4a's and M4b's changes. Wave 4.1 (FZ-a, FZ-b, FZ-c, FZ-s
  and M4c, in parallel) launches from this commit with `train.js`, each package reading this log's "Wave 4.0 merge"
  and "Follow-ups (Train 4, wave 4.0)" entries and FZ-g's report.

### Loans (wave 4.1)

- FZ-a's fix round (25 December) may edit, outside its Owns list: both copies of
  `apps/{client,coach}/tests/social-keys.test.ts`, the assertions at lines 96, 171-173 and 193 only, alike in both
  copies; and `store/listings/en.json`, the "to accept" lines of a requested time (Play, Apple and Microsoft texts),
  together with `i18n/en/store/listing.json`. No other wave 4.1 package owns those files. The conductor recorded the
  loan at 07:05 UTC; FZ-a names the edits under "Outside Owns" in its report, and `npm test` in both apps must pass.
- M4c changed `apps/{client,coach}/tests/notices-words.test.ts` and `supabase/functions/send-push/localize.test.ts`
  because they asserted the English its spec changes (the weekday, the year): accepted as the same kind of loan.
- FZ-b's two coach test files (`money-words.test.ts`, `settings-keys.test.ts`): the conductor applies the patch at the
  end of FZ-b's report at the merge, unless FZ-b's review starts a fix round, which may then take the same loan.
- FZ-c's `apps/client/tests/settings-keys.test.ts` (lines 75 and 121) with the two client messages they pin: the
  conductor's, at the merge, with english-changes entries.

### Follow-ups (Train 4, wave 4.0)

- Coach `calendar.tsx`: the week label's `{year}` argument reads `last.getFullYear()` on the phone's clock, where
  `sameYear()` reads the format zone (M4a's report 4): matters only once a format zone can be set; the package that
  adds one takes it.
- `e2e/lib/english.mjs`: when the browser closes mid-run every remaining screen fails as `english-error`; stop the run
  at the first "Target page, context or browser has been closed" and say so (M4a's review, 183 client screens; again
  in M4b's second review, 29 client `workouts-*` screens; each time a rerun of those screens passed).
- `e2e/lib/english.mjs` `removeDead()`: a run killed between linking `<dir>.pid.<dead id>.gone` and removing it leaves
  the marker for good; `claim()` then gives up on that folder while the same dead id stands in `<dir>.pid`, every
  later run makes a base folder of its own, and the log says "another run (process null) uses the base worktree"
  (M4b's second review, found by reading; the window is tiny and the run still works). Read the process id in the
  marker and remove it when that process is gone, or at least name the leftover file in the log.


### Wave 4.1 merge

- Order and commits on `worldwide-merge-4` from 617f8d6: FZ-c (`worldwide-fz-c` at 0947636; review: merge, four
  minors) as fafbf66; FZ-s (`worldwide-fz-s` at 9fecebc after its fix round; review: fix, then merge with four minors)
  as 9ce6ef6; the loans entry b5028fc; FZ-b (`worldwide-fz-b` at c474f8b after its fix round; review: fix, then merge
  with no finding) as 1e91554; M4c (`worldwide-m4c` at c952d56 after its fix round; review: fix, then merge with no
  finding) as 32e06fe; FZ-a (`worldwide-fz-a` at 1c328e3, its handover 31a56d7 after two fix rounds; reviews: fix,
  fix, then merge) as 749885b. Each merge was tried first with `merge-tree --write-tree`; none conflicted, FZ-a's and
  M4c's shared files (`server/push.json`, `legal/chrome.json`, `shared/notices.json`) included, each key being one
  package's.
- FZ-a's third review was cut off by a container restart at 18:41 UTC, after its gate and both client shards had
  passed (980 and 979 screens the same) and 828 of coach shard 1's 1,190 screens were the same, the rest failing only
  because the browser closed with the container. The conductor checked that 31a56d7 is 2669e93 plus the second
  reviewer's prescribed script, byte for byte in the six files it changes, and merged on that. The review ran again on
  the resumed workflow: it read the interrupted run's gate log (21 min 17 s, exit 0) and client logs, ran coach shard
  2/2 itself (1,189 the same) and the 362 shard-1 screens the lost browser had failed (`records-*`, `settings*`,
  `social-*`, `start-*`, `scripts-check`; all the same), and gave merge with no finding at 1c328e3, after the merge
  had been made.
- The loans (previous entry) and what each package did with them: FZ-a's second fix round edited the two
  `social-keys.test.ts` copies and the store files in the branch (31a56d7), after its first fix round had left them as
  a script in the report because it read TRAINS.md at the base and saw no loan; the second reviewer read the loans on
  the merge branch and prescribed the script. FZ-b's fix round applied its own patch to the two coach test files
  (c474f8b). M4c's test files were accepted as the same kind of loan; its reviewer ran the base versions against the
  branch and saw them fail. FZ-c's `settings-keys.test.ts` lines were the conductor's (7896480).
- Pass 1, the conductor's commits between and after the merges: 7896480 (three of FZ-c's four minors:
  `stories.profile` curly, `biometric.failed` capitals, `trainers.list.openSettings` by reference, with
  `settings-keys.test.ts` to match; `store/review-notes.md`'s Food tab line; FZ-s's four minors in `unused.md` and
  `defects.md`; three `w41.json` entries), bded406 (PLAN.md: the wave 4.2 specs FX-a, FX-b and FX-c from
  `defects.md`), 3397c67 (`MP4` in the digits allow-list; `settings.calendar.inCoach` by reference to
  `coach.settings.rows.calendar.title`), ada756d (the coach money page's `packLine` comment), 447024a (the three
  "Tuesday" comments), 2ed6f20 (DESIGN 4.3's two rows), 8067649 (the glossary, below), c2d9222 (three `w41.json`
  entries without a screen for FZ-a's reference-only texts, so that `provenance.mjs` finds them) and f073ac7 (two
  harness fallbacks reading as the client's English does: "City: All cities", "The photo couldn’t be saved.").
- "Couldn't": FZ-a, FZ-b and FZ-c all chose "couldn’t" with the curly apostrophe. After the three merges no message
  text outside the generated `errors/server.json` says "could not" or writes the apostrophe straight; the generated
  file stays as it is, as FZ-a's report says. The rule goes to DECISIONS.md with FZ-lock. Every message that used to
  say "Check your internet" or "Check your internet connection" now says "Check your connection and try again." (the
  glossary's sentence).
- The glossary's `differs` lists (8067649): FZ-g listed 81 keys whose wording differed from a term, as the work list
  of the three English reviews. After them 77 hold the term's word, name it by reference, or keep another wording on
  purpose and say why in their note ("My trainers", the heading the Terms name; "Past sessions"; "Save to your
  programs", what a trainer saves not being a template): dropped. Four stay: the three generated `errors.server.*`
  texts and `shared.notices.report.kept`, whose small r must equal the sentence the database stored. `city` gained the
  form "cities"; `trainer`'s definition names both the Home list ("Your trainers") and the Settings heading ("My
  trainers").
- The six `digits` warnings of `--locale en` that stand: four in the generated `legal/short.json` (the binding texts'
  own numbers), "Android 9" (`client.health.page.missing`, a version) and "Last 7 days"
  (`client.progress.habits.lastWeek`), which needs `habits.tsx:423` to pass `{days}`: FX-c's (wave 4.2's block). The
  wave started with 15.
- Pass 2 checks (`npm run i18n`: client 2,290 keys, coach 3,027; `pass2-static-41.sh` on 8067649, the provenance check
  again on c2d9222 and the whole list again on pass 2's tree after the snapshot writes): `tsc`, `expo lint --no-cache`
  and `npm test` in both apps (client 355 tests, coach 410); `check.mjs` 4,476 messages, 0 errors; `--twins` 153
  listed, 0 differ; `--locale en` 0 errors, 6 digits warnings; `--glossary en` 0, 0; `--glossary af` only "this
  language has no glossary"; `literals --check` 514 files in scope, i18n-ignore 82; `provenance.mjs --base 617f8d6`
  over the 35 changed catalogues with the five english-changes files: 248 texts, 24 found in the base code, 224
  listed; `build.mjs --site --store --native --check`, `raises --check` and `--check-map` (454 agree), `cldr.mjs
  --check`, `node --test` for e2e (141), i18n (316) and scripts (35, 1 skipped), `store/check.mjs`, `contract.mjs
  --only functions`, `scripts/legal/build.mjs --check` (8 files, 41 short texts): all pass. `presses.mjs` lists the
  one fallback (`settings.mjs:145`, FX-c's) and `--check` fails on it, as expected until FX-c merges.
- `english --train` against the snapshots of wave 4.0's pass 2 (58c63fc), each app its own background run on f073ac7,
  applying `fz-a.json`, `fz-b.json`, `fz-c.json`, `m4c.json` and `w41.json`: the client 1,959 screens the same in 47
  minutes, no DIFF, no new, none flaky; the coach 2,378 the same and one DIFF in 58 minutes,
  `calendar-book-repeat-from` at 360 px, whose recording showed "Couldn’t check for clashes, so these can’t be booked
  yet" in place of "No clashes in the next 12 weeks.": the booking form's clash check had failed under load (three
  recorders ran at once), and the screen passed at all three widths when run again alone. Follow-ups below. `english
  --write` then wrote 653 client snapshot files, 264 of them changed (exactly the 264 client screens with an entry,
  none else), and 793 coach files, 286 of them changed (again exactly the coach screens with an entry: 88 FZ-a, 428
  FZ-b and 119 M4c entries over 286 screens). The entries of the five files are now in the snapshots, so the gate's
  `english --train` applies nothing and compares the checkout with them as they are.
- Pass 2 is the commit that carries the snapshot files, the filled log and this line; the gate ran on it (next entry).

### Train 4 wave 4.1 gate

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on the pass-2 commit 01c34fa, in parts as at wave 4.0
  (each part a background command of this thread, at most three at a time), 2026-12-25 21:30 UTC to 2026-12-26 01:02
  UTC. Part 1 (`--only 1 --only 2 --only 3 --only 4` and step 5's `coach-smoke`, `client-smoke`, `suite-language`,
  `suite-rtl`, `suite-rtl-client`, `suite-rtl-coach`, `suite-scripts` and `coverage`), 42 checks, passed in 17 min 56
  s (the two smokes 27.7 s and 28.2 s; the suites 3 min 06 s, 2 min 14 s, 1 min 24 s, 1 min 56 s and 1 min 47 s;
  `cldr.mjs --check` 42.7 s; the two `expo export`s 22.2 s and 28.8 s; the e2e tests 1 min 16 s). `english --train`,
  one command per app: the client all 1,959 screens the same in 40 min 17 s, the coach all 2,379 the same in 52 min 00
  s; no DIFF, no new, none flaky (pass 2's `--write` put the five packages' changes into the snapshots, so every
  screen compares with its own).
- The sweep as eight shards (`--shards 8 --only sweep-<i>of8`): all eight passed (35 min 28 s, 34 min 41 s, 34 min 20
  s, 36 min 12 s, 34 min 13 s, 36 min 09 s, 36 min 20 s and 33 min 55 s), 13,014 screens ok (coach 7,137, client
  5,877; the same screens as wave 4.0: no package of this wave added a state), no FAIL; 142 failures on those screens
  matched entries of `e2e/known.json` (14 elements, unchanged this wave; the log prints each as a `known:` line and
  the screen stays `ok`). `presses.mjs --check` is not in the gate yet: it fails on the one `settings.mjs:145`
  fallback until FX-c merges (wave 4.2), as pass 2's checks above say.

### Wave 4.1 published

- `worldwide` fast-forwarded from 617f8d6 (wave 4.0 published) to the commit that adds this entry (docs only after
  01c34fa). Wave 4.1 is complete: FZ-c, FZ-s, FZ-b, M4c and FZ-a merged (FZ-s, FZ-b, M4c after one fix round each,
  FZ-a after two); the glossary's `differs` lists cleared; the wave 4.2 specs in PLAN.md; the snapshots carry the five
  packages' changes. Wave 4.2 launches from this commit with `train.js`: FX-a first, then FX-b and FX-c in parallel
  from the commit that merges FX-a, each package reading this log's "Wave 4.1 merge" and "Follow-ups (Train 4, wave
  4.1)" entries, FZ-s's report and `docs/worldwide/freeze/defects.md`.

### Follow-ups (Train 4, wave 4.1)

- After FX-a and FX-c (A11, A15, C13): the `e2e/known.json` entries for the Privacy page's title, "You" on a reel, the
  copied program's name and the "Single-arm landmine press" sheet title may go (FZ-s's report 5).
- `provenance.mjs` counts a text that only gained a `{@key}` reference, with the same English as before, as neither
  found nor listed (three FZ-a texts had to be listed in `w41.json`); it could compare the resolved English with the
  base's resolved English first. Tooling, before Train 5's provenance runs.
- `e2e/tests/english-base.test.mjs`'s case "runs that start together over a dead run's process id" failed once in
  FZ-a's first review gate under load and passed on every other run: timing-sensitive; watch it in the wave 4.2 gates.
- M4c: a message range whose two ends read the same minute shows the time once ("at midnight"), while the apps'
  `timeRange()` shows both ends; M4c left the difference. Settle it with the time-range argument item of "Before its
  waves" when the apps' helper moves to the core.
- M4c: `i18n/tests/fixtures/cldr/record-golden.mjs` can no longer run (F5 rewrote the code it recorded);
  `append-golden.mjs` adds vectors to `golden.json` (58 after the 803) and rewrites it with the same bytes. Say so in
  the fixtures' README when a Train 5 package touches them.
- FZ-lock (wave 4.3): `ENGLISH-CHANGES.md` leaves out both sides of X2's and X5's weekday entries and `m2b.json`'s
  last entry ("midnight" to "12:00 am"), which M4c changed back (M4c's report 5.3), and of `m4b.json`'s four
  `settings.app-lock` entries, which describe a harness state (wave 4.0's entry). DECISIONS.md gets the "couldn’t"
  rule.
- FZ-s's questions for later trains: ranges of plain numbers read right to left in `ar-XB` while time ranges stay left
  to right (for the Arabic reviewer, Train 5); the layout check does not fail on text that leaves its button, a cut
  placeholder or an ellipsis within its 1 px (harness, with FX-a's sweeps).
- Package commits of this wave carry the agents' own model trailer (Claude Opus 5.6) beside or instead of the task's:
  allowed by "Notes for Train 4"; the pushed history stands.
- The coach booking form's clash check (`session-form.tsx:177`) can fail under load and the harness records "Couldn’t
  check for clashes" (`calendar-book-repeat-from` at 360 px in this wave's coach `english --train`, the same at every
  width when run alone): the state could wait for the check's answer, or `english.mjs` record a text DIFF once more
  before reporting it, as it does for pixels. Harness, with wave 4.2.

### Loans (wave 4.2, step 1)

- The two `tests/text-direction.test.ts` files (apps/coach and apps/client, 156 lines each, identical) that FX-a's fix
  round added at cb9df5a for the first review's test finding are outside FX-a's Owns list (its list from `defects.md`
  names no test path but `tests/food-words.test.ts`). The second review found the code ready and gave fix for this
  alone, prescribing the loan. The conductor lends the two paths to FX-a as wave 4.1 lent M4c its three test files,
  and merged 1209979 as it stood, without a third review: every check had passed on it twice (the fix round's and the
  second review's gate and four `english --base` shards). `i18n/twins.json` covers `src/` only, so the pair is not
  listed there; FX-b and FX-c touch neither file.

### Wave 4.2 merge, step 1 (FX-a)

- FX-a (`worldwide-fx-a` at 1209979 after its fix round, handover cb9df5a; reviews: fix, then fix for ownership alone,
  settled by the loan above) merged as 45ef836 on `worldwide-merge-4` from 0da265b (wave 4.1 published); `merge-tree
  --write-tree` first, no conflict. Its 33 files (both apps' `components/ui.tsx`, `sheet.tsx`, `stories-row.tsx`,
  `share-sheet.tsx`, `reel-view.tsx`, `reel-card.tsx`, `report-sheet.tsx`, `comments-sheet.tsx`, `food-sheet.tsx`,
  `chat-list.tsx`, `language-list.tsx`, `(app)/call.tsx`, `(app)/chat/[id].tsx`, `lib/food.ts` and
  `tests/food-words.test.ts`; `i18n/en/shared/food.json`; `fx-a.json`; its report) and the fix round's
  `tests/text-direction.test.ts` in both apps, new files outside its Owns list, identical, accepted (`twins.json`
  covers `src/` only).
- The first review's blocking finding: a `Text` holding a `<T>` had no words for `wordsIn()`, so in English a check-in
  reply under an Arabic trainer's name still turned round as a whole (A2's case in a message drawn with `<T>`); fixed
  at cb9df5a (`holdsMessage()`: an element with a string `k` prop gives its paragraph the app's direction) with the
  unit test both reviews asked for. A3 differs from `defects.md` on purpose: a typed number keeps its own order and is
  only moved to the start edge, because `dir=rtl` would show a half-typed "12." as ".12"; both reviews accepted it.
  The strict gate, both apps' `english --base 0da265b` (coach 1,190 and 1,189 the same, client 980 and 979) and the
  `en-XA` and `ar-XB` sweeps at 360 passed on cb9df5a in the fix round and again in the second review.
- Pass 1, the conductor's commits after the merge: 6b1578c (`shared.food.servings` deleted from
  `i18n/en/shared/food.json` with its line in the glossary's `terms.serving.shows`, the key only `formatAmount` used
  until FX-a deleted that function; `e2e/known.json` from 14 entries to 7: four that A4, A11 and A15 settled, the
  "Single-arm landmine press…" sheet title, the copied program's clipped name, "You" on a person's own reel in both
  apps; and three that no screen hit at the base already, the wave 4.1 gate on 0da265b having matched 11 of the 14
  elements, and targeted sweeps on 0da265b (`en` coach `home` and `client` at 360 and 390; `en-XA` client
  `settings-privacy` and `settings.privacy-no-trainer` at 360 and 390) showing no failure: coach "Photo and
  specialties for your clients", coach "Strong in 4 weeks · Week 2 of 4", and the client's Privacy title, which FZ-c
  made a reference to the Settings row's word "Privacy", so C13 is settled before FX-c; the `bidi` entry for "Home
  Strength" and the six chat-name entries stay); and pass 2 itself (this log and PLAN.md: the `peekPack()` item of
  Train 2's Follow-ups, which named FX-a, goes to Train 5's tooling step, its files being outside FX-a's Owns list;
  the "After FX-a" bullet of wave 4.2's block, with what FX-a's report leaves to FX-b, FX-c and later trains).
- Checks (`npm run i18n`: client 2,289 keys, coach 3,026; `pass2-static-42.sh` on 6b1578c; the gate below ran every
  check again on pass 2's commit): `tsc`, `expo lint --no-cache` and `npm test` in both apps (client 361 tests, coach
  416: the seven of `text-direction.test.ts` in, one of `food-words.test.ts` out); `check.mjs` 4,475 messages, 0
  errors, 0 warnings; `--twins` 153 listed, 0 differ; `--locale en` 0 errors, 6 digits warnings (as before);
  `--glossary en` 0, 0; `--glossary af` only "this language has no glossary"; `literals --check` 514 files in scope,
  i18n-ignore 82; `provenance.mjs --base 0da265b` over the one changed catalogue with `fx-a.json`: no added or changed
  text (FX-a's catalogue change is a `max` and a note on the scanner's placeholder, pass 1's a deletion); `build.mjs
  --site --store --native --check`, `raises --check` and `--check-map` (454 agree), `cldr.mjs --check` (105 files,
  CLDR 48), `node --test` for e2e (141, 1 skipped), i18n (316) and scripts (35, 1 skipped), `store/check.mjs`,
  `contract.mjs --only functions` (10 known), `scripts/legal/build.mjs --check` (41 short texts): all pass.
  `presses.mjs` still lists the one `settings.mjs:145` fallback and `--check` fails on it, as expected until FX-c
  merges.
- `english --train` against wave 4.1's snapshots (01c34fa), each app its own background run, applying `fx-a.json` (330
  entries: 180 `pixels`, 150 `change`, all whole-line): the client all 1,959 screens the same in 39 min 58 s (02:13 to
  02:53 UTC), no DIFF, no new, none flaky; the coach all 2,379 the same in 51 min 18 s (02:13 to 03:04 UTC), no DIFF,
  no new, none flaky: FX-a's 330 entries matched the new recordings exactly (the coach's 218 on 183 screens, the
  client's 112 on 77), with no other difference on any screen; the two runs and the static checks ran together on the
  merged tree without a clash-check failure. `english --write` then wrote 653 client snapshot files (03:05 to 03:41
  UTC), 48 of them changed: exactly the 48 client screens with a `change` entry; the 29 with only `pixels` entries
  keep their text, as a `pixels` entry says they should (213 lines changed, no new file); and 793 coach files (03:57
  to 04:47 UTC, run again after a container restart cut the first run), 32 of them changed: exactly the 32 coach
  screens with a `change` entry, the 151 `pixels`-only screens unchanged (135 lines, no new file). No changed line in
  either app names anything but the screens' own words. The entries are now in the snapshots, so the gate's `english
  --train` applies nothing and compares the checkout with them as they are.
- Pass 2 is the commit that carries the snapshot files, the filled log and this line; the gate ran on it (next entry).

### Train 4 wave 4.2 step 1 gate

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on the pass-2 commit bbdfb87, in parts as at waves
  4.0 and 4.1 (each part a background command of this thread, at most three at a time), 2026-12-27 04:49 UTC to
  2026-12-27 08:26 UTC. Part 1 (`--only 1 --only 2 --only 3 --only 4` and step 5's `coach-smoke`, `client-smoke`,
  `suite-language`, `suite-rtl`, `suite-rtl-client`, `suite-rtl-coach`, `suite-scripts` and `coverage`), 42 checks,
  passed in 17 min 26 s (the two smokes 27.2 s and 27.6 s; the suites 3 min 03 s, 2 min 11 s, 1 min 22 s, 1 min 55 s
  and 1 min 41 s; `cldr.mjs --check` 36.6 s; the two `expo export`s 24.8 s and 23.5 s; the e2e tests 1 min 12 s).
  `english --train`, one command per app: the client all 1,959 screens the same in 39 min 39 s, the coach all 2,379
  the same in 50 min 06 s; no DIFF, no new, none flaky (pass 2's `--write` put FX-a's 330 entries into the snapshots,
  so every screen compares with its own).
- The sweep as eight shards (`--shards 8 --only sweep-<i>of8`): all eight passed (35 min 01 s, 33 min 37 s, 32 min 55
  s, 32 min 53 s, 32 min 36 s, 32 min 41 s, 32 min 16 s and 31 min 48 s), 13,014 screens ok (coach 7,137, client
  5,877; the same screens as wave 4.1: FX-a added no state), no FAIL; 116 failures on those screens matched entries of
  `e2e/known.json` (7 elements after pass 1's removals, above; the log prints each as a `known:` line and the screen
  stays `ok`). `presses.mjs --check` is not in the gate yet: it fails on the one `settings.mjs:145` fallback until
  FX-c merges (wave 4.2), as pass 2's checks above say.

### Wave 4.2 step 1 published

- `worldwide` fast-forwarded from 0da265b (wave 4.1 published) to the commit that adds this entry (docs only after
  bbdfb87). Wave 4.2's step 1 is complete: FX-a merged after one fix round; `shared.food.servings` and seven
  `known.json` entries gone; the snapshots carry FX-a's changes. Step 2 launches from this commit with `train.js`:
  FX-b and FX-c in parallel, each reading this log's "Wave 4.2 merge, step 1 (FX-a)" entry and its follow-ups, FX-a's
  report (sections 2 and 5), FZ-s's report and `docs/worldwide/freeze/defects.md`; FZ-lock (wave 4.3) follows their
  merge.

### Follow-ups (Train 4, wave 4.2, step 1)

- The browser-closed harness failure (`english-error … Target page, context or browser has been closed` on every
  screen after the first) hit four runs in this train (M4a's review, M4b's second review, FX-a's client shard 2/2 and
  coach shard 1/2); every time the shard was run again by hand. `english.mjs` should stop at the first such error and
  say which screens to run again, and the launcher text should name it. Harness, before Train 5.
- No harness state has a trainer with an Arabic name replying to a check-in, so the `<T>` case that FX-a's fix round
  settled is covered by `tests/text-direction.test.ts` alone; a trainer with an Arabic name in
  `e2e/fixtures/client-food.mjs` (FX-a's report 5.8) would keep it in the sweeps and the English diff. Harness, with
  FX-c's merge or Train 5's tooling step.
- FX-a's report 5.5 and 5.6, and its second review's third minor: `paragraphDir()` is a rule of thumb, so in an
  English app a message with no isolating marks and mostly Arabic letters still reads right to left (two Arabic names
  joined by `list()`'s "and"), and a person's own mixed text that starts in Arabic but is mostly Latin follows the
  app's direction; isolating each item in the core's `list()` settles the joined-names case. A row's own chevron is
  still a glyph in the accessibility tree. The first is for Train 5's format work and its Arabic reviewer; the second
  a Train 9 sweep item.
- FX-a's report 5.9: on a phone, look at a notice with a long button, a row with a status, a one-line button at large
  text and Arabic names in English lists (phones have no `max-content`, so a row there moves its status down at 46%
  whatever its words need). REL-3's on-device check (Train 9).

### Wave 4.2 merge, step 2 (FX-b, FX-c)

- FX-c (`worldwide-fx-c` at 4eae1d9, handover d062da9; review: merge) merged first, as 5a92bdc on `worldwide-merge-4`
  from 151572b (step 1 published), while FX-b's fix round ran; FX-b (`worldwide-fx-b` at 5e72595 after its fix round,
  handover b6d056c; reviews: fix, then merge on the second review of 5e72595, with one minor finding: the coach's two
  example placeholders outside B8, cut at 360 even in English, settled by the conductor in pass 1) merged as 3cedc9b.
  `merge-tree --write-tree` before each, no conflict: the one file both touch is `i18n/en/format/app.json`, where FX-b
  deletes `hours.closedEveryDay` and FX-c the three `weight.*` keys. FX-c's 38 files (the client files of C1 to C15,
  `habits.tsx`, `settings-parts.tsx`, `lib/units.ts`, `lib/plan.ts`, the tests of `weightLabel`, the client
  catalogues, `fx-c.json`, its report) and FX-b's 54 (the coach files of B1 to B14 and `prices.tsx`, the coach
  catalogues, `fx-b.json`, its report, the fix round's test) are all in their Owns lists; neither touches a
  `twins.json` file.
- What the reviews left to the conductor. FX-c: "e.g. 250" (was "For example 250") in the number fields of "Enter it
  yourself" and "Name or city" (was "Name, city or specialty") in the Trainers search are confirmed; "e.g." for the
  example in a narrow number field, "For example" everywhere else, is now a wording default in DECISIONS.md.
  `trainerLabel` (`lib/plan.ts`) and its key `client.workouts.trainer.unnamed` are deleted although the spec kept the
  stand-in for the words: its only caller was the `Avatar` C11 changed, nothing else used it, and an unused key is an
  error under FZ-lock; accepted as the report states it. FX-b: the `ownSpoken` finding was a missing record, not wrong
  code; the "Until" value sits at the row's end beside the word and at the start edge once the row puts it under the
  word, because `suite rtl-coach` requires the first. Both packages' commits carry their own session's trailer, as
  K5's did.
- Pass 1, the conductor's commit after the merges: d5d9bb5. The two rows of B12 FX-b could not reach,
  `components/push-ask.tsx:78` and `components/owner/reports.tsx:492` in both apps (`twins.json` files), now
  `subtitleLines={0}`. `node e2e/tools/presses.mjs --check` joins the gate's step 4 (M4b's report 4; FX-c's
  `testIDPrefix="reminder-"` made it pass). FX-b's report 4.2: `coach.programs.workout.details.repsPlaceholder` and
  `.restPlaceholder` were cut at 360 in English too ("For example 8–10" needed 130 px in an 85 px field, "For example
  90" 116), so they read "e.g. 8–10" and "e.g. 90" with `max` 10, under the new rule. The report said no harness state
  shows either field empty, but `programs-workout-sets` does (the English diff found both at every width), so
  `english-changes/w42.json` lists them on that screen as the diff reads them. `e2e/known.json` is unchanged: neither
  package made an entry needless (both reports say so), and step 1's gate matched all seven elements (116 matches: the
  client's "Thandi Mokoena" 68, the coach's "Sipho Ndlovu" 24, "Can we move Thursday to 6?" 9, the two boathouse
  replies 6 and 3, the expo-audio warning 3, the `bidi` "Home Strength" 3). A preview of the lock on the merged tree
  (`node i18n/tools/check.mjs --lock`, the file it wrote discarded) stopped on five errors, all `digits`: the four
  short legal texts with the Terms' fixed numbers ("18 or older", "14-day", "R1,000", "12 months": generated from
  `scripts/legal/content`, where a number argument would mean rebuilding the legal pipeline) and "Android 9" in
  `client.health.page.missing`, a version name; DESIGN 4.4 and 13.3 keep a short allow-list for such digits, so
  `DIGIT_ALLOW` in `i18n/tools/lib/checks.mjs` gains seven phrases (whole phrases, not bare numbers; "18 or older" was
  there for the invite page), and the preview then passes with no error: FZ-lock starts from a tree that locks.
- Checks (`npm run i18n`: client 2,284 keys, coach 3,015; `pass2-static-42s2.sh` on d5d9bb5): all pass: tsc, `expo
  lint` and `npm test` in both apps (client 359 tests, coach 416), `check.mjs` (4,463 messages, 0 errors, 0 warnings),
  `--twins` (153 listed, 0 differ), `--locale en` (0 errors, 0 warnings: the five digits warnings are gone),
  `--glossary en`, `literals --check`, `provenance.mjs --base 151572b` over the three entry files (10 texts, 10
  listed, 0 neither), `build.mjs --check`, `raises --check` and `--check-map`, `cldr --check`, the e2e, i18n and
  scripts tests, the store, contract (10 known rows) and legal (41 texts) checks, `presses.mjs --check` (204 steps, 0
  missing) and `worldwide-gate.mjs --list` naming it. The locked preview (`check.mjs --lock`, its three files
  discarded) wrote a lock of 4,463 keys and six groups of 434 to 737 keys with no error.
- `english --train` against step 1's snapshots (f4787a9), each app its own background run, applying `fx-b.json` (97
  entries), `fx-c.json` (110) and `w42.json` (2): client 1,959 same, 0 DIFF, 0 new, 0 flaky (21:43 to 22:23 UTC; a
  first start died at once because the static script's `npm run i18n` was still rewriting `src/i18n/generated`, which
  the export refuses); coach 2,376 same, 3 DIFF, 0 new, 0 flaky (21:42 to 22:33): the three were
  `programs-workout-sets` at 360, 390 and 1280, where the Reps and Rest fields stand empty and show pass 1's
  placeholders, so FX-b's report was wrong that no harness state shows them; `w42.json`'s two entries, written with no
  screen on that word, now name the screen with the text as the diff reads it ("For example 8–10" to "e.g. 8–10", "For
  example 90" to "e.g. 90"), and the screen's rerun reads 3 same. `english --write` then rewrote 76 client snapshot
  files (22:40 to 23:11 UTC: every client screen `fx-c.json` names) and 47 coach files (23:13 to 23:59: the 46 coach
  screens with a word entry in `fx-b.json` plus `programs-workout-sets`; the 29 screens whose entries are all `pixels`
  keep their text), no new files, and no added line carries the registered address. The entries are now in the
  snapshots, so the gate's `english --train` applies nothing and compares the checkout with them as they are.
- Pass 2 is the commit that carries the snapshot files, the filled log and this line; the gate ran on it (next entry).

### Train 4 wave 4.2 step 2 gate

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on the pass-2 commit fda598b, in parts as at step 1
  (each part a background command of this thread, at most three at a time), 2026-12-28 00:00 UTC to 2026-12-28 03:22
  UTC. Part 1 (`--only 1 --only 2 --only 3 --only 4` and step 5's `coach-smoke`, `client-smoke`, `suite-language`,
  `suite-rtl`, `suite-rtl-client`, `suite-rtl-coach`, `suite-scripts` and `coverage`), 43 checks now that `presses.mjs
  --check` is in step 4 (1.1 s), passed in 16 min 03 s (the two smokes 26.7 s and 27.3 s; the suites 2 min 53 s, 2 min
  08 s, 1 min 22 s, 1 min 53 s and 1 min 31 s; `cldr.mjs --check` 28.5 s; the two `expo export`s 23.3 s and 19.5 s;
  the e2e tests 1 min 11 s). `english --train`, one command per app: the client all 1,959 screens the same in 37 min
  26 s, the coach all 2,379 the same in 49 min 45 s; no DIFF, no new, none flaky (pass 2's `--write` put FX-b's,
  FX-c's and w42's 209 entries into the snapshots, so every screen compares with its own).
- The sweep as eight shards (`--shards 8 --only sweep-<i>of8`): all eight passed (33 min 01 s, 32 min 53 s, 33 min 14
  s, 33 min 44 s, 32 min 40 s, 33 min 41 s, 33 min 41 s and 31 min 58 s), 13,014 screens ok (coach 7,137, client
  5,877; the same screens as step 1: FX-b and FX-c added no state), no FAIL; 116 failures on those screens matched
  entries of `e2e/known.json` (the seven elements; the log prints each as a `known:` line and the screen stays `ok`).

### Wave 4.2 step 2 published

- `worldwide` fast-forwarded from 151572b (step 1 published) to the commit that adds this entry (docs only after
  fda598b). Wave 4.2 is complete: FX-a, FX-b and FX-c merged, every defect of `freeze/defects.md` fixed, withdrawn or
  recorded as settled; `presses.mjs --check` in the gate; the snapshots carry the three packages' changes. Wave 4.3
  (FZ-lock) launches from this commit with `train.js`, reading this log's wave 4.2 entries and their follow-ups,
  `docs/worldwide/english-changes/*.json` (every file, `w41.json` and `w42.json` among them) and DESIGN 14 and 16; the
  translation trains follow its merge.

### Follow-ups (Train 4, wave 4.2, step 2)

- Two `english --base` shards of one app started within a minute of each other with an empty `e2e/.cache` can break
  each other's export (`ENOENT … .cache/export/<app>/…/index.html`; FX-c's report 4 and 5.6): the base build should be
  made under a lock, or the second shard wait for the first's first screen. Harness, before Train 5, with the
  browser-closed item above.
- Harness states still missing (FX-b's 4.4, FX-c's 5.7): a client with a free price of their own on the coach's Prices
  page (`coach.money.prices.ownSpoken`'s `free` branch is covered by `money-words.test.ts` alone), an invite card and
  a check-in reply from a person with no name (C11 checked by a script that took the name out), and the Arabic-named
  trainer of step 1's item. One fixture step for all of them: Train 5's tooling step.
- Left as they are, on purpose: a trainer's own words used as a set field's example ("30 s each side") are still cut
  in the field, the full text being at the top of the card (FX-c's 5.8; not catalogue text); a few coach rows draw
  their second line as a `Text` with no limit (`visibility.tsx`, `workouts/[id].tsx`, `client-overview.tsx`'s price
  rows; FX-b's 4.3), which look right and B12 does not name.
- On a phone (FX-b's 4.5): Home's shortcuts at large text, a request's button under its words, and "Until" in a long
  language. REL-3's on-device check (Train 9), with step 1's items.

### Wave 4.3 merge (FZ-lock)

- FZ-lock (`worldwide-fz-lock` at e42b0ae, handover 6297e6f; review: merge on the first review, one minor finding in
  Ryan's list, settled at the merge) merged as b79091f on `worldwide-merge-4` from 09f1e97 (wave 4.2 published).
  `merge-tree --write-tree` found no conflict: the package touches seven files, none of them changed since its base
  (`i18n/en.lock.json`, `i18n/en-changes.json` and `i18n/groups.json` new; `apps/client/eslint.config.js`,
  `apps/coach/eslint.config.js`, `docs/worldwide/DECISIONS.md` and `docs/worldwide/ENGLISH-CHANGES.md`, new).
- What the lock is (DESIGN 14): `i18n/en.lock.json`, written by `node i18n/tools/check.mjs --lock`, holds every
  English message (4,463 keys) as it reads at this commit; `i18n/en-changes.json` is the empty list a change to
  English must now go through; `i18n/groups.json` names the six review groups of the translation trains (DESIGN 13.4),
  whole catalogue files, g1 561 (all of `shared/`), g2 561 (`coach/` booking, calendar, clients, exercises, frame,
  home), g3 737 (`coach/` money, nutrition, programs, records), g4 618 (`coach/` settings, social, start; `client/`
  booking, food, health, home, progress), g5 617 (`client/` settings, social, start, trainers, workouts; `format/`,
  `language/`, `errors/`), g6 434 (`server/`, `content/`, `legal/`, `native/`, `site/`, `store/`): 3,528 distinct
  translatable texts of the 4,463 keys (a text repeated in several keys counts once, in the group of its first
  occurrence; untranslated keys not at all); the six `voltrix` lint rules are errors in both apps (four were warnings
  until now) and `expo lint` reports nothing; `node i18n/tools/literals.mjs --check` reports every count at zero in
  scope, the `i18n-ignore` lines with a reason apart; DECISIONS.md carries the wave 4.1 rule ("couldn’t" and every
  other contraction with the curly apostrophe) beside the "e.g." rule.
- `docs/worldwide/ENGLISH-CHANGES.md`, for Ryan (DESIGN 16): 280 changes, 177 on 43 screens and pages, 4 in emails,
  notifications and the stores, 99 under "Texts no screen shows". The report's section 2 accounts for every entry: the
  45 english-changes files hold 11,862 entries, 2,334 of them in the rows, 7,619 only direction marks, 789 the same
  words put together another way, 519 `pixels`, 178 test-only pages and test data (m2a, m3a), 402 reversed (the
  weekday in dates, X2 and X5, put back by M4c) and 21 reversed otherwise (midnight, the time range, grouped reps, the
  app-lock states); a text changed twice is one row from the first English to today's, a row of several texts (the 95
  time-zone city names) counts as one, and each "Now" text was compared with the locked catalogues and
  `e2e/snapshots/en`. The conductor publishes it as a private page after the train's gate.
- What the report leaves to the conductor (reports/fz-lock.md): merge the branch and publish Ryan's list; from now on
  an English change needs its entry in `i18n/en-changes.json` and a new row in Ryan's list (the rule for Trains 5 to
  9); the commits carry the Opus trailer (allowed, "Notes for Train 4"); the machine's node 22.23.5 against `.nvmrc`'s
  22.23.4 is noted by the gate and passes. Its own checks (report section 3): the locked `check.mjs` 4,463 messages, 0
  errors, 0 warnings; `--locale en` 0 and 0; `literals.mjs --check --zero` 514 files, the 82 `i18n-ignore` lines each
  with a reason (the baseline was at zero already); `expo lint` clean in both apps (a text planted in a coach file
  made lint and literals fail, then was removed); gate part 1 in 18 min 00 s on 7b4441f and steps 1 to 3 again on the
  handover commit; `english --train` client 1,959 the same in 39 min 55 s, coach 2,379 in 52 min 22 s; the eight sweep
  shards 13,014 screens ok with 116 `known:` lines, no rerun needed. Nothing of the spec is left.
- Checks on the merge commit (`pass2-static-43.sh`, the merge-step list of every wave, with the three lock files
  checked unchanged after it): all pass: tsc, `expo lint` and `npm test` in both apps (client 359 tests, coach 416),
  `check.mjs` in its locked mode (4,463 messages, 0 errors, 0 warnings; `check.mjs --lock` itself now refuses to run
  while `en.lock.json` exists, as designed, so the proof that the three files regenerate identically is the
  reviewer's), `--twins` (153 listed, 0 differ), `--locale en` (0 errors, 0 warnings), `--glossary en`, `literals
  --check` (514 files, no count above the zero baseline, 82 `i18n-ignore` lines), `provenance.mjs --base 09f1e97` (0
  added or changed texts in 55 catalogue files), `build.mjs --check`, `raises --check` and `--check-map`, `cldr
  --check`, the e2e, i18n and scripts tests, the store, contract (10 known rows) and legal (41 texts) checks, and
  `presses.mjs --check` (204 steps, 0 missing).
- `english --train` against wave 4.2's snapshots, one background run per app, with no english-changes file newer than
  the snapshots: client 1,959 screens the same, 0 DIFF, 0 new, 0 flaky, in 40 min 02 s; coach 2,379 the same, 0 DIFF,
  0 new, 0 flaky, in 51 min 47 s (both at once, 08:54 to 09:46 UTC). The lock changed no English, so no snapshot
  changes and no `english --write`.
- The merge commit carries the log entries of this wave; the train's gate ran on it (next entry).

### Train 4 gate

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on the wave 4.3 merge commit 410e9b8, the locked
  tree, in parts as in every wave of this train (each part a background command of this thread, at most three at a
  time), 2026-12-28 09:47 UTC to 2026-12-28 12:45 UTC. Part 1 (`--only 1 --only 2 --only 3 --only 4` and step 5's
  `coach-smoke`, `client-smoke`, `suite-language`, `suite-rtl`, `suite-rtl-client`, `suite-rtl-coach`, `suite-scripts`
  and `coverage`), 43 checks, passed in 16 min 42 s (the two smokes 28.5 s and 29.1 s; the suites 3 min 03 s, 2 min 12
  s, 1 min 25 s, 1 min 52 s and 1 min 34 s; `cldr.mjs --check` 30.7 s; the two `expo export`s 20.9 s and 18.4 s; the
  e2e tests 1 min 14 s; `presses.mjs --check` 1.4 s). `english --train`, one command per app: the client all 1,959
  screens the same in 38 min 01 s, the coach all 2,379 the same in 53 min 17 s; no DIFF, no new, none flaky (FZ-lock
  changed no English and no english-changes file, so every screen compares with the snapshot wave 4.2 wrote).
- The sweep as eight shards (`--shards 8 --only sweep-<i>of8`): all eight passed (33 min 27 s, 34 min 32 s, 35 min 10
  s, 36 min 38 s, 36 min 02 s, 34 min 50 s, 35 min 21 s and 33 min 30 s), 13,014 screens ok (coach 7,137, client
  5,877; the same screens as wave 4.2), no FAIL; 116 failures on those screens matched entries of `e2e/known.json` (as
  at wave 4.2; the log prints each as a `known:` line and the screen stays `ok`).

### Train 4 published

- `worldwide` fast-forwarded from 09f1e97 (wave 4.2 published) to the commit that adds this entry (docs only after
  410e9b8). Train 4 is complete: waves 4.0 to 4.3 merged (M4a, M4b, FZ-g; FZ-a, FZ-b, FZ-c, FZ-s, M4c; FX-a, FX-b,
  FX-c; FZ-lock). English is locked (DESIGN 14): `i18n/en.lock.json` holds every message, `i18n/en-changes.json` is
  empty, `i18n/groups.json` names the review groups, the six `voltrix` lint rules are errors in both apps, and
  `docs/worldwide/ENGLISH-CHANGES.md` lists every change for Ryan. From here a change to English goes through
  `i18n/en-changes.json` only. Train 5 (translation wave A, DESIGN 13) starts from the next commit, which adds its
  start entry.

## Train 5. Translation wave A

Started 2026-12-28. The train base is the `worldwide` commit that adds this section, right after dc495bc (Train 4
published: the English locked, 4,463 messages in `i18n/en.lock.json`, six review groups in `i18n/groups.json`). Wave A
translates the ten South African languages other than English (DESIGN 13.1: `af`, `zu`, `xh`, `nso`, `tn`, `st`, `ts`,
`ss`, `ve`, `nr`) in the seven steps of PLAN.md "Trains 5 to 8"; the conductor merges after each step. Step 1 (gl-a-1
and gl-a-2) runs beside the tooling packages M5a, M5b and M5c (PLAN.md Train 5, "Before its step 1"), all from this
base, M5d (added from gl-a-2's report while step 1 ran) from the commit that adds its spec, and M5e (from M5d's
report) from the commit that merges M5d. After step 2's first round (29 December) M5f (the glossary check and kept
names), M5g (month names alone and the week ranges) and `tx-zu` run from the `worldwide-merge-5` commit that adds
their specs, and gl-a-3 (the words the translators asked for) from the commit that merges the last round; all merge
with step 2 before step 3 (PLAN.md Train 5). Each package starts on `worldwide-<id>` from its step's base, reading
this section, "Notes for Train 5" and every Train 4 "Follow-ups" bullet that names it.

### Ownership check

- gl-a-1 (`zu`, `xh`, `ss`, `nr`, `ts`) and gl-a-2 (`nso`, `tn`, `st`, `af`, `ve`) own `i18n/glossary/<l>.json` and
  `i18n/style/<l>.md` for their five languages: twenty files, none of which exists yet; no language family is split
  between them (the four Nguni languages are gl-a-1's, the three Sotho-Tswana languages gl-a-2's).
- M5a owns `e2e/**` except `e2e/known.json`, `e2e/snapshots/**`, `e2e/fonts/**` and `e2e/package.json`; M5b
  `i18n/tools/provenance.mjs`, `i18n/tools/lib/{checks,glossary,check-main}.mjs`, `i18n/README.md` and a new
  `i18n/tests/fixtures/cldr/README.md`; M5c `i18n/tools/build.mjs`, `i18n/tools/lib/{build-main,app}.mjs`,
  `i18n/tools/lib/targets/**`, both apps' `src/i18n/runtime.ts`, coach `src/components/invite-sheet.tsx`, both apps'
  `tests/language-runtime.test.ts` and `tests/language-loader.test.ts` and coach `tests/whatsapp-peek.test.ts`. No
  file is in two lists; `i18n/tests/**` takes new test files only from M5b and M5c.
- M5d (added 28 December) owns `i18n/tools/cldr.mjs`, `i18n/data/cldr/*.json`, `i18n/data/coverage.json` and new test
  files; nothing of M5b's (`lib/**`, README) or M5c's (`build.mjs`, `lib/**`); the English file it regenerates,
  `en/format/cldr.json`, must not change.
- M5e (added 28 December, after M5d) owns M5d's files once M5d has merged, plus `i18n/en/format/cldr.json` and
  `i18n/en-changes.json` for its new keys only, `i18n/locales.json` for the `formatsFrom` of `nso`, `tn` and `st`,
  `i18n/tests/format-thin.test.mjs`'s header comment and both apps' `tests/format-locales.test.ts` where the three
  languages' expectations change; nothing of M5b's or M5c's.
- M5f (added 29 December) owns `i18n/tools/lib/glossary.mjs`, the punctuation check in `i18n/tools/lib/checks.mjs` and
  their tests; M5g `i18n/core/**`, four English keys (`coach.calendar.tab.week`, `client.trainers.week.range`,
  `coach.money.earnings.weekRange`, `earnings.emptyWeek`), their `i18n/en-changes.json` entries and
  `docs/worldwide/english-changes/m5g.json`, coach `calendar.tsx` and `earnings.tsx`, client `lib/trainer-week.ts` and
  their tests, DESIGN 1.3 and 4.3 rows; M5h `i18n/tools/cldr.mjs`, the new `i18n/data/cldr/corrections.json`,
  `i18n/data/cldr/*.json` and `data/coverage.json` as regenerated, the cldr tests, one DESIGN 4.2 bullet and one
  README row; M5i `site/src/i/l/af.json`, `e2e/suites/language.mjs` and one new test file in `e2e/tests/`; `tx-zu`
  `i18n/tr/zu/coach/calendar.json` for its two erring keys and `tx-st` `i18n/tr/st/coach/calendar.json` for its one;
  gl-a-3 `i18n/glossary/*.json` and `i18n/style/*.md`. No file is in two lists, and none is a step-2 package's.
- Steps 2 to 7: `tr-<l>-g<n>` and `tf-<l>-g<n>` own `i18n/tr/<l>/<the group's files>` (the same paths as the group's
  `en/` files), `rv-<l>-g<n>` and `tf-<l>-g<n>` `i18n/review/<l>/g<n>.json`, `sr-<l>-<app>`
  `i18n/review/<l>/screens-<app>.json` and `layout-<app>.json`, `sf-<l>` `i18n/tr/<l>/**`, `cf-a` the code files the
  conductor names, `gt-<l>` `i18n/status/<l>.json`; one language's packages never run in two steps at once.

### Notes for Train 5

- The English is locked (DESIGN 14): no package changes `i18n/en/**`. An English change a package finds it needs goes
  in its report for the conductor, who adds the `i18n/en-changes.json` entry and the row in `ENGLISH-CHANGES.md`.
- A translation is `{ "t", "h", "by" }` (`i18n/README.md`): `by: "mt"` from a translator, `"review"` from a fixer,
  `"memory"` from `build.mjs --memory`, `"native"` only from `kit.mjs --import`.
- Translation, review and fix packages run their row's checks only (`check.mjs --locale <l> --group <n>`); the
  conductor runs the gate after each step's merge; CI runs `check.mjs --locale <l>` alone on these branches.
- Harness and tool packages run `english --base` as two shards per app in background commands (Notes for Train 4);
  since M5a (step 1) the shards may start together (the second waits for the first's build), a run stops at the first
  browser-closed failure and prints the command for the screens left.
- Package commits may carry the agents' own model trailer beside the task's (Train 4's rule stands).
- A file outside a package's Owns that its checks need (a test, a fixture): the package leaves the tested patch in its
  report's "For the conductor" section and the conductor applies it at the merge; a loan request cannot be answered
  while the package runs (step 1: M5b, M5e).
- Translation packages write a report after all (`docs/worldwide/reports/tr-<l>-g<n>.md`: hard choices, the warnings
  left and why, words for the glossary): PLAN.md rule 12 amended on 29 December; the step 3 reviewers read them, and
  gl-a-3 reads all sixty.
- `check.mjs --locale <l> --group <n>` resolves a `{@key}` reference to a group not yet translated as English, so a
  `max` error can appear only at the merge, when every group is in: the conductor runs the whole `--locale <l>` check
  there and a `tx-<l>` package fixes what it finds (PLAN.md "Steps 2 to 7 of wave A").
- `i18n/groups.json` counts distinct English texts (561 for g1); the files hold more keys (608 for g1), all of them
  translated. The packages' commits carry the Opus trailer beside or instead of the task's line, as the Train 4 rule
  allows.
- The ids and spec pointers of steps 2 to 7 are in PLAN.md Train 5, "Steps 2 to 7 of wave A".
- A package that links only `i18n/node_modules` runs the i18n tests short: one suite (7 tests) does not load and 3
  tests are skipped, yet `node --test` exits 0 (M5f's report, 29 December). Packages whose checks include the i18n
  tests link both apps' `node_modules` as well; the conductor's briefs say so from gl-a-3 on.
- `site/src/i/l/af.json` is kept by hand until Afrikaans is visible on the web (DESIGN 9.2) and must equal what its
  seeded translations give, byte for byte (`site/tests/languages.test.mjs`); since step 2 it quotes the client app's
  Afrikaans labels through `{@key}` references (M5i). A merge that changes the Afrikaans `site.invite` texts or the
  labels they quote (steps 3 to 6) rewrites the file from `strings()` of `i18n/tools/lib/targets/site.mjs`
  (`site-af.mjs` in the conductor's scratch folder, `--check` to compare) and runs `npm test` in `site/`.

### Sent to M5a, M5b, M5c, M5d, M5e, M5f, M5g, M5h, M5i, tx-zu, tx-st and gl-a-3

- M5a: Train 4 "Follow-ups" of wave 4.0 (`english.mjs` browser-closed stop, `removeDead()` marker), wave 4.1 (the
  coach booking form's clash text under load), wave 4.2 step 1 (the browser-closed item again, the Arabic-named
  trainer) and step 2 (the export lock, the three missing harness states). M5b: wave 4.1 (`provenance.mjs` and
  `{@key}` references, the cldr fixtures' README). M5c: PLAN.md "Before step 1 of Train 5" (`peekPack()`, Train 2's
  Follow-ups). The launcher text names the browser-closed failure itself (wave 4.2 step 1), not a repository file.

- M5d: gl-a-2's report 5.2 (the CLDR data of `nso`, `tn` and `st` that `gaps` does not list) and gl-a-1's report 6.2
  and 6.3 (isiZulu's `one` covering 0; siSwati and isiNdebele month names from `format/cldr.json`).

- M5e: M5d's report 3.1 (root's relative-time patterns in eight wave-A languages; `coverage.json` missing "+{0} h" and
  "+{0} d"), 3.2 (nso, tn and st date formats equal to root's: the year first) and 3.5 (the stale comment in
  `format-thin.test.mjs`).

- M5f: tr-af-g4's and tr-xh-g4's "For the conductor" ("Health Connect" read as `connect`, the `›` of a path read as a
  quotation mark; tr-af-g1 and tr-zu-g1 name the `›` too). M5g: tr-zu-g2 (`coach.calendar.tab.week`), tr-zu-g3 and
  tr-xh-g3 (`earnings.weekRange`, `emptyWeek`), tr-zu-g5 and tr-xh-g5 (`client.trainers.week.range`), tr-xh-g2. M5h:
  tr-zu-g1's, tr-zu-g2's and tr-zu-g5's CLDR notes (the full stop ending `relative.day.past.other`), tr-st-g4's and
  tr-st-g5's (`months.format.abbr.m6` "Jan" for June, `.m9` "Leo"), tr-xh-g5's and tr-xh-g2's ("Okthobha" and
  "Okthoba", `days.format.abbr.tue` "Lwesb"). M5i: gl-a-3's fix-round report and M5h's report ("For the conductor":
  the `site-tests` and `suite-language` gate checks failing on the step-2 merge). `tx-zu`: the two `max` errors of
  `check.mjs --locale zu` on the step-2 merge (`coach.calendar.form.price.theirs` 21 of 18, `.usual` 25 of 24, with
  `format.app.money.free` as "Mahhala"); `tx-st`: the one of `--locale st` on the round-2 merge
  (`coach.calendar.form.price.usual` 25 of 24, with "Mahala"). gl-a-3: every `tr-<l>-g<n>` report's closing section
  (glossary and style-guide suggestions, forms, `same` words).

### Train 5 packages and reviews

| Package | Handover | Report | Review |
|---|---|---|---|
| gl-a-1 glossary and style guide: `zu`, `xh`, `ss`, `nr`, `ts` | 15045b7 | f800a66 | merge on the first review, with three minor findings for the conductor (the class 15, 2 and 14 possessive concords missing from the five guides; xh.md’s `monthYear` example and the styles that take no prefix; the `resistanceBand` chip’s form), applied at the merge. |
| gl-a-2 glossary and style guide: `nso`, `tn`, `st`, `af`, `ve` | 126bcfd | f2fd5cc | fix on the first review (report 2511669: Tshivenḓa “client” in two noun classes; three minors: the ṅ apostrophe rule, the no-show heading, one word per term in ve `comment` and af `goal`), merge on the second, with two minor findings for the conductor (the word for “now” in nso.md and tn.md as the `relative.now` gap; ve.md’s one-letter weekdays and AM/PM), applied at the merge. |
| M5d format packs of wave A | e6363ce | 726ef75 | merge on the first review, with three minor findings for the conductor (the stale `format-thin.test.mjs` comment and the `coverage.json` gap, both M5e’s items; the spec’s item 3 corrected: the nso, tn and st date patterns equal root’s, so the year-first order goes to the native reviews). Its Checks line’s `build.mjs --check` needs the three targets. |
| M5e relative times and the Sotho-Tswana date order | 5e64821 | 175eca7 | fix on the first review: the handover failed 9 i18n tests in three test files outside its Owns (`format-thin.test.mjs`, `format-intl.test.mjs`, `fixtures/cldr/locales.json`; its loan request could not reach the conductor, so it left the tested patch in its report); the reviewer applied that patch and passed every i18n test and the full strict gate with it, so the conductor stopped the fix round and committed the patch at the merge, with the two minors (the test file’s header; the nso, tn and st guides’ date sentences, AM/PM and relative times). |
| M5b the tools: the style-guide check, provenance by resolved English | e58c772 | 15019a5 | fix on the first review (report 9c01d24: the handover failed one i18n test in `check.test.mjs`, outside its Owns, whose loan request could not reach the conductor, so it left the tested two-line patch in its report; a minor in `styleSections()`: inline code in three backticks and `<!--` inside a code block, fixed with two tests in 2c525ef), fix again on the second (report 85234e5: the same file; a new minor: a code fence opened on a list item’s own line hid the headings after it, fixed with a test in a4b4713) and on the third (report 15019a5: the same file alone, the workflow’s two fix rounds spent). The conductor applied the patch at the merge; the reviewer’s trial merge with it passed every i18n test and `--glossary` for the ten wave A languages. |
| M5a the harness: the browser-closed stop, the build lock, the clash check, six states | 68367de | 999b264 | merge on the first review, with one minor finding for the conductor (`sweep.mjs` still does not stop when its browser closes; the spec named `english.mjs` only): Follow-ups below. The reviewer ran `english --train` and the sweep on the changed screens only; the rest of the gate passed. |
| M5c the peek’s format pack | fca8136 | b998494 | merge on the first review, with two minor findings for the conductor (README, DESIGN 1.5 and 1.12 and Train 2’s kept difference still described a peek reading the full bundle: applied at the merge; `loadersWithPacks()` in `app.mjs` wraps `loadersTs()` because `lib/codegen.mjs` is in no Owns list: Follow-ups below). The reviewer ran every spec check but the gate’s `english --train` and full sweep. |
| tr-af-g1 Afrikaans g1 (shared) | 13f3847 | 217b7ec | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-af-g2 Afrikaans g2 (coach booking, calendar, clients, exercises, frame, home) | a65306b | f9f544e | merge on the first review, with one minor finding (step2-reviews.md) |
| tr-af-g3 Afrikaans g3 (coach money, nutrition, programs, records) | d43c792 | daa18f4 | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-af-g4 Afrikaans g4 (coach settings, social, start; client booking, food, health, home, progress) | f476d07 | 85ea1c0 | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-af-g5 Afrikaans g5 (client settings, social, start, trainers, workouts; format, language, errors) | 8e072a4 | 62ca70e | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-af-g6 Afrikaans g6 (server, content, legal, native, site, store) | 6298764 | 6d16b07 | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-zu-g1 isiZulu g1 (shared) | 7fb80a0 | 6ddc444 | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-zu-g2 isiZulu g2 (coach booking, calendar, clients, exercises, frame, home) | 1f4ece4 | cd2ea34 | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-zu-g3 isiZulu g3 (coach money, nutrition, programs, records) | 572f161 | 60bed48 | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-zu-g4 isiZulu g4 (coach settings, social, start; client booking, food, health, home, progress) | d758d21 | 946e90d | fix on the first review (report 86fb2fb: one blocking finding in booking.json), then merge on the second, with one minor finding (step2-reviews.md) |
| tr-zu-g5 isiZulu g5 (client settings, social, start, trainers, workouts; format, language, errors) | 0958004 | ff0de66 | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-zu-g6 isiZulu g6 (server, content, legal, native, site, store) | 91ecec0 | 9a8fb39 | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-xh-g1 isiXhosa g1 (shared) | 2a39bff | 08506dc | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-xh-g2 isiXhosa g2 (coach booking, calendar, clients, exercises, frame, home) | 1c615bd | 48b2c08 | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-xh-g3 isiXhosa g3 (coach money, nutrition, programs, records) | deb1e5e | 7c7c32d | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-xh-g4 isiXhosa g4 (coach settings, social, start; client booking, food, health, home, progress) | 7029028 | c70bcbc | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-xh-g5 isiXhosa g5 (client settings, social, start, trainers, workouts; format, language, errors) | 3cb65d3 | ebda8eb | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-xh-g6 isiXhosa g6 (server, content, legal, native, site, store) | f3c23be | 291c6c9 | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-nso-g1 Sepedi g1 (shared) | e489dab | 09bd405 | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-nso-g2 Sepedi g2 (coach booking, calendar, clients, exercises, frame, home) | c60f9b2 | c4d064f | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-nso-g3 Sepedi g3 (coach money, nutrition, programs, records) | e7dcbe7 | 005f001 | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-nso-g4 Sepedi g4 (coach settings, social, start; client booking, food, health, home, progress) | d0beb50 | 210a252 | merge on the first review, with five minor findings (step2-reviews.md) |
| tr-nso-g5 Sepedi g5 (client settings, social, start, trainers, workouts; format, language, errors) | 4a04213 | d920ce1 | merge on the first review, with five minor findings (step2-reviews.md) |
| tr-nso-g6 Sepedi g6 (server, content, legal, native, site, store) | 9f4ca27 | a1f194e | merge on the first review, with one minor finding (step2-reviews.md) |
| tr-tn-g1 Setswana g1 (shared) | 82eb744 | 2ebaa9f | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-tn-g2 Setswana g2 (coach booking, calendar, clients, exercises, frame, home) | df334e9 | 2040bea | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-tn-g3 Setswana g3 (coach money, nutrition, programs, records) | fc7eb62 | 22f463d | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-tn-g4 Setswana g4 (coach settings, social, start; client booking, food, health, home, progress) | 27fe941 | d85ef4b | merge on the first review, with six minor findings (step2-reviews.md) |
| tr-tn-g5 Setswana g5 (client settings, social, start, trainers, workouts; format, language, errors) | 1e7ed52 | a5b9d5e | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-tn-g6 Setswana g6 (server, content, legal, native, site, store) | 247d701 | e24d847 | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-st-g1 Sesotho g1 (shared) | 30e8278 | 85daa8c | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-st-g2 Sesotho g2 (coach booking, calendar, clients, exercises, frame, home) | bc67ea1 | 65f04e8 | merge on the first review, with six minor findings (step2-reviews.md) |
| tr-st-g3 Sesotho g3 (coach money, nutrition, programs, records) | 80203ea | 1393591 | fix on the first review (report b52a8c3: one blocking finding in money.json), then merge on the second, with two minor findings (step2-reviews.md) |
| tr-st-g4 Sesotho g4 (coach settings, social, start; client booking, food, health, home, progress) | 525c8b5 | a5c1f2c | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-st-g5 Sesotho g5 (client settings, social, start, trainers, workouts; format, language, errors) | c7d3227 | 3c0ba14 | merge on the first review, with five minor findings (step2-reviews.md) |
| tr-st-g6 Sesotho g6 (server, content, legal, native, site, store) | f889200 | 1e6c043 | merge on the first review, with five minor findings (step2-reviews.md) |
| tr-ts-g1 Xitsonga g1 (shared) | f3e05b8 | 3f4b120 | merge on the first review, with one minor finding (step2-reviews.md) |
| tr-ts-g2 Xitsonga g2 (coach booking, calendar, clients, exercises, frame, home) | bace8fb | 189f862 | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-ts-g3 Xitsonga g3 (coach money, nutrition, programs, records) | 705affe | e10e614 | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-ts-g4 Xitsonga g4 (coach settings, social, start; client booking, food, health, home, progress) | 6d11d02 | 4b03ebb | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-ts-g5 Xitsonga g5 (client settings, social, start, trainers, workouts; format, language, errors) | c4db684 | 20463a7 | merge on the first review, with six minor findings (step2-reviews.md) |
| tr-ts-g6 Xitsonga g6 (server, content, legal, native, site, store) | 390a211 | 4defdc1 | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-ss-g1 siSwati g1 (shared) | fa304f1 | 82cb55b | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-ss-g2 siSwati g2 (coach booking, calendar, clients, exercises, frame, home) | 78ca223 | ec50530 | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-ss-g3 siSwati g3 (coach money, nutrition, programs, records) | 9d50159 | 89b160c | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-ss-g4 siSwati g4 (coach settings, social, start; client booking, food, health, home, progress) | 901533b | c975ac3 | merge on the first review, with five minor findings (step2-reviews.md) |
| tr-ss-g5 siSwati g5 (client settings, social, start, trainers, workouts; format, language, errors) | e93492c | 74234f3 | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-ss-g6 siSwati g6 (server, content, legal, native, site, store) | 4c867f5 | 52f87f1 | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-ve-g1 Tshivenḓa g1 (shared) | 8c8e1bb | 4a37b6f | merge on the first review, with one minor finding (step2-reviews.md) |
| tr-ve-g2 Tshivenḓa g2 (coach booking, calendar, clients, exercises, frame, home) | 0e59006 | 3383c93 | merge on the first review, with six minor findings (step2-reviews.md) |
| tr-ve-g3 Tshivenḓa g3 (coach money, nutrition, programs, records) | 15b1a34 | 616fa8f | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-ve-g4 Tshivenḓa g4 (coach settings, social, start; client booking, food, health, home, progress) | 83ce8b0 | 71fd33d | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-ve-g5 Tshivenḓa g5 (client settings, social, start, trainers, workouts; format, language, errors) | d73950a | a36c7a6 | merge on the first review, with five minor findings (step2-reviews.md) |
| tr-ve-g6 Tshivenḓa g6 (server, content, legal, native, site, store) | d379148 | cebfa9a | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-nr-g1 isiNdebele g1 (shared) | 0655ba0 | bb7cf4d | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-nr-g2 isiNdebele g2 (coach booking, calendar, clients, exercises, frame, home) | 4007c42 | 0a4d924 | merge on the first review, with two minor findings (step2-reviews.md) |
| tr-nr-g3 isiNdebele g3 (coach money, nutrition, programs, records) | 478bc48 | 272ba17 | merge on the first review, with three minor findings (step2-reviews.md) |
| tr-nr-g4 isiNdebele g4 (coach settings, social, start; client booking, food, health, home, progress) | 496f815 | bdd6fd2 | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-nr-g5 isiNdebele g5 (client settings, social, start, trainers, workouts; format, language, errors) | 01bfec9 | 7c4cfd4 | merge on the first review, with four minor findings (step2-reviews.md) |
| tr-nr-g6 isiNdebele g6 (server, content, legal, native, site, store) | b04c245 | 6de37e7 | merge on the first review, with four minor findings (step2-reviews.md) |
| tx-zu isiZulu: the booking form's two price placeholders over their `max` | b430f13 | 5063658 | merge on the first review, with no findings (`check.mjs --locale zu` from 2 errors to 0, the warning count unchanged; "eka-{first}" and "eyakho evamile" lean on the field's label) |
| tx-st Sesotho: the booking form's usual-price placeholder over its `max` | 7b6f32d | b9671b4 | merge on the first review, with no findings (the longest branch from 25 to 19 graphemes of 24; "ya kamehla" matches `coach.money.priceSheet.usual`) |
| M5f the glossary check: terms inside kept names, path signs the English holds | e18736f | 1a521c0 | merge on the first review, with one minor finding for the conductor (the goal's wording, "take out every `same` phrase", differs from the rule as built, which hides a term only inside a longer kept phrase: PLAN amended at 0d80d54) |
| M5h the CLDR faults of wave A: a corrections file beside the packs | cc72929 | a3e2e68 | merge on the first review, with three minor findings for the conductor (its report's patch 1 to `format-intl.test.mjs`, outside its Owns, applied at the merge; patch 2 to `week-ranges.test.mjs` when M5g merges; `i18n/tr/st/format/cldr.json` still saying "Jan" for June, for the Sesotho fixer). The reviewer checked the corrections against the raw CLDR 48 files and ran the gate's 40 checks one by one with the patch: 38 pass, `site-tests` and `suite-language` fail on the base too (M5i). |
| gl-a-3 the words the translators asked for: 22 new English terms, forms, `same` words and style lines in ten languages | 51d89aa | 37219d3 | fix on the first review (report 29f9608: `update` not a term, the report's section 2 wrong, af "kkal" without its point; four minors), then merge on the second, with three minor findings for the conductor (five Tshivenḓa forms the reports list; four short forms whose stems match common words; "every group" notes where one group differs), applied at the merge with one more Setswana form ("go sa tle") for a heading the dropped form had covered. `check.mjs --locale <l>` warnings after it: af 102, zu 381, xh 499, nso 543, tn 596, st 443, ts 785, ss 451, ve 553, nr 452 (the 22 new terms raise about 265 of them, for step 4; the older terms' warnings fell in every language). |
| M5i the invite page's Afrikaans and the language suite, with wave A listed | af1c753 | 5dd8f4d | merge on the first review, with one minor finding for the conductor (the title of `site/tests/languages.test.mjs`'s label test still said "in both seeds": renamed at the merge). The invite case takes the first language the build does not list, worked out at run time (Hausa today), and is skipped with a line when every language is listed; the Afrikaans cases run on the build the suite already serves; `e2e/tests/language-unlisted.test.mjs` is new. The reviewer ran the strict gate: 40 checks pass on 5dd8f4d. |

### Step 1 merge (Train 5)

- On `worldwide-merge-5` from 6f57f41, in this order: 89a654d adds M5d's spec (PLAN.md and this section); 97ec5b2
  merges gl-a-1 (`worldwide-gl-a-1` at f800a66; review: merge, three minors); b634d62 merges gl-a-2
  (`worldwide-gl-a-2` at f2fd5cc after its fix round; review: fix, then merge with two minors); 1822d12 applies the
  two reviews' notes and the exercise-names decision (below); c6d395f adds M5e's spec; 2611214 merges M5d
  (`worldwide-m5d` at 726ef75; review: merge, three minors); b1191f1 fills M5d's row and corrects M5e's Checks line;
  3d87715 merges M5e (`worldwide-m5e` at 175eca7; review: fix on three test files outside its Owns alone, so the
  conductor stopped the fix round) and a01300c applies its tested patch and the two minors; 1952c64 merges M5b
  (`worldwide-m5b` at 15019a5 after two fix rounds; review: fix three times on one test file outside its Owns) and
  e89c4aa applies its patch; 649cd94 merges M5a (`worldwide-m5a` at 999b264; review: merge, one minor) and 984d51c
  fills its row; 7151856 merges M5c (`worldwide-m5c` at b998494; review: merge, two minors) and dc846fc applies its
  documentation items (below). The packages change no file in common but `docs/worldwide/reports/`, each its own file.
- Applied by the conductor at 1822d12 (`step1-minors.py` in the conductor's scratch folder), from the two reviews and
  the reports: the class 15, 2 and 14 possessive concords with examples in the zu, xh, ss, nr and ts guides ("kuka-"
  in zu and xh, "kwa-" in ss, "kwaka-" in nr, "ka" in ts); xh.md's "Okthobha 2026" and its `weekdayDayMonth` sentence;
  a note on `resistanceBand` in the five Nguni and Xitsonga glossaries (the full term stands on the equipment chip,
  its length warning is expected, no shorter word replaces it); the word for "now" in nso.md (gabjale) and tn.md
  (jaanong, gone jaanong) as the `relative.now` gap; ve.md's one-letter weekdays (M, V, R, Ṋ, Ṱ, M, S) and that AM and
  PM stay. DECISIONS.md records the decision gl-a-1 asked for: the gym exercise names stay in English in nine of the
  ten wave A languages (44 names in the Nguni and Xitsonga glossaries' `same`; Sotho-Tswana and Tshivenḓa also keep
  the equipment loanwords dumbbell, kettlebell and barbell; Afrikaans keeps fourteen).
- Applied at a01300c: M5e's patch (`format-thin.test.mjs`, `format-intl.test.mjs`, `fixtures/cldr/locales.json`: the
  nine thin languages, the three Sotho-Tswana ones taking en-ZA's formats) and, from its report, the nso, tn and st
  guides' date sentences (the app writes the day first and then the month's name since M5e: "9 Oktobore 2026",
  "Oktobore 2026"), AM and PM, and the relative times as `format.cldr` messages that keep `{0}`. The twelve English
  `format.cldr.relative.*` keys M5e added have `en-changes.json` entries and no ENGLISH-CHANGES.md row: an English
  reader sees no change (they fill the format packs of the languages whose CLDR data has no relative-time patterns).
  `docs/worldwide/english-changes/m5e.json`, written at this merge, lists the twelve as added (DESIGN 12.1), so
  `provenance.mjs --base 6f57f41` reports them listed; their words equal English's own CLDR patterns.
- Applied at e89c4aa: M5b's two-line patch (`check.test.mjs` plants a style guide beside the planted Russian
  glossary), a README sentence that a relative-time gap keeps its `{0}`, and the README's Errors paragraph rewrapped.
  After it `node --test 'i18n/tests/*.test.mjs'` 355 pass; `check.mjs --glossary <l>` 0 errors, 0 warnings for the ten
  wave A languages with M5b's style-guide check; the locked check 4,475 messages, 0 errors.
- Applied at dc846fc, from M5c's report 4: `i18n/README.md`'s table of generated files gains the row for
  `bundles/format/<code>.i18n` (`{ v, locale, format }`) and names `formatPacks` in the loaders' row; DESIGN 1.5 lists
  the format-pack asset and the third loader map; DESIGN 1.12's "Kept difference (Train 2, M2c)" bullet gives way to
  the pack a peek reads (about 20 KB); Train 2's kept difference and its follow-up above are closed.
- M5a's six new harness states (coach `money-prices-own-free`; client `booking-home-invite-nameless`,
  `progress-check-in-reply-nameless`, `progress-check-in-reply-arabic`, `progress-reply-nameless`,
  `progress-reply-arabic`), each at 360, 390 and 1280 px, get their snapshots at this merge (`english --write`, below).
  The "Notes for Train 5" harness bullet now says the shards may start together and that a run stops at the first
  browser-closed failure.
- The packages' other items for the conductor, and what became of each:
  - gl-a-1 and gl-a-2 consulted no speaker, dictionary or corpus (isiZulu, isiXhosa and Afrikaans the surest; siSwati,
    isiNdebele, Xitsonga and Tshivenḓa the least): the terms their reports mark (check) and name for a first read (nr
    and ts `exercise`, nr `book`, ss and nr `glutes`, ts `settings`, the ss and nr possessives before names, check-in,
    subscription, the exercise/workout split, ve booking, invite, client, suspended and "inwi" for you) go to the top
    of KIT-A's kits, with the questions below (Follow-ups).
  - isiZulu's plural category `one` also covers 0, so that branch shows `#` (the zu guide says so): a step 2 and 3
    check by eye, and a KIT-A question.
  - siSwati and isiNdebele month names come from `format/cldr.json` (isiNdebele without a prefix, for "ngo-{date}";
    siSwati dates after a colon): in tr-ss-g5's and tr-nr-g5's `extra` at step 2.
  - Short terms (sula, susa, ngena, phuma, ts ala) match inside other words, so `--glossary` can miss a wrong or
    absent term: the step 3 reviewers read delete/remove, sign in/out and decline by eye (their `extra`).
  - gl-a-2's CLDR faults of nso, tn and st ("or" lists in English, "+5 min" relative times, the year first, English
    narrow weekdays): M5d (the "or" word and the narrow weekdays as gaps) and M5e (relative times as gaps; the three
    languages take en-ZA's date patterns, `formatsFrom` in `locales.json`, keeping their own names, numbers and the tn
    apostrophe group mark). M5d's spec item 3 said Sepedi contributors wrote nso's year-first pattern: wrong, it
    equals root's, hence M5e; whether the year may come first goes to the native reviews.
  - `check.mjs --locale af` gives 5 glossary warnings on `site.invite.iosNote` and `openNote`, from `{@…}` references
    to labels not translated yet: expected to go once the g5 and g6 files land (checked at step 2's merge).
  - Expected warnings the step 3 fixers record: Glute Bridge kept in English in nso, tn, st and ve; the nso tab label
    "Dipoledišano" (12 letters on a 10-letter tab).
  - M5d: the own-data languages' "or" end pattern keeps root's comma ("{0}, {w} {1}"): the apps'
    `tests/format-locales.test.ts` compare zu with Intl, and nothing joins a list with "or" today. `ts` gained 72 city
    names from its regional overlay. `coverage.json` counts one-letter root patterns.
  - M5e: AM and PM stay the language's or root's data unless a native review gives words.
  - M5b: `styleSections()` reads inline code in three backticks, `<!--` inside a code block and a code fence opened on
    a list item's own line (fixed in its fix rounds, with tests). The style-guide check allows extra `## ` sections; a
    missing, repeated, out-of-order or empty required heading is error code `style`.
  - M5c: Home's language offer card reads the peek bundle and the pack (about 20 KB) and never the full bundle, so
    Train 2's follow-up is met in its first form; the web `_headers` rule already covers the new folder; carrying each
    pack twice costs 6 to 9 percent more language assets. Another load flake, coach `social-comments-owner` at 360 px
    recorded without its options menu once in the package's gate: it matched in the review's English diff; the
    re-recording and M5a's waits cover it.
  - M5a: the clash-check flake was the harness's clock jump running out the app's 15-second request limit while the
    question was open; the four booking states now wait for the form's answer, and text differences are not retried.
    The `.pid` files hold the process's start time, so a reused id does not look alive.
- Checks on dc846fc, the merged tree (this commit adds only the entry, `english-changes/m5e.json` and the six
  snapshots): `npm run i18n` coach 3,015 keys, client 2,284; `tsc --noEmit` and `expo lint` clean in both apps; the
  apps' tests 360 (client) and 417 (coach) pass; `check.mjs` 4,475 messages, English locked, 0 errors, 0 warnings;
  `--twins` 153 listed, 0 differ; `--locale en` 0 errors, 0 warnings; `--glossary <l>` 0 errors, 0 warnings for the
  ten wave A languages (with M5b's style-guide check); `literals --check` 514 files, no count above the baseline;
  `provenance.mjs --base 6f57f41 --files "i18n/en/*/*.json"` 12 added texts, all listed in `english-changes/m5e.json`,
  0 neither; `build.mjs --site --store --native --check` generated files match; `raises --check` and `--check-map`;
  `cldr --check` 105 files match CLDR 48; `store/check.mjs`; `contract.mjs --only functions`; `legal/build.mjs
  --check` all 8 files match; `presses.mjs --check` 204 steps, 0 missing ids; tests: e2e 153 pass (1 skipped), i18n
  359 pass, scripts 35 pass (1 skipped). (`merge-static.sh` in the conductor's scratch folder, copied to the project
  files.)
- English: `english --train` on dc846fc, each app as its own background run (01:09 to 02:01 UTC): client 1,959 same, 0
  DIFF, 15 new (the five new states at three widths), 0 flaky; coach 2,379 same, 0 DIFF, 3 new
  (`money-prices-own-free`), 0 flaky; both passed. `english --write --screens <the new states>` wrote their six
  snapshot files (five client, one coach) in this commit; none of them carries the registered office address (REL-1's
  check). The gate's own `english --train` runs on this commit below.

### Step 1 gate (Train 5)

- `node scripts/worldwide-gate.mjs --train --strict --workers 2` on the merge commit 2004b77, in parts as in Train 4
  (each part a background command of this thread, at most three at a time), 2026-12-29 02:02 UTC to 2026-12-29 04:50
  UTC. Part 1 (`--only 1 --only 2 --only 3 --only 4` and step 5's `coach-smoke`, `client-smoke`, `suite-language`,
  `suite-rtl`, `suite-rtl-client`, `suite-rtl-coach`, `suite-scripts` and `coverage`), 43 checks, passed in 16 min 44
  s (the two smokes 26.1 s and 26.5 s; the suites 2 min 52 s, 2 min 07 s, 1 min 20 s, 1 min 48 s and 1 min 26 s;
  `cldr.mjs --check` 28.8 s; the two `expo export`s 17.5 s and 21.4 s; the e2e tests 1 min 37 s; the i18n tests 1 min
  06 s). `english --train`, one command per app: the client all 1,974 screens the same in 38 min 02 s, the coach all
  2,382 the same in 52 min 00 s; no DIFF, no new, none flaky (the six new states' snapshots are in 2004b77, so every
  screen compares with its own).
- The sweep as eight shards (`--shards 8 --only sweep-<i>of8`): all eight passed (33 min 22 s, 34 min 48 s, 34 min 53
  s, 34 min 54 s, 34 min 46 s, 33 min 59 s, 34 min 38 s and 33 min 10 s), 13,068 screens ok (coach 7,146, client
  5,922; Train 4's last gate swept 13,014: M5a's six states add 54 screens over three locales and three widths), no
  FAIL; 116 failures on those screens matched entries of `e2e/known.json` (the log prints each as a `known:` line and
  the screen stays `ok`).

### Step 1 published

- `worldwide` fast-forwarded from 6f57f41 (the Train 5 start) to the commit that adds this entry (docs only after
  2004b77). Step 1 of wave A is complete: the ten glossaries and style guides (gl-a-1, gl-a-2), the tools (M5b), the
  harness (M5a), the peek's format pack (M5c), the format packs of wave A (M5d) and the relative times with the
  Sotho-Tswana date order (M5e). Step 2 (the sixty translation packages `tr-<l>-g<n>`, PLAN.md "Trains 5 to 8")
  launches from this commit with `train.js`, each package reading this section, "Notes for Train 5", its language's
  glossary and style guide and the Follow-ups above that name it.

### Loans (Train 5, step 1)

- A package's loan request cannot be answered while it runs (the launcher's agents take no messages), so M5b and M5e
  left their tested patches in their reports' "For the conductor" sections and the conductor applied them at the
  merge. The note in "Notes for Train 5" now says so for steps 2 to 7.
- M5e: `i18n/tests/format-thin.test.mjs`, `i18n/tests/format-intl.test.mjs`, `i18n/tests/fixtures/cldr/locales.json`
  (applied at a01300c).
- M5b: `i18n/tests/check.test.mjs` (applied at e89c4aa).

### Follow-ups (Train 5, step 1)

- KIT-A's native review asks, beside the (check) terms: the tn apostrophe group mark (1'250,5) and Botswana's "P"; the
  tn and st all-number date y/MM/dd (en-ZA's since M5e); whether nso, tn and st may write the year first in a
  month-and-year; words for AM and PM; isiZulu's `one` covering 0.
- `glossary.mjs` `FENCE_RE` was fixed for list-item fences in M5b's second fix round; no wave A guide needed it.
- `loadersTs()` in `i18n/tools/lib/codegen.mjs` could carry the third map `formatPacks` itself instead of `app.mjs`'s
  `loadersWithPacks()` around it (M5c's report 4.3): a tidy-up with the same output.
- The coach ar-XB bundle is 388,249 bytes of the 409,600-byte budget (DESIGN 1.12): a long real language could come
  near it; watch the bundle sizes at each wave's merge.
- `sweep.mjs` still does not stop when its browser closes (M5a fixed `english.mjs` only; `browserGone()` in
  `e2e/lib/english.mjs` can be reused); a stopped `english` run prints the command for the screens left without
  `--shard`, so it may repeat a width already compared.

### Step 2 merge (Train 5)

- On `worldwide-merge-5` from e29db85 (step 1's publication), in three parts as the reviews came in, each merge
  `--no-ff` after a `merge-tree` dry run with no conflict and a check that the package's commits start at e29db85 and
  touch only `i18n/tr/<l>/` and its own report: part a, Afrikaans, isiZulu and isiXhosa (2f5fe15 tr-af-g1 to 0d204a7
  tr-xh-g6, eighteen merges), then 09d5f87 adds the specs of M5f, M5g, gl-a-3 and the `tx-<l>` rule; part b, Sepedi,
  Setswana and Sesotho (85d336b tr-nso-g1 to 7a946cc tr-st-g6), then 2c85946 merges tx-zu (`worldwide-tx-zu` at
  5063658), 51648b5 tx-st (`worldwide-tx-st` at b9671b4) and e577213 M5f (`worldwide-m5f` at 1a521c0); part c in two
  rounds, c729e35 tr-ts-g2, 52cfeb4 tr-ts-g6, 49197ea tr-ss-g1 and 4c6248e tr-ss-g2 first, then 0d80d54 (M5f's rule as
  built in PLAN.md, and the Notes bullet that the i18n tests need both apps' `node_modules`) and 12e9f72, then the
  other twenty (f642498 tr-ts-g1 to 460598d tr-nr-g6: Xitsonga, siSwati, Tshivenḓa and isiNdebele); ff1385a adds
  `docs/worldwide/reports/step2-reviews.md`, 6de458d M5h's spec and `reports/step2-notes.md`, 9100553 M5i's spec,
  9ce4fb2 the rows above. «M5 MERGES» Each translation package's handover and report are in the table; every review
  said merge on the first reading but tr-zu-g4's and tr-st-g3's, which had one blocking finding each, fixed in a round
  inside the workflow and merged on the second review. The 62 reviews' 196 minor findings are in `step2-reviews.md`,
  by language and group, for the step 3 reviewers; the sixty reports' closing sections are digested in
  `step2-notes.md` (glossary and style for gl-a-3, cross-group consistency and per-language extras for step 3, KIT-A
  questions, tooling and process for the conductor, English wishes under the lock, counts).
- The usage limit of 29 December (06:39 to 08:40 UTC) stopped part c's twenty running agents (seventeen reviews and
  the builds of tr-nr-g3, tr-nr-g5 and tr-nr-g6) and M5g's build, and the machine restarted. The half-pushed work was
  kept in local branches, `worldwide-tr-nr-g5`, `worldwide-tr-nr-g6` and `worldwide-m5g` were set back to their bases
  (a forced push to the base commit, since the host refuses a branch deletion), the workflow was resumed from its
  journal (25 saved results served from the cache, 23 agents ran again, every verdict merge) and M5g was launched
  again from 0d80d54 with a note that its branch had been reset. The notes' "interrupted runs" item (tr-nr-g3 found an
  uncommitted draft, tr-nr-g5 five unpushed commits) is this pause seen from the agents.
- Checks after the sixty merges (460598d): the locked `node i18n/tools/check.mjs` 4,475 messages, 0 errors, 0
  warnings, with translations in the ten languages (and the Arabic site seed); `--locale <l>` 0 errors for each, once
  tx-zu and tx-st had merged: two isiZulu and one Sesotho `max` errors appeared only on the merged tree, where
  `{@format.app.money.free}` resolves to the language's word ("Mahhala", "Mahala"), which is why the `tx-<l>` rule
  exists; warnings before gl-a-3: af 158, zu 926, xh 1,023, nso 552, tn 615, st 451, ts 909, ss 732, ve 538, nr 818
  (the packages counted 7,601 in their own trees; references to other groups resolve on the merged tree, and M5f hides
  kept names and path signs); `--glossary <l>` 0 errors, 0 warnings for the ten; `node i18n/tools/build.mjs --memory
  --locale <l> --check` for the ten: 0 messages to fill, every message being its package's own, so the deliberate
  double translations the notes name (xh g1, tn g1, zu g5) stayed apart. «FINAL CHECKS»
- The notes' items for the conductor (`step2-notes.md`, "Tooling, data and process"), and what became of each:
  - CLDR faults no translation can mend (the isiZulu full stop after `relative.day.past.other`, Sesotho's "Jan" for
    June and "Leo", isiXhosa's two spellings of October and "Lwesb"): M5h. Wording rather than faults (isiZulu short
    durations and bare past hour and minute, Sesotho's and Sepedi's English unit words and currency names, siSwati's
    short names being the translator's own, city and country prefixes): KIT-A questions and the step 3 reviewers
    (Follow-ups below). The reports' miscounts of copied `format.cldr.*` entries (tr-af-g5, tr-xh-g5) change nothing.
  - `check.mjs` reading "Health Connect" as the term `connect` and the path sign `›` as a quotation mark: M5f, merged
    before part c. Its refusal of a translation without `{fromDay}` or `{firstDay}`: M5g gives the four week messages
    the last day's number instead (the ten languages' translations of those keys go stale at its merge: step 4).
  - The glossary matcher's limits (separable verbs, fused noun-class prefixes, inflected forms, an English word in
    another sense, references compared unresolved): gl-a-3 adds the forms and `same` words a form can carry; the rest
    are warnings the step 3 reviewers read past, and a tool change goes to Follow-ups.
  - `max` too tight on nine keys, a narrow place in `client.workouts.plan.week.anyDay`, fixed style-guide sentences
    that always warn, push lines measured without their names: Follow-ups (step 4 decides on a `max`, which is a
    change to the locked English catalogue; the screenshot step sees the narrow place).
  - `groups.json` counts distinct English texts, not keys (g1 561 of 608, g2 561 of 660, g3 737 of 909, g4 618 of 846,
    g5 617 of 971, g6 434 of 467): nothing was missing; later briefs give the key counts. Entries for `translate:
    false` keys are refused by design (twelve such keys per language stay absent). The reports rule (PLAN.md rule 12
    against the briefs) was already settled in "Notes for Train 5". The host's "moved" notice on pushes is harmless.
  - No step-2 package looked at a screen: the SCR lines of the notes' section 3 are the first list for the screenshot
    review (`sr-<l>-coach`, `sr-<l>-client`); the cross-group and per-language items of sections 2 and 3 go into the
    step 3 briefs (`rv-<l>-g<n>`), with the by-eye reads of short terms and the g3 and g4 check-in wording that must
    match.
«PACKAGE NOTES»

### Follow-ups (Train 5, step 2)

- `max` too tight for several languages, to decide at step 4 (a change is an English-catalogue change under the lock):
  `coach.calendar.status.cancelled` 10 (af "Gekanselleer" 12; tn and st want a "Booked" of at most 10),
  `coach.records.markPaid` 14, the last check-in label 14 (af), `coach.records.stat.day` and `stat.week` 12 (tn, ts),
  `chat.call.control.openSettings` 20 (tn, nr), `stories.yours` 12 (tn, st), `client.progress.weight.chartRange` 11
  (st); `coach.calendar.form.price.usual` 24 and `.theirs` 18 depend on the word for "free" (xh "Simahla" fits
  exactly). Fixed style-guide sentences ("check your connection" in nso, "Ringeta nakambe" in ts, the fixed failure
  sentences of ss, nr and tn) always warn on length: one disposition per sentence, or an exemption in the check.
- After M5g, the four week messages (`coach.calendar.tab.week`, `client.trainers.week.range`,
  `coach.money.earnings.weekRange`, `earnings.emptyWeek`) have new English, so their forty translations show as stale
  and the step 4 fixers write them with the last day's number (the notes' section 6 asked for exactly this).
- English wishes under the lock, for a later English round: `coach.money.prices.ownHint` and
  `errors.server.alreadyTrainerChangeLeave` name buttons in plain words where a `{@key}` reference would keep them
  equal to the labels.
- For KIT-A, beside the (check) terms: the isiZulu short durations ("1 hora", "2 hr", "30 iminithi") and bare past
  hour and minute; Sesotho "Leo" beside "Lwetse" and "Phj" for June (our choice); isiXhosa "Sept" inside a date
  against "Sep" alone; Sesotho's and Sepedi's English unit words and currency names; siSwati's short month and weekday
  names (the translator's own); the locative prefixes of isiXhosa country names (`{country}` stands after a colon) and
  of city names.
- `i18n/tr/st/format/cldr.json` still says "Jan" for June in `months.format.abbr.m6` and the stand-alone form: not
  gaps, so they reach no screen, but a kit made from that file would show them; tf-st puts "Phj" there.
- The glossary matcher could resolve `{@key}` references before comparing and carry a list of excepted keys per term
  ("Leave" a page against "Leave" a trainer): a tooling package if the warnings stay noisy at step 4.
- Before a launch, compare the local `worldwide-*` branches with the host's: an interrupted agent leaves half-pushed
  work that the next one finds (tr-nr-g3, tr-nr-g5, M5g this time).
«LATER FOLLOW-UPS»
