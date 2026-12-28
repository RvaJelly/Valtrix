# FZ-lock. Lock English: report

- **Package.** FZ-lock (PLAN.md "FZ-lock", Train 4, wave 4.3).
- **Branch.** `worldwide-fz-lock`, from 09f1e97.
- **Handover commit.** `6297e6f9455deb66f7384b8e8e0cc38397809e6f`.
- **English changed.** None, so there is no english-changes file for this package.

## 1. What changed

- **The lock.** `node i18n/tools/check.mjs --lock` wrote `i18n/en.lock.json` (4,463 keys), `i18n/en-changes.json` (an
  empty list) and `i18n/groups.json`. From now on a changed English message fails the check until it has an entry in
  `en-changes.json`.
- **Groups.** Six groups of whole files, 434 to 737 messages each. They hold 3,528 messages: a text that is the same in
  several keys counts once, and keys that are not translated don't count.

| Group | Messages | Files |
|---|---:|---|
| g1 | 561 | all of `shared/` |
| g2 | 561 | `coach/`: booking, calendar, clients, exercises, frame, home |
| g3 | 737 | `coach/`: money, nutrition, programs, records |
| g4 | 618 | `coach/`: settings, social, start; `client/`: booking, food, health, home, progress |
| g5 | 617 | `client/`: settings, social, start, trainers, workouts; `format/`, `language/`, `errors/` |
| g6 | 434 | `server/`, `content/`, `legal/`, `native/`, `site/`, `store/` |

- **ESLint.** All six `voltrix/*` rules are at `error` in both apps, and the two `eslint.config.js` are identical. A
  text planted in a trainer app file made `npx expo lint` and `literals.mjs --check` fail; the file is removed.
- **Literals.** `i18n/literals-baseline.json` was at zero already, so it is unchanged. 82 `i18n-ignore` lines remain,
  each with a reason.
- **DECISIONS.md.** The rule of wave 4.1: "couldn’t", never "could not", and always the curly apostrophe. It stands
  beside the "e.g." rule.
- **ENGLISH-CHANGES.md.** 280 changes for Ryan: 177 on 43 screens and pages, 4 in emails, notifications and the stores,
  and 99 under "Texts no screen shows". Section 2 says how it was made.

## 2. How ENGLISH-CHANGES.md was made

The 45 files in `docs/worldwide/english-changes/` hold 11,862 entries, mostly the same text on many screens. I wrote the
280 rows by hand, and a scratch script matched every entry to a row or to a reason to leave it out. None was left over.

| Entries | Where they went |
|---:|---|
| 2,334 | the rows of the list |
| 7,619 | left out: only invisible direction marks changed |
| 789 | left out: the same words (another accessibility layout, or put together in another way) |
| 519 | left out: `pixels` |
| 178 | left out: test-only pages and changed test data (m2a, m3a) |
| 402 | left out as reversed: the weekday in dates (x2, x5, and m4c, which put it back) |
| 21 | left out as reversed: midnight (m2b, m4c), the time range (m3b, m4a), grouped reps (m2b), app-lock states (m4b) |

- A text changed twice is one row, from the first English to today's: "Trainers in" is now "Choose a city".
- I compared each "Now" text with the locked catalogues and `e2e/snapshots/en`, and read the few that the script could
  not match, such as shortened examples.
- A row with several texts counts as one change, so the 95 city names in the time zone list are one.

## 3. Checks

UTC, 28 December 2026. Part 1 ran on 7b4441f. The handover commit adds only `ENGLISH-CHANGES.md` to it, and every other
row ran on the handover commit, except where the table says so.

| Check | Command | Result | Start, time |
|---|---|---|---|
| Catalogues, locked | `node i18n/tools/check.mjs` | pass: 4,463 messages, 0 errors, 0 warnings | 05:16, 3 s |
| English | `node i18n/tools/check.mjs --locale en` | pass: 0 errors, 0 warnings | 05:20 |
| Literals | `node i18n/tools/literals.mjs --check --zero` | pass: 514 files, `i18n-ignore` 82 | 05:20, 1 s |
| Lint, on 7b4441f's content | `npx expo lint --no-cache` in each app | pass, no problem | coach 27 s, client 22 s |
| Gate part 1, on 7b4441f | `node scripts/worldwide-gate.mjs --train --strict --workers 2 --only 1 --only 2 --only 3 --only 4 --only coach-smoke --only client-smoke --only suite-language --only suite-rtl --only suite-rtl-client --only suite-rtl-coach --only suite-scripts --only coverage` | pass, every step ok | 03:25, 18 min 00 s |
| Gate steps 1 to 3 again | `node scripts/worldwide-gate.mjs --train --strict --workers 2 --only 1 --only 2 --only 3` | pass | 05:16, 3 min 31 s |
| English diff, client | `node e2e/run.mjs english --train --app client --workers 2` | pass: 1,959 screens, all the same | 03:44, 39 min 55 s |
| English diff, trainer | `node e2e/run.mjs english --train --app coach --workers 2` | pass: 2,379 screens, all the same | 04:24, 52 min 22 s |
| Sweep, 8 parts | `node scripts/worldwide-gate.mjs --train --strict --workers 2 --shards 8 --only sweep-<i>of8` | pass: 13,014 screens ok | 03:44 to 06:02 |

| Sweep part | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| Screens ok | 1,628 | 1,627 | 1,627 | 1,627 | 1,627 | 1,626 | 1,626 | 1,626 |
| `known:` lines | 18 | 12 | 11 | 19 | 11 | 19 | 14 | 12 |
| Time | 35 min 13 s | 35 min 05 s | 35 min 16 s | 35 min 20 s | 33 min 56 s | 34 min 08 s | 32 min 31 s | 32 min 31 s |

No run had to be repeated, and neither of the two known flakes showed up. At most three long parts ran at once. Node was
22.23.5, where `.nvmrc` says 22.23.4; the gate notes it and passes.

## 4. For the conductor

1. Merge `worldwide-fz-lock`. Ryan's list is `docs/worldwide/ENGLISH-CHANGES.md`.
2. An English change after the merge needs its entry in `i18n/en-changes.json`, and a new row in Ryan's list.
3. The commits carry the trailer of the model that wrote them, Claude Opus 5.6. The task named another model.

## 5. Left

Nothing of the spec.
