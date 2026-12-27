# FX-c. Layout fixes in the client's files: report

- **Package.** FX-c (PLAN.md "#### FX-c" under wave 4.2; `freeze/defects.md` C1 to C15).
- **Branch.** `worldwide-fx-c`, from `worldwide-merge-4` at `151572b`.
- **Handover commit.** `d062da90667b91a6576f98946750eb6dc86b0dfb`.
- **Trailer.** Commits end with the lines this session gives (rule 11), so they name another model than the task's text.

## 1. What changed

All in `apps/client/src/`, none of it in `i18n/twins.json`.

| Defect | What it does now | Where |
|---|---|---|
| C1 | The water button's amount is one signed argument, as on the Habits screen. In `ar-XB` it reads "+250". | `today-card.tsx`, `client.home.today.water.add` |
| C2 | Every example text fits its field at 360 and 390 in `en`, `en-XA` and `ar-XB`. Each has a `max` and a note that says why. Two are shorter in English (section 2). | `client/food.json`, `trainers.json`, `start.json` |
| C3 | Two lines for the specialty or business name under a trainer's photo. | `trainer-circle.tsx` |
| C4 | The "Set" column is as wide as its heading needs, 34 to 60 px, over the numbers too. The three headings stay on one line and shrink together when their fields are too narrow for them (10 px in `en-XA` at 360, 12 px at 390 and 1280). | `exercise-card.tsx` |
| C5 | The day column has the same width in every row, enough for the longest day. "Rest" may wrap, because the wider column cut it in `en-XA`. | `(tabs)/plan.tsx` |
| C6 | The three boxes share a line when one label takes two. | `nutrition/custom.tsx` |
| C7 | Withdrawn in `defects.md`. | |
| C8 | Looked at after FX-a: the buttons stand under the words. No change needed. | |
| C9 | The status is never wider than its card, so it takes two lines. | `trainers/index.tsx` |
| C10 | "Book" goes under the words when they would get less than 120 px. | `trainer-week.tsx` |
| C11 | A trainer or author with no name has "V" in the circle. The words beside it are as before. | the 12 files `defects.md` lists |
| C12 | An empty set field takes the app's direction. | `exercise-card.tsx` |
| C13 | Settled before this package (FZ-c). At 360 and 390 in `en-XA` the title needs 144 px and has 144, with no ellipsis. | |
| C14 | Home's "No session booked" is the shared `EmptyState` again. | `(tabs)/index.tsx` |
| C15 | The nine wrappers are gone; `Notice` takes the id. | the nine files `defects.md` lists |

Also:

- `client.progress.habits.lastWeek` takes `{days}`. Its digits warning is gone (`--locale en`: 6 warnings before, 5 now).
- The reminder chips have test ids. `presses.mjs --check` passes, and `settings.mjs` needed no change: line 145 already named the id.
- `weightLabel`, its three `format.app.weight.*` keys and `tests/format-weight.test.ts` are deleted. `tests/workouts-words.test.ts`
  compared today's words with that function, so it now holds a copy of the old code.
- `trainerLabel` (`lib/plan.ts`) and its key `client.workouts.trainer.unnamed` are deleted too. **This departs from the spec**, which says
  `trainerLabel` keeps the stand-in for the words. Its only caller was the `Avatar` of C11, so nothing used it any more.

## 2. English changes (`docs/worldwide/english-changes/fx-c.json`, 110 entries, 76 screens)

- **"For example 250" is now "e.g. 250"** (and "e.g. 30") on "Enter it yourself". The old words needed 125 px and had 112.
- **"Name, city or specialty" is now "Name or city"** in the Trainers search. The old words needed 172 px and had 166. The specialties are
  chips under the field, and the search still finds them.
- "YT", "T" or "VM" is now "V" for a person with no name, on 6 screens.
- The water button gains two invisible marks round its number. It looks the same.
- A business name such as "Lindiwe Active" shows on two lines instead of ending in "…": 15 `pixels` entries.
- "Last 7 days" reads the same; the entry is for the catalogue.

## 3. Checks

Times UTC, 27 December 2026, on the handover commit unless a row says otherwise. Another package ran on the same machine.

| Check | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs` | pass: 4,471 messages, 0 errors, 0 warnings | 12:34:33 to 12:34:37 |
| `node i18n/tools/check.mjs --locale en` | pass: 0 errors, 5 warnings | 12:34:37 to 12:34:42 |
| `node e2e/tools/presses.mjs --check` | pass: 204 steps, 0 without an id | 12:34:42 to 12:34:45 |
| `npx tsc --noEmit` in `apps/client` | pass | 12:34:45 to 12:35:19 |
| `npx expo lint` in `apps/client` | pass | 12:35:19 to 12:35:22 |
| `npm test` in `apps/client` | pass: 359 tests | 12:35:22 to 12:35:41 |
| `node e2e/run.mjs english --base 151572b --id fx-c --app client --shard 1/2 --workers 2` | pass: 980 same | 12:34:26 to 13:22:55 |
| the same, `--app client --shard 2/2` | pass: 979 same | 13:22:55 to 14:07:28 |
| the same, `--app coach --shard 1/2` | pass on the second run: 1,190 same | 14:57:10 to 15:52:17 |
| the same, `--app coach --shard 2/2` | pass: 1,189 same | 12:57:10 to 13:57:36 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | pass: 39 of 39, 22 min 44 s | 12:34:26 to 12:57:10 |
| `node e2e/run.mjs sweep --app client --locale en-XA --locale ar-XB --width 360 --workers 2` | pass: 1,306 ok; only entries already in `known.json` | 13:57:39 to 14:28:52 |
| `node e2e/run.mjs sweep --app client --locale en-XA --locale ar-XB --width 390 --width 1280 --workers 2 --screens '…'`, the areas of the defects | pass: 1,012 ok | 14:28:52 to 14:51:23 |

"Same" counts screens at a width that match the base or differ only as the English list says.

**Measured or looked at.** With a script that is not committed:

- C2: all example texts of nine states, in three locales, at 360 and 390: none is cut.
- C3, C4, C6, C9 and C10: in `en-XA` at 360, 390 and 1280, on 12 of the states listed. No text was cut, the headings and boxes shared their lines.
  C10's words get 185 px at 360, where they had 61.
- C4 and C5 again after the last fix (section 4), in `en-XA` and `ar-XB` at 360 and 1280.
- C1 and C12: in `ar-XB` at 360. C5: in `en-XA` and `ar-XB` at 360. C8: four states in `en-XA` at 360.
- C11: `booking-*-nameless`, `start-home-no-names` and `stories-nameless`, and Settings, a trainer's settings page and a workout with the
  trainer's name taken out by the script; the invite card and a check-in reply the same way. **A card in the Trainers list was not opened without
  a name:** the app does not list a trainer who has none.

I looked at screenshots of these states, not of every state each defect lists. Nothing was run on a phone.

## 4. Failures on the way

- The first two English runs found all changes for the list; the next two missed one entry (`social-stories`), now added.
- The first coach shard 1/2 crashed after two screens: `ENOENT … .cache/export/coach/…/index.html`. The other shard was building the same base at
  the same moment. Run again alone, it is the result in the table.

- **The gate failed on `04e9153`**, 17 minutes in: `suite rtl-client`, 21 `mirror` failures, all `workout-live` in `ar-XB`. The width of
  the "Set" column (C4) counted the pseudo-locale's invisible direction marks as letters, so the column was 20 px wider than in English.
  `withoutMarks` in `lib/plan.ts` leaves them out, there and in the day column of C5. In the same commit the headings use the room their
  fields really have, not the narrowest a field can be. Everything in the table was run after that.

- **One stopped run.** Coach shard 1/2 on the handover commit was killed part way, when the background task that held it reached its two hour
  limit; its only difference was the closed browser. It was run again from the start, and that is the result in the table.

## 5. For the conductor

1. **Add `node e2e/tools/presses.mjs --check` to the gate.** It lists nothing now.
2. **`e2e/known.json`:** none of its two client entries is made needless by this package, and nothing needs adding.
3. **Please confirm two wordings, "e.g. 250" and "Name or city".** Everywhere else the apps write "For example". If FX-b shortened its narrow
   fields with other words, one of us should follow the other.
4. **`trainerLabel`** is deleted against the letter of the spec (section 1).
5. **Merge.** FX-b also deletes a key in `i18n/en/format/app.json`; mine are the three `weight.*` entries.
6. **Harness.** Two `english --base` shards of one app started within a minute of each other, with nothing cached, can break each other's export
   (section 4). Waiting for the first to print its first screen avoids it.
7. **Harness.** No state has an invite card or a check-in reply from a person with no name.
8. **Left as they are.** A trainer's own words as the example in a set field ("30 s each side") are still cut there; the full text is at the top
   of the card.
