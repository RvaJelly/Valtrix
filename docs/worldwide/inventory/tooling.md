# Tooling inventory: build, tests and layout

What Release C (docs/worldwide/DECISIONS.md) has to fit into: the apps' scripts, TypeScript and ESLint set-up, every
existing test suite, the GitHub workflows, how the web apps are exported, what browser tooling this container has, and
how the two apps lay out text and direction (theme tokens, `components/ui.tsx`, the type scale, fixed widths, text that
must fit, and every style that depends on left and right). Source: branch `worldwide`, commit a372cae plus b10ddf1
(`.github/workflows/site-deploy.yml`, 8 lines) and 0873c49 (DECISIONS.md). Written 2 December 2026.

Other inventories: user-visible texts in `docs/worldwide/inventory/coach-texts.md` and `client-texts.md`, server texts
in `server-texts.md`, dates and numbers in `formats.md`. This file does not repeat them.

## How this was made

- Read in full: both apps' `package.json`, `app.json`, `app.config.js`, `config/*.js`, `eas.json`, `tsconfig.json`,
  `eslint.config.js`, `AGENTS.md`, `README.md`, `.gitignore`, `.vscode/*`, `entry.ts`, `plugins/with-upload-signing.js`,
  `public/index.html`, `public/sw.js`, `public/manifest.webmanifest`; all seven files in `.github/workflows`;
  `constants/theme.ts`, `constants/fonts*.ts`, `components/ui.tsx` (1,889 lines, the same bytes in both apps), the tab and
  stack layouts; every test file in `scripts/tests`, `scripts/legal/tests`, `site/tests` and `supabase/functions/*/`
  (heads, every test name, and the parts that touch apps or languages); `scripts/legal/README.md`, `site/README.md`,
  the header of `store/check.mjs`, `scripts/store-check.mjs` and `scripts/play-publish.mjs`.
- Scanned by script with TypeScript's syntax tree (`apps/coach/node_modules/typescript`, 6.0.3), every `.ts` and `.tsx`
  file under `apps/coach/src` (294) and `apps/client/src` (252): every object key that names a side (`marginLeft`,
  `paddingRight`, `left`, `right`, `border*Left*`, `border*Right*`, the four corner radii), every logical key
  (`marginStart`, `start`, `end` ...), `textAlign`, `flexDirection`, `transformOrigin`, `direction`, `transform`,
  `translateX`, chevron and arrow icon names, `row-reverse`, the JSX props `horizontal`, `inverted`, `numberOfLines`,
  `adjustsFontSizeToFit`, `minimumFontScale`, `maxFontSizeMultiplier`, and `I18nManager`. Plain `grep` counts are given
  next to them as a cross-check. 133 source files are byte-identical in the two apps and 57 share a path but differ
  (checked with `cmp`); identical files are listed once as "both".
- Run in this container (nothing reached the network; every command wrote only to temporary folders, and the
  `.expo/` caches that `expo lint` and `expo export` left in `apps/coach` and `apps/client` were deleted afterwards, so
  `git status` shows only `docs/worldwide/inventory/`):
  `npx tsc --noEmit` and `npx expo lint` in both apps; `npx expo export --platform web` for both apps into a scratch
  folder; `node --test` on every suite; `node site/tests/e2e.mjs`; `node store/check.mjs`; a Playwright smoke run of
  both web exports with every outside request aborted; prettier 3.8.1 `--check` over the source.
- Line numbers are 1-based. Paths in the RTL tables are relative to `apps/<app>/src`.

## Summary

1. **No JavaScript check of the apps runs in CI.** No workflow runs `tsc`, `expo lint`, the legal tests, the Supabase
   function tests, `store/check.mjs` or the site's Playwright suite. On pull requests only two things run: the Android
   build check (`.github/workflows/android-check.yml:8-15`, Gradle builds, no JS checks) and the website's Node tests
   (`.github/workflows/site-deploy.yml:27-34,75-76`). `scripts/tests/*.test.mjs` run only inside the store build, on
   main, once its secrets exist (`.github/workflows/store-android.yml:78-80`). A catalogue check, a literal-text lint
   rule or a screenshot sweep needs a new workflow or new steps.
2. **The apps have no tests and no test runner.** `package.json` has no `test` script (`apps/*/package.json:57-64`),
   there is no Jest, and there has never been an `apps/*/src/**/*test*` file in git history. Node 22.23 in this container
   imports the apps' TypeScript directly (type stripping on by default): `lib/format.ts` and `lib/units.ts` load with a
   plain `import()`. 26 coach and 25 client files in `lib/` and `constants/` import nothing outside their own folder, so
   `node --test` can test them with no packages; files that import `@/...`, `react-native` or Expo need a loader.
3. **Today's baseline is green.** `tsc --noEmit`: 0 errors in both apps (11 s coach, 9 s client). `expo lint`: 0
   problems (35 s, 29 s). Tests: 27 in `scripts/tests`, 35 in `scripts/legal/tests` (with `LEGAL_PRETTIER`), 110 in
   `site/tests`, 57 in `supabase/functions`, all pass; `site/tests/e2e.mjs` passes 964 checks in 12.5 s;
   `store/check.mjs` passes. The whole code base already matches prettier 3.8.1 with `--print-width 120 --single-quote
   --bracket-same-line` (0 files differ), the settings `scripts/legal/lib/typescript.mjs:15-25` calls "the repo's".
4. **Playwright works here.** `require('playwright')` resolves to Playwright 1.63.0 (`/opt/node-tools/node_modules`,
   reached through `NODE_PATH`), with Chromium 153.0.8010.12 in `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`. It is not
   a dependency of anything in the repository and GitHub runners do not have it. Both apps' web exports boot in it
   with all outside requests aborted.
5. **Web exports:** `npx expo export --platform web --output-dir dist` (`.github/workflows/web-deploy.yml:82`), single
   page output (`apps/*/app.json:26`), 43 s cold here. The exported `<html lang>` is fixed at build time from
   `app.json` `web.lang` (unset, so `en`); the manifest says `"lang": "en", "dir": "ltr"`; the offline page in `sw.js`
   is English only. A dynamic `import()` already becomes its own web chunk (expo-camera's barcode reader is
   `_expo/static/js/web/index-*.js`).
6. **Text is laid out on a fixed English type scale** (`constants/theme.ts:274-324`, the same in both apps): Chakra Petch
   in uppercase for `display`, `largeTitle`, `title` and `label`, Inter for the rest, fixed line heights, 11 px tab labels.
   Several components size text from English letter counts: `fitFont` assumes 0.62 em per character
   (`components/ui.tsx:53-58`), the coach tab bar sizes every label to fit the word "Calendar"
   (`app/(app)/(tabs)/_layout.tsx:108`), and `StatStrip` counts characters (`ui.tsx:1205`).
7. **Fonts are Latin-first.** The web fonts are Latin subsets (`public/index.html:16-22`) that lack Cyrillic, Greek,
   Turkish, Vietnamese, Polish, Czech, Romanian, Hungarian, Maltese, Irish, Hausa, Yoruba, Igbo, Venda, Setswana and
   Sesotho sa Leboa letters (fontconfig's tables). The phone fonts (full Inter TTFs) cover these except Afrikaans' `ŉ`;
   Chakra Petch (headings) lacks Cyrillic, Greek, Venda, Hausa and Yoruba letters. Nothing covers Arabic, Urdu or other
   non-Latin scripts; those fall back to system fonts.
8. **Right-to-left is not handled anywhere in the apps' code:** no `I18nManager`, `writingDirection`, `dir` or `lang`
   prop. Physical side keys: 150 in coach (100 one-sided) and 166 in client (110 one-sided); logical keys: 3 in coach, 3
   in client; `textAlign: 'right'` 7 and 4; `row-reverse` 0; `flexDirection: 'row'` 160 and 171.
9. **Phones and the web flip differently.** React Native swaps `left` and `right` styles in RTL by default on both
   platforms (`react-native/ReactAndroid/.../I18nUtil.kt:47-48`, `React/Modules/RCTI18nUtil.m:20`); react-native-web
   0.21.3 never does (its `I18nManager.isRTL` is always `false`), flips only logical keys, and only under a `View`
   with a `dir` or `lang` prop. A web screenshot sweep in `ar-XB` therefore shows the 100 to 110 one-sided physical
   styles unflipped where a phone would flip them. Converting them to logical keys makes both agree.
10. **Some things flip on neither platform:** `translateX` animations (the Segmented pill, `ui.tsx:559-560`; the Toggle
    knob, `ui.tsx:657`), `transformOrigin: 'left'` (ProgressBar, `ui.tsx:1293`), Ionicons chevrons and arrows (24 uses in
    coach, 20 in client), the story tap zones read from `pageX`, absolute positions computed from x in charts, and the
    wide-window tab sidebar fixed to the left (`tabBarPosition: 'left'`).
11. **Today's Android builds probably already switch to RTL on an Arabic, Hebrew, Persian or Urdu phone**: the Expo
    template sets `android:supportsRtl="true"`, and React Native allows RTL by default. Not checked on a phone.

## 1. Versions and environment

| What | Version | Where read |
|---|---|---|
| Expo SDK | 57.0.27 | `apps/coach/node_modules/expo/package.json` (`~57.0.27` in `apps/*/package.json:11`) |
| React Native | 0.86.3 | `apps/*/package.json:42` |
| React, React DOM | 19.2.3 | `apps/*/package.json:40-41` |
| react-native-web | 0.21.3 | `node_modules/react-native-web/package.json` (`~0.21.0`, `package.json:47`) |
| TypeScript | 6.0.3 | apps: `~6.0.3` (`package.json:55`); site: `6.0.3` exact (`site/package.json:15`) |
| ESLint | 9.39.5 | `package.json:54` |
| eslint-config-expo | 57.0.2 | `package.json:10` (a dependency, not a devDependency) |
| eslint-plugin-react / react-hooks / expo / @typescript-eslint | 7.37.5 / 7.1.1 / 1.1.0 / 8.71.1 | `node_modules/*/package.json` |
| Wrangler (Cloudflare) | 4.142.0 | `site/deploy/package.json:9` |
| EAS CLI in CI | 24.7.0 | `.github/workflows/store-ios.yml:131` |
| Node in CI | 22 | every workflow's `actions/setup-node` step |
| Node required | site `>=22.12` (`site/package.json:6-8`); legal build 22.18 or newer (`scripts/legal/README.md:19`) | |
| Node, npm here | v22.23.4, 10.9.9 | `node --version` |
| prettier here | 3.8.1, global only (`/opt/node-tools/node_modules/prettier`) | not in any `package.json` |
| Playwright here | 1.63.0, global only | see section 9 |
| Java here | `java`, `keytool`, `jarsigner` present | the store-check signer test runs (not skipped) |
| Not here | Android SDK (`ANDROID_HOME` empty), emulator, Xcode, Deno, Hermes runtime (only `hermes-compiler`'s `hermesc`) | |
| Machine | 4 CPUs, 15 GB RAM | `nproc`, `free` |

Libraries that Release C's decisions name and that are **not installed** in either app: `expo-localization`,
`make-plural`, `libphonenumber-js`, any CLDR or `@formatjs` package, `expo-updates` (no over-the-air updates: a
translation fix reaches phones only through a new store build; the web apps update on the next visit). `bun` exists in
the container but there is no `bun.lock`, so `npx` applies (`apps/*/AGENTS.md:13`).

## 2. Package scripts and app configuration

Both apps have the same scripts (`apps/coach/package.json:57-64`, `apps/client/package.json:57-64`):

| Script | Command | Note |
|---|---|---|
| `start` | `expo start` | |
| `reset-project` | `node ./scripts/reset-project.js` | broken: there is no `apps/*/scripts` folder (template leftover; `apps/*/README.md:28-36` describes it) |
| `android`, `ios`, `web` | `expo start --android`, `--ios`, `--web` | |
| `lint` | `expo lint` | |

No `test`, `typecheck`, `build` or `export` script. There is no `package.json` at the repository root, so the Node
suites run with `node --test <glob>` directly. `site/package.json:9-13` has `build`, `test` (`node --test
tests/*.test.mjs`) and `preview`.

No `metro.config.js` or `babel.config.js` in either app: Metro and Babel run with Expo's defaults. `app.json`
`experiments` turns on `typedRoutes` and `reactCompiler` (`apps/*/app.json:96-99`); the export log says "React Compiler
enabled".

`app.config.js` (the same bytes in both apps) runs four modules in order (`app.config.js:11-21`): `config/i18n.js`,
`config/stores.js`, `config/links.js`, `config/push.js`. **`config/i18n.js` is an empty placeholder for Release C**:
"Languages: empty for now ... WP0b (the language picker) fills it: the expo-localization plugin and the locales the
phone's own per-app language list offers (design-worldwide §2.7)" (`config/i18n.js:1-4`). The design document it names
is not in the repository. A module must spread shared keys and never replace them (`app.config.js:1-5`).
`scripts/store-check.mjs:418-422` and `site/tests/app-links.test.mjs` load these config modules, so the apps'
`node_modules` must be installed for those tests (`.github/workflows/site-deploy.yml:69-74`).

`eas.json` (same in both): profiles `preview` (internal APK) and `production` (`autoIncrement`,
`VOLTRIX_STORE_BUILD=1`); no `development` profile (`eas.json:6-22`).

Generated native folders are not in git (`apps/*/.gitignore:41-43`); `.expo/`, `dist/`, `web-build/` and
`expo-env.d.ts` are ignored (`.gitignore:7-10`). Editor settings run fix-all, organise imports and sort members on
save (`.vscode/settings.json:2-6`). `apps/coach/.claude/settings.json` enables the `expo@claude-plugins-official`
plugin.

## 3. TypeScript

- `apps/*/tsconfig.json` (same bytes): extends `expo/tsconfig.base`, adds `"strict": true` and the aliases `@/*` to
  `./src/*` and `@/assets/*` to `./assets/*` (lines 2-13); includes `**/*.ts`, `**/*.tsx`, `.expo/types/**/*.ts` and
  `expo-env.d.ts` (lines 14-19). The last two do not exist until `expo start` generates them, so typed routes are not
  checked by a bare `tsc`.
- `expo/tsconfig.base.json`: `allowJs`, `esModuleInterop`, `jsx: react-jsx`, `lib: ["DOM", "ESNext"]`, `module:
  preserve`, `moduleResolution: bundler`, `customConditions: ["react-native"]`, `noEmit`, `resolveJsonModule`,
  `skipLibCheck`, `target: ESNext`. `resolveJsonModule` means JSON catalogues can be imported with their types inferred.
  No `noUncheckedIndexedAccess`.
- `npx tsc --noEmit`: 0 errors in both apps, 11.3 s (coach) and 9.2 s (client) here.
- The site loads the apps' TypeScript with its own `typescript` (`site/tests/helpers.mjs:13,55-62`: `transpileModule`
  to CommonJS, then `vm.runInNewContext` with a stub `require`). That is the repository's existing way to run an app
  module that has no runtime imports.
- Node 22.23 imports app `.ts` files directly: `import('./apps/coach/src/lib/format.ts')` returned its 12 exports and
  `lib/units.ts` its 23, with no flag. The Supabase tests still pass `--experimental-strip-types`
  (`supabase/functions/send-email/handler.test.ts:3`).
- Files in `lib/` and `constants/` that import nothing outside their own folder (so `node --test` can load them as
  they are): coach 26 of 98 (`biometrics.web`, `calendar-link`, `call-page`, `chat-role`, `errors`, `format`,
  `fresh-rule`, `gate-events`, `haptics.web`, `health`, `invite-code`, `money`, `owner-rules`, `pack-rules`,
  `plan-dates`, `push-rules`, `repeat-rules`, `sha256`, `specialties`, `units`, `update-words`, `web-splash`,
  `web-splash.web`, `workouts`, `zones`, `fonts.web`); client 25 of 89 (the same kind, plus `book-times`,
  `install-referrer.web`, `save-video.web`, `serial`, `trainer-week`). `constants/fonts.ts` is excluded: it `require`s
  `@/assets/fonts/*.ttf`.

## 4. ESLint

- `apps/*/eslint.config.js` (same bytes): ESLint 9 flat config, `eslint-config-expo/flat` (core, TypeScript, React,
  Expo rule sets: `node_modules/eslint-config-expo/flat/default.js:9-12`), `ignores: ['dist/*']`, and one project rule:
  `no-restricted-imports` refuses `@expo/vector-icons` with the message "Use import { Ionicons } from
  '@/lib/ionicons'..." (`eslint.config.js:10-25`). No i18n rule.
- `npx expo lint` passes with no problems in both apps (35 s coach, 29 s client). It caches in `.expo/cache/eslint/`
  inside the app (deleted after the run; `.expo/` is git-ignored).
- **A literal-text rule needs no new package.** `eslint-plugin-react` 7.37.5 (already installed through
  eslint-config-expo) has `react/jsx-no-literals` with `noStrings`, `allowedStrings`, `ignoreProps` and
  `noAttributeStrings` options (`node_modules/eslint-plugin-react/lib/rules/jsx-no-literals.js:58-89`), and ESLint 9's
  flat config can also carry a project rule inline as a local plugin object. Baseline with `--rule
  '{"react/jsx-no-literals":["warn",{"noStrings":false}]}'` (JSX text children only, not props or `{'...'}`):
  coach 354 warnings in 96 files (83 under `src/app`, 271 elsewhere); client 340 in 75 files (148 under `src/app`, 192
  elsewhere). Most user-visible text is in props and constants, which this option does not see; the texts inventories
  have the full counts.

## 5. Formatting

There is no prettier configuration file and no prettier dependency anywhere in the repository. The legal build runs
prettier 3.8.1 through `npx --yes prettier@3.8.1`, or the binary in `LEGAL_PRETTIER`, with `--parser typescript
--print-width 120 --single-quote --bracket-same-line --no-config --no-editorconfig`
(`scripts/legal/lib/typescript.mjs:12-25,146-187`); a test pins the version (`scripts/legal/tests/build.test.mjs:57-60`).
With those options, `prettier --check` reports 0 differing files in `apps/coach/src`, `apps/client/src`, `scripts`,
`site` and `supabase/functions`. A generated catalogue module can use the same options to stay byte-stable, as
`legal-content.ts` does. The `npx` download needs the npm registry; offline, `LEGAL_PRETTIER` must point at a 3.8.1
binary (here `/opt/node-tools/node_modules/.bin/prettier`).

## 6. Tests that exist

All suites use `node:test` and `node:assert`; none uses a test framework package.

| Suite | Command | Tests | Time here | In CI |
|---|---|---|---|---|
| `scripts/tests/play-publish.test.mjs` | `node --test scripts/tests/*.test.mjs` | 11 | together 4.7 s | only in `store-android.yml:78-80`, on main, after the store secrets exist |
| `scripts/tests/store-check.test.mjs` | same | 12 | | same |
| `scripts/tests/web-app.test.mjs` | same | 4 | | same |
| `scripts/legal/tests/build.test.mjs` | `node --test scripts/legal/tests/*.test.mjs` | 6 | together 3.4 s | no |
| `scripts/legal/tests/cli.test.mjs` | same | 4 | | no |
| `scripts/legal/tests/content.test.mjs` | same | 25 | | no |
| `site/tests/app-links.test.mjs` | `npm test --prefix site` | 9 | together 5.2 s | `site-deploy.yml:75-76`, pull requests and main, for its paths |
| `site/tests/build.test.mjs` | same | 50 | | same |
| `site/tests/invite-core.test.mjs` | same | 12 | | same |
| `site/tests/invite-smoke.test.mjs` | same | 22 | | same |
| `site/tests/legal.test.mjs` | same | 17 | | same |
| `site/tests/e2e.mjs` (Playwright) | `node site/tests/e2e.mjs` (optional `PLAYWRIGHT`, `CHROMIUM`, `SHOTS`, `JSQR`) | 964 checks | 12.5 s | no ("Not part of `npm test` (it needs a browser)", `e2e.mjs:12`) |
| `supabase/functions/send-email/handler.test.ts` | `node --test --experimental-strip-types --no-warnings <file>` or `deno test <file>` | 21 | all three 1.2 s | no |
| `supabase/functions/send-push/apns.test.ts` | same | 20 | | no |
| `supabase/functions/turn-credentials/handler.test.ts` | same | 16 | | no |
| `node scripts/legal/build.mjs --check` | | 8 files | | no |
| `node store/check.mjs` | | passes, with two "to do before submitting" notes | | no |
| apps | none | 0 | | |

`apps/coach/src/lib/*test*` matches no file, and `git log --all` finds no test file ever committed under `apps/`.

Notes on each group:

- `scripts/tests`: `play-publish` runs `scripts/play-publish.mjs` against a fake Google Play on a local HTTP server
  (`play-publish.test.mjs:1-4,27-60`); `store-check` builds small APKs, ELF libraries and iPhone projects in temporary
  folders and makes a throwaway key with `keytool` (skipped without Java; it ran here). `web-app` reads both apps'
  `public/` files and runs `sw.js` in a `vm` sandbox.
- `scripts/legal/tests` need prettier (section 5); without network and without `LEGAL_PRETTIER` they fail.
  `build.test.mjs:15-23` requires both apps' `legal-content.ts` to equal a fresh build byte for byte and to be the
  same bytes in both apps.
- `site/tests`: `helpers.mjs:36-40` builds the site into a temporary folder for every suite; `app-links` loads both
  apps' `app.config.js` (needs the apps' `node_modules`). `invite-smoke` runs the built invite page script against a
  fake DOM. `e2e.mjs` serves the build with `site/lib/serve.mjs` and checks, on a 360 px Android phone, a 390 px iPhone
  and a 1280 px computer, light and dark, and with text at 1.3x: no sideways scrolling, nothing outside the screen, no
  clipped text, words at least 8 px from the edges, tap targets at least 44 px, contrast 4.5:1 (3:1 for large text),
  fonts and images loaded, no outside requests, no console errors, no CSP violations (`e2e.mjs:120-288`); the invite
  page in English, Afrikaans and Arabic, including `dir="rtl"` (`e2e.mjs` around lines 435-475). It is the
  repository's only browser harness and the natural template for an app screenshot sweep.
- `supabase/functions` tests inject `fetch` fakes; "Nothing leaves the machine" (`handler.test.ts:1-2`).

What the existing tests pin that Release C will touch:

| Test | What it fixes in English or in one language |
|---|---|
| `scripts/tests/web-app.test.mjs:19-41` | the web manifest's `name`, `short_name` and `description` equal `store/listings/en.json` (Microsoft listing) |
| `scripts/tests/web-app.test.mjs:84-120` | the offline page says `<h1>No connection</h1>`, "`<name>` couldn’t reach the internet." and "Try again" (`apps/*/public/sw.js:26,64-66`, `lang="en"`) |
| `scripts/tests/play-publish.test.mjs:513-529` | release notes per language from `store/whats-new/<code>.txt`; the repository has only `en.txt`. `scripts/play-publish.mjs:34-59` already maps 19 codes to Play's names (`he` to `iw-IL`, `no`/`nb` to `no-NO` ...) and passes any other code through (`zu` stays `zu`) |
| `store/check.mjs:19` | reads only `store/listings/en.json` |
| `scripts/legal/tests/build.test.mjs:15-36` | the English legal module and the attorney's copy, byte for byte (DECISIONS.md: binding English legal text does not change in this release) |
| `site/tests/build.test.mjs:199` | "every page has one h1, a title, a description, English, and ids used once" |
| `site/tests/legal.test.mjs:69` | "every page says the English text is the one that applies" |
| `site/tests/invite-core.test.mjs:103` | "the site has English, Afrikaans and Arabic" (a new invite language changes this test) |

The site already has a working language-file check that a catalogue check can copy: `site/build.mjs:77-94` refuses a
language whose file does not have exactly the keys of `en.json` or has an empty value, and
`site/src/i/l/index.json` lists the languages plus `"rtl": ["ar", "fa", "he", "ur"]` (no `ps` for Pashto or `ckb` for
Sorani Kurdish, both among the 12 extra languages in DECISIONS.md item 14).

## 7. GitHub workflows

| Workflow | Starts on | Runs | JS checks |
|---|---|---|---|
| `android-check.yml` (Android build check) | pull requests touching `apps/**`, `.github/workflows/android-*.yml`, `store/permissions-*.txt`, `scripts/store-check.mjs`; by hand (lines 8-15) | matrix coach/client x with/without Firebase: `npm ci`, `expo prebuild --platform android --no-install` (71), notification wiring greps (72-85), `gradlew assembleRelease` arm64 only (87-89), `store-check.mjs permissions` and `pages` (92-99) | none |
| `android-apps.yml` (Android apps) | by hand only (19-25) | business-details check of `legal-content.ts` (62-81), version code, prebuild, `assembleRelease` (106-108), GitHub release from main (116-152) | none |
| `store-android.yml` | by hand, main only (27-28, 72-74) | `node --test scripts/tests/*.test.mjs` (78-80), Play version, bundle and APK, signer, permissions, 16 KB checks, upload with `store/listings/en.json` title and `store/whats-new` notes (231-233) | `scripts/tests` only |
| `store-ios.yml` | by hand, main only (20-21) | prebuild iOS, `store-check.mjs ios` and `privacy` (122-128), `eas build --auto-submit` (147) | none |
| `make-upload-key.yml` | by hand | makes the Android upload key as secrets | none |
| `web-deploy.yml` (Web apps) | push to main touching `apps/client/**`, `apps/coach/**` or itself; by hand (12-19) | `npm ci`, `expo export --platform web --output-dir dist` (78-82), manifest and service-worker checks (84-91), `_headers` (94-100), Wrangler publish to Cloudflare Pages (101-132) | none (an export that fails to bundle stops it) |
| `site-deploy.yml` (Website) | push to main and pull requests touching `site/**`, the client app's `legal-content.ts`, `privacy-policy.tsx`, `invite-code.ts` or `public/fonts/**` (15-34); by hand | `npm ci` in site and both apps (67-74), `npm test --prefix site` (75-76), `node site/build.mjs` (79-80), publish from main | site Node tests |

Every workflow uses `actions/checkout@v4`, `actions/setup-node@v4` with `node-version: 22`, and npm caching keyed on
the app's `package-lock.json`. Nothing builds the apps' web export on a pull request: `web-deploy.yml` runs on main
only. A pull request that changes only app code gets the Android Gradle build and nothing else.

## 8. Web export

- Command: `npx expo export --platform web --output-dir dist` (`.github/workflows/web-deploy.yml:82`). `app.json`
  `web.output` is `"single"` (`apps/*/app.json:26`): one `index.html` for every route; the host serves it for unknown
  paths.
- Here (output into a scratch folder): coach 43.4 s with a cold Metro cache, 1,286 modules, entry bundle 3.1 MB; client
  14.7 s with a warm cache, 1,242 modules, 2.9 MB. Each also produced a 45 KB chunk `index-*.js` holding
  expo-camera's `BarcodeDetector`: a dynamic `import()` becomes its own web chunk, so per-language catalogues could load
  on demand on the web. (Native bundling of `import()` was not checked.)
- Output: `_expo/static/js/web/*.js`, `assets/`, `favicon.ico`, `metadata.json`, and everything in `public/`:
  `index.html`, `manifest.webmanifest`, `sw.js`, `fonts/*.woff2`, `icons/`.
- `public/index.html` is a template: `<html lang="%LANG_ISO_CODE%">` and `<title>%WEB_TITLE%</title>`
  (`public/index.html:2,7`). Expo fills the language from `app.json` `web.lang`, default `'en'`
  (`node_modules/expo/node_modules/@expo/cli/build/src/start/server/webTemplate.js:53,81-82`); neither app sets it, so
  the export says `<html lang="en">` for everyone. A runtime language must set `document.documentElement.lang` and `dir`
  itself. The inline script that picks the theme before the app loads reads `localStorage['valtrix.settings']`
  (`public/index.html:24-34`); the same place could set `lang` and `dir` before first paint.
- `public/manifest.webmanifest:6-7`: `"lang": "en"`, `"dir": "ltr"`; its name and description must equal the English
  Microsoft listing (section 6).
- `public/sw.js` writes the offline page into the worker: `<html lang="en">`, "No connection", "Try again" (lines
  25-70).
- Web fonts: five Latin-subset WOFF2 files, about 90 KB, preloaded and declared with `font-display: swap`
  (`public/index.html:16-22,37-66`); the font stacks fall back to `system-ui` (`constants/theme.ts:243-244`).
- The workflow adds `_headers` for `sw.js`, the manifest and `index.html` (`web-deploy.yml:94-100`).

## 9. Playwright and the browser in this container

- `require('playwright')` works from any folder: `NODE_PATH=/usr/local/lib/node_modules_global`, a link to
  `/opt/node22/lib/node_modules`, whose `playwright` entry links to `/opt/node-tools/node_modules/playwright` (1.63.0).
  `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers` holds `chromium-1243`, `chromium_headless_shell-1243` and `ffmpeg-1011`.
  `/usr/bin/google-chrome` is a wrapper that runs `/opt/pw-browsers/chromium`, adding `--no-sandbox` for root.
  `chromium.launch()` with no options starts Chromium 153.0.8010.12; a page with `<html dir="rtl" lang="ar">` reports
  `direction: rtl`.
- `node site/tests/e2e.mjs` passes here unchanged (964 checks, 12.5 s; without `JSQR` it skips reading the QR code back).
- **Both app web exports run in it.** Served from a scratch folder with a single-page fallback, every request outside
  `127.0.0.1` aborted, 360 x 780 phone viewport: each app draws its welcome screen in about 4.3 s (coach: "FOR
  PERSONAL TRAINERS / COACH MORE. ADMIN LESS." and the 14-day trial button; client: "WITH YOUR PERSONAL TRAINER / RISE
  WITH YOUR TRAINER."), no page errors, no sideways scroll. The only console errors are the two aborted requests to the
  Supabase project named in `apps/*/.env`. The Supabase URL and key are inlined at export time from `.env`
  (`lib/supabase.ts:11-12`; the export log says "env: load .env"), so a sweep past the welcome screen needs either
  `context.route()` answers for that host (the site suite already aborts outside requests with `context.route`,
  `e2e.mjs:103-107`) or an export made with a fake `EXPO_PUBLIC_SUPABASE_URL`.
- Setting `dir="rtl"` on `<html>` before the coach app loads: the welcome screen's rows lay out right to left (the logo
  and the "01, 02, 03" numbers move to the right) but every English text stays left-aligned and the background V
  (`position: absolute; right: -180`, `app/(auth)/index.tsx:72-74`) does not move. Section 11 explains why.
- What a web sweep cannot show the same as a phone:
  - `adjustsFontSizeToFit` and `minimumFontScale` do nothing on the web: react-native-web 0.21.3 has no code for them
    (no match in `node_modules/react-native-web/dist`). Text that shrinks to fit on a phone is cut with an ellipsis on
    the web (13 places: 6 in coach, 7 in client).
  - Left and right styles flip on phones but not on the web (section 11).
  - Fonts: the container has no Noto fonts. Chromium here draws Arabic, Urdu, Pashto and Persian in DejaVu Sans; Hebrew
    in Liberation Sans; Hindi, Bengali and Tamil in FreeSans; Amharic and Tigrinya in FreeSerif; Telugu, Burmese and
    Khmer in the bitmap font Unifont; Thai in Loma; Japanese, Korean and Chinese in WenQuanYi Zen Hei; Cyrillic, Greek,
    Yoruba and Venda in the locally installed Inter (read with `CSS.getPlatformFontsForNode`). Widths and line heights
    in screenshots of those scripts will differ from phones.
- GitHub's runners do not have Playwright. `site/tests/e2e.mjs:21` takes its path from `PLAYWRIGHT`; nothing in the
  repository pins a Playwright version or installs browsers.

## 10. Layout system

### 10.1 Theme tokens (`constants/theme.ts`, both apps)

The two files differ only in colours and comments (lines 3-4, 116-158, 188-189) and in `Layout.maxCoachWide`, which only
the coach has (coach line 351). Everything below has the same line numbers in both.

- Colours: `ACCENTS` (eight accents, each with `color`, `pressed`, `on`, `ink` per scheme; lines 8-65), `BRAND` (71-77),
  `BASES` per scheme (121-171), `palette()` (173-183). `Colors` is one live object (189) that `applyTheme()` overwrites
  (193-196); `themed()` wraps `StyleSheet.create` in a `Proxy` that rebuilds the sheet the first time it is read after a
  theme change (200-213). The settings provider changes theme by swapping the palette, remounting everything under a
  React `key`, and restoring the navigation state (`lib/settings.tsx:170-209` in coach). That is the existing pattern
  for "switching at runtime without a restart"; a language or direction switch could use the same remount.
- `Fonts` (246-252): `ChakraPetch-Bold`, `ChakraPetch-SemiBold`, `Inter-Regular`, `Inter-Medium`, `Inter-SemiBold`; on
  the web each name is followed by the system stack (243-244). The weight is in the family name, and `ui.tsx` maps an
  older `fontWeight` to a family (`ui.tsx:104-110`).
- `Spacing` (331-343): 4, 8, 16, 24, 32, 64 and `tight` 12, `gutter` 20, `section` 32, `hero` 48.
- `Layout` (345-356): `rowHeight` 64, `rowHeightCompact` 56, `touch` 44, `maxClient` 640, `maxCoach` 720,
  `maxCoachWide` 1080 (coach), `maxWelcome` 480, `maxForm` 560, `sidebar` 232, `wide` 1024.
- `Radius` (358-364): 8, 12, 16, 24, 999.

### 10.2 Type scale (`constants/theme.ts:257-326`)

| Name | Font | Size / line height | Letter spacing | Case | Grows past 130 % text size |
|---|---|---|---|---|---|
| `display` | Chakra Petch Bold | 40 / 46 | 0.4 | uppercase (280) | no |
| `largeTitle` | Chakra Petch SemiBold | 28 / 32 | 0.3 | uppercase (288) | no |
| `title` | Chakra Petch SemiBold | 22 / 26 | 0.2 | uppercase (296) | no |
| `stat` | Chakra Petch SemiBold | 28 / 32 | 0 | as written | no |
| `headline` | Inter SemiBold | 17 / 22 | -0.2 | | yes |
| `rowTitle` | Inter Medium | 16 / 22 | -0.1 | | yes |
| `body` | Inter Regular | 16 / 24 | -0.1 | | yes |
| `callout` | Inter Regular | 15 / 21 | -0.1 | | yes |
| `footnote` | Inter Regular | 13 / 18 | 0 | | yes |
| `label` | Inter SemiBold | 12 / 16 | 1 | uppercase (310) | no |
| `button` | Inter SemiBold | 16 / 20 | -0.1 | | yes |
| `tab` | Inter Medium | 11 / 15 | 0.1 | | no |
| `timer` | Inter SemiBold | 56 / 60 | -1 | tabular numbers | yes |

- "Grows" column: `ui.tsx:112` caps `display`, `largeTitle`, `title`, `stat`, `label` and `tab` at a 1.3 font-size
  multiplier (applied at `ui.tsx:135`).
- On Android, `display`, `largeTitle`, `title`, `stat`, `label`, `button` and `tab` also set `includeFontPadding:
  false` (`theme.ts:255`). With fixed line heights this trims the room tall scripts (Thai, Burmese, Devanagari,
  Arabic marks) need; not checked on a phone.
- "Chakra Petch ... is for short uppercase words and static numbers only" (`theme.ts:272-273`). Uppercasing is done by
  `textTransform` in four variants only; there is no other `textTransform` in either app. Use counts (occurrences of
  `variant="x"`, `variant: 'x'` or `Type.x`): coach `label` 54, `title` 16, `largeTitle` 6, `display` 1; client
  `label` 34, `title` 17, `largeTitle` 7, `display` 2.
- `letterSpacing` outside the scale: `components/avatar.tsx:41` (0.5, both apps), client
  `components/invite-code-sheet.tsx:217` (1) and `app/(auth)/index.tsx:251` (1.5).

### 10.3 `components/ui.tsx` (same bytes in both apps)

What each shared component does with text width and direction:

| Component | Lines | Fit and direction behaviour |
|---|---|---|
| `fitFont(label, width, base, fontScale)` | 53-58 | font size that fits `label` on one line, assuming each character is 0.62 em of Inter; floor at 0.75 x base. Counts UTF-16 code units, so it is wrong for CJK (about 1 em per character), combining marks and other fonts |
| `Text` | 117-142 | variant plus tone; caps the six display variants at 1.3 (112, 135) |
| `Button` | 159-264 | sizes `large` 52 / 24 px padding, `medium` 44 / 20, `small` 36 / 14 (171-175); the label wraps by default; `oneLine` keeps one line and shrinks to 0.75 (251-254) |
| `TextLink` | 267-308 | `end` aligns right with `marginRight: -8` (1524-1528) |
| `TextField` | 373-446 | label plus " (optional)" appended as a separate English text (411); prefix such as "R" (`prefix` prop); password eye button at the right end (`paddingRight: 0`, 1571) |
| `SearchField` | 448-502 | clear button over the right end (`marginRight: -12`, 1614) |
| `Segmented` | 514-604 | one font size for all labels, from the longest label's `.length` (543-544); `numberOfLines={1}` plus shrink to 0.8 (596-598); four options go two to a row above 1.15 text size (530); the moving pill is placed with `left: 3` (1629) and `translateX` 0 to `last * segment` (559-560) |
| `Toggle` | 610-666 | knob slides with `translateX` 0 to 20 (657) |
| `ErrorText`, `Notice` | 668-750 | icon then text in a row; a stacked Notice indents its button with `marginLeft: 32` (741) |
| `Card`, `Group`, `groupedItem` | 752-847 | symmetric paddings and radii |
| `Divider` | 849-851 | `marginLeft: inset` (850) |
| `ListRow` | 865-965 | `paddingLeft` on the row, `marginRight` after the leading item, `paddingRight` on the body (1720-1733); title 1 line (2 above 1.15 text size), subtitle 1 line (2) (902-930); trailing at most 45 % wide (1740-1743); `chevron-forward` (939) |
| `Section` | 967-1014 | uppercase `label` title; action with `chevron-forward` (1002) and right-side margins (1765-1767) |
| `PageHeader` | 1020-1072 | `largeTitle` at most 2 lines (1037); eyebrow `label` 1 line (1064); action buttons pulled right with `marginRight: -10` (1786) |
| `Shortcuts` | 1075-1135 | all labels sized to the longest (1081, 1108), 1 line, shrink to 0.8 (1124-1126) |
| `StatusDot`, `StatusPill` | 1148-1181 | 1 line; the pill is a fixed 24 px high (1827) and caps at 1.3 (1173) |
| `StatStrip` | 1184-1260 | value 1 line, shrink to 0.7 (1219-1221); smaller sizes chosen by the longest value's character count against a "room" of 3 to 5 characters (1203-1207); label 2 lines (1230); dividers are `borderLeftWidth` with the left radii removed (1856-1861) |
| `ProgressBar` | 1263-1301 | fill grows with `scaleX` from `transformOrigin: 'left'` (1293-1294) |
| `EmptyState` | 1469-1503 | centred; message `maxWidth: 320` (1882), action `minWidth: 200` (1886) |
| `SkeletonRows` | 1404-1466 | `accessibilityLabel="Loading"` |

### 10.4 Text that must fit

- **Tab bars.** Five tabs share a phone's width. Labels use the `tab` variant (11 px), one line, no shrinking
  (`app/(app)/(tabs)/_layout.tsx:50-56` in both apps). The coach bar sizes every label to fit the English word
  "Calendar" in `width / 5 - 10` (`coach (tabs)/_layout.tsx:108`); the client bar does not size them at all. The bar is
  57 px of content plus the label growth (`coach :62,120`, `client :57,80`). English labels: coach Home, Clients,
  Programs, Calendar, Chat (Reels in the wide sidebar only) (`coach :170-195`); client Home, Plan, Nutrition, Chats,
  Reels (`client :128-142`). DECISIONS.md picks "Food" for the client's Nutrition tab. On a window 1024 px or wider the
  tabs move to a 232 px sidebar on the left with 15 px labels (`coach :103,111-118,153-165,227-232`).
- **Stack headers.** Inter SemiBold 17 (`app/(app)/_layout.tsx:44`, both apps; `app/(app)/owner/_layout.tsx:61`),
  back button with no title (`headerBackButtonDisplayMode: 'minimal'`, `headerBackTitle: 'Back'`, `:46,49`). Titles
  in the layouts: coach 36 plus 11 in the owner centre, client 26 plus 11. The longest English titles are "Privacy and
  blocked people" (26 characters, `coach app/(app)/_layout.tsx:91`), "Messages from Voltrix" (21) and "Account and
  password" (20). DECISIONS.md picks "short header titles" for the English freeze.
- **Page headers** inside tabs: `PageHeader` with an uppercase `largeTitle` (28 px Chakra Petch) at most 2 lines.
- **Buttons** wrap unless `oneLine` (used once: client `components/today-card.tsx:119`).
- **Fixed widths holding text** (numeric `width`, `minWidth` or `maxWidth` of 48 or more: coach 62, of which 46 are not
  squares; client 58 and 40). The ones with words in them:
  - call controls: label under a 68 px circle in an 80 px column, 13 px text (`app/(app)/call.tsx:934-950`, both);
  - stepper value `minWidth: 92` (`components/stepper.tsx:48`, coach);
  - progress table columns `minWidth: 76` and `84`, right-aligned (`components/client-progress.tsx:612-624`, coach);
  - session times `minWidth: 54` (`components/session-row.tsx:116-118`, `app/(app)/(tabs)/calendar.tsx:413-415`, coach),
    and the join button indented by `Spacing.gutter + 54 + Spacing.tight` (`session-row.tsx:126`);
  - weekday chips `minWidth: 52` (`components/days-form.tsx:172`, coach);
  - on-video buttons `minWidth: 120` (`components/on-video-button.tsx:30`, coach);
  - row action placeholder `width: 88` (`components/row-action.tsx:80`, coach);
  - `EmptyState` message `maxWidth: 320`, action `minWidth: 200` (`ui.tsx:1882,1886`).
- **Truncation.** `numberOfLines`: coach 70 in 41 files, client 64 in 30 files. `adjustsFontSizeToFit`: coach 6 in 3
  files, client 7 in 4 (ignored on the web, section 9). `maxFontSizeMultiplier`: coach 8 in 5 files, client 19 in 11.
- **Sizes computed from English.** `fitFont`'s 0.62 em per character (`ui.tsx:56`); the coach tab bar's "Calendar"
  (`(tabs)/_layout.tsx:108`); the coach home shortcuts' longest English label (`app/(app)/(tabs)/index.tsx:126,997`);
  `StatStrip`'s character room (`ui.tsx:1205`); the client home email fit (`app/(app)/(tabs)/index.tsx:1065-1066`).

### 10.5 Fonts and scripts

- Phone fonts: full TTFs in `assets/fonts` (Inter about 410 KB each, Chakra Petch about 78 KB each), loaded with
  `useFonts`; a font that fails or takes more than 3 s falls back to the system font (`app/_layout.tsx:28-37`, coach).
- Web fonts: Latin subsets (section 8).
- Coverage by fontconfig's language tables (`fc-query`), for the languages DECISIONS.md names and a few large ones:

| File | Missing |
|---|---|
| `assets/fonts/Inter-Regular.ttf` | `af` (only for the old letter `ŉ`) |
| `assets/fonts/ChakraPetch-Bold.ttf` | `ve`, `ha`, `yo`, `ga`, `ru`, `uk`, `el` |
| `public/fonts/Inter-Regular.woff2` and `ChakraPetch-Bold.woff2` | `af`, `nso`, `tn`, `ve`, `ha`, `yo`, `ig`, `ga`, `mt`, `ku-tr`, `tr`, `vi`, `ru`, `uk`, `el`, `pl`, `cs`, `ro`, `hu` |

  isiZulu, isiXhosa, Sesotho, Xitsonga, siSwati and isiNdebele are covered by all four. Arabic, Urdu, Pashto,
  Sorani, Tigrinya, Amharic and every Indic, East Asian and South-East Asian script are covered by none: phones and
  browsers fall back to system fonts glyph by glyph. DECISIONS.md items 16 and 17 (an Arabic heading font under 1 MB,
  an Urdu font) are not started.

## 11. Right-to-left

### 11.1 What each platform does with today's code

Read from the installed sources; not run on a phone.

- **Android.** RTL needs `android:supportsRtl="true"`, which Expo's template writes
  (`node_modules/expo/template.tgz`, `android/app/src/main/AndroidManifest.xml:22`; the same line is in
  `@expo/config-plugins/build/plugins/withAndroidBaseMods.js:78`). React Native then lays out RTL when RTL is allowed
  (default `true`) and the device language is RTL, or when forced
  (`react-native/ReactAndroid/src/main/java/com/facebook/react/modules/i18nmanager/I18nUtil.kt:22-24,40-41,55-67`), and it
  swaps `left` and `right` styles by default (`I18nUtil.kt:47-48`). Nothing in either app calls `I18nManager`, so an
  Android phone set to an RTL language probably shows today's English app mirrored.
- **iPhone.** RTL is allowed by default and left/right swapping is on (`React/Modules/RCTI18nUtil.m:20,47-54`), but the
  app's own language decides (`RCTI18nUtil.m:99-103`: `defaultWritingDirectionForLanguage:nil`). The Expo template's
  project has `developmentRegion = en` and no `CFBundleLocalizations`, so the app runs in English and left to right on
  any phone until localisations are declared (template `ios/HelloWorld.xcodeproj/project.pbxproj:134-136`,
  `ios/HelloWorld/Info.plist:7-8`).
- **Web (react-native-web 0.21.3).** `I18nManager.getConstants()` always returns `isRTL: false`
  (`dist/exports/I18nManager/index.js`). Physical keys (`marginLeft`, `left` ...) are written as they are; only logical
  keys (`marginStart`, `start`, `textAlign: 'start'` ...) are compiled to a left and a right version and chosen by the
  writing direction in context (`dist/exports/StyleSheet/compiler/index.js`, the `PROPERTIES_I18N` and
  `PROPERTIES_VALUE` branches). That context comes only from a `View` or `Text` with a `dir` or `lang` prop
  (`dist/exports/createElement/index.js`: it wraps the element in a `LocaleProvider`; default `ltr`,
  `dist/modules/useLocale/index.js`). `flexDirection: 'row'` follows the CSS `direction` inherited from the page. Every
  top-level `Text` gets `dir="auto"` unless told otherwise (`dist/exports/Text/index.js:106-108`), so English text under
  an RTL page stays left-aligned. `isLocaleRTL` knows Arabic, Hebrew, Persian, Sorani, Urdu, Pashto and others
  (`dist/modules/useLocale/isLocaleRTL.js`).
- Consequence: on phones, physical and logical keys both flip; on the web, only logical keys flip, and only under a
  root `View dir="rtl"` (or `lang="ar"`). Setting `<html dir>` alone flips rows but not logical keys, which is what the
  smoke run showed (section 9).

### 11.2 Counts per app

From the syntax-tree scan (object keys only; three non-style keys named `left` are left out: coach
`components/app-status.tsx:9,19` and `lib/clients.ts:53`, status words). "One-sided" means the same object has no
mirror key with the same value; `left: 0, right: 0` or a top-left plus top-right radius pair counts as symmetric.

| | coach | client |
|---|---|---|
| Files scanned | 294 | 252 |
| Physical side keys, all | 150 | 166 |
| of which symmetric pairs | 50 | 56 |
| **one-sided** (flip on phones, not on the web) | **100 in 37 files** | **110 in 35 files** |
| `left` / `right` | 20 / 19 one-sided (43 / 39 in all, 22 and 25 files) | 18 / 13 (41 / 36, 20 and 21 files) |
| `marginLeft` / `marginRight` | 11 / 15 (9 and 11 files) | 15 / 13 (12 and 9 files) |
| `paddingLeft` / `paddingRight` | 13 / 13 (12 and 11 files) | 19 / 13 (17 and 11 files) |
| `borderLeftWidth`, `borderLeftColor`, `borderRightColor` | 1, 2, 2 | 6, 7, 2 |
| Corner radii one-sided | 4 | 4 |
| Logical keys (`marginStart`, `end`, `start`) | `marginStart` 2 (tab labels), badge `end: -12` 1 | `marginStart` 2, `end` 1 |
| `textAlign: 'right'` | 7 in 6 files | 4 in 4 files |
| `textAlign: 'left'` | 0 | 0 |
| `textAlign: 'center'` | 71 in 46 files | 70 in 43 files |
| `row-reverse` | 0 | 0 |
| `flexDirection: 'row'` | 160 in 70 files | 171 in 67 files |
| `direction: 'ltr'` | 1 (`components/email-code.tsx:380`, the code boxes) | 1 (same file) |
| `translateX` | 2 in 1 file (`ui.tsx:559-560,657`) | same |
| `transformOrigin: 'left'` | 1 (`ui.tsx:1293`) | same |
| `I18nManager`, `writingDirection`, `dir=` | 0 | 0 |
| Chevron and arrow icons | 24 (`chevron-forward` 13, `chevron-back` 11 ... see appendix B; `arrow-back` 2) | 20 (12, 9 ...) |
| Horizontal lists (`horizontal`) | 3 | 4 |
| `inverted` list | 1 (`app/(app)/chat/[id].tsx:487`) | 1 (same) |

Plain `grep -o` counts over the same files, as a cross-check (they also catch comments, type declarations and the three
status keys): coach `marginLeft` 11, `marginRight` 15, `paddingLeft` 13, `paddingRight` 13, `left:` 47, `right:` 41,
`textAlign` 90 (71 center, 7 right, 12 are `textAlignVertical`), `row-reverse` 0; client 15, 13, 19, 13, 41, 38, 82
(70 center, 4 right, 8 `textAlignVertical`), 0. The full list of one-sided keys is appendix A.

### 11.3 What will not flip by itself on either platform

| What | Where | Effect in RTL |
|---|---|---|
| Segmented pill | `ui.tsx:559-560` (`translateX` 0 to `last * segment`), `ui.tsx:1629` (`left: 3`) | on phones the segments reverse and `left` swaps, but the pill still slides rightwards: it sits under the wrong option |
| Toggle knob | `ui.tsx:657` (`translateX` 0 to 20) | the knob moves right for "on" whatever the direction |
| ProgressBar | `ui.tsx:1293` (`transformOrigin: 'left'`) | fills from the left |
| Chevrons and arrows | appendix B | Ionicons are not mirrored; `chevron-forward` in every pressable `ListRow` (`ui.tsx:939`) and `Section` action (`ui.tsx:1002`) points the wrong way |
| Story tap zones | `app/(app)/stories/[author].tsx:258` (coach), `:264` (client): `pageX < width / 3` goes back | the left third goes back in RTL too |
| Charts | `components/line-chart.tsx:145-169` (points and segments placed with `left` computed from x), `components/day-summary.tsx:163-188` (ring halves with `left` and rotation) | on phones the computed `left` values are swapped, so the line is mirrored point by point while the axis labels (`line-chart.tsx:207-211`, `textAlign: 'right'`) move too; needs a decision whether time runs right to left |
| Edge fades of a horizontal scroller | coach `components/session-form.tsx:969-976` (reads `contentOffset.x`) | scroll offsets in RTL differ by platform; not checked |
| Wide-window sidebar | `(tabs)/_layout.tsx` coach `:155`, client `:116` (`tabBarPosition: 'left'`), border `:117` / `:77` | stays on the left |
| Web column headers | `app/(app)/_layout.tsx:25-33` (both): `headerLeftContainerStyle.paddingLeft` and `headerRightContainerStyle.paddingRight` | equal values, so harmless |

### 11.4 What must not flip

- The brand V: `components/v-mark.tsx:31,38` (`left` positions with `skewX` of ±16.17 degrees), the tab indicator's
  slanted bar (`(tabs)/_layout.tsx` coach `:216-220`, client `:163-167`, "the angle of the V's rising stroke"), the
  logos placed with `marginLeft: -12` (`components/auth-page.tsx:80` coach, `:103` client; `app/(auth)/index.tsx:95`
  coach, `:213` client; `components/legal/terms-gate.tsx:355`). On phones these are swapped automatically.
- The email code boxes already pin `direction: 'ltr'` (`components/email-code.tsx:380`). Phone numbers, invite codes,
  amounts with their currency and times in fixed columns need the same decision.

## 12. Rules in `apps/*/AGENTS.md` (same bytes in both)

- Read the major version of `expo` in `package.json` and the matching versioned docs before touching an Expo, EAS or
  React Native API (lines 3-9). (Fetching the docs needs the network, which this task's rules do not allow.)
- Add packages with `npx expo install <package>`, never `npm install` (line 16); use `npx expo install --fix` and
  `npx expo-doctor` for version problems (20-21). Adding `expo-localization` this way needs the npm registry.
- "Run lint and typecheck before declaring any task done": `npx expo lint`, `npx tsc --noEmit` (18-19, 24).
- Routes live in `src/app/`; components, hooks and utilities stay outside it (28).
- `ios/` and `android/` are generated (Continuous Native Generation); configure native behaviour in `app.json` and
  config plugins (39), which is what `config/i18n.js` is for.
- Expo Go carries only its bundled native modules; a library with native code needs a development build (40).
- Prefer Expo modules over third-party libraries (41).

## 13. What only a phone can answer

- Whether an Android phone set to an RTL language already mirrors today's app (section 11.1), and what
  `Locale.getAvailableLocales()[0]` returns there (`I18nUtil.kt:67`).
- How `I18nManager.forceRTL` or `allowRTL` behaves without a restart, and how long a full remount takes on a real phone.
- `adjustsFontSizeToFit` on Android, `includeFontPadding: false` with tall scripts, and fallback fonts for scripts the
  bundled fonts lack.
- Whether `letterSpacing` (label 1, display 0.4) breaks Arabic letter joining on iOS and Android.
- Horizontal `ScrollView` start position and `contentOffset.x` in RTL on each platform.
- Hermes `Intl` (see `formats.md`).

## Appendix A: one-sided left and right styles

"both" means the file is byte-identical in the two apps and the line holds in each. Objects whose left and right keys
are in two different objects (such as the header containers in `app/(app)/_layout.tsx:29-30`) are listed even when the
values match.

| App | File | Line, key, value |
|---|---|---|
| client | `app/(app)/_layout.tsx` | 29 paddingLeft inset; 30 paddingRight inset |
| coach | `app/(app)/_layout.tsx` | 29 paddingLeft inset; 30 paddingRight inset |
| client | `app/(app)/(tabs)/_layout.tsx` | 77 borderRightColor Colors.border; 163 left 4; 182 paddingLeft 20 |
| coach | `app/(app)/(tabs)/_layout.tsx` | 117 borderRightColor Colors.border; 216 left 4; 235 paddingLeft 20 |
| client | `app/(app)/(tabs)/index.tsx` | 1093 paddingLeft Spacing.three; 1094 paddingRight Spacing.one; 1117 marginLeft 'auto' |
| client | `app/(app)/(tabs)/nutrition.tsx` | 218 marginRight Spacing.two; 229 marginLeft -14; 498 marginLeft Spacing.three; 500 paddingRight Spacing.three |
| client | `app/(app)/(tabs)/plan.tsx` | 930 paddingLeft Spacing.tight; 931 borderLeftWidth 2; 932 borderLeftColor Colors.borderStrong |
| coach | `app/(app)/(tabs)/programs.tsx` | 498 right Spacing.gutter |
| client | `app/(app)/(tabs)/reels.tsx` | 358 paddingLeft Spacing.gutter; 359 paddingRight Spacing.two |
| coach | `app/(app)/(tabs)/reels.tsx` | 343 paddingLeft Spacing.gutter; 344 paddingRight Spacing.two |
| both | `app/(app)/call.tsx` | 901 right Spacing.three |
| both | `app/(app)/chat/[id].tsx` | 872 borderBottomRightRadius 6; 876 borderBottomLeftRadius 6; 1034 right Spacing.three |
| coach | `app/(app)/clients/[id]/index.tsx` | 745 marginRight Platform.OS === 'web' ? Spacing.tight : 0 |
| coach | `app/(app)/exercises/index.tsx` | 109 marginRight Spacing.gutter - 2 |
| coach | `app/(app)/programs/[id].tsx` | 710 marginRight Platform.OS === 'web' ? Spacing.tight : 0; 725 right Spacing.gutter |
| client | `app/(app)/progress/index.tsx` | 295 marginRight -Spacing.tight; 689 marginLeft -14 |
| client | `app/(app)/stories/[author].tsx` | 402 right Spacing.three; 424 left 0; 465 paddingLeft Spacing.two; 504 marginRight 'auto' |
| coach | `app/(app)/stories/[author].tsx` | 390 right Spacing.three; 412 left 0; 453 paddingLeft Spacing.two; 492 marginRight 'auto' |
| coach | `app/(app)/templates/[slug].tsx` | 416 marginLeft Spacing.gutter + 36 + Spacing.tight; 417 paddingRight Spacing.gutter |
| client | `app/(app)/workouts/[id].tsx` | 370 paddingLeft Spacing.tight; 371 borderLeftWidth 2; 372 borderLeftColor Colors.borderStrong; 377 paddingLeft Spacing.gutter; 383 marginRight Spacing.tight; 395 paddingRight Spacing.gutter |
| coach | `app/(app)/workouts/[id].tsx` | 657 marginRight Platform.OS === 'web' ? Spacing.tight : 0 |
| client | `app/(app)/workouts/live.tsx` | 858 paddingLeft Spacing.tight; 860 borderLeftWidth 2; 861 borderLeftColor Colors.borderStrong |
| client | `app/(app)/workouts/log/[id].tsx` | 236 paddingLeft Spacing.tight; 238 borderLeftWidth 2; 239 borderLeftColor Colors.borderStrong |
| client | `app/(auth)/index.tsx` | 188 right -180; 213 marginLeft -12 |
| coach | `app/(auth)/index.tsx` | 74 right -180; 95 marginLeft -12 |
| both | `components/announcement-banner.tsx` | 78 paddingRight Spacing.two |
| client | `components/auth-page.tsx` | 103 marginLeft -12 |
| coach | `components/auth-page.tsx` | 80 marginLeft -12 |
| both | `components/chat-list.tsx` | 201 paddingLeft Spacing.gutter; 211 paddingRight Spacing.gutter; 232 marginLeft Spacing.one |
| both | `components/chips.tsx` | 147 right 0 |
| coach | `components/client-nutrition.tsx` | 296 marginLeft -Spacing.three |
| coach | `components/client-overview.tsx` | 953 paddingLeft Spacing.gutter; 954 marginRight Spacing.tight; 955 paddingRight Spacing.gutter |
| coach | `components/client-plan.tsx` | 775 marginRight -Spacing.two; 785 right Spacing.gutter |
| both | `components/comments-sheet.tsx` | 762 right Spacing.two; 781 paddingLeft Spacing.gutter; 782 paddingRight Spacing.two; 838 marginRight -4 |
| client | `components/day-strip.tsx` | 156 right 0 |
| both | `components/day-summary.tsx` | 163 left 0; 165 left half; 170 left -half; 171 borderLeftColor color; 180 left 0; 185 left 0; 187 borderRightColor color |
| client | `components/elapsed-clock.tsx` | 28 marginRight Spacing.two |
| both | `components/email-code.tsx` | 433 marginLeft -Spacing.two; 436 marginRight -Spacing.two; 437 marginLeft 'auto' |
| client | `components/exercise-card.tsx` | 132 marginRight -Spacing.two; 558 paddingLeft 28 + Spacing.two; 610 marginLeft -14 |
| coach | `components/header-button.tsx` | 34 marginRight Platform.OS === 'web' ? Spacing.tight : 0 |
| both | `components/legal/terms-gate.tsx` | 338 right -180; 355 marginLeft -12; 382 paddingLeft Spacing.gutter; 406 paddingRight Spacing.gutter |
| both | `components/line-chart.tsx` | 145 left INSET + i * 10; 159 left (a.x + b.x) / 2 - length / 2; 169 left p.x - 3; 207 left 0; 208 right Spacing.one; 250 paddingLeft GUTTER |
| coach | `components/needs-you-row.tsx` | 105 right Spacing.gutter |
| client | `components/plan-video.tsx` | 55 marginLeft 2 |
| both | `components/reel-card.tsx` | 28 marginLeft 3; 78 left Spacing.two |
| both | `components/reel-view.tsx` | 208 left 0; 221 right Spacing.three; 228 right Spacing.tight; 252 left Spacing.gutter; 253 right 76 |
| coach | `components/row-action.tsx` | 61 left at.x; 88 right Spacing.gutter |
| coach | `components/session-form.tsx` | 1118 left 0; 1125 right 0; 1150 right 9 |
| coach | `components/session-row.tsx` | 126 paddingLeft Spacing.gutter + 54 + Spacing.tight; 127 paddingRight Spacing.gutter |
| both | `components/stories-row.tsx` | 139 right 0 |
| client | `components/today-card.tsx` | 475 paddingLeft Spacing.gutter; 483 paddingRight Spacing.gutter |
| both | `components/ui.tsx` | 741 marginLeft 20 + Spacing.tight; 850 marginLeft inset; 1526 marginRight -Spacing.two; 1571 paddingRight 0; 1614 marginRight -Spacing.tight; 1629 left SEGMENT_INSET; 1720 paddingLeft CARD_X; 1724 marginRight Spacing.tight; 1732 paddingRight CARD_X; 1765 paddingLeft Spacing.tight; 1766 paddingRight Spacing.two; 1767 marginRight -Spacing.two; 1786 marginRight -10; 1857 borderLeftWidth StyleSheet.hairlineWidth; 1858 borderLeftColor Colors.border; 1859 borderTopLeftRadius 0; 1860 borderBottomLeftRadius 0 |
| both | `components/v-mark.tsx` | 31 left 14.5 * s; 38 left 46.4 * s |
| both | `components/video-viewer.tsx` | 115 left 0 |
| coach | `components/visibility.tsx` | 128 paddingLeft Spacing.tight; 129 paddingRight Spacing.three |
| client | `components/waiting-sheet.tsx` | 133 paddingLeft Spacing.tight; 134 borderLeftWidth 2; 135 borderLeftColor Colors.borderStrong |

149 entries in 56 rows: 61 in files shared by both apps, 39 coach only, 49 client only (coach 100 and client 110 when
the shared ones are counted in each app).

## Appendix B: chevrons, arrows and horizontal lists

Chevron and arrow icon names (`chevron-forward`, `chevron-back`, `arrow-forward`, `arrow-back`, with or without
`-outline`):

- coach: `components/comments-sheet.tsx:642`; `components/session-form.tsx:627,640`;
  `components/legal/legal-reader.tsx:58`; `components/day-pick-sheet.tsx:74,84`; `components/client-overview.tsx:827`;
  `components/client-nutrition.tsx:469,477`; `components/owner/parts.tsx:423,433,525`; `components/ui.tsx:939,1002`;
  `components/client-plan.tsx:359,369`; `app/(app)/chat/[id].tsx:456`; `app/(app)/owner/_layout.tsx:79`;
  `app/(app)/earnings.tsx:242,251`; `app/(app)/reel/[id].tsx:123`; `app/(app)/(tabs)/calendar.tsx:203,220`;
  `app/(app)/(tabs)/index.tsx:968`.
- client: `components/comments-sheet.tsx:642`; `components/legal/legal-reader.tsx:58`;
  `components/owner/parts.tsx:423,433,525`; `components/day-switcher.tsx:28,38,55`; `components/ui.tsx:939,1002`;
  `components/trainer-week.tsx:232,240,404`; `app/(app)/chat/[id].tsx:456`; `app/(app)/owner/_layout.tsx:79`;
  `app/(app)/reel/[id].tsx:134`; `app/(app)/(tabs)/nutrition.tsx:209,215`; `app/(app)/(tabs)/index.tsx:792,963`.

Horizontal lists: both apps `components/chips.tsx:111` and `components/stories-row.tsx:35`; coach
`components/session-form.tsx:969`; client `app/(app)/(tabs)/index.tsx:894` and `components/day-strip.tsx:108`.
Vertical paging: `app/(app)/(tabs)/reels.tsx:213` (coach), `:226` (client).

No-break spaces in the accessibility tree: Playwright's accessibility tree writes a no-break space (U+00A0) as a plain
space, so a package whose change puts a no-break space where the base had a plain one must make sure its
english-changes entry never matches a tree line, and list the tree line whole.
