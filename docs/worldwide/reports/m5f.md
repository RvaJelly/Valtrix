# M5f. The glossary check and kept names: report

Branch `worldwide-m5f`, from 09d5f87 (`worldwide-merge-5`). Handover commit:
`e18736febd13a1684535764fdfcfd118e6ecd108`.

## 1. What changed

- `i18n/tools/lib/glossary.mjs`, `missingTerms()`: a term inside a longer kept name does not count, in the English or
  in the translation (whole words, case ignored, a no-break space as a space).
- `i18n/tools/lib/checks.mjs`, `punctuationProblems()`: a `›` or `‹` the English holds too is a path sign, not a
  quotation mark; one the English lacks still counts. The same goes for the test of whether the English quotes
  something, so a path alone no longer asks the translation for quotation marks.
- `i18n/tests/kept-names.test.mjs` (new): five tests of both rules, with planted glossaries and texts.
- DESIGN 13.3 and `i18n/README.md`: a clause for each rule.

No English change; nothing under `i18n/en/`, `i18n/tr/`, `i18n/core/`, the glossaries or the style guides.

## 2. Where the rule departs from the spec's wording

The spec says to take out every phrase of the language's `same` list. Taken literally, that does not reach its goal
and adds warnings. I measured it on the three languages with a scratch script (glossary warnings only):

| Language | Before | The spec's wording (`same` only) | As built |
|---|---|---|---|
| `af` | 117 | 119 (0 gone, 2 new) | 101 (16 gone, 0 new) |
| `zu` | 658 | 703 (10 gone, 55 new) | 641 (17 gone, 0 new) |
| `xh` | 664 | 709 (9 gone, 54 new) | 647 (17 gone, 0 new) |

1. **"Health Connect" is in no `same` list.** It is in `names` of `glossary/en.json`, with "Google Calendar" and the
   other brands. The rule therefore reads `names` (and the two brand names) as well as `same`, as the script and
   same-as-English checks already do.
2. **Many `same` words are themselves glossary terms** ("story", "reel", "like", "carbs", "squat"). Taking "story" out
   of "Ama-story awalayishekanga" makes a right translation of "stories" look wrong; taking "OK" or "Voltrix" out of
   the English would stop the checks of "doctor's OK" and "Voltrix member". So only a phrase longer than the term, with
   the term inside it, hides it.
3. **In a translation, a single word of `same` never hides a term**, since terms are matched there by stem ("squats"
   shows `squat`). Names of `en.json`, and `same` phrases of two words or more, do.

## 3. Warnings before and after

`node i18n/tools/check.mjs --locale <l>`, before at 09d5f87 and after at the handover:

| Code | `af` | `zu` | `xh` |
|---|---|---|---|
| glossary | 117 → 101 | 658 → 641 | 664 → 647 |
| punctuation | 9 → 4 | 5 → 0 | 5 → 0 |
| length | 40 → 40 | 272 → 272 | 362 → 362 |
| long-word | 1 → 1 | 0 | 0 |
| same-as-english | 12 → 12 | 13 → 13 | 14 → 14 |
| **all** | **179 → 158** | **948 → 926** | **1,045 → 1,023** |

No warning is new. Gone in each language: 13 of "Health Connect" (`client.health.*`), 3 of "Google Calendar" and the
other calendar names (`shared.calendarLink.intro`, `.google`, `.elsewhere`) and 5 of the path sign
(`client.health.card.refused`, `client.health.consent.stop`, `client.settings.calendar.inCoach`,
`client.trainers.page.isMe`, `shared.notify.reminder.off`); in `zu` and `xh` also "Glute Bridge"
(`content.exercises.gluteBridge`), a name of their `same` lists.

## 4. Checks

On the handover commit, 29 December 2026, 05:50 to 05:57 UTC.

| Command | Result | Time |
|---|---|---|
| `node --test --test-concurrency=2 'i18n/tests/*.test.mjs'` | pass: 364 tests, 0 failed, 0 skipped | 90 s |
| `node i18n/tools/check.mjs` | the base's two isiZulu `max` errors only (`coach.calendar.form.price.theirs`, `.usual`), 0 warnings; exit 1 | 4 s |
| `node i18n/tools/check.mjs --locale af` | 0 errors, 158 warnings | 7 s |
| `node i18n/tools/check.mjs --locale zu` | the same two errors only, 926 warnings; exit 1 | 6 s |
| `node i18n/tools/check.mjs --locale xh` | 0 errors, 1,023 warnings | 6 s |
| `node i18n/tools/check.mjs --locale en` | 0 errors, 0 warnings | 4 s |
| `node i18n/tools/check.mjs --glossary <l>`, `af zu xh nso tn st ts ss ve nr` | 0 errors, 0 warnings each | 1 s each |
| `node scripts/worldwide-gate.mjs --strict --workers 2 --only 1` | **fails** at `check.mjs` on the two isiZulu errors; before it, the i18n tests (530) and types pass | 2 min |
| the rest of step 1 one by one: `check.mjs --twins`, `literals.mjs --check`, `raises.mjs --check` and `--check-map`, `build.mjs --site --store --native --check`, `cldr.mjs --check`, the gate's `--only legal-pin` | pass, each | under 1 min |

The i18n tests need `@typescript-eslint/parser` and Expo from the apps: with `i18n/node_modules` alone, the suite "the
scanner and ESLint" does not load (seven tests) and three more are skipped, though the run still exits 0. The result above is with
both apps' `node_modules` linked too.

## 5. Left

- The full gate (rule 10) was not passed: it stops in step 1 on the two isiZulu errors that `tx-zu` fixes. Steps 2 to 5
  (apps, site, database, screens) were not run; this package changes no file they build, and the spec's Checks do not
  list them.

## 6. For the conductor

1. Section 2: please confirm the rule as built. `same` additions by gl-a-3 ("Health Connect", "s", "min", "kg") do no
   harm; "Health Connect" and "Google Play" are not needed there for this check, being in `names`.
2. PLAN.md's M5f goal says "every phrase of the language glossary's `same` list"; DESIGN 13.3 has the rule as built.
3. When a package's setup links only `i18n/node_modules`, its i18n test run leaves out ten tests and still exits 0 (section 4).
4. The handover commit carries only the trailer of the brief; the report commit also carries the agent's own.
