# F1a. Engine, build and checks: report

- Branch: `worldwide-f1a`, from wave 0.1 base `e074a3fa82795e7f04107b132de0d6ffd376c044`.
- Handover commit (the checks below passed on it): `4c1d392cd145fedd679d5a7fd62c9ae9e0cd38ff`.
- Date: 2 December 2026. Node 22.23.4 (ICU 78.3, Unicode 17.0), TypeScript 6.0.3.
- English changes: none. No catalogue under `i18n/en/` was added or changed, and no file outside `i18n/` was
  changed. Every changed path is one F1a owns, and each one is a new file.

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
  - `loaders.web.ts` (`visible`), `loaders.native.ts` (`visibleOnPhones`) and `languages.ts`;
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
- `i18n/README.md` documents the layout, the build outputs, the W1 target context, the check codes, the file formats
  and the kits.
- Tests: `i18n/tests/{message,render,bidi,locale,fold,text,build,check,pseudo,kit,twins}.test.mjs`.
- Fixtures under `i18n/tests/fixtures/engine/`: `helpers.mjs` and a small `repo/` with catalogues, translations,
  status files and app files.

## Checks

All checks ran on `4c1d392` at about 20:25 UTC.

| Command | Result | Time |
|---|---|---|
| `node --test --test-concurrency=2 'i18n/tests/**/*.test.*'` | pass: 101 tests, 0 failed | 26.9 s |
| `node i18n/tools/build.mjs --app coach` | pass (0 keys yet; web and phones: `en`) | 2.8 s |
| `node i18n/tools/build.mjs --app client` | pass (0 keys yet; web and phones: `en`) | 3.0 s |
| `npx tsc --noEmit` in `apps/coach` | pass, no error | 10.7 s |
| `npx tsc --noEmit` in `apps/client` | pass, no error | 8.6 s |
| `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json` | pass, no error | 0.6 s |
| `node i18n/tools/check.mjs` | pass (0 messages, 0 errors, 0 warnings) | 0.1 s |
| `node i18n/tools/check.mjs --twins` | pass (133 listed, 0 differ) | 0.2 s |
| `npx eslint src/i18n/generated` in `apps/coach` (extra) | pass, 0 problems | 1.9 s |
| `npx eslint src/i18n/generated` in `apps/client` (extra) | pass, 0 problems | 1.9 s |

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
- **Functions packs.** These are pruned without naming F1b's fields:
  - the server messages render through F1b's formatters over a battery of values, with the pack behind a recording
    proxy;
  - the fields that were read are kept;
  - the battery is rendered again, and the whole pack is kept on any difference.
  - Until F1b's formatters exist, every pack is kept whole.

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
