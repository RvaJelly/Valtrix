# M1b. Train 1 merge follow-ups, app fixes: report

- **Package.** M1b (docs/worldwide/PLAN.md, "#### M1b." under "## Train 1."; `TRAINS.md` Train 1; the "For the
  conductor" sections of `reports/{x1,x2,x3,x4,x5,v2}.md`; DESIGN 5.4, 7.7, 7.8, 7.9, decision 19; rules 6 and 8).
- **Branch.** `worldwide-m1b`, from `68f43776c0fad582e75d0f67a42ab0fa4cd8a747` (`68f4377`, "Release C plan and log: W1
  merged, M1a and M1b, Train 1 follow-ups and records", on `worldwide-merge-1`). Commits, in order: `acec6c2` (owner
  Home numbers and badge), `b83a6c0` (link dialogs), `17a0084` (Terms gate), `054973c` (one lookup), `1b4769a` (food
  with no name), `f8dc49b` (health questions), `9c0c4c7` (legal header entry and site comment), `7dea03b` (the link
  dialog check, fixed after the first sweep), `e5e4182` (the Terms gate's check rows keep the screen's direction,
  found by the gate's rtl suite on `7dea03b`). This report is committed alone after them. Nothing force-pushed, no
  history rewritten, none of M1a's lines touched.
- **Handover commit (the checks below ran on it).** `e5e41825f14e66820fd24c78a115f92b9152504b` (`e5e4182`).
- **Files.** `git diff --name-only 68f4377 e5e4182` lists 37 files: in both apps `src/components/owner/home.tsx`,
  `src/components/count-badge.tsx`, `src/i18n/provider.tsx`, `src/i18n/index.tsx`, `src/lib/auth-links.ts`,
  `src/components/legal/terms-gate.tsx`, `src/lib/error-lookup.ts`, `src/lib/stand-ins.ts`, `src/lib/social.ts`,
  `src/lib/food.ts`, `src/components/food-sheet.tsx`, `src/lib/content.ts`, `tests/errors-lookup.test.ts`,
  `tests/social-keys.test.ts`, `tests/food-words.test.ts`, `tests/content-shown.test.ts`, `tests/count-badge.test.ts`
  (new); and `e2e/fixtures/shared-blocks.mjs`, `docs/worldwide/english-changes/m1b.json` (new), `site/lib/legal.mjs`.
  Each app file is the same in both apps (`node i18n/tools/check.mjs --twins`: 148 listed, 0 differ).

## What changed

### Owner Home numbers (decision 19)

- `src/components/owner/home.tsx`: the four StatStrip values are `String(people)`, `String(n.active_7d)`,
  `String(n.paying)` and `String(n.open_reports)` again, as before Release C and as `owner/numbers.tsx` does; the row's
  badge is `<CountBadge count={row.badge} english />`. Nothing else in the owner centre changed; StatStrip's spoken
  words around the numbers stay in the app language.
- `src/components/count-badge.tsx`: an optional `english?: boolean`. With it the badge renders `inEnglish(() =>
  t('shared.blocks.badge.count', { shown, count: Math.min(count, MOST) }))`; without it, as before.
- Unit case: `tests/count-badge.test.ts` (new, the same in both apps; the spec names no file, so it is a new test file
  next to the others). It compiles `count-badge.tsx` with the app's TypeScript through one more loader hook (as
  `tests/dir-ltr.test.ts` does), with stand-ins for its imports, and renders it with `react-dom/server`. In Arabic with
  Arabic digits: `english` gives `1`, `7`, `42`, `99`, and `99+` for 100 and 12345; nothing for 0 and -3; without
  `english` the badge says `٧`, `٤٢`, `٩٩+`. In English both are the same. It also reads `home.tsx` for the `english`
  prop and the four `String(...)` values. With the `english` branch taken out of the badge the case fails.

### Link dialogs wait for the person's language

- `src/i18n/provider.tsx`: after the subscribers, a module promise and `export const languageActive = ():
  Promise<void>`, settled right after `start()`'s first `activate(...)`, with a comment that it is for code outside
  `LanguageProvider` (`useAuthLinks` runs in `AuthProvider`, which wraps it, `app/_layout.tsx`).
  `src/i18n/index.tsx` exports it.
- `src/lib/auth-links.ts` imports it and awaits it right after `last = url;`, so neither `notice()` nor `confirm()`
  runs before the language is active. `lib/auth.tsx` is unchanged.
- `e2e/fixtures/shared-blocks.mjs` `dialogShown` (used by `blocks-link-expired`, `-failed`, `-switch` and two other
  states): once a dialog is recorded, outside `en` each recorded dialog is compared with the English of the three
  `shared.account.links.*` dialogs, title and message as the web shows them (`title\n\nmessage`), and a match fails the
  state with `blocks: the <key> dialog is in English in <locale>`. The English comes from the catalogue through
  `i18n/core`'s own `compileText` and `renderText` (as `fake/server.mjs` renders sentences), with every case of the
  switch message's `known` select and any words for its addresses. The states' lines did not change.
  - The locale: the `?locale=` of the page's address; a signed-out screen's route leaves the query behind
    (`blocks-link-expired` and `-failed` end on `/`), and the page's installed clock leaves no navigation entry to read
    the first address from, so then the page's `<html lang>`, which the app set from that `?locale=` at start
    (`i18n/direction.tsx` `setDocumentLanguage`). The first version (`b83a6c0`) read only the navigation entry and
    the address, so it never checked the two signed-out states; found in the first sweep and fixed in `7dea03b`.
  - The comparison takes out only the isolates U+2066 to U+2069, which a message puts around its arguments in any
    language. ar-XB's words are the English inside RLM, RLO and PDF, so taking out every mark (the first version) made
    every correct ar-XB switch dialog look English (the first sweep failed the six ar-XB `blocks-link-switch` runs).
  - Proof: with the `await languageActive()` line taken out of coach `lib/auth-links.ts` for one run (restored from a
    copy after), `sweep --app coach --screens 'blocks-link-*' --locale en-XA --locale ar-XB --width 390` fails 5 of 6:
    `blocks-link-expired` in en-XA and ar-XB, `-failed` in ar-XB, `-switch` in en-XA and ar-XB. (`-failed` in en-XA
    passed in that run: the sign-in service's 403 answer came after the language was active, so the dialog was in the
    language even without the wait.) With the line back, all 54 runs pass (Checks).

### Terms gate language marks

- `src/components/legal/terms-gate.tsx`: `<Lang lang={short.english && all ? short.lang : null}>` around the accept
  button, since while a box is not ticked its spoken label is an app-language sentence; the comment above `Lang` says
  so. In `CheckRow`'s Pressable, after `accessibilityLabel={label}`, `{...(hint ? {} : lang)}` with a one-line comment;
  `{...lang}` stays on the inner Text.
- A few more lines in `CheckRow`, which the spec's lines need on the web (`e5e4182`): react-native-web gives a View with
  `lang` that language's direction, both as its `dir` and as the direction its children resolve `paddingEnd` and the
  like with. With `lang="en"` on the row, the gate's check rows were laid out left to right in Arabic: on `7dea03b`
  `node e2e/run.mjs suite rtl` failed 36 checks, the box, the words' column and the words of both rows of the `terms`
  state in ar-XB at every width, in both apps. Now `const keepDir = !hint && lang?.lang ? { dir: rtl ? 'rtl' : 'ltr' }
  : null` (`rtl` from `useRTL()` of `@/components/dir`, so never right to left inside `<LtrOnly>`), spread after the
  `lang` on the Pressable and on the words' column View, with a comment. The row keeps `lang="en"` for its name; the
  row and the column take the screen's direction; the words' Text keeps its own `lang`. `lang?.lang` is set only on
  the web (`langProps`), so phones are unchanged. With `dir` on the row alone the column still resolved its
  `paddingEnd` left to right (12 failures: the words at x 0, not 20), hence the column too. The suite passes with both.

### One lookup

1. `src/lib/error-lookup.ts`: `lookup()` applies the no-name rule as `raises.mjs` does, whether or not the pattern has
   a `noName`: `if (p.name && isNoName(groups[p.name], map.standIns ?? [])) { if (!p.noName) return null; delete
   args[p.name]; return { key: p.noName, args }; }`. It takes `LookupMap` (new exported type: `exact` required;
   `standIns`, `patterns` with `numbers`, `args`, `generic` optional), so `ErrorMap` and stand-ins.ts's `RefusalMap`
   both pass. Its comment adds "and no key when the pattern has none: no English stand-in inside a sentence".
   `tests/errors-lookup.test.ts` gains "a name that is missing or a stand-in gives the no-name key, and no key when the
   pattern has none": the synthetic map and nine samples of `tests/call-keys.test.ts:89-117`, each compared with
   `raises.lookup` (whose `{ key: undefined }` for a no-name sentence of a pattern without `noName` counts as no key),
   and `lookup(map, 'Client left the chat')` is `null`. On the base `lookup()` that case gives
   `errors.server.leftChat` with `who: 'Client'`.
2. `src/lib/stand-ins.ts`: `refusalKey` keeps its `vt:` hint check, then returns `typeof message === 'string' ?
   (lookup(map, message)?.key ?? null) : null`, importing `lookup` from `./error-lookup` (relative; the file still has
   no `@/` import). Its own loop is gone, and the comment says it finds the key as `lookup()` does.
3. `src/lib/social.ts` imports `refusalKey`, `whoIs` and `type RefusalMap` from `@/lib/stand-ins`; its own
   `RefusalMap` and `refusalKey` are gone; `sendFailedKey` stays (its comment names stand-ins.ts's `refusalKey`).
   `whoOf` keeps its overloads and `Who` type and is `const who = whoIs(name); if (who === 'unknown') return 'unnamed';
   return standIns ? who : 'named';`. Nothing else imported social.ts's `RefusalMap`.
4. `tests/social-keys.test.ts`, "who a name stands for": the existing cases stay; then `functionBody()` and
   `coalesceDefaults()` (as in `tests/stand-ins.test.ts:22-45`) read the coalesce defaults of `my_chats` and
   `call_payload` in `20261008150000_chat_and_calls.sql` ("Client", "Your trainer"), and for each word:
   `errorMap.standIns` includes it, `whoOf(word)` is `'named'`, `whoOf(word, true)` is not, and the English of the
   matching `shared.social.person.*` key (`yourTrainer`, `client`) equals it. `tests/call-keys.test.ts` did not need to
   change: its no-name case agrees with the new `refusalKey` (31 tests pass in each app across the four lookup files).

### Food with no name

- `src/lib/food.ts` `parseProduct`: `name: name ?? inEnglish(() => t('shared.food.unnamed'))`, so the diary stores
  "Unnamed product" as before X5. Next to `mealName()`, `export function foodName(name: string)`: the active language's
  `t('shared.food.unnamed')` for that English (compared with the same `inEnglish(() => t(...))`), the name otherwise,
  with a comment like `mealName`'s.
- `src/components/food-sheet.tsx` imports it and draws `foodName(food.name)` in the sheet's title, a row's title, and
  the `name` of the row's two spoken labels (`shared.food.row.spoken`, `.spokenNoBrand`).
- `tests/food-words.test.ts`, the barcode case: in Afrikaans a product with no name parses to "Unnamed product" and
  `foodName()` gives the Afrikaans test words ("Produk sonder naam"); a real name shows as it is; in English
  `foodName("Unnamed product")` is the English.

### Health questions

- `src/lib/content.ts` `healthQuestion`: `if (native && catalogue && inEnglish(() => HEALTH[catalogue]()) ===
  fallback) return { text: HEALTH[catalogue](), english: false }` (in braces, as the formatter wants the line), else `{
  text: fallback, english: locale() !== 'en' }`; the comment says the catalogue's words show only when their English is
  the very question the server sent, and a question the server words differently shows as sent. The eight questions of
  `health_questions` (`20261011120000_round3.sql:2739-2746`) are each the catalogue's English exactly.
- `tests/content-shown.test.ts`: the calls at `:161` and `:167` pass the question's English as the fallback, and
  `healthQuestion('heart', 'Has a doctor said your heart is fine?')` gives that sentence with `english: false` in
  English.
- One test outside M1b's lines asserts the old behaviour, so `npm test` fails one test in each app: see "For the
  conductor", 1.

### Legal header size, site comment

- `docs/worldwide/english-changes/m1b.json`: the two `pixels` entries the spec gives (app `coach` and `client`, screen
  "", key `legal.chrome.doc.terms, legal.chrome.doc.health`), word for word. The empty screen lifts no pixel check.
- `site/lib/legal.mjs:39-40`, the comment above `versionDate` only, in two lines of the file's width: "'2026-10-13' ->
  '13 October 2026', '2026-10-11b' -> '11 October 2026 (b)': the website's and the attorney's copy's English. The apps
  format the day with fmt() since Release C (lib/terms.tsx versionArgs: 'Tuesday 13 October 2026')."

## English changes

- `docs/worldwide/english-changes/m1b.json` holds the only two entries, both `pixels`, app `coach` and app `client`,
  screen "", key `legal.chrome.doc.terms, legal.chrome.doc.health`: the header title of Settings › Help › Terms of
  Service and Health and Safety Notice comes down above 100% text size to fit the header (13 at the least, 17 at
  100%), X2's `fitFont`. It is a record only: with the empty screen it lifts no pixel check, and the English diff runs
  at 100%, where nothing changes. (`[doc].tsx` calls `fitFont` at `:23` in this commit; the entry keeps the spec's
  `:24` word for word.)
- No other English change. The owner centre's Home numbers and badge are as before Release C (Latin digits, no
  grouping, the English `99+`); the link dialogs, the Terms gate's marks, the lookups, the food rows and the health
  questions change no English text, pixel or spoken label in English. "Unnamed product" is stored and shown in English
  as before X5.
- `node e2e/run.mjs english --base 68f4377 --id m1b --workers 2` on `7dea03b`: 1548 runs (coach 777, client 771), 1547
  the same and 1 difference: coach `social-share-refused` at 360, whose accessibility tree's first line was the reel's
  loading `progressbar` in this checkout where the base had already drawn `Turn sound on`. That is the reel still
  loading when the tree was read, not a change: M1b touches neither the screen's code nor its state, and the rerun of the 24
  coach `social-share*` runs gave all 24 the same, `social-share-refused` at 360 among them (Checks; "For the
  conductor", 7). `e5e4182` changes only the Terms gate's check rows, and nothing in English (the row has no `lang`
  there): the `legal-gate*` screens of both apps, rerun against the base on it, are all 36 the same.

## Checks

All on `e5e4182` unless said otherwise, times UTC on 2026-12-08, 4 shared CPUs, test files and screens 2 at a time
(`--workers 2`).

### The gate on the handover

The gate stops at its first failure, so after the full run each later group ran with `--only`; together they run
all 39 checks on `e5e4182`.

1. `node scripts/worldwide-gate.mjs --strict --workers 2`: 23:15:58, 2 min 12 s, **failed** at step 2, `npm test in
   apps/coach`: 326 of 327 tests pass; the one failing test is `tests/content-seed.test.ts` "the 8 health questions"
   ("Anything left"). Before it, all of step 1 passed (`node --test 'i18n/tests/**/*.test.*'` 457 of 457; the i18n
   type check; `check.mjs` "1409 English messages, translations in af ar: 0 errors, 0 warnings"; `--twins` "148
   listed, 0 differ"; `literals.mjs --check`; `raises.mjs --check` and `--check-map`; `build.mjs --site --store
   --native --check`; `cldr.mjs --check`; the legal pin), and in apps/coach `npm run i18n`, `npx tsc --noEmit` and
   `npx expo lint` (0 errors, 2800 warnings) passed. 25 checks after it did not run, so:
2. `node scripts/worldwide-gate.mjs --strict --workers 2 --only coach-hermesc --only client-i18n --only client-tsc
   --only client-lint --only client-hermesc`: 23:18:10, 22 s, passed (client lint 0 errors, 1675 warnings).
3. `node scripts/worldwide-gate.mjs --strict --workers 2 --only client-test`: 23:18:32, 6 s, **failed**: 278 of 279,
   the same test.
4. `node scripts/worldwide-gate.mjs --strict --workers 2 --only 3`: 23:18:38, 27 s, passed (scripts tests 35 pass, 1
   skipped; legal tests 41; legal build; site 125 of 125; functions build; function tests 82; store check).
5. `node scripts/worldwide-gate.mjs --strict --workers 2 --only 4`: 23:19:05, 54 s, passed (database: 43 migrations,
   4 test files; schema; e2e tests 101 pass, 1 skipped; contract, 45 known differences).
6. `node scripts/worldwide-gate.mjs --strict --workers 2 --only 5`: 23:19:59, 13 min 30 s, passed (smoke for both apps
   in en, en-XA and ar-XB; suites language, rtl, rtl-client, rtl-coach, scripts; coverage).
7. With the conductor's fix of "For the conductor", 1, applied to both apps' `tests/content-seed.test.ts` for this run
   only (`git apply`, then `git apply -R`; the worktree was clean after): `node scripts/worldwide-gate.mjs --strict
   --workers 2 --only 2`: 23:40:51, 54 s, passed, `npm test` 327 of 327 in apps/coach and 279 of 279 in apps/client.

So on `e5e4182` every check of the gate passes but `npm test` in each app, which fails one test outside M1b's lines,
and passes in full with the two-line fix.

### The spec's checks

- `npx expo lint` (0 errors), `npx tsc --noEmit`, `npm test` in both apps; `node i18n/tools/check.mjs` and `--twins`;
  `npm test --prefix site`; `node --test 'e2e/tests/**/*.test.mjs'`: as the gate ran them above. `npx eslint` on the
  files M1b changes (17 in each app) reports nothing; the lint warnings are all elsewhere.
- `node e2e/run.mjs sweep --screens 'blocks-link*' --locale en --locale en-XA --locale ar-XB --workers 2`: on
  `e5e4182`, 23:33:29, 68 s, passed, 54 runs (3 known: coach `blocks-link-switch` at 360 in each locale, the clipped
  "Photo and specialties for your clients", from `known.json`). On `7dea03b` it had passed at 21:12:47 in 74 s.
- `node e2e/run.mjs sweep --screens 'legal-gate*' --locale en --locale en-XA --locale ar-XB --workers 2`: on
  `e5e4182`, 23:34:37, 148 s, passed, 108 runs. On `7dea03b` it had passed at 21:14:01 in 152 s.
- `node e2e/run.mjs sweep --screens 'notify-food*' --locale en --locale en-XA --workers 2`: on `7dea03b`, 21:16:33,
  79 s, passed, 60 runs.
- `node e2e/run.mjs sweep --screens 'social*' --locale en --workers 2`: on `7dea03b`, 21:17:52, 430 s, passed, 288 runs
  (19 known).
- `node e2e/run.mjs sweep --screens 'chat*' --locale en --workers 2`: on `7dea03b`, 21:25:02, 404 s, passed, 279 runs
  (11 known).
  These three ran on `7dea03b`; `e5e4182` changes only `CheckRow` of the Terms gate, which none of their states draw.
- `node e2e/run.mjs english --base 68f4377 --id m1b --workers 2`: on `7dea03b`, 21:32:01, 76 min 16 s, **failed** 1 of
  1548 runs (coach `social-share-refused` at 360, the reel still loading; "English changes"). Then `node e2e/run.mjs
  english --base 68f4377 --id m1b --app coach --screens 'social-share*' --workers 2`: 22:48, 1 min 8 s, passed, 24 of
  24 the same. On `e5e4182`, `node e2e/run.mjs english --base 68f4377 --id m1b --screens 'legal-gate*' --workers 2`:
  23:37:05, 3 min 46 s, passed, 36 runs the same (the only screens whose code `e5e4182` changes; it adds nothing in
  English, where the short texts are the app's and the row has no `lang`).

### Proofs and runs on the way

- The link dialog check with the wait taken out (see "Link dialogs"): `node e2e/run.mjs sweep --app coach --screens
  'blocks-link-*' --locale en-XA --locale ar-XB --width 390`, at about 21:11, failed 5 of 6 as described; the line
  was put back from a copy and `7dea03b` committed at 21:12:36.
- `count-badge.test.ts` with the badge's `english` branch taken out fails (see "Owner Home numbers").
- The first gate run on `7dea03b` (22:49:51, 2 min 20 s) stopped at the same `npm test`; the groups after it (22:54:06
  to 23:02:36) passed but for `client-test` and step 5's `suite rtl`, which failed 36 checks of the `terms` state in
  ar-XB. That is `e5e4182`: with `dir` on the row only, `node e2e/run.mjs suite rtl --locale en --locale en-XA
  --locale ar-XB --workers 2` failed 12 (ended 23:09:18, 272 s); with the column too it passed (ended 23:15:14, 266 s),
  and again in the gate's step 5 on `e5e4182` above.

## Anything left

- `npm test` in each app, and so the gate, fails one test: `tests/content-seed.test.ts` "the 8 health questions: by the
  database’s key, in its English" (`:169`) calls `healthQuestion(q.key, 'the server’s words')` at `:182-183` and
  expects the catalogue's words. M1b's spec makes `healthQuestion` show the catalogue's words only when their English
  is the question the server sent, so this test asserts the old behaviour. The file is not M1b's (rule 3) and is
  unchanged; the two-line fix is "For the conductor", 1, proved here. Every other test passes (coach 326 of 327,
  client 278 of 279), and every other check of the gate passes on the handover `e5e4182` (Checks).
- Nothing else of the spec is left. The places that show a stored English food name without `foodName()`, and
  `healthQuestion`'s missing screen caller, are outside M1b's lines ("For the conductor", 2 and 6).

## For the conductor

1. **`tests/content-seed.test.ts`, both apps (not M1b's file; the one gate failure).** At `:182` and `:183`, pass the
   seeded question's English as the fallback, as M1b's spec does for `tests/content-shown.test.ts`:
   ```diff
   -    assert.deepEqual(healthQuestion(q.key, 'the server’s words'), { text: q.question, english: false }, q.key);
   -    assert.deepEqual(inEnglish(() => healthQuestion(q.key, 'the server’s words')), {
   +    assert.deepEqual(healthQuestion(q.key, q.question), { text: q.question, english: false }, q.key);
   +    assert.deepEqual(inEnglish(() => healthQuestion(q.key, q.question)), {
   ```
   Proved on `e5e4182` with the change made in both apps and taken out again after (Checks, 7): `npm test` passes in
   full in both apps (327 and 279 tests) and the gate's step 2 passes. The file stays the same in both apps, so
   `--twins` is unaffected.
2. **Stored food names shown without `foodName()` (X5's lines, outside M1b's).** A product with no name is again
   stored as the English "Unnamed product"; `food-sheet.tsx` shows it in the reader's words, but these places show the
   stored name as it is, so in English in every language: client `src/app/(app)/(tabs)/nutrition.tsx:377` (the diary
   row's title) and `:387` (its spoken label); coach `src/components/client-nutrition.tsx:542` (spoken label) and
   `:545` (row title). Client `src/app/(app)/nutrition/scan.tsx:43` and `search.tsx:90` pass `found?.name` and
   `from?.name` to `custom.tsx` as the name to edit, so editing a product with no name starts from the English words.
   Each display could call `foodName()` from `@/lib/food`; the prefill could pass an empty name for it instead.
3. **`--twins`.** `node i18n/tools/check.mjs --twins` notes 5 files identical in both apps and not in `twins.json`:
   `src/components/not-available.tsx`, `src/i18n/offline.web.ts`, `src/lib/content.ts`, `src/lib/error-lookup.ts`,
   `src/lib/stand-ins.ts`. `twins.json` is not M1b's; `--twins --write` at the merge adds them.
4. **`tests/count-badge.test.ts`** is new in both apps: the spec asks for a unit case for the badge's English branch
   and names no file, so it is a file of its own next to the others (identical in both apps).
5. **`[doc].tsx` line.** `docs/worldwide/english-changes/m1b.json` says `([doc].tsx:24)` as the spec gives it; `fitFont`
   is called at `[doc].tsx:23` in both apps in this commit.
6. **`healthQuestion` has no caller on a screen yet** (only `lib/content.ts` and the tests call it; `lib/health.ts`
   names it in a comment), so the new rule is held by the unit tests only. Whoever shows the health questions through
   it passes the server's question as the fallback.
7. **English diff flake.** The one difference of the full `english --base` run (coach `social-share-refused` at 360,
   the reel's `progressbar` where the base had `Turn sound on`) is the reel not loaded yet when the accessibility tree
   was read; the rerun passed. M1a's readiness wait in the English diff is for this.
8. **`dialogShown` and the page's language.** A signed-out screen's route drops `?locale=` (`blocks-link-expired` and
   `-failed` end on `/`), and the page clock the harness installs leaves no navigation entry, so the check falls back
   to `<html lang>`, which the app sets from `?locale=` at start. A later change to how the harness opens a page, or
   to how the app sets `<html lang>`, needs to keep that true. `blocks-link-failed` in en-XA passes even with the wait
   taken out (the sign-in service's 403 answer comes after the language is active), so it cannot prove the wait on
   its own; the other five planted failures do.
9. **Terms gate lines beyond the spec's two (rule 3).** The spec's `{...(hint ? {} : lang)}` on `CheckRow`'s
   Pressable broke the gate's rtl suite in ar-XB (react-native-web lays out a View with `lang` in that language's
   direction, children included). M1b adds the lines that item needs and no others: the `useRTL` import, `const rtl`
   and `keepDir` with a two-line comment, and `{...keepDir}` on the Pressable and on the words' column View
   (`e5e4182`, "What changed"). The same react-native-web behaviour holds wherever `langProps()` goes on a View that
   lays out more than its own words: `src/components/language-list.tsx:101` puts it on each language row's Pressable
   (not M1b's line; the rtl suites do not measure that row).
