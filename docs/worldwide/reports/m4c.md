# M4c. The freeze questions FZ-g decided: report

- **Package.** M4c (PLAN.md "#### M4c." under "### Wave 4.1"; TRAINS.md "## Train 4" at 617f8d6; FZ-g's report 3 and 5).
- **Branch.** `worldwide-m4c`, from `worldwide` at `617f8d6`.
- **Handover commit.** `2b73a9569fac58d29b0368d9859ed6c276767c0e` (after the review's fix round, section 7; the first was
  `abb99babe9ac46c0e89fe0a508348e8b72f45d87`).
- **Files.** The Owns list, and three test files outside it (section 2).

## 1. What changed

1. **Midnight.** On an English 12-hour clock a message's `{d, time}` writes 00:00 as "midnight", and
   `{from, timeRange, to}` writes "midnight – 7:00 am" and "10:00 pm – midnight", with the bytes of the apps'
   `time24()` and `timeRange()`. `createI18n` reads the word from `format.app.time.midnight` and the renderer passes it to
   the formatters, whose `time()` and `timeRange()` take it as a new optional last argument. Calls without it (the
   apps' `lib/format.ts`) give what they gave.
   - The functions' packs hold server messages only, so `i18n/core/index.ts` also holds the word (`MIDNIGHT`), and a test
     keeps it equal to the message. A push for a session at 00:00 to an English 12-hour phone now says "at midnight".
   - A range whose two ends read the same minute shows the time once ("midnight"), as M4a's range does for any time. The
     apps' `timeRange()` shows both ends there. I left that difference as it was.
2. **`dayMonthShortOrYear`** ("8 Jan", "8 Jan 2027" in another year), with `dates.dayMonthShortYear` in every pack. The
   eight `server.push` messages use it, and their notes say when the year shows.
3. **`dayMonthYear`** ("13 October 2026", CLDR `yMMMMd`, always with the year), with `dates.dayMonthYear`. All seven
   `legal/chrome.json` messages and both `shared/notices.json` messages that used `full` use it, the `{day}` a person
   accepted the Terms included (X2 had given it a weekday too). No message uses `full` now.
4. **The packs** were regenerated with `cldr.mjs`. Beyond the new keys, the Chile overlay of `es` and `es-419` is written
   against Bolivia's instead of Argentina's, because the tool picks the smallest overlay. A script read every other
   field of every pack in every region before and after: 21,002,540 reads, 0 differ.
5. **`prune.mjs`** knows `timeRange`. The new test fails without that change.
6. **`shape.mjs`** makes swapped range ends an error (code `args`), inside branches and tags too, so the build shows English.
7. **`glossary.mjs`** reads U+00A0 as a space in the text and the term. It does the same in the translation, or
   "Meld aan" with a no-break space would have been reported as a missing term.
8. **DESIGN.md** 1.3, 1.5 and 1.7 describe the range argument. The date row of 1.3 also names the two styles.
9. **Tests.** New: `midnight.test.mjs`, `glossary-spaces.test.mjs`, and two cases in `time-range.test.mjs`. Both styles are
   compared with Node's Intl in every language and region. `golden.json` gains 58 vectors (803 to 861) from the new
   `append-golden.mjs`: `record-golden.mjs` can no longer run, since F5 rewrote the code it records. The 28 English ones
   are derived from the strings it recorded, not from a fresh run of old code.

## 2. Test files outside the Owns list

Each asserted the English this package was told to change, and no wave 4.1 package owns them:

- `apps/coach/tests/notices-words.test.ts` and `apps/client/tests/notices-words.test.ts`: two expectations each lose the
  weekday.
- `supabase/functions/send-push/localize.test.ts`: four expectations gain ", 2099".

## 3. English changes (`docs/worldwide/english-changes/m4c.json`, 274 entries)

- 26 catalogue entries: the 17 changed messages, the nine shared ones once per app.
- 196 entries on 79 screens: the weekday goes from the version, acceptance, warning and free-access dates. The acceptance
  screen shows its version in capitals, so it has entries of its own.
- 50 entries on `formats-i18n-check` in both apps: this test-build page lists the 58 new vectors. No wording changes.
- No screen in the harness shows a message time at 00:00 on a 12-hour clock, so "midnight" is covered by
  tests, and by two entries without a screen (section 7).

## 4. Checks

On the first handover commit, `abb99ba`, times UTC, 24 and 25 December 2026, with the machine shared with the other packages of the wave.
Node modules were symlinked as the task says, except `site`, which had `npm ci` for the gate.

| Check | Result | Time |
|---|---|---|
| `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, exit 0, no check skipped | 04:28-04:55, 27 min 02 s |
| in it: `node --test 'i18n/tests/**/*.test.*'` | passed | 1 min 18 s |
| in it: `check.mjs`; `--twins` | passed | 5 s |
| in it: `node i18n/tools/cldr.mjs --check` | passed | 52 s |
| in it: `build.mjs --functions` and the functions tests | passed | 11 s |
| in it: `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test`, both apps | passed | 3 min 48 s |
| `node i18n/tools/check.mjs --locale en` | 0 errors, 15 `digits` warnings, as at the base | 04:56 |
| `node i18n/tools/check.mjs --glossary af` | only "this language has no glossary", as expected | 04:56 |
| `node i18n/tools/provenance.mjs --base 617f8d6 --files 'apps/coach/src/lib/*.ts' --changes docs/worldwide/english-changes/m4c.json` | 17 texts, all listed | 04:56 |
| `node e2e/run.mjs english --base 617f8d6 --id m4c --app client --workers 2`, `--shard 1/4` to `4/4` | 1,959 same (490, 490, 490, 489), no DIFF, no flaky | 23:03-01:45: 40 min 47 s, 42 min 41 s, 40 min 57 s, 34 min 09 s |
| the same, `--app coach` | 2,379 same (595, 595, 595, 594), no DIFF, no flaky | 01:45-04:28: 47 min 26 s, 44 min 53 s, 34 min 36 s, 35 min 36 s |

The shards are quarters, not halves, to stay well inside a background command's two hours on the loaded machine. An
earlier partial client run showed the acceptance screen's capitals as differences. I stopped it and added the entries.

## 5. For the conductor

1. Comments that still say "Tuesday 13 October 2026": `apps/*/src/lib/terms.tsx:129-130` (identical files) and
   `site/lib/legal.mjs:40`.
2. DESIGN.md 4.3's table of named styles has no rows for `dayMonthYear` (`yMMMMd`, "9 October 2026") and
   `dayMonthShortOrYear` (`MMMd`, `yMMMd` when not this year, "9 Oct"). That section is not M4c's.
3. X2's and X5's entries for the weekday, and m2b.json's last entry ("midnight" to "12:00 am"), now describe English that
   has changed back: `ENGLISH-CHANGES.md` (FZ-lock) should drop both sides.
4. `e2e/snapshots/en` needs `english --write` at the merge: 79 screens, and `formats-i18n-check` in both apps.
5. `e2e/known.json`: nothing to add.
6. The commits up to the handover carry the trailer the task gave (Claude Fable 5.1), but the agent that made them runs on
   Claude Opus 5.6. Pushed history is not rewritten; the report's commit names the right model.

## 6. Left

Nothing of the spec.

## 7. The review's fix round

One commit after the first report, `2b73a95`. It changes `docs/worldwide/english-changes/m4c.json` only.

| Finding | What became of it |
|---|---|
| Blocking: three test files outside the Owns list (section 2) | Correct, and no code change, as the review says: the tests assert the English this package was told to change, and fail without the edits. **The conductor has to give M4c these lines in TRAINS.md before the merge.** |
| Minor: no entry for midnight | Fixed. Rendering the same messages with the core of 617f8d6 and of this branch confirmed the change. Two entries without a screen: coach `coach.calendar.repeat.every` ("Every Wednesday at 12:00 am" to "… at midnight"), which also says that it reverses `m2b.json`'s last entry, and client `format.app.time.midnight` ("12:00 – 7:00 am" to "midnight – 7:00 am"). Each says it stands for every message of its app with a time or range argument, push texts included (73 messages in all). |
| Minor: DESIGN.md 4.3 has no rows for the two styles | Correct, not changed: M4c owns 1.3, 1.5 and 1.7 only. The rows are in section 5, item 2. |
| Minor: three comments still say "Tuesday" | Correct, not changed: M4c does not own the files. They are in section 5, item 1. |

Checks on `2b73a95`, 25 December 2026, UTC, with the machine shared. Real `npm ci` installs in both apps, `site`, `i18n` and `e2e`.

| Check | Result | Time |
|---|---|---|
| `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, exit 0, no check skipped | 09:06-09:30, 23 min 26 s |
| in it: `node --test 'i18n/tests/**/*.test.*'` | passed | 1 min 02 s |
| in it: `check.mjs`; `--twins` | passed | 4 s |
| in it: `node i18n/tools/cldr.mjs --check` | passed | 45 s |
| in it: `build.mjs --functions` and the functions tests | passed | 11 s |
| in it: `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test`, both apps | passed | 2 min 27 s |
| `node i18n/tools/check.mjs --locale en` | 0 errors, 15 `digits` warnings, as at the base | 09:30 |
| `node i18n/tools/check.mjs --glossary af` | only "this language has no glossary", as expected | 09:30 |
| `node i18n/tools/provenance.mjs --base 617f8d6 --files 'apps/coach/src/lib/*.ts' --changes docs/worldwide/english-changes/m4c.json` | 17 texts, all listed | 09:06 |
| `node e2e/run.mjs english --base 617f8d6 --id m4c --app client --workers 2`, `--shard 1/4` to `4/4` | 1,959 same (490, 490, 490, 489), no DIFF, no flaky | 09:30-11:02: 23 min 18 s, 23 min 03 s, 22 min 55 s, 22 min 09 s |
| the same, `--app coach` | 2,379 same (595, 595, 595, 594), no DIFF, no flaky | 11:02-13:02: 31 min 58 s, 30 min 47 s, 29 min 54 s, 27 min 55 s |

The task asked for a Claude Fable 5.1 trailer on this round's commits. They name Claude Opus 5.6, the model that made them.
