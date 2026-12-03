# F1b report: CLDR data, plurals and formatters

- Branch: `worldwide-f1b`, from the wave 0.1 base `e074a3f`.
- Handover commit (the checks below ran on it): `c2b6367ea5182e0ee81283175105d2f020f2c21c`. It carries the fixes for the review of the first handover, `55e9729` (see "Review fixes").
- Everything changed is under `i18n/`. `i18n/core/types.ts` is unchanged.

## What changed

- **`i18n/package.json`, `i18n/package-lock.json`, `i18n/.gitignore`.**
  - devDependencies at exact versions: `cldr-core`, `cldr-dates-full`, `cldr-numbers-full`, `cldr-localenames-full`, `cldr-units-full` and `cldr-misc-full` at `48.0.0`, and `make-plural` at `8.1.0`.
  - `.gitignore` holds `node_modules/`.
- **`i18n/tools/cldr.mjs`, the generator.**
  - It reads the language list from `i18n/locales.json` when F1a has written it. Until then it reads `i18n/tests/fixtures/cldr/locales.json`, or the file passed with `--locales`.
  - It writes all the data below.
  - `--check` builds the data in memory and fails on any difference with the files, or when an installed package is not `48.0.0`.
  - It refuses a language that has neither CLDR data nor `formatsFrom`, and one that has neither plural rules nor `pluralFrom`. A cldr-json stub whose Gregorian months are root's (`ss`, `ve`, `nr`, `ny`) counts as having no data. So does a `formatsFrom` that names such a stub.
- **Data.**
  - `data/plurals.ts` and `data/plural-categories.json`.
  - `data/cldr/<lang>.json`: 99 packs with 241 regional overlays. The largest is `ta.json` at 38,162 bytes.
  - `data/regions.json` and `data/zones.json` (with 77 zone aliases, IANA name to CLDR id).
  - `data/coverage.json`: per language, every field filled from root, from `formatsFrom`, from English (names CLDR lacks) or from `format.cldr` (gaps), plus the house rules.
- **`i18n/en/format/cldr.json`.** English for all 90 gap paths: month and weekday names, AM and PM, the relative-day words (yesterday, today, tomorrow), "now", and "or". Each entry has a translator note and `fit`.
- **Core.**
  - `core/plural.ts`: operands, `pluralCategory` and `pluralCategories`.
  - `core/format/index.ts`: `createFormatters` and `parseLocalNumber`. It also re-exports `cldrZone` and `ZONE_ALIASES`.
  - `core/format/pack.ts`: reads a pack for a region, through its overlays and fallbacks.
  - `core/format/numbers.ts`, `core/format/dates.ts` and `core/format/zone.ts`. `zone.ts` is the only place that uses Intl, and only for zone offsets.
  - `core/format/zone-ids.ts`: `ZONE_ALIASES` (the aliases of `zones.json`) and `cldrZone(zone)`, which `zoneCity` uses.
  - `core/format/server.ts`: `serverPrefs` and `TODAY`.
- **Tests** (`i18n/tests/`): `plural-rules`, `format-intl`, `format-thin`, `format-parse`, `format-server`, `format-golden`, `format-core` and `cldr-data`.
- **Fixtures** (`i18n/tests/fixtures/cldr/`): `helpers.mjs`, `locales.json`, `golden.json`, and `record-golden.mjs`, the recorder of `golden.json`.

### How a pack is built

- **Base and overlays.** A pack holds the language's fields, nested by the dots of their paths. Each CLDR regional locale adds an overlay with only the fields that differ.
- **Overlay parents.** Each overlay is written against the base or against an earlier region, whichever makes it smaller. `"^"` names that region.
- **Fallbacks.** A missing field is read from another field: a plural form from `other`, a format weekday from the stand-alone one, and so on. This is `fallbackOf`, the same rule in the generator and in `core/format/pack.ts`.
- **Nulls.** An explicit `null` means "none".
- **Why.** This layout is what keeps `ka` and `ta` under 40 KB.

## Review fixes

The review of `55e9729` had three blocking findings and five minor ones. I checked each finding against the code before changing anything, and each one held. The fixes are five commits, `563de35` to `c2b6367`.

| # | Finding | Fix | Commit |
|---|---|---|---|
| 1 | Blocking. With F1a's `locales.json`, two tests failed on the pseudo-locales' `formatsFrom` and `pluralFrom`. | The fixture gives `en-XA` and `ar-XB` the same fields as F1a's file. `cldr-data` compares `formatsFrom` and `pluralFrom` for the languages only. For the pseudo-locales it compares their codes and checks `pluralFrom` against DESIGN 1.8 (`en-XA` from `en`, `ar-XB` from `ar`). `format-thin` leaves the pseudo-locales out. `cldr.mjs` takes a pseudo-locale's plural source from the list's `pluralFrom` and fails if that source has no rules. | `563de35` |
| 2 | Blocking. `parseNumber` returned null for Indian grouping ("1,25,000", "1,00,000", "12,34,567"). | When the repeated mark is the locale's own group mark, the groups may follow the locale's decimal pattern: the last group has the primary size, the groups before it the secondary size, and the first group at most that. Groups of three still read. A mark that is not the locale's keeps the three-digit rule. The tests' `TextOps` now maps the Nd digits of every digit system the packs carry, as F1a's does. The parser round trip covers `hi`, `bn`, `ta`, `mr`, `ne`, `ur`, `my` and `th`, in every region (`en-IN` and `hi-IN` included) and digit system, with lakh-sized numbers. | `171f8a6` |
| 3 | Blocking. `zoneCity` returned null for the IANA names phones report (`Asia/Kolkata`, `Europe/Kyiv`, `Asia/Ho_Chi_Minh` and others). | `core/format/zone-ids.ts` holds the 77 aliases of `zones.json`, and `zoneCity` resolves an alias to its CLDR id first. `index.ts` exports `cldrZone` and `ZONE_ALIASES` for callers. A test checks that the table equals `zones.json`'s, checks named cases in `ru`, `de`, `ja`, `ar`, `uk`, `vi` and `en`, and checks that every alias reads as its CLDR id in every language. | `c41da0f` |
| 4 | Minor. `relative('YYYY-MM-DD')` read the day as UTC midnight, so west of UTC a day came out one too early. | A calendar day counts in days from the date of now on the zone's wall clock, as `date()` reads it: today, tomorrow, yesterday, in n days, n days ago. Tested in New York, Tokyo and Russian, and against Intl for every compared locale. | `306f497` |
| 5 | Minor. DESIGN 1.8 says the plural rules are compiled with make-plural. | No change. `cldr.mjs` compiles cldr-core 48.0.0's rules itself and fails on any disagreement with make-plural 8.1.0, and the tests check the result against Node's Intl. This is for TRAINS.md (see "For the conductor" 5). | none |
| 6 | Minor. A stub locale (`ss`, `ve`, `nr`, `ny`) without `formatsFrom` would have shipped root's formats. | A locale whose Gregorian months equal root's counts as having no CLDR data. Such a language without `formatsFrom` is refused, and so is a `formatsFrom` that names such a stub. Two new refusal tests: `ss` with no `formatsFrom`, and `xh` with `formatsFrom: "nr"`. | `c2b6367` |
| 7 | Minor. The packs carry no narrow month names. | Not added. No skeleton of DESIGN 4.3 uses them, and each would be another gap message for the languages CLDR lacks. `dates.ts` says so where `MMMMM` falls back to the first letter of the abbreviated name. | `c2b6367` |
| 8 | Minor. The week, month and year relative words and their nine gap messages were unused. | Dropped from the packs, from `coverage.json` and from `en/format/cldr.json` (99 gap messages become 90). `relative.day.this` stays, because a calendar day that is today now reads "today". The `ar` overlay `AE` differed only in those words, so it is gone (242 overlays become 241). | `c2b6367` |
| 9 | Contract items for the conductor. | Listed under "For the conductor" 1 to 4. | none |

## Checks

All checks ran on `c2b6367` on 2026-12-03 between 00:30 and 01:00 UTC, with Node v22.23.4 (ICU 78.3, CLDR 48.0) and 2 test workers.

On this branch, with the fixture language list (`i18n/locales.json` is F1a's):

| Command | Result | Time |
|---|---|---|
| `node --test --test-concurrency=2 'i18n/tests/**/*.test.*'` | pass: 79 tests, 79 pass, 0 fail, 0 skipped | 15.8 s |
| `node i18n/tools/cldr.mjs --check` | pass: "105 files match CLDR 48 (99 languages from tests/fixtures/cldr/locales.json)" | 37.2 s |
| `wc -c i18n/data/cldr/*.json` | pass: 99 packs, all under 40 KB (40,960 bytes); the largest is `ta.json` at 38,162 bytes. `cldr-data.test.mjs` and the generator also enforce the limit | under 1 s |
| `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json` | pass: no errors; covers `core/types.ts`, `core/plural.ts`, `core/format/*.ts` (`zone-ids.ts` included) and `data/plurals.ts` | 0.6 s |
| `node scripts/worldwide-gate.mjs` | not run: the script does not exist on this branch (it is F2d's, in wave 0.1; rule 10's gate applies from wave 0.2) | none |

On a scratch tree made of this commit with F1a's `i18n/` from `worldwide-f1a` at `d57281d` laid over it (the two packages share no file), the conductor's merge for wave 0.1:

| Command | Result | Time |
|---|---|---|
| `node --test --test-concurrency=2 'i18n/tests/**/*.test.*'` | pass: 185 tests (F1a's and F1b's), 185 pass, 0 fail, 0 skipped. "The language list fixture agrees with i18n/locales.json" now runs against F1a's file and passes | 36.1 s |
| `node i18n/tools/cldr.mjs --check` | pass: "105 files match CLDR 48 (99 languages from locales.json)" | 39.5 s |
| `tsc -p i18n/tsconfig.json` | pass: no errors, with F1a's core files | 0.7 s |
| `node i18n/tools/check.mjs` and `--locale en` | pass: "90 English messages: 0 errors, 0 warnings"; "en: 0 errors, 0 warnings" | 0.1 s each |
| `node i18n/tools/build.mjs --app coach --out <scratch>` | pass: the build reads the packs and their gaps | 2.7 s |

Where each part of the spec is tested:

- **CLDR 48 first.** Every test file calls `requireCldr48()` before comparing anything. It stops with a message that names the Node, ICU and CLDR versions it found.
- **`plural-rules.test.mjs`.**
  - `pluralCategory` equals `Intl.PluralRules` for every locale Node has rules for, on 0 to 10,000, 1,000,000 and its multiples, and decimals with 1 to 3 fraction digits.
  - The counts 0, 1, 2, 3, 11, 100, 101 and 1.5 in `ar`, `ru`, `pl`, `cy` and `lv`.
  - Categories in CLDR order, compact operands, `rw` reading as `sw`, and the pseudo-locales.
- **`format-intl.test.mjs`.**
  - Compares 333 language and region pairs: 93 languages in their own region and in every overlay. `ar-AE` is no longer a pair of its own: its overlay held only the dropped year words, so it formats as `ar`. The excluded languages are the formatsFrom and pluralFrom ones, plus `en` in ZA.
  - The table covers dates in every named style, `monthYearGenitive`, calendar days and other zones, times on both clocks, ranges, numbers with signs, percentages, compact numbers, units in 3 widths, durations, amounts in the 12 currencies, lists (including the Spanish and Hebrew contextual forms), relative times (calendar days included), names, digits, and parsing what was formatted (lakh-sized numbers included).
  - It also checks that each pair's default digits are the ones ICU resolves.
  - U+00A0 and U+202F count as U+0020 on both sides.
- **`format-thin.test.mjs`.**
  - Hand-written expectations for `ts`, `ss`, `ve`, `nr`, `ny` and `rw`, each worked out from the source locale named in the file.
  - Confirms that ICU resolves the first five to `en-US`, and resolves `rw`'s plural rules to `en-US`.
- **`format-golden.test.mjs`.**
  - English in ZA gives today's outputs byte for byte. These are 374 vectors recorded from today's `lib/format.ts`, `lib/units.ts` and `lib/money.ts`, plus `weekdayDayMonth` (built as `lib/days.ts` builds it) and `compactCount` from `lib/social.ts`.
  - It also runs 270 on-device vectors in other locales, zones and digit systems, plus the named styles of the DESIGN 4.3 table.
- **`format-parse.test.mjs`.** Every parser example of DESIGN 4.4, plus the edges of its rules. This includes Indian grouping in `hi-IN`, `en-IN`, `ta-IN` and `bn-BD`, and the round trip in every region and digit system of 16 languages.
- **`format-server.test.mjs`.** Every branch of `serverPrefs`:
  - a null locale, and the zone;
  - phone, then account, then region defaults;
  - account region, then `profiles.country`, then ZA;
  - the ZA rule, a region missing from the table, and a table that is not one;
  - digits: from the overlay chain, from a choice, or with no pack;
  - invalid values are ignored.
- **`format-core.test.mjs`.**
  - The formatters run with every Intl service, the `toLocale*` methods and `localeCompare` all replaced by functions that throw. Only zone lookups (`en-US` with a `timeZone`) are allowed.
  - Only `zone.ts` mentions Intl.
  - Also covered: relative times by context, calendar days in `relative()` across zones, chosen digit systems, date inputs, and zone cities for IANA names.
- **`cldr-data.test.mjs`.**
  - The packs: their size, shape and overlay chains, and that the fields the formatters read are present.
  - Gaps: valid key segments (DESIGN 1.4), and English for every gap and nothing more.
  - `formatsFrom` languages borrow patterns and symbols, never names.
  - `coverage.json`, `regions.json` (first days checked against ICU's week data) and `zones.json`.
  - The plural tables, the fixture against `i18n/locales.json` (once F1a writes it), kilocalorie patterns against `cldr-units-full`, the version pins, and the generator's refusals (stub locales included).

## Choices made where the spec left room (closest to DESIGN)

1. **Language list.** F1a owns `i18n/locales.json`.
   - Until it exists, the generator and the tests read `i18n/tests/fixtures/cldr/locales.json`: the 99 languages and 2 pseudo-locales, with `formatsFrom` and `pluralFrom` from DESIGN 3 and, for the pseudo-locales, the same fields as F1a's file.
   - `cldr-data.test.mjs` checks that the two files agree once both exist. A pseudo-locale's `formatsFrom` is not compared: F1b writes no pack for it, and which pack it loads is for F1a's build.
2. **Names follow the language, not the region** (region, language and currency names, zone cities). They are not written into the overlays.
   - So `format-intl` compares names only in the pack's own region.
   - A name CLDR lacks is English, as DESIGN 2.2 says.
3. **Plural forms follow the app language.** `pt-PT` read in Brazil keeps `pt-PT`'s rules. Where ICU's rules for the region differ, `format-intl` skips the text that depends on plurals.
4. **Thin languages** (DESIGN 3):
   - A field from the language's own CLDR data is used wherever it differs from root. `ts` has its own month and weekday names; `ss` has its own number marks.
   - Otherwise the field comes from `formatsFrom`.
   - Names are never borrowed: they are gaps.
   - Unit, relative-time and list *patterns* that no source has come from root, and use symbols only ("2 kg", "+5 min", "-5 d", "a, b, c"). The one exception is the word "or", which is a gap (`lists.orWord`, used in `{0} {w} {1}`).
5. **Root's English words become gaps.** Relative words that a language has only from root ("now", "today") are gaps, even when they equal English. This applies to `ckb`, `lg`, `ln`, `mg`, `nso`, `rw`, `sn`, `st` and `tn`.
   - AM, PM and day names that equal both root and English are kept: `de` and `fr` write "AM", and `ig` writes "Sat". Resolved CLDR data cannot tell those apart from inherited values.
6. **House rules for English in ZA** (DESIGN 4.1; `ZA_HOUSE` in the generator):
   - en-GB date patterns, with today's no-break spaces.
   - "." as the decimal mark and a no-break space between thousands, in numbers and amounts alike.
   - A hyphen-minus in numbers, and U+2212 after the symbol in amounts, both as today.
   - Today's unit and relative patterns ("in 3 h", "5 min ago"), and "Sep".
7. **Rounding: halves away from zero, on the number as written,** as ICU does. Today's `Math.round(value * 10^d) / 10^d` differs in two cases, and `golden.json` leaves both out:
   - negative halves: -2.5 is "-2" today and "-3" now; -0.5 is "0" today and "-1" now;
   - halves stored below themselves: 1.005 to 2 digits is "1" today and "1.01" now.
8. **Compact numbers.**
   - CLDR's short patterns, rounded toward zero, with at least 2 significant digits, grouped only from 5 digits. This is ICU's compact default and today's `compactCount`.
   - The pattern is chosen by the plural form of the number as shown, as ICU does (Mongolian "1 мян.").
   - In messages, the plural operand carries the compact exponent ("1.2c3").
9. **Money.**
   - The CLDR currency pattern, with the currency marks where a locale has them (de-AT).
   - A currency's own pattern where there is one (EUR in the en-150 family).
   - The alphaNextToNumber pattern for a symbol in letters before the number, then currency spacing where the symbol still touches the digits ("R 1 250,50" in `ts`, as ICU writes en-ZA).
   - Cents only when they are not whole.
10. **Relative times.**
    - Today's thresholds in every language, counted in days, never weeks ("in 10 days", as today). The packs carry only the minute, hour and day patterns and the day words.
    - A calendar day ("YYYY-MM-DD") counts in whole days from the date of now on the zone's wall clock: "today", "tomorrow", "yesterday", "in 3 days".
    - The context `start` upper-cases the first letter (`tr` writes "İ").
    - The context `standalone` follows CLDR's `contextTransforms`.
11. **Day periods.** `ko` and `ps` take the wide AM and PM, which ICU uses for the skeleton `hm`.
12. **Calling codes.** CLDR 48 no longer carries them, so `regions.json` takes `calling` from an E.164 table in the generator.
13. **`es-419`.** The pack's own region is `419`.
14. **Kilocalories.** ECMA-402 has no kilocalorie unit, so Intl cannot check it. `cldr-data.test.mjs` checks the patterns against `cldr-units-full` instead.
15. **Plural rules: cldr-core compiled, make-plural as the check.** `cldr.mjs` compiles cldr-core 48.0.0's cardinal rules itself and fails if make-plural 8.1.0's compiled functions disagree on any integer, decimal or compact number. The tests then check the result against Node's Intl.
    - make-plural is pinned at 8.1.0, which equals Node's CLDR 48 rules in every test. 8.2.0 has different rules for `gl` and `vi`.
    - The commit message of `5ea10dd` says those rules come from CLDR 49. That is my inference, and I did not check it.
16. **Number parser grouping.** A "." or "," repeated with no other mark is grouping when every group after the first has three digits. When the mark is the locale's own group mark, groups that follow the locale's pattern also count (Indian "12,34,567": primary 3, secondary 2).
17. **Zone ids.** The packs key city names by CLDR id. `zoneCity` resolves the IANA names phones report through `ZONE_ALIASES`, the same table as `zones.json`'s aliases. A test fails when the two differ, so a CLDR or tz upgrade has to change both.

## For the conductor

1. **Contract: a clock.** `createFormatters` takes an optional fifth argument, `clock: () => Date`. `date()` uses it to decide what "this year" is: `longDate` leaves out the current year. `golden.json`'s this-year vectors depend on it, so F5's on-device check page must pass it.
   - `CreateFormatters` in `i18n/core/types.ts` has four parameters, so this extension is backwards compatible.
   - Proposed at the next contract merge: `clock?: () => Date` on `CreateFormatters`.
2. **Contract: `UnitId` has no litre.** Today's `formatWater` writes "2.1 L" from 1,000 ml (`lib/units.ts:100-104`). Proposed: add `liter` to `UnitId` (CLDR `volume-liter`).
3. **Contract: no formatter for `minutesSeconds`** ("0:42"). `Formatters` gives no access to the time separator (`numbers.<system>.time` in the pack). The conductor should decide how F5 gets it: a `minutesSeconds` or `clockDuration` method, or a `duration` width.
4. **Contract: no narrow weekday letters.** Today's `weekdayLetter` and the "M T W T F S S" day pickers (`formats.md` 1.1 and 2) need them. No `DateStyle` gives them, although the packs carry `days.standalone.narrow`. Proposed: a `DateStyle` such as `'weekdayNarrow'`.
5. **For TRAINS.md: plural rules.** DESIGN 1.8 says `cldr.mjs` compiles the rules with make-plural. Instead, it compiles cldr-core 48.0.0's rules itself, and make-plural 8.1.0 is the cross-check that fails on any disagreement (choice 15). The output is the same, and it is tested against Intl.
6. **Narrow month names are not in the packs.** No skeleton of DESIGN 4.3 uses them, and `MMMMM` writes the first letter of the abbreviated name. A package that needs them adds them to `cldr.mjs` and to the gaps.
7. **Zone ids.** `zoneCity` accepts both IANA names and CLDR ids. `cldrZone` and `ZONE_ALIASES` are exported from `core/format/index.ts` for callers that need the CLDR id itself.
8. **Not formatter output.** These are F5's messages, and `golden.json` leaves them out:
   - "just now", and "on {date}" (`ago()` at a week or more);
   - "midnight" (DESIGN 4.3);
   - `spokenMoney`;
   - `restLabel`'s "2:30 min".
9. **`golden.json` vectors whose `match` is `spaces`** were recorded from Node's Intl. The on-device check page should compare them with U+00A0 and U+202F read as spaces, as the test does. The 374 English ZA vectors are byte for byte.
10. **Where Node's ICU data differs from cldr-json 48.0.0.** `format-intl` skips exactly these, in its `ICU_DATA` table, and fails if any entry stops hiding a difference:
    - **en-150 family:** ICU's `DecimalFormatSymbols` keeps the region currency's pattern and marks for every other currency. In regions whose currency is EUR, this gives "US$1,250.50" where CLDR has "1.250,50 US$".
    - **en-150 regions with other marks:** ICU writes EUR's own pattern with "." and ",".
    - **pt-CV:** amounts, from the same `DecimalFormatSymbols` behaviour (the escudo's decimal mark "$" reaches every currency).
    - **fr-CH:** numbers, percentages, units and amounts. ICU groups with "'"; cldr-json uses U+202F.
    - **sr-Cyrl-ME:** units and durations. ICU writes them in Latin script.
    - The packs follow cldr-json in every case.
11. **Thin-language patterns cannot be translated.** The root patterns of choice 4 ("+5 min", "-5 d", "2 kg") are not gaps. Making them translatable would need gap messages with plural forms. That is a question for the catalogue design, not for F1b.
12. **The parser depends on F1a.** It relies on `TextOps.plain` to map every `Nd` digit and every compatibility form. The tests use a stub that maps ASCII, full-width digits and the Nd digits of every digit system the packs carry (hanidec's are letters, not Nd).
13. **Pseudo-locale packs.** F1a's `locales.json` gives `ar-XB` `formatsFrom: "en"`. F1b writes no pseudo-locale pack and does not compare that field. DESIGN 1.8 fixes only the plural sources (`en-XA` from `en`, `ar-XB` from `ar`), and the test checks those.
14. **Not committed, in this worktree.** `i18n/node_modules` and `apps/coach/node_modules` are untracked symlinks: the first to the `worldwide-f1b` worktree's install (same lockfile), the second to the main checkout's. `--check` and two data tests need the first, and those tests skip without it. Remove both when the worktree is no longer needed.

## Left

Nothing in F1b's spec is left undone. The items under "For the conductor" belong to other packages or to the contract.

## English changes

- No existing English text or screen changed, and no app file was touched.
- New English: `i18n/en/format/cldr.json`, 90 messages for the gap paths (`format.cldr.*`), each with a note. It is new catalogue content, not a change, so there is no `english-changes` file.
