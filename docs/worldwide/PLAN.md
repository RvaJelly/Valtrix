# Release C (worldwide languages): work plan

The steps that build Release C as designed in `docs/worldwide/DESIGN.md`, for a conductor and a team of agents
working in parallel. Ryan's picks are in `docs/worldwide/DECISIONS.md`; the facts about today's code are in
`docs/worldwide/inventory/`. Written 2 December 2026 on branch `worldwide` and revised the same day after three
reviews (DESIGN.md, "Review answers"); line numbers are as of commit `0873c49`.

Order: P0, then Train 0 (foundation, three waves, reviewed), Train 1 (shared screens, server, web), Train 2 (coach
screens), Train 3 (client screens), Train 4 (English freeze, four waves), Trains 5 to 8 (translation waves A to D),
Train 9 (sweeps and release), Train 10 (WhatsApp reminders, later). Every train ends with a merge and a verification.
A package is sized for one agent session: 300 to 800 strings, or about 3,000 to 6,000 lines read and changed.

## Rules for every package

1. **Branch.** Start from `worldwide` at the commit the conductor names for the train or wave. Work on
`worldwide-<id>` (lower case, for example `worldwide-f1a`). Not `worldwide/<id>`: git cannot hold a branch `worldwide`
and a branch under `worldwide/` at once. 2. **Read first.** `docs/worldwide/DECISIONS.md`, the DESIGN.md sections the
package names, and the inventory sections it names. Read every file before changing it. 3. **Own only what is
listed.** A package changes only the files it owns and creates new files only at the paths it lists. `apps/*/x` means
both apps' copies. Within one wave no two packages own the same file (the conductor checks this before the wave
starts). A file identical in both apps (listed in `i18n/twins.json`) has one owner, who changes both copies the same
way; `node i18n/tools/check.mjs --twins` fails otherwise. Where a package owns only part of a file ("the units page
only"), it changes nothing else in it. Everything else is read-only. A file may have owners in several trains, one
after another (F6b and C2 both change coach `(tabs)/_layout.tsx`): trains merge in order, so each starts from the last
one's result. 4. **Catalogues.** A package writes only the catalogue files it owns
(`i18n/en/<namespace>/<area>.json`). If it needs a word another catalogue has, it adds its own key; identical English
is merged by translation memory, not by sharing keys across owners. A sentence that quotes a label of another
catalogue uses a `{@key}` reference (DESIGN 1.3). 5. **Never touch:** `apps/*/src/components/legal/legal-content.ts`;
an existing migration (new files only); the live Supabase project; any network service other than the npm registry
(packages that add a dependency or fetch font files) and GitHub (pushes and, in Train 9, workflow runs); the owner
centre (`apps/*/src/components/owner/**`, `apps/*/src/app/(app)/owner/**`, `apps/*/src/lib/owner*.ts*`,
`apps/*/src/components/owner-entry.tsx`) unless listed. Generated files (DESIGN.md appendix A) change only through the
tool that makes them; `e2e/fake/schema.json` is generated and never committed. These belong to the conductor once
their first version has merged, and change only at merges: `i18n/core/types.ts`, `i18n/tsconfig.json`,
`i18n/legal-pin.json`, `i18n/literals-baseline.json`, `i18n/twins.json`, `i18n/en/errors/server.json`,
`i18n/data/error-map.json`, `e2e/snapshots/en/**`, `e2e/known.json` (entries are only removed), `site/src/i/l/*.json`,
`store/listings/*.json` and `store/whats-new/*.txt` other than `en`, `apps/*/config/locales/*.json`, and
`docs/worldwide/TRAINS.md`. 6. **Signatures.** Never change an export that files you do not own use, unless the change
is backwards compatible. An exported English constant that others' files pass or compare (for example `TRY_AGAIN`,
`apps/coach/src/lib/errors.ts:89`) keeps its name and text; the function that receives it translates it. 7.
**Dependencies.** Only the packages that say so add dependencies: in the apps with `npx expo install <package>`
(`apps/*/AGENTS.md`), elsewhere with an exact version. Never install anything globally. Within one wave, at most one
package changes an app's `package.json` and `package-lock.json`. 8. **English.** Moving a text into a catalogue keeps
its English exactly, except what the package is told to change. Any other change to English wording, any screen whose
pixels change, and any sentence built from pieces that becomes one message goes into
`docs/worldwide/english-changes/<id>.json` (owned by that package), in the shape of DESIGN 12.1: `[{ "app", "screen",
"key", "before", "after", "why", "kind": "change" | "pixels" | "assembled" }]`. The English diff reads only the
package's own file and fails on anything not listed. 9. **Screens in the harness.** From Train 1 on, a package that
owns screens adds their states to `e2e/screens/<app>/<area>.mjs` and their data to `e2e/fixtures/<app>-<area>.mjs`
(both owned by that package), in a first commit that changes no app code, so the English diff compares the same states
before and after. A screen state loads `e2e/fixtures/base.mjs` and its own area's fixture only. Ids are UUIDs that
start with the area's prefix. An RPC handler is defined once across all fixtures, and a fixture that adds one also
exports calls for it (`export const contract = { <fn>: [{ as: <auth.users id> | null, args }] }`), which
`e2e/tools/contract.mjs` replays against the real function. An error answer names a key, and its sentence comes from
`i18n/en/errors/server.json`, never retyped (DESIGN 12.1). 10. **Checks.** Before the handover (rule 12), run the
package's own checks and `node scripts/worldwide-gate.mjs` (from wave 0.2 on; from Train 1 on with `--strict`).
Packages that change screens also run `node e2e/run.mjs english --base <base commit>`: in `en`, any text, dialog,
accessibility-tree or pixel difference fails unless `english-changes/<id>.json` lists it. 11. **Push often.** Push
work in progress to `worldwide-<id>` after every working step, with no checks needed (`DECISIONS.md:69`: a container
can disappear). CI on a package branch reports and blocks nothing (DESIGN 12.4). Small commits with plain messages,
ending with the attribution lines your session gives you. Never force-push. Never commit secrets, `.env` files,
`node_modules` or generated folders. 12. **Hand over.** The handover is a commit on which rule 10's checks passed.
After it, commit `docs/worldwide/reports/<id>.md` alone (what changed, each check with its result and time, anything
left, any English change, and the SHA of the commit the checks passed on), push, and give the conductor the SHA of
that report commit in the final message. Translation packages of Trains 5 to 8 write a short report too (hard choices,
the warnings left and why, words the glossary or style guide should settle): the step 3 reviewers and the conductor
read it, and the handover commit's message carries the check results (amended 29 December 2026: their briefs asked for
the report).

## The conductor

The conductor runs P0, starts each wave, merges and verifies, and keeps `docs/worldwide/TRAINS.md` (a log it owns:
date, base commit, packages and their handover SHAs, merge commit, gate result with times, follow-ups). For every
wave or train:

1. **Start.** Name the base commit of `worldwide`. Check that no two of the wave's packages list the same file. Add
   the base commit and the packages it starts to `TRAINS.md`, commit and push `worldwide`. Then start the packages,
   in parallel where the wave says so, giving each this file's section for it.
2. **Merge.** For each handover SHA, check that `git diff --name-only <base> <sha>` lists only files the package owns,
   its english-changes file and its report. Make `worldwide-merge-<wave>` (for example `worldwide-merge-0.2`) from the
   base, merge each SHA into it with `git merge --no-ff`, in the order listed, and push it. A conflict or a file
   outside a package's list goes back to that package.
3. **Check, then regenerate.** On the merged tree, first the checks, each once its tool exists: `node
   i18n/tools/check.mjs --twins`; `node i18n/tools/literals.mjs --check`; `node e2e/run.mjs english --train`. A
   failure goes back to the package that owns the file. Only when they pass, the write modes, each once its tool
   exists: `node i18n/tools/raises.mjs --write`; `node i18n/tools/check.mjs --twins --write` (it adds files and
   refuses to remove one unless given `--allow <path>`, which the conductor uses only with the reason written into
   `TRAINS.md`); `node i18n/tools/literals.mjs --write` (it only lowers counts); in translation trains `node
   i18n/tools/build.mjs --memory`; `node i18n/tools/build.mjs --site --store --native`; `node e2e/run.mjs english
   --write`. Commit these as "Merge step: regenerate" and push `worldwide-merge-<wave>`.
4. **Gate.** `node scripts/worldwide-gate.mjs --train --strict` (waves 0.1 and 0.2: without `--strict`). Fix nothing
   by hand: a failure goes back to the package that owns the file, which pushes a fix and a new handover SHA, and the
   conductor merges again.
5. **Review.** Foundation waves: review each package's diff against DESIGN.md. A difference from the design is either
   sent back or, when the design was wrong, recorded in `TRAINS.md` with the reason.
6. **Publish.** Fast-forward `worldwide` to `worldwide-merge-<wave>`, `git push origin worldwide`, and complete the
   entry in `TRAINS.md` (pushed too). `worldwide` moves only here, after the gate.

## P0. Keep the design on GitHub (conductor)

- **Goal.** The design, the plan, the inventories and the contract of wave 0.1 are on GitHub before any package
  starts. Today `docs/worldwide/DESIGN.md`, `docs/worldwide/PLAN.md` and `docs/worldwide/inventory/` are untracked
  on `worldwide` (`git status` shows them as `??`), the way the first build was lost (`DECISIONS.md:3-6,69`).
- **Owns.** `docs/worldwide/DESIGN.md`, `docs/worldwide/PLAN.md`, `docs/worldwide/inventory/*`,
  `docs/worldwide/TRAINS.md` (new), `i18n/core/types.ts` (the contract below, verbatim), `i18n/tsconfig.json` (checks
  `core/` and `data/*.ts` with `allowImportingTsExtensions` and `noEmit`, through the apps' TypeScript).
- **Steps.** Commit these on `worldwide` and push, before anything else in this plan.
- **Checks.** `git status --porcelain docs/worldwide i18n` prints nothing; after `git fetch`, `git rev-parse HEAD`
  equals `git rev-parse origin/worldwide`; `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json`
  passes.
- **Push.** `git push origin worldwide`. Wave 0.1 starts from this commit.

## Train 0. Foundation

Three waves. A wave's packages run in parallel from the same base; the conductor merges them, reviews every diff
against DESIGN.md (conductor step 5) and runs the gate before the next wave starts. Until a step's package has
landed, the gate skips that step and prints `skipped: <step>`; `--strict` turns any skip into a failure.

### Wave 0.1: F1a, F1b, F1c, F2a, F2b, F2d (parallel)

**The contract between F1a and F1b.** They start from the same commit and cannot read each other's code. P0 commits
`i18n/core/types.ts` with exactly these exports; neither package changes it (if it is wrong, tell the conductor, who
changes it between waves). F1b imports from it with `import type` only (Node erases type-only imports, so F1b's tests
run on its own branch). F1a never imports F1b's files: the apps (F4) pass F1b's functions into F1a's `createI18n`,
and F1a's text operations into F1b's `createFormatters`.

```ts
// i18n/core/types.ts
export type Category = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
// n: a number, or the number as shown, in ASCII digits with its visible fraction digits ("1.0"), and for a compact
// number CLDR's compact exponent ("1.2c3") (DESIGN 1.8).
export type PluralFn = (locale: string, n: number | string) => Category;
export type NumberStyle = 'decimal' | 'integer' | 'percent' | 'compact';
export type DateStyle =
  | 'short' | 'medium' | 'long' | 'full' | 'dayMonth' | 'dayMonthShort'
  | 'weekdayDayMonth' | 'monthYear' | 'monthYearGenitive' | 'weekday' | 'weekdayShort';
export type TextContext = 'start' | 'middle' | 'standalone'; // where a relative time sits (DESIGN 4.3)
export type UnitId =
  | 'kilogram' | 'pound' | 'centimeter' | 'inch' | 'milliliter' | 'fluid-ounce' | 'gram'
  | 'kilocalorie' | 'kilometer' | 'mile' | 'hour' | 'minute' | 'second';
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7; // ISO: 1 is Monday, 7 is Sunday
export type FormatPrefs = {
  locale: string; // the app language, a code from i18n/locales.json
  region: string; // ISO 3166 region, already resolved (DESIGN 4.1)
  hourCycle: 'h12' | 'h23';
  firstDay: Weekday;
  digits: string; // CLDR numbering system: 'latn', 'arab', 'deva', ...
  timeZone?: string; // IANA zone; the device's when absent
};
export type FormatPack = { lang: string; gaps: string[]; [field: string]: unknown };
export interface TextOps {
  plain(text: string): string; // compatibility forms to plain forms, every Nd digit to ASCII (DESIGN 4.4, 4.9)
}
export type Part =
  | string
  | [0, string]
  | [0, string, 'ltr']
  | [1, string, NumberStyle]
  | [2, string, DateStyle]
  | [3, string, 'short']
  | [4, string, Record<string, Part[]>]
  | [4, string, Record<string, Part[]>, 'compact']
  | [5, string, Record<string, Part[]>]
  | [6, string, Part[]]
  | [7, string];
export type Compiled = string | Part[];
export type Sign = 'auto' | 'always' | 'exceptZero';
export interface Formatters {
  number(n: number, style?: NumberStyle, opts?: { min?: number; max?: number; sign?: Sign }): string;
  operand(n: number, style?: NumberStyle, opts?: { min?: number; max?: number }): string; // DESIGN 1.8
  date(d: Date | string, style: DateStyle): string;
  time(d: Date | string): string;
  timeRange(start: Date | string, end: Date | string): string;
  relative(d: Date | string, now: Date, context?: TextContext): string;
  unit(n: number, unit: UnitId, width?: 'short' | 'long' | 'narrow'): string;
  duration(seconds: number, width?: 'short' | 'long' | 'narrow'): string;
  money(cents: number, currency: string, opts?: { sign?: Sign }): string;
  list(items: string[], type?: 'and' | 'or' | 'unit'): string;
  regionName(region: string): string;
  languageName(code: string): string;
  currencyName(currency: string, count?: number): string;
  zoneCity(zone: string): string | null;
  parseNumber(text: string): number | null;
  digits(text: string): string;
  firstDay(): Weekday;
  hourCycle(): 'h12' | 'h23';
}
export type CreateFormatters = (
  pack: FormatPack, regions: unknown, prefs: FormatPrefs, text: TextOps,
) => Formatters;
```

F1b exports `pluralCategory: PluralFn` and `pluralCategories(locale: string): Category[]` from `i18n/core/plural.ts`,
`createFormatters: CreateFormatters` from `i18n/core/format/index.ts`, and `serverPrefs` from
`i18n/core/format/server.ts` (the server rule of DESIGN 4.1). F1a exports `createI18n({ locale, dir, bundle, plural,
formatters })` from `i18n/core/index.ts`, which returns `{ t, plain, parts, locale, dir }`, and `textOps(tables):
TextOps` with the grapheme functions from `i18n/core/text.ts`. F1b's tests pass a small `TextOps` stub (ASCII,
Arabic-Indic, Persian and full-width digits). A format pack is `i18n/data/cldr/<lang>.json`. Its `gaps` lists paths,
relative to the key prefix `format.cldr`, of the fields CLDR lacks for that language; every path segment is a valid
key segment (DESIGN 1.4); `build.mjs` replaces the value at each path with that locale's message
`format.cldr.<path>`, English when untranslated.

#### F1a. Engine, build and checks

- **Goal.** The parser, compiled form and renderer; isolation marks; locale matching; search folding with a cached
  collator; graphemes and text tables; `createI18n`; the build driver for every target; the checks of DESIGN 13.3 and
  14; the pseudo-locales; the native kits.
- **Read.** DESIGN 0 to 3, 4.9, 4.11, 7.1, 9.2 to 9.4, 11, 12.2, 13, 14, appendices A and C; `tooling.md` sections 2
  and 8.
- **Owns.**
  - `i18n/locales.json` (every field of DESIGN 3 except `fonts`, which F7 adds), `i18n/README.md`, `i18n/twins.json`
    (first version: the 133 identical files of `coach-texts.md` "Files shared byte-for-byte").
  - `i18n/core/message.ts`, `render.ts`, `bidi.ts`, `locale.ts`, `fold.ts`, `text.ts`, `index.ts`.
  - `i18n/tools/build.mjs`, `check.mjs`, `pseudo.mjs`, `kit.mjs`, `i18n/tools/lib/**` except `lib/targets/**` (W1).
  - `i18n/tests/{message,render,bidi,locale,fold,text,build,check,pseudo,kit,twins}.test.*`,
    `i18n/tests/fixtures/engine/**`.
- **Build targets.** `build.mjs` stops with a clear message under Node 22.18 (DESIGN 1.1). `--app coach|client` writes
  `apps/<app>/src/i18n/generated/` as DESIGN 1.5: `keys.ts`, `en.ts`, `bundles/` and `bundles/peek/`,
  `loaders.web.ts` (languages `visible` on the web) and `loaders.native.ts` (`visibleOnPhones`), `languages.ts`,
  `core/` (a copy with relative imports written without `.ts`) and `data/` as siblings (`regions.json`, `zones.json`,
  `plurals.ts`, `plural-categories.json`, `text-tables.json` computed by `tools/lib/text-tables.mjs`, and once they
  exist `error-map.json`), and in pseudo builds `checks.json` from F1b's `golden.json`. It reads
  `EXPO_PUBLIC_I18N_ALL` and `EXPO_PUBLIC_I18N_PSEUDO` when it runs. `--functions` writes
  `supabase/functions/_shared/i18n/` (DESIGN 7.1: the core, one pack per visible language with only the data its
  server messages use, and `packs.ts` with one literal JSON import per language; a pack over 40 KB fails). `--site`,
  `--store` and `--native` call `i18n/tools/lib/targets/{site,store,native}.mjs` when they exist (W1 writes them) and
  print `skipped: <target>` otherwise; `--check` makes any target compare instead of write. `--memory [--locale
  <code>]` fills messages whose English equals an already translated message of the same language (`by: "memory"`).
  `--out <dir>` redirects output for tests. Every git-ignored folder the tool writes gets a `.gitignore` holding `*`,
  written by the tool, so no package owns an ignore rule for it.
- **Check modes.** `check.mjs` checks every catalogue (DESIGN 1.2 shape, keys, `{@key}` references, parsing, argument
  kinds, plural categories from `i18n/data/plural-categories.json` once present, select branches, tags, `max`);
  `--locale <code>` adds DESIGN 13.3 for one language, including the native-mark check against the CSVs in
  `i18n/kits/<code>/`; `--locale en` the English checks of 13.3; `--twins` fails when a path in `twins.json` differs
  between the apps, and `--twins --write` adds every new file identical in both apps and removes a path only with
  `--allow <path>`; `--group <n>` limits a run to one group of `i18n/groups.json`; `--glossary <code>` checks a
  language's glossary against `i18n/glossary/en.json`; `--status <code> [--write]` computes the fields of DESIGN
  13.6 from the checks and review files; `--lock` writes `i18n/en.lock.json` (used once, by FZ-lock); once
  `en.lock.json` exists it enforces DESIGN 14 (notes, the lock, unused keys as errors in the namespaces of 10.3).
- **Not.** `i18n/core/types.ts` (P0), `i18n/core/plural.ts`, `i18n/core/format/**`, `i18n/data/**` (F1b); anything
  under `apps/`, except the generated folders its build writes and never commits.
- **Checks.**
  - `node --test 'i18n/tests/**/*.test.*'`: every form of DESIGN 1.3 parses and every refused form is refused;
    references resolve and a cycle or unknown key is an error; FSI, PDI and LRI placement (1.7), and LRM around `ltr`
    arguments from `plain` in a right-to-left language; plurals through a stub `PluralFn` taking the operand string,
    compact plurals, nested select and tags; every matching rule of DESIGN 2.2; Turkish dotted and dotless i, width
    and digit folding (4.9); graphemes against Node's `Intl.Segmenter` on a sample of every script, with the known
    differences listed (4.11); build fixtures: bundles in key order with the key-list hash, missing keys filled with
    English and counted, stale hashes found, argument types in `keys.ts`, gap filling, the two loaders by visibility;
    every error and warning of 13.3, including a plural branch that drops the count; `en-XA` growth per `fit` class
    and to `max`; `ar-XB`: RLM first, the override on literal parts only, formatter output and `#` in LRI and PDI,
    Arabic's six categories with prefixed branches (11); kit HTML and CSV (13.5).
  - `node i18n/tools/build.mjs --app coach` and `--app client`, then `npx tsc --noEmit` in both apps: no error.
  - `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json`: no error.
  - `node i18n/tools/check.mjs` and `node i18n/tools/check.mjs --twins`: pass.
- **Push.** `git push origin worldwide-f1a`.

#### F1b. CLDR data, plurals and formatters

- **Goal.** Pinned CLDR 48 data for the 99 languages, plural rules, and the formatters behind every date, time,
  number, unit, amount, list and name the apps show, and the server's format rule (DESIGN 1.8, 3 "Where CLDR is
  thin", 4).
- **Read.** DESIGN 1.8, 3, 4; `formats.md`, all of it.
- **Owns.** `i18n/package.json` and `i18n/package-lock.json` (devDependencies at exact versions: `cldr-core`,
  `cldr-dates-full`, `cldr-numbers-full`, `cldr-localenames-full`, `cldr-units-full`, `cldr-misc-full` at `48.0.0`, and
  `make-plural`), `i18n/.gitignore` (`node_modules/`), `i18n/tools/cldr.mjs`, `i18n/data/**` except `error-map.json`
  (`plurals.ts`, `plural-categories.json`, `cldr/<lang>.json`, `regions.json`, `zones.json`, `coverage.json`),
  `i18n/core/plural.ts`, `i18n/core/format/**` (with `server.ts`), `i18n/en/format/cldr.json`,
  `i18n/tests/{plural,format,cldr}-*.test.*`, `i18n/tests/fixtures/cldr/**` (with `golden.json`, the on-device
  vectors of DESIGN 12.2).
- **Data rules.** `data/cldr/<lang>.json` holds the fields of DESIGN 4.2, Gregorian only, compact patterns included,
  plus each CLDR regional locale of the language as an overlay of the fields that differ, the region `ZA` overrides
  of DESIGN 4.1, and `gaps` as in the contract; at most 40 KB per file. A language with no CLDR data takes it from its
  `formatsFrom` (`ss` and `nr` from `zu`, `ve` and `ts` from `en-ZA`, `ny` from `en-MW`), and `rw` its plurals from
  `pluralFrom` (DESIGN 3); `cldr.mjs` fails on a language with neither data nor `formatsFrom`. `i18n/en/format/cldr.json`
  has the English for every gap path of any language. `coverage.json` lists, per language, every field filled from
  root, from another locale or from `format.cldr`.
- **Formatters.** `createFormatters` implements `Formatters` with no `Intl` except for time-zone offsets (DESIGN 4.2):
  the skeletons and named styles of 4.3 (`monthYearGenitive` included), relative times by context, units of 4.4,
  compact numbers rounded toward zero, signs, money of 4.5 (cents only when not whole,
  `apps/coach/src/lib/money.ts:55-60`), the number parser of 4.4 through `TextOps.plain`, digits by `digits`.
  `serverPrefs` implements the server rule of 4.1, today's look for a null locale.
- **Not.** Anything outside `i18n/`; `i18n/core/types.ts` (if the contract is wrong, tell the conductor).
- **Checks.**
  - The tests first assert `process.versions.cldr === '48.0'` and stop with a clear message otherwise.
  - `node --test 'i18n/tests/**/*.test.*'`: `pluralCategory` equals `Intl.PluralRules` for every locale Node's ICU
    has rules for, on 0 to 10,000, 1,000,000 and its multiples, and decimals with one to three fraction digits; the
    counts 0, 1, 2, 3, 11, 100, 101 and 1.5 in `ar`, `ru`, `pl`, `cy` and `lv`; for every language Node's ICU supports
    (`supportedLocalesOf`) except those with `formatsFrom` or `pluralFrom` (hand-written expectations instead), the
    formatters equal Node's `Intl` (ICU 78.3, CLDR 48.0) on a fixed table of dates, times, ranges, numbers,
    percentages, compact numbers, units, amounts, lists and names, with U+00A0 and U+202F mapped to U+0020 on both
    sides, except fields recorded as overrides (region `ZA`, a chosen digit system, gaps); `en` with region `ZA`
    gives today's outputs byte for byte (the golden table, `golden.json`, recorded from today's `lib/format.ts`,
    `lib/units.ts` and `lib/money.ts`); the parser examples of DESIGN 4.4; every branch of `serverPrefs`.
  - `node i18n/tools/cldr.mjs --check`: the installed packages are `48.0.0`, and `i18n/data/**` regenerated in memory
    shows no difference.
  - Every `i18n/data/cldr/*.json` is under 40 KB.
- **Push.** `git push origin worldwide-f1b`.

#### F1c. Literal guards

- **Goal.** The `voltrix` ESLint plugin with its six rules, the counting scanner with its first baseline, and the
  provenance tool (DESIGN 10, 12.1), loaded by both apps as warnings.
- **Read.** DESIGN 1.6, 1.9, 5.2, 5.6, 6.2, 10, 12.1 ("What the web never shows"); the "patterns" sections of
  `coach-texts.md` and `client-texts.md`; `tooling.md` sections 4 and 11.
- **Owns.** `i18n/eslint/**` (`index.cjs`, `walk.cjs`, `scope.cjs`), `i18n/tools/literals.mjs`,
  `i18n/tools/provenance.mjs`, `i18n/literals-baseline.json` (first version), `apps/*/eslint.config.js` (identical:
  loads `../../i18n/eslint/index.cjs` as `voltrix`, the six rules at `warn`, the files of `scope.cjs`),
  `i18n/tests/{eslint,literals,provenance}-*.test.*`, `i18n/tests/fixtures/literals/**`.
- **Rule detail.** The six rules of DESIGN 10.2: `no-literal-text` flags every literal with letters outside the listed
  places that are not text; `no-plural-ternary` and `no-concat-text` in their widened forms; `no-top-level-t`;
  `no-physical-sides` (a file that draws only inside `<LtrOnly>` opts out with a first-line comment `// voltrix:
  ltr-only, <reason>`; there is no central list); `no-static-fonts`. `literals.mjs` counts, per file and per rule,
  all six rules through `walk.cjs`, plus `i18n-ignore` comments and `eslint-disable` comments that name a `voltrix/`
  rule; it takes `--check`, `--write` (conductor; it refuses to raise a count or add a file with counts) and `--file
  <path>`. `provenance.mjs --base <commit> --files <paths>` checks every catalogue text a package added against the
  string and template literals of those files at the base commit (DESIGN 12.1).
- **Not.** Any source file the rules flag: area packages fix them.
- **Checks.**
  - `node --test 'i18n/tests/**/*.test.*'`: every rule of DESIGN 10.2 through ESLint's `RuleTester`
    (`apps/coach/node_modules/eslint`), valid and invalid cases taken from the inventories' patterns (`setError`,
    `return`, `throw`, `plainError` fallbacks, `headerBackTitle`, module constants, `=== 0`, `> 1`, `.length`
    ternaries, mixed JSX children, `.join()`), the allowed places, `i18n-ignore`, the owner-centre exemption, the
    `ltr-only` comment; the scanner's counts for five sample files equal hand counts written in the test; the scanner
    and ESLint report the same places on the samples; `provenance.mjs` on a planted base and change.
  - `npx expo lint` in both apps: exit code 0 (warnings allowed).
  - `node i18n/tools/literals.mjs --check`: passes.
- **Push.** `git push origin worldwide-f1c`.

#### F2a. Web app harness

- **Goal.** Playwright on web exports against a fake Supabase held to determinism, smoke, sweep and suite runs,
  coverage, layout, bidi and font checks, and the English diff (DESIGN 11, 12.1).
- **Read.** DESIGN 11, 12.1; `tooling.md` sections 3 and 5 to 9; `site/tests/e2e.mjs:120-288`;
  `.github/workflows/web-deploy.yml`.
- **Owns.** `e2e/**` except `e2e/snapshots/en/**` (conductor), `e2e/fake/strict.mjs`, `e2e/tools/**` and the
  `e2e/tests/` files F2c adds, and the files later packages add under `e2e/screens/`, `e2e/fixtures/` and
  `e2e/suites/` with their own names.
- **What it builds.**
  - `e2e/package.json` (exact versions: `playwright` 1.63.0, `prettier` 3.8.1, which the gate passes to the legal
    tests as `LEGAL_PRETTIER`, `tooling.md` section 5; `pngjs` and `pixelmatch`; one `@expo-google-fonts/noto-*`
    package per script class of DESIGN 6.2) and `e2e/.gitignore` (`node_modules/`, `out/`, `.cache/`,
    `fake/schema.json`).
  - `run.mjs` with `export` (cached by a hash of the app's inputs; runs `npm run i18n` with the test environment
    first), `smoke`, `sweep`, `english`, `suite <name>` and `coverage`; options `--app`, `--locale` (repeatable),
    `--width`, `--screens <glob>`, `--shard <i>/<n>`, `--workers <n>`. When `e2e/tools/schema.mjs` exists and a
    migration is newer than `fake/schema.json`, it runs it first.
  - The fake server, the PostgREST subset with every builder form the apps use, and `fake/realtime.mjs` (DESIGN
    12.1). A fixture module exports `{ tables, rpc, storage, functions }`: rows per table, a handler per RPC `(args,
    ctx) => result` (`ctx.user`, `ctx.now`), stored files, and Edge Function handlers. `fixtures/base.mjs` as DESIGN
    12.1, with the names of DESIGN 1.9.
  - Determinism as DESIGN 12.1: `en-ZA`, `Africa/Johannesburg`, `reducedMotion: 'reduce'`, `setFixedTime`, the ready
    condition, full-height shots, `pixelmatch` at 0.1 after the listed masks.
  - Every sweep records each screen's screenshot, visible text, dialogs (`page.on('dialog')`) and accessibility tree
    (`ariaSnapshot()`).
  - `checks/layout.mjs`, `checks/bidi.mjs` (DESIGN 11), `checks/fonts.mjs` and `fonts/fonts.conf` (DESIGN 12.1),
    which `run.mjs` sets as `FONTCONFIG_FILE`.
  - `e2e/screens/<app>/routes.mjs`: every route under `apps/<app>/src/app/` except the owner centre, opened by URL
    with the base fixtures, in its default state. Area packages add further states in their own files.
  - `run.mjs english --base <commit>`: exports the base commit from a `git worktree` (reusing `node_modules` when
    `package-lock.json` is unchanged), sweeps the same screens in `en` on both, and fails on any text, dialog,
    accessibility-tree or pixel difference not listed in the package's `english-changes/<id>.json`; `english --train`
    reads the files of the train's packages and compares with `snapshots/en`; `english --write` (conductor) writes
    them.
  - `run.mjs coverage`: fails when a route file (not a layout, not the owner centre, not `+native-intent`) has no
    screen state.
  - `e2e/known.json`: layout failures today's screens already have, keyed by element (test id, or selector and text)
    and check. The checks report them and do not fail on them.
  - `e2e/suites/smoke.mjs` and `sweep.mjs`.
- **Not.** `apps/**`, `site/**`, `i18n/**`, `supabase/**`, `scripts/**`, `.github/**`.
- **Checks.**
  - `node e2e/run.mjs smoke --app coach` and `--app client` pass on today's apps in `en`; a signed-in screen reaches
    Realtime `SUBSCRIBED` with a clean console.
  - `node e2e/run.mjs sweep --app coach --locale en` and the same for the client: every route at three widths, no
    failure outside `known.json`; two runs give identical screenshots.
  - `node e2e/run.mjs coverage` lists today's routes (62 coach, 50 client, counting `+not-found`) as covered.
  - `node --test 'e2e/tests/**/*.test.mjs'`: the layout checks catch a planted page with sideways scroll, clipped
    text, an outside request and a console error; the bidi check catches a planted unisolated value; the font check
    catches a planted system font; the fake answers every builder form the apps use; duplicate fixture ids and RPC
    names fail.
  - `node e2e/run.mjs english --base <wave base>`: no difference (no app changed).
- **Push.** `git push origin worldwide-f2a`.

#### F2b. Database harness

- **Goal.** Every migration applied to a throwaway Postgres 16 with a Supabase shim, and SQL tests run as real roles
  (DESIGN 12.3).
- **Read.** DESIGN 12.3, 15; `server-texts.md` sections 1 and 12; `supabase/RELEASE-B-DEPLOY.md`.
- **Owns.** `supabase/tests/**`: `run.mjs`, `shim.sql`, `lib.sql` (`tests.ok`), `README.md`, `smoke.sql`.
- **What it builds.** As DESIGN 12.3: the cluster under `runuser -u postgres --` when run as uid 0; the shim with the
  roles, `auth.users` with every column a trigger or function reads, `auth.sessions`, `auth.uid()`, `jwt()` and
  `role()`, `realtime.messages`, `realtime.send()` and `realtime.topic()`, `cron.job`, `cron.job_run_details`,
  `cron.schedule()`, `cron.unschedule()`, `net.http_post()`, the `storage` tables and `storage.foldername()`; the two
  `create extension` lines of `20261008170000_clean_expired_stories.sql:8-9` dropped while applying.
- **Not.** `supabase/migrations/**`, `supabase/functions/**`.
- **Checks.**
  - `node supabase/tests/run.mjs`: the 40 migrations apply in name order, each in one transaction; `smoke.sql` passes:
    every function granted to `authenticated` exists with its grants, `anon` is refused where today's grants refuse
    it, `auth.uid()` follows `request.jwt.claims`, a signed-in person reads their own profile and calls
    `record_terms`, and a sign-up insert into `auth.users` makes a profile through `on_auth_user_created`.
  - It runs in under two minutes and leaves no process or folder behind.
- **Push.** `git push origin worldwide-f2b`.

#### F2d. The gate, the workflows and the pins

- **Goal.** One gate script, the checks workflow, the tester build of the Android workflow, the Node pin and the first
  legal pin (DESIGN 1.1, 8.1, 12.4).
- **Read.** DESIGN 1.5, 8.1, 12.4, Appendix B; `tooling.md` sections 1 and 3; `.github/workflows/android-apps.yml`,
  `android-check.yml`, `web-deploy.yml`.
- **Owns.** `scripts/worldwide-gate.mjs`, `.github/workflows/worldwide-checks.yml`, `.nvmrc` (`22.23.4`),
  `.github/workflows/android-apps.yml` (the `tester` input and what it switches only), `i18n/legal-pin.json` (first
  version: this wave's base commit).
- **What it builds.**
  - The gate of DESIGN 12.4 with its five steps, `--train` and `--strict`, printing each step and its time; each step
    skipped until its tool exists. The legal step runs `git diff --exit-code <pinned commit> --` on
    `apps/*/src/components/legal/legal-content.ts`, `scripts/legal/content`, `scripts/legal/history` and
    `scripts/legal/out`.
  - The workflow of DESIGN 12.4: Node from `.nvmrc`; on `worldwide` the gate with `--train` and both Android builds as
    `android-check.yml` does; on `worldwide-<id>` the gate, reporting only; on translation branches (`worldwide-gl-*`,
    `-tr-*`, `-rv-*`, `-tf-*`, `-sf-*`, `-gt-*`, `-ni-*`) only `node i18n/tools/check.mjs --locale <l>`; `concurrency`
    per branch with `cancel-in-progress: true`; the sweep report kept as an artifact.
  - `android-apps.yml` gains a boolean input `tester`: when true, both apps are built with `EXPO_PUBLIC_I18N_PSEUDO=1`
    and `EXPO_PUBLIC_I18N_ALL=1` set for `npm ci` and for an `npm run i18n` right before Gradle, the release job does
    not run, and the APKs stay as files on the run (today's rule for runs off `main`, `android-apps.yml:15-16`).
- **Not.** Everything the gate runs.
- **Checks.** `node scripts/worldwide-gate.mjs` runs end to end, skipping what has not landed; with `--strict` it
  fails on the skips; both workflows parse with `apps/coach/node_modules/yaml`; on the pinned commit the legal step
  passes, and a planted change to `legal-content.ts` fails it.
- **Push.** `git push origin worldwide-f2d`.

### Wave 0.2: F2c, F3, F4, F1d (parallel)

F1d was added at the wave 0.1 merge (`TRAINS.md`, wave 0.1): F1b's report listed what F5 needs from the formatters and
the contract that wave 0.1 left out.

#### F2c. The fake held to the real schema

- **Goal.** The fake backend answers only what the real database has, and every call the apps make is one the fake
  supports (DESIGN 12.1, "Held to the real schema").
- **Read.** DESIGN 12.1, 12.3, 15.4; `tooling.md` section 7.
- **Owns.** `e2e/fake/strict.mjs`, `e2e/tools/schema.mjs`, `e2e/tools/contract.mjs`,
  `e2e/tests/{strict,contract}-*.test.mjs`, and in `e2e/fake/server.mjs` the lines that load `strict.mjs` only.
- **What it builds.** `schema.mjs` applies the migrations through F2b's harness and writes the git-ignored
  `e2e/fake/schema.json` (tables, columns, foreign keys, functions with their arguments). `strict.mjs` makes the fake
  answer an unknown column with `42703` and an unknown function with `PGRST202`, and embeds from the foreign keys.
  `contract.mjs` scans `apps/*/src` for builder, Auth, Storage and function calls and fails on a table, column or
  function not in `schema.json`, or a call form the fake does not support; for each fixture RPC it seeds the harness
  from the same fixture rows, runs the real function and compares the result's keys and types with the fake's.
- **Not.** The rest of `e2e/**`; `supabase/**`.
- **Checks.** `node supabase/tests/run.mjs`; `node e2e/tools/schema.mjs`; `node --test 'e2e/tests/**/*.test.mjs'`
  (a planted unknown column and function are refused); `node e2e/tools/contract.mjs` passes on today's apps;
  `node e2e/run.mjs smoke` for both apps; `node scripts/worldwide-gate.mjs`.
- **Push.** `git push origin worldwide-f2c`.

#### F3. Server language foundation and the error map

- **Goal.** The first Release C migration (DESIGN 15.1, file 1) and the map from database refusals to keys (DESIGN
  7.9).
- **Read.** DESIGN 2.5, 7.3, 7.9, 7.10, 8.3, 15; `server-texts.md` sections 1, 2 and 12;
  `supabase/migrations/20261011130000_terms.sql`; `supabase/migrations/20261011120000_round3.sql:2788-2878`;
  `supabase/migrations/20261007160000_trainers_and_clients.sql:1-80`.
- **Owns.** `supabase/migrations/20261203100000_release_c_language.sql`, `supabase/tests/release-c-language.sql`,
  `i18n/tools/raises.mjs`, the first versions of `i18n/data/error-map.json` and `i18n/en/errors/server.json`,
  `i18n/tests/raises-*.test.*`.
- **raises.mjs.** `--write`: from migrations dated before `20261203000000`, every people-facing sentence (DESIGN 7.9;
  the 15 developer-wording strings to `errors.server.generic`) with a note naming its functions, and for patterns
  that capture a person's name two keys, with and without the name; from every migration, the English sentence of
  each raise that carries `hint 'vt:<key>'`, under that key. Existing keys are kept from run to run. Owner-only
  functions (DESIGN 7.10) are skipped. `--check`: fails when a migration dated `20261203000000` or later has a
  people-facing raise without a `vt:` hint. `--check-map`: rebuilds the map in memory, compares it with the
  committed files, and tests both keys of every name-capturing pattern with a name, an empty capture, `<NULL>` and
  each stand-in of DESIGN 7.8. After this package, only the conductor runs `--write`.
- **Not.** Existing migrations; `apps/**` (X1 wires `plainError` in Train 1).
- **Checks.**
  - `node supabase/tests/run.mjs`: the file applies after the 40; `release-c-language.sql` tests `set_my_language`
    (newest choice wins, `p_chosen_at` clamped to `now()`, any well-formed tag taken, a malformed one refused with its
    hint, only the caller's row), the sign-up trigger on `profiles` (well-formed metadata `locale` copied, malformed
    ignored, profile still made, `handle_new_user` unchanged), `record_terms` with and without `locale` and `shown`
    (an old payload answers exactly as before), `save_health_form_v2` (stores the locale, answers as v1), a form
    signed with v2 in `zu` and then with v1 ending with `locale` null, the guard (the file stops with nothing changed
    when `record_terms` differs), and grants.
  - `node --test 'i18n/tests/**/*.test.*'`: the `%` patterns, the two-key patterns, the generic key, stable keys.
  - `node i18n/tools/raises.mjs --check` and `--check-map`, `node i18n/tools/check.mjs`, `node
    scripts/worldwide-gate.mjs`.
- **Push.** `git push origin worldwide-f3`.

#### F4 (WP0b). App runtime and the language picker

- **Goal.** The i18n runtime in both apps (DESIGN 1.5, 1.6, 1.11, 1.12), the language gate, picker and Language page,
  the offer card with peek bundles, storage on the phone and the account, switching and direction (DESIGN 2, 5.1,
  5.2), the pre-paint `lang` and `dir` (9.1), the pseudo-locale and key-map switches of test builds (11), the native
  config of DESIGN 2.7, and the apps' unit-test loader (12.2).
- **Read.** DESIGN 1, 2, 5.1, 5.2, 9.1, 11, 12.1, 12.2, 15.4; `tooling.md` sections 6 to 9; `apps/*/AGENTS.md`.
- **Owns** (both apps unless marked):
  - New: `src/i18n/runtime.ts` (`t`, `fmt()`, `peek()`, `onLanguageChange(listener)`, `isRTL()`, `dirSign()`; no
    React, React Native or Expo imports), `src/i18n/index.tsx` (re-exports the runtime; `<T>`, `useI18n` with
    `setLanguage` and `setFormats`, the `Key` type), `src/i18n/provider.tsx`, `src/i18n/direction.tsx` (the web root's
    `dir` and `lang`, `align()`, `langProps()`, the start check and the direction path of DESIGN 2.6),
    `src/i18n/storage.ts` (the `voltrix.language` record and the rules of 2.4, 2.5 and 2.8; no `@/`, React Native or
    Expo imports, so Node tests it), `src/i18n/restart.tsx` (the screen of DESIGN 2.6), `src/i18n/offline.ts` (a
    function the provider calls after every language load; a no-op until W1), `src/app/language.tsx`,
    `src/app/(app)/settings/language.tsx`, `src/components/language-list.tsx`, `src/components/language-offer.tsx`,
    `metro.config.js` (Expo's default config plus the `i18n` asset extension), `tests/loader.mjs` (DESIGN 12.2),
    `tests/language-*.test.ts`.
  - Changed: `config/i18n.js` (identical; the `expo-localization` plugin, `supportedLocales` from the committed
    `config/locales/*.json`, and "allow RTL" off natively; `expo.locales` comes with W1); `plugins/with-app-direction.js`
    (new, identical, only if the installed `expo-localization` has no option that sets "allow" alone, DESIGN 2.7);
    `eas.json` (`build.base.node` `22.23.4`, DESIGN 1.1); `package.json` and `package-lock.json` (`npx expo install
    expo-localization`; scripts `"i18n": "node ../../i18n/tools/build.mjs --app <app>"`, `"postinstall": "npm run
    i18n"`, `"test": "node --import ./tests/loader.mjs --test 'tests/**/*.test.ts'"`); `public/index.html` (the
    pre-paint script only, `:24-34`); `src/app/_layout.tsx` (provider, the start check before the splash hides,
    restoring `voltrix.navAfterReload`); `src/lib/settings.tsx` (loading, the remount key, `LocaleProvider` beside
    `ThemeProvider`, DESIGN 1.12, 2.6, 5.2); `src/lib/root-gates.ts` (the gate, 2.1); `src/lib/settings-rows.ts` (the
    Language row, and the units row's title "Units and formats", 2.3); `src/lib/auth.tsx` (`LANGUAGE_COLUMNS` as a new
    first tier, adopting and sending the choice, 2.5); `src/app/(auth)/sign-up.tsx` (the `locale` metadata only);
    `src/app/(app)/(tabs)/index.tsx` (the offer card only, 2.8); `src/app/(app)/_layout.tsx` (the Language page's
    stack entry only).
  - Outside the apps: `i18n/en/language/*.json`, the language steps of `e2e/suites/smoke.mjs`,
    `e2e/suites/language.mjs`, `e2e/screens/*/language.mjs` (with a state where the fake answers `42703` for the
    language columns), `e2e/fixtures/*-language.mjs` (with `set_my_language`), `docs/worldwide/english-changes/f4.json`
    (the units row title, coach `settings-rows.ts:100-107`, client `:133-140`).
- **Not.** `i18n/core/**` and `i18n/tools/**`; the formats page (F5); styles in screens (F6a to F6c); fonts (F7).
- **Checks.**
  - In both apps: `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test` (the loader resolves `@/` and
    extensionless imports; storage rules: the newest choice wins; the epoch and today's look kept for existing
    people; a phone with no formats takes the account's; a changed `systemLocale` never adopted, only offered; a
    region-only change does nothing; unknown or hidden locales ignored; pseudo-locales never sent).
  - `node e2e/run.mjs smoke` and `node e2e/run.mjs suite language` in `en`, `en-XA` and `ar-XB`, both apps: the gate
    shows before sign-in with the browser's language preselected; choosing switches at once; the choice survives a
    reload; Settings › Language; `ar-XB` mirrors at once on the web, the header's back chevron points right and the
    wide-window sidebar sits on the right, and back; with `42703` for the language columns the app signs in with
    today's profile and the Terms columns; in the client app a `/i/<code>?l=af` invite puts Afrikaans first in
    Suggested.
  - `npx expo config --json` in both apps shows `supportedLocales` and the direction setting.
  - `node e2e/run.mjs english --base <wave base>`: only what `english-changes/f4.json` lists.
  - `node scripts/worldwide-gate.mjs`.
- **Push.** `git push origin worldwide-f4`.

#### F1d. Contract additions for F5

- **Goal.** What F5 needs from the formatters and the contract that wave 0.1 left out (`docs/worldwide/reports/f1b.md`,
  "For the conductor"): litres, narrow weekday names, a timer format, and the formatters' clock in the contract.
- **Read.** DESIGN 1.8, 4; `formats.md` rows `minutesSeconds` and `formatWater` and the day strips;
  `docs/worldwide/reports/f1b.md`.
- **Owns.** `i18n/core/types.ts` (these additions only: `'liter'` in `UnitId`; `'weekdayNarrow'` in `DateStyle`;
  `timer(seconds: number): string` in `Formatters`; the optional fifth parameter `clock?: () => Date` in
  `CreateFormatters`; nothing else in it changes), `i18n/tools/cldr.mjs`, `i18n/data/**` except `error-map.json`,
  `i18n/core/plural.ts`, `i18n/core/format/**`, `i18n/en/format/cldr.json`, `i18n/tests/{plural,format,cldr}-*.test.*`,
  `i18n/tests/fixtures/cldr/**`.
- **What it builds.** `liter` from CLDR `volume-liter` in every pack (short, long and narrow, every plural form), with
  `formatsFrom` languages taking theirs as the other units do; `weekdayNarrow` from the standalone narrow day names;
  `timer(seconds)`: "m:ss" under an hour and "h:mm:ss" from an hour, in the locale's digits with the pack's time
  separator, equal to today's `minutesSeconds` (`lib/format.ts:98-101`) for `en` with region `ZA` byte for byte
  ("0:42", "10:00"); `golden.json` and the `Intl` comparison extended to all three.
- **Not.** Anything else in `i18n/core/types.ts`; F1a's files.
- **Checks.** F1b's checks; `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json`; every
  `i18n/data/cldr/*.json` under 40 KB; `node scripts/worldwide-gate.mjs`.
- **Push.** `git push origin worldwide-f1d`.

#### M02. Wave 0.2 merge follow-ups

Added at the wave 0.2 merge (`TRAINS.md`, wave 0.2). It starts from `worldwide-merge-0.2` with F1d, F2c, F3 and F4
merged, because it needs F4's `e2e/fixtures/shared-language.mjs` and F3's `i18n/en/errors/server.json`; the conductor
merges it into `worldwide-merge-0.2` before the merge checks.

- **Goal.** The review findings of wave 0.2 that sit in files no wave 0.2 package owned, and two of F4's and F2c's
  own minor findings: the signed-out screens draw themselves again in the harness; the font check knows weight faces;
  the fake's refusals use the database's hint spelling and render plurals; the contract check is exact and steady;
  Home never offers the language already on screen.
- **Read.** `docs/worldwide/TRAINS.md` ("Wave 0.2"); `docs/worldwide/reports/{f2c,f3,f4}.md`; DESIGN 2.8, 7.9, 11,
  12.1, 15.4.
- **Owns.**
  - `e2e/screens/coach/routes.mjs` and `e2e/screens/client/routes.mjs`: the `storage` of the signed-out states only
    (coach welcome, sign-in, sign-up, forgot-password; client the same plus invite-link and invite-link-cut get
    `storage: languageSaved('en')` from `e2e/fixtures/shared-language.mjs`), and `docs/worldwide/english-changes/f4.json`
    (removing the 20 `language.picker.title` entries those states no longer need; nothing else in it changes).
  - `e2e/checks/fonts.mjs` and `e2e/tests/fonts.test.mjs`: a face reported with a weight name ("Noto Sans Medium")
    counts as its family; every font file of a package is read.
  - `e2e/fake/server.mjs`: `refuse(key, { hint: true })` sends `vt:errors.server.<key>` as the database does (DESIGN
    7.9, 15.1), and `serverSentence` renders the sentence through `i18n/core` in plain mode, so plurals and the
    database's apostrophes come out as the database writes them.
  - `e2e/tools/contract.mjs` and `e2e/tests/contract-*.test.mjs`: each `KNOWN` entry matches one whole difference
    (function, caller, the difference; seed-value entries scoped to `e2e/fixtures/base.mjs` and their row ids), going
    over the variant cap is reported as a problem, part 2 does not depend on the day and hour it runs, and the
    schema file is written atomically as `schema.mjs` does.
  - `apps/*/src/i18n/provider.tsx` and `apps/*/tests/language-*.test.ts`: an offer equal to the language on screen is
    never shown (F4's review: after the app adopts the account's newer language).
  - `docs/worldwide/reports/m02.md`.
- **Not.** Anything else.
- **Checks.** `node --test 'e2e/tests/**/*.test.mjs'`; `node e2e/tools/contract.mjs` (twice, and once with the
  machine clock moved by a few days, for example with `faketime` if installed or by running part 2 at a planted `now`);
  `node e2e/run.mjs sweep --screens 'language*' --locale en-XA` in both apps at three widths; `node e2e/run.mjs english
  --base <the merge commit M02 starts from> --id f4` and `--id m02` (the signed-out screens compare equal to the base);
  `npm test`, `npx tsc --noEmit` and `npx expo lint` in both apps; `node scripts/worldwide-gate.mjs --workers 2`.
- **Push.** `git push origin worldwide-m02`.

### Wave 0.3: F5, F6a, F6b, F6c, F7 (parallel)

#### F5. Region formats

- **Goal.** Today's core format helpers rebuilt on `fmt()` with their names and signatures kept; the Units and
  formats page; phone numbers; money; time zones; the on-device check page (DESIGN 2.3, 4, 12.2).
- **Read.** DESIGN 2.3, 2.8, 4, 12.2; `formats.md`, all of it.
- **Owns.**
  - Identical files: `src/lib/format.ts`, `src/lib/zones.ts` (with `zoneWorks()`, DESIGN 4.7), `src/lib/phone.ts`
    (new, DESIGN 4.6).
  - Both apps: `src/lib/units.ts`; `src/app/(app)/settings/units.tsx` (with the "Kept as before this update" line);
    `src/app/i18n-check.tsx` (new: the golden vectors of `generated/checks.json` and `zoneWorks()`, pass or fail for
    each; renders nothing unless `EXPO_PUBLIC_I18N_PSEUDO` is `1`); `src/components/settings-parts.tsx` (`UNITS`,
    `LENGTHS` and `UnitPickers` only); `package.json` and `package-lock.json` (`npx expo install libphonenumber-js`);
    `tests/format-*.test.ts`, `tests/phone-*.test.ts`.
  - Coach: `src/lib/money.ts`, `src/lib/hours.ts`, `src/components/time-zone-sheet.tsx` (with "Times on this phone's
    clock" where DESIGN 4.7 says).
  - Outside the apps: `i18n/en/format/app.json` (every word these files make: "just now", "midnight", counted words),
    `e2e/screens/*/formats.mjs`, `e2e/fixtures/*-formats.mjs`, `docs/worldwide/english-changes/f5.json`.
- **Rules.** Every helper in these files keeps its export name and signature (`formats.md` appendix A). In English
  with region `ZA` its output is byte for byte today's (DESIGN 4.1); "midnight" shows only on a 12-hour clock, which
  only a person's choice turns on. `lib/format.ts` gains what the other packages need to rebuild the helpers in their
  own files (`formats.md` A.1 and A.2: `lib/days.ts`, `lib/sessions.ts`, `lib/chat.ts`, `lib/food.ts` and the rest):
  `duration`, `unitText`, `listText`, `relativeDay`, and the signed number of DESIGN 4.4. The places of `formats.md`
  3.7 are fixed by the owners of those files.
- **Not.** `src/i18n/**` (F5 uses `fmt()`, `useI18n().formats` and `setFormats`); every other `lib/` file.
- **Checks.**
  - `npm test` in both apps: for region `ZA` in English, every helper equals a golden table recorded from today's code
    in the package's first commit; other locales against Node's `Intl` where a helper maps to a skeleton, with spaces
    normalised (DESIGN 4.3); `parseNumber` and `parseMoney` with every example of DESIGN 4.4; phone parsing and
    display for numbers from ZA, NG, GB, US, IN and EG; `waNumber`-style output for ZA numbers equal to today's.
  - `node e2e/run.mjs sweep --screens 'formats*'` in `en`, `en-XA`, `ar-XB`: the page, with its example line following
    every choice and the kept line for an existing person; `/i18n-check` in a test export shows every vector passing.
  - `npx tsc --noEmit` and `npx expo lint` in both apps; `node e2e/run.mjs english --base <wave base>`: only what
    `english-changes/f5.json` lists; `node scripts/worldwide-gate.mjs`.
- **Push.** `git push origin worldwide-f5`.

#### F6a. Right-to-left: identical files

- **Goal.** Logical style keys, `DirIcon`, `LtrOnly`, signed animations, mirrored charts and logical scroll offsets in
  the files identical in both apps; fixed sheets that use `Fonts` moved to `themed()` (DESIGN 5, 6.2).
- **Read.** DESIGN 5, 6.2, 6.4; `tooling.md` section 11 and appendices A and B.
- **Owns** (both copies): `src/components/dir.tsx` (new: `LtrOnly`, `DirIcon`, `logicalScroll()`, `scrollToStart()`),
  `src/components/ui.tsx`, `chat-list.tsx`, `chips.tsx`, `comments-sheet.tsx`, `day-summary.tsx`, `email-code.tsx`,
  `legal/terms-gate.tsx`, `legal/legal-reader.tsx`, `line-chart.tsx`, `reel-card.tsx`, `reel-view.tsx` (and its fixed
  sheet, `:202,247,266`), `stories-row.tsx`, `v-mark.tsx`, `video-viewer.tsx`, `announcement-banner.tsx`;
  `src/app/(app)/call.tsx`, `src/app/(app)/chat/[id].tsx`, `src/app/(app)/owner/_layout.tsx` (wraps only the owner
  centre's `Stack`, `:56` on, in `LtrOnly`; nothing else of the owner centre changes); `e2e/suites/rtl.mjs`.
- **Not.** Text (Train 1 extracts it); any file not listed.
- **Checks** (the same for F6b and F6c, on their own files).
  - `npx tsc --noEmit`, `npx expo lint` (no `voltrix/no-physical-sides` or `voltrix/no-static-fonts` warning left in
    owned files), `npm test` (`logicalScroll` for Android, web and the identity on left-to-right).
  - `node e2e/run.mjs suite rtl` (and `rtl-coach`, `rtl-client`) at three widths: the geometry of DESIGN 12.1 (an
    element at x with width w in `en` sits at W − x − w, ±2 px, in `ar-XB`, except inside `LtrOnly`); no
    `chevron-forward` glyph outside `LtrOnly`; the segmented pill and the toggle move the right way; charts run right
    to left; the V mark, logos and email code boxes do not flip; the chips scroll the chosen chip into view.
  - `node e2e/run.mjs english --base <wave base>`: no text and no pixel difference in `en`.
  - `node scripts/worldwide-gate.mjs`.
- **Push.** `git push origin worldwide-f6a`.

#### F6b. Right-to-left: coach files

- **Goal.** As F6a, in the coach app's own files.
- **Owns** (coach): `src/app/(app)/_layout.tsx`, `(tabs)/_layout.tsx` (sidebar and the tab indicator in `LtrOnly`),
  `(tabs)/programs.tsx`, `(tabs)/reels.tsx`, `(tabs)/calendar.tsx`, `(tabs)/index.tsx`, `clients/[id]/index.tsx`,
  `exercises/index.tsx`, `programs/[id].tsx`, `stories/[author].tsx` (tap zones; the fixed sheet, `:402,465,503`),
  `templates/[slug].tsx`, `workouts/[id].tsx`, `earnings.tsx`, `reel/[id].tsx`, all under `src/app/(app)/`;
  `src/app/(auth)/index.tsx`; `src/components/auth-page.tsx`, `client-nutrition.tsx`, `client-overview.tsx`,
  `client-plan.tsx`, `header-button.tsx`, `needs-you-row.tsx`, `row-action.tsx`, `session-form.tsx` (edge fades and
  the scroll to the chosen time on `logicalScroll`), `session-row.tsx`, `visibility.tsx`, `day-pick-sheet.tsx`;
  `e2e/suites/rtl-coach.mjs`.
- **Checks.** As F6a.
- **Push.** `git push origin worldwide-f6b`.

#### F6c. Right-to-left: client files

- **Goal.** As F6a, in the client app's own files.
- **Owns** (client): `src/app/(app)/_layout.tsx`, `(tabs)/_layout.tsx`, `(tabs)/index.tsx`, `(tabs)/nutrition.tsx`,
  `(tabs)/plan.tsx`, `(tabs)/reels.tsx`, `progress/index.tsx`, `stories/[author].tsx` (tap zones; the fixed sheet,
  `:414,477,515`), `workouts/[id].tsx`, `workouts/live.tsx`, `workouts/log/[id].tsx`, `reel/[id].tsx`, all under
  `src/app/(app)/`; `src/app/(auth)/index.tsx`; `src/components/auth-page.tsx`, `day-strip.tsx` (scroll to the chosen
  day and loading near the end on `logicalScroll`), `elapsed-clock.tsx`, `exercise-card.tsx`, `plan-video.tsx`,
  `today-card.tsx`, `waiting-sheet.tsx`, `day-switcher.tsx`, `trainer-week.tsx`; `e2e/suites/rtl-client.mjs` (with
  the test that the day strip asks for no more days when it first draws in `ar-XB`).
- **Checks.** As F6a.
- **Push.** `git push origin worldwide-f6c`.

#### F7. Scripts and fonts

- **Goal.** Type per script, the Arabic heading and Urdu fonts, the web subsets, the coverage tool and the width
  factors (DESIGN 6).
- **Read.** DESIGN 6, 9.2; `tooling.md` section 10.
- **Owns.**
  - Both apps: `src/constants/theme.ts` (`applyScript`, which rebuilds `Type` and `Fonts`, and `scriptInfo`),
    `assets/fonts/**` (new files and `SOURCES.md`), `public/fonts/**`, `public/index.html` (the font declarations
    only), `src/i18n/provider.tsx` (the `applyScript` and font-loading calls only), `src/app/scripts-check.tsx` (new:
    every script class in headings and body; renders nothing unless `EXPO_PUBLIC_I18N_PSEUDO` is `1`).
  - Identical files: `src/constants/fonts.ts`, `src/constants/fonts.web.ts`.
  - Outside the apps: `i18n/tools/fonts.mjs` (reads exemplar characters from `i18n/node_modules/cldr-misc-full`
    after `npm ci --prefix i18n`), `i18n/locales.json` (the `fonts` field only), `i18n/tests/fonts-*.test.*`,
    `e2e/suites/scripts.mjs`.
- **Fetching fonts.** `npm pack <package>@<exact version>` into a scratch folder outside the repository, for
  `@expo-google-fonts/noto-kufi-arabic`, `@expo-google-fonts/noto-nastaliq-urdu`, `@fontsource/noto-kufi-arabic`,
  `@fontsource/noto-nastaliq-urdu`, `@fontsource/inter` and `@fontsource/chakra-petch`; copy only the files DESIGN 6.3
  names, with their licences; record versions and file hashes in `SOURCES.md`. No package is added to the apps.
- **Not.** `src/components/ui.tsx` (X1 uses `scriptInfo()` there in Train 1); `site/**` (W1 copies the new subsets).
- **Checks.**
  - `node --test 'i18n/tests/**/*.test.*'`: the character-map reader on every shipped font; the coverage table.
  - `node i18n/tools/fonts.mjs --budget`: Noto Kufi Arabic 600 and 700 under 1 MB together, Noto Nastaliq Urdu 400 and
    700 under 1.5 MB (else only the lighter weight ships, DESIGN 6.3).
  - `node e2e/run.mjs suite scripts` in `ar-XB` and `en-XA`, and `/scripts-check` in a test export: every script class
    draws in the intended font (`checks/fonts.mjs`), without clipping, no uppercase where DESIGN 6.2 says no; after a
    switch to Urdu, reels and stories draw in Noto Nastaliq Urdu.
  - `npx tsc --noEmit`, `npx expo lint`; `node e2e/run.mjs english --base <wave base>`: no difference in `en`;
    `node scripts/worldwide-gate.mjs`.
- **Push.** `git push origin worldwide-f7`.

#### M03a. Wave 0.3 merge follow-ups: direction

Added at the wave 0.3 merge (`TRAINS.md`, wave 0.3). It starts from `worldwide-merge-0.3` with F5, F6a, F6b, F6c and
F7 merged and runs beside M03b; the conductor merges both into `worldwide-merge-0.3` before the merge checks.

- **Goal.** No physical side is left in either app, so the rule can become an error; the owner centre's sheets stay
  left to right like the owner centre; undo and redo mirror with the reading direction; the right-to-left suites cover
  the owner centre, a sheet opened in it, the legal reader and the visibility pill; two harness defects the wave hit
  are fixed; a symlinked `node_modules` is ignored by git.
- **Read.** `docs/worldwide/TRAINS.md` ("Wave 0.3"); `docs/worldwide/reports/{f6a,f6b,f6c}.md` ("For the conductor");
  DESIGN 5, 12.1.
- **Owns.** Only the lines each item needs, in the files it names (M03b owns other lines in some of the same files:
  its fonts, never a side):
  - Every `voltrix/no-physical-sides` warning `npx expo lint` reports in either app (17 coach, 16 client at the merge:
    `app-lock.tsx`, `barcode-scanner.tsx`, `hold-screen.tsx`, `sheet.tsx` and `toast.tsx` in both apps, coach
    `src/app/(app)/settings/booking.tsx` and `src/components/client-progress.tsx`, client
    `src/app/(app)/trainers/[id].tsx`, and any other the lint names). A one-sided key becomes its logical key
    (DESIGN 5.3); a symmetric pair (`left: 0, right: 0`, matching corners) becomes its logical pair; a
    `textAlign: 'right'` becomes `align('end')`. Afterwards both apps report 0 such warnings.
  - `src/components/dir.tsx` (identical): `useInsideLtr()` exported, and `mirrorIcon` swaps `arrow-undo` and
    `arrow-redo` (each with its `-outline`, `-sharp` and `-circle` forms, where Ionicons has them) in right to left,
    as it swaps forward and back. Its tests in `apps/*/tests/dir-*.test.ts`.
  - `src/components/sheet.tsx` (identical), and any other component the owner centre opens in a React Native `Modal`:
    the content wraps in `LtrOnly` when `useInsideLtr()` is true, so a sheet opened from the owner centre is left to
    right on the web (where the Modal is a portal outside the page's `LtrOnly`) and on phones (where it is its own
    native root), and `useRTL()` says false inside it (DESIGN 5.4).
  - The coach's Restore client button and tile (the files that draw `arrow-undo`): the icon through `DirIcon`.
  - `e2e/suites/rtl.mjs`: a coach case on the owner centre's index (scopes `['[data-ltr-only]']`, chevrons `page`)
    holding every element at its `en` position in `ar-XB`, a case for a sheet opened from it, and a legal reader case
    reached through a document link. `e2e/suites/rtl-coach.mjs`: a case on the Settings state that shows the
    visibility pill (`components/visibility.tsx`), and on Home's ghost note if a state shows it. Screen states these
    cases need may be added to `e2e/screens/coach/*.mjs` (new states only; no existing state changes).
  - `e2e/lib/export.mjs`: a cached build that is used counts as the newest (touch its `.done` when `exportApp` returns
    it), so a later build of other inputs never evicts the build `english --base` is about to serve; a test in
    `e2e/tests/` (a new file).
  - `e2e/lib/browser.mjs`: a page error records ``e.stack || `${e.name}: ${e.message}` ``, so an error without a
    JavaScript stack is named.
  - Every `.gitignore` that lists `node_modules/`: `node_modules` (no slash), so a symlink is ignored too.
  - `docs/worldwide/reports/m03a.md`; `docs/worldwide/english-changes/m03a.json` only if an English screen changes.
- **Not.** Anything else; fonts and type (M03b); `eslint.config.js` (the conductor turns `no-physical-sides` into an
  error at the merge, once it reports 0).
- **Checks.** In both apps `npx expo lint` (0 `voltrix/no-physical-sides`), `npx tsc --noEmit`, `npm test`;
  `node --test 'e2e/tests/**/*.test.mjs'`; `node e2e/run.mjs suite rtl`, `suite rtl-coach` and `suite rtl-client`;
  `node e2e/run.mjs english --base <the merge commit M03a starts from> --id m03a` (no difference in `en`, or each
  listed); `node scripts/worldwide-gate.mjs --workers 2`.
- **Push.** `git push origin worldwide-m03a`.

#### M03b. Wave 0.3 merge follow-ups: fonts and formats

Added at the wave 0.3 merge, beside M03a, from the same commit.

- **Goal.** No script's ink leaves its line box; a style that names a font keeps its weight in every language;
  `longDate` and `shortDate` follow the `now` they are given; `/i18n-check` runs every vector in a test export.
- **Read.** `docs/worldwide/TRAINS.md` ("Wave 0.3"); `docs/worldwide/reports/{f5,f7}.md` ("For the conductor");
  DESIGN 4.1 to 4.7, 6, 12.1, 12.2.
- **Owns.** Only the lines each item needs (M03a owns other lines in some of the same files: its sides, never a font):
  - **Line heights.** Both apps' `src/constants/theme.ts` (the line-height factors of the script classes and
    languages, and per style where one factor cannot serve every style), `e2e/suites/scripts.mjs` (its written-out
    line heights; ink outside a line box becomes a failure, not a note, in every locale it draws), and
    `i18n/tests/fonts-app.test.mjs`. Today, at DESIGN 6.2's x1.8, Noto Nastaliq Urdu Bold reaches 2 px above its box in
    `headline` and 3 px in `button`, and Pashto's Kufi headings 1 px below theirs in `display`, `largeTitle` and
    `stat`. The decision (conductor, wave 0.3): raise the factors until no ink leaves its box in any style of any
    class, measured by the suite, rather than leave it to the Urdu screenshot review; English stays byte for byte.
    The report gives the new numbers for DESIGN 6.2.
  - **Weights with a font.** `i18n/eslint/index.cjs` (a new rule, `voltrix/font-with-weight`: `fontFamily` set from
    `Fonts.<role>`, directly or through a conditional, anywhere outside `src/constants/theme.ts`; `no-static-fonts`
    also counts `fontOf()` inside `StyleSheet.create`) with its tests in `i18n/tests/eslint-rules.test.cjs`; both
    apps' `eslint.config.js` (the new rule and `no-static-fonts` as errors); every line the new rule reports in both
    apps (about 65 coach and 76 client), each `fontFamily: Fonts.<role>` becoming `...fontOf('<role>')` (a
    conditional choosing the role inside `fontOf`), with any explicit `fontWeight` the style keeps after it; and
    `familyFor()` in `src/components/ui.tsx` (identical) returning `fontOf()`'s style. Afterwards the rule reports 0.
  - **Dates in another year.** Both apps' `src/i18n/runtime.ts` (a way to get the formatters at a given clock, for
    example `fmt(now)`, using the active pack and prefs and `createFormatters`' clock argument; nothing else in the
    file), `src/lib/format.ts` (`longDate` and `shortDate` decide the year from `now`), and
    `tests/format-golden.test.ts` (the `todo` rows become rows, including ones where `now` and the mocked clock fall
    in different years).
  - **Every vector in a test export.** `i18n/tools/lib/app.mjs` (F1a's) and both apps' `src/app/i18n-check.tsx`
    (F5's): a test export carries the format packs (not the catalogues) of every locale `checks.json` names, so
    `/i18n-check` runs all 803 vectors and shows them all passing; a store build carries only its languages, as
    before.
  - `docs/worldwide/reports/m03b.md`; `docs/worldwide/english-changes/m03b.json` only if an English screen changes.
- **Not.** Anything else; sides and direction (M03a).
- **Checks.** In both apps `npx expo lint` (0 `voltrix/font-with-weight`, rules at error), `npx tsc --noEmit`,
  `npm test`; `node --test 'i18n/tests/**/*.test.*'`; `node e2e/run.mjs suite scripts` in `ar-XB` and `en-XA` and
  `/scripts-check` in a test export with no note or failure; `/i18n-check` in a test export: every vector passing;
  `node e2e/run.mjs english --base <the merge commit M03b starts from> --id m03b` (no difference in `en`, or each
  listed); `node scripts/worldwide-gate.mjs --workers 2`.
- **Push.** `git push origin worldwide-m03b`.

#### M03c. Wave 0.3 merge follow-ups: what M03a and M03b found

Added after M03a and M03b merged (`TRAINS.md`, wave 0.3). It starts from `worldwide-merge-0.3` with both merged and is
merged before the merge checks.

- **Goal.** A regular word inside heavier text stays regular in every language; the signs of a change look as they do
  today in English; the line-height check covers `timer`; the formats check page fails on a vector that does not run;
  a toast raised from the owner centre is left to right like the owner centre; the owner centre's own font lines keep
  their weight; `i18n/.gitignore` loses the line it kept only for a test.
- **Read.** `docs/worldwide/TRAINS.md` ("Wave 0.3"); `docs/worldwide/reports/{m03a,m03b,f5}.md`; DESIGN 4.4, 5.4, 6.2.
- **Owns.** Only the lines each item needs:
  - Both apps' `src/constants/theme.ts`, `systemFont()` only: it gives the weight with every family, 400 and Android's
    500 included (checked against React Native's Android typeface code in `node_modules/react-native`, so a medium
    family with weight 500 is not made bolder), so a nested regular span (`ui.tsx:414`'s " (optional)", client
    `progress/check-in.tsx:299`, client `(tabs)/habits.tsx:393`) does not inherit its parent's weight where the
    language draws in the system font; `i18n/tests/fonts-app.test.mjs` (the expectations that change). English does
    not change.
  - Both apps' `src/lib/format.ts`, `signedNumber` only, and `tests/format-*.test.ts`: in English it gives what
    today's hand-made signs give at the three places DESIGN 4.4 names (client `progress/index.tsx:83-86`, coach
    `components/client-progress.tsx:75-77`, client `habits.tsx:239`: U+2212 for minus, and `±` for zero where today's
    code writes it, as an option the caller asks for), recorded as golden rows from today's code; other languages keep
    CLDR's signs. The later owners of those three places then change no English when they adopt it.
  - Both apps' `src/app/scripts-check.tsx` (a `timer` sample), `e2e/suites/scripts.mjs` (`timer` in its scale), and
    `theme.ts`'s class line factors for `timer` only if the suite finds ink outside its box.
  - `e2e/fixtures/shared-formats.mjs`: `checksPass` requires every vector of `checks.json` to pass and none to show
    "Not run", with its comment.
  - Both apps' `src/components/toast.tsx` and the toast call path it needs: a toast raised from inside `LtrOnly` draws
    left to right (`useInsideLtr()` from `dir.tsx` at the place it is raised); a case in `e2e/suites/rtl.mjs` if a
    screen state can raise one from the owner centre.
  - The owner centre's `fontFamily: Fonts.<role>` lines (both apps' `components/owner/parts.tsx` and
    `app/(app)/owner/_layout.tsx`, 8 places): `...fontOf('<role>')`, and `i18n/eslint/scope.cjs` or the lint config so
    `voltrix/font-with-weight` and `voltrix/no-physical-sides` also check the owner centre (the literal rules still
    skip it, decision 19).
  - `i18n/tests/cldr-data.test.mjs` (the `.gitignore` assertion becomes `/^node_modules$/m`) and `i18n/.gitignore`
    (the extra `node_modules/` line and its comment go).
  - `docs/worldwide/reports/m03c.md`; `docs/worldwide/english-changes/m03c.json` only if an English screen changes.
- **Not.** Anything else.
- **Checks.** In both apps `npx expo lint` (0 errors), `npx tsc --noEmit`, `npm test`; `node --test
  'i18n/tests/**/*.test.*'`; `node e2e/run.mjs suite scripts` and `suite rtl`; the formats states in a test export
  (`node e2e/run.mjs sweep --screens 'formats*' --locale en`); `node e2e/run.mjs english --base <the commit M03c starts
  from> --id m03c` (no difference in `en`, or each listed); `node scripts/worldwide-gate.mjs --workers 2`.
- **Push.** `git push origin worldwide-m03c`.

#### M03d. Wave 0.3 train gate: a name beside "just now"

Added after the wave 0.3 train gate (`TRAINS.md`, "Train gate"). It starts from `worldwide-merge-0.3` at the commit
that adds this section and is merged before the gate runs again.

- **Goal.** In `ar-XB` the coach session's "Booked by" row (`sessions/[id].tsx:752`, "Sipho, in Voltrix · just now")
  keeps the client's name out of the override. Since F5, `ago()` returns a catalogue message for "just now" (and for
  a day a week or more before), so the row's text holds U+202E and `e2e/checks/bidi.mjs` fails on the bare name: the
  gate on 465eb1f fails `coach session ar-XB` at 360, 390 and 1280, and nothing else in the sweep. The name is
  isolated the way a message argument is (DESIGN 1.7: FSI ... PDI, `isolate()`), until C4 makes the row one message
  (Train 2). English does not change on screen.
- **Read.** DESIGN 1.7 and 11; `e2e/checks/bidi.mjs`; `apps/coach/src/lib/format.ts` (`ago`, `relativeDay`,
  `time24`, `timeRange`: the helpers that can return a message); `TRAINS.md` ("Wave 0.3", "Train gate").
- **Owns.**
  - `apps/coach/src/app/(app)/sessions/[id].tsx`: the "Booked by" row's `subtitle` (line 752) and one import of
    `isolate` from `@/i18n/generated/core/index` (as `settings/units.tsx:15` imports `collator`).
  - `docs/worldwide/english-changes/m03d.json`: the row's English text gains FSI and PDI around the name (kind
    `change`; the same letters and pixels).
  - `docs/worldwide/reports/m03d.md`. Besides the usual, it lists without changing them the other places in both apps
    where a typed value (a name, a title, a place, a note) shares one string with the output of a helper that can
    return a message, each with its file and line and the package of PLAN.md that owns that file, so the owner
    extracts it as one message (rule 8, `assembled`).
- **Not.** Anything else: no other call site, no change to `lib/format.ts`, the checks or `e2e/known.json`.
- **Checks.** In the coach app `npx expo lint` (0 errors), `npx tsc --noEmit`, `npm test`; `node e2e/run.mjs sweep
  --app coach --screens 'session*' --locale en --locale en-XA --locale ar-XB` (no failure, `checks/bidi.mjs`
  included); `node e2e/run.mjs english --base <the commit M03d starts from> --id m03d` (only the listed change);
  `node scripts/worldwide-gate.mjs --workers 2`.
- **Push.** `git push origin worldwide-m03d`.

#### M03e. Wave 0.3 follow-ups: what M03d found

Added after M03d merged (`TRAINS.md`, wave 0.3, "Fourth merge step"). It starts from `worldwide-merge-0.3` at the
commit that adds this section, with every wave 0.3 package merged, and is merged before Train 1 starts.

- **Goal.** The English diff compares a screen's pixels unless its visible English changed or a `pixels` entry names
  it, so a listed change that keeps the words (an `assembled` sentence, marks only) can no longer hide a pixel change.
  The owner centre's dates, times and "just now" are English and as today, whatever the person's language and Units
  and formats (decision 19, DESIGN 5.4: the owner centre stays English and unchanged).
- **Read.** `TRAINS.md` ("Train gate", "Fourth merge step"); `docs/worldwide/reports/m03d.md` ("For the conductor");
  DESIGN 1.7, 4.1, 5.4, 12.1 (`english`), decision 19; rule 8; `apps/*/src/lib/format.ts`, `src/i18n/runtime.ts`;
  `apps/*/tests/format-golden.test.ts`.
- **Owns.** Only the lines each item needs:
  - `e2e/lib/english.mjs`, `compareEnglish` only, and its cases in `e2e/tests/run.test.mjs`. A screen's pixels are
    compared, and a difference fails as `english-pixels`, unless the screen's text, dialogs or accessibility tree
    differ from before once bidi marks (U+200E, U+200F, U+061C, U+202A to U+202E, U+2066 to U+2069) are left out, or an
    entry of kind `pixels` names the screen. Cases: a listed `assembled` or marks-only change with a pixel difference
    fails; with a `pixels` entry it passes; a listed change of visible words skips pixels as today. The comment above
    it and `run.mjs`'s usage line say the same. `docs/worldwide/english-changes/m03d.json` keeps working (its pixels
    are the same).
  - Both apps' `src/i18n/runtime.ts` and `src/lib/format.ts` (identical in both apps, twins): a way to run the
    existing helpers in English with region ZA's formats and the default choices, for example `inEnglish(() =>
    when(d))`, so each helper keeps its name and signature (rule 6) and every other caller is unchanged; and the
    owner centre's calls of those helpers (both apps' `components/owner/` files `activity`, `announcements`,
    `blocked`, `content-list`, `controls`, `numbers`, `parts`, `people-list`, `person-sheets`, `person-view`,
    `remove-sheet`, `reports`, and any other owner-centre file of rule 5 with a call of a `lib/format.ts`,
    `lib/units.ts` or `lib/money.ts` helper or of `fmt()`, each listed in the report). Only those call lines and
    imports change in the owner centre.
  - A unit test in both apps (`tests/format-owner.test.ts`): with the active language Arabic (`ar`) and with Afrikaans
    (`af`), and with a 12-hour clock chosen, the English way gives the golden table's English rows (`ago` "just now"
    and a week before, `time24`, `shortDate`, `longDate`, `dayMonthShort`, `monthYear`), and with English active the
    output is identical to the helpers called directly.
  - `docs/worldwide/reports/m03e.md`; `docs/worldwide/english-changes/m03e.json` only if an English screen changes
    (none is expected: in English with region ZA the owner centre's output is today's).
- **Not.** Anything else: no other helper caller, no owner-centre text or layout, no catalogue.
- **Checks.** In both apps `npx expo lint` (0 errors), `npx tsc --noEmit`, `npm test`; `node --test
  'e2e/tests/**/*.test.mjs'`; `node i18n/tools/check.mjs --twins`; `node e2e/run.mjs english --base <the commit M03e
  starts from> --id m03e` (no difference); `node scripts/worldwide-gate.mjs --workers 2`.
- **Push.** `git push origin worldwide-m03e`.

## How an extraction package works (Trains 1 to 3)

Every X, C and K package does the same steps in its own files, in this order.

- **Read** (every extraction package): DESIGN 1, 4.3 to 4.11, 5.6, 6.4, 7.8, 7.9 and 10; its areas in
  `coach-texts.md` or `client-texts.md`; `formats.md` appendix A for the helpers its files define and call;
  `tooling.md` appendices A and B for its files.
- **Not** (every extraction package): any file not in its list, in particular `src/i18n/**`, the format core
  (`lib/format.ts`, `lib/zones.ts`, `lib/units.ts`, `lib/phone.ts`, coach `lib/money.ts` and `lib/hours.ts`), other
  packages' catalogues, the owner centre and `legal-content.ts`. A needed change there goes to the conductor.

1. **Screens first.** A first commit adds the package's screen states to `e2e/screens/<app>/<area>.mjs` and their
   data to `e2e/fixtures/<app>-<area>.mjs` (rule 9): every page, sheet, empty state, error and banner the owned files
   draw, reached by URL and by actions on `testID`s. It changes no app code. `node e2e/run.mjs sweep --screens
   '<area>*' --locale en` must pass on it.
2. **Texts to catalogues.** Every user-visible English text of the owned files, accessibility labels and hints, alert
   and confirm texts included, goes into the package's catalogues (DESIGN 1.2 to 1.4): whole sentences, never pieces;
   a `plural` wherever a count shows (no comparison with a number choosing a text, DESIGN 10.2); `select` where a
   sentence changes with a kind; a `code` argument for every value from a closed set (pay methods, kinds, weekdays,
   1.9); numbers as arguments, never digits in the text (4.4); dates formatted inside the message, relative times as
   `{when, relative}` (4.3); a `{@key}` reference where a sentence quotes another label (1.3); `note` on every
   message with arguments or of three words or fewer; `fit` on every message; `max` where a width is fixed; `ltr` for
   phone numbers, codes, email addresses and URLs; `name` for people's names.
3. **Code to keys.** Each text becomes `t()` or `<T>`; module constants hold keys (DESIGN 1.6); providers keep keys or
   codes; text that leaves the app (share text, clipboard, WhatsApp, calendar) uses `t.plain()`.
4. **Formats and server words.** The format helpers defined in owned files (`formats.md` appendix A) are rebuilt on
   `fmt()` and `lib/format.ts` with their signatures kept; the places of `formats.md` section 3.7 in owned files
   compare dates or parts, not formatted text; database sentences and stand-in words are compared as keys (DESIGN
   7.8, 7.9), and each place that compares one gets a unit test that reads the sentences from the migrations through
   `error-map.json` and asserts the key the code compares.
5. **No warnings left.** No `voltrix/*` warning remains in owned files. `// i18n-ignore: <reason>` is only for text
   that is not language (a brand name inside a URL, a test value).

Checks of every extraction package, besides its own:

- In both apps: `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test`; `npx eslint --max-warnings 0
  <owned files>`.
- `node i18n/tools/check.mjs`; `node i18n/tools/literals.mjs --check`, and `--file` gives 0 for every owned file;
  `node i18n/tools/provenance.mjs --base <train base> --files <owned files>`.
- `node e2e/run.mjs sweep --screens '<area>*'` in `en`, `en-XA` and `ar-XB` at the three widths: no layout failure
  outside `e2e/known.json`; in `en-XA` every unaccented text is an argument, a brand name, or text from a file another
  package owns (named in the package's report); in `ar-XB` `checks/bidi.mjs` passes (DESIGN 11).
- `node e2e/run.mjs english --base <train base>`: no text, dialog, accessibility-tree or pixel difference in `en`
  except what `docs/worldwide/english-changes/<id>.json` lists.
- `node scripts/worldwide-gate.mjs --strict`.
- **Push:** `git push origin worldwide-<id>`, then the handover of rule 12.

In the lists below, "Harness `<area>`" means `e2e/screens/<app>/<area>.mjs` and `e2e/fixtures/<app>-<area>.mjs` for
each app the package touches, and every package also owns `docs/worldwide/english-changes/<id>.json` and
`docs/worldwide/reports/<id>.md`.

## Train 1. Shared screens, server texts, web (parallel: X1, X2, X3, X4, X5, V1, V2, W1)

The identical files (changed in both apps the same way), the Edge Functions and their migrations, and the web shell,
invite page, store and permission texts. Before Train 2, the conductor checks that `i18n/twins.json` still lists every
file identical in both apps.

#### X1. Shared blocks, account, holds and app errors

- **Goal.** The texts of the shared building blocks, account pieces, hold screens and the not-found page; the
  not-available page for people who are not owners (DESIGN 5.4); hold reasons by code and English mail subjects with
  codes (DESIGN 7.5); the error lookup of DESIGN 7.9 inside `plainError`; `fitFont` and `StatStrip` by script and
  grapheme (DESIGN 6.4); uppercase and hyphenation in the shared `Text` (DESIGN 6.2, 6.4).
- **Read.** DESIGN 5.4, 6.2, 6.4, 7.5, 7.8, 7.9; `coach-texts.md` areas 1 and 15 and "Files shared byte-for-byte";
  `client-texts.md` the same; `server-texts.md` sections 1.1, 1.2, 2 and 4.
- **Owns.** Identical files: `src/components/ui.tsx`, `sheet.tsx`, `sticky-footer.tsx`, `toast.tsx`, `chips.tsx`,
  `count-badge.tsx`, `avatar.tsx` (initials by grapheme, DESIGN 4.11), `email-code.tsx`, `change-email.tsx`,
  `hold-screen.tsx`, `sign-out-others.tsx`, `verified-badge.tsx`, `not-available.tsx` (new); `src/lib/account-status.tsx`,
  `auth-links.ts`, `biometrics.ts`, `biometrics.web.ts`, `confirm.ts`, `device.ts`, `device.web.ts`, `leave-guard.ts`,
  `links.ts`, `email-mode.ts`, `invite-code.ts`, `error-lookup.ts` (new: the lookup order of DESIGN 7.9 over
  `error-map.json`, with no `@/` imports, so Node tests it); `src/app/+not-found.tsx`, `src/app/hold.tsx`,
  `src/app/(auth)/_layout.tsx`, `src/app/(app)/owner/_layout.tsx` (the answer to someone who is not an owner,
  `:41-53`, only: it renders `not-available.tsx`). Both apps: `src/lib/errors.ts`, `tests/errors-*.test.ts`,
  `tests/hold-*.test.ts`. Catalogues: `i18n/en/shared/blocks.json`, `shared/account.json`, `shared/hold.json` (one
  sentence per `reason_code`), `errors/app.json`. Harness `blocks`.
- **Size.** About 136 strings in the identical files, 51 in the two `errors.ts`, 17 hold reasons and the not-available
  page: about 210; about 5,000 lines.
- **Also.** `plainError(error, fallback = TRY_AGAIN)` keeps its signature (coach `lib/errors.ts:89`, client `:77`)
  and finds words in the order of DESIGN 7.9; an exported English constant passed as `fallback` is translated inside
  (rule 6). The request-gate marker and Auth's English (`AUTH`, coach `errors.ts:12-37`) and `CODES` (`:41-53`) become
  keys; an error with `code: 'timeout'` maps to its own key. The hold screen shows the reason code's sentence first
  and `ban.reason` below under "Note from Voltrix" with `langProps('en')`; its email subjects stay English with
  `[hold-suspended]`, `[hold-blocked]` and `[my-information]` (`hold-screen.tsx:157-160,215`). Its dates use `fmt()`,
  and its `toDateString()` comparisons compare dates (`formats.md` 4.1). The shared `Text` upper-cases in JavaScript
  on Android when the phone's language is `tr` or `az` and keeps the original as the accessibility label, and sets
  `android_hyphenationFrequency="normal"` on body and long texts in every language except English.
- **Push.** `git push origin worldwide-x1`.

#### X2. Legal chrome and short legal texts

- **Goal.** DESIGN 8: the legal screens' own words; the note that the English is the agreement; the documents inside
  `LtrOnly` with `langProps('en')`; `i18n/en/legal/short.json` from `scripts/legal`; the `legalShort` display
  (`english` or `summary`, with the marker of DESIGN 8.2); `TermsPayload` sending `locale` and `shown`.
- **Read.** DESIGN 8, 15.1 (file 1); `legal-site-store.md` sections 1 and 2 and "For the design";
  `scripts/legal/README.md`.
- **Owns.** Identical files: `src/components/legal/legal-document.tsx`, `legal-reader.tsx`, `terms-gate.tsx`,
  `terms-notes.tsx`, `update-app.tsx`; `src/components/privacy-policy.tsx`, `community-rules.tsx`; `src/lib/terms.tsx`,
  `gate-events.ts`; `src/app/terms.tsx`, `src/app/(app)/settings/legal/[doc].tsx`,
  `src/app/(app)/settings/privacy-policy.tsx`, `src/app/(app)/rules.tsx`. Also `scripts/legal/build.mjs` and
  `scripts/legal/lib/**` (the `short.json` output only), `scripts/legal/README.md`, new test files under
  `scripts/legal/tests/` (`short.test.mjs`); `i18n/en/legal/short.json` (written by `node scripts/legal/build.mjs`),
  `i18n/en/legal/chrome.json`. Harness `legal`.
- **Size.** 88 strings in the legal chrome and about 50 generated short texts; about 2,400 lines.
- **Also.** `scripts/legal/content/**`, `scripts/legal/history/**`, `scripts/legal/out/**` and `legal-content.ts` do
  not change by one byte: `scripts/legal/build.mjs --check`, `scripts/legal/tests/build.test.mjs:15-36` (not edited)
  and the gate's legal pin (DESIGN 8.1) hold that. The new test requires every text of `short.json` to equal its
  string in `legal-content.ts`. The version date (`lib/terms.tsx:81-105`, `versionDate` at `:100`) uses `fmt()`. The
  sentence pieces of `legal-site-store.md` "For the design" item 9 become whole sentences; document names in the
  chrome become keys (item 10).
- **Push.** `git push origin worldwide-x2`.

#### X3. Chat and calls

- **Goal.** The texts of chat, calls and the chat list; stand-in words (DESIGN 7.8); call control labels with `max`
  (DESIGN 6.4).
- **Read.** DESIGN 6.4, 7.8, 7.9; `coach-texts.md` area 9; `server-texts.md` sections 1.2 and 6.
- **Owns.** Identical files: `src/app/(app)/call.tsx`, `src/app/(app)/chat/[id].tsx`, `src/components/call-view.tsx`,
  `call-view.web.tsx`, `chat-list.tsx`; `src/lib/call-page.ts`, `calls.ts`, `chat-photo.ts`, `chat.ts`, `ring.ts`,
  `stand-ins.ts` (new: recognises the server's stand-in words in the fields DESIGN 7.8 names and gives the key of the
  no-name sentence; no `@/` imports). Both apps: `tests/stand-ins.test.ts`, `tests/call-keys.test.ts`. Catalogue
  `i18n/en/shared/chat.json`. Harness `chat`.
- **Size.** 145 strings; 3,214 lines.
- **Also.** `lib/chat.ts:276-277` compares dates, not "Today" and "Yesterday"; the helpers `dayLabel` (`:262`),
  `shortWhen` (`:274`), `formatSeconds` (`:201`) and `callLabel` (`:210`) are rebuilt on `fmt()`; the call pattern
  of `server-texts.md` section 1.2 (`call.tsx:573`) compares keys, with its unit test.
- **Push.** `git push origin worldwide-x3`.

#### X4. Reels, stories, comments and reports

- **Goal.** The texts of the social pieces both apps share, compact counts (DESIGN 4.4), and report reasons by key
  (DESIGN 7.7).
- **Read.** DESIGN 4.4, 7.7, 7.8; `coach-texts.md` area 10.
- **Owns.** Identical files: `src/components/comments-sheet.tsx`, `likers-sheet.tsx`, `post-menu.tsx`,
  `reel-card.tsx`, `reel-view.tsx`, `report-sheet.tsx`, `share-sheet.tsx`, `stories-row.tsx`, `video-viewer.tsx`,
  `on-video-button.tsx`; `src/lib/media-cache.ts`, `share-reel.ts`, `social.ts`. Both apps: `tests/social-*.test.ts`.
  Catalogues `i18n/en/shared/social.json` and `i18n/en/content/reportReasons.json` (one entry per code of
  `REPORT_REASONS`, `lib/owner-rules.ts:203-232`, with `stored` set to the code). Harness `social`.
- **Size.** About 150 strings; about 3,700 lines.
- **Also.** `compactCount` (`lib/social.ts:41-46`) becomes `fmt().number(n, 'compact')`, and the counts it feeds
  become `{n, number, compact}` arguments with `compact` plurals; English stays byte for byte. The report sheet shows
  `content.reportReasons.<code>` and the English label for an unknown code, and uses its own key instead of
  `NOT_READY` (`report-sheet.tsx:14,52`); `lib/owner.ts` and `lib/owner-rules.ts` do not change. A shared reel is
  recognised by `shared_reel` (`lib/social.ts:37-38`), not by the stored "🎬 Reel" text. The share pattern
  (`share-sheet.tsx:73`) compares keys, with its unit test.
- **Push.** `git push origin worldwide-x4`.

#### X5. Notifications, notices, food and the calendar link

- **Goal.** The texts of notification settings and prompts, the push and reminder channels in the app language,
  each phone's formats sent to its device row (DESIGN 7.2), Messages from Voltrix rendered from `kind` and `ref`
  (DESIGN 7.5), announcements' frame, food logging pieces with food search in the person's language and region
  (DESIGN 4.10) and default meal names (DESIGN 7.7), day summaries and charts, and the calendar link page.
- **Read.** DESIGN 2.6 (step 6), 4.4, 4.8, 4.10, 7.2, 7.5, 7.6, 7.7; `coach-texts.md` areas 2, 4, 5 and 14;
  `server-texts.md` sections 4 and 9.
- **Owns.** Identical files: `src/components/announcement-banner.tsx`, `notices-list.tsx`,
  `notification-settings.tsx`, `push-ask.tsx`, `reminder-offer.tsx`, `barcode-scanner.tsx`, `day-summary.tsx`,
  `food-sheet.tsx`, `line-chart.tsx`, `calendar-link-page.tsx`; `src/lib/notices.tsx`, `app-active.ts`, `news.ts`,
  `food.ts` (with `mealName()`), `calendar-link.ts`, `push-choices.ts`, `push-rules.ts`, `push.ts`, `push.web.ts`;
  `src/app/(app)/settings/notifications.tsx`, `src/app/(app)/settings/messages.tsx`. Each app's own copy (they
  differ): `src/lib/push-app.ts`, `src/lib/notify.ts`, `src/lib/notify.web.ts`. Both apps: `tests/food-*.test.ts`,
  `tests/notices-*.test.ts`. Catalogues `i18n/en/shared/notify.json`, `shared/notices.json`, `shared/food.json`,
  `shared/calendarLink.json`. Harness `notify`.
- **Size.** About 300 strings with 37 notice sentences; about 4,300 lines.
- **Also.** The store-build swaps of `lib/notices.tsx:56-75` become keys. `onLanguageChange()` resets `channelsReady`
  (`lib/push.ts:93-147`) and `channelReady` (`lib/notify.ts`, coach `:11-22`) and calls `setNotificationChannelAsync`
  again with the same ids and the new names; it reschedules the local reminders; and `lib/push.ts` calls
  `set_push_device_formats` with the device id `register_push_device` returned (`:188`), after registering and after
  each change of language or formats (falling back to nothing on `PGRST202`). `push-app.ts`'s constants
  (`CHANNEL_NAMES`, `:9-16`, and the rest) hold keys. Quiet hours show in the person's hour cycle
  (`lib/push-rules.ts:131-134`). Food: the number helpers (`lib/food.ts:191-214`) use `fmt()`; the kJ input stays
  (`:311-317`); meal names are translated and their hours unchanged (`:45-51`); search and names follow DESIGN 4.10;
  `mealName()` shows a stored name matching `^Meal \d+$` as `shared.food.mealDefault`. `day-summary.tsx:118` stops
  cutting "g" off formatted text; `dayTitle` (`lib/food.ts:242`) and `line-chart.tsx`'s own `shortDate` (`:35`) use
  `fmt()`. The relative times in `calendar-link-page.tsx:224` and `notices-list.tsx:98` become `{when, relative}`
  (DESIGN 4.3).
- **Push.** `git push origin worldwide-x5`.

#### V1. Push words and the calendar feed

- **Goal.** DESIGN 7.2 and 7.4, and migration 2 of DESIGN 15.1.
- **Read.** DESIGN 4.1, 7.1, 7.2, 7.4, 15; `server-texts.md` sections 3, 6 and 9;
  `supabase/migrations/20261012090000_round4_notifications.sql:42-60,418-839,864-926,1071-1138`;
  `supabase/functions/send-push/send.ts`, `apns.ts`; `supabase/functions/calendar-feed/feed.ts`.
- **Owns.** `supabase/migrations/20261203110000_release_c_push_calendar.sql`,
  `supabase/tests/release-c-push-calendar.sql`, `supabase/functions/send-push/**` (in `send.ts` only the `localize`
  call at the top of `sendOne`, `:287`, before the platform branch, `:289-292`; new `localize.ts` and
  `localize.test.ts`), `supabase/functions/calendar-feed/**` (`feed.ts`; new `feed.test.ts`),
  `i18n/en/server/push.json`, `i18n/en/server/calendar.json`.
- **Size.** 69 push strings and 9 calendar texts; `push_render` (about 420 lines of SQL) re-created.
- **Not.** `apps/**`; `supabase/functions/send-email/**` (V2); other migrations; `i18n/core/**` (it uses F1b's
  `serverPrefs` and F1a's packs).
- **Checks.**
  - `node supabase/tests/run.mjs`: golden `push_render` output for every kind, recorded before the change: `data`
    byte for byte the same, `i18n` added with the device's, the account's and the country's formats, dates in `args`
    as ISO timestamps with the zone; `set_push_device_formats` changes only the caller's own device and refuses a
    malformed object; `calendar_feed_v2` facts and grants (service role only); the guard stops the file when
    `push_render` differs.
  - `node i18n/tools/build.mjs --functions`, then `node --test 'supabase/functions/**/*.test.ts'`: `localize` with a
    null locale or null formats gives exactly the golden English `data` words and today's look for every kind; `en`
    with formats sent by an `en-US` phone gives that phone's look; another language through its pack; an unknown or
    hidden locale gives English; an `ios` item through `applePayload` carries the translated title and body; `i18n`
    is gone from what is sent; the chat preview cut at 300 graphemes; `feed.ts` in English writes today's calendar
    text; `PGRST202` falls back to `calendar_feed`.
  - `node i18n/tools/raises.mjs --check`; `node scripts/worldwide-gate.mjs --strict`.
- **Push.** `git push origin worldwide-v1`.

#### V2. Emails and content shown by key

- **Goal.** DESIGN 7.3 and 7.7, and migration 3 of DESIGN 15.1.
- **Read.** DESIGN 7.3, 7.7, 8.2, 15; `server-texts.md` sections 7, 8 and 10;
  `supabase/migrations/20261007170000_exercises_and_workouts.sql:10-60,117-167`;
  `supabase/migrations/20261010120000_round2.sql:1134-1201,1621-1890`; `supabase/functions/send-email/handler.ts`,
  `index.ts`.
- **Owns.** `supabase/migrations/20261203120000_release_c_content.sql`, `supabase/tests/release-c-content.sql`,
  `supabase/functions/send-email/**` (the profile read with the service role key, 1.5 seconds at most, the metadata
  fallback), `i18n/en/server/email.json`, `i18n/en/content/exercises.json`, `content/templates.json`,
  `content/health.json`. Identical files: `src/lib/health.ts` (questions by key) and `src/lib/content.ts` (new:
  `exerciseName(row)`, `templateTexts(slug)` for the `p_texts` of `use_voltrix_template_v2`, `healthQuestion(key,
  fallback)`, which returns the server's English with `english: true` until the language's `healthNative` is true).
  Both apps: `tests/content-*.test.ts`.
- **Size.** 40 email strings, 132 exercise and template texts, 8 health questions.
- **Not.** The apps' screens (C3, C5, C6, K2 and K4 use `lib/content.ts` later); `supabase/functions/send-push/**` and
  `calendar-feed/**` (V1); other migrations; the 50 exercises' English names (DESIGN 7.7).
- **Checks.**
  - `node supabase/tests/run.mjs`: the 50 keys set where `trainer_id is null`, a seeded trainer exercise named
    "Barbell squat" keeping a null key, and the file stopping with nothing changed when a library name is missing;
    `use_voltrix_template_v2` writes the passed texts field by field and English where one is missing, with v1's
    result and grants.
  - A test reads the seed migrations and requires each catalogue `text` to equal the server's English exactly.
  - `node --test 'supabase/functions/**/*.test.ts'`: `handler.test.ts` keeps its English assertions (`:105`,
    `:187-205`) and adds a right-to-left language, a plural, the profile read timing out, and the metadata fallback;
    `npm test` in both apps (`healthQuestion` in English until `healthNative`).
  - `node i18n/tools/raises.mjs --check`; `node scripts/worldwide-gate.mjs --strict`.
- **Push.** `git push origin worldwide-v2`.

#### W1. Web shell, invite page, store and permission texts

- **Goal.** DESIGN 9.1 to 9.4 and Appendix C, beyond the pre-paint script F4 added.
- **Read.** DESIGN 6.3, 9, Appendix C; `legal-site-store.md` sections 3 to 5 and "For the design" items 12 to 17.
- **Owns.** Both apps: `public/sw.js`, `public/index.html` (the comment at `:8` only), `src/i18n/offline.ts` and
  `src/i18n/offline.web.ts` (new), `config/i18n.js` (`expo.locales` from `config/locales/*.json`).
  `.github/workflows/web-deploy.yml` (the `_headers` rule for `/assets/src/i18n/generated/bundles/*` and `i18n/**` in
  the paths). Generators: `i18n/tools/lib/targets/site.mjs`, `store.mjs`, `native.mjs` (Appendix C). Site:
  `site/src/invite.js`, `site/src/site.css`, `site/build.mjs` (the font list, `:24-31`), `site/lib/pages.mjs` (the
  invite page's language list, and the support and delete-account steps, `:336-356,414-420,454`, only),
  `site/tests/invite-core.test.mjs`, the invite part of `site/tests/e2e.mjs`, new files under `site/tests/`,
  `site/README.md`. Store and scripts: `store/check.mjs`, `store/README.md`, `scripts/play-publish.mjs` (uploading
  the listings), `scripts/tests/play-publish.test.mjs`, `scripts/tests/web-app.test.mjs`.
  Catalogues: `i18n/en/site/invite.json` (the English of today's `site/src/i/l/en.json`), `i18n/tr/af/site/invite.json`
  and `i18n/tr/ar/site/invite.json` (seeded from today's files, `by: "review"`), `i18n/en/store/listing.json` and
  `i18n/en/store/whatsNew.json` (the English of the `play` fields of `store/listings/en.json` and of
  `store/whats-new/en.txt`), `i18n/en/native/permissions.json` (from `apps/*/app.json:35-81`). The first outputs of
  `node i18n/tools/build.mjs --site --store --native`. Test `i18n/tests/native-locales.test.mjs` (Expo's writer on
  every generated file, DESIGN 9.4).
- **Size.** About 100 strings; about 2,800 lines.
- **Not.** `i18n/tools/*.mjs` and `i18n/core/**`; the apps' screens; `site/` pages other than the lines named;
  `site/tests/legal.test.mjs`; `apps/*/public/manifest.webmanifest` (stays English, DESIGN 9.1);
  `store/listings/en.json` and `store/whats-new/en.txt`.
- **Also.** After each language load the app posts the offline page's texts, `lang` and `dir` to the service worker
  (DESIGN 9.1). `invite.js` matches languages through `index.json`'s `aliases` (so `zh-TW` finds `zh-Hant`); the `rtl`
  list gains `ps` and `ckb`; `:lang()` rules stop uppercase and letter spacing for the scripts of DESIGN 6.2's
  no-uppercase rows. The invite messages quote the client app's button and tab through `{@key}` references. Today's
  `af` and `ar` invite files stay as they are until those languages are visible (DESIGN 9.2). The support and
  delete-account steps name each icon and its place, and say that labels are quoted as they read in English.
- **Checks.** `npm test --prefix site`; `node site/tests/e2e.mjs`; `node --test scripts/tests/*.test.mjs`; `node
  store/check.mjs`; `node i18n/tools/build.mjs --site --store --native --check` (English's store files reproduced);
  the escaping test; `npx expo config --json` in both apps; a web export in `ar-XB` whose service worker serves the
  offline page with `dir="rtl"`; `web-deploy.yml` parses with `apps/coach/node_modules/yaml` and its `_headers` step
  writes the bundle rule; `node scripts/worldwide-gate.mjs --strict`.
- **Push.** `git push origin worldwide-w1`.

#### M1a. Train 1 merge follow-ups: the gate and the harness

Added at the Train 1 merge (`TRAINS.md`, Train 1, "Sent to M1a and M1b"). It starts from `worldwide-merge-1` at the
commit that adds this section, with every Train 1 package merged, and runs beside M1b; the conductor merges both into
`worldwide-merge-1` before the merge step. Line numbers are those of that commit.

- **Goal.** The train gate's `ar-XB` sweep passes: a message's own words that a fixture also stores (a notice's
  title as the database writes it) are not taken for a typed value, and a food row's name and brand stay out of the
  servings message's override. The harness waits for a loading view by its test id as well as by its English label,
  for a reel's spinner, and for the call screen in the `rtl` suite. `contract.mjs` loses the KNOWN entries Train 1
  left, because the fixtures answer as the database does. The English diff's failure detail names the first line the
  listed changes do not explain.
- **Read.** `TRAINS.md` (Train 1); `docs/worldwide/reports/{x1,x2,x3,x4,x5}.md` ("For the conductor"); DESIGN 1.7,
  11, 12.1; rules 8 and 9; `e2e/checks/bidi.mjs`, `i18n/tools/pseudo.mjs`, `e2e/lib/browser.mjs`,
  `e2e/lib/english.mjs`, `e2e/tools/contract.mjs`.
- **Owns.** Only the lines each item needs:
  - **Bidi.** `e2e/checks/bidi.mjs`: `const PDF = '‬';` beside RLO and PDI (`:7-9`), and `:83` becomes `const
    ownWords = text[at - 1] === RLO && text[end] === PDF; if (!ownWords && !isolated(text, at, end)) bad.push(value);`,
    with a comment that `pseudo.mjs` wraps a message's literal words in one RLO … PDF run and keeps every argument
    outside it (`pseudo.mjs:107-112,137-138`). Not the wider form (any occurrence inside a run): it would pass
    `<RLM><RLO>htiw noisses Sipho<PDF>`, which must fail. Cases in `e2e/tests/bidi.test.mjs`: `<RLM><RLO>About your
    report<PDF>` passes for the value "About your report"; `<RLM><RLO>About your report today<PDF>` fails; `Sipho, in
    Voltrix · <RLM><RLO>just now<PDF>` fails on "Sipho"; a value right after another run's PDF and outside an isolate
    fails; `<RLM><RLO>🎬 Reel<PDF>` passes for "🎬 Reel".
  - **A reel as a chat's newest message.** A state `chat-list-reel` in `e2e/fixtures/shared-chat.mjs`, used by both
    apps' `e2e/screens/<app>/chat.mjs`: one chat's newest message is a shared reel (kind `text`, body "🎬 Reel",
    `shared_reel` true, `post_id` the base reel), so the Chats list draws `shared.chat.preview.reel`, which no state
    reaches today. Ayesha's rows stay as they are, so recorded screens do not change; the comment at `:182-184` says
    so.
  - **Food rows**, lent from C3 and K4, who make each of these lines one message in Trains 2 and 3: coach
    `src/components/client-nutrition.tsx:542` (the entry's spoken label) and `:548` (its subtitle), client
    `src/app/(app)/(tabs)/nutrition.tsx:378` (subtitle) and `:387` (spoken label), and one import line in each file.
    The food's name and brand go through `isolate()`, imported from `@/i18n/generated/core/index` as M03d did
    (`sessions/[id].tsx:31`), so in `ar-XB` they stay out of `shared.food.servings`' override (X5's report, section
    6: 15 screens).
  - **Readiness wait**, in one commit. `e2e/lib/browser.mjs` (`waitReady`, `:124-149`, and the comments at `:4` and
    `:131`): a placeholder counts by the selector list `'[aria-label="Loading"], [data-testid="loading"]'`, so each
    element counts once (`SkeletonRows` has `testID="loading"`, `ui.tsx:1553`); a reel's loading spinner,
    `[data-testid="reel-view"] [role="progressbar"]`, holds the wait only while it is visible and inside the
    viewport. Both apps' `src/components/calendar-link-page.tsx:134`: `testID="loading"` on the loading view, whose
    label is now a message. `e2e/suites/rtl.mjs:575`: the `call` case gets `act: (page) =>
    page.locator('[data-testid="call-more"]').waitFor({ state: 'visible', timeout: 10000 })`, as the cases at
    `:501-522` wait for their screen. A case in `e2e/tests/`: a page whose placeholder has `data-testid="loading"` and
    a label that is not English, removed after a moment; `waitReady` returns only after it is gone.
  - **Contract**, in one commit: `e2e/tools/contract.mjs`, `e2e/fixtures/base/functions.mjs`, and
    `e2e/fixtures/shared-chat.mjs` (`payload()` and `callAnswers()`, `:281-356`). Do it before the reel state, which
    changes other lines of `shared-chat.mjs`.
    1. `accept_terms`: the `RPC_CALLS` call at `:1346-1348` gets a third argument `{ with: 'shared-legal' }`, which
       seeds the published version (`shared-legal.mjs:17-19`); the call keeps the old build's payload (X2's payload is
       replayed through `shared-legal.mjs`'s own `contract` export). Delete the KNOWN entry at `:1583-1588`.
    2. `my_account_status`: the replay signs callers in with a real session. `caller()` (`:2020`) sets `session_id:
       id`, and the replay input (`:2109-2117`) inserts one `auth.sessions` row per signed-in caller after `seed.sql`,
       as `tests.new_session` does (`supabase/tests/lib.sql:313-325`); the rollback removes them. The fake keeps its
       `owner` key (`base/functions.mjs:596`). Delete the KNOWN entries at `:1581-1582`. Any other function that now
       answers differently gets its fixture fixed, or a KNOWN entry with its reason, named in the report.
    3. `start_call` and `update_call`: the base handlers (`base/functions.mjs:756-773`) answer as the database does.
       `start_call` returns `call_payload`'s row (the call with `caller_name`, `caller_avatar`, `callee_name`,
       `callee_avatar` and `callee_role`; `payload()` moves from `shared-chat.mjs` into the base or a shared helper),
       answers `busy` when the callee already has a ringing or accepted call, and keeps its two refusals.
       `update_call` takes `accept`, `decline`, `cancel`, `missed` and `end` with the transitions of
       `20261016220000_hang_up_ends_answered_call.sql:31-60`, refuses any other action (`Unknown call action %`) and
       sets `answered_here` on accept. Delete the six KNOWN entries at `:1591-1607`, and `CALL_ROW` (`:1539`) and
       `WHY.callRow` (`:1547`) if nothing else uses them. `callAnswers()` keeps only what the base cannot give: busy,
       yourself and the fixed CALL id.
    4. `report_content`: the base handler (`base/functions.mjs:748-751`) answers what the function returns (read it
       from the migration; the readers found `{ reported }`) instead of `{ status, id }`. The app reads only the error
       (`report-sheet.tsx:68`); check that no fixture reads more. Delete the two KNOWN entries at `:1589-1590`.
  - **English diff detail.** `e2e/lib/english.mjs`: `function applied(before, changes)` returns `before` with each
    listed change made (`explained()`'s loop, `:77-82`); `explained` becomes `before === after || applied(before,
    changes) === after`; the failure detail at `:118` reports `firstDifference(applied(a ?? '', mine), b ?? '')`.
    Pass and fail stay the same. A case in `e2e/tests/run.test.mjs`: with a listed change on line 1 and an unlisted
    one on line 2, the detail names line 2.
  - `docs/worldwide/english-changes/m1a.json`: the food rows' English gains FSI and PDI around the name and brand
    (kind `change`, the same letters and pixels); the `chat-list-reel` state's differences from the base (isolating
    marks in `list.row`'s spoken label); any contract change an English screen shows. `docs/worldwide/reports/m1a.md`.
- **Not.** Anything else: no other app line, no catalogue, no `e2e/known.json` entry, no `lib/auth.tsx`, no
  `i18n/en/errors/server.json`, none of M1b's lines.
- **Checks.** In both apps `npx expo lint` (0 errors), `npx tsc --noEmit`, `npm test`; `node --test
  'e2e/tests/**/*.test.mjs'`; `node i18n/tools/check.mjs --twins`; `node e2e/tools/contract.mjs` (eleven KNOWN
  entries fewer, and any new difference listed with its reason); `node e2e/run.mjs sweep --screens 'notify*'`, then
  `'chat*'`, then `'social*'`, each in `en`, `en-XA` and `ar-XB` (no failure, `checks/bidi.mjs` included, and nothing
  added to `e2e/known.json`); `node e2e/run.mjs suite rtl` three times in a row; `node e2e/run.mjs english --base <the
  commit M1a starts from> --id m1a` (only the listed changes); `node scripts/worldwide-gate.mjs --strict --workers 2`.
- **Push.** `git push origin worldwide-m1a`.

#### M1b. Train 1 merge follow-ups: app fixes

Added at the Train 1 merge, like M1a. It starts from the same commit, runs beside M1a, and is merged with it before the
merge step. Line numbers are those of that commit. Files identical in both apps change the same way in both.

- **Goal.** The owner centre's Home numbers and badges stay English and as today (decision 19). The link dialogs
  (expired, failed, switch account) show in the person's language when the app opens on a link. The Terms gate's
  language marks match what a screen reader says. There is one copy each of the refusal lookup and the stand-in check.
  A food with no name is stored in English and shown in the reader's language. A translated health question shows only
  when it translates the question the server sent. X2's legal header has its pixels entry.
- **Read.** `TRAINS.md` (Train 1); `docs/worldwide/reports/{x1,x2,x3,x4,x5,v2}.md` ("For the conductor"); DESIGN 5.4,
  7.7, 7.8, 7.9, decision 19; rules 6 and 8.
- **Owns.** Only the lines each item needs:
  - **Owner Home numbers.** Both apps' `src/components/owner/home.tsx:140,141,146,148`: `value: String(people)`,
    `String(n.active_7d)`, `String(n.paying)` and `String(n.open_reports)`, as before Release C and as
    `owner/numbers.tsx:71` does (not `inEnglish(() => fmt().number(n))`, which writes 1000 as "1 234").
    `src/components/count-badge.tsx:12-24`: an optional `english?: boolean` prop; when it is set the badge renders
    `inEnglish(() => t('shared.blocks.badge.count', { shown, count: Math.min(count, MOST) }))`, and `home.tsx:175`
    passes it. The blocks' own words around these numbers (StatStrip's spoken "No {label}") stay in the app language
    (`TRAINS.md`, Train 1, "Differences from DESIGN.md, kept", X1). A unit case for the badge's English branch: Latin
    digits, and "99+" above 99.
  - **Link dialogs.** `src/i18n/provider.tsx`: after `:123`, a module promise settled once `start()` has made the first
    language active (resolved right after `activate(...)` at `:193`), exported as `languageActive = ():
    Promise<void>`, with a comment that it is for code outside `LanguageProvider` (`useAuthLinks` runs in
    `AuthProvider`, which wraps it: `app/_layout.tsx:97-112`). `src/i18n/index.tsx:19` exports it.
    `src/lib/auth-links.ts` imports it (`:6`) and awaits it after `last = url;` (`:50`), so neither `notice()` nor
    `confirm()` runs before the language is active. `lib/auth.tsx` does not change. `e2e/fixtures/shared-blocks.mjs`
    `dialogShown` (`:168-175`), used by the states `blocks-link-expired`, `-failed` and `-switch`: outside `en` (the
    page's `?locale=`), the recorded dialog's message must not equal the English of its `shared.account.links.*`
    message; the lines of those states change only if they must pass the locale.
  - **Terms gate.** `src/components/legal/terms-gate.tsx`: `:328` becomes `<Lang lang={short.english && all ?
    short.lang : null}>`, because the disabled button's label is an app-language sentence (`:334-340`); in
    `CheckRow`'s Pressable, after `accessibilityLabel={label}` (`:388`), `{...(hint ? {} : lang)}`, so the checkbox's
    English name carries its language while no app-language hint shows. `{...lang}` stays on the inner Text.
  - **One lookup**, in this order. (1) `src/lib/error-lookup.ts:139-158` applies the no-name rule as
    `raises.mjs:1188-1191` does, whether or not the pattern has a `noName`: `if (p.name && isNoName(groups[p.name],
    map.standIns ?? [])) { if (!p.noName) return null; delete args[p.name]; return { key: p.noName, args }; }`; the
    synthetic "Client left the chat" case of `tests/call-keys.test.ts:89-117` is added to
    `tests/errors-lookup.test.ts`. (2) `src/lib/stand-ins.ts`: `refusalKey` keeps its `vt:` hint check, then returns
    `typeof message === 'string' ? (lookup(map, message)?.key ?? null) : null` in place of its own loop (`:61-78`),
    importing `lookup` from `./error-lookup` (relative, so the file keeps no `@/` import); `lookup()` accepts the
    fields it reads (`exact` required; `standIns`, `patterns`, `args` and `generic` optional); the comment at
    `:53-56` follows. (3) `src/lib/social.ts` imports `refusalKey`, `whoIs` and `type RefusalMap` from
    `@/lib/stand-ins`, deletes its own `RefusalMap` and `refusalKey` (`:100-114`), keeps `sendFailedKey`, and builds
    `whoOf` (`:59-65`) on `whoIs` with its overloads and its `Who` type: `const who = whoIs(name); if (who ===
    'unknown') return 'unnamed'; return standIns ? who : 'named';`. (4) `tests/social-keys.test.ts:109-119` reads the
    stand-in words from the migrations instead of literals (extraction step 4: `functionBody()` and
    `coalesceDefaults()` as in `tests/stand-ins.test.ts:22-45`, over `my_chats`' and `call_payload`'s coalesce
    defaults in `20261008150000_chat_and_calls.sql`), and asserts for each word that `errorMap.standIns` includes it,
    `whoOf(word)` is `'named'`, `whoOf(word, true)` is not, and the matching `shared.social.person.*` key's English
    equals it. Existing cases stay; `tests/call-keys.test.ts` changes only as these changes need.
  - **Food with no name.** `src/lib/food.ts:457`: `name: name ?? inEnglish(() => t('shared.food.unnamed'))`, so
    `addToDiary` stores "Unnamed product" as before X5. Next to `mealName()` (`:56-61`), `export function
    foodName(name: string)`, which gives `t('shared.food.unnamed')` for that English and the name otherwise, with a
    comment like `mealName`'s. `src/components/food-sheet.tsx:160`, `:329` and `:348-349` draw `foodName(food.name)`.
    A case in `tests/food-words.test.ts`: a product with no name parses to the English, and `foodName()` gives the
    active language's words.
  - **Health questions.** `src/lib/content.ts:363-371`, `healthQuestion`: the catalogue's words only when their
    English equals the question the server sent: `if (native && catalogue && inEnglish(() => HEALTH[catalogue]()) ===
    fallback) return { text: HEALTH[catalogue](), english: false }; return { text: fallback, english: locale() !==
    'en' };`, with the comment at `:363-365` to match. `tests/content-shown.test.ts:146-176`: the calls at `:161` and
    `:167` pass the question's English as the fallback, and a reworded question (`healthQuestion('heart', 'Has a
    doctor said your heart is fine?')`) gives that sentence with `english: false` in English.
  - **Legal header size.** `docs/worldwide/english-changes/m1b.json`: two entries (app `coach` and app `client`), screen
    "", key `legal.chrome.doc.terms, legal.chrome.doc.health`, before "Settings › Help › Terms of Service / Health and
    Safety Notice: the header title at 17 at every text size", after "the same title; above 100% text size its size
    comes down to fit the header, to 13 at the least (17 at 100%)", why "X2 sizes the title with fitFont so longer
    translated names fit ([doc].tsx:24); the English diff runs at 100% and cannot see it", kind `pixels`. The empty
    screen lifts no pixel check on the `legal-settings-*` states.
  - `site/lib/legal.mjs:39`, the comment only: `// '2026-10-13' -> '13 October 2026', '2026-10-11b' -> '11 October
    2026 (b)': the website's and the attorney's copy's English. The apps format the day with fmt() since Release C
    (lib/terms.tsx versionArgs: 'Tuesday 13 October 2026').`
  - `docs/worldwide/reports/m1b.md`.
- **Not.** Anything else: no other caller, no catalogue, no `lib/auth.tsx`, no new harness state, none of M1a's lines.
- **Checks.** In both apps `npx expo lint` (0 errors), `npx tsc --noEmit`, `npm test`; `node i18n/tools/check.mjs` and
  `--twins`; `npm test --prefix site`; `node --test 'e2e/tests/**/*.test.mjs'`; `node e2e/run.mjs sweep --screens
  'blocks-link*'` and `--screens 'legal-gate*'` in `en`, `en-XA` and `ar-XB`, `--screens 'notify-food*'` in `en` and
  `en-XA`, `--screens 'social*'` and `--screens 'chat*'` in `en`; `node e2e/run.mjs english --base <the commit M1b
  starts from> --id m1b` (only the listed changes); `node scripts/worldwide-gate.mjs --strict --workers 2`.
- **Push.** `git push origin worldwide-m1b`.

#### M1c. Train 1 merge follow-up: the raises test's later package

Added at the Train 1 train gate (`TRAINS.md`, Train 1, "Train gate"). It starts from `worldwide-merge-1` at the commit
that adds this section, after the merge step's writes (9b2c90c), and the conductor merges it into
`worldwide-merge-1` before the train gate runs again. Line numbers are those of that commit.

- **Goal.** The gate's first check, `node --test 'i18n/tests/**/*.test.*'`, passes on the merged tree. The test "the
  repository with a later Release C migration of hinted refusals: --check-map passes with them pending"
  (`i18n/tests/raises-check.test.mjs:197-235`, F3's) imitates a later package with a migration that creates
  `public.set_push_device_formats`. V1 has since created that function for real
  (`supabase/migrations/20261203110000_release_c_push_calendar.sql:72-110`), and the merge step's `raises.mjs --write`
  named it in the notes of `errors.server.generic` and `errors.server.appSentSomethingUnexpected`. The test's later
  migration now replaces the real function, so `checkMap` reports `errors.server.appSentSomethingUnexpected: its note
  drops public.set_push_device_formats` and the assertion `r.problems` is empty fails. The test's later migration
  creates a function that no migration has (for example `public.later_package_check`), with the same two hinted
  refusals (the generic key and a new key), and its assertions and comment name that function. It still checks what
  it checked: `--check-map` passes with both pending, and the conductor's `--write` adds them and leaves the map as it
  is. Nothing else in the file changes.
- **Read.** The test file; `i18n/tools/raises.mjs` (`checkMap`, `build`); this section's entry in `TRAINS.md`.
- **Owns.** `i18n/tests/raises-check.test.mjs` (that test and its comment only); `docs/worldwide/reports/m1c.md`.
- **Not.** `i18n/tools/**`, the migrations, the catalogues and the generated map: they are right as the merge step
  wrote them.
- **Checks.** `node --test i18n/tests/raises-check.test.mjs` fails on the commit M1c starts from and passes after;
  `node --test 'i18n/tests/**/*.test.*'`; `node i18n/tools/raises.mjs --check` and `--check-map`; `node
  scripts/worldwide-gate.mjs --strict --workers 2`.
- **Push.** `git push origin worldwide-m1c`.

## Train 2. Coach screens (parallel: C1 to C7, O1)

Coach-only files and coach copies of files that differ between the apps. Area numbers are those of `coach-texts.md`.
Each package owns the coach catalogues named, `i18n/en/coach/<area>.json`, and the harness `<area>` for the coach app.

#### C1. Start, sign-in, set-up, subscription and clients (areas 1 and 3)

- **Owns** (`apps/coach/`): `src/app/_layout.tsx`, `src/app/connecting.tsx`, `src/app/new-password.tsx`,
  `src/app/update-pending.tsx`, `src/app/wrong-app.tsx`; `src/app/(auth)/index.tsx`, `sign-in.tsx`, `sign-up.tsx`,
  `forgot-password.tsx`; `src/app/(setup)/index.tsx`, `src/app/(paywall)/index.tsx`; `src/app/(app)/subscribe.tsx`,
  `src/app/(app)/(tabs)/clients.tsx`, `src/app/(app)/clients/new.tsx`; `src/components/app-lock.tsx`,
  `app-status.tsx`, `auth-page.tsx`, `client-form.tsx`, `invite-sheet.tsx`, `logo.tsx`, `person-sheet.tsx`,
  `subscribe-view.tsx`; `src/lib/access.ts`, `auth.tsx`, `clients.ts`, `root-gates.ts`, `save-error.ts`,
  `store-build.ts`, `whatsapp.ts`; `tests/whatsapp-*.test.ts`, `tests/sheet-keys.test.ts`. Catalogues
  `coach/start.json`, `coach/clients.json`. Harness `start`.
- **Size.** 327 strings, 29 files, 3,792 lines.
- **Also.** The invite sheet gains "Message language" (DESIGN 9.2), set to the trainer's app language at first; the
  WhatsApp invite (`lib/whatsapp.ts:130-179`) is written in that language from its peek bundle with `t.plain()`, and
  its link carries `?l=<language>` (`:121-125`); `waNumber` (`:53-79`) on `lib/phone.ts` with the trainer's country;
  `trialLeft` (`lib/access.ts:62`) and `freeDaysLeft` (`:15`) as catalogue plurals; initials by grapheme
  (`lib/clients.ts:37-39`, DESIGN 4.11); the relative time in the person sheet (`person-sheet.tsx:190`) as `{when,
  relative}` (DESIGN 4.3); the person and invite sheets compare refusal keys (`server-texts.md` section 1.2), with
  the unit test of extraction step 4; `addFailure` and `saveError` through the lookup of DESIGN 7.9.
- **Push.** `git push origin worldwide-c1`.

#### C2. Home, messages, needs-you, news, requests and the app frame (areas 2, 9, 14 and 15)

- **Owns** (`apps/coach/`): `src/app/(app)/_layout.tsx` (header titles), `(tabs)/_layout.tsx` (tab labels; the tab
  bar sized to the longest translated label, DESIGN 6.4), `(tabs)/index.tsx`, `(tabs)/messages.tsx`, `needs-you.tsx`,
  `news.tsx`, `requests.tsx`, all under `src/app/(app)/`; `src/components/header-button.tsx`, `join-call.tsx`,
  `needs-you-row.tsx`, `request-rows.tsx`, `request-sheet.tsx`, `row-action.tsx` (fixed width becomes a maximum with
  an ellipsis), `update-row.tsx`; `src/lib/chat-live.tsx`, `chat-role.ts`, `needs-you.ts`, `requests.ts`, `rpc.ts`,
  `screen-fresh.ts`, `update-words.ts`; `tests/request-keys.test.ts`. Catalogues `coach/home.json`,
  `coach/frame.json`. Harness `home`.
- **Size.** About 255 strings, 21 files, about 4,100 lines.
- **Also.** The greeting's hour boundaries stay (`(tabs)/index.tsx:88-93`); the home shortcuts sized to the longest
  label (`:126,997`); `waitedFor` (`lib/needs-you.ts:89`) on `fmt()`; "Asked {when, relative}" in the request sheet
  (`request-sheet.tsx:141`, DESIGN 4.3); the request sheets compare keys (`request-sheet.tsx:22-28`), with the unit
  test of extraction step 4. `lib/push-app.ts`, `lib/notify.ts` and `lib/notify.web.ts` are X5's.
- **Push.** `git push origin worldwide-c2`.

#### C3. Client records (area 4)

- **Owns** (`apps/coach/`): `src/app/(app)/clients/[id]/index.tsx`, `clients/[id]/health.tsx`, `nutrition/check.tsx`,
  `nutrition/scan.tsx`, all under `src/app/(app)/`; `src/components/client-habits.tsx`, `client-nutrition.tsx`,
  `client-overview.tsx`, `client-plan.tsx`, `client-progress.tsx`, `client-training-log.tsx`, `doctor-ok-sheet.tsx`,
  `photo-viewer.tsx`; `src/lib/client-data.ts`, `client-health.ts`, `nutrition.ts`, `overview.ts`, `photo.ts`,
  `plans.ts`, `progress.ts`. Catalogues `coach/records.json`, `coach/nutrition.json`. Harness `records`.
- **Size.** About 610 strings, 19 files, about 6,100 lines (the largest; split `client-overview.tsx` and
  `client-plan.tsx` into separate commits).
- **Also.** Health answers shown with `healthQuestion(key)` (`lib/content.ts`): in English with `langProps('en')`
  under the translated line of DESIGN 7.7 until the language's `healthNative`; meals shown with `mealName()`
  (DESIGN 7.7), still saved as "Meal N" (`client-nutrition.tsx:136-138`); "Daily calories should be between {min,
  number} and {max, number}." (`:131`, DESIGN 4.4); the signed progress change (`client-progress.tsx:76`) with the
  sign option; `daysLabel` (`lib/plans.ts:39`) and `durationLabel` (`lib/progress.ts:204`) as catalogue plurals and
  units; "Client since {since, date, monthYear}", which a translation may write with `monthYearGenitive` (DESIGN
  1.9).
- **Push.** `git push origin worldwide-c3`.

#### C4. Calendar, sessions, booking and reminders (area 5)

- **Owns** (`apps/coach/`): `src/app/(app)/(tabs)/calendar.tsx`, `clients/[id]/sessions.tsx`, `sessions/[id].tsx`,
  `sessions/new.tsx`, `settings/booking.tsx`, `settings/calendar.tsx`, all under `src/app/(app)/`;
  `src/components/booking-preview-sheet.tsx`, `day-pick-sheet.tsx`, `hours-sheet.tsx`, `lengths-sheet.tsx`,
  `repeat-sheet.tsx`, `scope-sheet.tsx`, `session-form.tsx`, `session-row.tsx`, `to-mark-sheet.tsx`;
  `src/lib/booking-rules.ts`, `days.ts`, `plan-dates.ts`, `reminders.ts`, `repeat-rules.ts`, `repeats.ts`,
  `sessions.ts`; `tests/session-keys.test.ts`. Catalogues `coach/calendar.json`, `coach/booking.json`. Harness
  `calendar`.
- **Size.** About 500 strings, 22 files, about 5,500 lines.
- **Also.** The places of `formats.md` 3.7 at `sessions/[id].tsx:601`, `settings/booking.tsx:302` and
  `session-row.tsx:109-112`; the session sheet's `startsWith` (`sessions/[id].tsx:92`) compares keys, with the unit
  test of extraction step 4; week strips and month grids start on `fmt().firstDay()` (DESIGN 4.8); start times
  (`lib/sessions.ts:75-78`) in the person's hour cycle, stored values unchanged; session-time columns sized from a
  formatted sample (DESIGN 6.4); weekdays passed as codes `mon` to `sun` in "every {weekday}" sentences, so a
  translation may `select` on them (DESIGN 1.9); `repeatLabel` (`lib/repeat-rules.ts:37`), `weekdayName` (`:42`),
  `formatTime` and `formatDay` (`lib/sessions.ts:136,141`), and `dayMonth`, `weekdayDayMonth` and `weekdayOf`
  (`lib/days.ts:9-20`) on `fmt()`; `leadLabel` (`lib/reminders.ts:34`) as a plural; "Session" and "Busy" through
  `lib/stand-ins.ts`; "Times on this phone's clock" in the Calendar header when `zoneWorks()` is false (DESIGN 4.7);
  local reminders rescheduled through `onLanguageChange()`.
- **Push.** `git push origin worldwide-c4`.

#### C5. Money and exercises (areas 6 and 8)

- **Owns** (`apps/coach/`): `src/app/(app)/clients/[id]/money.tsx`, `earnings.tsx`, `owed.tsx`,
  `settings/prices.tsx`, `exercises/index.tsx`, `exercises/new.tsx`, all under `src/app/(app)/`;
  `src/components/exercise-usage-sheet.tsx`, `mark-paid-sheet.tsx`, `pack-sheet.tsx`, `paid-on.tsx`, `pay-sheet.tsx`,
  `price-field.tsx`, `price-sheet.tsx`, `sell-pack-sheet.tsx`; `src/lib/earnings.ts`, `pack-rules.ts`, `packs.ts`,
  `paid.ts`. Catalogues `coach/money.json`, `coach/exercises.json`. Harness `money`.
- **Size.** About 340 strings, 18 files, about 3,600 lines.
- **Also.** Pay methods pass as a `code` argument (`cash`, `card`, `eft`), never as their English label
  (`pay-sheet.tsx:95,133,160`, DESIGN 1.9); `earnings.tsx:226` stops splitting `monthYear` text (`formats.md` 3.7)
  and its local `rangeLabel` (`:67-73`) uses `fmt().timeRange` or a date interval; built-in exercises shown with
  `exerciseName(row)` and the library sorted by the shown name with the core's collator (DESIGN 4.9, 7.7).
- **Push.** `git push origin worldwide-c5`.

#### C6. Programs, workouts and templates (area 7)

- **Owns** (`apps/coach/`): `src/app/(app)/(tabs)/programs.tsx`, `programs/[id].tsx`, `programs/new.tsx`,
  `templates/[slug].tsx`, `workouts/[id].tsx`, `workouts/new.tsx`, all under `src/app/(app)/`;
  `src/components/add-to-plan-sheet.tsx`, `days-form.tsx`, `give-program-sheet.tsx`, `stepper.tsx`,
  `workout-video.tsx`; `src/lib/programs.ts`, `templates.ts`, `workout-videos.ts`, `workouts.ts`. Catalogue
  `coach/programs.json`. Harness `programs`.
- **Size.** 394 strings, 15 files, 4,373 lines.
- **Also.** Template pages from `content.templates.<slug>.*`; "Use this template" calls `use_voltrix_template_v2` with
  `templateTexts(slug)` and falls back to `use_voltrix_template` on `PGRST202` (DESIGN 15.4); `daysLabelShort`,
  `weeksLabel` (`lib/programs.ts:101-110`) and `templateSubtitle` (`lib/templates.ts:75`) as catalogue plurals.
- **Push.** `git push origin worldwide-c6`.

#### C7. Reels, posts, stories, profile and Settings (areas 10 and 11)

- **Owns** (`apps/coach/`): `src/app/(app)/(tabs)/reels.tsx`, `posts/new.tsx`, `reel/[id].tsx`,
  `stories/[author].tsx`, `settings/index.tsx`, `settings/account.tsx`, `settings/appearance.tsx`,
  `settings/help.tsx`, `settings/privacy.tsx`, `settings/profile.tsx`, all under `src/app/(app)/`;
  `src/components/delete-account.tsx`, `profile-editor.tsx`, `settings-parts.tsx` (all but F5's units parts),
  `visibility.tsx`; `src/constants/theme.ts` (the accent names, `:10-59`, only); `src/lib/location.ts`, `media.ts`,
  `posts.ts`, `settings-rows.ts`, `settings.tsx`, `specialties.ts`, `visibility.ts`. Catalogues `coach/settings.json`,
  `coach/social.json`, `i18n/en/content/specialties.json` (with `stored`, DESIGN 7.7). Harness `settings`.
- **Size.** 263 strings, 22 files, about 4,100 lines.
- **Also.** `settings-parts.tsx:68` stops lowercasing `trialLeft()` inside a sentence (`formats.md` 3.7): a whole
  sentence with its own plural; `timeAgo` (`lib/posts.ts:69`) on `fmt()`; `lib/location.ts:30` throws an error with
  `code: 'timeout'` instead of `'Timed out'` (DESIGN 7.9); specialties shown by key for a known stored value, free
  text as typed.
- **Push.** `git push origin worldwide-c7`.

#### O1. Announcement translations (decision 20)

- **Goal.** DESIGN 7.6 and migration 4 of DESIGN 15.1.
- **Read.** DESIGN 7.6, 15; `server-texts.md` section 5;
  `supabase/migrations/20261015090000_owner_centre.sql:1527-1565,3262`.
- **Owns.** `supabase/migrations/20261203130000_release_c_announcements.sql`,
  `supabase/tests/release-c-announcements.sql`; identical files `src/components/owner/announcements.tsx` (the form's
  "Add a translation", in English), `src/lib/owner.ts` (`ownerSaveAnnouncementTranslations` added; nothing else),
  `src/components/announcement-banner.tsx` (the `current_announcements_v2` call, `current_announcements` on
  `PGRST202`); harness `announcements` in both apps.
- **Not.** The rest of the owner centre; `lib/owner-rules.ts`; the banner's texts (X5's keys).
- **Checks.** `node supabase/tests/run.mjs` (the owner-only function refuses everyone else; v2 returns the caller's
  language when present, English otherwise; v1 unchanged); `npm test`, `npx tsc --noEmit`, `npx expo lint` in both
  apps; `node e2e/run.mjs sweep --screens 'announcements*'` in `en` and `ar-XB`; `node scripts/worldwide-gate.mjs
  --strict`.
- **Push.** `git push origin worldwide-o1`.

#### M2a. Train 2 merge follow-ups: the gate, the fake and the harness

Added at the Train 2 merge (`TRAINS.md`, Train 2, "Sent to M2a, M2b and M2c"). It starts from `worldwide-merge-2` at
<the commit that adds this section>, with every Train 2 package merged and the conductor's pass 1 in (`TRAINS.md`, Train
2, "For the merge step"), and runs beside M2b and M2c; the conductor merges all three into `worldwide-merge-2` before
pass 2. Line numbers are those of that commit.

- **Goal.** The fake answers as PostgREST and the database do (a single text answer as JSON, `clients.app_status`
  computed, the `'everyone'` audience, `use_voltrix_template` v1 making a workout, `booked_by` a profile id), so C1's
  and C2's hooks and contract's KNOWN rows 201 to 207 go. The sweep and the English diff fail a hung screen by name,
  keep what a DIFF needs, can list a screen blank on the base, and do not lose the clock race or record a reel's
  spinner. The loading views of chat and comments count for the readiness wait. `current_announcements_v2` is in the
  base fixture and the banner calls it first. The harness reaches the owner announcement failures and the Settings
  profile failures, and `money-exercises-failed` settles on the base.
- **Read.** `TRAINS.md` (Train 2); `docs/worldwide/reports/{c1,c2,c3,c4,c5,c6,c7,o1}.md` ("For the conductor"); DESIGN
  6.4, 7.6, 7.7, 11, 12.1; rules 5, 8 and 9; `e2e/fake/*.mjs`, `e2e/fixtures/base.mjs`,
  `e2e/fixtures/base/functions.mjs`, `e2e/lib/{english,harness,browser}.mjs`, `e2e/suites/sweep.mjs`,
  `e2e/tools/contract.mjs`.
- **Owns.** Only the lines each item needs: `e2e/fake/server.mjs`, `e2e/fake/postgrest.mjs`, `e2e/fake/strict.mjs`;
  `e2e/fixtures/base.mjs`, `e2e/fixtures/base/functions.mjs`, `e2e/fixtures/coach-home.mjs`,
  `e2e/fixtures/coach-start.mjs`, `e2e/fixtures/coach-money.mjs`, `e2e/fixtures/coach-records.mjs` (the `booked_by` line
  at `:155` only), `e2e/fixtures/coach-settings.mjs`, `e2e/fixtures/shared-announcements.mjs`;
  `e2e/screens/coach/home.mjs`, `e2e/screens/coach/start.mjs`, `e2e/screens/coach/money.mjs`,
  `e2e/screens/coach/settings.mjs`, `e2e/screens/coach/announcements.mjs`, `e2e/screens/client/announcements.mjs`;
  `e2e/lib/english.mjs`, `e2e/lib/harness.mjs`, `e2e/lib/browser.mjs` (lent by the conductor: e2e/lib is the
  conductor's); `e2e/suites/sweep.mjs`, `e2e/suites/rtl.mjs` (the call case only, if the flake comes back);
  `e2e/tools/contract.mjs`; `e2e/tests/fake.test.mjs`, `e2e/tests/strict-fake.test.mjs`, `e2e/tests/ready.test.mjs`,
  `e2e/tests/run.test.mjs` (new cases only; not lines 48-50, which are H1's); both apps'
  `src/components/announcement-banner.tsx` (twins); coach `src/app/(app)/chat/[id].tsx` (the testID line at `:680` only)
  and client `src/app/(app)/chat/[id].tsx` (the testID line of the loading view only); coach
  `src/components/comments-sheet.tsx` (the testID line at `:390` only) and client `src/components/comments-sheet.tsx`
  (the testID line of the loading view only); `docs/worldwide/english-changes/m2a.json`,
  `docs/worldwide/reports/m2a.md`.
- **Does.**
  - **Fake: single values as JSON.** The fake sends a function's single text or uuid answer as a bare string, where
    PostgREST writes JSON (`"..."`). postgrest-js/supabase-js then fail to parse it and the app takes it for an error:
    `answer_booking`'s session id (C2), and `invite_code`, `invite_shared`, `answer_request` and `start_my_trial`, e.g.
    "K7QM2XJ9" (C1). `e2e/fake/server.mjs:329-337` `finish()` JSON-encodes only non-string bodies, and `createRest()`
    (`e2e/fake/postgrest.mjs:447`, about `:692` at C2's base) passes the string through. Fix it in the fake: a string
    RPC answer goes out as `JSON.stringify(body)` with a JSON content type (the four lines an earlier C2 session wrote
    and 4ba8bf4 reverted). Check every other function that answers a bare string. A case in `e2e/tests/fake.test.mjs`.
  - **C2's hook goes.** After the fake quotes single values, remove the `approveAnswersJson` hook in
    `e2e/fixtures/coach-home.mjs` (`:429`; it runs the base `answer_booking` and throws a RestError subclass with status
    200 and the id as JSON) and its use by the `home-request-approved` state in `e2e/screens/coach/home.mjs` (`:10`,
    `:77`).
  - **C1's hook goes.** Likewise remove C1's `textAnswers` hook in `e2e/fixtures/coach-start.mjs` (`:220`;
    `invite_code`, `invite_shared`, `answer_request`, `start_my_trial`) and its uses in `e2e/screens/coach/start.mjs`
    (`:33`, `:53`, `:61`, `:228`, `:236`, `:475`).
  - **`clients.app_status`.** The fake answers the computed column with null: `e2e/fake/strict.mjs` answers a computed
    field "with nothing" (header `:7-8`). Make the fake compute `app_status` as the database does (a case in
    `e2e/tests/strict-fake.test.mjs`), then remove the `appStatuses` hook in `e2e/fixtures/coach-start.mjs` (`:232`) and
    its uses in `e2e/screens/coach/start.mjs` (`:13`, `:49`, `:53`, `:308`) (C1).
  - **A time limit per screen.** `sweepOne` (`e2e/suites/sweep.mjs:18`) has none; add one, so a hung screen fails by
    name and the run goes on (and the same for the English diff's recording in `e2e/lib/english.mjs`). Once, with
    `--workers 2`, `english --base` sat 17 minutes on `social-comments-reported` 360 and `social-menu-block` 1280 at the
    same time. Both were idle and no timeout fired (`waitReady` is bounded at 20 s and 5 s, `shows()` at 10 s,
    `dialogShown` at 10 s, `growToContent` at 6 rounds); the wait was in `record()`'s `page.evaluate`, `ariaSnapshot()`,
    `screenshot()` or a `press()`. A full english run also hung for over 20 min in C5's review (C3).
  - **A DIFF keeps its evidence.** `e2e/lib/english.mjs`: on a DIFF, keep the base's screenshot and a difference image
    beside `now.png` (`:239` writes only this checkout's `now.png`), so the next package can tell a flake from a change
    without a second run. Seen once: `social-comments-report` at 1280 px (X3's reel page with the report sheet open,
    `e2e/fixtures/shared-social.mjs:519`) differed from the base's recording by 4,029 pixels, with words, dialogs and
    tree the same (C3).
  - **A screen blank on the base.** `e2e/lib/english.mjs`: `applied()` skips an entry whose before is empty (`:79`,
    `!c.before`), so no entry can turn "" into the screen. Give a way to list it (an entry kind for a screen blank on
    the base) and add a case in `e2e/tests/run.test.mjs`. C4 met this in `calendar-book-12-hour` (C4).
  - **The clock race.** `e2e/lib/harness.mjs:110-113`: `pauseAt(new Date(Math.max(at, now + 1)))` can lose a race with
    the page's clock and throw 'clock.pauseAt: Error: Cannot fast-forward to the past' (seen in C4's runs, and on a C5
    review rerun with rc=2). Pause with a margin, or catch the error and retry. Otherwise `english --train` is flaky at
    the merge (C4, C5's review).
  - **Reel spinner settle** ("For Train 2's merge step", M1a and M1b notes): the English diff recorded a reel state
    while its video was still loading. C5's second `english --base` had `social-comments-options` at 1280 px showing a
    progress bar where the base showed "Turn sound on", and it passed when rerun alone. Make the settle wait after
    `pauseAt` (`e2e/lib/harness.mjs:114`, 5 s) retry while a reel spinner (`[data-testid="reel-view"]
    [role="progressbar"]`) is in view, instead of recording (`e2e/lib/browser.mjs` if the selector lives there). A case
    in `e2e/tests/ready.test.mjs`.
  - **Loading views of chat and comments** ("For Train 2's merge step"): `testID="loading"` on the loading views at
    `src/app/(app)/chat/[id].tsx:680` (`shared.chat.chat.loading`) and `src/components/comments-sheet.tsx:390`
    (`shared.social.comments.loading`), in both apps (identical files; M1a and M1b notes). Their labels never matched
    the readiness wait's `[aria-label="Loading"]`, and no Train 2 or 3 package owns them. English does not change.
  - **`sessions.booked_by`.** It is a uuid referencing profiles (`20261011120000_round3.sql:305`), but the harness
    writes the words `'trainer'` and `'client'`: the seven base rows (`e2e/fixtures/base.mjs:277`, `:289`, `:301`,
    `:316`, `:328`, `:340`, `:352`), the base handlers at `e2e/fixtures/base/functions.mjs:1240`, `:1365` and `:1667`,
    and `e2e/fixtures/coach-home.mjs:148`, `coach-money.mjs:94,185` and `coach-records.mjs:155`; and
    `base/functions.mjs:1847` reads `booked_by_me` as `s.booked_by === 'client'`. The fake accepts the words and the
    database would not. Write a profile id (the person who booked) in each, with `:1847` reading it to match, and remove
    `contract.mjs`'s KNOWN rows 201 to 207 that come from this (`:1555-1562`, `WHY.bookedBy` at `:1547` if nothing else
    uses it; Decisions for Train 1: a package whose fixture makes a KNOWN entry go away removes that entry, and only
    that) (C4).
  - **Base specialties.** Base fixture specialties are codes (`'strength'`, `'weight_loss'`;
    `e2e/fixtures/base.mjs:163,173`), not the stored English names of DESIGN 7.7, and `specialtyName()` shows unknown
    values as saved. Store the English the app stores (the `stored` values of `i18n/en/content/specialties.json`), and
    list any English screen change in `m2a.json` (C7).
  - **`current_announcements_v2` in the base.** Add it and its contract calls to `e2e/fixtures/base/functions.mjs`,
    beside v1 at `:685`, moving O1's handler (`e2e/fixtures/shared-announcements.mjs:235`, contract at `:313`) into the
    base (`e2e/tools/contract.mjs` if its list changes). Once Home states in a real language have announcement rows, the
    banner calls v2, and a fixture without it answers 404 (O1, O1's review).
  - **The banner calls v2 first.** Then switch the banner (`src/components/announcement-banner.tsx`, both apps, twin;
    lines 48-55 and 61, with v1 at `:49` and v2 at `:53`) to call `current_announcements_v2` first and fall back to
    `current_announcements` only on PGRST202 (PLAN O1, DESIGN 7.6). Today it reads v1 first, asks v2 only when v1
    returned rows and the account is not English, and keeps v1's rows on any v2 error. That makes two calls for
    another-language accounts, and a cached profile saying English/null never asks v2. The same change in both copies;
    the language suite (base and shared-language fixtures) passes (O1, O1's review).
  - **The `'everyone'` audience** (a fake bug from before Release C): `base/functions.mjs` `current_announcements`
    filters on audience `'both'` (`:689`, `a.audience === 'both' || a.audience === p_app`), but the database uses
    `'everyone'` (`20261015090000_owner_centre.sql:1531`, check audience in ('coach','client','everyone')). Contract
    does not see it because base has no rows. Fix it to `'everyone'`, in v2 too (O1).
  - **`use_voltrix_template` v1.** The base handler (`e2e/fixtures/base/functions.mjs:1312-1316`) always pushes a
    programs row, even for a workout template. C6's `use_voltrix_template_v2` makes the workout, as the database does;
    make v1 do the same. The KNOWN entry for `use_voltrix_template` (`contract.mjs:1575`, the template row ...0501 that
    the database refuses) stays unless this removes it (C6).
  - **Owner announcement failures.** `e2e/fixtures/shared-announcements.mjs` (`announcementStates`: owner, owner-edit,
    owner-translation, owner-add, owner-languages) has no state for 'Couldn't load the translations' / Try again
    (`owner/announcements.tsx:416`), 'Translations need the latest database' (`:428`), or 'The message is saved, but not
    its translations.' Add owner states with hooks that make `owner_save_announcement_translations` fail with a network
    error, with PGRST202, and on a save after the message itself was saved, in both apps'
    `e2e/screens/<app>/announcements.mjs`. New states are listed in `m2a.json` (O1's review).
  - **The `en-XA` sweep of `announcements*`**, which O1 did not run (its checks asked `en` and `ar-XB`): `node
    e2e/run.mjs sweep --screens 'announcements*' --locale en-XA`. Owner centre texts are English by decision 19 (O1).
  - **Settings failure states.** `e2e/screens/coach/settings.mjs` (with `e2e/fixtures/coach-settings.mjs`) has no state
    that reaches the profile page's ProfileWait failure (`coach.settings.profile.loadFailed` with
    `coach.settings.wait.tryAgain`, `settings/profile.tsx:13`), the location errors
    (`coach.settings.profile.location.deniedWeb` and `.failed`, `profile-editor.tsx:90-96`), the photo-save failure
    (`coach.settings.profile.photo.failed`) or `coach.social.post.openFailed`. Add `settings.profile-wait-failed` (the
    profile select fails so `recheckProfile` fails), `settings.profile-location-denied` (the browser denies geolocation,
    or `findMe` stubbed to denied), `settings.profile-location-failed` and a photo-upload failure state, named
    `settings.<what>` (C7's review).
  - **`money-exercises-failed`.** The state (`e2e/screens/coach/money.mjs:577`) never gets ready on the base build: the
    failed library keeps its 'Loading' skeleton forever, `waitReady` times out after 20 s, and the screen is always
    'late'. Make the state reach the failure in a way the base also settles on (`e2e/fixtures/coach-money.mjs` if
    needed) (C5's review).
  - **`money-sell-sold` flake.** C5's first `ar-XB` sweep stopped at `money-sell-sold` at one width: Sell pack stayed
    disabled for 30 s because the sheet's two counts never arrived, and it passed alone and in the second sweep. The
    sheet's loading code is the base's. Run `money-sell*` three times, and make the state wait for the counts if it
    fails again (C5).
  - **The `rtl` call case.** "coach call ar-XB 360/390 mirror body: 21 of 29 elements of en have no counterpart in the
    right-to-left page" failed once each in C1's first gate run, C7's gate run 2 (on 1c6f2cb, 12:16:52-12:26:07) and the
    conductor's first chain on 0ac53ad, under shared CPU load. Each passed when rerun. C2's `ring()` fix (one call, one
    screen; `chat-live.tsx:135-140`) is now merged. Run `node e2e/run.mjs suite rtl` three times in a row with
    `--workers 2` load. If the case still fails, give it a retry or a stronger wait in `e2e/suites/rtl.mjs` (C1, C7).
  - `docs/worldwide/english-changes/m2a.json`: the new states, the specialties' English and any contract change an
    English screen shows. `docs/worldwide/reports/m2a.md`.
- **Not.** Anything else: no catalogue, no `e2e/known.json` entry, no `e2e/checks/bidi.mjs` or `e2e/tests/bidi.test.mjs`
  (the conductor left `voltrix_templates` out of `fixtureValues()` in pass 1), no other app line, no
  `i18n/en/errors/server.json`, `run.test.mjs` lines 48-50, none of M2b's or M2c's lines.
- **Size.** 22 items, about 35 files, most of them a few lines; the fake's JSON answers, the v2 move and the new owner
  and Settings states are the largest.
- **Checks.** In both apps `npm run i18n`, `npx tsc --noEmit`, `npx expo lint` (0 errors), `npm test`; `node --test
  'e2e/tests/**/*.test.mjs'`; `node i18n/tools/check.mjs --twins`; `node i18n/tools/literals.mjs --check`; `node
  e2e/tools/contract.mjs` (KNOWN entries 201-207 fewer; any new difference listed with its reason); `node e2e/run.mjs
  sweep --screens 'programs-template*'`, then `'start*'`, `'home*'`, `'money*'`, `'settings*'`, `'announcements*'`,
  `'notify*'` and `'social*'`, each in `en`, `en-XA` and `ar-XB` (nothing added to `e2e/known.json`); `node e2e/run.mjs
  suite rtl` three times in a row; `node e2e/run.mjs suite language`; `node e2e/run.mjs english --id m2a --base <the
  commit M2a starts from>`; `node scripts/worldwide-gate.mjs --strict --workers 2`.
- **Push.** `git push origin worldwide-m2a`.

#### M2b. Train 2 merge follow-ups: coach app fixes

Added at the Train 2 merge, like M2a. It starts from the same commit (<the commit that adds this section>), runs beside
M2a and M2c, and is merged with them before pass 2 of the merge step. Line numbers are those of that commit.

- **Goal.** No coach sentence quotes a label by its own copy when the owner's key exists, or types a separator, an
  English price or a 24-hour time a language cannot change. An untitled session is never named "Session" in a sentence.
  `notYet()`, ProfileWait's whole-sentence keys and `owedLine()` replace the last English constants and pieced sentences
  the Train 2 reviews found. A copy of a program or workout is named in the trainer's language, each muscle group and
  equipment name is translated once, the pack sheet uses the one Stepper, and the exercise library finds an exercise by
  its muscle group and by its stored English name. Dead exports and a test that compares a function with itself go, and
  `money-words.test.ts` tests the real functions. English stays the same except where a bullet lists a change in
  `m2b.json`.
- **Read.** `TRAINS.md` (Train 2); `docs/worldwide/reports/{c1,c2,c3,c4,c5,c6,c7}.md` ("For the conductor"); DESIGN 1.2,
  1.3, 1.9, 2.2, 7.7; rules 4 and 8.
- **Owns.** Only the lines each item needs: coach `src/components/client-overview.tsx`, `src/lib/plans.ts`,
  `src/components/request-sheet.tsx`, `src/app/(app)/(tabs)/calendar.tsx`, `src/app/(app)/(tabs)/index.tsx`,
  `src/components/subscribe-view.tsx`, `src/lib/rpc.ts`, `src/app/(app)/settings/booking.tsx`,
  `src/app/(app)/settings/prices.tsx`, `src/components/settings-parts.tsx`, `src/lib/access.ts`, `src/lib/paid.ts`,
  `tests/money-words.test.ts`, `src/app/(app)/exercises/new.tsx`, `src/app/(app)/exercises/index.tsx`,
  `src/app/(app)/earnings.tsx`, `src/lib/workouts.ts`, `src/components/invite-sheet.tsx`, `src/constants/theme.ts` (line
  243 only), `src/lib/hours.ts` (the `rangeText` export only, lent by the conductor), `src/lib/programs.ts`
  (`duplicateProgram` and its comment, `:74-78`, only), `src/app/(app)/programs/[id].tsx` (line 265 only),
  `src/components/pack-sheet.tsx`, `src/components/sell-pack-sheet.tsx` (the CountStepper lines `:6` and `:214` only),
  `src/lib/start-rules.ts` (line 53 only), `tests/phone-whatsapp.test.ts` (the test at `:33-40` only); catalogues
  `i18n/en/coach/records.json`, `home.json`, `frame.json`, `booking.json`, `money.json`, `settings.json`,
  `exercises.json`, `programs.json`, `calendar.json`; `docs/worldwide/english-changes/m2b.json`,
  `docs/worldwide/reports/m2b.md`.
- **Does.**
  - **C3's archive question quotes the owners' keys.** `coach.records.archive.message` quotes the Clients tab, its
    Archived section and the Who owes you page through C3's own keys `coach.records.quote.clients`, `.archived` and
    `.whoOwesYou`, because those labels were literals at the train base. The owners' keys now exist
    (`coach.clients.tab.title` "Clients"; the Archived heading in `coach/clients.json` at `:44,70`;
    `coach.money.owed.title` / `coach.frame.title.owed` "Who owes you"). Make each a `{@…}` reference to the owner's
    key, with no English change, and remove the three `quote.*` keys (C3).
  - **`daysLabel`'s separator.** `lib/plans.ts` `daysLabel` (`:47-54`, `.join(' · ')`) joins the short weekday names
    with a hand-written ' · ', which a language cannot change. Join with the language's list formatter (`listText`, or
    an `Intl.ListFormat` 'narrow' unit list), or add a separator key in `coach/records.json`, as C6 did with
    `coach.programs.dayList.separator` (rule 4: C3's own key). English stays the same (C3's review).
  - **The repeat line.** `client-overview.tsx:921` uses `coach.records.next.repeat` "Every {start, date, weekday} at
    {time}" with `time: time24(start)`. The weekday is not a code, and the time is a 24-hour string rather than the
    person's hour cycle. Use `repeatLabel(isoWeekday, 'HH:MM')` from `lib/repeat-rules.ts` (or `hoursTime` and a weekday
    code), and list any English change in `m2b.json` (C4).
  - **`owedLine()`.** `client-overview.tsx` (`:45`, `:285`) still calls `owedWords(itemCount(row.owed_count),
    row.owed_since, row.owed_other)`. Switch it to `owedLine()` from `lib/paid.ts` (C5).
  - **The clash sentence, C2's side.** The request sheet (`components/request-sheet.tsx:164`) renders
    `t('coach.home.sheet.clash', { what: named|unknown, name: clashName ?? '', start })` with a name string from the
    opener. It has no untitled branch and does not use `sessionWho`/`ownName`, so "You have Session at …" can still
    show. Make the message take `person: sessionWho(clash)` and `name: ownName(clash)` (both exported by
    `lib/sessions.ts`) and select on `person`, with an untitled branch (DESIGN 1.9), in `home.json` (C4, C4's review).
  - **The clash sentence, the calendar.** The calendar's opener (`(tabs)/calendar.tsx:381`) passes `clashName={clashWith
    ? sessionName(clashWith) : null}`, which is the word "Session" for time with no client and no title. Pass the
    clash's `sessionWho` / `ownName` to the new request-sheet prop instead (C4, C4's review).
  - **Home's two "Session"s.** In `(tabs)/index.tsx`, `clashName()` at `:556-564` and `:959` passes `sessionName()` to
    the request sheet; pass `sessionWho`/`ownName` instead. The Up next label (`:995-1008`, `coach.home.upNext.spoken`)
    takes `name` from `sessionName(session)`; give it the person select with an untitled branch (C4).
  - **`upNext.spoken`'s references.** `i18n/en/coach/home.json:310` `upNext.spoken` types "Now", "Up next" and "Video
    call" again. Use `{@coach.home.upNext.now}`, `{@coach.home.upNext.upNext}` and `{@coach.home.upNext.videoCall}`
    inside the selects (DESIGN 1.3); English stays the same (C2's review).
  - **`tab.homeWaiting`'s reference.** `i18n/en/coach/frame.json:213` `tab.homeWaiting` types the Home tab label again.
    Change it to "{@coach.frame.tab.home}, {count, plural, one {# request} other {# requests}} waiting" (DESIGN 1.3)
    (C2's review).
  - **`notYet()`.** `components/subscribe-view.tsx:118` throws `new Error(NOT_YET)` (import at `:27`), so that message
    stays English in every language. Throw `new Error(notYet())` from `'@/lib/rpc'` (C2, C1, f3e13a7).
  - **`NOT_YET` goes.** Then remove the `NOT_YET` export, its English and its `i18n-ignore` comment from
    `lib/rpc.ts:19-22`. The literals baseline entry for `rpc.ts` (`no-literal-text` 1) drops in pass 2 of the merge step
    (C2, f3e13a7).
  - **ProfileWait, C4's caller.** `settings/booking.tsx:90` passes `what={t('coach.booking.waitWhat')}` ("Your booking
    settings") into `coach.settings.wait.failed` '{what} couldn’t be loaded.', a sentence assembled from pieces (DESIGN
    1.2/1.9). Pass `message={t('coach.booking.loadFailed')}`, which already holds the whole sentence, and delete
    `coach.booking.waitWhat` (`booking.json:45`) (C4, C7, C5, f3e13a7).
  - **ProfileWait, C5's caller.** `settings/prices.tsx:50` passes `what={t('coach.money.prices.waitWhat')}`. Pass
    `message={t(<a new whole-sentence key in money.json>)}` and delete `coach.money.prices.waitWhat` (`money.json:1197`)
    (C7, C5).
  - **ProfileWait's `what` goes.** After both callers pass `message`, remove ProfileWait's `what` prop
    (`settings-parts.tsx:110-138`) and the key `coach.settings.wait.failed` (`i18n/en/coach/settings.json:364`) (C7).
  - **`PRICE_LABEL`.** `PRICE_LABEL` ('$50', `lib/access.ts:14`) is exported only for C7's `settings-parts.tsx` (`:24`,
    `:85`, passed into `coach.settings.plan.subscribed`). Write the price as `formatMoney(PRICE_CENTS, PRICE_CURRENCY)`,
    as C1's plan card does, remove `PRICE_LABEL`, and list any English change in `m2b.json` (C1's review).
  - **`PAY_METHODS` goes.** Remove it from `lib/paid.ts` (`:23`). It was kept only for C4's `sessions/[id].tsx`, and
    nothing reads it now (C5).
  - **`money-words.test.ts` tests the real functions.** `apps/coach/tests/money-words.test.ts` re-implements `payCode`,
    `personOf`, `yearOf` and `owedLine` locally (`:12-24`) instead of calling `lib/paid.ts`, so the real `owedLine` and
    the `owedWords`/`itemCount` path (which relies on the module-level `counted` Map in `paid.ts:149-158`) go untested.
    Test the real functions (mock `lib/rpc`/supabase, or move the pure helpers into an importable file). Add a case
    `owedWords(itemCount(n), since, other) === owedLine(n, since, other)`, including n=0 with other=true (C5's review).
  - **"Play demo video".** C5's `exercises/new.tsx` (`:209-214`) passes `label={t('coach.exercises.form.video')}` to
    WorkoutVideo without `spoken`, so the screen reader says "Play Demo video" (base: "Play demo video"). Pass
    `spoken={t(<a new key in coach/exercises.json saying "Play demo video">)}`, and list in `m2b.json` the change back
    to the base's English (C6).
  - **`LIBRARY_COLUMNS` goes.** `exercises/index.tsx:31`'s fallback is redundant now that `EXERCISE_COLUMNS`
    (`lib/workouts.ts:83`) has `key`. Remove it (C5).
  - **The library search.** `exercises/index.tsx:108` matches with `searchMatches` on the shown name only, so a built-in
    exercise is no longer found by its stored English name in another language. Match the shown name, the muscle group's
    word and, for keyed rows, the stored English name, each with `searchMatches`. `docs/worldwide/reports/c5.md:42`
    (corrected in pass 1) describes what C5 shipped; the report records the new behaviour (C5's review).
  - **One set of muscle and equipment names.** C5's `coach.exercises.muscle.*` and `coach.exercises.equipment.*` (from
    `exercises.json:2`) have the same English as C6's `coach.programs.muscle.*` and `coach.programs.equipment.*` (from
    `programs.json:103`). C6's keys are the source, because `MUSCLE_GROUPS` and `EQUIPMENT` (`lib/workouts.ts:8,38`)
    already read them: make each of C5's keys a `{@coach.programs.muscle.*}` or `{@coach.programs.equipment.*}`
    reference, so each name is translated once. No English change (C5's report, For the conductor 3).
  - **CountStepper goes.** C5's `CountStepper` (`components/pack-sheet.tsx:45`, drawn at `:245` and by
    `components/sell-pack-sheet.tsx:214`, imported at `:6`) does what C6's `Stepper` (`components/stepper.tsx`) does.
    Draw C6's Stepper in both places, with each sheet's own whole messages for its labels, remove the `CountStepper`
    export, and list any English change in `m2b.json` (C5's report, For the conductor 2).
  - **A program copy's name.** `lib/programs.ts:76-78` `duplicateProgram()` calls `copy_program` with no `p_name`, so
    the database names the copy in English ("<name> (copy)", `20261010120000_round2.sql:1110`; `copy_program(p_program
    uuid, p_name text default null)`, `:1084`). Give `duplicateProgram(program, name)` the name, and have its one
    caller, `programs/[id].tsx:265`, pass `t.plain('coach.programs.copyName', { name: <the program's name as shown> })`,
    with a new key `coach.programs.copyName` "{name} (copy)" in `programs.json` and a note, so the app never uses the
    database's English fallback. A trainer's copy is the trainer's own content, saved as typed (DESIGN 7.7). A workout
    copy needs nothing: `copy_workout` keeps the workout's own name when `p_name` is empty (`round2.sql:837`). English
    stays the same; the comment at `:74-75` follows (C6's report, For the conductor 3).
  - **The self-comparing test goes.** `tests/phone-whatsapp.test.ts:33-40` ('whatsappNumber gives waNumber’s digits for
    South African numbers') compares `waNumber` with `whatsappNumber`, and `waNumber` (`lib/whatsapp.ts:57-59`) now only
    returns `whatsappNumber`'s answer. Remove that test, and only that (C1's report, For the conductor 6).
  - **The earnings placeholder's own key.** `earnings.tsx:286`: the loading placeholder's `accessibilityLabel` uses
    `t('shared.blocks.loading')`, another owner's key (rule 4). Add `coach.money.earnings.loading` ("Loading", with a
    note and fit) to `money.json` and use it. Keep `testID="loading"` (C5's review).
  - **`earnings.counts`' done count.** `money.json` `earnings.counts` (`:949`): "{noShows, plural, =0 {{done, number}
    done} ...}". The done count has no plural of its own; make it one (one/other for '# done'). English stays the same
    (C5's review).
  - **`prices.fill.body`'s days.** `money.json` `prices.fill.body` (`:1229`) has "from the last {days, number} days".
    Make `days` a plural, as `client.paidRecently` (`:324`) words the same kind of count (C5's review).
  - **`PLAIN_REPS`.** `lib/workouts.ts` `PLAIN_REPS` (`:140`) takes plain reps up to 4 digits in both groups
    (`(0|[1-9]\d{0,3})` before and after the dash), so 1000-9999 go into `{repsCount, number}` or `{repsTo, number}` and
    show grouped ("3 × 1000" becomes "3 × 1,000"). Cap both groups at 3 digits, `\d{0,3}` → `\d{0,2}`, to match
    `plannedReps`, which returns null above 1000 (C6's review).
  - **The reps word as a plural.** `i18n/en/coach/programs.json` `workout.line` (`:73`), `workout.itemSpoken` and
    `templateLine.exercise` (~`:1076`, ~`:1119`): the word after the reps is `{repsUnit, select, rep { rep} reps { reps}
    other {}}`, a select on the typed word rather than a plural on the reps number, so ru/pl/ar cannot word "5 reps"/"2
    reps". Put the plural in the English on `repsCount`/`repsTo` (e.g. `{reps, select, number {{repsCount, plural, one
    {rep} other {reps}}} other {{repsTo, plural, ...}}}`), keeping 'rep' as typed only where English must stay byte for
    byte, and list any English change. At the least, the note must say that translators may nest a plural on `repsCount`
    or `repsTo` (C6's review).
  - **`name` arguments in `calendar.json`.** Arguments that take a session's own name (`ownName()`) are declared "text",
    so they miss DESIGN 1.9's gender-free translator note for "name": `row.spoken` {name} (~`:110`),
    `toMark.doneSpoken`/`noShowSpoken`/`openSpoken` {name} (`:147,153,159`), `reminder.title` {name} (~`:241`),
    `names.andMore` {first}/{second} (`:219`) and `names.oneAndMore` {first} (`:225`). Declare them "name", as
    `form.overlap` and `form.clash.row` do. Rendered English is unchanged (C4's review).
  - **The invite preview's language.** `components/invite-sheet.tsx:295`: the preview `<Text
    testID="invite-message">{preview}</Text>` shows text in the message language (`words.locale`) with no language mark
    and no direction (DESIGN 2.2). Give the preview Text `{...langProps(words.locale)}` and the message's direction from
    `words.dir`. Only the preview takes the mark's direction, not the sheet (keepDir note) (C1's review).
  - **The font stack.** `constants/theme.ts:243` `const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, Helvetica,
    Arial, sans-serif'` gives one `voltrix/no-literal-text` eslint warning, and `literals --file` gives 1. It is outside
    C7's lines 10-59 and the rest of the file has no Train 2 or 3 owner. Add `// i18n-ignore: a font stack, not
    language` above `:243`, and only that line (C7, C7's review).
  - **The profile copy's storage prefix.** `lib/start-rules.ts:53` `export const PROFILE_COPY_PREFIX =
    'voltrix.profile.'` is a storage key prefix, not language, and gives one `voltrix/no-literal-text` warning; the file
    has no Train 2 or 3 owner. Add `// i18n-ignore: a storage key prefix, not language` above `:53`, and only that line
    (the merged tree's lint).
  - **`rangeText`.** Export `rangeText` from coach `lib/hours.ts` (private at `hours.ts:39`), and have
    `settings/booking.tsx` draw one stretch of hours with it instead of `dayHours([range], day)`. `lib/hours.ts` is the
    conductor's, lent for the export line only (C4).
  - **The Privacy page's header title.** `coach.frame.title.privacy` "Privacy and blocked people" (`frame.json`,
    `fit: "header"`) is a one-line stack header title (`(app)/_layout.tsx:112`). At 1.5x, the header budget `en-XA`
    fills (DESIGN 11), it is 330 px wide and clips in the 292 px a 360-px phone's header leaves it (322 px at 390) on
    `settings-privacy` and the six `settings.privacy-*` states; `en` and `ar-XB` pass, and the Settings row that opens
    the page is already titled "Privacy" (`coach.settings.rows.privacy.title`, subtitle "Blocked people and what
    clients see"). Make the text `{@coach.settings.rows.privacy.title}` and keep the note, so the header says
    "Privacy" like the row, with a `change` entry in `m2b.json` for each of the seven states. The conductor's pass-1
    `e2e/known.json` entry for this heading goes at pass 2 (merge-step pass 1, 1bd2683).
  - `docs/worldwide/english-changes/m2b.json`: "Play Demo video" → "Play demo video", the Privacy header title, and any
    change the repeat line, the price, the pack sheet's Stepper, the `PLAIN_REPS` cap or the reps plural makes. `docs/worldwide/reports/m2b.md`.
- **Not.** Anything else: no `e2e/` file, no `src/i18n/**`, no other line of `lib/hours.ts`, `theme.ts`,
  `lib/programs.ts` or `tests/phone-whatsapp.test.ts`, `components/ui.tsx` and `sheet.tsx` (Train 4), none of M2a's or
  M2c's lines.
- **Size.** 34 items in 34 files; most are a few lines. The clash and Up next sentences (three files and `home.json`),
  `money-words.test.ts` and the reps plural are the largest.
- **Checks.** In both apps `npm run i18n`, `npx tsc --noEmit`, `npx expo lint` (0 errors), `npm test`; `node
  i18n/tools/check.mjs` (and `--twins`); `node i18n/tools/literals.mjs --check` (the `rpc.ts` and `theme.ts` counts
  lower); `node e2e/run.mjs sweep --screens 'records*'`, then `'home*'`, `'calendar*'`, `'settings*'`, `'money*'`,
  `'programs*'` and `'start*'`, each in `en`, `en-XA` and `ar-XB`; `node e2e/run.mjs english --id m2b --base <the commit
  M2b starts from>` (only the changes listed in `m2b.json`); `node scripts/worldwide-gate.mjs --strict --workers 2`.
- **Push.** `git push origin worldwide-m2b`.

#### M2c. Train 2 merge follow-ups: format core, peek runtime and pseudo tool, with their callers

Added at the Train 2 merge, like M2a. It starts from the same commit (<the commit that adds this section>), runs beside
M2a and M2b, and is merged with them before pass 2 of the merge step. Line numbers are those of that commit. The core,
the runtime and the pseudo tool are the conductor's, lent for these items.

- **Goal.** The format core has a `day` unit and a `sign` option on units, so "1 day" and signed changes are formatted
  without catalogue plurals or text surgery. A peek bundle has `plain()` and formats its values in its own language.
  `ar-XB` holds a plural branch to the message's max. `cldr.mjs` refuses an English pack without `languageNames`.
- **Read.** `TRAINS.md` (Train 2); `docs/worldwide/reports/{c1,c3,c4,c7,o1}.md` ("For the conductor"); DESIGN 1.7, 6.4;
  `formats.md` 3.7; `i18n/core/types.ts`, `i18n/core/format/`, `i18n/tools/cldr.mjs`, `i18n/tools/pseudo.mjs`,
  `apps/*/src/i18n/runtime.ts`.
- **Owns.** Only the lines each item needs: `i18n/core/types.ts`, `i18n/core/format/**`, `i18n/core/index.ts`;
  `i18n/tools/cldr.mjs`, `i18n/tools/pseudo.mjs`; `i18n/data/cldr/*.json` and `i18n/data/coverage.json` (only the unit
  keys `cldr.mjs` regenerates); `i18n/tests/**` (new cases only); both apps' `src/i18n/runtime.ts` and
  `src/lib/format.ts` (twins); coach `src/lib/reminders.ts`, `src/lib/progress.ts`, `tests/records-change.test.ts`,
  `src/lib/whatsapp.ts`, `tests/whatsapp-*.test.ts` (new or changed cases for `peek.plain`);
  `docs/worldwide/english-changes/m2c.json`, `docs/worldwide/reports/m2c.md`.
- **Does.**
  - **A `day` unit.** Add `'day'` to `UnitId` (`i18n/core/types.ts:11-13`, which lists hour, minute and second but no
    day; the generated copies are `apps/*/src/i18n/generated/core/types.ts`) and to `fmt().unit`, with CLDR's
    duration-day patterns from `i18n/tools/cldr.mjs`. Then `unitText(n, 'day')` gives "1 day"/"23 days" instead of "23
    day" with no plural. C3's `stat.day`/`stat.week` and C7's `coach.social.ago.days` stay catalogue messages (kept
    differences; there is no week unit) (C3, C4, C7, f3e13a7).
  - **`leadLabel` says "1 day".** With the day unit, `leadLabel` (`lib/reminders.ts:43-46`) returns
    `unitText(minutes/1440, 'day', 'long')` for whole days, so a lead of 1,440 minutes says "1 day" again instead of "24
    hours". It shows on Settings › Notifications' reminder chips (`REMINDER_OPTIONS`/`leadLabel` in
    `settings-parts.tsx`) and in reminder text. List the change back ("24 hours" → "1 day") in `m2c.json`. In pass 2 of
    the merge step the conductor drops `c4.json`'s 22 screen entries and its no-key entry together with `m2c.json`'s
    counterparts, as the English then equals the train base's (C4, C7).
  - **A `sign` option on units.** Add `sign` to `fmt().unit` in the format core. `types.ts:48` declares `unit(n, unit,
    width?)` with no opts, while `number()` and `money()` already take `sign?: Sign`. A signed change with its unit
    ('−1.8 kg', '+0 cm') can then be formatted without text surgery (`formats.md` 3.7) (C3, C3's review).
  - **`signedUnit()` on it.** `signedUnit()` in `lib/progress.ts` (`:263-268`) builds the signed change by replacing
    `fmt().number(size)` inside `unitText(size)` with `signedNumber(value, decimals, 'always')`. Call `unit` with the
    sign option and drop the `.replace()`. Adjust `tests/records-change.test.ts` and keep its en-US, de-DE, fr-FR,
    ar-EG, hi-IN and ja-JP cases (C3, C3's review).
  - **`Peek.plain()`.** Add `plain()` to Peek in `src/i18n/runtime.ts`, both apps (the type at `:323`, `peekOf` at
    `:331`, which hold only `locale`, `dir` and `t`), doing what `t.plain` does: no isolation marks, and LRM around
    left-to-right values in a right-to-left language (C1, C1's review).
  - **`whatsapp.ts` on it.** Then `lib/whatsapp.ts` `plainText()` (`:117`, used at `:191`), which copies `t.plain` by
    hand, is replaced by `words.plain(...)` and deleted; cases in `tests/whatsapp-*.test.ts` (C1, C1's review).
  - **Peek bundles' own formatters.** `peek()` (`runtime.ts:339-365`, both apps) builds each peek I18n with
    `active.formatters`, the app language's formatters (and reuses them for 'en', `:344`), not the peek language's. Give
    each peek bundle its own formatters. C1's WhatsApp invite in another language then formats its values in that
    language (C1, f3e13a7).
  - **`ar-XB` plural prefix and max.** `arParts` in `i18n/tools/pseudo.mjs` (`:107-135`) prefixes every plural branch
    with its Arabic category ("[many] ", 7 graphemes) and does not hold the result to the message's max, while `en-XA`
    fills to exactly max. A message at its max in a fixed-width place fails the `ar-XB` layout check for the prefix
    alone at two digits or more. The case seen is the stat strip's `coach.records.stat.day` / `stat.week` (max 12):
    "[many] 23 days" is 130 px in 128 px at 360 px, on `records-client-paused`, `records-client-more-paused` and
    `records-client-unpause`. Make `arParts` honour max as `en-XA` does (clip the branch, or a one-letter marker when
    max is set). C3's fixture workaround (fffd440, Mpho's check-in nine days back) can stay (C3).
  - **`languageNames` guarded.** O1's translation form takes its language list from `en.format.languageNames` (CLDR
    English names, made by `i18n/tools/cldr.mjs:767`). If pruning ever drops it from the English pack, the list is
    empty. Make `cldr.mjs` fail if `languageNames` is missing from the English pack, and add a test under `i18n/tests/`
    (O1).
  - `docs/worldwide/english-changes/m2c.json`: "24 hours" → "1 day", and any change the peek formatters make.
    `docs/worldwide/reports/m2c.md`.
- **Not.** Anything else: no catalogue, no other app file (`settings-parts.tsx` is M2b's), `components/ui.tsx` (Train
  4), no `e2e/` file, none of M2a's or M2b's lines.
- **Size.** 9 items in about 17 files, besides the regenerated CLDR data; the day unit and the sign option touch the
  core, its CLDR data and both apps' `lib/format.ts`.
- **Checks.** In both apps `npm run i18n`, `npx tsc --noEmit`, `npx expo lint` (0 errors), `npm test`; `node --test
  i18n/tests` and the core's own tests; `node i18n/tools/check.mjs` (and `--twins`: `runtime.ts` and `format.ts` stay
  identical in both apps); `node i18n/tools/literals.mjs --check`; `node e2e/run.mjs sweep --screens 'records*'`, then
  `'settings*'`, `'notify*'` and `'start*'`, each in `en`, `en-XA` and `ar-XB`, and the train sweep in `ar-XB` (the
  pseudo change touches every `ar-XB` screen); `node e2e/run.mjs english --id m2c --base <the commit M2c starts from>`
  (only "24 hours" → "1 day" and any listed change); `node scripts/worldwide-gate.mjs --strict --workers 2`.
- **Push.** `git push origin worldwide-m2c`.

## Train 3. Client screens (parallel: K1 to K5)

Client-only files and client copies of files that differ between the apps. Area numbers are those of
`client-texts.md`. Each package owns the client catalogues named, `i18n/en/client/<area>.json`, and the harness
`<area>` for the client app.

#### K1. Start, sign-in, invites and Home (areas 1 and 2)

- **Owns** (`apps/client/`): `src/app/_layout.tsx`, `src/app/+native-intent.ts`, `src/app/new-password.tsx`,
  `src/app/i/index.tsx`, `src/app/i/[...code].tsx`; `src/app/(auth)/index.tsx`, `sign-in.tsx`, `sign-up.tsx`,
  `forgot-password.tsx`; `src/app/(app)/_layout.tsx`, `(app)/(tabs)/_layout.tsx`, `(app)/(tabs)/index.tsx`;
  `src/components/answer-notice.tsx`, `app-lock.tsx`, `auth-page.tsx`, `invite-paste.tsx`, `link-invite.tsx`,
  `to-start.tsx`, `today-card.tsx`; `src/lib/auth.tsx`, `install-referrer.ts`, `install-referrer.web.ts`,
  `invite-link.ts`, `pending-invite.ts`, `root-gates.ts`, `today.ts`, `visits.ts`. Catalogues `client/start.json`,
  `client/home.json`. Harness `start`.
- **Size.** 253 strings, 27 files, 4,515 lines.
- **Also.** The tab labels keep today's English ("Nutrition" becomes "Food" only at the freeze, DESIGN 14); the Home
  email fit (`(tabs)/index.tsx:1065-1066`) uses the script factor (DESIGN 6.4); the relative time on Home
  (`(tabs)/index.tsx:812`) as `{when, relative}` (DESIGN 4.3).
- **Push.** `git push origin worldwide-k1`.

#### K2. Plan and workouts (areas 3 and 4)

- **Owns** (`apps/client/`): `src/app/(app)/(tabs)/plan.tsx`, `workouts/[id].tsx`, `workouts/history.tsx`,
  `workouts/live.tsx`, `workouts/log/[id].tsx`, all under `src/app/(app)/`; `src/components/elapsed-clock.tsx`,
  `exercise-card.tsx`, `plan-video.tsx`, `rest-timer.tsx`; `src/lib/active-workout.ts`, `plan-dates.ts`, `plan.ts`,
  `rest-timer.ts`, `save-video.ts`, `save-video.web.ts`, `serial.ts`, `workout-log.ts`, `workout-videos.ts`. Catalogue
  `client/workouts.json`. Harness `workouts`.
- **Size.** 308 strings, 18 files, 5,205 lines.
- **Also.** Exercise names with `exerciseName(row)` where a row has a key; `daysLabel` (`lib/plan.ts:129`),
  `durationLabel` (`lib/workout-log.ts:138`), `weekdayOf` (`lib/plan-dates.ts:34`) and the rest timer's words on
  `fmt()` and catalogue plurals; the relative time on the plan (`(tabs)/plan.tsx:826`) as `{when, relative}`.
- **Push.** `git push origin worldwide-k2`.

#### K3. Booking, sessions and trainers (areas 5 and 6)

- **Owns** (`apps/client/`): `src/app/(app)/book.tsx`, `sessions.tsx`, `settings/trainer/[id].tsx`,
  `trainers/[id].tsx`, `trainers/index.tsx`, all under `src/app/(app)/`; `src/components/ask-sheet.tsx`,
  `cancelled-notice.tsx`, `day-strip.tsx`, `invite-card.tsx`, `invite-code-sheet.tsx`, `picker-sheet.tsx`,
  `session-row.tsx`, `session-sheet.tsx`, `trainer-circle.tsx`, `trainer-week.tsx`, `waiting-sheet.tsx`;
  `src/lib/book-times.ts`, `booking.ts`, `location.ts`, `reminders.ts`, `sessions.ts`, `trainer-week.ts`, `trainers.ts`;
  `tests/booking-keys.test.ts`. Catalogues `client/booking.json`, `client/trainers.json`. Harness `booking`.
- **Size.** 383 strings, 23 files, 5,180 lines.
- **Also.** `session-row.tsx:79` stops splitting `dayMonthShort` text (`formats.md` 3.7); the booking time sent as
  `'HH24:MI'` (`book.tsx:555`) is parsed and shown in the person's hour cycle; the booking patterns
  (`lib/booking.ts:219-223`) compare keys, with the unit test of extraction step 4; `bookLabel` and `cancelLabel`
  (`lib/book-times.ts:36,43`) as plurals (no `minutes === 1440` text choice, `:45-47`); part-of-day labels translated
  with the hours unchanged (`:21-31`); `isPhoneNumber` (`lib/trainers.ts:296-316`) on `lib/phone.ts` with the format
  region; the trainer sorts (`lib/trainers.ts:86,129,139`) through the core's cached collator (DESIGN 4.9);
  `distanceLabel` (`:61`) in km or miles by the weight unit (DESIGN 4.4); `yearsLabel` (`:65`) and `durationWords`
  (`lib/trainer-week.ts:263`) as plurals; the relative time on a trainer's page (`trainers/[id].tsx:490`) as
  `{when, relative}`; "Times on this phone's clock" in the trainer week when `zoneWorks()` is false (DESIGN 4.7);
  `lib/location.ts:30` throws an error with `code: 'timeout'` (DESIGN 7.9); `leadLabel` (`lib/reminders.ts:33`) as a
  plural and local reminders rescheduled through `onLanguageChange()`.
- **Push.** `git push origin worldwide-k3`.

#### K4. Food, habits, health and progress (areas 7, 8 and 12)

- **Owns** (`apps/client/`): `src/app/(app)/(tabs)/nutrition.tsx`, `habits.tsx`, `health.tsx`, `nutrition/custom.tsx`,
  `nutrition/scan.tsx`, `nutrition/search.tsx`, `progress/check-in.tsx`, `progress/index.tsx`, `progress/photos.tsx`,
  all under `src/app/(app)/`; `src/components/day-switcher.tsx`, `photo-viewer.tsx`, `scale-choice.tsx`,
  `seen-by.tsx`; `src/lib/habits.ts`, `my-health.ts`, `nutrition.ts`, `photo.ts`, `progress.ts`. Catalogues
  `client/food.json`, `client/progress.json`. Harness `food`.
- **Size.** 360 strings, 18 files, 5,242 lines.
- **Also.** The health form shows `healthQuestion(key)`: in English with `langProps('en')` under the translated line
  of DESIGN 7.7 until the language's `healthNative`; it saves with `save_health_form_v2` and the language the
  questions were shown in (`en` while English), falling back to `save_health_form` on `PGRST202` (DESIGN 8.3, 15.4).
  Meals the trainer did not name show with `mealName()` (DESIGN 7.7). The signed changes
  (`progress/index.tsx:85`, `habits.tsx:239`) use the sign option (DESIGN 4.4).
- **Push.** `git push origin worldwide-k4`.

#### K5. Chats tab, reels, Settings and the rest (areas 9, 10, 11, 14, 15 and 16)

- **Owns** (`apps/client/`): `src/app/(app)/(tabs)/chats.tsx`, `(tabs)/reels.tsx`, `posts/new.tsx`, `reel/[id].tsx`,
  `stories/[author].tsx`, `settings/index.tsx`, `settings/account.tsx`, `settings/appearance.tsx`,
  `settings/calendar.tsx`, `settings/help.tsx`, `settings/privacy.tsx`, `settings/profile.tsx`, all under
  `src/app/(app)/`; `src/components/delete-account.tsx`, `join-call.tsx`, `logo.tsx`, `settings-parts.tsx` (all but
  F5's units parts); `src/constants/theme.ts` (the accent names only); `src/lib/chat-live.tsx`, `chat-role.ts`,
  `days.ts`, `media.ts`, `posts.ts`, `rpc.ts`, `settings-rows.ts`, `settings.tsx`, `supabase.ts`. Catalogues
  `client/settings.json`, `client/social.json`. Harness `settings`.
- **Size.** About 215 strings, 27 files, about 4,650 lines.
- **Also.** `dayMonth`, `weekdayDayMonth`, `relativeDay`, `weekdayLetter` and `clockTime` of `lib/days.ts`
  (`:9-33`) and `timeAgo` (`lib/posts.ts:68`) on `fmt()`; the invite count on the Chats tab (`(tabs)/chats.tsx:60,63`)
  as a plural. `lib/push-app.ts`, `lib/notify.ts` and `lib/notify.web.ts` are X5's.
- **Push.** `git push origin worldwide-k5`.

#### M3a. Train 3 merge follow-ups: the base fake and fixture, the contract, the harness and the English tool

Added at the Train 3 merge (`TRAINS.md`, Train 3, "Sent to M3a and M3b"). It starts from `worldwide-merge-3` at <the
commit that adds this section>, with K1 to K4 merged and the conductor's pass 1 in (the `trainer` known entry dropped,
`literals.mjs --write`, `m1a.json` emptied, K3's Past-tab press fixed; `TRAINS.md`, Train 3, "For the merge step"), and
runs beside M3b and K5; the conductor merges them before pass 2. Line numbers are those of that commit.

- **Goal.** The base fixture and the base fake answer as the database does, so the 17 KNOWN rows that stayed through
  Train 3 go. The no-name waiting row and the last-time line are drawn by a state. No client state presses by English
  words where a test id is missing. The English tool can match a whole line, and the coach pixel flakes on
  byte-identical builds no longer fail a train gate.
- **Read.** `TRAINS.md` (Train 3); `docs/worldwide/reports/{k1,k2,k3,k4}.md` ("For the conductor"); DESIGN 7.7, 11,
  12.1; rules 5, 8 and 9; `e2e/fixtures/base.mjs`, `e2e/fixtures/base/functions.mjs`, `e2e/tools/contract.mjs`,
  `e2e/lib/{english,harness,browser,export}.mjs`, the migrations' `book_slot`, `accept_trainer_invite`,
  `cancel_my_session`, `finish_workout`, `exercises_video_path_check` and `nutrition_plans_meals_check`.
- **Owns.** Only the lines each item needs: `e2e/fixtures/base.mjs`, `e2e/fixtures/base/functions.mjs`,
  `e2e/tools/contract.mjs`; `e2e/lib/english.mjs`, `e2e/lib/harness.mjs`, `e2e/lib/browser.mjs`, `e2e/lib/export.mjs`
  (lent by the conductor: `e2e/lib`, `e2e/tools` and `e2e/fixtures/base` are the conductor's); `e2e/tests/**` (new cases
  only); `e2e/fixtures/client-booking.mjs`, `e2e/screens/client/booking.mjs` (K3's), `e2e/fixtures/client-workouts.mjs`,
  `e2e/screens/client/workouts.mjs` (K2's), `e2e/fixtures/client-start.mjs`, `e2e/screens/client/start.mjs` (K1's);
  K1's to K4's other `e2e/screens/client/*.mjs` and `e2e/fixtures/client-*.mjs` for the press-fallback item only (not
  `settings`, K5's); `e2e/screens/coach/money.mjs` and `e2e/screens/coach/calendar.mjs` (C5's and C4's, lent for the
  readiness wait only); `docs/worldwide/english-changes/m3a.json`, `docs/worldwide/reports/m3a.md`.
- **Does.**
  - **Exercises rows.** Give `base.mjs`'s exercises rows a `video_path` the database accepts
    (`exercises_video_path_check`), so the plan workout has its exercises in the database too, then remove the KNOWN
    seed values at `contract.mjs:1563-1566` (`seedValue('exercises', 401..404, …)`), the four coach answers that follow
    from them at `:1571-1574` (`assign_program`, `assign_workout`, `copy_program`, `copy_workout`) and the two client
    answers at `:1576-1577` (`my_plan_workout`, `my_plan_workout_v2`: 'the database answers no rows, the fake 2 rows').
    What the coach's program, template and workout states show must stay the same, or the change is listed in
    `m3a.json` (K2).
  - **`finish_workout`'s `ticked`.** The base fake's `finish_workout` (`e2e/fixtures/base/functions.mjs:1795`) returns
    `ticked` as the database does. Then remove the KNOWN entry at `contract.mjs:1589` (`answer('finish_workout',
    'sipho', '$: the fake leaves out ticked', ...)`). K2's `bests` hook answers with `ticked` only for its own states
    (K2).
  - **The nutrition plan's meals.** Change `base.mjs`'s `nutrition_plans` row so that its `meals` pass
    `nutrition_plans_meals_check`, then remove the KNOWN seed value at `contract.mjs:1569`
    (`seedValue('nutrition_plans', 901, refusedBy('nutrition_plans', 'nutrition_plans_meals_check'), WHY.meals)`) and
    the answer at `:1578` (`my_nutrition_plans`, 'the database answers no rows, the fake 1 row') (K4).
  - **`book_slot`'s answer.** The base fake's `book_slot` (`functions.mjs:1722`) answers `{ kind, starts_at, ... }` as
    the database does, not `{ status, ... }`. Then remove the two KNOWN entries at `contract.mjs:1587-1588`. The app
    already reads the database's shape (`book.tsx:249` `answer.kind === 'booked'`) and K3's hook
    (`client-booking.mjs:197`) answers like the database, so only the base handler changes (K3).
  - **`accept_trainer_invite`'s refusal.** The base fake's `accept_trainer_invite` (`functions.mjs:1468`) refuses an
    invite made for someone else's email with 22023 ("This invite is no longer available."), as the database does. Then
    remove the KNOWN entry at `contract.mjs:1603-1608` (K3).
  - **`cancel_my_session`'s refusal.** The base fake's `cancel_my_session` (`functions.mjs:1748`) refuses with 22023
    ("Message Johan to cancel.") for a trainer with no booking rules, as the database does. Then remove the KNOWN entry
    at `contract.mjs:1609-1614`. Check that the booking states which cancel still reach their screens, or give them a
    trainer with rules (K3).
  - **The no-name waiting row.** K3's no-name Plan states `booking-book-nameless-requested` and `booking-plan-nameless`
    leave Sipho's requests out with the fixture hook `noRequests` (`client-booking.mjs:193`; `booking.mjs:280`, `:301`).
    K2's waiting row now wraps and has an `unknown` branch (`plan.tsx:910` `firstOf(request, '')`, `workouts.json:513`
    `unknown {With your trainer · ...}`). Drop `noRequests` so a state draws the no-name waiting row and "Book with your
    trainer" on screen, and list any new screen entries in `m3a.json`. M3b changes the same row's title (one message
    in place of `${shortDate} · ${times}`) from the same base; the conductor reconciles the two packages' screen
    entries on the merged tree at pass 2, so list what this package's base shows (K3's report 1b.4, the conductor).
  - **The last-time line.** Add a workouts state with a previous log of the same exercise, so the last-time line of
    `lastTimeLine` (`exercise-card.tsx:37-52`, `client.workouts.card.lastTime`) is drawn. Today no state shows it,
    because the live states start with no last time (K2's report 3.3).
  - **Press fallbacks.** The harness helpers `press(page, testId, english)` (`booking.mjs:47-59` and the like in each
    client screens file) fall back to the English words when no element has the test id, so a state passes on an
    English literal and fails in `en-XA` and `ar-XB` once the literal is keyed (K3's `sessions-past`, fixed by the
    conductor in pass 1). Go through every `press`, `type` and like call in K1's to K4's `e2e/screens/client/*.mjs` and
    `e2e/fixtures/client-*.mjs` whose test id does not exist in `apps/client/src` (grep for `testID="<id>"` or the
    prefix that builds it) and point each at a real test id, or add the test id to the app only if its file is K1's to
    K4's and the change is one attribute (then say so in the report; otherwise list it for the conductor). Put the
    list of fallbacks found, fixed or kept in the report (the conductor).
  - **The app lock (optional).** A harness state for the app lock screen (`components/app-lock.tsx`, five messages). On
    the web `biometricKind()` returns null and `confirmIdentity` answers true, so no sweep or English diff shows the
    lock today; only the catalogue tools, tsc and lint check it. Do it with a harness hook in `start.mjs` or
    `client-start.mjs` only. If it needs a hook inside `lib/biometrics.web.ts` (a conductor twin that changes at the
    `biometricName()` removal after K5), it waits for K5 (M3c) and the lock stays recorded as unreached (K1's report
    5.2, 6.1; K1's review minor 5).
  - **Whole-line matches in the English tool.** `english.mjs` replaces an entry's `before` anywhere in a screen's text,
    so an entry for a short line ("+15 s") also changes the accessibility tree's line, which keeps its plain space; K2
    had to start its entry with a line break. Add an option to match whole lines, with a test case in `e2e/tests` (K2's
    report 4.3).
  - **Coach pixel flakes.** On byte-identical coach builds, C5's `money-sell`, `-no-way`, `-no-price`, `-other-size`,
    `-paid-now`, `-moves` and `-ends` at 390 and `money-sell-example` at 1280 differ by 1 px or 69 to 894 px in the
    sheet's chips; `money-owed-mark-failed` and `-nothing` at 1280 differ by 811 px; `calendar-booking-preview-unsaved`
    at 390 differs by 174 px, even HEAD against HEAD. Look at the readiness wait for these states (the sheet settled,
    the chips laid out) in `e2e/lib`, or in the states' own `act` steps in `money.mjs` and `calendar.mjs`. Failing
    that, let the English diff list them as known flakiness so a train gate does not fail on them; `e2e/known.json` is
    not the place (rule 5). Train 4 FX-a still rounds the sheet's position (K1, K3, K4).
  - **Other harness flakes.** `social-comments-report` at 1280 was recorded before the report sheet's slide settled
    (4301 px, passing on a rerun), and `legal-signup-read-again` at 390 timed out on the base build under load. Extend
    the same readiness wait (the sheet's slide settled) and the per-screen time-out handling (`harness.mjs`,
    `browser.mjs`) (K2).
  - **The export guard (optional).** The harness export refuses to start, or stops with a clear message, when `npm run
    i18n` is rewriting the same app's generated bundles (`export.mjs`). K3's first English run broke this way (K3's
    report 5.2).
  - `docs/worldwide/english-changes/m3a.json`: the new states' screens and any English a changed base row shows.
    `docs/worldwide/reports/m3a.md`.
- **Not.** Anything else: no app file (but the one-attribute test id the press item allows), no catalogue, no
  `e2e/known.json` entry, no `e2e/checks/**`, no K5 file or harness (`settings`), none of M3b's lines.
- **After K5.** None of the waiting items is M3a's. The app lock state joins M3c if it needs a hook in
  `lib/biometrics.web.ts`.
- **Size.** 14 items in about 18 files, most a few lines; the six base fake and fixture changes (with their callers and
  the states they move in both apps) and the readiness wait are the largest.
- **Checks.** `node e2e/tools/contract.mjs` (the 17 KNOWN rows removed no longer differ; nothing new differs); `node
  --test 'e2e/tests/**/*.test.mjs'`; in both apps `npm run i18n`, `npx tsc --noEmit`, `npx expo lint` (0 errors), `npm
  test` (nothing in the apps changes, or one attribute; run them to be sure); `node i18n/tools/check.mjs` and
  `--twins`; `node i18n/tools/literals.mjs --check`; `node e2e/run.mjs sweep --app client --screens 'booking*'`, then
  `'workout*,plan*'` and (if the lock state is added) `'start*,home*'`, each in `en`, `en-XA` and `ar-XB`; `sweep --app
  client --screens 'food*,nutrition*,notify-food*' --locale en` (the base plan row changed); `sweep --app coach
  --screens 'programs*,templates*,workouts*' --locale en` (the exercises rows changed); `sweep --app coach --screens
  'money*,calendar*' --locale en --twice` (the flake fix); `node e2e/run.mjs english --id m3a --base <the commit M3a
  starts from> --app client`, then `--app coach` (base fixture and handler changes reach coach states); `node
  scripts/worldwide-gate.mjs --strict --workers 2`.
- **Push.** `git push origin worldwide-m3a`.

#### M3b. Train 3 merge follow-ups: client app fixes

Added at the Train 3 merge, like M3a. It starts from the same commit (<the commit that adds this section>), after the
conductor's pass 1 (with the two `k1.json` record fixes and the `FOOD_CREDIT` removal in) and the conductor's
answer-notice decision (option B, below), runs beside M3a and K5, and is merged with them before pass 2. Line numbers
are those of that commit. `lib/format.ts` is the conductor's twin, lent for these lines; `lib/zones.ts` is read, not
changed.

- **Goal.** The answer notice's sentences are translated once. No Home or Plan sentence takes a date or a separator as
  text, and "this year" is decided on the format zone's calendar. The client's web header says "Go back" in the
  person's language. English stays the same except where a bullet lists a change in `m3b.json`.
- **Read.** `TRAINS.md` (Train 3); `docs/worldwide/reports/{k1,k2,k3,k4}.md` ("For the conductor"); DESIGN 1.9, 4.1-4.3,
  7.7, 10.2; rules 4 and 8; extraction step 2; `lib/zones.ts` (`zonedParts`, `wallClock`) and `src/i18n/runtime.ts`
  (the format zone).
- **Owns.** Only the lines each item needs: client `src/lib/book-times.ts`, `src/components/answer-notice.tsx`,
  `src/app/(app)/(tabs)/index.tsx`, `src/app/(app)/(tabs)/plan.tsx`, `src/app/(app)/_layout.tsx`; `src/lib/format.ts`
  (the year helper and `shortDate` only) in both apps (twins, byte-identical after the change); catalogues
  `i18n/en/client/home.json`, `booking.json`, `workouts.json`; `apps/client/tests/home-answer.test.ts` (new);
  `apps/client/tests/booking-keys.test.ts` (K3's, the `answerLine` lines only); `docs/worldwide/english-changes/k3.json`
  (the three `client.booking.answer.*` entries only, lent); `docs/worldwide/english-changes/m3b.json`,
  `docs/worldwide/reports/m3b.md`.
- **Does.**
  - **One copy of the answer notice's sentences (option B).** K1's `answer-notice.tsx` keeps its `answerText()`
    (`:16-33`, used at `:157`) with `client.home.answer.time` and `.training`; it passes a Date or null and '' for a
    trainer with no name, and the harness draws it. K3's `answerLine(kind, payload, first, when)`
    (`lib/book-times.ts:97-114`) has no caller in the client, so the same sentences would be translated twice: remove
    `answerLine` and its keys `client.booking.answer.time`, `.timeWords` and `.training`
    (`i18n/en/client/booking.json:156`, `:162`, `:168`), remove the three `k3.json` entries for them (`k3.json:2-30`,
    keys at `:5`, `:14`, `:23`) and any test line that names `answerLine` (`tests/booking-keys.test.ts`). `yearOf`
    (`book-times.ts:117`) stays: seven callers use it (K1's and K3's reviews; the conductor's decision).
  - **Home's next session.** `client.home.next.spoken` still gets its `{day}` as text from `formatDay()` ("Today",
    "Tomorrow" or a date) and its `{range}` as text from `timeRange()` (`(tabs)/index.tsx:1029-1033`, `day,` and
    `range: timeRange(start, end),`). `formatDay` is already on the core (`lib/sessions.ts:120-121`, `relativeDay` /
    `longDate`). Pass the start as a date argument with a today/tomorrow select inside the message, and the range's
    ends as time arguments (extraction step 2). `lib/sessions.ts` stays as it is (K1's review minor 4).
  - **"This year" on the format zone's calendar.** The year selects compare the device clock's `getFullYear()`, so near
    New Year in another zone a date can show without its year, or with it. Add one helper in `lib/format.ts` (twin),
    for example `sameYear(at, now)` comparing the year of `zonedParts(at, zone).day` with `zonedParts(now, zone).day`
    for the zone the format core formats dates in (what `fmt(now).date` uses; read `src/i18n/runtime.ts`), falling back
    to the device's year when the zone is not known, and use it in `shortDate` (`lib/format.ts:83`
    `d.getFullYear() === now.getFullYear() ? 'weekdayDayMonth' : 'medium'`), `yearOf` (`lib/book-times.ts:117-118`,
    which carries it to `waiting-sheet.tsx:88`, `session-row.tsx:77`, `session-sheet.tsx:143`, `:184`,
    `cancelled-notice.tsx:72`, `book.tsx:256`, `:377`), `answer-notice.tsx:25`, `(tabs)/index.tsx:866` and
    `(tabs)/plan.tsx:923`. The core change and its callers stay in one package. Add a unit test
    (`tests/home-answer.test.ts`: a date on 31 December at 23:30 in a zone east of the device, and the reverse) (K1's
    review minor 4). `shortDate`'s other callers (`settings/units.tsx`, `line-chart.tsx`, `owner/*`, `lib/chat.ts`,
    the coach's `earnings.tsx` and `session-row.tsx`) change no code; the checks below sweep them. The coach's own
    device-clock tests (`(tabs)/calendar.tsx:193`, `lib/paid.ts:116`) are a later follow-up, not M3b's.
  - **Plan's WaitingRow title.** The visible title joins `shortDate()` and `timeRange()` with a literal ' · ' in code
    (`plan.tsx:921` ``const time = `${shortDate(start).replace(/ /g, '\u00a0')} · ${times}`;``), so a language cannot
    change the separator or the order. Render it through one message such as `{start, date, weekdayDayMonth} · {from,
    time, short}–{to, time, short}` in `client/workouts.json`, with the same year select as `plan.request.spoken`
    (`plan.tsx:923`), keeping the no-break spaces and the word joiners the comment at `:918-919` asks for, and list the
    change with screen "" in `m3b.json`. M3a adds a state that draws this row with no trainer name from the same base;
    the conductor reconciles the screen entries at pass 2 (K2's review minor 2).
  - **The web "Go back".** React Navigation's web "Go back" is unaccented in `en-XA`: the client's
    `(app)/_layout.tsx:55` sets only `headerBackTitle: t('client.home.frame.back')`. Give the client the coach's
    `webBack()` (coach `(app)/_layout.tsx:23-30`: a web-only `headerLeft` `<HeaderBackButton {...props}
    accessibilityLabel={t('coach.frame.backSpoken')} testID="header-back" />`, wired at `:62`) with a client key,
    `client.home.frame.backSpoken`, in `home.json` (K2).
  - `docs/worldwide/english-changes/m3b.json`: every English change (the separator and order of the waiting row's
    title, the next session's spoken day and range, a year newly shown or hidden) and 'neither' texts with screen "".
    `docs/worldwide/reports/m3b.md`.
- **Not.** Anything else: no `e2e/` file, no `src/i18n/**`, no `lib/zones.ts` change, no other line of
  `lib/format.ts`, no `lib/food.ts` or `lib/sessions.ts`, no coach file but the twin lines of `lib/format.ts`,
  `components/ui.tsx` (Train 4), no K5 file (`settings/index.tsx` and K5's other screens, `lib/days.ts`,
  `lib/posts.ts` and the rest), none of M3a's lines.
- **After K5.** None of the waiting items joins M3b; they go to M3c.
- **Size.** 6 items in about 16 files; most are a few lines. The year helper with its callers and test, and the two
  Home and Plan messages, are the largest.
- **Checks.** In both apps `npm run i18n`, `npx tsc --noEmit`, `npx expo lint` (0 errors), `npm test` (`format.ts` is a
  twin: `cmp` the two copies); `node i18n/tools/check.mjs` and `--twins`; `node i18n/tools/literals.mjs --check`; `node
  i18n/tools/provenance.mjs` on the changed keys ('neither' listed with screen "" in `m3b.json`); `node e2e/run.mjs
  sweep --app client --screens 'start*,home*'`, then `'workout*,plan*'`, `'booking*,book,sessions,trainer*'` and
  `'food*,nutrition*,notify-food*'`, each in `en`, `en-XA` and `ar-XB`; `sweep --app coach --screens
  'notify-client-food*,records*,calendar*,earnings*,money*,owner*,chat*'` in the three locales (the twin and
  `shortDate`'s coach callers); `node e2e/run.mjs english --id m3b --base <the commit M3b starts from> --app client`,
  then `--app coach`; `node scripts/worldwide-gate.mjs --strict --workers 2`.
- **Push.** `git push origin worldwide-m3b`.

#### M3c. Train 3 merge follow-ups after K5

Not run (decided at the after-K5 commit on `worldwide-merge-3`; TRAINS.md "For the merge step", After K5). K5's merge
left nothing that needs app or harness code: `biometricName()` and its three shared keys were removed by the conductor
at that commit (both apps' `lib/biometrics.ts` and `biometrics.web.ts`, `i18n/en/shared/account.json`); the post-K5
sweeps of `habits*`, `settings*` and `habits-settings*` in `en-XA` show nothing unaccented from `lib/days.ts` or the
Settings page (the tab bar, page titles, reminder chips and session words K5's own sweep saw unaccented are K1's, K2's
and K3's keys in the merged tree); the `e2e/known.json` entries are the conductor's; the coach's count messages and the
label reference are FZ-b's, the comments sheet's pixels and the long page title FX-a's, and the `calendar-book-blocked`
scroll race M3a's (81a5c40). The one item left, a harness state for the app lock (K1's review; M3a's optional item),
needs a hook in `lib/biometrics.web.ts` and goes to Train 4's harness work (TRAINS.md Follow-ups); both apps'
`tests/settings-keys.test.ts` check the lock sentences meanwhile.

If a later finding needs an M3c after all, it starts from the after-K5 commit and is merged before pass 2, with this
spec: **Owns** both apps' `lib/biometrics.ts`, `lib/biometrics.web.ts` and `i18n/en/shared/account.json` (lent), client
`lib/days.ts`, `settings/index.tsx`, `lib/settings-rows.ts` and their catalogues, `e2e/screens/client/start.mjs` and
`e2e/fixtures/client-start.mjs` for the lock state, `docs/worldwide/english-changes/m3c.json` and
`docs/worldwide/reports/m3c.md`; **Does** the finding, and the app lock state if it needs the web hook; **Checks** at
least both apps' `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test`; `check.mjs` and `--twins`;
`literals.mjs --check`; sweeps of `habits*`, `settings*`, `habits-settings*` and `start*` in `en`, `en-XA` and `ar-XB`;
`english --id m3c` per app; the gate; **Push** `git push origin worldwide-m3c`.

## Train 4. English freeze (DESIGN 14)

Starts after Train 3 has merged and `node scripts/worldwide-gate.mjs --train --strict` passes. Nothing is translated
before this train ends. Four waves, each merged by the conductor before the next starts.

Before its waves, from Train 3's merge step: two M packages, M4a and M4b, run from Train 4's base beside FZ-g and are
merged before wave 4.1 (added at Train 3's publication, 4910c9b; the core, the harness and the tools are the
conductor's, lent for these items, as M2c says). Their items, as the merge step left them:

- **A time-range argument in the format core.** M3b's four messages take their times as `{from, time, short}–{to,
  time, short}` (`client.home.next.spoken`, `client.home.waiting.when`, `client.workouts.plan.request.title` and
  `.spoken`), so on a 12-hour clock a waiting row reads "10:00 am–11:00 am" where the session rows under it keep
  `timeRange()`'s CLDR interval "10:00 – 11:00 am", and in `ar-XB` the bare times follow the right-to-left line while
  the session rows' range runs left to right (M3b's report 4, items 1 and 2). One argument that formats a range from two
  instants (CLDR's interval, `fmt().timeRange` behind a message argument) brings the interval back into the four
  messages and settles the direction; `m4a.json` lists the English that changes back.
- **The coach's year tests.** Coach `(tabs)/calendar.tsx:193` and `lib/paid.ts:116` compare years on the device's
  clock; M3b's `sameYear()` (the identical `lib/format.ts` of both apps) is there to use (M3b's report 4, item 5;
  TRAINS.md Train 3 Follow-ups).
- **The tools and the harness** (TRAINS.md Train 3 "Follow-ups", the bullets marked "Train 4 (tooling, the conductor)"
  and "Train 4 (harness)"): the english-changes shape check, `english --base` on two blank builds, a recording that is
  not ready, the harness presses that fall back to English words, the app lock state, the stale base worktree.

#### M4a. Before the waves: the time-range argument, and the coach's year tests

Starts from the Train 4 base (the commit that adds the TRAINS.md "## Train 4" entry) beside M4b and FZ-g; merged by the
conductor before wave 4.1. Line numbers are those of 4910c9b.

- **Goal.** A message formats a time range from two instants through the format core's CLDR interval
  (`Formatters.timeRange`, `i18n/core/types.ts:46`), so M3b's four messages read "10:00 – 11:00 am" like the session
  rows under them, and the range runs left to right as one unit inside a right-to-left line. The coach's two year
  tests use `sameYear()`.
- **Read.** TRAINS.md Train 3 "Merge step" (M3b's items) and "Follow-ups" (the Train 4 bullet on M3b's report 4,
  items 1, 2 and 5); `docs/worldwide/reports/m3b.md` 4; DESIGN 1.7, 1.9, 4.3, 11; `i18n/core/message.ts` (the `time`
  argument: `:362`, `:398`, `:485`), `i18n/core/render.ts`, `i18n/core/types.ts:30-60`, `i18n/tools/pseudo.mjs`,
  the `keys.ts` generation under `i18n/tools/lib/`, both apps' `src/i18n/runtime.ts` and `src/lib/format.ts`
  (`timeRange()` `:57-62`, `sameYear()` `:91`).
- **Owns.** `i18n/core/**` (only the lines the argument needs), `i18n/tools/pseudo.mjs` and the `keys.ts` generator
  (only if the new argument needs them), `i18n/tests/**` (new cases); both apps' `src/i18n/runtime.ts` (twins) where
  the renderer needs it; the `text`, `args` and `note` of `client.home.next.spoken` and `client.home.waiting.when`
  (`i18n/en/client/home.json`) and of `client.workouts.plan.request.title` and `.spoken`
  (`i18n/en/client/workouts.json`), with the client lines that pass their `from` and `to`; coach
  `src/app/(app)/(tabs)/calendar.tsx:193` and
  `src/lib/paid.ts:116` with their tests; `docs/worldwide/english-changes/m4a.json`, `docs/worldwide/reports/m4a.md`.
  The generated `apps/*/src/i18n/generated/**` is not committed.
- **Does.**
  - **The argument.** One message argument kind that takes two instants and formats them with `fmt().timeRange(start,
    end)`: for instance `{from, timeRange, to}`, the third slot naming the end argument (the package chooses the syntax
    and keeps everything that reads arguments in step: `check.mjs`'s typing, both names typed `date`
    (`message.ts:398`); the compiled part shapes of `types.ts:30-38` and the renderer; `keys.ts`'s argument types; the
    pseudo-locale, which isolates the whole range as one value in `ar-XB`, DESIGN 11). The four messages use it in
    place of `{from, time, short}–{to, time, short}`, and their notes say so. Their English then reads as `timeRange()`
    writes it ("10:00 – 11:00" in `en`): `m4a.json` lists every screen whose English changes (`english --base`), each
    `before` the base's text.
  - **Direction.** In `ar-XB` the range is one isolated left-to-right unit inside the right-to-left line, as the
    session rows are (M3b's report 4, item 2); the Plan and Home waiting rows and `booking-plan-12-hour` show it.
  - **The coach's year tests.** `calendar.tsx:193` (`last.getFullYear() !== today.getFullYear()`) and `paid.ts:116`
    (`yearOf()`) compare on the device's clock: both go through `sameYear()` of `lib/format.ts`, which knows the zone;
    a test covers a week that crosses New Year in Johannesburg against a UTC clock.
- **Not.** Anything else: no other message, no catalogue beyond the four entries, no `e2e/**` file (M4b's), no
  `i18n/tools/lib/checks.mjs` (M4b's shape check), no `e2e/known.json`.
- **Checks.** `node --test 'i18n/tests/**/*.test.*'`; `node i18n/tools/check.mjs` and `--twins`; `npm run i18n`, `npx
  tsc --noEmit`, `npx expo lint` and `npm test` in both apps; `node e2e/run.mjs english --base <train base> --id m4a
  --app client` and `--app coach` (each its own background command) list exactly the changes of `m4a.json`; `node
  e2e/run.mjs sweep --app client --screens 'home*,booking*,plan*,workout*' --locale en --locale en-XA --locale ar-XB`;
  `node scripts/worldwide-gate.mjs --strict`.
- **Push.** `git push origin worldwide-m4a`.

#### M4b. Before the waves: the harness and the tools of the freeze

Starts from the Train 4 base beside M4a and FZ-g; merged by the conductor before wave 4.1. Line numbers are those of
4910c9b.

- **Goal.** Every english-changes file has one checked shape; `english --base` cannot pass two blank builds; a
  recording that is not ready is opened once more; a harness press that falls back to English words is listed before a
  gate; the app lock has a harness state; a killed English run leaves no stale base worktree behind.
- **Read.** TRAINS.md Train 3 "Follow-ups" (the bullets "Train 4 (tooling, the conductor)", "Train 4 (harness)" and the
  press fallback) and "Notes on the procedure (Train 3)"; `docs/worldwide/reports/m3a.md` 4 and 5, `m3b.md` 4 (items
  6 and 7); DESIGN 12.1, 12.3; `e2e/lib/english.mjs` (`:3-17`, `:97`, `:179`, `:294`), `e2e/lib/harness.mjs`,
  `e2e/lib/browser.mjs`, `e2e/suites/sweep.mjs`, `i18n/tools/provenance.mjs:544`, `i18n/tools/lib/checks.mjs`, both
  apps' `src/lib/biometrics.web.ts` and `tests/settings-keys.test.ts`, the client's `e2e/screens/client/booking.mjs:54`
  and `habits.mjs:42` (`press()`).
- **Owns.** `e2e/lib/**`, `e2e/suites/**`, `e2e/tools/**` (new tools), `e2e/tests/**`; both apps' settings harness
  files (`e2e/screens/coach/settings.mjs`, `e2e/screens/client/settings.mjs`: the lock state only) and a fixture flag
  if the state needs one; `i18n/tools/provenance.mjs`, `i18n/tools/lib/checks.mjs` (the shape check only),
  `i18n/tests/**` (new cases); both apps' `src/lib/biometrics.web.ts` (twins) and `tests/settings-keys.test.ts`;
  `docs/worldwide/english-changes/m4b.json` (the lock state's new screens, if any text is listed),
  `docs/worldwide/reports/m4b.md`.
- **Does.**
  - **The shape check.** `check.mjs` reads every `docs/worldwide/english-changes/*.json`: a list of objects whose
    `app`, `screen`, `key`, `why` and `kind` are strings, `kind` from the closed set (`english.mjs:3`), `before` and
    `after` strings (a `pixels` or `blank` entry excepted, as `english.mjs:10-17` says), `lines` a boolean when present;
    an error names the file and the index. `provenance.mjs:544` and `english.mjs:97` then stop on a non-string `before`
    or `after` instead of skipping it (K5's four entries passed every check until a reviewer read the file).
  - **Two blank builds.** In `english --base`, a state blank on both sides and not listed `blank` fails
    (`english-blank`), as the sweep's "not ready" does; a run whose first recordings are all blank stops with a clear
    message (the base build crashed; M3b's report 4, item 6).
  - **A recording that is not ready.** `english` opens a recording whose `ready` is false once more, as it opens a
    timed-out one, and says so in the log (M3a's report 4 and 5: the reel's spinner in `social-share-failed` at 390 px).
  - **Press fallbacks.** A tool (`node e2e/tools/presses.mjs`, with a test) lists every harness `press(page, testId,
    english)` whose test id no file under `apps/*/src` contains, so a fallback to English words is seen before a gate;
    Train 3's `sessions-past` is the model. The list at the base goes in the report; fixing what it finds is the
    conductor's or FX's.
  - **The app lock state.** `lib/biometrics.web.ts`'s `biometricKind()` answers a kind when the harness asks (a flag
    the web start reads once, a query parameter or a storage key the harness sets before load), so the lock screen
    shows in a browser; one state per app in the settings harness opens it; `tests/settings-keys.test.ts` keep their
    sentence checks (K1's review minor 5, M3c's item).
  - **The stale base worktree.** `english --base` removes a stale `e2e/.cache/base/<sha>` worktree registration (the
    folder and `git worktree prune`) before making its own, with a log line (M3b's report 4, item 7).
- **Not.** No message text, no catalogue (the lock screen's sentences exist), no `i18n/core/**` (M4a's), no
  `e2e/known.json`, no app screen file.
- **Checks.** `node --test 'e2e/tests/**/*.test.mjs'`; `node --test 'i18n/tests/**/*.test.*'`; `node
  i18n/tools/check.mjs` passes on today's files and a test plants a non-string entry that it refuses; `node
  i18n/tools/provenance.mjs`; `npx tsc --noEmit`, `npx expo lint` and `npm test` in both apps; `node e2e/run.mjs sweep
  --app coach --screens 'settings*' --locale en --locale en-XA --locale ar-XB` and the same for the client, the lock
  state included; `node e2e/run.mjs english --base <train base> --id m4b --app client` and `--app coach` (each its own
  background command) show no DIFF beyond the lock state's new screens; `node scripts/worldwide-gate.mjs --strict`.
- **Push.** `git push origin worldwide-m4b`.

### Wave 4.0: FZ-g

#### FZ-g. The English glossary

- **Goal.** `i18n/glossary/en.json` (DESIGN 13.2): about 150 terms, each with a definition, where it shows, and the
  English word every catalogue uses for it; the names that stay as they are.
- **Read.** DESIGN 13.2, 14; every `i18n/en/**` catalogue; `coach-texts.md` "Names that stay as they are" (`:756`).
- **Owns.** `i18n/glossary/en.json`.
- **Not.** Any catalogue: where two catalogues use different words for one thing, the glossary names the word to keep
  and lists the keys that differ, for the reviews of wave 4.1.
- **Checks.** The file parses; every term names at least one key where it shows; `node i18n/tools/check.mjs`.
- **Push.** `git push origin worldwide-fz-g`.

### Wave 4.1: FZ-a, FZ-b, FZ-c, FZ-s, M4c (parallel)

M4c was added at wave 4.0's merge, from FZ-g's freeze questions and M4a's items for the conductor; its spec closes
this wave. The message keys it names are M4c's in this wave, not FZ-a's.

#### FZ-a, FZ-b, FZ-c. English review

- **Goal.** One review of every English message (DESIGN 14): the wording defaults of `DECISIONS.md:60-62` (real
  plurals, curly apostrophes, "midnight" on 12-hour clocks, "Bank transfer" instead of EFT, "Paid in cash" and "Paid by
  card", "Final week", short header titles, "{count} characters left", "5 years of experience"); the glossary's word
  for each term; a `note` on every message with arguments or of three words or fewer, `fit` everywhere, `max` where
  widths are fixed, `select` where a sentence changes with a kind, `code` arguments for closed sets; numbers as
  arguments (the English check of DESIGN 13.3); `{@key}` references wherever a sentence quotes a label.
- **Owns.**
  - FZ-a: `i18n/en/{shared,errors,content,format,language,native,server,site,store}/**` and
    `i18n/en/legal/chrome.json`, except the generated `i18n/en/errors/server.json` and `i18n/en/legal/short.json`
    (binding English); `docs/worldwide/english-changes/fz-a.json`.
  - FZ-b: `i18n/en/coach/**`; `docs/worldwide/english-changes/fz-b.json`.
  - FZ-c: `i18n/en/client/**`, including the client tab "Food" (client `app/(app)/(tabs)/_layout.tsx:128-142`);
    `docs/worldwide/english-changes/fz-c.json`.
- **Not.** Any code file; the glossary; the `text` of a `content` message whose English must equal a stored or server
  value (V2's test; DESIGN 7.7), which gets notes only; for FZ-a, the keys M4c changes in this wave (the eight
  `server.push` `series.*` and `sessions.*` messages, and the version-date messages of `legal/chrome.json` and
  `shared/notices.json`), which stay as they are in `fz-a.json`.
- **Checks.** `node i18n/tools/check.mjs` and `--locale en`; `node e2e/run.mjs english --base <wave base>` lists
  exactly the changes in the package's `english-changes` file; `node scripts/worldwide-gate.mjs --strict`.
- **Push.** `git push origin worldwide-fz-a` (and `-fz-b`, `-fz-c`).

#### FZ-s. Pseudo-locale sweeps

- **Goal.** Every screen of both apps in `en-XA` and `ar-XB` at the three widths (DESIGN 11, 14), with key-map runs
  listing the keys each screen shows.
- **Owns.** `docs/worldwide/freeze/defects.md` (each defect: screen, width, locale, file and line, and the package that
  fixes it: FX-a for identical files, FX-b for coach files, FX-c for client files), `docs/worldwide/freeze/unused.md`
  (catalogue keys no screen showed, each marked "used off screen" with the place, or "unused").
- **Checks.** `node e2e/run.mjs coverage` passes; every route of `e2e/screens/*/routes.mjs` and every area state was
  run, in shards; the report lists the run's totals and times.
- **Push.** `git push origin worldwide-fz-s`.

#### M4c. Wave 4.1: the freeze questions FZ-g decided (format core, dates, the glossary checker)

Added at the wave-0 merge from FZ-g's report (sections 3 and 5). Starts from wave 4.1's base beside FZ-a, FZ-b, FZ-c
and FZ-s; merged with them. The core, the CLDR tool and the glossary checker are the conductor's, lent for these items.
The message keys below are M4c's, not FZ-a's, in this wave.

- **Goal.** On an English 12-hour clock a message's time argument, and M4a's range argument, write 00:00 as
  `format.app.time.midnight`, as `time24()` and `timeRange()` do in both apps' `lib/format.ts`. A date style with the
  year when the date is in another year, and a full date without the weekday, exist in the core, and the messages
  that need them use them. The glossary checker matches a term across a no-break space. The tooling
  knows M4a's range argument.
- **Read.** `docs/worldwide/reports/fz-g.md` 3 and 5; TRAINS.md Train 1 "Follow-ups" (the `dayMonthShortOrYear`
  steps), Train 4; DESIGN 4.3, 13.2, 14; `i18n/core/types.ts:7-9`, `i18n/core/message.ts:47`,
  `i18n/core/format/index.ts` (`DATE_KEYS`), `i18n/core/format/dates.ts`, `i18n/tools/cldr.mjs` (`:658`, `:883`),
  `i18n/tools/lib/glossary.mjs` (`hasWord()`), both apps' `lib/format.ts` (`time24()`, `timeRange()`, midnight).
- **Owns.** `i18n/core/**` (the date styles and midnight only), `i18n/tools/cldr.mjs`, `i18n/data/cldr/*.json` and
  `i18n/data/coverage.json` (only the date keys `cldr.mjs` regenerates), `i18n/tests/**` (new cases, golden rows),
  `i18n/tools/lib/glossary.mjs`, `i18n/tools/lib/prune.mjs` (`METHODS`), `i18n/tools/lib/shape.mjs` (the
  range argument's ends), `docs/worldwide/DESIGN.md` 1.3, 1.5 and 1.7 (the range argument); the `text` and
  `note` of the eight `server.push` messages `series.new.*`,
  `series.moved.*`, `sessions.new.*`, `sessions.cancelled.*` (`i18n/en/server/push.json:72-79`) and of the
  `legal/chrome.json` and `shared/notices.json` messages whose date shows a weekday today (`x2.json` lists the English
  they changed); the generated `i18n/en/errors/server.json` only through `raises.mjs` if a server text moves;
  `docs/worldwide/english-changes/m4c.json`, `docs/worldwide/reports/m4c.md`.
- **Does.**
  - **Midnight.** The core's `time` argument and the range argument render 00:00 as the `format.app.time.midnight`
    message on a 12-hour English clock, the way the apps' `time24()` and `timeRange()` do; a test per argument.
  - **`dayMonthShortOrYear`.** Add the DateStyle (`types.ts:7-9`, `message.ts:47`), map it to `['dayMonthShort',
    'dayMonthShortYear']` in `format/index.ts` `DATE_KEYS` (fallback `d MMM y`), add `dates.dayMonthShortYear` =
    `best('yMMMd')` and its pseudo fallback in `cldr.mjs`, regenerate `i18n/data/cldr`, add golden rows; then the
    eight `server.push` keys use it and their notes say when the year shows. Today's English (a date in this year)
    does not change; `m4c.json` lists what does.
  - **A full date without the weekday.** A DateStyle for `yMMMMd` (named to match the others), the same way; the
    `legal/chrome.json` and `shared/notices.json` messages that show a document version date use it, so "Version
    13 October 2026" reads as it did before X2 (X2's and X5's english-changes entries for the weekday then describe
    English that changes back: list every screen in `m4c.json`).
  - **The range argument's tooling** (M4a's report, for the conductor). `prune.mjs` `METHODS` gains `'timeRange'`,
    so a server message that uses the argument keeps its interval patterns in the functions' packs (a test that a
    pack pruned for such a message still formats the range); `shape.mjs` makes a translation whose ends are swapped
    (`{to, timeRange, from}` against an English `{from, timeRange, to}`) an error, with a test; DESIGN.md 1.3, 1.5
    and 1.7 describe the argument: compiled form `[8, start, end]`, both ends typed `Date | string`, the range one
    isolated unit (FSI … PDI) in right-to-left languages.
  - **The glossary checker.** `hasWord()` folds U+00A0 to a space in both the term and the text, so "Sign in" with a
    no-break space is checked (54 English messages hold one); a test.
- **Not.** No other message, no catalogue beyond the keys above (FZ-a's wave), no `e2e/**` (M4b's, merged), no
  `e2e/known.json`, no app code (the apps' `lib/format.ts` already handle midnight).
- **Checks.** `node --test 'i18n/tests/**/*.test.*'`; `node i18n/tools/check.mjs`, `--twins`, `--locale en`,
  `--glossary af` (expected: "no glossary" only); `node i18n/tools/cldr.mjs --check`; `node i18n/tools/build.mjs
  --functions` and the functions tests (the server packs carry the date data); `npm run i18n`, `npx tsc --noEmit`,
  `npx expo lint`, `npm test` in both apps; `node e2e/run.mjs english --base <wave base> --id m4c --app client` and
  `--app coach` (each its own background command) list exactly `m4c.json`; `node scripts/worldwide-gate.mjs --strict`.
- **Push.** `git push origin worldwide-m4c`.

### Wave 4.2: FX-a, then FX-b and FX-c (parallel)

- **Goal.** Fix the layout defects of `docs/worldwide/freeze/defects.md` (FZ-s, wave 4.1): words squeezed beside a
  button or a status, text cut short, parts that do not stretch to the `en-XA` lengths, sides and orders wrong in
  `ar-XB`, the letters of a stand-in word in a nameless person's circle; and delete the 12 unused keys of
  `docs/worldwide/freeze/unused.md`, each with the function nothing calls and its tests.
- **Order.** FX-a first, from the wave's base: A1 to A5, A11 and A14 are in `components/ui.tsx` and fix coach and
  client screens at once, and B12, B13, C14 and C15 undo workarounds that only its changes allow. FX-b and FX-c start
  together from the commit the conductor names once FX-a is merged, and look at their screens again on it.
- **Checks, all three.** `node i18n/tools/check.mjs` and `--locale en` (and `--twins` for FX-a);
  `node e2e/run.mjs english --base <its base>` lists exactly the changes in the package's `english-changes` file (A8,
  B11 and C11 change what a nameless person's circle shows and its spoken name: entries with `pixels` where only the
  picture changes); the apps' `npm test`, `npx tsc --noEmit` and `npx expo lint`;
  `node scripts/worldwide-gate.mjs --strict --workers 2`; and each fixed defect opened again in the locale and widths
  it names (`node e2e/run.mjs sweep --app <app> --screens <states> --locale en-XA --width 360`, then `ar-XB`, 390 and
  1280 where it names them) and measured or looked at: the sweep's own layout check passed on every defect listed, so
  a pass there proves nothing (FZ-s's report, 5).
- **Not, all three.** `e2e/known.json` (after the merge the conductor drops the entries that A11, A15 and C13 make
  needless); the glossary; the English of any message beyond what a defect asks: a shorter placeholder with a `max`
  (A9, B8, C2), a signed argument (C1), a `{days}` argument (FX-c), "V" and "Profile photo" for a nameless person (A8,
  B11, C11), each with an `english-changes` entry; a state of the harness only where rule 9 asks for one.

- **After FX-a (step 1 merged).** `Notice` takes `testID`, `subtitleLines={0}` means no cap and an `EmptyState`'s or
  `PageHeader`'s own words are unlimited, so B11 to B13, C11, C14 and C15 are plain removals of the workarounds. C13
  is settled already: FZ-c made the Privacy title a reference to the Settings row's word "Privacy" (FX-c records it,
  fixes nothing). FX-b also takes `session-form.tsx`'s "Until" value, which sets its own end alignment and in `en-XA`
  puts its two lines at the end edge under the label (FX-a's report 5.4). FX-a's A3 keeps a typed number's own order
  (moved to the start edge only).

#### FX-a. Layout fixes in the files identical in both apps

- **Goal.** A1 to A15 of `defects.md`, in that order (the ones that touch most screens first), in both copies alike:
  the notice puts its button under its words when they would get less than about 160 px (A1, A12), texts from a
  message take the app's direction and empty or number fields too (A2, A3), the row's status moves under the subtitle
  when the words would get less than half the row and the pill may take two lines (A4, A5), a one-line button's label
  stays inside it (A6), the chat list's date does not wrap (A7), `Avatar` gets `null` for a nameless person (A8), the
  scanner's placeholder fits (A9), the caps on `PageHeader`, `StatStrip`, `EmptyState`, `subtitleLines` and a sheet's
  title lift as A11 says, the reel's spinner stays away once the video played (A13; M4b's report, 4), sheets rest on
  whole pixels, `Notice` takes a `testID`, the nameless story's label and the trailing icon are fixed (A14), and "You"
  on a person's own reel fits (A15). A10 needs nothing.
- **Owns.** Both copies of the files `defects.md` names under A1 to A15 (all in `i18n/twins.json`;
  `node i18n/tools/check.mjs --twins` keeps them identical), and no file a B or C item names; additions to
  `i18n/en/shared/**`; `shared.food.servings`, deleted with `formatAmount` (both apps' `lib/food.ts:247`) and its
  tests; `docs/worldwide/english-changes/fx-a.json`.
- **Not.** The coach's and the client's own callers and workarounds (B11, B12, B13, C11, C14, C15): FX-b and FX-c do
  those on top of FX-a.
- **Checks.** The wave's. In `ar-XB` as well as `en-XA` for A2, A3 and A8; at 1280 for A14's sheets.
- **Push.** `git push origin worldwide-fx-a`.

#### FX-b. Layout fixes in the coach's files

- **Goal.** B1 to B14 of `defects.md` (B10 is withdrawn): the video's buttons on a row of their own (B1), a row's
  button under its words when the row is narrow (B2), the Requests title clear of its button (B3), no one-line cap on
  the week summary and Home's names to mark (B4), shortcuts that do not collide (B5), B6 and B14 looked at again after
  FX-a with a fix only where one is still needed, the nutrition fields on one line (B7), every placeholder of B8
  readable at 360 (shorter messages with a `max`, or a hint under the field), the emergency number on one line (B9),
  `Avatar` gets `null` from the coach's own callers (B11), the workarounds of B12 go back to the shared parts, and the
  wrappers of B13 give `Notice` their id. Also `coach.money.prices.ownSpoken`: the page passes the word "Free" as the
  price (`app/(app)/settings/prices.tsx`, about line 293), so the spoken label reads "Free a session"; give the message
  a code argument for a free price (FZ-b's report, 5).
- **Owns.** The coach files `defects.md` names under B1 to B14 and `prices.tsx` (`apps/coach/src/**`, none in
  `i18n/twins.json`); additions to `i18n/en/coach/**`; the coach's unused keys deleted with their functions and tests:
  `coach.money.owed.items` and `.since` (`lib/paid.ts`), `coach.programs.weeks` and `.daysPerWeek`
  (`lib/programs.ts`), `coach.records.plan.everyDay` and `.dayList.separator` (`lib/plans.ts`),
  `coach.start.plan.trialLeft` (`lib/access.ts`), `format.app.hours.closedEveryDay` (`hoursSummary`,
  `lib/hours.ts:123`); `docs/worldwide/english-changes/fx-b.json`.
- **Checks.** The wave's; B9 in `ar-XB`.
- **Push.** `git push origin worldwide-fx-b`.

#### FX-c. Layout fixes in the client's files

- **Goal.** C1 to C15 of `defects.md` (C7 is withdrawn): one signed argument for the water button (C1), every
  placeholder of C2 readable at 360, two lines for a trainer's specialty (C3), set headings that share a line (C4), the
  same day column on every row (C5), the macro fields on one line (C6), C8 and C9 looked at again after FX-a with a
  fix only where one is still needed, "Book" under the words of a free time when the row is narrow (C10), `Avatar`
  gets `null` from the client's own callers while `trainerName`, `displayName`, `trainerTitle` and `trainerLabel` keep
  the stand-in for the words (C11), the set fields take the app's direction (C12), the Privacy title fits the
  phone-style header (C13), the workaround of C14 goes back to the shared part, and the wrappers of C15 give `Notice`
  their id. Also: `client.progress.habits.lastWeek` ("Last 7 days") takes a `{days}` plural argument from
  `app/(app)/habits.tsx:423`, as the four spoken week messages do (FZ-c's review); and the ReminderPicker in
  `components/settings-parts.tsx` gives its Chips `testIDPrefix="reminder-"`, so `e2e/screens/client/settings.mjs:145`
  presses by test id and `node e2e/tools/presses.mjs --check` lists no fallback (M4b's report, 4; the conductor adds
  that check to `scripts/worldwide-gate.mjs` at the merge).
- **Owns.** The client files `defects.md` names under C1 to C15, `habits.tsx` and `settings-parts.tsx`
  (`apps/client/src/**`, none in `i18n/twins.json`), and `e2e/screens/client/settings.mjs`; additions to
  `i18n/en/client/**`; the three `format.app.weight.*` keys deleted with `weightLabel` (`lib/units.ts:179-189`) and its
  tests; `docs/worldwide/english-changes/fx-c.json`.
- **Checks.** The wave's; C1 and C12 in `ar-XB`.
- **Push.** `git push origin worldwide-fx-c`.

### Wave 4.3: FZ-lock

#### FZ-lock. Lock English

- **Goal.** Lock English (DESIGN 14).
- **Owns.** `i18n/en.lock.json` (written by `node i18n/tools/check.mjs --lock`), `i18n/en-changes.json` (an empty
  list), `i18n/groups.json` (groups of 300 to 800 messages made of whole catalogue files, the same groups for every
  language; a distinct English text counts in the group of its first occurrence), `apps/*/eslint.config.js` (the six
  `voltrix` rules at `error`), `docs/worldwide/ENGLISH-CHANGES.md` (every entry of
  `docs/worldwide/english-changes/*.json`, grouped by screen, for Ryan; an entry that a later package reversed shows
  the later English or is left out: the weekday X2 and X5 put in dates, which M4c's styles drop, the last entry of
  `m2b.json`, which M4c's midnight reverses, and the four of `m4b.json`, which explain the app-lock state and change
  no wording); `docs/worldwide/DECISIONS.md` (the wave 4.1 rule, "couldn’t" with the curly apostrophe in every
  message, beside the "e.g." rule of wave 4.2).
- **Checks.** `node i18n/tools/check.mjs` in its locked mode (notes required; unused keys as errors in `shared`,
  `coach`, `client`, `language`, `errors.app` and `format.app`, minus `dynamic` keys); `node i18n/tools/check.mjs
  --locale en`; `node i18n/tools/literals.mjs --check` with every count 0 in scope, except `i18n-ignore` lines with a
  reason; `npx expo lint` with no problem in both apps; `node scripts/worldwide-gate.mjs --train --strict`.
- **Push.** `git push origin worldwide-fz-lock`. The conductor then publishes `ENGLISH-CHANGES.md` as a private page
  for Ryan (DESIGN 16).

## Trains 5 to 8. Translation waves A to D (DESIGN 13)

Train 5 is wave A (10 languages), Train 6 wave B (20), Train 7 wave C (36), Train 8 wave D (32) (DESIGN 13.1). Each
wave runs the steps below in order; within a step the packages run in parallel, and the conductor merges after each
step (conductor steps 1 to 6). `<l>` is a language code, `g<n>` a group of `i18n/groups.json`; package ids join them
(`tr-zu-g3`). After the freeze, a change to English goes through `i18n/en-changes.json` only (DESIGN 14).

Every translation package reads DESIGN 1.2, 1.3, 1.9, 13, `i18n/glossary/<l>.json`, `i18n/style/<l>.md` and each
message's `note`, `fit` and `max`; uses the friendly "you", polite for `ja`, `ko` and `hi` (decision 15); keeps
brand names as they are; touches nothing outside its "Owns" cell (no code, no English, no other language); runs the
checks in its row rather than the whole gate, which the conductor runs after each step's merge; and hands over by rule
12. CI runs only `node i18n/tools/check.mjs --locale <l>` on these branches (DESIGN 12.4).

| Step | Package | Goal | Owns | Checks |
|---|---|---|---|---|
| 1 | `gl-<wave>-<n>`, up to five languages each | Glossary and style guide (DESIGN 13.2), with the language's constructions for named people and for names that would need an affix (DESIGN 1.9) | `i18n/glossary/<l>.json`, `i18n/style/<l>.md` for its languages | `node i18n/tools/check.mjs --glossary <l>`: every term of `glossary/en.json` has an entry; the style guide has every section DESIGN 13.2 lists |
| 2 | `tr-<l>-g<n>` | Translate the group's messages, `by: "mt"` | `i18n/tr/<l>/<the group's files>` | `node i18n/tools/check.mjs --locale <l> --group <n>`: no error |
| 3 | `rv-<l>-g<n>` | Review every message of the group against English and its note: meaning, grammar, tone, terms, gender-free constructions; edits nothing | `i18n/review/<l>/g<n>.json` (key, problem, suggestion, severity) | every message of the group read; the file parses |
| 4 | `tf-<l>-g<n>` | Apply accepted findings, record why any other is rejected, clear or record every warning; `by: "review"` | the group's files and the dispositions in `i18n/review/<l>/g<n>.json` | no error; every finding and warning has a disposition |
| 5 | `sr-<l>-<app>` | Look at every screen in the language: clipped or overflowing text, wrong glyphs, mixed directions, English left over, bad line breaks | `i18n/review/<l>/screens-<app>.json`, `i18n/review/<l>/layout-<app>.json` (problems that need code) | `node e2e/run.mjs sweep --app <app> --locale <l>` with the harness's fonts (DESIGN 12.1), at 360 px, and at three widths for a right-to-left language; every screen looked at |
| 6 | `sf-<l>` | Shorten or reword what the screenshot reviews found | `i18n/tr/<l>/**`, dispositions in `screens-*.json` | step 4's checks for the whole language |
| 6 | `cf-<wave>` | Fix the layout problems of the wave's `layout-*.json` in code, English unchanged | the code files the conductor names from those files | the extraction checks for the screens touched |
| 7 | `gt-<l>` | The gate: every check, every review read | `i18n/status/<l>.json` (`node i18n/tools/check.mjs --status <l> --write`) | the status fields of DESIGN 13.6 hold |

- Before step 2, the conductor gives each translator the group's files and the glossary; after step 2's merge it runs
  `node i18n/tools/build.mjs --memory` for the wave's languages, so every repeated English text carries one
  translation into step 3 (DESIGN 13.4).
- Right-to-left languages (`ps` and `ckb` in wave B; `ar`, `he`, `fa` and `ur` in wave D) can pass on the web; they
  stay hidden on phones until REL-3 (DESIGN 13.6). No language shows on phones before REL-3's on-device check page
  passes (Appendix B item 11).
- After step 7's merge: `node i18n/tools/build.mjs --site --store --native`, `node scripts/worldwide-gate.mjs --train
  --strict`, and a short report for Ryan as a private page: which languages passed, which stay hidden and why, with
  screenshots (DESIGN 16).
- Wave A only, after its gate: **KIT-A** (`node i18n/tools/kit.mjs`) makes the checking kits of DESIGN 13.5 in
  `i18n/kits/<l>/`: for the 10 South African languages other than English the short legal texts, the 8 health
  questions with their answer choices and every message with a `name` argument; and the whole app for `zu`, `af` and
  `xh`. It owns `i18n/kits/**` except returned CSVs; check: every kit opens and its CSV has every message of its scope.
  The conductor hands the kits to Ryan (Needs Ryan, item 2).
- When a checker's CSV comes back: **NI-<l>** commits it as `i18n/kits/<l>/returned-<date>.csv` and applies it with
  `by: "native"` (owns that file and `i18n/tr/<l>/**` for the kit's keys); `node i18n/tools/check.mjs --locale <l>`
  confirms that every `native` mark is backed by a committed CSV. Then `gt-<l>` runs again and sets `legalShort` to
  `summary` once that language's short legal texts are all `native`, and `healthNative` to true once its health
  questions are (DESIGN 8.2, 13.5).
- Before step 1 of Train 5 (the conductor, tooling): `peekPack()` reads the peeked language's whole bundle for its
  format pack (Train 2's Follow-ups in TRAINS.md, named FX-a until wave 4.2's step 1). Either `build.mjs` writes a
  small format-pack asset per language beside the peek bundle and `peekPack()` reads that, or `peek()` takes a
  `formats` opt-in that only `components/invite-sheet.tsx` passes; `tools/lib/app.mjs`, the loaders and both apps'
  `src/i18n/runtime.ts`, identical.
- Size: about 9 groups per language, so about 31 packages per language (9 translate, 9 review, 9 fix, 2 screenshot
  reviews, 1 screenshot fix, 1 gate): about 3,040 for the 98 languages, plus 21 glossary batches, 4 code fixers and
  KIT-A.

## Train 5. Translation wave A (DESIGN 13)

Starts from the commit that adds the TRAINS.md "## Train 5" entry, right after Train 4's publication (dc495bc: the
English locked, 4,463 messages in `i18n/en.lock.json`, six review groups in `i18n/groups.json`). The steps, roles,
owners and checks are those of "Trains 5 to 8" above. This section adds what wave A needs that the table does not say:
five tooling packages beside step 1 (M5d and M5e added while it ran), the two glossary packages of step 1, five
packages after step 2 (M5f, M5g, M5h and gl-a-3 from the translators' reports, M5i from two gate checks) and how the
packages of steps 2 to 7 are named and briefed.

Before its step 1, beside it: five M packages, M5a (the harness), M5b (the tools), M5c (the peek's format pack), M5d
(the format packs of wave A, added from gl-a-2's report while step 1 ran) and M5e (relative times and the Sotho-Tswana
date order, from M5d's report), run from Train 5's base (M5d from the commit that adds its heading, M5e from the one
that merges M5d) beside gl-a-1 and gl-a-2 and are merged with them before step 2 (the harness, the tools and the apps'
runtime are the conductor's, lent for these items, as M2c says). Their items come from Train 4's "Follow-ups" in
TRAINS.md, the "Before step 1 of Train 5" bullet above and the glossary reports. None of the seven packages shares a
file with another (M5e takes M5d's files after M5d has merged); `i18n/tests/**` takes new test files only.

#### M5a. Before step 1: the harness

Starts from the Train 5 base (the commit that adds the TRAINS.md "## Train 5" entry) beside M5b, M5c, gl-a-1 and
gl-a-2; merged by the conductor before step 2.

- **Goal.** Five harness items of Train 4's Follow-ups, so the translation trains' sweeps and English diffs run
  without a hand on them: (1) `e2e/lib/english.mjs` stops at the first "Target page, context or browser has been
  closed" error, says so, and lists the screens still to run (it hit four runs in Train 4; each time the shard was run
  again by hand); (2) `english --base` makes the base build under a lock, so two shards of one app started within a
  minute with an empty `e2e/.cache` no longer break each other's export (FX-c's report 4 and 5.6); (3) `removeDead()`
  reads the process id in a leftover `<dir>.pid.<id>.gone` marker and removes the marker when that process is gone, or
  at least names the file in the log (M4b's second review); (4) the coach booking form's clash check can fail under
  load and the harness records "Couldn’t check for clashes" (`calendar-book-repeat-from`): the state waits for the
  check's answer, or `english.mjs` records a text DIFF once more before reporting it, as it does for pixels, whichever
  is sound (wave 4.2's runs did not hit it; nothing settled it); (5) three harness states the tests lack, as one
  fixture step: a client with a free price of their own on the coach's Prices page (`coach.money.prices.ownSpoken`'s
  `free` branch, covered by `money-words.test.ts` alone), an invite card and a check-in reply from a person with no
  name (C11), and a trainer with an Arabic name replying to a check-in (FX-a's report 5.8: the `<T>` case its fix
  round settled, covered by `tests/text-direction.test.ts` alone).
- **Read.** TRAINS.md Train 4 "Follow-ups" of waves 4.0, 4.1 and 4.2 (steps 1 and 2): every bullet that names the
  harness or Train 5; `docs/worldwide/reports/fx-a.md` 5.8, `fx-b.md` 4.4, `fx-c.md` 4, 5.6 and 5.7, `m4b.md`; the
  header of `e2e/run.mjs` and DESIGN 12.1 (the harness); `e2e/lib/english.mjs`, `export.mjs`, `record.mjs`,
  `suites/sweep.mjs`, the fixtures and screens of the states it adds.
- **Owns.** `e2e/**` (`run.mjs`, `lib/**`, `suites/**`, `checks/**`, `fake/**`, `fixtures/**`, `screens/**`,
  `tools/**`, `tests/**`, and a new `e2e/README.md` if it writes one) except `e2e/known.json` (the conductor's),
  `e2e/snapshots/**` (the conductor writes the new states' snapshots with `english --write` at the merge, so the
  report lists each new state's screen ids), `e2e/fonts/**` and `e2e/package.json`. No app code, no catalogue, no
  English (`check.mjs` and `provenance.mjs --base <base>` report no English change).
- **Checks.** `node --test 'e2e/tests/*.test.mjs'`; `node e2e/run.mjs sweep --app <app> --screens <the new states>` in
  `en`, `en-XA` and `ar-XB` at 360, 390 and 1280 px; `node e2e/run.mjs english --base <base> --app coach` and `--app
  client`, as two shards each (Notes for Train 4): every screen the same, the new states "new", nothing else; a test
  each for the two stopping behaviours (a closed browser mid-run; two base exports started together); `node
  i18n/tools/check.mjs`; `node i18n/tools/provenance.mjs --base <base> --files "i18n/en/*/*.json"`: 0 texts; `node
  i18n/tools/literals.mjs --check`; `node scripts/worldwide-gate.mjs --train --strict --workers 2`.

#### M5b. Before step 1: the tools

Starts from the Train 5 base beside M5a, M5c, gl-a-1 and gl-a-2; merged by the conductor before step 2.

- **Goal.** (1) `node i18n/tools/check.mjs --glossary <code>` also checks the language's style guide,
  `i18n/style/<code>.md`: it exists and carries the nine headings below, each with text under it, an error otherwise
  (the glossary packages write to this list; `--glossary en` needs no style guide). (2) `i18n/tools/provenance.mjs`
  compares a text's resolved English, its `{@key}` references replaced, with the base's resolved English before it
  counts the text as added or changed, so a text that only gained a reference is "found" (three FZ-a texts had to be
  listed in `w41.json`; wave 4.1's Follow-ups). (3) a new `i18n/tests/fixtures/cldr/README.md` says that
  `record-golden.mjs` can no longer run and that `append-golden.mjs`, in the same folder, adds vectors to
  `golden.json` (M4c; wave 4.1's Follow-ups). (4) `i18n/README.md`'s checks table says what `--glossary` checks now.
- **The nine headings of a style guide** (DESIGN 13.2), `##` lines in this order and wording: "## You" (the form of
  "you": friendly, polite for `ja`, `ko` and `hi`, decision 15); "## Buttons and sentences without a gendered you";
  "## A named person as the subject" (the gender-free constructions for a named person as the subject of a verb or
  adjective); "## Names that need an affix, a case ending or a possessive" (DESIGN 1.9); "## Month and year in a
  sentence" (which date style a month and year take inside a sentence, DESIGN 4.3); "## Capitals in titles and
  buttons"; "## Quotation marks and punctuation" (the marks the glossary's `quotes` repeats); "## Loanwords"; "##
  Tone".
- **Read.** DESIGN 13.2, 13.3 and 14; `i18n/README.md` (the checks table, the glossary formats);
  `i18n/tools/lib/checks.mjs` (`checkGlossaryRun()`), `lib/glossary.mjs`, `lib/check-main.mjs`,
  `i18n/tools/provenance.mjs`; TRAINS.md "Follow-ups (Train 4, wave 4.1)"; `docs/worldwide/reports/fz-a.md` (the three
  texts) and `m4c.md`.
- **Owns.** `i18n/tools/provenance.mjs`, `i18n/tools/lib/checks.mjs`, `lib/glossary.mjs`, `lib/check-main.mjs`,
  `i18n/README.md`, `i18n/tests/**` (new test files, and the new `tests/fixtures/cldr/README.md`). Not `build.mjs`,
  `lib/build-main.mjs`, `lib/app.mjs` or `lib/targets/**` (M5c's); no catalogue, no glossary or style guide (the
  glossary packages'), no English.
- **Checks.** `node --test 'i18n/tests/*.test.mjs'` (a test of the style-guide check with a planted guide, one of the
  resolved-English comparison with a planted `{@key}` reference); `node i18n/tools/check.mjs` (locked: 4,463 messages,
  0 errors); `--glossary en` passes; `--glossary af` reports "no glossary" and the missing style guide; `node
  i18n/tools/provenance.mjs --base <base> --files "i18n/en/*/*.json"`: 0 texts; `node i18n/tools/literals.mjs
  --check`; `node scripts/worldwide-gate.mjs --train --strict --workers 2`.

#### M5c. Before step 1: the peek's format pack

Starts from the Train 5 base beside M5a, M5b, gl-a-1 and gl-a-2; merged by the conductor before step 2.

- **Goal.** `peekPack()` (both apps' `src/i18n/runtime.ts:343`, identical) no longer reads the peeked language's whole
  bundle for its format pack. Either `build.mjs` writes a small format-pack asset per language beside the peek bundle
  and `peekPack()` reads that, or `peek()` takes a `formats` opt-in that only coach `components/invite-sheet.tsx`
  passes (TRAINS.md Train 2 "Follow-ups", M2c's review). Take the first unless it costs more than it saves, and say
  why in the report.
- **Read.** TRAINS.md Train 2 "Follow-ups" (the `peekPack()` bullet) and "Differences from DESIGN.md, kept" (the M2c
  bullet); DESIGN 1.5 and 1.12 ("Loading per language": the peek); both apps' `src/i18n/runtime.ts`, the generated
  `src/i18n/generated/loaders*.ts` (written by `i18n/tools/lib/app.mjs`), `lib/build-main.mjs`, `lib/targets/**`;
  coach `components/invite-sheet.tsx`; `i18n/twins.json`; the runtime tests `apps/*/tests/language-runtime.test.ts`,
  `language-loader.test.ts` and coach `tests/whatsapp-peek.test.ts`.
- **Owns.** `i18n/tools/build.mjs`, `i18n/tools/lib/build-main.mjs`, `lib/app.mjs`, `lib/targets/**`, both apps'
  `src/i18n/runtime.ts` (a twin: identical in both apps; the generated loaders follow from `lib/app.mjs`), coach
  `src/components/invite-sheet.tsx` (the opt-in path only), both apps' `tests/language-runtime.test.ts`,
  `tests/language-loader.test.ts` and coach `tests/whatsapp-peek.test.ts`, new files under `i18n/tests/`. Not
  `checks.mjs`, `glossary.mjs` or `provenance.mjs` (M5b's), not `i18n/README.md` (M5b's: the rows on
  `apps/<app>/src/i18n/generated/` that a new asset needs, and DESIGN 1.5's, go in the report for the conductor); no
  English.
- **Checks.** `npx tsc --noEmit`, `npx expo lint` and `npm test` in both apps; `npm run i18n` in both apps and `node
  i18n/tools/check.mjs` (generated files match; `--twins` 153 listed, 0 differ); `node i18n/tools/build.mjs --check`;
  `node --test 'i18n/tests/*.test.mjs'`; `node e2e/run.mjs sweep --app coach --screens <the invite sheet's screens>`
  in `en`, `en-XA` and `ar-XB`; `node e2e/run.mjs english --base <base> --app coach` and `--app client` (two shards
  each): every screen the same; `node scripts/worldwide-gate.mjs --train --strict --workers 2`.

#### M5d. Beside step 1: the format packs of wave A

Added on 28 December 2026 while step 1 ran, from gl-a-2's report 5.2 and gl-a-1's report 6.2 and 6.3. Starts from the
`worldwide-merge-5` commit that adds this heading, beside the five packages of step 1; merged with them before step 2.

- **Goal.** The ten wave-A format packs (`i18n/data/cldr/<l>.json`) show no English where the language has a word of
  its own that `tools/cldr.mjs` can ask the translators for. Today a language with CLDR data of its own (`nso`, `tn`,
  `st`, `zu`, `xh`, `af`, `ts`) keeps root's English in fields that the `formatsFrom` branch of `languageRecord()`
  would turn into gaps: the "or" of lists ("{0} or {1}" in `nso`, `tn`, `st`, `zu` and `xh`), relative-time patterns
  inherited from root ("+{0} min", "-{0} h", "+{0} d") and narrow weekdays that are root's English letters M T W T F S
  S (`tn`, `st`; `nso`'s M B R N H M L and `zu`'s M B T S H M S are the languages' own). "AM" and "PM" stay as the
  tool's comment says. (1) In the own-data branch, treat a field equal to root's as the `formatsFrom` branch does: a
  `word` becomes a gap (`format.cldr`), `lists.or.*` equal to root become the `lists.orWord` gap, and a set of narrow
  weekdays all seven equal to root's counts as inherited (a gap each; the two-letter test hides them today, and one
  letter alone proves nothing: `zu`'s Sunday is root's S too); a `wordPattern` or `format` equal to root stays root's.
  Say which rule you took and why. (2) Relative-time patterns: `i18n/core/format/index.ts` `relativeUnit()` reads
  `relative.<unit>.<future|past>.<plural>` and shows root's "+{0} min" in `nso`, `tn` and `st`; `en/format/cldr.json`
  has no English for those paths, so making them gaps would add English messages, which the lock forbids a package:
  leave those fields as they are and list, in the report for the conductor, the paths, the English pack's patterns
  ("in {0} min.", "{0} min. ago" and the hour and day ones) and which wave-A languages show root's; the conductor adds
  the English through the lock's procedure at the merge if they are to become gaps. (3) Patterns that are the
  language's own CLDR data (`nso` `monthYear` "y MMMM", `dayMonthYear` "y MMMM d") stay: CLDR's Sepedi contributors
  wrote them; say so, so the style guide's "either order" sentence stands. (4) Regenerate the packs and
  `data/coverage.json` with `node i18n/tools/cldr.mjs`; `en/format/cldr.json` must not change (a new gap path with no
  English message is item 2's case). (5) The rules are general, so other languages' packs may change where the same
  rule applies: report the per-language gap counts before and after for every language that changes.
- **Read.** DESIGN 3 "Where CLDR is thin" (`formatsFrom`, gaps), 4.2 and 4.3; `i18n/tools/cldr.mjs`
  (`languageRecord()`, `makePack()`, the header comment); `i18n/core/format/pack.ts` and the readers of `relative`,
  `lists`, `days` and `periods`; `i18n/data/coverage.json`; `i18n/en/format/cldr.json`;
  `docs/worldwide/reports/gl-a-2.md` 5.2 and `gl-a-1.md` 6.2 and 6.3 (on the branches `worldwide-gl-a-2` and
  `worldwide-gl-a-1` until step 1 merges: `git fetch origin worldwide-gl-a-2` and `git show
  FETCH_HEAD:docs/worldwide/reports/gl-a-2.md`); `i18n/tests/fixtures/cldr/` (`append-golden.mjs` adds vectors;
  `record-golden.mjs` no longer runs).
- **Owns.** `i18n/tools/cldr.mjs`, `i18n/data/cldr/*.json`, `i18n/data/coverage.json` (and
  `data/plural-categories.json`, `data/plurals.ts`, `data/regions.json`, `data/zones.json` only if regeneration
  changes them, which it should not), new files under `i18n/tests/`, DESIGN 3's "Where CLDR is thin" bullets. Not
  `i18n/en/**` (the lock), not `i18n/tools/lib/**` (M5b's and M5c's), not `i18n/README.md` (M5b's: the lines it needs
  go in the report), no glossary or style guide, no app code.
- **Checks.** `node i18n/tools/cldr.mjs --check`; `node --test 'i18n/tests/*.test.mjs'` (a test per new rule, with a
  planted language through `--out` and `--locales`); `node i18n/tools/check.mjs` (locked, 0 errors) and `git diff
  --exit-code -- i18n/en` (no English change); `node i18n/tools/check.mjs --locale <l>` for the ten languages (the
  `missing` count rises by the new gaps: list the counts); `node i18n/tools/provenance.mjs --base <base> --files
  "i18n/en/*/*.json"`: 0 texts; `node i18n/tools/build.mjs --check`; `npm run i18n` and `npm test` in both apps (the
  packs ship in the bundles); `node scripts/worldwide-gate.mjs --strict --workers 2` (the package gate; the train
  gate, sweeps and English diffs are the conductor's at the merge).

#### M5e. After M5d: relative times and the Sotho-Tswana date order

Added on 28 December 2026 from M5d's report 3.1 and 3.2. Starts from the `worldwide-merge-5` commit that merges M5d,
and is merged with step 1 before step 2: its new gaps are in `format/cldr.json`, group g5's.

- **Goal.** (1) Relative times in a language whose pack carries root's patterns ("+{0} min", "-{0} h", "+{0} d": eight
  wave-A languages, `xh`, `nso`, `tn`, `st`, `ts`, `ss`, `ve` and `nr`, and nine of wave B) become gaps the
  translators fill. In `tools/cldr.mjs` a `relative.<minute|hour|day>.<future|past>.<category>` field that is root's,
  in either branch of `languageRecord()`, becomes a `format.cldr` gap for every plural category of the language
  (`data/plural-categories.json`), with the English pack's text of that category, or its `other` where English has no
  such category; a language with patterns of its own (`af`, `zu`) keeps them. (2) `en/format/cldr.json`, the gap
  catalogue, gains those English messages. The lock (DESIGN 14): each new key gets an entry in `i18n/en-changes.json`
  (key, old hash null, new hash, reason, date), so `check.mjs` passes locked; the conductor lends that file and the
  regenerated `en/format/cldr.json` for exactly these keys, and nothing else under `i18n/en/**` changes. English
  readers see no change (their pack has its own patterns), so ENGLISH-CHANGES.md gets no row; the conductor notes that
  in TRAINS.md. (3) `nso`, `tn` and `st` show the year first ("2026 Oktobore", "2026 Oktobore 9") because their four
  standard date formats, `monthYear` and `dayMonthYear` equal root's (M5d's report 3.2). Give them `"formatsFrom":
  "en-ZA"` in `i18n/locales.json` (lent for those three entries), so the `formatsFrom` branch takes en-ZA's patterns
  ("MMMM y", "d MMMM y") where their own data equals root's, while their own month and day names stay; report every
  field that changes for the three, number symbols included (DESIGN 4.4 says what South African numbers look like; if
  `formatsFrom` moves them the wrong way, choose a narrower mechanism and say so). (4) `data/coverage.json`: the test
  that marks a root pattern looks for two letters together and so misses "+{0} h" and "+{0} d" (M5d's report 3.1);
  count a root-equal `wordPattern` with one letter too. (5) The header comment of `i18n/tests/format-thin.test.mjs`
  still says `rw`'s narrow weekdays are root's and not gaps; since M5d they are gaps. (6) Regenerate the packs;
  `data/plurals.ts`, `regions.json` and `zones.json` must not change; report the per-language gap counts before and
  after, and the `missing` count of `check.mjs --locale <l>` for the ten wave-A languages.
- **Read.** `docs/worldwide/reports/m5d.md` 1 to 3; DESIGN 3 "Where CLDR is thin", 4.3, 4.4 and 14;
  `i18n/tools/cldr.mjs` (`kindOf()`, `languageRecord()`, `gapCatalogue()`, M5d's rules); `i18n/core/format/index.ts`
  `relativeUnit()` and `relative()`; `i18n/tools/lib/checks.mjs` near line 478 (the lock's added-key rule);
  `i18n/data/plural-categories.json`; both apps' `tests/format-locales.test.ts` (which languages they compare with
  Node's Intl); the nso, tn and st style guides' "Month and year in a sentence" (their "either order" sentences are
  the conductor's edit at the merge).
- **Owns.** `i18n/tools/cldr.mjs`, `i18n/data/cldr/*.json`, `i18n/data/coverage.json`, `i18n/en/format/cldr.json`
  (regenerated: new keys only), `i18n/en-changes.json` (the new keys' entries only), `i18n/locales.json` (the
  `formatsFrom` of `nso`, `tn` and `st` only), `i18n/tests/format-thin.test.mjs` (its header comment), both apps'
  `tests/format-locales.test.ts` (only where the three languages' expectations change), new files under `i18n/tests/`,
  DESIGN 3's "Where CLDR is thin" bullets. Not the glossaries or style guides, not `i18n/tools/lib/**`, not
  `i18n/README.md` (lines for it go in the report), no other app code.
- **Checks.** `node i18n/tools/cldr.mjs --check`; `node --test 'i18n/tests/*.test.mjs'` (a test for the new rule with
  a planted language, and one that `en/format/cldr.json`'s keys are exactly the gap catalogue's); `node
  i18n/tools/check.mjs` locked, 0 errors (the added keys covered by `en-changes.json`); `git diff --stat <base> --
  i18n/en` lists `format/cldr.json` alone; `node i18n/tools/check.mjs --locale <l>` for the ten languages; `node
  i18n/tools/provenance.mjs --base <base> --files "i18n/en/*/*.json"` lists exactly the added keys (say how many, no
  changed text); `node i18n/tools/build.mjs --site --store --native --check`; `npm run i18n` and `npm test` in both apps; `node
  scripts/worldwide-gate.mjs --strict --workers 2`.

#### gl-a-1. Glossary and style guide: `zu`, `xh`, `ss`, `nr`, `ts`

Step 1 of wave A (the table above). Starts from the Train 5 base (the commit that adds the TRAINS.md "## Train 5"
entry) beside gl-a-2, M5a, M5b and M5c; merged by the conductor before step 2.

- **Goal.** For each of its five languages, `i18n/glossary/<l>.json` and `i18n/style/<l>.md` (DESIGN 13.2; the formats
  in `i18n/README.md`): an entry for each of the 164 terms of `i18n/glossary/en.json`, with `term`, `forms` where the
  language inflects (noun-class plurals and concords, the locative where a term names a place) and a `note` where the
  use needs saying; the `same` list of the words kept identical to English on purpose, and only those ("OK", an
  abbreviation the language uses as it is); `quotes`, the marks the style guide uses. The style guide answers the nine
  headings of M5b, in that order and wording, for the language, with the examples a translator will reach for. The
  names of `en.json` stay as they are.
- **Read.** DESIGN 1.9, 4.3, 13.2 and 13.3 (what the checks will test on the translations: a term and its forms by
  stem, letters outside the script, `same`, punctuation against the style guide); decisions 12 and 15;
  `i18n/glossary/en.json`, every `definition`, `shows` and `differs`; `docs/worldwide/reports/fz-g.md`;
  `docs/worldwide/inventory/coach-texts.md` "Names that stay as they are" (`:756`); the language's record in
  `i18n/locales.json`.
- **Owns.** The ten files of its five languages, nothing else: no code, no English, no translation under `i18n/tr/`,
  no other language's files.
- **Checks.** `node i18n/tools/check.mjs --glossary <l>` for each of the five: no error (every term has an entry; once
  M5b has merged, the nine headings too); each JSON parses with no key twice; each style guide has the nine `##`
  headings in order, each with text under it.
- **Quality.** Terms as a professional translator would choose them for a fitness app for the general public: the
  everyday word over an academic coinage, the forms speakers use, one term for one thing throughout; where the
  language has no settled word, the `note` says so and the loanword follows the style guide's policy. The languages of
  one family share roots: keep them consistent where the languages agree and say in the `note` where they differ on
  purpose. The report lists, per language, the terms whose choice was hard and why.

#### gl-a-2. Glossary and style guide: `nso`, `tn`, `st`, `af`, `ve`

Step 1 of wave A (the table above). Starts from the Train 5 base (the commit that adds the TRAINS.md "## Train 5"
entry) beside gl-a-1, M5a, M5b and M5c; merged by the conductor before step 2.

- **Goal.** For each of its five languages, `i18n/glossary/<l>.json` and `i18n/style/<l>.md` (DESIGN 13.2; the formats
  in `i18n/README.md`): an entry for each of the 164 terms of `i18n/glossary/en.json`, with `term`, `forms` where the
  language inflects (noun-class plurals and concords, the locative where a term names a place) and a `note` where the
  use needs saying; the `same` list of the words kept identical to English on purpose, and only those ("OK", an
  abbreviation the language uses as it is); `quotes`, the marks the style guide uses. The style guide answers the nine
  headings of M5b, in that order and wording, for the language, with the examples a translator will reach for. The
  names of `en.json` stay as they are.
- **Read.** DESIGN 1.9, 4.3, 13.2 and 13.3 (what the checks will test on the translations: a term and its forms by
  stem, letters outside the script, `same`, punctuation against the style guide); decisions 12 and 15;
  `i18n/glossary/en.json`, every `definition`, `shows` and `differs`; `docs/worldwide/reports/fz-g.md`;
  `docs/worldwide/inventory/coach-texts.md` "Names that stay as they are" (`:756`); the language's record in
  `i18n/locales.json`.
- **Owns.** The ten files of its five languages, nothing else: no code, no English, no translation under `i18n/tr/`,
  no other language's files.
- **Checks.** `node i18n/tools/check.mjs --glossary <l>` for each of the five: no error (every term has an entry; once
  M5b has merged, the nine headings too); each JSON parses with no key twice; each style guide has the nine `##`
  headings in order, each with text under it.
- **Quality.** Terms as a professional translator would choose them for a fitness app for the general public: the
  everyday word over an academic coinage, the forms speakers use, one term for one thing throughout; where the
  language has no settled word, the `note` says so and the loanword follows the style guide's policy. The languages of
  one family share roots: keep them consistent where the languages agree and say in the `note` where they differ on
  purpose. The report lists, per language, the terms whose choice was hard and why.

#### M5f. After step 2's first round: the glossary check and kept names

Added on 29 December 2026 from the step-2 reports of `af`, `zu` and `xh` (tr-af-g1, tr-af-g4, tr-zu-g1, tr-xh-g4).
Starts from the `worldwide-merge-5` commit that adds this heading, with the first round (18 packages) merged, and is
merged with step 2 before step 3, beside M5g and `tx-zu`.

- **Goal.** (1) `missingTerms()` in `i18n/tools/lib/glossary.mjs` reads a kept name as the English term inside it:
  "Health Connect" counts as the term `connect`, so every translation that keeps the name gets a false glossary
  warning, in every language. Before the match, take out of the English text and of the translation every phrase of
  the language glossary's `same` list (whole words, case ignored, a no-break space as a space), so a term inside a
  kept name no longer counts and a kept name in the translation is not mistaken for a term. (2)
  `punctuationProblems()` in `lib/checks.mjs` counts `›` and `‹` as quotation marks (`QUOTE_RE`), so a path such as
  "Settings › Notifications" warns in every language whose `quotes` are other marks. A `›` or `‹` that the English
  text also holds is a path sign, not a quotation mark; one the English lacks still counts. (3) Tests for both rules
  (a planted glossary with `same`, planted texts), beside the existing ones. (4) Report the warning counts of `node
  i18n/tools/check.mjs --locale <l>` for `af`, `zu` and `xh`, by code, before and after. (Amended 29 December 2026 at
  the merge, from the package's report: as built, the check reads the kept names of `glossary/en.json` (`names` and
  the brand names) together with the language's `same` list, and only a kept phrase longer than the term, with the
  term inside it, hides that term. Taking out every `same` phrase, as first written, cleared no "Health Connect"
  warning, since that name is in `names` and in no `same` list, and added glossary warnings, because words such as
  story, reel and like are both `same` words and terms. DESIGN 13.3 and `i18n/README.md` describe the rule as built.)
- **Read.** DESIGN 13.3 (the stem match, punctuation); `i18n/tools/lib/glossary.mjs` (`hasWord()`, `stems()`,
  `missingTerms()`, the glossary shapes in its header); `i18n/tools/lib/checks.mjs` near `QUOTE_RE` and
  `punctuationProblems()`; the i18n tests that cover them; `docs/worldwide/reports/tr-af-g4.md` and `tr-xh-g4.md`
  ("For the conductor").
- **Owns.** `i18n/tools/lib/glossary.mjs`, `i18n/tools/lib/checks.mjs` (the punctuation check only), the i18n tests of
  both, a sentence in DESIGN 13.3 if the rule needs one, a line in `i18n/README.md` if it describes the match. Not
  `cldr.mjs` or the data, not the glossaries or style guides (gl-a-3), not `i18n/tr/**`, not `i18n/core/**` (M5g).
- **Checks.** `node --test 'i18n/tests/*.test.mjs'`; `node i18n/tools/check.mjs` locked: no error but the two isiZulu
  `max` errors of the base (`coach.calendar.form.price.theirs` and `.usual`, which `tx-zu` fixes beside this package);
  `node i18n/tools/check.mjs --locale <l>` for `af`, `zu` and `xh`: the same errors only, fewer warnings; `--glossary
  <l>` for the ten languages: 0 errors; `--locale en`: 0 errors, 0 warnings.

#### M5g. After step 2's first round: month names alone and the week ranges

Added on 29 December 2026 from tr-zu-g2, tr-zu-g3, tr-zu-g5, tr-xh-g2, tr-xh-g3 and tr-xh-g5. Starts from the
`worldwide-merge-5` commit that adds this heading and is merged with step 2 before step 3, beside M5f and `tx-zu`.

- **Goal.** Four messages show a week inside one month from a day number and a date, `{firstDay, number}–{last, date,
  dayMonth}` ("16–22 November"): `coach.calendar.tab.week` (shapes `month` and `monthYear`),
  `client.trainers.week.range` (shape `month`), `coach.money.earnings.weekRange` and `earnings.emptyWeek` (`month`
  `same`). A language that writes the month first (`zu`, `xh`, `ss`, `nr`; `ja`, `zh`, `ko`, `hu` and others later)
  cannot write "Novemba 16–22" from those arguments and falls back to "16 kuya ku-Nov 22". (1) Two named date styles
  in the format core: `month`, the month's name alone (stand-alone wide: "November", "Novemba", "ноябрь"), and
  `monthShort` (stand-alone abbreviated: "Nov"), read from the packs' `months.standalone.*` with the format names
  where a pack has none (as `pack.ts` already falls back); in `i18n/core/format/index.ts`, `message.ts` and
  `types.ts`, DESIGN 1.3's styles row and 4.3's skeleton table (`LLLL`, `LLL`), and wherever the tools list the
  styles. (2) A `lastDay` number argument on `tab.week` and `week.range` and a `toDay` number argument on the two
  Earnings messages (the week's last day's number), and the English texts rewritten so that they render exactly as
  today: `{firstDay, number}–{lastDay, number} {last, date, month}` ("16–22 November"), the `monthYear` shape with
  `{year}` after it, `{firstDay, number}–{lastDay, number} {last, date, monthShort}` ("12–18 Oct"), `{fromDay, number}
  – {toDay, number} {to, date, monthShort}` ("5 – 11 Oct") and "Nothing earned in" the same. The notes name the new
  arguments and the month-first use ("Novemba 16–22"). The lock (DESIGN 14): an `i18n/en-changes.json` entry per key
  (the reason: the arguments; English readers see no change) and a `docs/worldwide/english-changes/m5g.json` file
  listing the four keys with the kind `checks.mjs` gives a text whose rendering is unchanged; no ENGLISH-CHANGES.md
  row (the conductor notes that, as for M5e). (3) The apps pass the new arguments: coach
  `src/app/(app)/(tabs)/calendar.tsx` (`lastDay: last.getDate()`), coach `src/app/(app)/earnings.tsx` `weekArgs()`
  (`toDay`), client `src/lib/trainer-week.ts` `rangeWords()` (`lastDay`), with their tests. (4) The twelve
  translations of those keys in `af`, `zu` and `xh` go stale by hash: leave them to step 4's `tf` packages, and say in
  the report how a month-first language writes each. (5) Report the rendering of every English shape before and after
  (identical), and the two styles' output for `zu`, `xh`, `ru` and `pl` (where stand-alone and format month names
  differ).
- **Read.** DESIGN 1.3, 1.7, 1.9, 4.3 and 14; `i18n/core/format/index.ts` (the style table), `pack.ts` (the
  `months.standalone` fallback), `message.ts` (the style list), `types.ts`; `i18n/tools/lib/checks.mjs` (the argument
  rules near line 213, the lock's changed-key rule, `CHANGE_KINDS` and the english-changes shape); M5e's entries in
  `i18n/en-changes.json` and `docs/worldwide/english-changes/m5e.json` as the pattern; the three app files above;
  `docs/worldwide/reports/tr-zu-g2.md`, `tr-xh-g3.md` and `tr-xh-g5.md` ("For the conductor").
- **Owns.** `i18n/core/**` and its tests; the four keys named above in `i18n/en/coach/calendar.json`,
  `i18n/en/client/trainers.json` and `i18n/en/coach/money.json` (their `text`, `note` and `args` only);
  `i18n/en-changes.json` (their entries) and the new `docs/worldwide/english-changes/m5g.json`; DESIGN 1.3 and 4.3
  rows; coach `src/app/(app)/(tabs)/calendar.tsx` and `src/app/(app)/earnings.tsx`, client `src/lib/trainer-week.ts`
  and their tests; a line in `i18n/README.md` if it lists the styles. Not `i18n/tools/lib/glossary.mjs` or the
  punctuation check (M5f), not `cldr.mjs` or `i18n/data/**` (the packs already carry the stand-alone months), not
  `i18n/tr/**`, no other English key.
- **Checks.** `node --test 'i18n/tests/*.test.mjs'`; `npm run i18n` and `npm test` in both apps; `node
  i18n/tools/check.mjs` locked: no error but the two isiZulu `max` errors of the base (`tx-zu` fixes them beside this
  package), the four changed keys covered by `en-changes.json`; `--locale en`: 0 errors, 0 warnings; `node
  i18n/tools/provenance.mjs --base <base> --files "i18n/en/*/*.json"`: exactly the four keys, each listed in
  `m5g.json`; `node i18n/tools/build.mjs --site --store --native --check`; `node e2e/run.mjs english --train --app
  <app>` for both apps as two shards each (Notes for Train 5): 0 DIFF, 0 new; `git diff --stat <base> -- i18n/en`
  lists the three files alone.

#### gl-a-3. After step 2: the words the translators asked for

Added on 29 December 2026. Starts from the `worldwide-merge-5` commit that merges step 2's last round (all sixty
`tr-<l>-g<n>` reports in `docs/worldwide/reports/`) and is merged with step 2 before step 3, so the reviewers read
settled glossaries.

- **Goal.** Each of the sixty step-2 reports ends with words the glossary or style guide should settle, words its six
  groups chose differently, and forms the stem match misses. (1) Read all sixty; per language, list the proposed
  terms, the words chosen differently across groups (app, password, time zone, undo, tap, turn on and off, badge,
  browser, minutes, loading, version, device, spam, bully, self-harm, kcal, the Verified badge, the rest timer and the
  rest) and the forms. (2) `i18n/glossary/en.json`: add the English terms the reports show the languages need, about
  ten to twenty, each with `word`, `forms`, `definition` and a `shows` list computed from the English messages
  (`hasWord()` over `i18n/en/**`), only where two or more languages ask for it or a language's groups disagreed. (3)
  Each of the ten glossaries gets an entry for every new term (the form the majority of that language's groups used,
  else the report's recommendation, with a `note` saying so), the root `forms` the reports list (`zu` and `xh`:
  `klayenti`, `seshoni`, `mqeqeshi` and the others; `af`: the parts of its separable verbs), and the `same` additions
  they ask for ("Health Connect", "Google Play", "s", "min", "m", "kg", "lb" and the like). (4) The style guides get
  the sentences the reports ask for (`af`: CLDR's short months and weekdays end in a point, "oor" is not "left"; `zu`
  and `xh`: an email address takes no prefix, the past-tense "you" and "he/she", store headings keep their capitals,
  counts with `#`; and the others), under the heading each belongs to; the nine headings stay (DESIGN 13.2). (5)
  Report, per language: terms, forms, `same` words and style lines added, and the warning counts of `node
  i18n/tools/check.mjs --locale <l>` by code before and after.
- **Read.** DESIGN 13.2 and 13.3; the glossary shapes in `i18n/tools/lib/glossary.mjs`'s header; the sixty reports
  (their closing sections); the ten glossaries and style guides; TRAINS.md "Step 2 merge (Train 5)".
- **Owns.** `i18n/glossary/*.json` (`en.json` included) and `i18n/style/*.md`. Not `i18n/tr/**`, not the tools, not
  the English messages.
- **Checks.** `node i18n/tools/check.mjs --glossary <l>` for the ten languages: 0 errors; `node i18n/tools/check.mjs`
  locked; `--locale <l>` for the ten: no new error, fewer warnings; each JSON parses with no key twice; `node --test
  'i18n/tests/*.test.mjs'`.

#### M5h. After step 2: the CLDR faults of wave A

Added on 29 December 2026 from the step-2 reports (tr-zu-g1, tr-zu-g2, tr-zu-g5, tr-st-g4, tr-st-g5, tr-xh-g2,
tr-xh-g5). Starts from the `worldwide-merge-5` commit that adds this heading, with the sixty packages merged, and is
merged with step 2 before step 3, beside M5g and gl-a-3.

- **Goal.** CLDR 48 holds a few plain faults in wave A's data that no translation can mend, because the fields are not
  gaps: (a) isiZulu `relative.day.past.other` ends in a full stop ("ezinsukwini ezingu-{0} ezedlule."), the only
  pattern of the 99 packs that does, so a sentence that holds it shows ".." or a stray stop; (b) Sesotho
  `months.format.abbr.m6` is "Jan" (June shows as January) and `.m9` is "Leo" for Loetse; (c) isiXhosa spells October
  "Okthobha" in `months.format.wide.m10` and "Okthoba" in `months.standalone.wide.m10` (the style guide writes
  "Okthobha"), and `days.format.abbr.tue` is "Lwesb" where the stand-alone form is "Bin". (1) A corrections file,
  `i18n/data/cldr/corrections.json`: `{ "<locale>": { "<pack path>": { "value", "was", "why" } } }`, that
  `tools/cldr.mjs` applies after reading CLDR and before writing a pack, and that `data/coverage.json` lists per
  field, so a regeneration keeps the corrections and `cldr.mjs --check` passes only when the packs equal CLDR 48 plus
  the corrections; a correction whose `was` no longer equals CLDR's value fails `--check` with a message naming it (a
  CLDR upgrade that mends the fault retires the correction). A `value` of `null` drops the field so that the usual
  fallback applies (a format form falling to the stand-alone one, `core/format/pack.ts`). (2) The corrections above,
  each with its `why`, decided on the merits: the isiZulu full stop goes; June in Sesotho takes an abbreviation of
  Phupjane that no other month uses (the package chooses and says why; m7 Phupu is "Upu"); "Leo" stays or changes with
  a reason; isiXhosa October takes the style guide's spelling in both forms; the Tuesday form drops or takes "Bin".
  Regenerate the packs (`node i18n/tools/cldr.mjs`): only the corrected fields and the coverage file change. The
  isiZulu short durations ("1 hora", "2 hr", "30 iminithi") and the bare past hour and minute labels are wording, not
  faults: they go to KIT-A, not to this file. (3) A DESIGN 4.2 bullet (what a correction is, when one is allowed: a
  plain fault in CLDR's data, never a preference; how it retires) and an `i18n/README.md` row for the file. (4) Tests:
  a planted correction applied with `--out`, a stale `was` failing `--check`, a `null` value dropping the field; the
  existing cldr tests still pass. (5) Report: the corrections and their reasons, the texts that showed the fault
  before and after (tr-zu-g1 names `shared.calendarLink.lastUsed`, `shared.notices.sentRecent` and
  `coach.records.invite.sentShared`), the checks.
- **Read.** DESIGN 1.8, 3 ("Where CLDR is thin"), 4.1, 4.2; `i18n/tools/cldr.mjs` (its header, the gap rules,
  `coverage.json`, `--check`); `i18n/core/format/pack.ts` (the fallbacks); `i18n/tests/cldr-*.test.mjs`; the reports
  tr-zu-g1, tr-zu-g2, tr-st-g4, tr-st-g5 and tr-xh-g5 ("For the conductor"); `i18n/style/xh.md` ("Okthobha") and
  `i18n/style/st.md`.
- **Owns.** `i18n/tools/cldr.mjs`, `i18n/data/cldr/corrections.json` (new), `i18n/data/cldr/*.json` and
  `i18n/data/coverage.json` as regenerated, the i18n tests of cldr, one DESIGN 4.2 bullet, one `i18n/README.md` row.
  Not `i18n/core/**` (M5g), not `i18n/tr/**`, not the glossaries or style guides (gl-a-3), not the English messages.
- **Checks.** `node i18n/tools/cldr.mjs --check`; `node --test --test-concurrency=2 'i18n/tests/*.test.mjs'` (both
  apps' `node_modules` linked); `node i18n/tools/build.mjs --site --store --native --check`; `node
  i18n/tools/check.mjs` locked: 0 errors; `--locale zu`, `--locale st`, `--locale xh`: 0 errors, no new warning; `npm
  run i18n` and `npm test` in both apps; `git diff --stat <base> -- i18n/data` shows only `cldr/zu.json`,
  `cldr/st.json`, `cldr/xh.json`, `coverage.json` and the new file.

#### M5i. After step 2: the invite page's Afrikaans and the language suite, with wave A listed

Added on 29 December 2026 from gl-a-3's fix round and M5h's "For the conductor": two gate checks fail on the step-2
merge (6de458d), `site-tests` and `suite-language`, because both were written for a tree in which no wave-A language
had translations. Starts from the `worldwide-merge-5` commit that adds this heading and is merged with step 2 before
step 3, beside M5g, M5h and gl-a-3.

- **Goal.** (1) The website. `site/src/i/l/af.json` is kept by hand until Afrikaans is visible on the web (DESIGN 9.2)
  and must equal what its seeded translations give, byte for byte (`site/tests/languages.test.mjs`, "today's Afrikaans
  and Arabic files"). Its `openNote` and `iosNote` quote the client app's labels through `{@key}` references, which
  step 2 translated ("Ek het ’n uitnodigingskode", "Tuis"), so the hand file takes the generated text: write it from
  `strings()` of `i18n/tools/lib/targets/site.mjs` for `af`; those two lines change and nothing else, the English and
  Arabic files do not change, and `npm test` in `site/` passes. (2) The language suite, `e2e/suites/language.mjs`. A
  harness build lists every language with a translation (`EXPO_PUBLIC_I18N_ALL` in `e2e/lib/export.mjs`), so Afrikaans
  is listed now and the client's "invite" case (a trainer's invite naming a language this build does not list,
  `/i/<code>?l=af`) fails with "Afrikaans is suggested in a build without it". The case takes a language the build
  does not list, found from the build's own list (`loaderLists()` in `i18n/tools/lib/sources.mjs` with `all`, as the
  export sets it: the first language of `i18n/locales.json` that is neither English, a pseudo-locale nor listed),
  never a fixed code; when every language is listed, the case is skipped with a line saying so. (3) The "Afrikaans
  listed" part of the same suite builds a worktree in `e2e/.cache/language-af` with test-only Afrikaans texts for
  `i18n/tr/af/language/*.json`. Those files are real now, so its cases (`afCases()`) run against the build the suite
  already serves, and the worktree, the test-only texts (`AF`) and `afCheckout()` go. The cases' expectations hold
  with the real translations ("Gebruik Voltrix in Afrikaans?" is `language.offer.question` in Afrikaans); where one
  does not, the case reads the expected text from the translation (`i18n/tr/af/**`), which this package does not
  change. The header comment says what the suite does now. (4) A test in `e2e/tests/` of the function that picks the
  unlisted language, with a planted list and with every language listed. (5) Report: the two failures as they read on
  the base, the changes, the checks, and whether DESIGN 9.2 or the e2e README still describe the test-only build (then
  the one sentence that changes).
- **Read.** DESIGN 9.2, 11, 12.1 and Appendix C; `i18n/tools/lib/targets/site.mjs`; `i18n/tools/lib/sources.mjs`;
  `e2e/lib/export.mjs`; `e2e/suites/language.mjs` and the gate's step 5 in `scripts/worldwide-gate.mjs`;
  `site/tests/languages.test.mjs`; `apps/client/src/i18n/storage.ts` (`inviteLanguage()`, `suggestions()`);
  `docs/worldwide/reports/m5h.md` and `gl-a-3.md` ("For the conductor").
- **Owns.** `site/src/i/l/af.json`, `e2e/suites/language.mjs`, one new test file in `e2e/tests/`, one sentence of
  DESIGN 9.2 and of `e2e/README.md` if either describes the test-only build. Not `i18n/**` (the translations, the
  tools, the data), not the apps, not the site's other files, not `e2e/known.json`, not the English messages.
- **Checks.** Before the change, both failures reproduced on the base (`npm test` in `site/`; `node e2e/run.mjs suite
  language --app client --locale en`). After it: `npm test` in `site/` (every test passes); `node e2e/run.mjs suite
  language --locale en --locale en-XA --locale ar-XB` for both apps (the gate's line, about three minutes); `node
  --test --test-concurrency=2 'e2e/tests/**/*.test.mjs'`; `node i18n/tools/build.mjs --site --store --native --check`;
  `node i18n/tools/check.mjs` locked: 0 errors; `node scripts/worldwide-gate.mjs --strict --workers 2` passes (it did
  not on the base); `git diff --stat <base>` shows only the owned files and the report.

### Steps 2 to 7 of wave A: how the packages are named and briefed

- Ids: `tr-<l>-g<n>`, `rv-<l>-g<n>` and `tf-<l>-g<n>` for the six groups of `i18n/groups.json` (g1 to g6; the estimate
  of nine groups above was made before FZ-lock set six), `sr-<l>-coach` and `sr-<l>-client`, `sf-<l>`, `cf-a`,
  `gt-<l>`, then KIT-A. Wave A: 60 translation, 60 review and 60 fix packages, 20 screenshot reviews, 10 screenshot
  fixes, one code fixer and 10 gates.
- Their spec is the row of the "Trains 5 to 8" table and the rules above it; the launcher's brief names the language,
  the group's files (from `i18n/groups.json`), the glossary and style guide, and the row's checks. No heading per
  package in this file. A translation package clears every check error (step 2); a fix package's report lists the
  warnings it cleared and the ones it recorded with a reason (step 4, DESIGN 13.4).
- Conductor steps: after step 2's merge, `node i18n/tools/build.mjs --memory --locale <l>` for each language (DESIGN
  13.4), `node i18n/tools/check.mjs --locale <l>` for each (the `tx-<l>` rule below), then, once M5f, M5g, M5h, M5i,
  gl-a-3 and every `tx-<l>` have merged, the strict gate; after every other step's merge, the strict gate and `node
  i18n/tools/check.mjs --locale <l>` for each language.
- `tx-<l>`: the group check of step 2 resolves a `{@key}` reference to a group not yet translated as English, so a
  `max` error can appear only when every group is in (`zu`: `format.app.money.free` as "Mahhala" put two
  `coach.calendar.form.price` lines over their `max`). At step 2's merge the conductor runs `node i18n/tools/check.mjs
  --locale <l>` for each language, and a `tx-<l>` package fixes exactly the keys that err (owns the files that hold
  them, `by: "mt"`); check: `--locale <l>` reports no error. It runs beside M5f and M5g, before step 3.
- `i18n/tr/af/site/*` and `i18n/tr/ar/site/*` (Train 1's invite page) belong to `tr-af-g6` and, in wave D, `tr-ar-g6`,
  which may rewrite them.

## Train 9. Sweeps and release

#### REL-1. Full sweep and release report

- **Goal.** Every screen of both apps on the final `worldwide`: every visible language at 360 px, and `en-XA`,
  `ar-XB` and the right-to-left languages at the three widths, in shards (DESIGN 12.1); a tablet width, 768 px
  (height 1024, a phone user agent), added to `e2e/lib/browser.mjs`'s `WIDTHS` and swept for every screen in `en`,
  `en-XA` and `ar-XB` (Ryan, 2026-12-21: both apps must work on every device; TRAINS "Train H published"); `node
  scripts/worldwide-gate.mjs --train --strict`; a release report for Ryan as a private page (DESIGN 16).
- **Owns.** `docs/worldwide/release/report.md`.
- **Checks.** No failure outside `e2e/known.json`; any finding becomes a follow-up package the conductor names, and
  REL-1 runs again after it.
- **Before it (the conductor).** Merge `main` into `worldwide` first: `main` moved on from the Release C base a372cae
  (81e0528 takes the registered office address out of the legal texts, the site and the apps, Ryan's rule of 2026-12-16;
  ac9385e adds the Firebase file; 6a805d8 the business email and the getvoltrix.app invite links). The legal texts are
  rebuilt from the merged sources (`node scripts/legal/build.mjs`, then `--check`), and a search of the whole repository
  for the old address lines must find nothing before any build leaves the branch. Until then nothing built from a
  `worldwide-*` branch is published or installed (TRAINS Train 3, Notes on the procedure).
- **Push.** `git push origin worldwide-rel-1`.

#### REL-2. Deploy file

- **Goal.** `supabase/RELEASE-C-DEPLOY.md` (DESIGN 15.3), in the style of `supabase/RELEASE-B-DEPLOY.md`: a read-only
  preflight in SQL (Release B's migrations present on live; `record_terms` and `push_render` checksums as the guards
  expect; each of the 50 library exercise names found exactly once where `trainer_id is null`), the md5 of each of the
  four files, then in order: the migrations; `node i18n/tools/build.mjs --functions`; `send-push`, `calendar-feed`
  and `send-email`; the web apps; the Android apps; and a roll-back line for each step.
- **Owns.** `supabase/RELEASE-C-DEPLOY.md`.
- **Checks.** The preflight and the four migrations run on the local harness (`node supabase/tests/run.mjs`) give the
  answers the file expects; every md5 matches.
- **Push.** `git push origin worldwide-rel-2`.

#### REL-3. Phone check with Ryan

- **Goal.** Appendix B of DESIGN on a real Android phone, with the tester APK: the conductor starts `android-apps.yml`
  on `worldwide` with `tester` on (`gh api -X POST
  repos/{owner}/{repo}/actions/workflows/android-apps.yml/dispatches -f ref=worldwide -f 'inputs[tester]=true'`) and
  gives Ryan the run's APKs; about 30 minutes of his time (Needs Ryan, item 4).
- **Owns.** `docs/worldwide/release/phone-check.md` (each item of Appendix B, its answer and what it decided),
  `i18n/status/rtl-phone.json`, and the `visibleOnPhones` field of every status file.
- **Checks.** Every item of Appendix B answered. Item 11 passed, or no language other than English gets
  `visibleOnPhones` and REL-4 waits for a fix. A right-to-left language gets `visibleOnPhones` only when items 1 to 7
  passed (and item 8 for `ur`); a language whose script fails item 9 gets `visibleOnPhones: false`. `node
  scripts/worldwide-gate.mjs --strict`; the conductor's merge then rebuilds the phone outputs (conductor step 3).
- **Push.** `git push origin worldwide-rel-3`.

#### REL-4. Release (the only step that touches live)

- **Goal.** Release C live, under Ryan's rule of 2026-11-04 (`DECISIONS.md:13`): when a release is done and tested,
  put it live and update his PC and phone without asking.
- **Steps.** Run REL-2's preflight on live (read-only). If Release B is not on live, apply it first by
  `supabase/RELEASE-B-DEPLOY.md`. Then `supabase/RELEASE-C-DEPLOY.md` in order. Then merge `worldwide` into `main`
  through a pull request whose checks pass; the merge runs the web deploy (`web-deploy.yml`, whose paths now include
  `i18n/**`), and the web apps on Ryan's PC take the new version at their next start. `android-apps.yml` runs only
  when started (`android-apps.yml:19-25`), so start it on `main` (`gh api -X POST
  repos/{owner}/{repo}/actions/workflows/android-apps.yml/dispatches -f ref=main`) and wait for the release.
  Check the bundles' headers on both live web apps: `curl -I -H 'Accept-Encoding: br, gzip'` on one bundle URL each
  shows `Content-Type: application/json` and a compressed encoding (DESIGN 9.1). Send Ryan the two APK links: the
  apps have no over-the-air updates, so his phone takes Release C only when he installs them (Needs Ryan, item 6).
  Watch the first push notifications, emails (if the hook is on) and calendar refreshes.
- **Owns.** `docs/worldwide/release/deploy-log.md` (each step, its time and answer) and the TRAINS.md entry.
- **Checks.** Every preflight answer as expected before any change. After the release, read-only: both live web apps
  open in English and in one visible language with no console error, the bundle headers as above, and the Android
  release published.
- **Push.** `git push origin worldwide-rel-4` (the log), then `main` is pushed by the merged pull request.

## Train 10. WhatsApp reminders (later, its own release)

Decisions 23 to 26 (`DECISIONS.md:34-37`). Both apps hold a planned line for it (coach `src/lib/settings-rows.ts:133`,
client `:120`), which cites "design-reach §1.9", a document that is not in the repository.

- **WA0. WhatsApp design.** Writes `docs/worldwide/WHATSAPP.md`: Meta's Cloud API directly (decision 25), message
  templates per language from the server catalogue, timing (decision 23), "Can't make it" telling the trainer only
  (decision 26), the US$5 per-trainer cap and the monthly budget (decision 24), the opt-in and the Privacy Policy
  wording it needs, and the work packages (named R5 to R7 in the code's comments). Owns only that file. Starts when
  Ryan has the Meta business account (Needs Ryan, item 5).
- The packages WA0 names follow this file's rules and come after REL-4.

## Needs Ryan

The same six items as DESIGN 17; nothing else in this plan waits on him.

1. The attorney's answers to `legal-site-store.md` "For the attorney" questions 1 to 5. REL-4 waits on 4 and 5; the
   translated short legal texts (`legalShort: "summary"`) wait on 1 to 3, and question 2 decides whether the first of
   them needs a new `TERMS_VERSION`. If question 5 needs new wording, a new Privacy Policy version made with
   `scripts/legal` and approved by the attorney ships with Release C, and the conductor moves the legal pin.
2. Native speakers for decision 12, with the kits KIT-A makes.
3. Turning on the Send Email Hook and adding its secret (`supabase/EMAIL-CODES.md:238-259`).
4. About 30 minutes with an Android phone and the tester APK for REL-3.
5. Later, for Train 10: the Meta business account, message template approval, and the Privacy Policy version they
   need.
6. Installing the two new Android apps from the links REL-4 sends.

## Package count

| Train | Packages | Count |
|---|---|---|
| 0 | F1a, F1b, F1c, F2a, F2b, F2d, F2c, F3, F4, F1d, M02, F5, F6a, F6b, F6c, F7, M03a, M03b, M03c, M03d, M03e | 21 |
| 1 | X1, X2, X3, X4, X5, V1, V2, W1, M1a, M1b, M1c | 11 |
| 2 | C1 to C7, O1 | 8 |
| 3 | K1 to K5 | 5 |
| 4 | FZ-g, FZ-a, FZ-b, FZ-c, FZ-s, FX-a, FX-b, FX-c, FZ-lock | 9 |
| 5 to 8 | `cf-A` to `cf-D` (step 6 code fixers), KIT-A (engineering); about 3,040 translation packages and 21 glossary batches | 5 |
| 9 | REL-1 to REL-4 | 4 |
| Total engineering packages | | 63 |

Plus P0 and the merges (conductor), NI packages as checkers answer, and Train 10's packages.


## Train H. Health and the step counter (H1 now; H2 to H4 later)

Ryan, 2026-12-17: "We need to make the step counter work", and the list of gaps against Everfit in "Voltrix 10 out of
10: everything we will add". Train H is the first feature train built with the Release C rules, so its screens are
born with keys, harness states and the strict gate. Base: the `worldwide` commit that adds this section (the TRAINS.md
"## Train H" entry has the ownership check and the decisions). Packages: H1 now; H2 (iPhone, Apple Health, after the
Apple Developer account), H3 (background sync; sleep, heart rate and weight) and H4 (the trainer's view in the coach
app, after Train 2 has merged) are specified when their turn comes.

#### H1. Steps counted by the phone (Android, Health Connect)

- **Owns** (`apps/client/`): `src/app/(app)/habits.tsx`; `src/app/(app)/settings/index.tsx` (one new row and its
  import only); new `src/app/(app)/settings/health.tsx`; `src/lib/habits.ts`; new `src/lib/health/**` (the Health
  Connect reader `health-connect.ts` with `.web.ts` and `.ios.ts` stubs that answer "unavailable", `sync.ts`, the
  connection preference, the harness override); new `src/components/health-consent-sheet.tsx`; `app.json`;
  `package.json` and `package-lock.json` (rule 7: `npx expo install react-native-health-connect@5.2.0
  expo-build-properties`, nothing else); a new config plugin under `plugins/` only if 5.2.0's own plugin leaves the
  MainActivity permission delegate to the app (with its unit test); new `tests/health-*.test.ts`. Catalogue
  `i18n/en/client/health.json` (H1 creates the `client` namespace folder; Train 3 adds its areas beside it). Harness
  (rule 9): new `e2e/screens/client/habits.mjs` and `e2e/fixtures/client-habits.mjs`. Database: new migration
  `supabase/migrations/20261217140000_health_steps.sql` and new `supabase/tests/health-steps.sql` with its golden
  file. Store: new `store/health-connect.md`. Report `docs/worldwide/reports/h1.md`, English changes
  `docs/worldwide/english-changes/h1.json`.
- **Not.** No coach file (Train 2 owns them; the trainer's view is H4). No legal file (rule 5): the privacy wording
  the feature needs is written out in the report under "For the conductor", and the conductor adds it through
  `scripts/legal` (DESIGN 8). No `today-card.tsx` (Home keeps showing the steps number as it does today). No
  background sync, no sleep, heart rate or weight (H3). No iPhone or web reading: the stubs answer "unavailable" and
  those platforms keep the screen exactly as at the base.
- **Read.** DECISIONS.md; DESIGN 1 (keys, typed arguments, `{when, relative}`), 4 (numbers and dates), 6 and 7 (text
  that must fit, right to left), 9 (permission texts), 10 (no new English literals), 12 (harness, fixtures, contract
  replay, the gate), 15 (database changes that old builds survive); the habits code at the base
  (`apps/client/src/lib/habits.ts`, `src/app/(app)/habits.tsx`, `src/components/today-card.tsx` for how it reads
  the same rows, and `supabase/migrations/20261009220000_training_progress_habits.sql` for `habit_days`,
  `habit_targets`, `log_habit` and `client_habits`); the research notes with their sources at
  `/mnt/project-files/research/tenten-2026-12/health.md` and `health-verify.md` (library versions, permissions, the
  plugin's manifest entries, the Play declaration; trust only what you verify in the library's own docs and code);
  and, as worked examples of a package's catalogue, harness and fixture files, a Train 2 branch:
  `git fetch origin worldwide-c5 && git show FETCH_HEAD --stat`, its `i18n/en/coach/*.json`,
  `e2e/screens/coach/money.mjs`, `e2e/fixtures/coach-money.mjs` and `docs/worldwide/reports/c5.md`.
- **What it does.** On an Android phone the client's Habits screen offers "Count my steps automatically". After a
  consent sheet (what is read, who sees it, how to stop) and Health Connect's own permission screen, the app reads
  each day's step total from Health Connect and saves it, so the steps habit fills in by itself. Typing stays, as the
  fallback where Health Connect is missing and as a correction.
- **Settled decisions.**
  1. Source: Health Connect only, through `react-native-health-connect` at exactly 5.2.0 (6.x needs React Native
     0.89; Expo SDK 57 ships 0.86.3; the New Architecture is on by default in SDK 57, confirm with `npx expo config
     --type introspect`). Data type `Steps` only. Permission `android.permission.health.READ_STEPS` goes in
     `app.json` `android.permissions` (the plugin does not add it). `expo-build-properties` sets
     `android.minSdkVersion` to 26, Health Connect's floor; the report names the base's value.
  2. Availability, from `getSdkStatus()`: available, the offer; provider update required, a button that opens the
     Health Connect installer or settings; unavailable (Android 8 and older, web, iPhone), nothing new on the screen.
  3. Reading: aggregate `Steps` totals (`COUNT_TOTAL`) bucketed by the phone's local calendar day, never a sum of raw
     records (a phone and a watch would count twice). The last 7 days on every sync; 30 days at the first connection
     (Health Connect's default history window, so no `READ_HEALTH_DATA_HISTORY`).
  4. Sync moments: the app starts or returns to the foreground (at most once every 10 minutes), the Habits screen
     gets focus, pull to refresh on Habits, and right after permission is granted. No background sync in H1. A failed
     read is quiet: the last saved numbers stay, the card says so (state d below) and Settings > Health shows the last
     error in plain words.
  5. Saving: new RPC `sync_health_steps(p_days jsonb, p_force_days date[] default '{}')` taking
     `[{ "day": "2026-12-17", "steps": 6420 }, ...]` (1 to 31 entries; days from 31 days ago to tomorrow; steps 0 to
     200000; anything else refused with a keyed error, DESIGN 7): it upserts `habit_days.steps` and sets
     `steps_source = 'health'`, `steps_synced_at = now()`, and skips a day whose `steps_source` is `'manual'` unless
     that day is in `p_force_days`. New columns on `habit_days`: `steps_source text not null default 'manual' check
     (steps_source in ('manual', 'health'))` and `steps_synced_at timestamptz`. `log_habit` is redefined (a new
     migration file; the old file stays) so a typed or added steps value sets `steps_source = 'manual'`.
     `client_habits` and the client's own reads return the two new columns (additive: builds from before ignore
     them, DESIGN 15). Whether the phone is connected lives on the phone (a preference with the consent time and the
     last sync time and error), not in the database.
  6. The Habits screen's Steps card (DESIGN 6 and 7 for fit and right to left; every new text a key): (a) offer: the
     number and bar as today, then a small primary button "Count my steps automatically" with the one-line note
     "Reads your daily step total from Health Connect"; the quick-add and "Set steps" buttons stay. (b) needs Health
     Connect: the button reads "Get Health Connect" with a note that it is Android's health app. (c) connected: the
     number is the phone's; caption "From your phone, updated {when, relative}" (or "Not synced yet"); the quick-add
     button goes; "Set steps" becomes "Correct today's steps", which marks the day manual (caption "Set by you") and
     offers "Use my phone's count" to go back. (d) connected, last read failed: caption "Could not read your steps,
     last update {when, relative}" with "Try again". Accessibility labels say the same. The week bars are unchanged.
     The consent sheet, before Health Connect's screen: title "Count your steps automatically"; three short points
     (Voltrix reads your daily step total from Health Connect; you and the trainers you are linked to see it with
     your other habits; it is stored on Voltrix's servers and you can stop any time in Settings > Health); buttons
     "Agree and continue" and "Not now". Agreeing stores the consent time and asks Health Connect; a refusal returns
     to the offer with the note "You can allow it later in Settings > Health".
  7. Settings > Health, a new page behind a new Settings row "Health" (subtitle "Steps from your phone" when
     connected, "Not connected" otherwise; the row is hidden where Health Connect can never exist): the status, the
     source (Health Connect), the last sync as `{when, relative}`, "Sync now", "Open Health Connect" (its settings
     screen), "Stop counting automatically" behind a confirm sheet (revokes the app's Health Connect permissions,
     clears the preference, keeps the saved numbers), one paragraph on what the trainer sees, and a link to the
     Privacy Policy. On an Android phone without Health Connect the page explains that it needs Android 9 or later
     with the Health Connect app and offers "Get Health Connect".
  8. Health Connect's rationale intent (`androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE`, plus the
     `ViewPermissionUsageActivity` alias the plugin adds): the app answers it by opening Settings > Health, which links
     to the Privacy Policy. Check the entries in the prebuilt manifest (decision 12).
  9. Texts: every new text is a key in `i18n/en/client/health.json` with typed arguments; existing English stays as
     it is; the Steps card's new rows and captions are listed in `english-changes/h1.json` (kind "pixels" for the
     card, "change" for each new state, with why). The Android permission has no user-facing text of its own
     (Health Connect shows its own screen); if DESIGN 9's permission-text mechanism covers Android permissions, add
     the entry; otherwise say so in the report.
  10. Harness first (rule 9, a first commit that changes no app code): `e2e/screens/client/habits.mjs` holds the
      Habits screen's states as they are at the base (today with values, an empty day, the targets sheet, the steps
      sheet, the sleep sheet) and H1's new states (offer, needs Health Connect, connected and fresh, connected and
      stale (3 hours), connected with a manually corrected day, last read failed, the consent sheet, Settings > Health
      connected, not connected, and without Health Connect); `e2e/fixtures/client-habits.mjs` holds the rows,
      including `steps_source` and `steps_synced_at`, and the contract calls for `sync_health_steps`. The web stub of
      the reader takes a harness override (connection, status, last sync, the day totals) so the web export can show
      every state. The English diff then lists each new state's difference in `english-changes/h1.json`.
  11. Database tests in `supabase/tests/health-steps.sql` (DESIGN 12.3, `node supabase/tests/run.mjs`): the upsert,
      a manual day kept, a forced day reset, the bounds and the window refused with the right keys, a client cannot
      write another person's rows, `client_habits` returns the new columns to a linked trainer and nothing to anyone
      else, and `log_habit` still works for water and sleep.
  12. Prebuild check, since no Android build runs here: `npm ci` in `apps/client`, `npx expo prebuild --platform
      android --no-install`, then read `android/app/src/main/AndroidManifest.xml` and the gradle files for
      `READ_STEPS`, the rationale intent filter, the alias, the Health Connect `queries` entry and `minSdkVersion 26`;
      record those lines in the report and delete `android/` (never commit it). The conductor builds the APK with the
      GitHub workflow afterwards.
- **Checks.** `npm run i18n` and `npx tsc --noEmit` and `npx expo lint` and `npm test` in `apps/client` (new unit
  tests: day bucketing across midnight and a time-zone change, the 7- and 30-day windows, the 10-minute throttle, the
  manual-against-health merge, the card's state machine); `node supabase/tests/run.mjs`; `node
  e2e/tools/contract.mjs` for the new fixture's calls; `node e2e/run.mjs sweep --app client --screens 'habits*'
  --locale en,en-XA,ar-XB --workers 2`; `node e2e/run.mjs english --id h1 --base <train base> --workers 2`; `node
  scripts/worldwide-gate.mjs --strict --workers 2`; the prebuild manifest check of decision 12.
- **Needs Ryan** (the conductor sends the steps): install the test build on his Android phone, open Habits, tap
  "Count my steps automatically", allow, and compare the number with his phone's health app; later, the Play Console
  "Health apps" declaration and the Data safety rows that `store/health-connect.md` lists.
- **For later trains.** Train 3's owner of `habits.tsx` and `settings/index.tsx` starts from Train H's merge and
  extracts the rest of those screens' English; the conductor merges Train H into `worldwide` before Train 3's base
  is cut. H4 adds the trainer's view (steps with "from phone" and the last sync, a quiet-client flag) once Train 2
  has merged.
- **Push.** `git push origin worldwide-h1`.

## After the languages. Ryan's go-ahead of 22 December 2026

Ryan, 2026-12-21: "make a list of all you still have to build and what do you think we can add"; 2026-12-22, on that
list: "Yes start building all of it". The list is "Voltrix 10 out of 10: everything we will add" (the plan Ryan
reads); his Desktop folder's "08 Where Voltrix stands" repeats it. The order is the conductor's: the languages first
(Trains 4 to 9), then these, each a feature train built with this file's rules as Train H was (screens born with
keys, harness states and the strict gate), each specified in this file when its turn comes, with its ownership check
in TRAINS.md. One that touches no file of a running language train may run beside it, as Train H ran beside Trains 2
and 3.

- **Offline mode**: workouts, today's plan and logging work without signal and sync when it returns.
- **Money**: the US$50 plan through Google Play and the App Store (14-day trial, then US$50 a month; Ryan's pick of
  17 December, no free plan), clients paying their trainer in the app through Paystack, group classes with waitlists
  and no-show fees, referral rewards, and the trainer's earnings dashboard with tax-ready monthly reports.
- **Health**: Train H's H2 to H4 (steps on iPhone; sleep, heart rate and weight from watches; the trainer's view) and
  workouts started from an Apple Watch or a Wear OS watch.
- **Automation**: automatic messages and tasks, sequences, group challenges, custom forms, and form-check video (a
  client records a set, the trainer replies with notes on the video).
- **The AI helper**: workout and meal plans drafted in seconds, meal photos, check-in help. Needs Ryan's Claude API
  account with a spending cap; "Needs Ryan" gains that item when the train is specified.
- **Paid courses and the trainer's own look** inside the client app.
- Alongside, as planned already: Train 10 (WhatsApp reminders), the store launch (REL-4), the rules for outside
  South Africa (a health-data consent, an age check, an EU report form), and before launch the repository made
  private and the Android builds signed with a private key.

Ryan's rule of 2026-12-21 that both apps must work on every device holds for all of them (REL-1's tablet width).
These trains are not in the package count above until they are specified.
