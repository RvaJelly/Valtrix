# F1a. Engine, build and checks: report

- Branch: `worldwide-f1a`, from wave 0.1 base `e074a3fa82795e7f04107b132de0d6ffd376c044`.
- Handover commit (the checks below passed on it): `247931938d0de0b183584c3a8f8744dea8bf78d1`, after the second
  review's fix (the twins test, below). The earlier handovers were `8bdbc30876ec38438934204cc87f77b72a009887` (first
  review's fixes) and `4c1d392cd145fedd679d5a7fd62c9ae9e0cd38ff`.
- Date: 2 December 2026, with a re-check and the second review's fix on 3 December. Node 22.23.4 (ICU 78.3,
  Unicode 17.0), TypeScript 6.0.3.
- English changes: none. No catalogue under `i18n/en/` was added or changed, and no file outside `i18n/` was
  changed. Every changed path is one F1a owns, and each one is a new file.

## Second review fix: the twins test (3 December)

The review of the wave 0.2 merge had one blocking finding against F1a, and it held. Commit `2479319`, in
`i18n/tests/twins.test.mjs`, the new fixture `i18n/tests/fixtures/engine/twins-0.1.json` and `i18n/README.md`
(Tests). No code under `tools/` or `core/` changed, and no English changed.

- **Reproduced.** On `worldwide-merge-0.2` (`f21bf8e`), whose regenerate step added F4's ten new identical files,
  `i18n/twins.json` lists 143 files. The old test fails there with `143 !== 133`; the other four twins tests pass.
  `check.mjs --twins` passes there (143 listed, 0 differ).
- **The fix.** The repository test no longer pins the list as it was in wave 0.1. It checks that:
  - the list is sorted and names no path twice;
  - every listed file is identical in both apps (`checkTwins(...).differ` is empty);
  - every file of the first list that is still identical in both apps is still listed. The first list is kept as
    `tests/fixtures/engine/twins-0.1.json` (the 133 files of `coach-texts.md`), and a separate test checks it has
    133 sorted entries, `legal-content.ts` and `format.ts` among them.
- **Why this reading.** The list grows at every train merge (`--twins --write`). A file leaves it only through
  `--allow`, which the tool accepts only for a listed file that differs or is missing. So a file of the first list
  that is still identical and no longer listed can only be a mistake, and a removal the conductor makes with
  `--allow` (and a reason in `TRAINS.md`) does not break the test. The `units.ts` exclusion is gone: a later package
  may make the two copies identical, and the fixture tests already cover `--write`.
- **Verified on both trees.** On this branch: 5 of 5 pass. On `f21bf8e` with the new test and fixture copied in:
  5 of 5 pass. Planted on `f21bf8e`: `src/lib/format.ts` removed from `twins.json` while identical fails the test,
  naming the file; `src/lib/zones.ts` changed in the client app and removed with `--twins --write --allow` passes.

Checks on `2479319`, between 14:17 and 14:19 UTC on 3 December:

| Command | Result | Time |
|---|---|---|
| `node --test --test-concurrency=2 'i18n/tests/**/*.test.*'` | pass: 107 tests, 106 passed, 0 failed, 1 skipped (the pruning test with F1b's own packs, which needs F1b's formatters; this branch does not have them) | 28.4 s |
| `node i18n/tools/build.mjs --app coach` | pass (0 keys yet; web and phones: `en`) | 3.4 s |
| `node i18n/tools/build.mjs --app client` | pass (0 keys yet; web and phones: `en`) | 3.3 s |
| `npx tsc --noEmit` in `apps/coach` | pass, no error | 12.3 s |
| `npx tsc --noEmit` in `apps/client` | pass, no error | 10.0 s |
| `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json` | pass, no error | 0.8 s |
| `node i18n/tools/check.mjs` | pass (0 messages, 0 errors, 0 warnings) | 0.2 s |
| `node i18n/tools/check.mjs --twins` | pass (133 listed, 0 differ) | 0.2 s |
| `npx eslint src/i18n/generated` in `apps/coach` and `apps/client` (extra) | pass, 0 problems | 2.4 s, 2.4 s |
| `node --test i18n/tests/twins.test.mjs` on `f21bf8e` with the new test and fixture (extra) | pass, 5 of 5 (the old test: 1 failure, `143 !== 133`) | under 1 s |

## Review fixes

The review of the first handover (`d7b594b`) had one blocking and three minor findings. Each was checked before it
was fixed, and all four held. Every change is in a file F1a owns, and no English changed.

**1. Functions packs lost region and digit data (blocking).** Commit `623b869`, in `tools/lib/prune.mjs`,
`tools/lib/functions.mjs` and `tests/build.test.mjs`.

- **Reproduced.** I built a tree of F1a (`d7b594b`) with F1b (`71460dd`) and pruned the packs against the message
  `{who} booked a session on {day, date, short} at {at, time, short}`. The pruned `en` pack kept 11 of 114
  overlays: AU, CA, NZ and SE fell back to the US format, for example "11/3/2026" for "03/11/2026". `gu` with
  `gujr`, `ta` with `tamldec` and `ar` in MA lost their digits or marks.
- **A second loss.** The same pruning dropped the pack's `digits` field. F1b's `serverPrefs` reads that field for a
  language's default digits (DESIGN 4.1), so `bn` on the server would have shown Latin digits instead of Bengali.
- **The fix.** Pruning now keeps or drops whole top-level fields only. A field that is read at all is kept with
  every child, so nothing keyed by region or numbering system can be lost. The fields dropped are region and
  language names, zone cities, units, currencies, lists and the like.
- **The battery.**
  - Every server message is rendered over its sample values, in the language's region, with both hour cycles and
    every numbering system the pack names.
  - The formatter calls those renders make are replayed under every region the read fields name (the overlays),
    every numbering system Intl knows (78), every first day and five time zones.
  - F1b's `serverPrefs` runs for every region in the battery or in `regions.json`.
  - All of it runs again on the smaller pack, and any difference or failure keeps the whole pack.
  - The build prints, per language, the fields it dropped.
  - The code still names none of F1b's fields.
- **Checked against F1b's real data.** In the F1a and F1b tree, all 99 packs were pruned and then rendered through
  the full and the pruned pack, and the two were compared. The comparison covered every region of `regions.json`
  with both hour cycles, every numbering system, and `serverPrefs` per region: 350,064 comparisons for the message
  above and 3,917,628 for a set of 12 messages covering the date, time, relative, number, percent, compact and
  plural forms. There were no differences.
- **Speed and size.** A `--functions` build with all 99 languages visible and six server messages took 35 s. The
  largest pack, `en`, is 11.7 KB.
- **New tests in `build.test.mjs`.**
  - A stub formatter that keys its data by region overlay (with a `^` chain), by numbering system, and with month
    names that only one region's pattern needs. The test renders AU, CA, SE, XK and NZ, and the `gujr` and `beng`
    digits, through the full and the pruned pack. It also checks that `serverPrefs` gets the same answers from both.
  - Whole packs are kept when the formatters list the pack's keys or fail.
  - A test with F1b's own formatters and packs: `en`, `gu`, `ta`, `bn`, `ar`, `fr` and `zh-Hant`, every region,
    every digit system the pack has, and `serverPrefs`. It is skipped until F1b's formatters are present. In the F1a
    and F1b tree it passes in 4.7 s.
  - With the old `prune.mjs`, all three tests fail.

**2. Status counted every `format.cldr.*` key for every language (minor).** Commit `b7ef98e`, in
`tools/lib/sources.mjs`, `checks.mjs`, `kits.mjs`, `kit-main.mjs` and `tests/check.test.mjs`.

- **The problem.** `computeStatus` and `kitKeys` used `exclude: []`, so a language with full CLDR data (an empty
  `gaps`) stayed hidden until all 99 gap words were translated.
- **The fix.** A new `neededKeys(i18nDir, code, locales)` keeps, of `format.cldr.*`, only the paths in the
  language's own pack's `gaps`. Before F1b's data exists, it keeps none of them.
- **Where it applies.**
  - `--status`, for `missing`, `stale` and `machine`.
  - `--locale`, so `--group` no longer reports a gap the language does not have as `missing`.
  - Kit rows.
- **Test.** `fr` with no gaps has 0 missing. `ru` with one gap has 1 missing, and `--group` reports only that key.
  Kit 2 follows the same rule.

**3. `./generated/loaders` did not resolve for TypeScript or Node (minor).** Commit `8bdbc30`, in
`tools/lib/codegen.mjs` and `app.mjs`.

- **Reproduced.** A probe file in `apps/coach/src/i18n/` importing `./generated/loaders` gave TS2307 under the app's
  tsconfig.
- **The fix.** The build now also writes `loaders.ts`. It has the same three exports and types as the platform
  files, lists no language and has no `require`. Metro always takes `loaders.web.ts` or `loaders.native.ts` first.
  TypeScript and Node tests get this file.
- **Result.** With it, the probe type-checks, and passes ESLint.
- **Docs.** `i18n/README.md` documents the fallback.

**4. Nothing generated carried the peek bundles' hash (minor).** Also in commit `8bdbc30`.

- `keys.ts` now exports `PEEK_KEYS` (`readonly Key[]`, in key order) and `PEEK_HASH`, the hash a peek bundle
  carries and `readBundle` expects.
- The build test compares them with the peek bundle.

## What changed

**Core (`i18n/core/`).** These files implement the contract in `types.ts`, which is unchanged.

- `message.ts` is the parser for DESIGN 1.3's ICU subset. It refuses `choice`, free date patterns and other unsupported
  styles, with messages that say what to use instead. It compiles to the Part tuples, resolves `{@key}` references
  (an unknown key or a cycle is an error), and has `describe` for argument kinds, tags and refs.
- `render.ts` renders plurals through the injected `PluralFn`, which gets the operand string. `=n` cases are tried
  first. It also handles compact `#`, nested select and tags.
- `bidi.ts` places the isolates. FSI and PDI go around text and name arguments, and LRI and PDI around `ltr`
  arguments. In `plain` mode for a right-to-left language, `ltr` values get LRM … LRM.
- `locale.ts` covers every matching rule of DESIGN 2.2.
- `fold.ts` does search folding with a cached collator: Turkish dotted and dotless i, width and digit folding.
- `text.ts` has the graphemes and text operations, driven by tables that `tools/lib/text-tables.mjs` computes from
  Node's Unicode data.
- `index.ts` holds `createI18n` and `readBundle`. `readBundle` refuses a bundle built for another key list.

**Language list.** `i18n/locales.json` has 101 entries, `en-XA` and `ar-XB` included. Each entry has every field of
DESIGN 3 except `fonts`.

**Build (`i18n/tools/build.mjs`, `tools/lib/*`).**

- **Node guard.** The build stops with a clear message under Node 22.18.
- **`--app coach|client`** writes everything DESIGN 1.5 lists:
  - `keys.ts` (`Args` types per DESIGN 1.5), `en.ts`, `bundles/` and `bundles/peek/` (key order, key-list hash, missing
    and stale counts, English filling);
  - `loaders.web.ts` (`visible`), `loaders.native.ts` (`visibleOnPhones`), the `loaders.ts` fallback for TypeScript
    and Node (no language), and `languages.ts`;
  - `PEEK_KEYS` and `PEEK_HASH` in `keys.ts`;
  - `core/` (imports without `.ts`) and `data/` (`text-tables.json`, plus the F1b files once they exist);
  - `checks.json` in pseudo builds.
  - It reads `EXPO_PUBLIC_I18N_ALL` and `EXPO_PUBLIC_I18N_PSEUDO`.
- **`--functions`** writes `supabase/functions/_shared/i18n/` (DESIGN 7.1). It holds the core with `.ts`
  specifiers, one pack per visible language, and `packs.ts` with one literal JSON import per language. A pack over
  40 KB fails.
- **`--site`, `--store`, `--native`** call `tools/lib/targets/<t>.mjs` when it exists and print `skipped: <t>`
  otherwise.
- **Other options.** `--check` compares instead of writing. `--memory [--locale]` fills messages from the same
  language's existing translations as `by: "memory"`. `--out` redirects the output.
- Every git-ignored folder the build writes gets a `.gitignore` holding `*`.
- The generated TypeScript passes the apps' ESLint with no blanket `eslint-disable`. The loaders turn off
  `@typescript-eslint/no-require-imports` only, and only when they hold a `require()`.

**Checks (`i18n/tools/check.mjs`, `tools/lib/checks.mjs`, `check-main.mjs`).**

- **Plain run.** Every catalogue: shape, keys, references, parsing, argument kinds, plural categories (once
  `i18n/data/plural-categories.json` exists), select branches, tags and `max`.
- **`--locale <code>`** adds DESIGN 13.3: stale, missing, args, tags, refs, `code-bare`, `count-dropped`, length and
  long words by `fit`, script, same-as-English, glossary, name touches, punctuation, and `native-unchecked` against
  `kits/<code>/returned-*.csv`.
- **`--locale en`** runs the English checks.
- **Twins.** `--twins` checks the list; `--twins --write [--allow <path>]` updates it.
- **Other modes.** `--group <n>`, `--glossary <code>` and `--status <code> [--write]` (DESIGN 13.6).
- **Lock.** `--lock` writes `en.lock.json`. Once that file exists, DESIGN 14 is enforced: notes, the lock with the
  `en-changes.json` chain, and unused keys as errors in the namespaces of 10.3.
- **`--all-warnings`** also shows recorded warnings.

**Pseudo-locales (`i18n/tools/pseudo.mjs`, `tools/lib/pseudo.mjs`), per DESIGN 11.**

- `en-XA` grows each message by its `fit` class and stops at `max`.
- `ar-XB`:
  - RLM first;
  - RLO and PDF on literal parts only;
  - formatter output and `#` inside LRI and PDI;
  - Arabic's six plural categories, with prefixed branches.

**Native kits (`i18n/tools/kit.mjs`, `tools/lib/kits.mjs`, `csv.mjs`), per DESIGN 13.5.**

- **What each kit holds.**
  - Kit 1, for wave A: `legal.short.*`, `content.health.*` and every message with a name argument.
  - Kit 2, for `zu`, `af` and `xh`: every other translatable message.
- **Files.** Each kit is a CSV with a byte-order mark and CRLF, and an HTML page with `lang` and `dir` on the
  translations, dark mode and no script.
- **`--import`** applies only `kits/<l>/returned-YYYY-MM-DD.csv`. It marks accepted rows `by: "native"` and lists the
  rows it refused.

**Other files.**

- `i18n/twins.json` holds the 133 files of `coach-texts.md` "Files shared byte-for-byte", checked against that list.
  The same list is kept as `tests/fixtures/engine/twins-0.1.json` for the twins test.
- `i18n/README.md` documents the layout, the build outputs, the W1 target context, the check codes, the file formats
  and the kits.
- Tests: `i18n/tests/{message,render,bidi,locale,fold,text,build,check,pseudo,kit,twins}.test.mjs`.
- Fixtures under `i18n/tests/fixtures/engine/`: `helpers.mjs` and a small `repo/` with catalogues, translations,
  status files and app files.

## Checks

All checks ran on `8bdbc30` between 23:45 and 23:55 UTC on 2 December 2026, after the review fixes. The first
handover's run, on `4c1d392` at about 20:25 UTC, also passed, with 101 tests.

| Command | Result | Time |
|---|---|---|
| `node --test --test-concurrency=2 'i18n/tests/**/*.test.*'` | pass: 106 tests, 105 passed, 0 failed, 1 skipped (the pruning test with F1b's own packs, which runs once F1b's formatters are present) | 25.2 s |
| `node i18n/tools/build.mjs --app coach` | pass (0 keys yet; web and phones: `en`) | 2.6 s |
| `node i18n/tools/build.mjs --app client` | pass (0 keys yet; web and phones: `en`) | 2.5 s |
| `npx tsc --noEmit` in `apps/coach` | pass, no error | 9.2 s |
| `npx tsc --noEmit` in `apps/client` | pass, no error | 7.7 s |
| `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json` | pass, no error | 0.6 s |
| `node i18n/tools/check.mjs` | pass (0 messages, 0 errors, 0 warnings) | 0.1 s |
| `node i18n/tools/check.mjs --twins` | pass (133 listed, 0 differ) | 0.1 s |
| `npx eslint src/i18n/generated` in `apps/coach` (extra) | pass, 0 problems | 1.7 s |
| `npx eslint src/i18n/generated` in `apps/client` (extra) | pass, 0 problems | 1.8 s |

**Extra runs with F1b.** These ran in a scratch tree holding `i18n/` from `8bdbc30` with F1b's files from `71460dd`.
The two packages share no file.

| Run | Result | Time |
|---|---|---|
| F1a's eleven test files | 105 of 106 pass, the F1b pruning test included. The twins test fails only because the scratch tree has no `apps/` or `docs/`, and it passes in the worktree. | 32.8 s |
| `build.mjs --functions` with all 99 languages visible and six server messages | pass: every pack pruned, none kept whole; largest `en.json`, 11.7 KB | 34.7 s |
| Full pack against pruned pack: 99 languages, every region of `regions.json` × 2 hour cycles, every numbering system, `serverPrefs` per region | 0 differences in 350,064 comparisons (one message) and 316,576 (12 messages, 8 languages); an earlier run of the 12 messages over all 99 languages: 0 in 3,917,628 | 24 s, 17 s |
| A probe importing `./generated/loaders` and `PEEK_HASH` in `apps/coach`, over the fixture build: `tsc --noEmit` and ESLint | pass. Without `loaders.ts`: TS2307 | 9 s |

Notes on the checks:

- **Test workers.** The test command runs with `--test-concurrency=2`, the session's limit on 4 shared CPUs.
  Otherwise it is the plan's command.
- **Empty catalogues.** The repository has no catalogues yet, so the real-repo build and check runs are mostly
  empty. The engine fixtures cover the behaviour:
  - the fixture build's output type-checks in `apps/coach`;
  - its functions output type-checks with module `esnext` and bundler resolution;
  - the core, with its types stripped and joined, compiles under `hermesc`.
- **Graphemes.** Graphemes were compared with `Intl.Segmenter`: a full code-point sweep in 5 contexts and 300,000
  random strings found no difference. The test keeps `KNOWN_DIFFERENCES = []` and sweeps the BMP and the emoji
  planes.
- **Other targets.** `node i18n/tools/build.mjs --functions --site --store --native` into a temporary `--out` passed.
  It wrote `en.json`, `packs.ts`, `core/` and `data/`, and printed `skipped:` for the three W1 targets.

### Re-check on 3 December

A second run of the review-fix step found the four fixes already committed and pushed (`623b869`, `b7ef98e`,
`8bdbc30`, this report at `fc42beb`). It checked each fix again, ran every check of the spec again, and re-ran the
F1b comparisons against F1b's second handover (`c2b6367`), which changed every pack after the runs above. No code
changed: the handover stays `8bdbc30`. The spec's checks ran on `fc42beb`, whose tree differs from `8bdbc30` only in
this report, between 00:33 and 00:37 UTC.

| Command | Result | Time |
|---|---|---|
| `node --test --test-concurrency=2 'i18n/tests/**/*.test.*'` | pass: 106 tests, 105 passed, 0 failed, 1 skipped (the F1b pruning test, as above) | 24.8 s |
| `node i18n/tools/build.mjs --app coach` | pass (0 keys yet; web and phones: `en`) | 2.7 s |
| `node i18n/tools/build.mjs --app client` | pass (0 keys yet; web and phones: `en`) | 2.6 s |
| `npx tsc --noEmit` in `apps/coach` | pass, no error | 10.5 s |
| `npx tsc --noEmit` in `apps/client` | pass, no error | 20.1 s |
| `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json` | pass, no error | 0.7 s |
| `node i18n/tools/check.mjs` | pass (0 messages, 0 errors, 0 warnings) | 0.2 s |
| `node i18n/tools/check.mjs --twins` | pass (133 listed, 0 differ) | 0.2 s |
| `npx eslint src/i18n/generated` in `apps/coach` and `apps/client` (extra) | pass, 0 problems | 1.9 s, 6.0 s |

**With F1b's second handover.** A scratch tree held this branch (`fc42beb`) with every file F1b changed, taken from
`c2b6367`. The two packages share no file.

| Run | Result | Time |
|---|---|---|
| F1a's eleven test files | pass: 106 of 106, the F1b pruning test included (4.6 s) | 30.9 s |
| `build.mjs --functions`, all 99 languages visible, six probe server messages (every date style, time, number styles, plural, compact plural, relative) | pass: all 99 packs pruned, none kept whole. Every pack dropped `v`, `cldr`, `region`, `native`, `currencies`, `languageNames`, `lists`, `ranges`, `regionNames` and `units`; 94 also `zoneCities`, 19 `transforms`, and `ja`, `zh-Hans` and `zh-Hant` `months` (their date styles use month numbers). Every pack kept `overlays`, `numbers`, `digitChars` and `digits` where it has them. Largest `en.json`, 11.3 KB | 54.1 s |
| Each built pack against its whole pack: 99 languages, all 260 regions of `regions.json`, both hour cycles, the pack's own and four other numbering systems, three sets of values, every probe message, and `serverPrefs` per region | 0 differences in 4,799,340 comparisons | 303 s |
| The finding's cases through the built (pruned) packs | `en`: US "11/3/2026", AU, KE and SG "03/11/2026", CA "2026-11-03", NZ and IE "3/11/2026". `gu` with `gujr`: "૩/૧૧/૨૦૨૬ at ૧૯:૦૦", "૧,૨૩૪.૫". `ta` with `tamldec`: "௩/௧௧/௨௦௨௬" | under 1 s |
| `check.mjs --status` with F1b's packs and the probe messages | `fr` (no gaps): 6 missing, the probe messages only. `ts` (14 gaps): 20. `ss` (90 gaps): 96 | under 1 s each |
| A probe in `apps/coach/src/i18n/` importing `bundles`, `peeks` and `locales` from `./generated/loaders` and `KEY_HASH`, `PEEK_HASH` and `PEEK_KEYS` from `./generated/keys` | `tsc --noEmit` and ESLint pass. With `loaders.ts` removed: TS2307 | 9.0 s |

## Readings of the spec

These are the readings I took where DESIGN or the plan left a choice.

**Width, budgets and English checks.**

- **Width.** Width is graphemes × the script class's factor (DESIGN 6.4). It is × 1.2 more when the class keeps
  upper case in DESIGN 6.2's Uppercase column (Latin, Cyrillic, Armenian), because capitals are wider.
- **Budget.** The budget is the `fit` ratio × the English width, never below the floor.
- **Missing `fit`.** A message with no `fit` is measured as `body`.
- **Short `body` and `long`.** When the English is 10 graphemes or fewer, `body` and `long` get at least 2×, the same
  growth `en-XA` uses. Without this, every short sentence warns.
- **Long words.** The long-word warning is skipped for `cjk` and `sea` script classes, which are written without
  spaces.
- **Unused keys.** The scan is F1a's own. It runs a regular expression over string literals in `apps/*/src`, plus the
  `{@key}` references, limited to `shared`, `coach`, `client`, `language`, `errors.app` and `format.app`. It does not
  use F1c's ESLint scanner, which F1a cannot read.
- **Digits.** The digit allow-list for English is `DIGIT_ALLOW` in `tools/lib/checks.mjs`.
- **No style-guide check.** No check reads a style-guide section. Punctuation uses the glossary's optional `quotes`.

**Formats, groups and status.**

- **Format packs.**
  - A gap is filled with the language's `format.cldr.<path>` message, or English when that message is missing.
  - `format.cldr.*` is not a message in app bundles. It fills format packs only.
- **Groups.**
  - Group ids are `g1`, `g2` and so on, and `--group` also accepts `3` or `G3`.
  - `--lock` proposes groups of whole files of about 550 messages, never over 800. The last group may be under 300.
  - `--lock` also writes `en-changes.json` (`[]`) and `groups.json` when they are absent.
- **Status.** A review finding is open until it is `accepted`, or `rejected` with a reason.
  - "The script draws" on the web comes from the screens review. RTL-phone item 9 affects phones only.
  - `visibleOnPhones` needs item 11. For right-to-left languages it also needs items 1 to 7, and item 8 for Urdu.

**Kits and the functions packs.**

- **Kit 2** holds no key that kit 1 has, so no message is sent twice.
- **Native marks.** Only `kits/<l>/returned-*.csv` backs a native mark. The generated `kit-<n>.csv` does not.
- **Functions packs.** These are pruned without naming F1b's fields. Review fix 1 above has the details.
  - Only whole top-level fields are dropped. A field that F1b's formatters or `serverPrefs` read is kept with every
    child.
  - The battery covers every region the read fields name and every numbering system.
  - The battery runs again on the smaller pack, and the whole pack is kept on any difference.
  - Until F1b's formatters exist, every pack is kept whole.
- **Gap words.** Of `format.cldr.*`, a language needs only the paths in its own pack's `gaps`. The status, `--locale`
  and the kits count only those.

## Left

- Nothing from F1a's spec is left.
- **Real-catalogue runs.** The behaviour on real catalogues starts when wave 0.2 and later packages add them.
- **App scripts.** The apps need `npm run i18n` and `postinstall` scripts that call the build. Those files are under
  `apps/`, which F1a does not own.

## For the conductor

- **`locales.json` shape.** It is an array of language objects. The pseudo entries carry `pseudo: true`,
  `formatsFrom` and `pluralFrom`. F1b's tools should read that shape.
- **File formats F1a defined.** F1a defined the formats of `status/<l>.json`, `review/<l>/*.json`,
  `status/rtl-phone.json`, `glossary/*.json` and `groups.json`. They are written down in `i18n/README.md`. Later
  packages that write these files should follow them.
- **Group ids.** Status and groups use lower-case `g1` keys where DESIGN writes `G1`. `--group` accepts both.
- **F1c's lint config.**
  - If F1c's rules reach `src/i18n/generated/`, F1c's config should ignore that folder. The folder already passes
    the stock Expo config with no blanket disable.
  - The unused-key scan is F1a's own. If F1c ships a key scanner, the two could be joined later.
- **App scripts.** The apps' `npm run i18n` and `postinstall` scripts (`node ../../i18n/tools/build.mjs --app <app>`)
  are for a package that owns `apps/*/package.json` to add.
- **Contract.** No problem was found with `i18n/core/types.ts`.
- **Twins test.** `twins.test.mjs` now holds as `i18n/twins.json` grows at train merges. It fails only when a listed
  file differs, the list is unsorted or names a path twice, or a file of the first 133 is dropped while still
  identical. Removals made with `--twins --write --allow` (for files that differ or are gone) keep it passing.
- **After the wave 0.1 merge.**
  - `build.test.mjs` then runs the pruning test against F1b's own formatters and packs.
  - The functions build passes F1b's `serverPrefs` (from `core/format/server.ts`) to the pruning, along with
    `createFormatters`.
  - If F1b renames either export, packs are kept whole, which is safe.
- **For F4.**
  - `src/i18n/runtime.ts` can `import { bundles, peeks, locales } from './generated/loaders'` with the apps' tsconfig
    unchanged.
  - `peek()` should pass `PEEK_HASH` from `./generated/keys` to `readBundle`.
  - The pruned functions pack is the pack `serverPrefs` should get on the server. It keeps the default digits and
    every overlay.
