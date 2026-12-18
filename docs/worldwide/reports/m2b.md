# M2b. Train 2 merge follow-ups, coach app fixes: report

- **Package.** M2b (docs/worldwide/PLAN.md, "#### M2b." under "## Train 2."; `TRAINS.md` at `c2d5c68`: "Notes for
  Train 2", "## Train 2. Coach screens" whole, "Sent to M2a, M2b and M2c", "For the merge step"; DESIGN 1.2, 1.3,
  1.7, 1.9, 2.2, 7.7; rules 3, 4, 6, 8 and 9).
- **Branch.** `worldwide-m2b`, from `c2d5c68` ("Release C log: Train 2 merge-step pass 1 done", on
  `worldwide-merge-2`). Commits, in order: `3f8268e` (items 1 to 4 and 16), `2d2b19f` (items 5 to 9), `d211cc5` (items 10 to 15), `db441ec` (item 17), `2b0c4f1` (items 18 to 21), `8a1e667` (item 22), `6598894` (item 23), `c491d5b` (items 24 to 27), `5e4117c` (items 28 and 29), `0952cc9` (item 30), `605c4f9` (items 31, 32, 34, 35 and the coach line of 33), `9283d2a` (33: the client's twin copy), `536b916` (`m2b.json`), `6f9c56e` (`m2b.json`, after the English diff). This report is committed alone after them. Nothing
  force-pushed, no history rewritten, no file of M2a's or M2c's touched.
- **Handover commit (the checks below ran on it).** `6f9c56e6adb4c10bb8923ee75ab51457946c5659` (`6f9c56e`). The app code is the same as on `536b916` (`6f9c56e` changes `m2b.json` only), so the sweeps and the full English diff ran on the same builds (coach `d794cec4f070669f`, client `0a03b3b2d4037625`).

## What changed, item by item

Each item of the spec, in its order, with the lines it changed.

1. **C3's archive question quotes the owners' keys.** `coach.records.archive.message` quotes
   `{@coach.clients.tab.archived.noGoal}` ("Archived", `clients.json:70`), `{@coach.clients.tab.title}` ("Clients")
   and `{@coach.money.owed.title}` ("Who owes you", the title the Who owes you page sets itself, `owed.tsx:65`; the
   frame's `coach.frame.title.owed` is the same English, and the page's own wins on screen). `coach.records.quote.*`
   (3 keys) are gone. Reading: the spec names "the Archived heading in `coach/clients.json` at `:44,70`". `:44`
   (`tab.archived.title`, the heading) takes `{shown}` and `{count}`, and a reference must have no arguments (DESIGN
   1.3), so the reference is to `:70`, `tab.archived.noGoal`, the argument-free "Archived" (its note says it stands
   under an archived client's name). `archive.message`'s note still says the sentence quotes the section's name, so a
   translator reads the reference as that. No English change.
2. **`daysLabel`'s separator.** `lib/plans.ts` joins the short weekday names with C3's own new key
   `coach.records.plan.dayList.separator` (" · ", a note like C6's `coach.programs.dayList.separator`), not
   `listText`, whose narrow unit list would change English ("Mon Wed Fri"). No English change (`assembled` entry).
3. **The repeat line.** `client-overview.tsx` draws `repeatLabel(isoWeekday, 'HH:MM')` from `lib/repeat-rules.ts`
   (C4's `coach.calendar.repeat.every`: the weekday as a code, the time as `{start, time, short}` in the person's hour
   cycle). `coach.records.next.repeat` ("Every {start, date, weekday} at {time}", `time: time24(start)`) is removed.
   English: the same on every harness screen (the English diff below); the only possible difference is a session at
   exactly midnight on a 12-hour clock, where `time24()` said "midnight" and `{start, time, short}` writes CLDR's
   time, as C4's `repeatLabel()` already does on the session page and in the booking form. No harness state has one,
   so `m2b.json` lists nothing for it (For the conductor 7).
4. **`owedLine()`.** `client-overview.tsx` calls `owedLine(row.owed_count, row.owed_since, row.owed_other)` (imported
   as `owedText`, as the component already has a local `owedLine`). `owedWords()` and `itemCount()` stay in
   `lib/paid.ts`, tested (item 17); no app file calls them now.
5. to 7. **The clash sentence and the Up next label.** `RequestSheet`'s `clashName?: string | null` prop is now
   `clash?: Pick<Session, 'title' | 'clients'> | null`, the session it clashes with; the sheet renders
   `coach.home.sheet.clash` with `person: sessionWho(clash)` (`named` | `untitled`, or `unknown` with no clash
   session) and `name: ownName(clash)`. The message selects on `person` with an untitled branch
   ("You have {@coach.calendar.session.untitled} at … now.", C4's word, as `coach.calendar.form.overlap` does), so
   English is byte for byte the base's ("You have Session at …" for blocked time with no title) while no translated
   word is passed into another message. The calendar (`(tabs)/calendar.tsx`) passes `clash={clashWith ?? null}` and
   no longer imports `sessionName`; Home (`(tabs)/index.tsx`) has `clashWith()` give the session, and the Up next
   card's spoken label takes `person: sessionWho(session)` and `name: ownName(session)` with an untitled branch. The
   card's visible title still shows `sessionName()` ("Session" alone, as a title). `requests.tsx` and `news.tsx`
   never passed `clashName`, so their sheets read `unknown` as before (rule 6).
8. **`upNext.spoken`'s references.** "Now", "Up next" and "Video call" are `{@coach.home.upNext.now}`,
   `{@coach.home.upNext.upNext}` and `{@coach.home.upNext.videoCall}`. No English change.
9. **`tab.homeWaiting`.** "{@coach.frame.tab.home}, {count, plural, …} waiting". No English change.
10. and 11. **`notYet()`; `NOT_YET` goes.** `subscribe-view.tsx` throws `new Error(notYet())`; `NOT_YET`, its English
   and its `i18n-ignore` are gone from `lib/rpc.ts` (`literals --file apps/coach/src/lib/rpc.ts`: 0, none).
12. to 14. **ProfileWait.** Online booking passes `message={t('coach.booking.loadFailed')}` (its note now covers the
   wait too) and `coach.booking.waitWhat` is gone; Prices passes `message={t('coach.money.prices.loadFailed')}`
   (new: "Your prices couldn’t be loaded.") and `coach.money.prices.waitWhat` is gone; `ProfileWait` takes
   `{ message: string }` only, and `coach.settings.wait.failed` is gone. The same English, without the isolating marks
   that were around the `{what}` piece (`assembled` entries; no harness state shows ProfileWait's failure: M2a adds
   them).
15. **`PRICE_LABEL`.** Settings' plan line passes `price: formatMoney(PRICE_CENTS, PRICE_CURRENCY)`, as C1's plan card
   does, and `PRICE_LABEL` is gone from `lib/access.ts`. In English (region ZA and none) it writes "$50", as before
   (checked with the unit-test loader, and by the English diff on the `settings*` states).
16. **`PAY_METHODS` goes** from `lib/paid.ts`. Nothing read it.
17. **`money-words.test.ts` tests the real functions.** The local `payCode`, `personOf`, `yearOf` and `owedLine` are
   gone; the test imports them, `owedWords` and `itemCount` from `@/lib/paid` (setting the two `EXPO_PUBLIC_SUPABASE_*`
   variables first, as `sheet-keys.test.ts` and `start-keys.test.ts` do, since `lib/rpc.ts` loads
   `lib/supabase.ts`; nothing is called on it). A new test checks `owedWords(itemCount(n), since, other) ===
   owedLine(n, since, other)` for n = 0, 1, 2, 4, 21, 1000, three `since` values and both `other`, n = 0 with other
   true included ("Owed in another currency"), and that a text not from `itemCount()` goes in as it is. The earnings
   test also checks the new plurals (items 26 and 27).
18. **"Play demo video".** `exercises/new.tsx` passes `spoken={t('coach.exercises.form.videoPlay')}` (new: "Play demo
   video"). `m2b.json` lists the change back from C6's "Play Demo video".
19. **`LIBRARY_COLUMNS` goes.** The library selects `EXERCISE_COLUMNS`; `Row` is `Exercise`.
20. **The library search** matches, each with `searchMatches`, the shown name, the muscle group's word in the app's
   language (`coach.exercises.muscle.*`), and for a row with a `key` (the 50 built-in exercises) its stored English
   name. So in any language "Brust" or "Chest" finds a built-in chest exercise, and "Barbell squat" finds the
   built-in one by its English name. The equipment is not searched (the spec names the muscle group only).
21. **One set of muscle and equipment names.** Each of C5's 17 `coach.exercises.muscle.*` and
   `coach.exercises.equipment.*` keys is `{@coach.programs.muscle.*}` or `{@coach.programs.equipment.*}`, notes and
   fits kept. No English change.
22. **CountStepper goes.** Both sheets draw C6's `Stepper` with `value={fmt().number(n)}`, their own whole messages as
   `lessLabel`, `moreLabel` and `valueLabel`; `CountStepper` is removed from `pack-sheet.tsx` (and its now unused
   `IconButton`, `fontOf` and `Tabular` imports). The two components drew the same row, so no English or pixel
   change. Reading: the spec gives `sell-pack-sheet.tsx` "the CountStepper lines `:6` and `:214` only"; changing the
   component also changes its props, so the element's own lines (`:214-224`) changed, the import at `:6` split in two
   (`endOptions` from `pack-sheet`, `Stepper` from `stepper`), and nothing else in the file.
23. **A program copy's name.** `duplicateProgram(program, name)` passes `p_name`; `programs/[id].tsx:265` passes
   `t.plain('coach.programs.copyName', { name: program.name })` (new key "{name} (copy)", note, `fit: "row"`), so the
   database's English fallback is never used. The comment at `programs.ts:74-75` follows. English: the same ("Home
   Strength (copy)").
24. **The self-comparing test goes:** `tests/phone-whatsapp.test.ts:33-40` and the blank line after it, only.
25. **The earnings placeholder's own key.** `coach.money.earnings.loading` ("Loading", note, `fit: "chip"` as
   `shared.blocks.loading`); `testID="loading"` kept.
26. **`earnings.counts`' done count** is a plural in each branch (`{done, plural, one {# done} other {# done}}`). Same
   English.
27. **`prices.fill.body`'s days** is `{days, plural, one {# day} other {# days}}` in both branches. Same English for 90.
28. **`PLAIN_REPS`** takes at most three digits before and after the dash (`\d{0,2}`).
29. **The reps word as a plural.** In `workout.line`, `workout.itemSpoken` and `templateLine.exercise` the word is
   inside each reps branch as a plural on the count: `number {{repsUnit, select, word {{repsCount, plural, one {# rep}
   other {# reps}}} other {{repsCount, number}}}}`, and the same on `repsTo` for `range` and `hyphen`. `repsArgs()`
   gives `repsUnit` `word` or `none` (was `rep`, `reps`, `none`). The notes say translators may nest a plural on
   `repsCount` or `repsTo` in the other branches too. English: "10 reps", "8–12 reps" and reps with no word read as
   before; a typed word that disagreed with its count ("1 reps", "10 rep") now agrees ("1 rep", "10 reps"); listed in
   `m2b.json` (no harness state shows one).
30. **`name` arguments in `calendar.json`:** `row.spoken`, `toMark.doneSpoken`, `.noShowSpoken`, `.openSpoken`,
   `reminder.title` {name}, `names.andMore` {first} and {second}, `names.oneAndMore` {first}. Rendered English is the
   same (text and name arguments are isolated alike).
31. **The invite preview's language.** The preview Text in `invite-sheet.tsx` takes `{...langProps(words.locale)}`
   and the message's direction (`dir={words.dir}` on the web, `writingDirection` on phones). Only that Text; the
   sheet keeps the app's direction.
32. **The font stack**: `// i18n-ignore: a font stack, not language` above `theme.ts:243`, only that line.
33. **The profile copy's storage prefix**: `// i18n-ignore: a storage key prefix, not language` above
   `start-rules.ts:53`. `src/lib/start-rules.ts` is in `i18n/twins.json` (identical in both apps), so
   `check.mjs --twins` failed with the coach copy alone ("differs between the apps"); by rule 3 the same line went into
   the client's copy (`9283d2a`), and the two are identical again.
34. **`rangeText`** is exported from `lib/hours.ts` (the `function` line only), and Online booking draws one stretch
   with `rangeText(r.from, r.to)` instead of `dayHours([r], day)` (the same text: a one-item list is its item).
35. **The Privacy page's header title** is `{@coach.settings.rows.privacy.title}` ("Privacy"), note kept. In `en-XA`
   the seven privacy states at 360 and 390 px now record 0 failures with "[Þŕîṽáçý one two]" as the heading, so the
   pass-1 `known.json` entry can go at pass 2. Seven `change` entries in `m2b.json`.

## Checks

All times UTC, 18 December 2026. Installs: `npm ci` in `e2e`, `site`, `i18n`, `apps/client` and `apps/coach` (the
coach one replacing a node_modules symlink before the sweeps; the static checks before that ran with the main
checkout's identical node_modules linked in).

| Check | Result | When |
|---|---|---|
| `npm run i18n` in `apps/coach` and `apps/client` | pass: coach 3,031 keys (hash `81ecbfad31e30898`), client 1,136 | 07:10:35 to 07:11:55, and again in the gate |
| `npx tsc --noEmit` in both apps | pass | the same, and in the gate |
| `npx expo lint` in both apps | 0 errors. Coach 4 warnings, all `voltrix/no-literal-text` in `src/lib/supabase.ts:32,42,74,75` (K5's in Train 3; the merged tree had 6, `theme.ts:243` and `start-rules.ts:53` are gone); client 1,675 warnings (Train 3's files) | the same, and in the gate |
| `npm test` in both apps | pass: coach 401 tests (the self-comparing one gone, `money-words.test.ts` 6 to 7), client 280 | the same, and in the gate |
| `npx eslint --max-warnings 0` on the 24 coach app files changed | pass | about 07:13 |
| `node i18n/tools/check.mjs` | pass: 3,322 English messages, 0 errors, 0 warnings | 07:11, and in the gate |
| `node i18n/tools/check.mjs --twins` | pass: 153 listed, 0 differ (1 differed, `src/lib/start-rules.ts`, until `9283d2a`: item 33) | 07:12, and in the gate |
| `node i18n/tools/literals.mjs --check` | pass: no-literal-text 1548, no-plural-ternary 67, no-concat-text 63, i18n-ignore 69. `--file`: `lib/rpc.ts` 0 (none; baseline `i18n-ignore` 1), `constants/theme.ts` 0 (`i18n-ignore` 1; baseline `no-literal-text` 1), `lib/start-rules.ts` 0 in both apps (`i18n-ignore` 1; baseline `no-literal-text` 1 each) | 07:12, and in the gate |
| `node e2e/run.mjs sweep --app coach --screens 'home*' --locale en --locale en-XA --locale ar-XB --workers 2` | pass: 315 screens, no failure | 07:12:48 to 07:20:09 |
| the same with `'calendar*'` | pass: 693 screens, no failure | 07:20:09 to 07:35:23 |
| the same with `'records*'` | 1,035 screens, 18 failures, none M2b's: `records-client-leave-plan`, `-leave-reply` and `-leave-both` in `en-XA` at 360, 390 and 1280 px ("records: no back button to press", then no leave dialog). The fixture's `goBack()` (`e2e/fixtures/coach-records.mjs:641`) finds the back arrow by the name `/back/i`, and C2 made that name a message (`coach.frame.backSpoken`), "[Ĝö ƀáçķ one ]" in `en-XA`. The same sweep of those three states in `en-XA` at 360 px on a checkout of `c2d5c68` fails the same 6 ways (11:25, 1 min 25 s). `en` and `ar-XB` pass | 07:35:43 to 07:57:31 |
| the same with `'settings*'` | pass: 576 screens. The Privacy header in `en-XA` reads "[Þŕîṽáçý one two]" with 0 failures on all seven privacy states at 360 and 390 px | 07:57:31 to 08:06:39 |
| the same with `'money*'` | pass: 864 screens | 08:06:39 to 08:23:26 |
| the same with `'programs*'` | 666 screens, 4 failures, all `programs-program-copied` (item 23), and the 6 known workout-sheet titles: in `en-XA` at 360 px the copied program's page title "[Home Strength (çöþý) one two three f]" is clipped (98 px of lines in 64 px), and in `ar-XB` at every width `checks/bidi.mjs` finds the fixture's "Home Strength" in a text with U+202E (the stored name is `t.plain()` of the pseudo-locale's "{name} (copy)": RLM, the name, then RLO " (copy)" PDF). The copy's name is now written by the app in the person's language and saved as the trainer's text (DESIGN 7.7, the spec's item), so in a pseudo-locale the pseudo text is saved. The name itself is outside every override, so nothing is turned round; see For the conductor 1 | 08:23:26 to 08:37:49 |
| the same with `'start*'` | pass: 657 screens (the invite preview with its language and direction included) | 08:37:49 to 08:50:27 |
| `node e2e/run.mjs english --id m2b --base c2d5c68 --workers 2` (on `536b916`) | 3,150 screens (coach 2,352: 784 states at 360, 390 and 1280 px; client 798), 79 failures on 40 screens: 78 on 39 screens, the repeat line's isolating marks (text and accessibility tree) on 13 `records-client*` states (item 3); 1 on `money-sell-ends` at 390 px, 704 pixels and no other difference (the sell sheet's fractional-height flake of `c5.json`). All other screens `same`, the Privacy states, the clash and Up next states and the `money-sell*` Stepper states included. `6f9c56e` lists the 14 | 08:51:21 to 10:58:11, 2 h 07 min |
| `node e2e/run.mjs english --id m2b --base c2d5c68 --app coach --screens '<those 14 states>' --workers 2` (on `6f9c56e`) | pass: 42 screens, every one `same` | 11:07:56 to 11:09:47 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` (on `6f9c56e`, clean tree) | pass: all 39 checks of its five steps `ok`, none skipped | 11:09:51 to 11:23:40, 13 min 48 s |

The second English run covers only the 14 states the first one failed on: an `m2b.json` entry is read only for the
screen it names, so the other 3,108 screens compare exactly as in the first run, on the same builds.

## English changes (`docs/worldwide/english-changes/m2b.json`)

`docs/worldwide/english-changes/m2b.json`, 31 entries:

- "Play Demo video" → "Play demo video" (`coach.exercises.form.videoPlay`, no screen): the base's English again. At
  pass 2 this entry and `c6.json`'s "Play Demo video" entry both go.
- The Privacy header title, "Privacy and blocked people" → "Privacy", on `settings-privacy` and the six
  `settings.privacy-*` states (7 `change` entries).
- The repeat line on the client page, "Every Wednesday at ⁨07:00⁩" → "Every Wednesday at 07:00" (the same words, the
  isolating marks gone, text and accessibility tree), on 13 `records-client*` states.
- The reps word as a plural, `workout.line`, `workout.itemSpoken` and `templateLine.exercise` (no screen): a typed
  word that disagreed with its count now agrees ("1 reps" → "1 rep", "10 rep" → "10 reps"); and the `PLAIN_REPS`
  cap: four-digit reps show as typed ("3 × 1,000" → "3 × 1000"). No harness state has either.
- `assembled`, the same English: ProfileWait's two sentences (Online booking, Prices) and the plan days' separator.
- `pixels`: `money-sell-ends`, the sell sheet's fractional-height flake (not a change of M2b's).

No change for the price (`formatMoney` writes "$50", as `PRICE_LABEL` did), the pack sheets' Stepper (the same row),
the clash and Up next sentences (the untitled branch quotes "Session"), the copy's name ("Home Strength (copy)"), the
references, plurals and `name` arguments.

## Anything left

- Nothing of the spec. Two harness gaps, as M2b owns no `e2e/` file (rule 9 applies to the states a package adds;
  M2b adds none): no state shows a clash with untitled time on the request sheet, ProfileWait's failure (M2a's
  settings states), a typed reps word that disagrees with its count, four-digit reps, a repeating session at midnight
  on a 12-hour clock, or the library search by muscle group or English name. Each was checked by hand or by a unit
  probe (the reps lines with the real catalogue through the test loader: "3 × 1 rep", "3 × 10 reps", "3 × 8–12 reps",
  "3 × ⁨1000⁩").
- `tests/phone-whatsapp.test.ts`: with the test at `:33-40` gone, its `southAfrican()` generator (`:16-31`) and the
  file's first comment are no longer used or accurate. The spec gave M2b that test only.

## For the conductor

1. **`programs-program-copied` in `en-XA` and `ar-XB` (4 sweep failures, item 23).** The app now saves a copy as
   `t.plain('coach.programs.copyName', { name })`, as the spec asks, and in a pseudo-locale that is pseudo text: in
   `en-XA` the copied program's page title is long enough to clip at 360 px, and in `ar-XB` the saved name carries the
   pseudo's RLM/RLO/PDF, which `checks/bidi.mjs` reports for the fixture value inside it. In real languages neither
   happens (`t.plain()` adds no marks; DESIGN 1.7). Options: `known.json` entries for those 4 findings, or the
   fixture's `copy_program` handler (`e2e/fixtures/base/functions.mjs:1293`) or `bidi.mjs` treating a name the app
   wrote from a message as not typed. All are e2e files (M2a's or the conductor's).
2. **`records-client-leave-*` in `en-XA` (18 sweep failures, pre-existing at `c2d5c68`).** `goBack()` in
   `e2e/fixtures/coach-records.mjs:640-644` finds the web back arrow by `/back/i`, which the pseudo-accented
   `coach.frame.backSpoken` no longer matches. Finding it by role and position, or by a `testID` on the back arrow
   (`(app)/_layout.tsx`, C2's), would fix it.
3. Pass 2: `literals.mjs --write` drops `apps/coach/src/lib/rpc.ts` (`i18n-ignore` 1), `apps/coach/src/constants/theme.ts`
   (`no-literal-text` 1) and `src/lib/start-rules.ts` in both apps (`no-literal-text` 1 each). The Privacy header's
   `known.json` entry can go (item 35). `c6.json`'s and `m2b.json`'s "Play Demo video" entries go together.
4. `src/lib/start-rules.ts` is a twin (`i18n/twins.json:150`): M2b changed the client's copy too, the same line
   (rule 3), or `check.mjs --twins` and the gate fail.
5. `sell-pack-sheet.tsx`: the spec gave the CountStepper lines `:6` and `:214`; the Stepper's props differ by name, so
   the element's lines `:214-224` changed with it, and nothing else in the file.
6. `RequestSheet`'s `clashName` prop is now `clash` (a session). Only Home and the calendar passed it; `requests.tsx`
   and `news.tsx` (not M2b's) pass neither, unchanged.

7. C4's `repeatLabel()` (`lib/repeat-rules.ts`, not M2b's) writes the time as `{start, time, short}`, so on an
   English 12-hour clock a repeat at midnight reads as CLDR's 12 o'clock, not "midnight" (`time24()`'s word,
   `DECISIONS.md` English defaults). The client page now shares it (item 3). A `midnight` branch in
   `coach.calendar.repeat.every`, or the format core saying "midnight" for `{x, time, short}`, would cover all three
   places.

Nothing from memory was used. No new decision needs recording beyond the readings in items 1, 22 and 33.
