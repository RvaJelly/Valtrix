# FZ-s. Pseudo-locale sweeps: report

- **Package.** FZ-s (PLAN.md "#### FZ-s.", Train 4, wave 4.1).
- **Branch.** `worldwide-fz-s`, from `worldwide` at 617f8d6.
- **Handover commit.** `4e185dd536dc84aa03a88b7dbf2312d7930cd052`, after the review's fixes (section 6). The first was
  `0d4bc735485b710f24c0038754fd5bf5ab8778be`.
- **English change.** None. No code, catalogue, snapshot or `e2e/known.json` change.

## 1. What changed

Two new files, and this report:

- **`docs/worldwide/freeze/defects.md`**: the defects with their states, widths, locale, file and line, under the
  package that owns the file: entries A1 to A15 for FX-a, B1 to B14 for FX-b and C1 to C15 for FX-c. B10 and C7 are
  withdrawn, and A10, B14 and C8 need no change of their own. It also lists what `e2e/known.json` already holds, and
  what looks wrong but is by design.
- **`docs/worldwide/freeze/unused.md`**: the keys that no screen showed. Of 4,477 keys, 3,292 showed; 1,173 are used off
  screen, each with its place; 12 are unused.

## 2. Checks

Machine: 2 workers a job, at most 3 jobs at once. All eight sweep shards ran on 617f8d6. Times are UTC, 24 and 25
December. The last three rows are the fix round's. The sweeps were not run again for it: only `docs/worldwide/` differs
from 617f8d6, so the apps and the harness are the same.

| Command | Result | Time |
|---|---|---|
| `node e2e/run.mjs coverage` | pass: 66 of 66 coach routes, 55 of 55 client routes | under 1 s |
| `node e2e/run.mjs sweep --app client --locale en-XA --shard 1/2 --workers 2` | pass, 980 | 22:18 to 23:02, 45 min |
| the same, `--shard 2/2` | pass, 979 | 22:18 to 23:03, 45 min |
| `node e2e/run.mjs sweep --app coach --locale en-XA --shard 1/2 --workers 2` | pass, 1,190 | 22:18 to 23:14, 57 min |
| the same, `--shard 2/2` | pass, 1,189 | 23:05 to 00:00, 54 min |
| `node e2e/run.mjs sweep --app client --locale ar-XB --shard 1/2 --workers 2` | pass, 980 | 23:05 to 23:47, 42 min |
| the same, `--shard 2/2` | **1 failure**, 978 ok | 23:47 to 00:29, 42 min |
| `node e2e/run.mjs sweep --app client --locale ar-XB --screens social-comments --workers 2` | pass, 3 (the failure, again) | 13 s |
| `node e2e/run.mjs sweep --app coach --locale ar-XB --shard 1/2 --workers 2` | pass, 1,190 | 00:00 to 00:57, 57 min |
| the same, `--shard 2/2` | pass, 1,189 | 00:29 to 01:18, 49 min |
| `node scripts/worldwide-gate.mjs --strict --workers 2`, on 3fb666d | pass, 39 checks | 40 min 09 s |
| `node scripts/worldwide-gate.mjs --only 1 --only 3 --only coverage --workers 2`, on 0d4bc73 | pass, 18 checks | 4 min 38 s |
| `node scripts/worldwide-gate.mjs --strict --workers 2`, on the handover commit 4e185dd | pass, 39 checks | 25 min 02 s |
| `node e2e/run.mjs coverage`, on 4e185dd | pass: 66 of 66 coach routes, 55 of 55 client routes | 1 s |
| `node e2e/run.mjs sweep --app coach --screens home-needs-you --locale en-XA --width 360`, the command `defects.md` gives, on 14fa80d | pass, 1 | a few seconds |

- **Total.** 8,676 recordings: 793 coach and 653 client states, two locales, three widths. 8,675 passed the first time.
- **The failure.** `client social-comments ar-XB 390`, "a reel's spinner in view in 5 recordings". It passed when run
  again. The cause is in the app (defect A13), so it can come back.
- **The gate's commit.** Only `docs/worldwide/freeze/` and this report differ between 3fb666d and 4e185dd.
- **Not run.** `english --base`: it doesn't apply, as nothing the apps show changed.

## 3. How the defects and the keys were found

The layout check allows 1 px and doesn't look at placeholders, text outside its box, covered text or the side a text
lies on. So a script of my own opened the harness's states again and measured every text:

| Run | Coach states | Client states |
|---|---|---|
| Texts measured, `en-XA` at 360 | all 793 | all 653 |
| Texts measured, `en-XA` at 390 and 1280; `ar-XB` and `en` at 360 | 179 | 159 |
| Keys drawn as numbers (`?i18n=keys`), at 360 | all 793 | all 653 |
| Keys drawn as numbers, at 1280 | 179 | 159 |

- The 179 and 159 are picked to cover every route and area. I also looked at contact sheets of their screenshots.
- `legal-signup-read-again` could not open with numbers in both apps, because it clicks a link by its words. Its pages
  show in other states, and its `en-XA` run was measured.
- The two rows of keys were run again for the fix round, 04:19 to 05:06, and now keep what is on the page at the sweep's
  recording moment apart from what was drawn on the way there.
- A numbered page shows the outer message only. 26 keys that show inside another message, as a refusal, or only in
  another language were found from the `en-XA` texts; `unused.md` lists them apart.

## 4. Left

- Every state has been measured in `en-XA` at 360 only. At 390, 1280 and in `ar-XB` the "Found in" lists cover the
  picked states, though the sweep's own layout check passed on all of them.
- 39 off-screen keys show only while a request is out or for a moment, so no recording can hold them.
- 400 of the off-screen keys are in states that the harness doesn't open, and 119 more are errors and short messages.
  Nobody has seen those texts in a pseudo-locale.

## 5. For the conductor

1. **`e2e/known.json`: nothing to add.** The sweeps matched its entries 116 times and found nothing new that lasted.
After the FX packages, C13, A11 and A15 may let you remove the entries for the Privacy page's title, "You" on a reel,
the copied program's name and the "Single-arm landmine press" sheet title.
2. **Order of the FX packages.** A1 to A5 are in `components/ui.tsx` and fix many coach and client screens at once. FX-b
and FX-c should look at their screens again after FX-a.
3. **English itself is cut** in at least five placeholders (B8, C2): `ar-XB` text is no longer than English.
4. **For the Arabic reviewer.** Ranges of plain numbers ("25–30", "Weeks 1–4", "16–22 Nov") read right to left in
`ar-XB`, while time ranges stay left to right. Is that right for Arabic?
5. **The harness.** The layout check could also fail on text that leaves its button, on a cut placeholder, and on an
ellipsis within its 1 px. A pass there says less than it seems.
6. **The 12 unused keys** sit in functions nothing calls. FX-a, FX-b and FX-c can delete each with its function and
tests.
7. **A8, B11 and C11 change English.** A nameless person's circle goes from "YT" to "V", so they need `pixels` entries.
8. **After FX-a.** B12, B13, C14 and C15 undo workarounds, which is possible only once FX-a has changed
`components/ui.tsx` (A11, A14).

## 6. The review's findings

All were checked against the code and the measurements before the change.

| Finding | What was done |
|---|---|
| The command to open a state again did not exist | Now `e2e/run.mjs sweep`, with the screenshot's path; run once as written |
| Fixes under the wrong package or none | A8's other callers are B11 (7 files) and C11 (12 files), A11's workarounds B12 and C14, A14's wrappers B13 and C15. Also moved: the client's own fields of A3, now C12 |
| The same, A10 | Moved to C13 only, not to a B entry: the coach's titles are shorter and none is cut (the longest needs 274 px of 292) |
| Four cut placeholders missing | Added to B8 and C2. The remaining sign-up states show a filled field or another step, so no example |
| Entries without a line | Added for A10, A14, A15, B7, B9, C5 and C6, with C5's, B7's and C6's states. "The leave-plan sheet" was the nutrition plan of `records-client-leave-plan` |
| The same, B10 and C7 | Withdrawn, not given a fix: measured letter by letter, only the space at a line's wrap leaves the box |
| `shared.account.code.sending` and other keys counted as shown | 30 keys under "Only while a request is out" and 9 under "Drawn for a moment"; totals corrected |
| Editing marker, `home-live-call` twice | Removed |
| "Found in" lists not complete | The states named show the fault only behind a sheet or a playing video; `defects.md` now says that it leaves those out |
| Lines of the unused keys | All 12 now give the line of the `t()` call |
