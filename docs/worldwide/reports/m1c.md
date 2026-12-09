# M1c. Train 1 merge follow-up, the raises test's later package: report

- **Package.** M1c, added at the Train 1 train gate (docs/worldwide/PLAN.md, Train 1, "#### M1c."; `TRAINS.md`,
  Train 1, "Train gate", as of `ff92c15`).
- **Branch.** `worldwide-m1c`, from `ff92c1592aa66cd1c6fd6ab92e08e63ad29d9133` ("Release C log: Train 1 merge step and
  gate; M1c for the raises test", the commit that adds M1c's section; its parent `9b2c90c` is the merge step's
  writes). One commit, `727cd2d` (the test). This report is committed alone after it. Nothing force-pushed, no history
  rewritten.
- **Handover commit (the checks passed on it).** `727cd2d904de20e4e59c688505bd725d5aa36cfb`.
- **Files.** `git diff --stat ff92c15 727cd2d` lists one file, `i18n/tests/raises-check.test.mjs` (8 lines in, 6 out),
  besides this report. No tool, migration, catalogue or generated file changed.

## What changed

In `i18n/tests/raises-check.test.mjs`, the test "the repository with a later Release C migration of hinted refusals:
--check-map passes with them pending" and its comment (lines 197-238 on the base, 197-240 now), nothing else:

- The later migration (`29991231000000_later_package.sql`, written into a copy of the repository in a temporary
  folder) now creates `public.later_package_check(p_device uuid, p_formats jsonb)`, a function no migration has,
  instead of replacing `public.set_push_device_formats`. Its body is the same, so it raises the same two hinted
  refusals: "Not signed in" with `vt:errors.server.generic`, and "Those formats aren't valid." with the new key
  `vt:errors.server.push.formatsInvalid` (still on line 6 of that migration).
- The two `pending` assertions name the new function: `errors.server.generic: its note adds
  public.later_package_check` and `errors.server.push.formatsInvalid: a new key, "Those formats aren’t valid."
  (supabase/migrations/29991231000000_later_package.sql:6 public.later_package_check)`.
- The comment above the test names the function, and says why it must be one no migration has: this test used to
  replace V1's `set_push_device_formats`, and a replacement drops the function from the notes of the keys it no longer
  raises.
- Everything else the test checks is as it was: `checkReleaseC` passes on the later migrations; `checkMap` has no
  problem, the later migration is the newest of `newer`, and both refusals are pending; the conductor's `--write`
  (`build`) has no problem, leaves `i18n/data/error-map.json` byte for byte as committed, gives
  `push.formatsInvalid` the English "Those formats aren’t valid.", and `checkMap` afterwards reports no problem,
  nothing pending and no newer migration. The assertions stay `includes` (not an exact list), as before, so the test
  holds on a package branch whose own new migration adds pending entries of its own.

### Why it failed, and that it is fixed

- V1 created `public.set_push_device_formats(uuid, jsonb)` for real (`supabase/migrations/
  20261203110000_release_c_push_calendar.sql:72-110`); it raises `generic` and `appSentSomethingUnexpected`. The
  merge step's `raises.mjs --write` (`9b2c90c`) named it in both keys' notes. The test's later migration replaced that
  function (same name and argument types) with a body that raises `generic` and `push.formatsInvalid`, so against the
  committed notes `checkMap` reported `errors.server.appSentSomethingUnexpected: its note drops
  public.set_push_device_formats`, and `generic`'s note no longer changed at all (the function was already in it).
- On the base, the assertion that fails is the first `pending` one (line 226 on the base:
  `r.pending.includes('errors.server.generic: its note adds public.set_push_device_formats')`), not `r.problems`
  being empty: `r.problems` was empty, and `pending` held the "drops" line and the new key. PLAN's spec says the
  `r.problems` assertion fails; the observed failure is the one just named, with the same cause (see Readings).
- With a function no migration has, `generic`'s note adds it, `appSentSomethingUnexpected` does not change, and the
  test passes.

## Checks

In this container: Node 22.23.4, Playwright's Chromium from `/opt/pw-browsers`, 2 workers at most (another package
shared the 4 CPUs). Times are UTC on 9 December 2026. Each command ran from the repository root. A fresh `npm ci` in
`i18n`, `e2e`, `site` (07:45:39 to 07:45:47), `apps/coach` (07:45:49 to 07:46:08) and `apps/client` (07:46:12 to
07:46:32) came before the full test run and the gate.

| Command | Result | Time (UTC) |
|---|---|---|
| `node --test i18n/tests/raises-check.test.mjs`, with the file as it is on `ff92c15` (put in the tree with `git checkout ff92c15 -- i18n/tests/raises-check.test.mjs`; the rest of the tree is the base's, since M1c changes nothing else; the handover's file put back after) | fails, as the spec expects: exit 1, 10 tests, 9 pass, 1 fail: test 10 (`:200`), at the assertion on `:226`, with `pending` holding `errors.server.appSentSomethingUnexpected: its note drops public.set_push_device_formats` and the new key. The same result at 07:44:45, with the base's file copied in beside the test | 08:06:28 |
| `node --test i18n/tests/raises-check.test.mjs` on `727cd2d` | pass: exit 0, 10 tests, 10 pass | 07:44:48 and 08:06:31 |
| `node --test 'i18n/tests/**/*.test.*'` | pass: exit 0, 457 tests, 457 pass. A first run at 07:44:49, before the installs, failed only `eslint-rules.test.cjs` ("the scanner and ESLint"), which needs the apps' `node_modules` | 07:46:34 to 07:47:11 |
| `node i18n/tools/raises.mjs --check` | pass: exit 0, "6 people-facing raises in 3 migrations from Release C on, each with a vt: hint" | 07:45:24 and 08:06:32 |
| `node i18n/tools/raises.mjs --check-map` | pass: exit 0, "both files are what the migrations make; 454 lookups and renderings agree with the database's sentences", nothing pending | 07:45:24 and 08:06:32 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | pass: exit 0, "Commit 727cd2d904de on worldwide-m1c", "Gate passed in 18 min 49 s": 39 checks ok, none skipped or not run. Among them: i18n tests 457 pass (the changed test included); `raises.mjs --check` and `--check-map` ok; `cldr.mjs --check` ok; coach `npm test` 327 and client 279 pass; lint and `tsc` pass in both apps; `scripts/tests` 36 (35 pass, 1 skipped); the legal tests 41; site 125; the function tests 82; `supabase/tests/run.mjs` ok; `e2e/tests` 107 (106 pass, 1 skipped); `contract.mjs` ok (34 known differences); smoke in both apps and the suites `language`, `rtl`, `rtl-client`, `rtl-coach` and `scripts` in `en`, `en-XA` and `ar-XB`; coverage ok | 07:47:16 to 08:06:05 |

## Readings where the spec could be read more than one way

- **Which assertion fails on the base.** The spec says the assertion that `r.problems` is empty fails. On `ff92c15`
  it is the next one, `r.pending.includes('errors.server.generic: its note adds public.set_push_device_formats')`
  (line 226), with `pending` holding `errors.server.appSentSomethingUnexpected: its note drops
  public.set_push_device_formats` and the new key: `checkMap` treats a function leaving a key's note as pending, not
  as a problem (`i18n/tools/raises.mjs:1363-1368`). The cause and the fix are the ones the spec gives; `TRAINS.md`'s
  "Train gate" entry quotes the same "drops" line.
- **"The same two hinted refusals".** Read as the same raises, word for word: the generic key's "Not signed in" and
  the new key `push.formatsInvalid` with "Those formats aren't valid.". So the function keeps the arguments the body
  reads (`p_device uuid, p_formats jsonb`), the line numbers in the migration stay, and the test still covers a new
  key nested under `errors.server.push`.
- **The function's name.** The spec's example, `public.later_package_check`; nothing in `supabase/migrations` has it.

## English changes

None. No user-visible text moved or changed; M1c owns no screen and no catalogue, and writes no
`english-changes/m1c.json`.

## Anything left

Nothing.

## For the conductor

- `727cd2d` merges into `worldwide-merge-1` with no conflict expected: no other package changes
  `i18n/tests/raises-check.test.mjs` in Train 1.
- The test fails the same way again if a later migration ever creates `public.later_package_check`, or gives
  `errors.server.push.formatsInvalid` other English; it then needs another unused name or key.
