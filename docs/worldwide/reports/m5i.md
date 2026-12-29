# M5i. The invite page's Afrikaans and the language suite, with wave A listed: report

- **Package.** M5i (PLAN.md "#### M5i." under "## Train 5.").
- **Branch.** `worldwide-m5i`, from `worldwide-merge-5` at `9100553`.
- **Handover commit.** `af1c753776a2fba03dc5cff2847feb6e3b2ce7c7`. Every check below passed on it, the strict gate with them.
- **Files.** `site/src/i/l/af.json` (two lines), `e2e/suites/language.mjs`, the new `e2e/tests/language-unlisted.test.mjs`.
- **English changes.** None, so there is no `english-changes/m5i.json`.

## 1. The two failures on the base (9100553)

`npm test` in `site/`: 124 pass, 1 fails.

```
not ok 21 - today’s Afrikaans and Arabic files are what their seeded translations give, byte for byte
  af
  + "openNote": "… Tik in Voltrix op “Ek het ’n uitnodigingskode” en plak dit."
  - "openNote": "… Tik in Voltrix op “I have an invite code” en plak dit."
  + "iosNote": "… tik op “Ek het ’n uitnodigingskode” op Tuis en plak dit."
  - "iosNote": "… tik op “I have an invite code” op Home en plak dit."
```

`node e2e/run.mjs suite language --app client --locale en`: exit 1, 1 failure (4 min 27 s, two builds).

```
FAILED: client en language invite /i/K7QM2XJ9?l=af: html lang went back to af, not en
```

The spec quotes "Afrikaans is suggested in a build without it". It is the same fault: the step checked the page's
language before it looked at Suggested, so it stopped one line earlier. On the base the "Afrikaans listed" cases passed,
in their own build.

## 2. What changed

1. **`af.json`** was written by a script that calls `strings()` of `i18n/tools/lib/targets/site.mjs` with the catalogue
   and saves it as the target does. `openNote` and `iosNote` changed and nothing else.
2. **The invite case** names the first language of `i18n/locales.json` that is neither English, a pseudo-locale nor listed
   (`unlistedLanguage()`). The list (`listedLanguages()`) is `loaderLists()` with the export's own `EXPO_PUBLIC_I18N_ALL` and
   `EXPO_PUBLIC_I18N_PSEUDO` (`BUILD_ENV`) and the app's keys, as `i18n/tools/lib/app.mjs` calls it. The keys matter: Arabic
   has only the website's texts, so no app build lists it.
   - Today it is **Hausa (`ha`)**, the first candidate. `matchLocale()` maps it onto no listed language, so none was passed
     over. A code that did map onto one would be passed over with a log line.
   - The case first checks that the build really has no row for the language, so a wrong list fails with its own message.
   - When every language is listed, the log says the case is skipped.
3. **The Afrikaans cases** (`afCases()`) run on the build the suite already serves. `AF`, `afCheckout()`, the
   `e2e/.cache/language-af` worktree and its export are gone.
   - Both expected texts ("Kies jou taal", "Gebruik Voltrix in Afrikaans?") hold with the real translations. They are now
     read from `i18n/tr/af` through the tools' compiler, so a step 4 or step 6 rewording does not break the suite. A
     missing or stale one is an error, not English.
4. **The header comment** says what the suite does now.
5. **The new test** has five cases: a planted list; every language listed; a code the app reads as a listed language;
   a language translated for the website alone; this checkout.

**DESIGN 9.2 and the e2e README.** DESIGN 9.2 does not describe the test-only build, and there is no `e2e/README.md`.
Neither needed a change.

## 3. Checks on the handover commit

| Command | Result | Time |
|---|---|---|
| `npm test --prefix site` | 125 pass | 6 s |
| `node e2e/run.mjs suite language --locale en --locale en-XA --locale ar-XB` (both apps) | passed | 3 min 29 s, with the coach build |
| The same suite, client in `en`, on a temporary copy told that every language is listed (not committed) | passed; prints "invite skipped" | 44 s |
| `node --test --test-concurrency=2 'e2e/tests/**/*.test.mjs'` | 158 pass, 1 skipped (it needs an app without snapshots) | 1 min 45 s |
| `node i18n/tools/build.mjs --site --store --native --check` | generated files match | under 1 s |
| `node i18n/tools/check.mjs` | 4,475 messages, English locked, 0 errors, 0 warnings | 5 s |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | **passed**, all 40 checks (`suite language` 2 min 27 s) | 18 min 24 s |
| `git diff --stat 9100553` | the three files above, and this report after the handover | |

The full gate was not run on the base; M5h's gate found these same two failures there.

The first two-app run of the suite was stopped: every coach step failed because the coach page was blank. The cause was my
install, not the code (section 4, item 1). Nothing in the repository changed between that run and the one that passed.

## 4. For the conductor

1. **A stray link in the shared install.** `/home/claude/valtrix/apps/coach/node_modules/node_modules` is a symlink to its
   own parent, dated 16 December. A copy of that folder made with `cp -al` keeps the link, which then leads out of the
   worktree: Metro bundles React twice and the coach app shows a blank page ("Cannot read properties of null (reading
   'useState')"). I removed it from my copy only. Remove it from the shared folder before other packages copy it.
2. **A test title in `site/tests/languages.test.mjs`** (not mine): "the quotes of the app’s labels are the app’s English for
   now, in both seeds" reads only the English and Arabic files, and is no longer true of Afrikaans. It passes. Suggested
   title: "the quotes of the app’s labels are the app’s English in the Arabic seed, for now". It fails, as test 21 did,
   once the app's Arabic is translated (wave D).
3. **`af.json` follows the translations until Afrikaans is visible.** If steps 3 to 6 change `client` or `site` Afrikaans that
   these notes quote, test 21 fails again until the file is rewritten the same way, at that merge.
4. **`e2e/suites/scripts.mjs`** still makes a worktree with test-only Urdu. It passes. It can be simplified in the same way
   once Urdu is translated.
5. **Commit trailer.** The commits carry the Opus trailer that this session's own attribution setting gives, not the task's
   Fable line, as the Train 5 notes allow.

Nothing is left undone.
