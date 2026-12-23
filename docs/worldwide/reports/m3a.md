# M3a. Train 3 merge follow-ups: the base fake and fixture, the contract, the harness and the English tool: report

- **Package.** M3a, Train 3 (docs/worldwide/PLAN.md "#### M3a.", "Rules for every package"; `TRAINS.md` as of `6f40aa1`:
  "Notes for Train 3", "Sent to M3a and M3b", "Follow-ups" and "Notes on the procedure (Train 3)").
- **Branch.** `worldwide-m3a`, from the train base `6f40aa1`, in two sessions on 23 December 2026 (from about 02:00 UTC;
  a container restart at 03:17 ended the first, and the second continued from its last pushed commit `6001210`).
  Commits: `c48f559` (the base fake and fixture, 17 KNOWN rows gone), `aa32e14` (the no-name waiting row, last time,
  whole-line entries), `d0f3b85` (the export guard), `5bf9a8f` (settled sheets, the same pixels every run), `6001210`
  (`m3a.json`), `81a5c40` (`calendar-book-blocked` settled: the handover). This report is committed alone after it.
  Nothing force-pushed, no history rewritten.
- **Handover commit.** `81a5c4080d842ae01618efae4787748d889e9797`. It differs from `6001210` only in the act steps of one
  coach state (`calendar.mjs`). Section 2 says which commit each check ran on.
- **Files.** 17, all on M3a's Owns list: `e2e/fixtures/base.mjs`, `e2e/fixtures/base/functions.mjs`,
  `e2e/fixtures/client-booking.mjs`, `e2e/fixtures/client-workouts.mjs`, `e2e/lib/{browser,english,export,harness}.mjs`,
  `e2e/screens/client/{booking,workouts}.mjs`, `e2e/screens/coach/calendar.mjs`, `e2e/tools/contract.mjs`, four new
  tests in `e2e/tests` (`english-flaky`, `english-lines`, `export-guard`, `settled`) and
  `docs/worldwide/english-changes/m3a.json`. No app file, catalogue, `known.json`, `e2e/checks` or K5 file changed; both
  apps' builds have the base's hash (coach `09f8528d212c0980`, client `4e15420ac2cf45f7`).

## 1. What changed

- **Exercises rows.** `video_path` is null (no video), not `''`. The fake's `copy_program` and `copy_workout` give the
  copies new ids, as the database does.
- **The nutrition plan.** `meals` is `[]`, which `valid_plan_meals()` accepts, not `{}`.
- **`finish_workout`** answers `ticked`, and ticks the plan workout off, by the database's rule (the person's own plan
  item, a day within a day of today).
- **`book_slot`** answers `{ kind, session_id | request_id, starts_at }`. It also compared the mode with `'instant'`, a
  value the database does not have; it now compares with `'auto'`.
- **`accept_trainer_invite`** refuses an invite for another email with 22023, joins every waiting invite of that trainer
  for the person's confirmed email, and answers their number (0 for one that is already theirs).
- **`cancel_my_session`** refuses as the database does: no booking rules ("Message Johan to cancel."), too late, already
  marked, or not theirs. The booking states that cancel still reach their screens: the `booking*` sweep and the English
  diff pass, with no entry needed.
- **KNOWN.** The 17 rows are gone; 10 known differences stay (27 before), for the reasons `TRAINS.md` records.
- **The no-name waiting row.** `noRequests` is gone. `booking-book-nameless-requested` and `booking-plan-nameless` draw
  "With your trainer · asked 50 min ago". `m3a.json` lists what this package's base shows; M3b changes the row's title.
- **The last-time line.** New state `workouts-live-last-time` draws it in each of its shapes: weights and reps, a weight
  alone, reps alone, a set just done. The fake's `my_last_sets` never matched, because it answered with the name as
  asked while the database answers in lower case. It is corrected, so five existing live states show last time too
  (section 3).
- **Press fallbacks.** I listed the 176 `press`, `type`, `fill` and `expectShown` calls with a test id in K1's to K4's
  harness files (`settings` left out). **None needs a fix, and no app file changed.** 143 ids stand in the app as
  written. The other 33 are built from a prefix or a template: `plan-when-`, `history-view-`, `picker-`, `book-length-`,
  `specialty-`, `measure-chip-` (the Chips row and the segmented control), `habit-day-prev` (`day-switcher.tsx`),
  `exercise-info-`, `book-day-`, `book-time-`, `week-day-`, `food-add-`, `weight-remove-`, `photo-slot-`. The English
  fallbacks stay as the helpers' second choice. `pressText` in `food.mjs` presses fixture food names, not app words.
- **Whole-line matches.** An entry with `"lines": true` replaces only whole lines, one or several (`replaceLines`).
- **Coach pixel flakes.** The cause: Chromium draws text under the leftover `translateY(0px)` of a settled sheet half a
  pixel up or down from run to run when the sheet rests at a fractional height. `snapTransforms` takes such identity
  transforms off before a recording (never one that moves something or holds a fixed element). `waitReady` also waits
  for an open sheet to stop moving, 3 s at most. Before, 5 of 42 `--twice` screens failed; after, none of 45.
- **`calendar-book-blocked` at 390** (4,362 px), found by the full English run: 12:00 was pressed before the start-time
  row had settled, and the row came to rest in three places (60, 18 and 2 of 80 recordings). The state now waits first:
  80 of 80 alike.
- **A second recording.** A screen whose *only* difference is pixels is recorded once more on both builds and passes,
  logged as `flaky`, when a recording of one matches a recording of the other. A difference in words never passes this
  way.
- **Time-outs.** A page call is given up after 10 s, and `english` opens a screen that ran out of time once more.
- **The export guard (optional, done).** The export refuses to start while `npm run i18n` of the same app runs in this
  checkout, and drops a build whose generated catalogue changed under Metro.
- **The app lock (optional, not done).** It needs a hook in `lib/biometrics.web.ts`: `confirmIdentity` answers true there,
  which unlocks at once. As the spec says, it waits for K5 (M3c).

## 2. Checks

Times are UTC, 23 December 2026. Runs used `--workers 2` with another package running beside (load about 7 to 9).

**On the handover `81a5c40`, tree clean:**

| Check | Result | Time |
| --- | --- | --- |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, all 39 checks | 08:21 to 08:41 |
| in it: `node e2e/tools/contract.mjs` | passed, 10 known differences, nothing new | 18 s |
| in it: `node --test 'e2e/tests/**/*.test.mjs'` | 125 pass, 1 skipped, 0 fail | 55 s |
| in it, both apps: `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test` | passed, lint 0 errors | |
| in it: `check.mjs`, `check.mjs --twins`, `literals.mjs --check` | passed | |
| `node e2e/run.mjs sweep --app coach --screens 'calendar-book*' --locale en,en-XA,ar-XB` | 324 ok | 07:51 to 08:01 |
| the same with `--locale en --twice` | 108 ok, no difference | 08:01 to 08:08 |
| `node e2e/run.mjs english --id m3a --base 6f40aa1 --app coach --screens 'calendar*'` | 231 the same, none flaky | 08:08 to 08:21 |

**On earlier commits.** From `6001210` to the handover only `calendar-book-blocked`'s act changed, and the rows above cover
that state. The `booking*` sweep ran on `5bf9a8f` or `6001210` (these differ only in `m3a.json`, which a sweep does not
read); the rest ran on `6001210`.

| Check | Result | Time |
| --- | --- | --- |
| `node e2e/run.mjs sweep --app client --screens 'booking*' --locale en,en-XA,ar-XB` | 954 screens, passed | 02:52 to 03:16 |
| `… --app client --screens 'workout*,plan*' --locale en,en-XA,ar-XB` | 549 ok | 03:26 to 03:40 |
| `… --app client --screens 'food*,nutrition*,notify-food*' --locale en` | 156 ok | 03:40 to 03:43 |
| `… --app coach --screens 'programs*,templates*,workouts*' --locale en` | 222 ok | 03:43 to 03:51 |
| `… --app coach --screens 'money*,calendar*' --locale en --twice` | 519 ok, no difference | 03:51 to 04:19 |
| `node e2e/run.mjs english --id m3a --base 6f40aa1 --app client` | 1,771 of 1,773 the same; `workout-live` at 360 and 1280 differed, the same on a rerun | in two parts, below |
| `… --app coach` | 2,375 of 2,376 the same, one of them (`calendar-book-blocked` 390) on a second recording; `social-share-failed` at 390 differed, the same on a rerun | 05:19 to 07:22; rerun 07:46 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, 39 checks | 07:22 to 07:44 |

- **The client English run is in two parts, not one run.** The restart cut the first off (02:47 to 03:17). The 202 states
  it had found the same at all three widths were kept (606 screens); the other 389 states ran with `--screens` from 04:19
  to 05:19 (1,165 of 1,167 the same). `workout-live` was rerun at 07:46.
- **Neither full English run exited 0 by itself**; the differing screens passed only when rerun, on a less loaded machine.
- `social-comments-report` at 1280 and `legal-signup-read-again` at 390, named in the spec, were the same in the runs.
- The `start*,home*` sweep was not run: the spec asks for it only with the app lock state.

### The two screens that differed in the full English runs

Neither comes from this package. Both apps' builds are byte for byte the base's, and both screens passed on a rerun.

- **`workout-live` (360 and 1280): the stopwatch reads 00:18 or 00:19.** An old flake that M3a's readiness change did not
  cause. The route state opens `/workouts/live` with nothing in progress, so the workout starts when the page happens to
  have loaded. M3b's run, without M3a's harness, shows it in both directions (360: 00:19 to 00:18; 1280: 00:18 to
  00:19), and `waitReady` waits no longer than before when no sheet is open. On this one build, 14 recordings at 390 gave
  00:18 eleven times and 00:19 three times. K2's fix covered its own `workouts-live*` states, not this one, which is in
  `routes.mjs`, the conductor's. The fix is in section 4. The earlier session's log also held 272 DIFFs that were only
  the browser closing at the restart.
- **`social-share-failed` at 390: the reel's spinner recorded in place of "Turn sound on".** The same flake is in earlier
  logs of the train on `social-comments-reported` and `social-comments-delete`, in both directions. It did not come back
  in 48 more recordings (this state and `social-comments-reported`), so its cause is **not found and it is not fixed**.

## 3. English changes

`m3a.json` has 49 `change` entries on seven client screens. No English wording in the apps changes: the fake now
answers what the database would.

- `booking-book-nameless-requested`, `booking-plan-nameless`: the waiting row (four entries, whole-line).
- `workouts-live`, `-info`, `-finish`, `-finish-none`, `-phone-copy`: "First time: today sets your baseline." becomes
  "Last time (13 Nov): …", and the first sets are filled in from last time.

No coach screen changes.

## 4. For the conductor

- **`e2e/screens/client/routes.mjs:75` (`workout-live`)** can fail any English run or snapshot comparison under load. Add
  `act: (page) => startedAtSetTime(page)` (from `fixtures/client-workouts.mjs`). Tried from a scratch script: 00:12 in 14
  of 14 recordings. The snapshot then reads 00:12.
- **Snapshots** (`e2e/snapshots/en/client`) of the seven screens in section 3 change, and `workouts-live-last-time` is new.
- **M3b's waiting-row title** changes the same two booking screens as `m3a.json`: reconcile the entries at pass 2.
- **M3c**: the app lock state, with a hook in `lib/biometrics.web.ts`.
- **The reel spinner** (section 2) is open. A recording whose `ready` is false could be opened once more, as a timed-out
  one is now; untested, because the flake did not come back.
- Train 4 FX-a's rounding of the sheet's position is still wanted for phones; the harness no longer depends on it.

## 5. Left

The app lock state (M3c) and the reel spinner flake, both above.
