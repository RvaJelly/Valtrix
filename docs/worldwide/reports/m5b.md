# M5b. The tools

Base 6f57f41, branch `worldwide-m5b`, handover commit **a4b4713** (after the second fix round; the earlier ones were
2c525ef and e58c772). Every check run on it passes except one existing test, which the new check makes fail by design and
whose file is not mine to change (section 3): the merge needs the two-line patch there. The English diffs and the sweep
were run on e58c772 only.

## 0a. The second fix round

- **Blocking, `check.test.mjs`: confirmed, still not fixed on the branch.** Neither 6f57f41 nor `worldwide-merge-5`
  (a01300c) lends M5b the file. The conductor has to apply section 3's patch at the merge, or lend the file.
- **Minor, a fence on a list item's own line: confirmed and fixed** in `styleSections()`. A code block may open after one
  or more list markers ("- ", "10. ", "- 1. "), and its closing fence may be indented up to three spaces past the item's
  text. Outside a list the limit stays three spaces. One new test in `style-guide.test.mjs`.
- **Trial merge** of a4b4713 into a01300c, scratch worktree: the merge is clean, section 3's patch applies, and all 521
  i18n tests pass, none skipped (20:38, 2 min 8 s). `check.mjs` gives 0 errors and 0 warnings, and so does `--glossary`
  for each of the ten languages of wave A.

Checks on a4b4713, UTC, 28 December 2026, Node 22.23.5:

| Check | Result | Time |
|---|---|---|
| `node --test 'i18n/tests/**/*.test.*'` | **fail: 498 of 499 pass**, none skipped; the one is in section 3 | 20:36, 59 s |
| `check.mjs` | 4,463 messages, locked, 0 errors, 0 warnings | 3.7 s |
| `check.mjs --glossary en` | 0 errors, 0 warnings | 0.2 s |
| `check.mjs --glossary af` | exit 1, as the spec asks: "no glossary" and "no style guide" | 0.3 s |
| `provenance.mjs --base 6f57f41 --files "i18n/en/*/*.json"` | 0 texts | seconds |
| `literals.mjs --check` | pass, 514 files | 2.4 s |
| `worldwide-gate.mjs --train --strict --workers 2`, `--only` every check but `i18n-tests`, `english` and the sweep | pass, 42 checks | 20:38, 23 min 11 s |
| `english --train` and the sweep | **not run on a4b4713**; passed on e58c772 (section 2) | |

The last row was left out for the reason section 0 gives: both fix rounds change `styleSections()` and its patterns only.

## 0. The first fix round

- **Blocking, `check.test.mjs`: confirmed, not fixed on the branch.** PLAN.md and TRAINS.md give M5b new test files only,
  and no loan of this file is recorded at 6f57f41 or on `worldwide-merge-5` (a01300c). `i18n-tests`, and so a whole gate
  run, still fail on the branch alone. The patch of section 3 was tested again in scratch worktrees: on 2c525ef the i18n
  tests have no failure; on a trial merge of 2c525ef into a01300c the merge is clean, the patch applies, and
  `check.test.mjs`, `style-guide.test.mjs` and `provenance-references.test.mjs` pass (34 of 34).
- **Minor, `styleSections()`: confirmed and fixed.** Inline code in three backticks opens no code block, and `<!--` in
  inline code starts no comment. A third case of the same fault is fixed too: `<!--` inside a code block. Two new tests in
  `style-guide.test.mjs`. A comment that is really never closed still hides the rest of the file.
- In the same trial merge `--glossary` gives 0 errors and 0 warnings for all ten languages of wave A.

Checks on 2c525ef, UTC, 28 December 2026, Node 22.23.5:

| Check | Result | Time |
|---|---|---|
| `node --test 'i18n/tests/**/*.test.*'` | **fail: 497 of 498 pass**, none skipped; the one is in section 3 | 19:29, 1 min 29 s |
| the same with section 3's patch, scratch worktree | 490 pass, 0 fail, 8 skipped (not everything is installed there; the 8 pass in the row above) | 19:30, 1 min 33 s |
| `check.mjs` | 4,463 messages, locked, 0 errors, 0 warnings | seconds |
| `check.mjs --glossary en` | 0 errors, 0 warnings | seconds |
| `check.mjs --glossary af` | exit 1, as the spec asks: "no glossary" and "no style guide" | seconds |
| `provenance.mjs --base 6f57f41 --files "i18n/en/*/*.json"` | 0 texts | seconds |
| `literals.mjs --check` | pass, 514 files | 2.7 s |
| `worldwide-gate.mjs --train --strict --workers 2`, `--only` every check but `i18n-tests`, `english` and the sweep | pass | 19:32, 28 min 49 s |
| `english --train` and the sweep | **not run on 2c525ef**; passed on e58c772 (section 2) | |

The last row was left out because the fix changes one function, `styleSections()`, which only `check.mjs --glossary`
calls: no app, harness or build code reaches it. The two runs took over six hours on e58c772.

## 1. What changed

- **`check.mjs --glossary <code>`** also checks `i18n/style/<code>.md`: the file exists and has the nine `## ` headings
  of PLAN.md, each once, in that order and wording, with text under it. Each problem is an error with the new code
  `style`, naming the heading. `--glossary en` needs no guide. The code is in `lib/glossary.mjs` (`STYLE_HEADINGS`,
  `styleSections()`, `checkStyleGuide()`), `lib/checks.mjs` (`checkStyleRun()`) and `lib/check-main.mjs`.
- **`provenance.mjs`**: a changed text with a `{@key}` reference on either side is compared with the base in resolved,
  compiled form, each side with its own catalogues. If both read the same, the text is "found". Arguments, date styles,
  branches, tags and spaces must also be the same.
- **`i18n/tests/fixtures/cldr/README.md`** (new): `record-golden.mjs` can no longer run; `append-golden.mjs` adds vectors.
- **`i18n/README.md`**: the checks table, the `style` code, and the style guide's format.
- New tests: `style-guide.test.mjs` (11) and `provenance-references.test.mjs` (6).

No English changed, and there is no english-changes file. No glossary or style guide is committed.

### Choices where the spec was open

- Other `## ` sections are allowed. A repeated heading is an error. A deeper heading, an HTML comment, a code block or a
  rule (`---`) alone does not count as text.
- `checkGlossaryRun()` still checks the glossary alone, and the command adds the guide. This keeps the export's result.
- The reference rule comes after the english-changes list, so a listed text stays "listed" and old totals do not move.
  Such a text still counts in "added or changed", and is found whether or not `--files` names its catalogue.

## 2. Checks of the first handover

UTC, 28 December 2026, on e58c772, Node 22.23.5 (`.nvmrc` says 22.23.4). Up to two long parts ran at once.

| Check | Result | Time |
|---|---|---|
| `node --test 'i18n/tests/**/*.test.*'` | **fail: 495 of 496 pass**; the one is in section 3 | 14:34, about 3 min |
| the same with section 3's patch, in a scratch worktree | 495 pass, 0 fail, 1 skipped (client `node_modules` not linked there) | 14:37, about 3 min |
| `node i18n/tools/check.mjs` | 4,463 messages, locked, 0 errors, 0 warnings | 3.7 s |
| `check.mjs --glossary en`, `--locale en` | 0 errors, 0 warnings each | seconds |
| `check.mjs --glossary af` | exit 1, as the spec asks: "no glossary" and "no style guide" | seconds |
| `--glossary af` with a planted glossary and the nine headings taken from PLAN.md, scratch worktree | exit 0; with the last text removed, exit 1 naming `## Tone` | seconds |
| `node i18n/tools/provenance.mjs --base 6f57f41 --files "i18n/en/*/*.json"` | 0 texts | seconds |
| `node i18n/tools/literals.mjs --check` | 514 files, `i18n-ignore` 82 | 2.3 s |
| `npx expo lint --no-cache` in both apps | pass | before 12:55 |
| `worldwide-gate.mjs --train --strict --workers 2`, `--only` every check of steps 1 to 4 but `i18n-tests`, the smokes, the suites and coverage | pass | 12:55, 30 min 02 s |
| `node e2e/run.mjs english --train --app client --workers 2` | 1,959 screens, all the same | 13:25 to 14:33 |
| the same, `--app coach` | 2,379 screens, all the same | 14:34 to 16:03 |
| the gate's sweep, `--shards 8 --only sweep-<i>of8` | all eight pass: 13,014 screens ok, 116 `known:` lines, as at wave 4.3 | 13:25 to 18:47; 48 to 62 min each |

The gate ran in parts, as in Train 4. Run whole, it stops at its first check, `i18n-tests`, until the patch is in.

### `provenance.mjs`, old and new, over every catalogue

| Base | Head | english-changes files | Old tool | New tool |
|---|---|---|---|---|
| 09f1e97 | tree | w42 | 0 texts | the same |
| 215aca9 | tree | all eleven of Train 4 | 262: 24 found, 238 listed, 0 neither | the same |
| 215aca9 | 2e1f00d | m4a, m4b | 4: 4 listed | the same |
| 617f8d6 | 01c34fa | fz-a, fz-b, fz-c, m4c, w41 | 248: 24 found, 224 listed | the same |
| 151572b | d5d9bb5 | fx-b, fx-c, w42 | 10: 10 listed | the same |
| 617f8d6 | 01c34fa | the same without w41 | 25 found, 220 listed, **3 neither** | 28 found, 220 listed, 0 neither |

- The counts of the 2e1f00d, 01c34fa and d5d9bb5 rows, and of 09f1e97, are those TRAINS.md records. With `--base 0da265b
  --head 151572b` and `fx-a.json` the new tool gives 0 texts, as recorded.
- TRAINS.md has no figure for all of Train 4 at once. 262 = 4 + 248 + 10, the sum of its waves.
- The last row is the case this package fixes: the three are FZ-a's `shared.notify.messageText.off`,
  `shared.social.block.message` and `shared.social.block.messagePosts`.

## 3. For the conductor

1. **Apply this patch at the merge.** `i18n/tests/check.test.mjs:402` expects `--glossary ru` to exit 0 in a repository
   with a Russian glossary and no style guide, which the spec now makes an error. TRAINS.md gives M5b new test files only.
   I asked for a loan of the file, had no answer by the end, and left it alone.

```diff
diff --git a/i18n/tests/check.test.mjs b/i18n/tests/check.test.mjs
index 4b12cec..8712b4d 100644
--- a/i18n/tests/check.test.mjs
+++ b/i18n/tests/check.test.mjs
@@ -7,6 +7,7 @@ import { test } from 'node:test';
 import { checkAll, checkContext, checkEnglish, checkGlossaryRun, checkLocale, computeStatus } from '../tools/lib/checks.mjs';
 import { main } from '../tools/lib/check-main.mjs';
 import { writeCsv } from '../tools/lib/csv.mjs';
+import { STYLE_HEADINGS } from '../tools/lib/glossary.mjs';
 import { makeGroups } from '../tools/lib/groups.mjs';
 import { textHash } from '../tools/lib/util.mjs';
 import { REPO, output, put, read, tmpRepo } from './fixtures/engine/helpers.mjs';
@@ -388,6 +389,7 @@ test('--glossary: every English term has an entry; unknown ids and bad fields ar
     files: {
       ...GLOSSARY,
       'i18n/glossary/zu.json': { terms: { coach: { term: 'umqeqeshi' }, trainer: { word: 'x' } }, same: 'no' },
+      'i18n/style/ru.md': STYLE_HEADINGS.map((h) => `## ${h}\nТекст.\n`).join(''),
     },
   });
   try {
```

2. `gl-a-1` and `gl-a-2` started from a base without this check. Run `check.mjs --glossary <l>` for their ten languages
   after the merge.
3. The commits carry the trailer of the model that wrote them, Claude Opus 5.6. The task named another model.

## 4. Left

The patch in section 3, and `english --train` and the sweep on a4b4713 (section 0a).
