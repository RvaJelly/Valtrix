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
  in the `timer` style; the full sweep adds a sample for each before release.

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
| W1 web shell, invite page, store, permissions | e1007c9 | f92d355 | three blocking findings, each needing lines outside its list (below); sent back with them |

Every review found the changed files inside the package's Owns list (with this section's decisions), except W1's
`i18n/en/shared/offline.json` (accepted below). No file is changed by two packages.

### Merge

- `worldwide-merge-1` from the train base 0a1b2ad: X1, X2, X3, X4, X5, V1 and V2 (each at its report commit) merged
  with `--no-ff` in that order (5b1c8ee, c882a4a, 71b833f, a851ac9, dd834b1, c750e4a, cc7c35e), with no conflict.
  On the merged tree both apps' `npm run i18n` and `npx tsc --noEmit` pass, and `check.mjs` reads 1,361 English
  messages with no error or warning. W1 merges after its fix round; M1a starts from the commit that adds this entry.
  Both merge before the merge checks.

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
  to right. Its data stay English (decision 19; the Home numbers go to M1a).
