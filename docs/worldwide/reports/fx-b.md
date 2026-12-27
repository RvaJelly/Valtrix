# FX-b. Layout fixes in the coach's files: report

- **Package.** FX-b (PLAN.md "#### FX-b" under wave 4.2; `freeze/defects.md` B1 to B14).
- **Branch.** `worldwide-fx-b`, from `151572b`.
- **Handover commit.** `b6d056c010f97084c264f5ba9d9a2bce09a80ac0`, after the fix round (section 5). The first review read `2d26c7b`.
- **Trailer.** Commits end with the lines this session gives (rule 11), so they name another model than the task's text.

## 1. What changed

All in `apps/coach/src/`; no file of `i18n/twins.json`.

| Item | What it does now | Where |
|---|---|---|
| B1 | A video's buttons stand on a row of their own under its name. | `workout-video.tsx` |
| B2 | FX-a's row already puts the button under the words when they need the width. An amount over the button now starts at the same edge as the button there. | `row-action.tsx` |
| B3 | The phone-style title "Requests" shrinks and may take two lines; "Updates" keeps its width. Web only, below the wide layout. | `requests.tsx` |
| B4 | No cap on the week summary or on Home's names to mark. | `(tabs)/calendar.tsx`, `(tabs)/index.tsx` |
| B5 | Five shortcuts in a row while every label fits whole, else three and two. | `(tabs)/index.tsx` |
| B6, B14 | Looked at after FX-a: nothing to change. | |
| B7 | The plan's number fields share a line at the foot. | `client-nutrition.tsx` |
| B8 | Every example has a `max` and a note that says why. Three got shorter English (section 2). "Check a food" has a medium Search button, which goes under the field in a longer language; a meal's bin sits 8 px nearer the edge. | `i18n/en/coach/*`, `nutrition/check.tsx`, `client-nutrition.tsx` |
| B9 | The emergency number's spaces are no-break spaces and the title has no cap. | `clients/[id]/health.tsx` |
| B11 | `Avatar` gets `null` for someone with no name. | `request-rows`, `person-sheet`, `requests`, `session-form`, `stories/[author]`, `settings/index`, `earnings` |
| B12 | Back to `EmptyState compact`, `PageHeader`, `subtitle` with `subtitleLines={0}`; the four `max` 18 of Home's stats are gone. Two rows are left (section 4, 1). | the files B12 names |
| B13 | `Notice` takes the `testID`; the wrappers are gone. | the files B13 names |
| "Until" | At the row's end beside the word; from the start edge once the row puts it under the word. Only taking the alignment out fails `suite rtl-coach`, which wants it at the end beside the word. | `session-form.tsx` |
| `coach.money.prices.ownSpoken` | A `cost` argument: `free` says "{name}, Free", anything else "{price} a session". No harness state has a free price of a client's own, so no recorded screen shows it; `tests/money-words.test.ts` covers both. | `prices.tsx`, `money.json` |

The eight unused keys are deleted with their functions and tests: `coach.money.owed.items` and `.since`,
`coach.programs.weeks` and `.daysPerWeek`, `coach.records.plan.everyDay` and `.dayList.separator`,
`coach.start.plan.trialLeft`, `format.app.hours.closedEveryDay`. None was in the glossary.

Beyond the list: the booking place's example and the meals' two long examples got a `max` too (the same fault as B8).

## 2. English changes (`docs/worldwide/english-changes/fx-b.json`, 97 entries: 96 on 75 coach screens, one with no screen)

- **Three examples are shorter** (B8): "For example: Strong Start" (was "Strong Start Training"), "For example: lose 5 kg"
  (was "… by summer"), "For example: Rest two minutes" (was "… between sets"). 19 screens.
- **"V" in the round picture** in place of "S" or "VM" (B11). 20 screens.
- **No-break spaces in the emergency number** (B9). 7 screens; at 360 its line can break in another place.
- **Pixels only**, 29 screens: Home at 360 where "Gugu Mkhize and Hlengiwe Dube" ended in "…" and now takes two lines
  (B4), "Check a food" (B8), the workout's videos (B1), the nutrition plan's bins (B7, B8).
- **A free price of a client's own, as a screen reader says it**: "{name}, Free" (was "{name}, Free a session"). No harness
  state shows it, so the entry has no screen, as in `w41.json`.

## 3. Checks

Times UTC, 27 December 2026. All on the handover commit.

| Check | Result | Time |
|---|---|---|
| `node i18n/tools/provenance.mjs --base 151572b --files 'i18n/en/coach/*.json' 'apps/coach/src/**' --changes docs/worldwide/english-changes/fx-b.json` | exit 0: 4 texts, 4 listed, 0 neither | 19:16 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, exit 0 | 16:39-16:59, 19 min 47 s |
| in it: `node i18n/tools/check.mjs`; `--twins`; both apps' `npx tsc --noEmit`, `npx expo lint`, `npm test` | all ok (coach 416 tests) | |
| `node i18n/tools/check.mjs --locale en` | 0 errors, 6 `digits` warnings, none in a coach file | 16:39 |
| `node e2e/run.mjs english --base 151572b --id fx-b --app coach --shard 1/2 --workers 2` | 1,190 same, no DIFF | 16:59-17:58 |
| the same, `--app coach --shard 2/2` | 1,189 same, no DIFF | 17:00-17:58 |
| the same, `--app client --shard 1/2` | 980 same, no DIFF | 17:58-18:41 |
| the same, `--app client --shard 2/2` | 979 same, no DIFF | 17:58-18:41 |
| `node e2e/run.mjs sweep --app coach --locale en-XA --width 360 --workers 2` | passed, 793 screens, known failures only | 18:41-18:59 |
| the same, `--locale ar-XB` | passed, 793 screens, known failures only | 18:59-19:16 |

In coach shard 1/2 the base's own `home` at 390 was not ready in 25 s and was opened once more; it then compared the same.

The measuring and looking below are the first round's; no app code has changed since `2d26c7b`.

I also measured every field and text of the 793 coach states in `en-XA` at 360, on commit `3070791`: every example B8
names fits. I looked at screenshots of the screens each defect names in `en-XA` at 360, not of every state it lists; at
390 and 1280 of Requests, Home, the calendar, the videos and Check a food, among others; B9 in `ar-XB` at 360.

**Failures on the way, fixed.** The gate's first run failed on `suite rtl-coach` ("Until", above). The first English
comparison showed Home's shortcuts a fraction of a pixel off and an empty line under the calendar's week when loading
fails; both draw as before now.

**Not covered.** The full sweeps were at 360 only. Nothing here was run on a phone.

## 4. For the conductor

1. **Two rows of B12 still cap their second line at four:** `components/push-ask.tsx:78` and
   `components/owner/reports.tsx:492`. Both files are in `i18n/twins.json`, so not mine.
2. **Two examples are still cut, in English too:** `coach.programs.workout.details.repsPlaceholder` ("For example 8–10",
   130 px in 85) and `.restPlaceholder` ("For example 90", 116 in 85), at 360 when the field is empty. No harness state
   shows them empty, and B8 does not list them. "8–10" and "90" alone would fit; that is a change of English.
3. **A few rows still draw their second line as a `Text`** with no limit (`visibility.tsx`, `workouts/[id].tsx`,
   `client-overview.tsx`'s price rows). They look right and B12 does not name them.
4. **A free price of a client's own has no harness state** (`ownSpoken`, section 1); a unit test covers its words.
5. **On a phone** please look at: Home's shortcuts at large text, a request's button under its words, and "Until" in a long
   language.

## 5. The fix round

The first review had one blocking finding and one minor. Both were right, and both are fixed in `b6d056c`, which changes no
app code.

- **Blocking: `coach.money.prices.ownSpoken` was not in `fx-b.json`.** `provenance.mjs` exited 1 on it ("1 neither").
  The entry is added, with an empty screen; `provenance.mjs` exits 0.
- **Minor: nothing covered the free branch.** `tests/money-words.test.ts` has a test for both: "Thabo Khoza, Free" and
  "Thabo Khoza, R500 a session".
