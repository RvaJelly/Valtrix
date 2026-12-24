# M4b. Before the waves: the harness and the tools of the freeze: report

- **Package.** M4b (docs/worldwide/PLAN.md "#### M4b." under "## Train 4.", "Rules for every package"; TRAINS.md at
  215aca9: "## Train 4", its "Notes for Train 4" and "Sent to M4a and M4b", and Train 3's "Follow-ups" for Train 4).
- **Branch.** `worldwide-m4b`, from `worldwide` at `215aca9`.
- **Handover commit.** `c27ebaab5ef88539da7464e901ba47c4f8748504` (after the review; the reviewed one was
  `5886da20d0d766fa53081f6a04fb9d3b5642d03a`). Section 6 has the review's fixes.
- **Files.** All on M4b's Owns list. No app screen, message, catalogue, `i18n/core/**` or `e2e/known.json` change.

## 1. What changed

1. **The shape check** (`i18n/tools/lib/checks.mjs`, `checkEnglishChanges`). `check.mjs` reads every
   `docs/worldwide/english-changes/*.json`: a list of objects; `app`, `screen`, `key`, `why`, `kind` strings; `kind` one
   of change, pixels, assembled, blank; `before` and `after` strings (a `pixels` or `blank` entry may leave them out,
   but not give another type); `lines` true or false when present. An error names the file and the index, from 0:
   `error [english-changes] docs/worldwide/english-changes/k5.json [1]: "after" is an object, not a string (key)`.
   All 9,915 entries of today's 35 files pass. `provenance.mjs` (exit 2) and `english.mjs` stop on a `before` or
   `after` that is not a string, naming the same, where they skipped it.
2. **Two blank builds** (`e2e/lib/english.mjs`). A screen blank on both builds and not listed `blank` fails as
   `english-blank`. When the first five recordings of one build are all blank (screens listed `blank` do not count for
   the base), the run stops, fails as `english-crashed`, and says which build, its page error and what to look at.
3. **A recording that is not ready** is opened once more, with a line in the log (`again coach reel 390, the base: not
   ready after … ms, opened once more: ready`).
4. **The reel's spinner: cause found and fixed** (M3a's report 4 and 5, open since Train 3). `ready` was true in those
   recordings, so item 3 alone would not have caught them. This package's first full client run showed it again
   (`social-comments-failed` at 390: "Turn sound on" became a progress bar). A reel's video loops; on the web each loop
   seeks to the start, the browser fires `waiting`, expo-video's player answers `loading` and `reel-view.tsx` draws its
   spinner until `canplay`. In 40 s the page did this 20 times, once for each loop of the 2 s test clip, on the video's
   own clock, which the harness's paused clock does not stop. Now `record.mjs` watches for a spinner in view while it
   takes the text, the accessibility tree and the screenshot, and `sweep.mjs` records again (up to 5 times) when one
   blinked; one there every time makes the screen not ready. Measured on 16 screens
   and widths with a reel: 5 of 192 recordings were hit.
5. **Press fallbacks** (`node e2e/tools/presses.mjs`, `--app`, `--check`, `--verbose`; test
   `e2e/tests/presses.test.mjs`). It reads the harness's and the apps' syntax trees, so ids built from templates,
   `testIDPrefix` and a control's options count as present. The list at the base is in section 4.
6. **The app lock state.** `settings.app-lock` in both settings harness files, over the calendar link page.
   `lib/biometrics.web.ts` (twins) reads the storage key `voltrix.lock.harness` once at the start, only in a test build
   (`EXPO_PUBLIC_I18N_PSEUDO=1`, as `health-connect.web.ts` does); a real web build ignores it. With a kind asked for,
   the unlock answers no, or the screen would open at once. `appLocked()` in `e2e/lib/phone.mjs` sets it. Both
   `tests/settings-keys.test.ts` keep their sentence checks and gain one for this.
7. **The stale base worktree.** `english --base` removes what a stopped run left in `e2e/.cache/base` (folder,
   registration, `git worktree prune`), with a log line. The folder is claimed by process id: the two apps' runs started
   side by side in one checkout no longer share, or remove, each other's base; the second makes its own.

## 2. Checks

On the handover commit `c27ebaa`, with real installs (`npm ci` in both apps, `site`, `i18n` and `e2e`) and two workers.

| Check | Result | Time |
|---|---|---|
| `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, nothing skipped | 17 min 47 s |
| in it: `node --test 'e2e/tests/**/*.test.mjs'` | passed, with the two new tests' cases | 1 min 14 s |
| in it: `node --test 'i18n/tests/**/*.test.*'` | passed, with the planted non-string entry refused | 46 s |
| in it: `node i18n/tools/check.mjs`, `--twins` | passed | 5 s |
| in it: `npx tsc --noEmit`, `npx expo lint`, `npm test`, coach | passed | 18 s, 33 s, 7 s |
| in it: the same, client | passed | 16 s, 26 s, 5 s |
| `node i18n/tools/provenance.mjs --base 215aca9 --files` both apps' `src/lib/biometrics.web.ts` | passed | 4 s |
| `node e2e/run.mjs sweep --app coach --screens 'settings*' --locale en --locale en-XA --locale ar-XB --workers 2` | 630 ok, the lock state's 9 included | 11 min 04 s |
| the same, `--app client` | 405 ok, the lock state's 9 included; only `known:` lines from `known.json` | 6 min 54 s |
| `node e2e/run.mjs english --base 215aca9 --id m4b --app coach --workers 2`, `--shard 1/2` and `2/2` | 2,379 same (1,190 and 1,189), no DIFF, no flaky | 51 min 12 s, 53 min 08 s |
| the same, `--app client` | 1,959 same (980 and 979), no DIFF, no flaky | 40 min 49 s, 38 min 50 s |

The first coach shard started over a base worktree registered by hand with a dead process id beside it, and removed it
with its log line.

The reviewed commit `5886da2` passed the same checks. Before it, both English runs had also run once before the spinner
fix (1, item 4): coach 2,379 same (107 min 57 s); client 1,958
same and one DIFF, the spinner (82 min 51 s). That coach run started with a base worktree left registered by hand, as a
killed run leaves it, and removed it with its log line. Before that, both apps' runs on the lock state were started at
the same moment: the second made its own base worktree, and both passed.

## 3. English changes

No wording changes. `m4b.json` has four whole-line `change` entries, two an app, all on `settings.app-lock`: the base
cannot show the lock in a browser, so its recording there is the page under it. They explain the new state to
`english --base`; FZ-lock can leave them out of ENGLISH-CHANGES.md.

## 4. For the conductor

1. **Press fallbacks at the base: one of 204 steps.** `e2e/screens/client/settings.mjs:145` (`settings.reminder-blocked`)
   presses `reminder-60`, else "1 hour". `ReminderPicker`'s `Chips` (client `components/settings-parts.tsx`) has no
   `testIDPrefix`, so no such id exists. It passes in `en-XA` and `ar-XB` only because the chip's words come from the unit
   formats, which the pseudo-locales take from English; in a real language it finds nothing. The fix is
   `testIDPrefix="reminder-"` there (FX-c); the step's id is right already.
2. **The reel spinner is also in the product.** On the web, a reel shows its spinner for a moment at each loop
   (`components/reel-view.tsx:79`, both apps: `setReady(status === 'readyToPlay')`). Keeping `ready` true once the video
   has played would end it (FX-a, if wanted). The harness no longer depends on it.
3. Consider `node e2e/tools/presses.mjs --check` as a gate step once item 1 is fixed (`scripts/worldwide-gate.mjs` is not
   M4b's).
4. `english --write` adds the snapshots of the two new states at the merge; until then `--train` reports them as new.
5. The coach half of the English diff is 2,379 screens. With another package running it took 108 minutes, close to the
   2-hour limit of a background command: use `--shard 1/2` and `2/2` when the machine is shared.
6. The commits carry this session's own trailer (Claude Opus 5.6), as "Notes for Train 4" allows.

## 5. Left

Nothing of the spec. The steps that carry a hard-coded selector rather than a `testId` argument are not read by
`presses.mjs`; a one-off look at all 101 `data-testid="…"` selectors in the harness found every id in the apps.

## 6. The review's findings

All three were right and are fixed (`465e0d0`, `c27ebaa`; only `e2e/tools`, `e2e/lib/english.mjs` and `e2e/tests` changed).

1. **Blocking: a React key `p${i}` answered for every id that starts with "p".** `presses.mjs` now takes a template as an
   id only where it gives a test id (a `testID` attribute, property, default or variable). No template that the apps do
   use as a test id is lost: those left out are React keys, URLs, storage keys, icon names and the like. The planted app
   now has the key `p${i}` and a `note-${id}` that is no test id, and three steps that must be listed; the old tool lists
   none of them. Rerun on the repository: **the same list, one fallback of 204 steps (`reminder-60`), none unread.** With
   the four `plan-when-past` presses of `booking.mjs` changed to `past-tab-nope`, as the reviewer did, all four are listed.
   A limit stays, now said in the tool's header: `plan-when-nope` still passes in the client, because
   `testIDPrefix="plan-when-"` is a real prefix there and what follows a prefix is not checked.
2. **Minor: the same looseness elsewhere.** The rule above covers every template. A step whose id the apps hold only as a
   string that gives no test id where it stands is counted in the last line and listed by `--verbose` as `loose`; today
   there is none.
3. **Minor: two runs that start over a dead run's `.pid` could both take the base folder.** Reproduced: with four
   processes going through 300 folders in step, several folders were taken by two to four of them. Moving the file away
   first would leave a smaller window (a live file is gone until it is put back), so the removal is now exclusive: only
   the process that makes `<dir>.pid.<dead id>.gone` may remove that id's file, and it reads the file again first. A run
   killed in that instant leaves the marker, and later runs then make a folder of their own. The new test in
   `e2e/tests/english-base.test.mjs` is the reproduction.
