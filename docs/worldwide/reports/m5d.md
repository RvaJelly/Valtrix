# M5d. The format packs of wave A: report

- **Package.** M5d (PLAN.md "#### M5d." under "## Train 5."; gl-a-2's report 5.2, gl-a-1's 6.2 and 6.3).
- **Branch.** `worldwide-m5d`, from `worldwide-merge-5` at `89a654d`.
- **Handover commit.** `e6363ce2be416e6cc4a7237eeea17d86ab81707c`.
- **Files.** `i18n/tools/cldr.mjs`, 18 packs in `i18n/data/cldr/`, `i18n/data/coverage.json`, the new
  `i18n/tests/cldr-gaps.test.mjs`, and one bullet in DESIGN 3 "Where CLDR is thin". Nothing under `i18n/en/` changed.

## 1. The rules, for a language with CLDR data of its own

1. **"or" in lists.** A `lists.or.two` or `lists.or.end` equal to root's becomes a pattern around the gap `lists.orWord`.
   Each pattern is judged alone: Pashto has its own end of a list ("{0}, یا {1}"), so only its two-item pattern changes.
2. **Root's comma stays** in the end pattern ("{0}, {w} {1}"). My first version used the `formatsFrom` branch's
   "{0} {w} {1}", and `npm test` failed in both apps: `format-locales.test.ts` compares isiZulu's three-item "or" with
   Node's Intl. isiZulu's own "and" also has the comma ("{0}, ne-{1}"). The `formatsFrom` languages keep the form without it.
3. **Narrow weekdays** are gaps only when all seven equal root's S M T W T F S. A language that really writes them so is
   asked as well, and its translator gives the same letters: resolved CLDR data cannot tell the two cases apart.
4. **Other words.** The existing rule stays: "now", "today", "yesterday" and "tomorrow" equal to root's are gaps; "AM",
   "PM" and a single weekday name equal to root's ("Sat" in `ig`) are not.
5. **Regions.** A regional overlay no longer repeats root's English at a gap. Without this rule, the test's planted
   Papiamento shows English in Aruba after translation.

## 2. Gaps before and after

81 other languages did not change. In the 18 below, only the listed gaps and the `lists.or` patterns differ.

| Language | Wave | Before | After | New gaps |
|---|---|---|---|---|
| `zu` | A | 0 | 1 | or |
| `xh` | A | 0 | 1 | or |
| `nso` | A | 1 | 2 | or |
| `tn` | A | 1 | 9 | or, seven letters |
| `st` | A | 4 | 12 | or, seven letters |
| `ig` | B | 0 | 7 | seven letters |
| `sw` | B | 0 | 7 | seven letters |
| `rw` | B | 1 | 9 | or, seven letters |
| `ps` | B | 0 | 8 | or, seven letters |
| `ckb` | B | 4 | 5 | or |
| `om`, `mt`, `wo` | B | 0 | 1 | or |
| `sn`, `mg`, `lg`, `ln` | B | 1 | 2 | or |
| `ur` | D | 0 | 7 | seven letters |

`check.mjs --locale <l>`, messages missing (0 errors and 0 warnings in all ten):

| | `af` | `zu` | `xh` | `nso` | `tn` | `st` | `ts` | `ss` | `ve` | `nr` |
|---|---|---|---|---|---|---|---|---|---|---|
| Before | 4336 | 4359 | 4359 | 4360 | 4360 | 4363 | 4373 | 4449 | 4449 | 4449 |
| After | 4336 | 4360 | 4360 | 4361 | 4368 | 4371 | 4373 | 4449 | 4449 | 4449 |

## 3. For the conductor

1. **Relative times still show root's patterns in eight wave-A languages**, not three: `xh`, `nso`, `tn`, `st`, `ts`, `ss`,
   `ve` and `nr`. Only `af` and `zu` have their own. Left as they are, as the spec says.

   | Path (`.other`) | Root's | English pack `one` | English pack `other` |
   |---|---|---|---|
   | `relative.minute.future` | +{0} min | same as `other` | in {0} min. |
   | `relative.minute.past` | -{0} min | same as `other` | {0} min. ago |
   | `relative.hour.future` | +{0} h | in {0} hour | in {0} hours |
   | `relative.hour.past` | -{0} h | {0} hour ago | {0} hours ago |
   | `relative.day.future` | +{0} d | in {0} day | in {0} days |
   | `relative.day.past` | -{0} d | {0} day ago | {0} days ago |

   - Adding the English is not enough. `cldr.mjs` treats these as `wordPattern`, which never becomes a gap, and the packs
     of these languages have only `.other`; a language with a different `one` needs that path as well.
   - Nine wave-B languages show the same: `yo`, `ig`, `rw`, `sn`, `ckb`, `ny`, `mg`, `lg`, `ln`.
   - `coverage.json` lists only the minute patterns as root's for the own-data languages. The tool looks for two letters
     together, so it misses "+{0} h" and "+{0} d". I did not change that.
2. **The spec's item 3 has a wrong reason.** `nso` "y MMMM" and "y MMMM d" are equal to root's, and so are all four of its
   standard date formats; `tn` and `st` are the same. The data does not show that Sepedi contributors wrote them. They stay
   either way, because a date pattern equal to root's stays root's, so the year still comes first and the style guides'
   "either order" sentence stands. Whether Sepedi, Setswana and Sesotho readers expect that order is a question for the
   native reviews.
3. **The comma before "or"** differs between own-data and `formatsFrom` languages (1.2). No screen or message joins a list
   with "or" today. Dropping it everywhere means changing both apps' `tests/format-locales.test.ts`.
4. **gl-a-1's 6.2 and 6.3** need nothing in the packs: isiZulu's `one` covering 0 is CLDR's plural rule, and the siSwati and
   isiNdebele months were already gaps. All the new gaps are in `format/cldr.json`, so group g5's translators get them.
5. **A stale comment.** The header of `i18n/tests/format-thin.test.mjs` says `rw`'s narrow weekdays are root's and not gaps.
   They are gaps now. The test passes; the file is outside my Owns list.
6. **`i18n/README.md`** needs no new line: its sentences about `gaps` still hold.
7. **Commit trailer.** The two code commits carry the task's trailer (Claude Fable 5.1), but the session ran on Claude Opus
   5.6, and this report's commit says so. Pushed history was not rewritten.

## 4. Checks

All on the handover commit, 28 December 2026, on the shared machine. `node_modules` were links to the existing installs.

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/cldr.mjs --check` | pass, 105 files, 99 languages | 59 s |
| `node --test --test-concurrency=2 'i18n/tests/*.test.mjs'` | pass, 325 (9 new) | 170 s |
| `node i18n/tools/check.mjs` | pass, locked, 0 errors, 0 warnings | 5 s |
| `git diff --exit-code 89a654d -- i18n/en` | pass, no difference | 0 s |
| `node i18n/tools/check.mjs --locale <l>`, ten languages | pass, counts in section 2 | 5 to 6 s each |
| `node i18n/tools/provenance.mjs --base 89a654d --files 'i18n/en/*/*.json'` | pass, 0 texts | 17 s |
| `node i18n/tools/build.mjs --site --store --native --check` | pass | under 1 s |
| `npm run i18n` in coach, client | pass | 5 s, 6 s |
| `npm test` in coach, client | pass, 416 and 359 | 32 s, 24 s |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | pass | 47 min 29 s |

- The spec's `build.mjs --check` without a target only prints its usage, so I ran it with the gate's three targets.
- The new test plants seven languages through `--locales` and `--out`, five of which the app does not have. With the
  region rule taken out of the tool, its Papiamento case fails.

## 5. Left

Nothing of the spec. English changes: none.
