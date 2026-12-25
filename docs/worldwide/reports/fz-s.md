# FZ-s. Pseudo-locale sweeps: report

- **Package.** FZ-s (PLAN.md "#### FZ-s.", Train 4, wave 4.1).
- **Branch.** `worldwide-fz-s`, from `worldwide` at 617f8d6.
- **Handover commit.** `0d4bc735485b710f24c0038754fd5bf5ab8778be`.
- **English change.** None. No code, catalogue, snapshot or `e2e/known.json` change.

## 1. What changed

Two new files, and this report:

- **`docs/worldwide/freeze/defects.md`**: 36 defects with their states, widths, locale, file and line, and package:
  15 for FX-a, 11 for FX-b and 10 for FX-c. It also lists what `e2e/known.json` already holds, and what looks wrong
  but is by design.
- **`docs/worldwide/freeze/unused.md`**: the keys that no screen showed. Of 4,477 keys, 3,331 showed; 1,134 are used off
  screen, each with its place; 12 are unused.

## 2. Checks

Machine: 2 workers a job, at most 3 jobs at once. All eight sweep shards ran on 617f8d6. Times are UTC, 24 and 25 December.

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
| `node scripts/worldwide-gate.mjs --only 1 --only 3 --only coverage --workers 2`, on the handover commit | pass, 18 checks | 4 min 38 s |

- **Total.** 8,676 recordings: 793 coach and 653 client states, two locales, three widths. 8,675 passed the first time.
- **The failure.** `client social-comments ar-XB 390`, "a reel's spinner in view in 5 recordings". It passed when run again.
  The cause is in the app (defect A13), so it can come back.
- **The gate's commit.** Only `docs/worldwide/freeze/` differs between 3fb666d and the handover commit.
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
- A numbered page shows the outer message only. 26 keys that show inside another message, as a refusal, or only in
  another language were found from the `en-XA` texts; `unused.md` lists them apart.

## 4. Left

- Every state has been measured in `en-XA` at 360 only. At 390, 1280 and in `ar-XB` the "Found in" lists cover the picked
  states, though the sweep's own layout check passed on all of them.
- 400 of the off-screen keys are in states that the harness doesn't open, and 119 more are errors and short messages.
  Nobody has seen those texts in a pseudo-locale.

## 5. For the conductor

1. **`e2e/known.json`: nothing to add.** The sweeps matched its entries 116 times and found nothing new that lasted. After
   the FX packages, A10, A11 and A15 may let you remove the entries for the Privacy page's title, "You" on a reel, the
   copied program's name and the "Single-arm landmine press" sheet title.
2. **Order of the FX packages.** A1 to A5 are in `components/ui.tsx` and fix many coach and client screens at once. FX-b
   and FX-c should look at their screens again after FX-a.
3. **English itself is cut** in at least five placeholders (B8, C2): `ar-XB` text is no longer than English.
4. **For the Arabic reviewer.** Ranges of plain numbers ("25–30", "Weeks 1–4", "16–22 Nov") read right to left in
   `ar-XB`, while time ranges stay left to right. Is that right for Arabic?
5. **The harness.** The layout check could also fail on text that leaves its button, on a cut placeholder, and on an
   ellipsis within its 1 px. A pass there says less than it seems.
6. **The 12 unused keys** sit in functions nothing calls. FX-a, FX-b and FX-c can delete each with its function and tests.
