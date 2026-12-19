# M2c. Train 2 merge follow-ups: format core, peek runtime and pseudo tool: report

- **Package.** M2c, Train 2's merge follow-ups (docs/worldwide/PLAN.md "#### M2c." under "## Train 2.", "Rules for every
  package"; `TRAINS.md` as of c2d5c68: "Notes for Train 2", "## Train 2. Coach screens" with "Sent to M2a, M2b and
  M2c", "Differences from DESIGN.md, kept" and "For the merge step", and the bullets naming M2c under "Follow-ups").
  Read first: DECISIONS.md, DESIGN 1.6, 1.7, 1.12, 6.4, `formats.md` 3.7, the "For the conductor" sections of the C1,
  C3, C4, C7 and O1 reports, `i18n/core/types.ts`, `i18n/core/format/`, `i18n/tools/cldr.mjs`, `i18n/tools/pseudo.mjs`
  and both apps' `src/i18n/runtime.ts`.
- **Branch.** `worldwide-m2c`, from the train base `c2d5c68204d6c0625c1a1864ac5bf9d044b5e761` (the merge branch
  `worldwide-merge-2` after pass 1), in one session on 18 December 2026 (from 11:30 UTC). No earlier attempt existed on
  origin. Commits, in order: `2d0dca7` (the day unit and the sign option, `leadLabel` and `signedUnit` on them, the
  regenerated CLDR packs, a first `m2c.json`), `81c6f04` (`ar-XB` and `max`), `25d6d88` (`languageNames` guarded),
  `65af4a9` (`Peek.plain()`, the peeks' own formatters, the invite on `plain()`), `cbe8941` (`m2c.json`'s entries
  matched to the lines as the screens record them: the handover). This report is committed alone after it. Nothing
  force-pushed, no history rewritten.
- **Handover commit.** `cbe894139a81adf3f5858c26ca5cb7341b9f8e89` (`cbe8941`). The gate ran on it with a clean tree; the sweeps ran on `65af4a9`,
  whose app code, core and tools are byte for byte those of `cbe8941` (`cbe8941` changes only `m2c.json`), and the
  English diff's reruns on `cbe8941` (section 2).
- **Files.** `git diff --name-only c2d5c68 cbe8941`: 117 files, all on M2c's Owns list. `i18n/core/types.ts`,
  `i18n/core/format/index.ts`; `i18n/tools/cldr.mjs`, `i18n/tools/pseudo.mjs`; `i18n/data/cldr/*.json` (99 packs: the
  new `units.day` field in each, and in `es-419.json` one overlay unit key, see 1); `i18n/tests/format-intl.test.mjs`,
  `pseudo.test.mjs`, `cldr-data.test.mjs` (one new case each, nothing else in them changed); both apps'
  `src/i18n/runtime.ts` and `src/lib/format.ts` (identical in both apps: `check.mjs --twins` 153 listed, 0 differ);
  coach `src/lib/reminders.ts` (`leadLabel` only), `src/lib/progress.ts` (`signedUnit` and its import line),
  `src/lib/whatsapp.ts`, `tests/records-change.test.ts`, `tests/whatsapp-invite.test.ts`, `tests/whatsapp-peek.test.ts`
  (new); `docs/worldwide/english-changes/m2c.json`. `i18n/data/coverage.json` and `i18n/en/format/cldr.json` came out
  of `cldr.mjs` unchanged (no language lacks CLDR's duration-day pattern: no new gap). `i18n/core/index.ts` needed no
  change. No catalogue, no other app file, no `e2e/` file.

## 1. What changed

### A day unit (`i18n/core/types.ts`, `i18n/tools/cldr.mjs`, the packs)

- `UnitId` has `'day'`; `cldr.mjs`'s `UNITS` maps it to CLDR's `duration-day`, so every pack carries `units.day` in the
  three widths: `fmt().unit(1, 'day', 'long')` is "1 day", `fmt().unit(23, 'day', 'long')` "23 days" (English short:
  "1 day"/"23 days", narrow "23d"; isiZulu "1 usuku"/"23 izinsuku"; Arabic all six forms). The generated copies under
  `apps/*/src/i18n/generated/` come from `npm run i18n` (git ignores them). No pack grew past its budget (the largest,
  `ta.json`, 38,505 bytes of 40 KB).
- C3's `stat.day`/`stat.week` and C7's `coach.social.ago.days` stay catalogue messages (kept differences; there is no
  week unit).
- **A generator fix the day unit needed (`cldr.mjs` `layerFor`).** A regional overlay that lacks a plural form its
  parent has was written as `null` ("empty"), which the reader (`core/format/pack.ts`) takes as no pattern at all, not
  as "read `other`". The day unit is the first field where it happens: es-419's Spain overlay (`EA`, which `ES`, `IC`,
  `GQ`, `PH` read through) has only `short.other` "{0} d" for days, so "1 d" came out as the core's last resort "1 day".
  `layerFor` now writes what the full record reads through its own fallback (here `"{0} d"`) where it lacks a field.
  Regenerating every pack with the fix changed one unit key beyond `units.day` itself, `es-419.json`
  `overlays.EA.units.day.short.one` `null` → `"{0} d"`, and laid out the `US` overlay of `es.json` and `es-419.json`
  again (its parent `^` moved from `SV` to `MX`, and ten non-unit fields moved in or out of the overlay: periods,
  months, `dates.mediumYear`, `numbers.latn.compact.3`, ranges, currencies, and the kilogram, kilometre, centimetre
  and fluid-ounce unit patterns): `layerFor`'s regenerated layout, with identical resolved values (every leaf of every
  region of every pack read through core `viewOf()`, base against M2c, differs only in `units.day`; corrected by the
  conductor at the merge step after the review). Found by the new Intl comparison
  (below), which then passes for es-ES, es-EA, es-GQ, es-IC and es-PH.

### `leadLabel` says "1 day" (`lib/reminders.ts`)

- Whole days are `unitText(minutes / 1440, 'day', 'long')`; hours and minutes as before. A lead of 1,440 minutes says
  "1 day" again on Settings › Notifications' reminder chips and in the reminder's own text. `m2c.json` lists it (section
  4).

### A sign option on units (`i18n/core/types.ts`, `i18n/core/format/index.ts`, `lib/format.ts`, `lib/progress.ts`)

- `Formatters.unit(n, unit, width?, opts?: { sign?: Sign })`: the number goes into CLDR's unit pattern as `number()`
  writes it with that sign display (`auto`, `always`, `exceptZero`), and the plural form follows the number as shown.
  Backwards compatible (the fourth argument is optional).
- `lib/format.ts` `unitText(value, unit, width, decimals, sign?)` takes the sign too (a fifth, optional argument; the
  twins identical). With a sign it rounds the size as the helpers round, and in English writes the real minus U+2212,
  as `signedNumber` does for English (the same rule, in the same file: `englishNumbers()`); other languages keep CLDR's
  signs and marks.
- `signedUnit()` is `unitText(value, unit, 'short', decimals, 'always')`: no `.replace()` of a formatted number inside
  another any more (`formats.md` 3.7). `tests/records-change.test.ts` keeps its en-US, de-DE, fr-FR, ar-EG (Arabic
  digits), hi-IN (Devanagari digits) and ja-JP cases and now also asserts, outside English, that `signedUnit` is exactly
  `fmt().unit(…, { sign: 'always' })`; one new case checks the day unit's plural with a sign ("−1 day", "+3 days").

### `Peek.plain()` and the peeks' own formatters (both apps' `src/i18n/runtime.ts`)

- `Peek` has `plain(key, args)`, `t.plain`'s rule (DESIGN 1.7): no isolation marks, and LRM around `ltr` values in a
  right-to-left language (the core's `plain` render).
- Each peek has the formatters of its own language. A peek bundle holds messages only (the build writes no format pack
  into it, `tools/lib/app.mjs`), so `peek()` takes the pack from English's bundle (in the JavaScript bundle), from the
  active language when the peek is in it, or else by reading that language's full bundle once for its pack (its
  messages are not kept). The prefs are made as `make()` makes the active language's: `resolvePrefs(code,
  active.formats, active.device, pack, regions)`, so the formats chosen on this device still apply, as they would if
  the app were in that language. The peek in the active language uses the active formatters themselves. If the full
  bundle can't be read, the peek keeps its messages and the app's formatters (what every peek had before).
- Peeks are kept per active language and formats: the bundles are read once per language, and a change of language or
  formats makes the next `peek()` anew (a `WeakMap` on the active state), so `peek(x) === peek(x)` while nothing
  changes (as `tests/language-runtime.test.ts` asserts, unchanged).
- C1's WhatsApp invite in another language now writes its `{size, number}` and `{days, plural}` in that language
  (Persian "about ۸۰ MB", "۳۰"), where it wrote the app language's digits.

### The invite on `plain()` (`lib/whatsapp.ts`)

- `inviteMessage()` (what leaves the app) is written with the words' `plain`, `invitePreview()` (what the sheet shows)
  with their `t`: one private `written(words, input, as)` builds the three messages, with a local `t` that is the
  words' `t` or `plain`, so the typed argument lists and the lint's `t(...)` checks still see every call.
- `plainText()` is no longer used by `inviteMessage()`, but it is **not deleted**: `components/invite-sheet.tsx:171`
  (M2b's file, outside M2c's Owns) calls it to turn the preview into the message. Deleting it would break that file.
  Its comment now says it stays only for the sheet. See section 6.
- Tests: `tests/whatsapp-invite.test.ts`'s two right-to-left cases use a real right-to-left peek (a test language built
  from English's messages, read through `configure`) instead of an object with English's `t`, since the message now
  comes from the peek's own `plain`; its English case (96 kinds of client against the base's function) is unchanged.
  New `tests/whatsapp-peek.test.ts`: a peek formats in its own language (Persian digits) while the app is English; the
  active language's peek has the app's formatters and English's peek English's in another app language (German
  "1.234,5" against English "1,234.5"); a change of formats makes a new peek; a peek whose full bundle can't be read
  keeps the app's formatters; `plain()` has no isolates and holds the code with LRM right to left; and
  `inviteMessage()` equals `plainText(invitePreview())`, so the sheet's message and the function's agree.

### `ar-XB` holds a plural branch to the message's `max` (`i18n/tools/pseudo.mjs`)

- In a message with a `max` (a fixed-width place), each plural branch is marked with one letter, "[m] 23 days" (z zero,
  o one, t two, f few, m many, x other), and cut, at a grapheme boundary, so the message's literal text with the marker
  stays within `max`, as `en-XA` holds its messages to `max`. Messages without `max` keep the full "[many] " marker.
  The stat strip's "[many] 23 days" (130 px in 128 px at 360 px) is now "[m] 23 days". The nine messages with a `max`
  and a plural: `coach.records.stat.day`, `.stat.week` (12), `coach.social.ago.days` (8; "[many] 2d" was over its
  max), and six `content.templates.reps.*` (30). C3's fixture workaround (fffd440) stays.
- `pseudo.test.mjs`: a new case (the categories at 0, 1, 2, 3, 11, 23 and 100 under `max`, a long branch cut to
  `max`, the full marker without `max`).

### `languageNames` guarded (`i18n/tools/cldr.mjs`)

- `cldr.mjs` fails ("the English pack has no languageNames …" or "… has no name for zu.") when the English pack has no
  `languageNames` or no name for an app language: O1's translation form lists languages by them. The check is
  `englishNamesProblem(pack, codes)`, exported; the tool's main part now runs only when the file is run, not imported,
  so a test can import the check. `cldr-data.test.mjs`: a new case (the real pack passes; a pack without the field, with
  an array, without zu, or with a blank xh name each fail). Its existing case that runs the tool with bad language
  lists still passes (the tool still runs as before from the command line).

## 2. Checks (handover `cbe8941`; times UTC, 18 December 2026)

| Check | Result | When |
|---|---|---|
| `npm run i18n` in apps/coach and apps/client | pass (coach 3,033 keys, client 1,136) | after each group; gate step 2 |
| `npx tsc --noEmit` in both apps | pass | after each group; gate step 2 |
| `npx expo lint` in both apps | 0 errors (coach 6 warnings, the six named in TRAINS' merge notes; client 1,675 warnings, `voltrix/no-literal-text` in client files later trains extract, none in M2c's two client files) | 11:58; gate step 2 |
| `npm test` in both apps | pass (coach 406, client 280) | 11:58; gate step 2 |
| `node --test 'i18n/tests/**/*.test.*'` (the core's own tests are among them) | pass (460: the base's 457 and M2c's 3 new cases) | 11:47 (459, before the `languageNames` case); gate step 1 |
| `node i18n/tools/check.mjs` | 3,324 English messages, 0 errors, 0 warnings | 11:59; gate step 1 |
| `node i18n/tools/check.mjs --twins` | 153 listed, 0 differ | 11:59; gate step 1 |
| `node i18n/tools/literals.mjs --check` | passed (no-literal-text 1551, no-plural-ternary 67, no-concat-text 63, i18n-ignore 67) | 11:59; gate step 1 |
| `node i18n/tools/cldr.mjs --check` | 105 files match CLDR 48 | gate step 1 |
| `node e2e/run.mjs sweep --screens 'records*'` in en, en-XA, ar-XB | en and ar-XB pass; en-XA: 20 failures on the three `records-client-leave-*` states, not M2c's (below) | 11:49–12:12 |
| same, `'settings*'` | passed | 12:12–12:24 |
| same, `'notify*'` | passed | 12:24–12:35 |
| same, `'start*'` | passed (with `start-invite-language`, `-accented`, `-rtl`) | 12:35–12:48 |
| the train sweep in ar-XB (every screen, both apps, three widths: 3,150) | 0 failures that `known.json` does not hold (below) | 12:51–14:17 |
| `node e2e/run.mjs english --id m2c --base c2d5c68` | see below: only "24 hours" → "1 day" and one pixel flake | 14:17–16:29, reruns 16:30–16:40 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | Gate passed in 14 min 33 s: all 38 checks of steps 1 to 5 ok, none skipped (i18n tests 460, coach 406, client 280, e2e tests 107, contract, smoke and the language, rtl, rtl-client, rtl-coach and scripts suites in three locales, coverage) | 16:34–16:49 |

- **`records*` in en-XA.** `records-client-leave-plan`, `-leave-reply` and `-leave-both` fail at every width with
  "records: no back button to press" and then "no dialog asking to leave …" (and twice a determinism note, the page
  ready at 20,178 and 20,258 ms of page time). The fixture finds the header's back arrow by the name `/back/i`
  (`e2e/fixtures/coach-records.mjs` `goBack()`, "named "Go back" by the library in every locale"); since C2's
  37afdc9 (in the base) the arrow's spoken name is `t('coach.frame.backSpoken')` ("Go back"), which `en-XA` accents
  ("[Ĝö ƀáçķ …]"), so nothing matches in `en-XA` alone (ar-XB keeps the letters). Pre-existing on the base and not
  touched by M2c (no M2c file draws or names that arrow); the fixture is e2e's (section 6). `en` and `ar-XB` pass on all
  115 states.
- **The ar-XB train sweep.** The first run (`sweep --locale ar-XB`, both apps) stopped recording at 13:12 after
  `money-pack-ended` (nothing written for 30 minutes, the process idle: the hang C3's report describes, no per-screen
  time limit yet, M2a's item); stopped at 13:41, it had recorded every coach state of `announcements`, `blocks`,
  `calendar`, `chat`, `formats`, `home`, `language`, `legal` and the route states. The rest ran per area:
  `money*` passed (13:42–13:48), `programs*` passed (14:11–14:16, its two known sheet-title entries at 360), `scripts*`
  passed, `social*` passed, the whole client passed (13:54–14:09), and `records*`, `settings*`, `notify*`, `start*` had
  passed in ar-XB above. The first run's own output was lost with it (its pipe was buffered), so its 2,352 coach and
  798 client recordings were read back from `e2e/out/sweep/*/ar-XB/*/*.json` against `known.json` with
  `isKnown()`: 3,150 screens, 0 failures not known (the one console warning, expo-audio on `call` at 390, is a known
  entry: `sweep --screens call --locale ar-XB` passed at 14:20).
- **English diff.** The full run (14:17–16:29) compared 2,352 coach and 798 client screens: every client screen the
  same; coach failed on the 11 Settings › Notifications screens at three widths ("24 hours" became "1 day", text and
  accessibility tree: `m2c.json`'s first entries did not match the lines as recorded, see 4, fixed in `cbe8941`) and on
  four pixel comparisons, `calendar-booking-preview-unsaved` 390 and 1280 (174 px), `money-sell-no-way` 390 (894 px),
  `money-sell-no-price` 390 (181 px), and `social-comments-options` 1280 (the reel's progress bar still on the base's
  screen). Rerun on `cbe8941` (16:30–16:40, the last minutes beside the gate's start): `settings-notifications` and `notify-settings*` (33 screens) passed,
  `calendar-booking-preview-unsaved`, `money-sell-no-*` (but one) and `social-comments-options` passed. Left:
  `money-sell-no-price` at 390 differs by 181 px in every `english` run, but not when the same build and the base are
  recorded one after the other by the harness's own `sweepOne` outside `english` (three times 0 px: the current build
  and the base draw the same). The pixels are the "10" chip of the sell sheet's Sessions row (a pressed chip's
  transition caught at another moment); the sheet's numbers are `fmt().number(5|10|20)`, which M2c does not change.
  The money-sell flake is already M2a's ("the `money-sell-sold` flake", Sent to M2a). No `pixels` entry was added for
  it, since M2c changes nothing on that screen.

## 3. en-XA and ar-XB

- `ar-XB`'s plural branches under a `max` read "[m] 23 days" (section 1); every `ar-XB` screen of both apps was swept
  (section 2) with nothing new.
- `en-XA`: no M2c change shows in it (the day unit's words are CLDR's, not a message); the `records-client-leave-*`
  failures above are e2e's.

## 4. English changes (`docs/worldwide/english-changes/m2c.json`)

- 23 entries, the counterparts of `c4.json`'s 23: one with no screen (`leadLabel()`'s "24 hours" → "1 day", kind
  `change`) and, on each of the 11 screens that show the reminder chips (`settings-notifications`, `notify-settings`,
  `-ask`, `-blocked`, `-failed`, `-later`, `-on`, `-quiet`, `-quiet-from`, `-quiet-to`, `-unavailable`), one for the
  text ("\n2 hours\n24 hours\n" → "\n2 hours\n1 day\n") and one for the accessibility tree ('- button "2 hours"\n-
  button "24 hours"\n' → '- button "2 hours"\n- button "1 day"\n'). The English is the train base's before C4 again
  ("1 day", regular space, CLDR's long day pattern). In pass 2 of the merge step `c4.json`'s 22 screen entries and its
  no-key entry go with these 23 (For the merge step).
- The peeks' own formatters change no English screen: in English (and the pseudo-languages, whose formats are
  English's) the invite's numbers are written the same; the English diff shows every `start-invite*` state the same.
- No other English change.

## 5. Readings where the spec could be read more than one way

- **The pack of a peek.** DESIGN 1.12 says peek bundles let a card show another language "without reading that
  language's whole bundle", and a peek bundle has no format pack, which only the build could add (`tools/lib/app.mjs`,
  not M2c's). M2c reads the full bundle once for its pack when a peek is in a language other than English and the
  active one, and keeps only the pack. The offer card and the invite sheet are the only callers; the cost is one read
  and parse per language per session, after the peek's own messages are read. A format pack in the peek bundle would
  break its 8 KB budget (packs are up to 40 KB); a separate pack asset per language would let the read go (section 6).
- **The peek's prefs.** The formats chosen on this device and the device's own facts apply to the peek's language, as
  they would if the app were in it (`resolvePrefs(code, active.formats, active.device, …)`), rather than the language's
  bare defaults. Read as "formats its values in that language" with the person's choices kept.
- **The English minus.** `fmt().unit`'s sign is CLDR's (English "-"); `unitText` with a sign writes U+2212 in English,
  as `signedNumber` already did, by replacing the one hyphen-minus the English unit patterns can hold (none of them
  has another). This keeps C3's tested English ("−1.8 kg") and is the same English rule as `signedNumber`'s, not
  number-in-text surgery.
- **The one-letter marker.** "a one-letter marker when max is set": z, o, t, f, m, x (x for other, since "one" and
  "other" share an o), and the branch cut to max as `en-XA` cuts a plain message; messages without max keep the full
  name.
- **The `languageNames` test.** The tool runs CLDR over every language for minutes and cannot be made to lose the
  field from outside, so the check is a function the tool calls on the English pack and the test calls directly.

## 6. For the conductor

1. **`plainText()` in `lib/whatsapp.ts` stays until the invite sheet stops calling it.** `components/invite-sheet.tsx:171`
   (M2b's file) builds the sent message as `plainText(preview, words.dir)`. Once it is
   `inviteMessage(words, { …the same input… })` (one line, the input the preview already takes), `plainText()` and its
   test lines can go (`whatsapp.ts:115-124`; `tests/whatsapp-invite.test.ts:141-142,151` and the import at `:17`;
   the comparison loop in `tests/whatsapp-peek.test.ts`'s last case). Until then those tests check that the sheet's
   message and `inviteMessage()` agree.
2. **The en-XA back arrow in the records fixture (e2e, M2a or the conductor).** `goBack()` in
   `e2e/fixtures/coach-records.mjs` finds the header's back arrow by `/back/i`; since C2's 37afdc9 its name is translated,
   so in `en-XA` the three `records-client-leave-*` states fail at every width. A `testID` on the arrow (C2's
   `_layout.tsx`, now M2b's) or a match on the role and position would fix it; until then the `records*` sweep in
   `en-XA` fails on the base too.
3. **`money-sell-no-price` at 390 in `english --base`.** A steady 181 px difference in the sell sheet's chip row in
   every `english` run, none when recorded outside it (section 2). For the money-sell flake already with M2a.
4. **A pack asset per language (optional).** If reading a language's full bundle for a peek's formatters is too much
   (DESIGN 1.12), the build could write each language's format pack as its own asset beside the peek bundle
   (`tools/lib/app.mjs`, `loaders.*`), and `peekPack()` would read that instead.
5. **The sweep's hang.** The ar-XB train sweep hung once with no screen recorded for 30 minutes (section 2), as C3's
   English diff did; M2a's per-screen time limit covers it.
6. **Pass 2.** `c4.json`'s 22 screen entries and its no-key entry go together with `m2c.json`'s 23 (For the merge
   step); `m2c.json` is then empty and can be removed with them.

## 7. Left

- Nothing of the spec, except deleting `plainText()`, which waits for the invite sheet (section 6, 1).
- Installed and generated files git ignores are removed (node_modules of apps/coach, apps/client, site, i18n and e2e;
  `e2e/out`, `e2e/.cache`).
