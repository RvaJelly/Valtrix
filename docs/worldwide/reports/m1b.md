# M1b. Train 1 merge follow-ups, app fixes: report

- **Package.** M1b (docs/worldwide/PLAN.md, "#### M1b." under "## Train 1."; `TRAINS.md` Train 1; the "For the
  conductor" sections of `reports/{x1,x2,x3,x4,x5,v2}.md`; DESIGN 2.2, 5.4, 7.7, 7.8, 7.9, decision 19; rules 6, 8
  and 9). After the review: `TRAINS.md` at `c2f2bc0` (Train 1, "M1b: lines given"); after the second review:
  `TRAINS.md` at `df14a5c` (the same heading, its last bullet).
- **Branch.** `worldwide-m1b`, from `68f43776c0fad582e75d0f67a42ab0fa4cd8a747` (`68f4377`, "Release C plan and log: W1
  merged, M1a and M1b, Train 1 follow-ups and records", on `worldwide-merge-1`). Commits, in order: `acec6c2` (owner
  Home numbers and badge), `b83a6c0` (link dialogs), `17a0084` (Terms gate), `054973c` (one lookup), `1b4769a` (food
  with no name), `f8dc49b` (health questions), `9c0c4c7` (legal header entry and site comment), `7dea03b` (the link
  dialog check, fixed after the first sweep), `e5e4182` (the Terms gate's check rows keep the screen's direction,
  found by the gate's rtl suite on `7dea03b`), `1926be7` (the first report); after the review: `dc446c0` (the seeded
  health questions' test, finding 1), `25814e0` (the language suite's new `rows` case, before the fix), `3224306` (the
  language picker's rows, finding 2), `6f8de47` (`m1b.json`: the language screens' `pixels` entries and the legal
  header's line, findings 2 and 3), `357ee38` (the picker's name in the app's language, finding 2, found by the
  gate's language suite on `6f8de47`), `b6157f9` (the report after the review); after the second review: `73bab21`
  (the 8 health questions' English, minor 1) and `3ad771d` (the Terms gate's accept button, minor 2). This report is
  committed alone after them. Nothing force-pushed, no history rewritten, none of M1a's lines touched.
- **Handover commit (the checks below ran on it).** `3ad771df2796b76495c0ae4d22fcedde803b4e2a` (`3ad771d`; after
  the first review: `357ee38547b5efeabbf8d05336a1e282710627e6`; before the review:
  `e5e41825f14e66820fd24c78a115f92b9152504b`).
- **Files.** `git diff --name-only 68f4377 3ad771d` lists 42 files, and this report: in both apps
  `src/components/owner/home.tsx`, `src/components/count-badge.tsx`, `src/i18n/provider.tsx`, `src/i18n/index.tsx`,
  `src/lib/auth-links.ts`, `src/components/legal/terms-gate.tsx`, `src/lib/error-lookup.ts`, `src/lib/stand-ins.ts`,
  `src/lib/social.ts`, `src/lib/food.ts`, `src/components/food-sheet.tsx`, `src/lib/content.ts`,
  `src/components/language-list.tsx` (the row, given), `tests/errors-lookup.test.ts`, `tests/social-keys.test.ts`,
  `tests/food-words.test.ts`, `tests/content-shown.test.ts`, `tests/content-seed.test.ts` (the 8 health questions'
  test, given), `tests/count-badge.test.ts` (new); and `e2e/fixtures/shared-blocks.mjs`, `e2e/suites/language.mjs`
  (one new case, given), `docs/worldwide/english-changes/m1b.json` (new), `site/lib/legal.mjs`. Each app file is the
  same in both apps (`node i18n/tools/check.mjs --twins`: 148 listed, 0 differ).

## Fixes after the second review

The second review said merge, with two minor findings. Each was checked before anything changed, and both hold. The
lines changed are the ones `TRAINS.md` gives M1b at `df14a5c` (Train 1, "M1b: lines given", the last bullet) and no
others; none of M1a's.

1. **Nothing checked the 8 health questions' English (minor).** Under M1b's rule `healthQuestion(q.key, q.question)`
   gives `q.question` either way: the catalogue's words when their English is that question, the question itself
   when it is not, and in English the two read the same. So since `dc446c0` the test held nothing about the
   catalogue's English, and a catalogue entry worded differently from the database would show every language's
   question in English with no test failing. Shown first: with `content.health.medicine`'s English in
   `i18n/en/content/health.json` changed ("long-term" to "long-lasting") and the bundles rebuilt (`npm run i18n`), the
   test as at `b6157f9` passed in apps/coach.
   - The fix (`73bab21`, both apps' `tests/content-seed.test.ts`: the 8 health questions' test and two of its
     imports, the same in both apps). After the existing checks the test makes English active with every message in
     brackets (English is native, so `healthQuestion` may show the catalogue's words) and asserts, for each seeded
     question, that `healthQuestion(q.key, q.question).text` is `q.question` in brackets. `healthQuestion` shows the
     catalogue's words, here in brackets, only when `inEnglish(() => HEALTH[catalogue]())` (the English of the
     catalogue entry whose `stored ?? key` is `q.key`, as `lib/content.ts` words it) equals `q.question`; otherwise it
     shows `q.question` unchanged. A failure names the entry, for example `the English of content.health.medicine is the
     seeded medicine question`. The test goes through `healthQuestion` rather than the catalogue's `text` because
     `dizzy` and `pregnant` take `{months}`, which `lib/content.ts`'s `HEALTH` fills (12 and 6). `HEALTH` is neither
     exported nor in M1b's lines, and going through it checks those numbers too.
   - Proof (04:05 to 04:08 UTC). With the catalogue change above and the bundles rebuilt, the new test fails in both
     apps: actual `'Do you take prescribed medicine for a long-term condition?'`, expected the same in brackets. The
     file as at `b6157f9` passes on that tree. With `months: 12` changed to `11` in coach `lib/content.ts`, the test
     fails on `content.health.dizzy`. Both files were restored from copies and the bundles rebuilt; the tree was clean
     after. `npm test` passes in both apps (Checks).
   - The report had no sentence saying the seed test compares every field of the health questions. "Health
     questions" below now says what the test checks.
2. **The accept button's wrapper took English's direction on the web (minor).** Shown first in a browser on `73bab21`
   (`Lang` as at the first handover), coach `legal-gate-all` at 390 px: in `ar-XB` (every box ticked, the short texts
   in English, so `Lang` draws its View with `langProps('en')`) the page was `dir="rtl"` and `Lang`'s View `<div
   lang="en" dir="ltr">`, and the button inside it resolved `direction: ltr`. Nothing moved on screen: the button
   holds only its centred title, which sits in the middle either way (x 120, 149 px wide), so no check saw it. In `en`
   the View is not drawn (the short texts are the app's own); in `en-XA` it is `dir="ltr"`, like the page.
   - The fix (`3ad771d`, `src/components/legal/terms-gate.tsx` `Lang`, the same in both apps) works as `CheckRow`'s
     does: `const rtl = useRTL()` and `const keepDir = lang?.lang ? { dir: rtl ? 'rtl' : 'ltr' } : null`, spread
     after the mark (`<View {...lang} {...keepDir}>`), with a two-line comment. The View keeps `lang="en"`, which a
     screen reader reads the button's English name with. Measured on `3ad771d`, both apps, `legal-gate-all` at 390
     px: in `ar-XB` the View is `<div lang="en" dir="rtl">` and the button resolves `rtl`, its title still `dir="auto"`
     (left to right, English words) at x 120; in `en-XA` and `en` it is as before. On a phone `lang.lang` is unset, so
     nothing changes. The rtl suite, the `legal-gate*` sweep in `en`, `en-XA` and `ar-XB`, and the English diff of the
     `legal-gate*` screens against `68f4377` pass on it (Checks).
   - The first report's sentence ("For the conductor", 9) that no View carries `langProps()` but the legal document's
     `LtrOnly` was not true: the language list's row, the Terms gate's check rows and `Lang`'s View carry it too. The
     first two kept the page's direction (`keepDir`); `Lang`'s did not until `3ad771d`. The item now says what holds:
     each of the three keeps the page's direction, so the `LtrOnly` is the only View whose language mark sets its
     direction.

## Fixes after the first review

Each finding was checked before anything changed; all three hold. The lines outside M1b's spec are the ones
`TRAINS.md` gives M1b at `c2f2bc0` (Train 1, "M1b: lines given") and, next to the language row, the `useRTL` import
and the row's constants that it needs ("For the conductor", 9), and no others.

1. **`npm test` failed in both apps (blocking).** `tests/content-seed.test.ts` "the 8 health questions" called
   `healthQuestion(q.key, 'the server’s words')` at `:182-183` and expected the catalogue's words, which M1b's
   `healthQuestion` rule no longer gives (the catalogue's words show only when their English is the question the
   server sent). Both lines now pass the seeded question, `q.question`, as the fallback, in both apps (`dc446c0`, the
   patch of the first report's "For the conductor" 1, byte for byte). `npm test` passes in full: 327 tests in
   apps/coach and 279 in apps/client.
2. **The language picker's rows took their language's direction on the web (blocking).** Confirmed first in a
   browser on the base code (`language-list.tsx` is the same at `68f4377` and at the first handover): on the coach
   gate in `en` (390 px), the `ar-XB` row was `dir="rtl"` and laid out right to left, its check mark 20 px from the
   left edge where every other row has it 20 px from the right, and its own name starting 20 px from the right; in
   `ar-XB` the `en` and `en-XA` rows were `dir="ltr"`, check mark on the right and names from the left, while the
   page and the `ar-XB` row read right to left. react-native-web gives a View with `lang` that language's direction,
   as its `dir` and as the direction its children resolve their styles with (`lang` sets the locale of the
   `LocaleProvider` it wraps them in), so `langProps(code)` on the row's `Pressable` turned the whole row.
   - The fix (`3224306` and `357ee38`, `src/components/language-list.tsx`, the row only, the same in both apps), the
     way the Terms
     gate's rows keep theirs: `const keepDir = lang.lang ? { dir: rtl ? 'rtl' : 'ltr' } : null` (`rtl` from
     `useRTL()` of `@/components/dir`, imported for it), spread after the language mark on the `Pressable` and on the
     row's body View, so the row and everything in it (the names' column, the badge, the check mark) take the page's
     direction while the row keeps `lang` for its label. The own name was one `Text` with `lang`, which also gave
     its line that language's direction and alignment (so in `en` the `ar-XB` row's own name still started on the
     right). It is now a `Text` in the page's direction (`keepDir`) holding a nested `Text` with the language mark:
     on the web `<div dir="ltr"><span lang="ar-XB" dir="rtl">Pseudo-Bidi</span></div>`, so the line starts where
     every other row's names start, and the name, an isolate in its own direction, keeps its own order. A name such
     as "Español (España)" in a right-to-left page reads "Español (España)", which `dir` on the name itself would
     have turned into "(Español (España" (checked by putting those words in the `en` row of the `ar-XB` gate: the
     "E" at x 219, the last ")" at 344). The name in the app's language has no `lang`, so react-native-web gave it
     `dir="auto"`, the direction of its first letter, and that side with it: in `ar-XB` the pseudo-locales' names,
     in Latin letters there ("Pseudo-English (accented, longer)"), started on the left of a right-to-left row.
     `357ee38` gives that name the same shape, a `Text` in the page's direction (`keepDir`) holding a nested `Text`
     with `dir="auto"` (`keepRun`, as `ui.tsx`'s `LTR_RUN` does for a run inside `LtrOnly`), so it starts at the
     page's start and keeps the order of its letters. On a phone `keepDir` and `keepRun` are null and nothing moves;
     on iOS the row keeps `accessibilityLanguage`, which is what VoiceOver reads the row's label with.
   - Measured on `357ee38`, coach gate at 390 px (rows 350 px wide): in `en`, `en-XA` and `ar-XB` every row has the
     page's direction, its check mark 20 px from the end edge, and both names starting 20 px from the start edge; in
     `ar-XB` "Pseudo-English (accented, longer)" reads in its order on two lines ("P" at x 234, the last ")" at 325,
     both lines ending 20 px from the row's right edge). With `3224306` alone that name was laid out from the left
     (x 185) and ended 52 px from the row's start: the gate's language suite on `6f8de47` failed on it in both apps
     (Checks), and `357ee38` fixes it.
   - The new case, `rows`, in `e2e/suites/language.mjs` (`25814e0`, committed before the fix): for each app and each
     locale it opens the gate and checks every row of All languages: marked with its code (the row and its own
     name), laid out in the page's direction, its badge and check mark after its names, and the start of every name
     within 4 px of the others; it also requires a row of the other direction (`ar-XB` in `en` and `en-XA`, `en` in
     `ar-XB`). On `68f4377` (a worktree of that commit with only the new suite file copied in) it fails in every
     locale of both apps: "the ar-XB row lays out rtl in a ltr page" in `en` and `en-XA`, "the en row lays out ltr in
     a rtl page" in `ar-XB`; every other case passes. After the fix it passes (Checks).
   - English: in `en`, the `ar-XB` row of the picker moves to lay out like the others, so its pixels change on the
     screens that show the list (no words change). `m1b.json` lists them as `pixels` entries (English changes).
     `357ee38` moves nothing in English, where the names in the app's language are left to right like the page.
3. **The legal header entries cited `[doc].tsx:24` (minor).** `fitFont` is called at `[doc].tsx:23` in both apps
   (`src/app/(app)/settings/legal/[doc].tsx`); both entries now say `:23`.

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
- `Lang` the same way (`3ad771d`, given after the second review): its View keeps the screen's direction with its own
  `keepDir` (`lang?.lang`, so only on the web and only when the mark is drawn), with a two-line comment, so the accept
  button is not laid out left to right in a right-to-left language (Fixes after the second review, 2).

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
  `health_questions` (`20261011120000_round3.sql:2739-2746`) are each the catalogue's English exactly, which the seed
  test checks since `73bab21`.
- `tests/content-shown.test.ts`: the calls at `:161` and `:167` pass the question's English as the fallback, and
  `healthQuestion('heart', 'Has a doctor said your heart is fine?')` gives that sentence with `english: false` in
  English.
- `tests/content-seed.test.ts`, both apps, the 8 health questions' test (V2's test, given to M1b after each review):
  its two `healthQuestion(q.key, ...)` checks (`:182-183` at `b6157f9`, `:183-184` now) pass each question's English,
  `q.question`, as the fallback, so they hold the new rule (Fixes after the first review, 1); after them the test
  checks that the English of each catalogue entry, as `lib/content.ts` words it, is the question the database seeds
  under the entry's key (`:189-214`; Fixes after the second review, 1).

### Legal header size, site comment

- `docs/worldwide/english-changes/m1b.json`: the two `pixels` entries the spec gives (app `coach` and `client`, screen
  "", key `legal.chrome.doc.terms, legal.chrome.doc.health`), word for word but for the line they cite: `fitFont` is
  called at `[doc].tsx:23`, which they now say (the spec's `:24`; Fixes after the first review, 3). The empty screen
  lifts no pixel check.
- `site/lib/legal.mjs:39-40`, the comment above `versionDate` only, in two lines of the file's width: "'2026-10-13' ->
  '13 October 2026', '2026-10-11b' -> '11 October 2026 (b)': the website's and the attorney's copy's English. The apps
  format the day with fmt() since Release C (lib/terms.tsx versionArgs: 'Tuesday 13 October 2026')."

## English changes

- `docs/worldwide/english-changes/m1b.json` holds seven entries, all `pixels`; no English text, dialog or spoken
  label changes.
  - Two for X2's legal header, app `coach` and app `client`, screen "", key `legal.chrome.doc.terms,
    legal.chrome.doc.health`: the header title of Settings › Help › Terms of Service and Health and Safety Notice comes
    down above 100% text size to fit the header (13 at the least, 17 at 100%), X2's `fitFont` (`[doc].tsx:23`). It is a
    record only: with the empty screen it lifts no pixel check, and the English diff runs at 100%, where nothing
    changes.
  - Five for the language list's rows (Fixes after the first review, 2), key "language names": coach `language` and
    `language-settings`, client `language`, `language-invite` and `language-settings`. In English the Pseudo-Bidi row
    (`ar-XB`) laid out right to left (its badge and the place of its check mark on the left, its names from the
    right); it now lays out like the others. `english --base 68f4377` on the `language*` screens without the entries:
    those five screens differ in pixels only, at 360, 390 and 1280 (1583 to 1688 pixels each), and `language-none` (no
    rows) is the same in both apps; with the entries all 21 runs pass (Checks).
- No other English change. The owner centre's Home numbers and badge are as before Release C (Latin digits, no
  grouping, the English `99+`); the link dialogs, the Terms gate's marks, the lookups, the food rows and the health
  questions change no English text, pixel or spoken label in English. "Unnamed product" is stored and shown in English
  as before X5.
- Before the review, `node e2e/run.mjs english --base 68f4377 --id m1b --workers 2` on `7dea03b`: 1548 runs (coach
  777, client 771), 1547 the same and 1 difference: coach `social-share-refused` at 360, whose accessibility tree's
  first line was the reel's loading `progressbar` in this checkout where the base had already drawn `Turn sound on`.
  That is the reel still loading when the tree was read, not a change: M1b touches neither the screen's code nor its
  state, and the rerun of the 24 coach `social-share*` runs gave all 24 the same, `social-share-refused` at 360 among
  them (Checks; "For the conductor", 7). `e5e4182` changes only the Terms gate's check rows, and nothing in English
  (the row has no `lang` there): the `legal-gate*` screens of both apps, rerun against the base on it, are all 36 the
  same.
- After the second review: `73bab21` changes a unit test only. `3ad771d` changes nothing in English: there the short
  texts are the app's own, so `Lang` draws no View. `english --base 68f4377 --id m1b --screens 'legal-gate*'` on
  `3ad771d`: all 36 runs the same (Checks). `m1b.json` is unchanged (seven entries).

## Checks

Times UTC on 2026-12-09 unless said otherwise, 4 shared CPUs, test files and screens 2 at a time (`--workers 2`).
The checks of the handover `3ad771d` come first; those of the first fix round (on `357ee38`) and of the first
handover (`e5e4182`, 2026-12-08) follow.

### On the handover `3ad771d`

- `node scripts/worldwide-gate.mjs --strict --workers 2`: 04:19:04, 15 min 51 s, **passed**, all 39 checks.
  - Step 1, 1 min 14 s: `node --test 'i18n/tests/**/*.test.*'` 457 of 457; the i18n type check; `check.mjs` "1409
    English messages, translations in af ar: 0 errors, 0 warnings"; `--twins` "148 listed, 0 differ"; `literals.mjs
    --check`; `raises.mjs --check` and `--check-map`; `build.mjs --site --store --native --check`; `cldr.mjs
    --check`; the legal pin.
  - Step 2, 1 min 36 s: in both apps `npm run i18n`, `npx tsc --noEmit`, `npx expo lint` (0 errors; 2800 warnings in
    apps/coach and 1675 in apps/client, as before), `npm test` (327 of 327 in apps/coach, 279 of 279 in apps/client)
    and `hermesc`.
  - Step 3, 23 s: scripts tests 35 pass, 1 skipped; legal tests 41; legal build; `npm test --prefix site` 125 of 125;
    functions build; function tests 82; store check.
  - Step 4, 44 s: database (43 migrations, 4 test files); schema; `node --test 'e2e/tests/**/*.test.mjs'` 101 pass, 1
    skipped; contract (45 known differences).
  - Step 5, 11 min 54 s: smoke for both apps in en, en-XA and ar-XB; suites language (3 min 12 s; its `rows` case "3
    rows ltr, names from 20 px" in en and en-XA, "3 rows rtl, names from 20 px" in ar-XB, both apps), rtl (2 min
    17 s), rtl-client, rtl-coach, scripts; coverage.
- In both apps `npm test`: apps/coach 04:10:39, 6 s, 327 of 327; apps/client 04:10:56, 4 s, 279 of 279. `npx tsc
  --noEmit`: apps/coach 04:10:45, 11 s, and apps/client 04:11:00, 9 s, no errors. `npx eslint --max-warnings 0` on
  `src/components/legal/terms-gate.tsx` and `tests/content-seed.test.ts` in each app reports nothing.
- `node i18n/tools/check.mjs --twins`: 04:11:09, "148 listed, 0 differ" (and the note of 5 identical files not
  listed, "For the conductor", 3).
- `node e2e/run.mjs suite rtl --locale en --locale en-XA --locale ar-XB --workers 2`: 04:11:22, 136 s, passed (90
  case runs, both apps at 360, 390 and 1280; en-XA is left to right, so en is its reference).
- `node e2e/run.mjs sweep --screens 'legal-gate*' --locale en --locale en-XA --locale ar-XB --workers 2`: 04:13:38,
  138 s, passed, 108 runs (54 per app), none known.
- `node e2e/run.mjs english --base 68f4377 --id m1b --screens 'legal-gate*' --workers 2`: 04:15:56, 180 s, passed,
  36 runs (18 per app) the same.
- Also, as the sign-up's Terms screen draws `Lang` too: `node e2e/run.mjs sweep --screens 'legal-signup*' --locale
  ar-XB --workers 2`: 04:34:55, 31 s, passed, 18 runs.
- The proofs of "Fixes after the second review": the seed test with one catalogue English changed fails in both apps
  and the file as at `b6157f9` passes (04:05 to 04:07), and with `months: 11` it fails on `dizzy` (04:08); the
  accept button's wrapper measured in a browser on `73bab21` (before the fix) and on `3ad771d` (after it, both apps).
- Not rerun on `3ad771d`: the `blocks-link*`, `notify-food*`, `social*`, `chat*` and `language*` sweeps and the full
  English diff ("After the first review" below). Since `357ee38` the code changes only `Lang` in `terms-gate.tsx`,
  which draws its View only on the Terms screen with every box ticked (the `legal-gate*` states above, and the
  sign-up's Terms screen), and a unit test.

### After the first review, on `357ee38`

All on `357ee38` unless said otherwise.

#### The gate on the handover

- `node scripts/worldwide-gate.mjs --strict --workers 2`: 01:33:58, 14 min 17 s, **passed**, all 39 checks.
  - Step 1, 1 min 11 s: `node --test 'i18n/tests/**/*.test.*'` 457 of 457; the i18n type check; `check.mjs` "1409
    English messages, translations in af ar: 0 errors, 0 warnings"; `--twins` "148 listed, 0 differ";
    `literals.mjs --check`; `raises.mjs --check` and `--check-map`; `build.mjs --site --store --native --check`;
    `cldr.mjs --check`; the legal pin.
  - Step 2, 42 s: in both apps `npm run i18n`, `npx tsc --noEmit`, `npx expo lint` (0 errors; 2800 warnings in
    apps/coach and 1675 in apps/client, none in the files M1b changes), `npm test` (327 of 327 in apps/coach, 279 of
    279 in apps/client) and `hermesc`.
  - Step 3, 23 s: scripts tests 35 pass, 1 skipped; legal tests 41; legal build; `npm test --prefix site` 125 of 125;
    functions build; function tests 82; store check.
  - Step 4, 44 s: database (43 migrations, 4 test files); schema; `node --test 'e2e/tests/**/*.test.mjs'` 101 pass, 1
    skipped; contract (45 known differences).
  - Step 5, 11 min 17 s: smoke for both apps in en, en-XA and ar-XB; suites language (3 min 05 s, the new `rows`
    case passing in all six: "3 rows ltr, names from 20 px" in en and en-XA, "3 rows rtl, names from 20 px" in
    ar-XB), rtl, rtl-client, rtl-coach, scripts; coverage.
- The run before it, on `6f8de47` (01:15:04): steps 1 to 4 passed, and step 5 **failed** after 8 min 21 s at `suite
  language`: 2 failures, the new `rows` case in ar-XB in both apps, `"Pseudo-English (accented, longer)" (en-XA)
  starts 52 px from the row's start, the others 18` (the name in the app's language; "Fixes after the first review", 2).
  `357ee38` fixed it, and the run above is on it.

#### The spec's checks

- `npx expo lint` (0 errors), `npx tsc --noEmit`, `npm test` in both apps; `node i18n/tools/check.mjs` and `--twins`;
  `npm test --prefix site`; `node --test 'e2e/tests/**/*.test.mjs'`: as the gate ran them above. `npx eslint
  --max-warnings 0` on the 19 files M1b changes in each app reports nothing (02:08); the lint warnings are all
  elsewhere.
- `node e2e/run.mjs sweep --screens 'blocks-link*' --locale en --locale en-XA --locale ar-XB --workers 2`: 01:48:38,
  63 s, passed, 54 runs (3 known: coach `blocks-link-switch` at 360 in each locale, the clipped "Photo and specialties
  for your clients", from `known.json`).
- `node e2e/run.mjs sweep --screens 'legal-gate*' --locale en --locale en-XA --locale ar-XB --workers 2`: 01:49:41,
  134 s, passed, 108 runs.
- `node e2e/run.mjs sweep --screens 'notify-food*' --locale en --locale en-XA --workers 2`: 01:52:51, 70 s, passed, 60
  runs.
- `node e2e/run.mjs sweep --screens 'social*' --locale en --workers 2`: 01:55:35, 379 s, passed, 288 runs (19 known).
- `node e2e/run.mjs sweep --screens 'chat*' --locale en --workers 2`: 02:01:54, 365 s, passed, 279 runs (11 known).
- Also, for the screens the picker's fix touches: `node e2e/run.mjs sweep --screens 'language*' --locale en --locale
  en-XA --locale ar-XB --workers 2`: 01:51:55, 56 s, passed, 63 runs.
- `node e2e/run.mjs english --base 68f4377 --id m1b`, on every screen the fixes touch:
  - `--screens 'language*' --workers 2`: 01:31:39, 2 min 13 s, passed, 21 runs (coach 9, client 12), the text,
    dialogs and accessibility tree the same and the pixels lifted by the five `pixels` entries ("English changes").
  - `--screens 'legal-gate*' --workers 2`: 01:54:01, 94 s, passed, 36 runs the same (the Terms gate's screens,
    whose check rows `e5e4182` changes).
  The full run of all 1548 screens and sizes ran on `7dea03b` ("Before the review"); since then the code changes only
  the Terms gate's check rows (`e5e4182`, the `legal-gate*` screens), the picker's rows (`3224306` and `357ee38`, the
  `language*` screens, the only ones that draw `language-list.tsx`) and two lines of a unit test (`dc446c0`).

#### Runs for the fixes

- The seeded health questions' test (`dc446c0`): `node --import ./tests/loader.mjs --test tests/content-seed.test.ts`
  and `npm test` in both apps at 01:08:40 to 01:08:52 passed (327 of 327 and 279 of 279).
- The new `rows` case before the fix (the content of `25814e0`: the picker as at the first handover): `node
  e2e/run.mjs suite language --app coach --locale en --locale en-XA --locale ar-XB --workers 2`, 01:04:16, 53 s,
  **failed** 3 (the `rows` case in each locale, "the ar-XB row lays out rtl in a ltr page" in en and en-XA, "the en
  row lays out ltr in a rtl page" in ar-XB), every other case passing.
- The same case on the base `68f4377` (a worktree of it with only `e2e/suites/language.mjs` of `25814e0` copied in):
  `node e2e/run.mjs suite language --locale en --locale en-XA --locale ar-XB --workers 2`, 01:05:44 to 01:10:40,
  **failed** 6, the `rows` case in each locale of both apps with the same words; every other case passed.
- After the fix: on `357ee38`, `node e2e/run.mjs suite language --locale en --locale en-XA --locale ar-XB --workers
  2`, 01:26:24, 4 min 25 s, passed (and again in the gate above).
- `english --base 68f4377 --id m1b --screens 'language*' --workers 2` on `3224306`, before the `pixels` entries:
  01:10:52, **failed** 15 of 21, pixels only, on the five screens that show the list at 360, 390 and 1280 (1583 to
  1688 pixels each); with the entries (the content of `6f8de47`, committed just after) at 01:14:13, 41 s, passed,
  21 of 21; and on `357ee38` as above.

### Before the review

All on `e5e4182` unless said otherwise, times UTC on 2026-12-08, 4 shared CPUs, test files and screens 2 at a time
(`--workers 2`).

#### The gate on the handover

The gate stops at its first failure, so after the full run each later group ran with `--only`; together they run
all 39 checks on `e5e4182`.

1. `node scripts/worldwide-gate.mjs --strict --workers 2`: 23:15:58, 2 min 12 s, **failed** at step 2, `npm test in
   apps/coach`: 326 of 327 tests pass; the one failing test is `tests/content-seed.test.ts` "the 8 health questions"
   ("Fixes after the first review", 1). Before it, all of step 1 passed (`node --test 'i18n/tests/**/*.test.*'` 457
   of 457; the i18n type check; `check.mjs` "1409 English messages, translations in af ar: 0 errors, 0 warnings";
   `--twins` "148 listed, 0 differ"; `literals.mjs --check`; `raises.mjs --check` and `--check-map`; `build.mjs --site
   --store --native --check`; `cldr.mjs --check`; the legal pin), and in apps/coach `npm run i18n`, `npx tsc --noEmit`
   and `npx expo lint` (0 errors, 2800 warnings) passed. 25 checks after it did not run, so:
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
7. With the first report's "For the conductor", 1 (now `dc446c0`), applied to both apps' `tests/content-seed.test.ts`
   for this run only (`git apply`, then `git apply -R`; the worktree was clean after): `node
   scripts/worldwide-gate.mjs --strict --workers 2 --only 2`: 23:40:51, 54 s, passed, `npm test` 327 of 327 in
   apps/coach and 279 of 279 in apps/client.

So on `e5e4182` every check of the gate passes but `npm test` in each app, which fails one test outside M1b's lines,
and passes in full with the two-line fix.

#### The spec's checks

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

#### Proofs and runs on the way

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

- Nothing of the spec or of either review is left. The first review's two blocking findings and one minor finding
  (Fixes after the first review) and the second review's two minor findings (Fixes after the second review) are
  fixed. Every check of the spec and the gate passes on the handover `3ad771d` (Checks).
- Outside M1b's lines, as before: the places that show a stored English food name without `foodName()`, and
  `healthQuestion`'s missing screen caller ("For the conductor", 2 and 6).

## For the conductor

1. **`tests/content-seed.test.ts`, both apps.** Done with the lines `TRAINS.md` gives M1b at `c2f2bc0` (`dc446c0`,
   "Fixes after the first review", 1): `:182` and `:183` pass the seeded question, `q.question`, as the fallback, the
   first report's patch byte for byte. With the lines given at `df14a5c` (`73bab21`, "Fixes after the second review",
   1) the test also holds each catalogue entry's English, with `lib/content.ts`'s arguments, to the question the
   database seeds under its key. `npm test` passes in full in both apps (327 and 279 tests), and the file is the same
   in both apps.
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
5. **`[doc].tsx` line.** Done: both legal header entries of `docs/worldwide/english-changes/m1b.json` now say
   `([doc].tsx:23)`, where `fitFont` is called in both apps (`6f8de47`).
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
9. **Lines beyond the spec's (rule 3).** The spec's `{...(hint ? {} : lang)}` on the Terms gate's `CheckRow` Pressable
   broke the gate's rtl suite in ar-XB (react-native-web lays out a View with `lang` in that language's direction,
   children included). M1b adds the lines that item needs and no others: the `useRTL` import, `const rtl` and
   `keepDir` with a two-line comment, and `{...keepDir}` on the Pressable and on the words' column View (`e5e4182`,
   "What changed"). The language list's row is done the same way with the lines `TRAINS.md` gives M1b at `c2f2bc0`
   ("the row of `src/components/language-list.tsx`, the Pressable at `:93-103` and the views inside"), and the row
   needs lines just outside that range: the `useRTL` import (`:10`) and, in `LanguageRow` before its `return`, `const
   lang`, `const rtl`, `keepDir` and `keepRun` with a four-line comment (`:93-100`), the same in both apps (`3224306`
   and `357ee38`). With the lines given at `df14a5c`, the Terms gate's `Lang` keeps the page's direction the same way
   (`3ad771d`: `const rtl`, `keepDir` with a two-line comment, and `{...keepDir}` on its View). So every View that
   carries a language mark on the web (the language list's row, the Terms gate's check rows, the accept button's
   wrapper) keeps the page's direction, and the only View whose mark sets its direction is the legal document's
   `LtrOnly` (`legal-document.tsx:43`, English, left to right on purpose). (The first report said here that no View
   carries `langProps()` but that `LtrOnly`; that was not true, as the second review found.) The other calls are on
   `Text`, whose line takes its language's direction, as a text in that language should.
