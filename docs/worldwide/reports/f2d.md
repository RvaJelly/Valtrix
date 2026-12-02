# F2d. The gate, the workflows and the pins: report

- Branch: `worldwide-f2d`, from wave 0.1 base `e074a3fa82795e7f04107b132de0d6ffd376c044`.
- Handover commit (the checks below passed on it): `5af6c2eb687cb1da1c61a1c7116ef4df1a23e486`.
- Date: 2 December 2026. Node 22.23.4 (ICU 78.3, CLDR 48.0). The machine has 4 CPUs shared with another package.
- English changes: none. No catalogue, screen or English text changed. `git diff --name-only <base> <handover>` lists
  only the five files F2d owns: `.github/workflows/android-apps.yml`, `.github/workflows/worldwide-checks.yml`,
  `.nvmrc`, `i18n/legal-pin.json` and `scripts/worldwide-gate.mjs`.

## What changed

**`.nvmrc`** holds `22.23.4`.

**`i18n/legal-pin.json`** holds `{ "commit": "e074a3fa82795e7f04107b132de0d6ffd376c044", "why": ... }`. The commit is
this wave's base. The `why` field names the four binding paths, DESIGN 8.1, and the rule that only the conductor
moves the pin, in the same reviewed commit as a new legal version.

**`scripts/worldwide-gate.mjs`** is the gate of DESIGN 12.4.

- **Steps.** It runs the five steps in order and stops at the first failure. It prints each step, then each check
  with its command and time, a summary table, and the total time. Exit codes: 0 passed, 1 failed, 2 wrong usage.
  - Step 1: the i18n tests, the i18n type check, `check.mjs` and `--twins`, `literals.mjs --check`, `raises.mjs
    --check` and `--check-map`, `build.mjs --site --store --native --check`, `cldr.mjs --check` (only when
    `i18n/node_modules` exists), and the legal pin.
  - Step 2, for each app: `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test`, and hermesc on the
    generated core.
  - Step 3: `scripts/tests`, the legal tests and `scripts/legal/build.mjs --check` (both with `LEGAL_PRETTIER`), `npm
    test --prefix site`, `build.mjs --functions`, the function tests, and `store/check.mjs`.
  - Step 4: `supabase/tests/run.mjs`, `e2e/tools/schema.mjs`, the e2e tests, and `e2e/tools/contract.mjs`.
  - Step 5: smoke for both apps, every other `e2e/suites/*.mjs` through `run.mjs suite`, and `coverage`.
- **`--train`** adds `npx expo export --platform android` for both apps, into a temporary folder that is removed
  after; the export must produce a `.hbc` file. It also adds `node site/tests/e2e.mjs`, `node e2e/run.mjs english
  --train`, and the sweep in shards.
- **Skipped checks.** A check whose tool has not landed is skipped and printed as `skipped: <check> (<file> is not
  there yet: <package>)`. A check the design runs only when something is installed is printed as `not run: ...`.
- **`--strict`** fails on every skip. It lists the skips and exits 1 before running anything.
- **Other options.**
  - `--workers <n>` sets `--test-concurrency` for `node --test` and `--workers` for the e2e runs.
  - `--shards <n>` sets the number of sweep shards (4 when left out). The shards run one after another.
  - `--shard i/n` runs one shard, to split the sweep across machines.
  - `--ids a,b` gives package ids to `english --train`.
  - `--only <check|app|step>` limits the run. It is repeatable and also takes a comma-separated list.
  - `--list` prints every check with what would run or be skipped, and stops.
  - `--help` prints the usage.
- **Missing installs.** A check that needs an install which is missing (for example `apps/coach/node_modules`) fails
  with `run npm ci in <folder>`. It does not skip.
- **The legal step.**
  - It reads the pin. A pin that is not 40 hex digits fails.
  - It fails, and says how to fetch it, when the pinned commit is not in the clone.
  - It runs `git diff --exit-code --stat=200 <pin> -- apps/*/src/components/legal/legal-content.ts
    scripts/legal/content scripts/legal/history scripts/legal/out`. That covers a change that is committed, staged
    or only in the working tree.
  - It also runs `git ls-files --others --exclude-standard` on the same paths, so a new untracked file there fails
    too.
  - The four paths are a constant in the gate, not in the pin file, so moving the pin can never narrow what it
    covers.
- **The hermesc check (DESIGN 4.2).** Each module of `apps/<app>/src/i18n/generated/core`, and every `data/` file
  those modules import, is transpiled with the app's own TypeScript (`transpileModule`, CommonJS, ESNext).
  - The modules are wrapped one function per module into a single script, the way Metro bundles them. The script is
    compiled with the app's `hermes-compiler` (`hermesc -emit-binary`).
  - Any error fails the check. Warnings are printed with the module and line they come from.
  - An import from outside generated `core/` and `data/` fails, and so does `import.meta`.
- **On GitHub Actions** the gate also writes `::group::`, `::error` and `::notice` lines and a summary table in
  `GITHUB_STEP_SUMMARY`.

**`.github/workflows/worldwide-checks.yml`** is new. It runs on pushes to `worldwide` and `worldwide-*`, and by hand.
Its permission is `contents: read`. Concurrency is per branch, with `cancel-in-progress: true`.

- **`route` job.** It sets the mode from the branch name:
  - `worldwide` gives the train mode;
  - the translation prefixes `gl-`, `tr-`, `rv-`, `tf-`, `sr-`, `sf-`, `gt-` and `ni-` give the translation mode;
  - every other `worldwide-<id>` gives the package mode, the conductor's `worldwide-merge-<wave>` included.
  - When started by hand, the `train` input forces the train mode. The `strict` input, or the repository variable
    `WORLDWIDE_GATE_STRICT=1`, adds `--strict`.
- **`gate` job** (package and train modes, on ubuntu-24.04). Its steps, in order:
  - checkout with the whole history (`fetch-depth: 0`), so the pinned commit is there;
  - Node from `.nvmrc`, with an npm cache over the five lockfiles;
  - PostgreSQL 16, which the image has; it is installed only if it is missing;
  - `npm ci` in each of `i18n`, `e2e`, `site` and both apps that has a lockfile;
  - Playwright's Chromium, through e2e's own Playwright, once e2e has a lockfile (the harness's fonts come with
    `npm ci` in e2e);
  - `node scripts/worldwide-gate.mjs`, with `--train` in the train mode;
  - `e2e/out` (the sweep's report, screenshots and text) uploaded as the artifact `worldwide-report`, even when the
    gate fails, and kept 14 days.
- **`android` job** (train mode only). The same four builds as `android-check.yml`: both apps, with Firebase and
  without. The steps are the same; only the Node version now comes from `.nvmrc`.
- **`translation` job** (translation mode only). It runs `node i18n/tools/check.mjs --locale <l>` for each language
  the branch names, and for each language whose files the branch changed since `git merge-base HEAD
  origin/worldwide`.
  - Names are read from `tr|rv|tf-<l>-g<n>`, `sr-<l>-<app>` and `sf|gt|ni-<l>`.
  - Changed files are read from `i18n/tr|review|kits/<l>/`, `i18n/glossary|status/<l>.json` and
    `i18n/style/<l>.md`.
  - Codes are matched against `i18n/locales.json` without regard to case. A name that is not on the list gives a
    warning.
  - Each language's result goes into the run's summary. Any failure fails the job.
  - With no language found, the job passes with a notice. For example, a glossary batch that changed nothing yet.

**`.github/workflows/android-apps.yml`** gains only the `tester` input and what it switches.

- The input `tester` is a boolean with default false.
- When it is true:
  - a step before `npm ci` sets `EXPO_PUBLIC_I18N_PSEUDO=1` and `EXPO_PUBLIC_I18N_ALL=1` in `GITHUB_ENV`, so they hold
    for `npm ci`, the language build and Gradle's bundle;
  - a step right before Gradle runs `npm run i18n`. It fails with a clear error when the app has no `i18n` script,
    since a tester build without languages is useless;
  - the `release` job does not run (`github.ref == 'refs/heads/main' && !inputs.tester`), so the APKs stay as files
    on the run, as for any run off `main`.
- The run name gains " (tester)", and the concurrency group gains `-tester`, so a tester run and a release build never
  cancel each other.

## Checks

Commands run from the worktree root on the handover commit unless noted. Times are wall-clock.

| Command | Result | Time |
|---|---|---|
| `node scripts/worldwide-gate.mjs --workers 2` | pass, end to end: 12 checks ran, 22 skipped (see below) | 1 min 18 s |
| `node scripts/worldwide-gate.mjs --strict` | fails as required: exit 1, lists the 22 skips, runs nothing | 0.07 s |
| `node scripts/worldwide-gate.mjs --train --strict` | fails as required: exit 1, 24 skips | under 1 s |
| Both workflows through `apps/coach/node_modules/yaml` 2.9.1 (`parseDocument` with `strict` and `uniqueKeys`; no error, no warning) | pass: `worldwide-checks.yml` (jobs route, gate, android, translation), `android-apps.yml` (jobs build, release) | 0.08 s |
| On the pinned commit: `git checkout --detach e074a3f`, the gate and the pin copied in untracked, `node scripts/worldwide-gate.mjs --only legal-pin` | pass: "The binding legal files equal e074a3fa8279" | 0.0 s step |
| The same, with one word of `apps/coach/src/components/legal/legal-content.ts` changed in the working tree | fails as required: exit 1, the file named in the diff stat | 0.0 s step |
| The same, with that change committed (local commit, not pushed) | fails as required: exit 1 | 0.0 s step |
| Planted on the handover commit, `--only legal-pin` after each and restored after each: a space appended to coach `legal-content.ts`; a staged change to client `legal-content.ts`; a new untracked file in `scripts/legal/content`; a line added to `scripts/legal/out/terms-of-service.md`; a byte added to `scripts/legal/history/release-a-decisions.md` | each fails as required (exit 1). The clean tree passes before and after (exit 0) | 0.0 s each |
| The pin set to `e074a3fa` (malformed), then to a well-formed commit that is not in the clone | each fails with its own message (exit 1) | 0.0 s each |
| Wrong usage: `--shard 1/4` without `--train`, `--only nosuch`, `--workers 0`, `--train --shard 5/4`, `--bogus` | each exits 2 with a message | under 1 s |
| `site/node_modules` removed, `--only site-tests` | fails with "site/node_modules is missing: run npm ci in site" | 0.0 s |
| GitHub's own parser, `@actions/workflow-parser` 0.3.60 (extra; installed in a scratch folder outside the repository), on all four workflows | pass. A planted bad key and a planted bad expression were both caught | under 1 s |
| CI: the push of the handover commit, run 46990932692 (`Worldwide checks`) | pass: route went to the package mode; the gate passed in 1 min 11 s on ubuntu-24.04 (Node 22.23.4, PostgreSQL 16.16, legal pin equal); translation and android skipped | job 1 min 44 s |
| The `route` step extracted and run under `bash -e` on 12 branch and input cases (extra) | pass: `worldwide` gives train; `-f2d`, `-merge-0.1`, `-x1`, `-cf-a` and `-kit-a` give package; `-tr-zu-g3`, `-gl-a-1`, `-sr-ar-coach` and `-ni-af` give translation; the `train` input forces train; `strict` passes through | under 1 s |
| The "Which languages" script extracted and run against F1a's `i18n/locales.json` (extra; a local branch from `origin/worldwide-f1a` with planted files in one local commit, deleted afterwards) | pass. Names: `tr-pt-br-g12` to `pt-BR`, `rv-zh-hans-g1` to `zh-Hans`, `sr-es-419-coach` to `es-419`, `sf-ar`, `gt-ckb`, `ni-xh`; `gl-a-1` names none; an unknown code gives a warning. Changed files: `i18n/tr/pt-BR/`, `review/AR/`, `glossary/af.json`, `style/zu.md` and `status/xh.json` gave `af ar pt-BR xh zu`; `kits/zz/` and a non-language file gave nothing | under 1 s |
| `node i18n/tools/check.mjs --locale af` and `--locale pt-BR` on F1a's branch (extra: the command the translation job runs) | pass (0 errors) | under 1 s each |

**The end-to-end run on the handover commit, check by check** (`--workers 2`, 2 at most on this machine).

- Step 1: 0.3 s. The i18n type check took 0.3 s and the legal pin 0.0 s. The F1a, F1b, F1c and F3 checks were
  skipped.
- Step 2: 1 min 05 s.

  | App | `tsc --noEmit` | `expo lint` |
  |---|---|---|
  | coach | 8.6 s | 27.3 s |
  | client | 7.5 s | 21.6 s |

  The F4 checks were skipped.
- Step 3: 13.1 s. The gate found prettier 3.8.1 on the PATH and passed it as `LEGAL_PRETTIER`.

  | Check | Result | Time |
  |---|---|---|
  | `scripts/tests` | 27 of 27 | 3.8 s |
  | legal tests | 35 of 35 | 2.9 s |
  | `legal/build.mjs --check` | pass | 0.5 s |
  | site | 110 of 110 | 4.8 s |
  | function tests | 57 of 57 | 1.0 s |
  | `store/check.mjs` | pass | 0.1 s |

  `build.mjs --functions` was skipped.
- Steps 4 and 5 were all skipped: F2a, F2b and F2c have not landed.

**Integration run.** This was a local merge, never pushed and since deleted, of `617b58b` with the other wave 0.1
branches as they were at handover: `origin/worldwide-f1a` `d7b594b`, `f1b` `71460dd`, `f1c` `2123489`, `f2a`
`2f9cfca` and `f2b` `d9ac850`. `npm ci` was run in `i18n` and `e2e`. It ran with the gate edits that became
`5af6c2e`. The only difference in behaviour: the W1 targets were still listed as skipped then, and are "not run" now.

- **Steps 1 to 4.** These ran with a temporary `"i18n": "node ../../i18n/tools/build.mjs --app <app>"` script in both
  apps' `package.json` to stand in for F4, removed afterwards. They passed in 2 min 30 s, with F3, F2c and `npm test`
  skipped.

  | Step | Check | Time |
  |---|---|---|
  | 1 | i18n type check | 0.8 s |
  | 1 | `check.mjs` (99 English messages) | 0.2 s |
  | 1 | `--twins` | 0.2 s |
  | 1 | `literals.mjs --check` | 1.4 s |
  | 1 | `build.mjs --site --store --native --check` | 0.1 s |
  | 1 | `cldr.mjs --check` | 41.0 s |
  | 2 | `npm run i18n` (coach / client) | 2.7 s / 2.7 s |
  | 2 | `tsc` (coach / client) | 8.9 s / 10.0 s |
  | 2 | `expo lint` (coach / client) | 27.1 s / 25.4 s |
  | 2 | hermesc (coach / client) | 0.9 s / 0.7 s |
  | 3 | `scripts/tests` | 3.8 s |
  | 3 | legal tests | 2.8 s |
  | 3 | `legal/build.mjs --check` | 0.5 s |
  | 3 | site | 4.8 s |
  | 3 | `build.mjs --functions` | 2.3 s |
  | 3 | function tests | 1.1 s |
  | 3 | `store/check.mjs` | 0.1 s |
  | 4 | `supabase/tests/run.mjs` (40 migrations, 2,478 assertions) | 2.0 s |
  | 4 | e2e tests | 10.5 s |

  hermesc compiled 16 modules, 115,597 bytes of bytecode. Its one warning is "the variable Intl was not declared" at
  `new Intl.Collator` in `core/fold.ts`. That is expected: DESIGN 4.9 makes `fold.ts` own one cached collator and
  fall back to code-point order where `Intl.Collator` is missing.
- **The i18n tests on the merged tree:** 2 of 310 failed. See "For the conductor".
- **A planted Hermes failure.** A `/[\p{L}--[a-z]]/v` regular expression was planted in the generated `core/bidi.ts`.
  hermesc refused it ("Invalid regular expression: Invalid flags", exit 2). The gate failed and named
  `apps/coach/src/i18n/generated/core/bidi.ts` and its line. The core was rebuilt afterwards.
- **`--train`.** With the F4 stand-in removed, `--train --workers 2 --only 5 --only site-e2e --only coach-android
  --only client-android` passed in 7 min 59 s.

  | Check | Time |
  |---|---|
  | Android export, coach (a 6,108,495-byte `.hbc`) | 42.2 s |
  | Android export, client (a 5,845,587-byte `.hbc`) | 38.2 s |
  | `site/tests/e2e.mjs` (Playwright from `e2e/node_modules`) | 11.2 s |
  | smoke `en`, coach | 40.8 s |
  | smoke `en`, client | 36.9 s |
  | `coverage` | 0.1 s |
  | sweep shard 1 of 4 | 1 min 20 s |
  | sweep shard 2 of 4 | 1 min 18 s |
  | sweep shard 3 of 4 | 1 min 14 s |
  | sweep shard 4 of 4 | 1 min 17 s |

  The four sweep shards covered 336 English screen states (coach 186, client 150), and each kept its report as
  `report-<i>-of-4.html`. `english
  --train` was skipped because there are no snapshots yet. The pseudo-locale smoke and sweep were skipped because F4
  has not landed.

**The 22 skips on the handover commit, by owner:**

| Owner | Skipped checks |
|---|---|
| F1a, F1b, F1c | i18n tests |
| F1a | `check`, `twins`, `targets`, `functions-build` |
| F1c | `literals` |
| F1b | `cldr` |
| F3 | `raises`, `raises-map` |
| F4 | per app: `i18n`, `test`, `hermesc` |
| F2b | `database` |
| F2c | `schema`, `contract` |
| F2a | `e2e-tests`, smoke ×2, `coverage` |

## Readings of the spec

- **Per check, not per step.** "Each step skipped until its tool exists" is applied to each check, because one step
  holds tools of several packages (step 1 has F1a, F1b, F1c and F3). The skip line follows PLAN Train 0: `skipped:
  <check> (<why>)`.
- **Three states.** A check is run, skipped, or not run. "Skipped" means its package has not landed, and `--strict`
  fails on it. "Not run" means the design runs it only under a condition, and `--strict` accepts it. Two checks use
  "not run":
  - `cldr.mjs --check` without `i18n/node_modules` (DESIGN 12.4: "when `i18n/node_modules` exists").
  - A W1 target of `build.mjs --check` that W1 has not written yet. `build.mjs` itself prints `skipped: <target>`,
    and W1 lands in Train 1 beside the first packages that run `--strict`. Listing it as a skip would fail every one
    of them on a file only W1 can add.
- **`--strict`** checks before running anything and lists every skip. The result is already decided, and running a
  long gate first would only delay it.
- **Added to step 1:** `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json`, P0's type check of
  `core/` and `data/`. DESIGN 12.4 does not list it. It is the only check of the contract types, and it takes 0.3 s.
- **When F4 has landed** is read from a `scripts.i18n` entry in an app's `package.json`, the same signal F2a's smoke
  uses.
  - Before that, smoke runs in `en`, and the `en-XA`/`ar-XB` part is a separate skip owned by F4.
  - The suites and the sweep run in `en`, `en-XA` and `ar-XB` once both apps have it.
- **Suites.** "Every `e2e/suites/*.mjs` through `run.mjs suite`" leaves out `smoke` and `sweep`, which have their
  own commands. The suites get the gate's locales.
- **The sweep.** By default it runs in 4 shards, one after another in one gate run. `run.mjs` rewrites
  `e2e/out/sweep/report.html` for each shard, so the gate keeps each shard's copy beside the screenshots. `--shard
  i/n` is there for splitting across machines.
- **`english --train`** is skipped until `e2e/snapshots/en` holds snapshots. The conductor writes them with `english
  --write` at a merge (conductor step 3). `--ids` passes package ids through.
- **The Android export** (`--train`) goes to a temporary folder and must contain Hermes bytecode. Nothing is left in
  the apps.
- **hermesc.** Hermes 1.0.0's own `-commonjs` mode, and `-parse-ts`, crash on these files (exit 139). The gate
  therefore bundles the transpiled modules itself, one function per module, which is what Metro does, and keeps
  every line hermesc sees as TypeScript emits it.
- **Missing installs fail.** A `node_modules` folder that a check needs and that is missing fails the check ("run
  npm ci in ..."). It is never a skip: a missing install is not a package that has not landed.
- **`LEGAL_PRETTIER`** comes from the environment, then `e2e/node_modules/.bin/prettier`, then a prettier 3.8.1 on
  the PATH. Without any of these, the legal code fetches prettier with npx, as it does today. In CI that is what
  happens until e2e has a lockfile.
- **Package branches report only.** A failure there shows as a red run but blocks nothing, since nothing requires the
  check (DESIGN 12.4). `worldwide-merge-<wave>` is a package branch here and gets the gate without `--train`; the
  conductor runs `--train` itself (conductor step 4).
- **`sr-` is a translation branch.** DESIGN 12.4's list leaves it out, but PLAN Trains 5 to 8 make `sr-<l>-<app>` a
  translation package, and say CI runs only `check.mjs --locale <l>` on these branches. `cf-` and `kit-` are code
  packages, so they get the gate.
- **Languages for the translation job** come from the branch name and from the files the branch changed. A glossary
  batch (`gl-<wave>-<n>`) names no language but changes `glossary/<l>.json` and `style/<l>.md`.
- **Machines.** The gate job runs on `ubuntu-24.04`, which has PostgreSQL 16 for F2b's harness. The Android job keeps
  `android-check.yml`'s `ubuntu-latest` and steps, so "as `android-check.yml` does" stays true. Only Node comes from
  `.nvmrc`, as the spec asks.
- **`--strict` in CI** is opt-in: the `strict` input when started by hand, or the variable `WORLDWIDE_GATE_STRICT=1`.
  Waves 0.1 and 0.2 run without `--strict` (conductor step 4).
- **The tester build:**
  - It refuses to build an app that has no `i18n` script, rather than producing an APK without languages.
  - Its own concurrency group means it never cancels, and is never cancelled by, a release build of the same branch.
  - Its APK names are the usual ones; the run name says "(tester)".

## Left

Nothing in the spec is left. Some behaviour can only be confirmed by runs F2d does not start, because PLAN rule 5
keeps workflow runs to Train 9:

- **The train mode** (gate `--train` and the four Android builds) runs at the conductor's first push to `worldwide`.
- **The translation job** runs at the first translation branch.
- **The tester build** runs when it is started by hand (REL-3, DESIGN Appendix B).

Their logic was checked as above: the route and language scripts, the parsers, the integration `--train` run, and
the Android job's steps, which are `android-check.yml`'s.

## For the conductor

- **The wave 0.1 merge fails the gate at step 1.** 2 of 310 i18n tests fail.
  - The tests are `i18n/tests/cldr-data.test.mjs:163` ("the language list fixture agrees with i18n/locales.json when
    F1a has written it") and `i18n/tests/format-thin.test.mjs:252` ("the language list names these sources").
  - F1a's `i18n/locales.json` gives `en-XA` `formatsFrom: "en", pluralFrom: "en"` and `ar-XB` `formatsFrom: "en",
    pluralFrom: "ar"`. F1b's fixture `i18n/tests/fixtures/cldr/locales.json`, and its list of thin languages, have
    neither.
  - DESIGN 3 names `formatsFrom` and `pluralFrom` only for `ss`, `nr`, `ve`, `ts`, `ny` and `rw`, and says every
    other language resolves to itself.
  - One of the two packages has to change before the merge passes. The rest of steps 1 to 5 passed on the merged
    tree (above).
- **F4 should keep the `scripts.i18n` signal.** The gate and F2a's smoke both take an `i18n` script in an app's
  `package.json` to mean that the app's language build exists. That decides when hermesc, `npm run i18n` and the
  pseudo-locales run.
- **Turning on `--strict` in CI.** After Train 0, set the repository variable `WORLDWIDE_GATE_STRICT` to `1` (Settings,
  Secrets and variables, Actions, Variables), so that pushes run `--strict` from Train 1 on.
- **The legal pin.** `i18n/legal-pin.json` is yours from this merge on (PLAN rule 5). A new legal version moves it in
  the same reviewed commit. The binding paths are a constant in `scripts/worldwide-gate.mjs` (`LEGAL_PATHS`), so
  moving the pin cannot narrow them.
