# Release C (worldwide languages): technical design

Status: the design for the rebuild of Release C, written 2 December 2026 on branch `worldwide` (base commit
`a372cae`, then `b10ddf1` and `0873c49`) and revised the same day after three reviews (platform, coverage and
process); every finding and what was done with it is in "Review answers" at the end. It replaces the first build's
"design-worldwide", which was lost with its container (`docs/worldwide/DECISIONS.md:3-6`). Section 2 keeps that
document's numbering, because the code already points at it: `apps/*/src/lib/root-gates.ts` (coach `:95`, client
`:68`) cites §2.1, `apps/*/src/lib/settings-rows.ts` (coach `:12-14,145`, client `:142`) cites §2.3, and
`apps/*/config/i18n.js:1-4` cites §2.7.

Read first: `docs/worldwide/DECISIONS.md` (Ryan's picks; they stand) and the inventories in
`docs/worldwide/inventory/`: `coach-texts.md`, `client-texts.md`, `formats.md`, `server-texts.md`,
`legal-site-store.md`, `tooling.md`. The work plan is `docs/worldwide/PLAN.md`.

Conventions in this file:

- Paths are from the repository root. `apps/*/` means the same path in both apps. "Identical" means the two apps'
  copies are the same bytes today (133 files under `src`, `coach-texts.md` "Files shared byte-for-byte").
- Line numbers are as of commit `0873c49`. Facts about React Native, Expo and other packages cite files under
  `apps/coach/node_modules/` as installed there (react-native 0.86.3, expo 57.0.27, expo-router 57.0.25,
  react-native-web 0.21).
- "Must", "never" and "always" are rules for the packages in PLAN.md. Every choice here is made; nothing is left as
  an option. Where a fact can only be learnt on a real phone, the design says what to build and what the phone check
  decides (Appendix B).

## Contents

0. Decisions at a glance
1. The i18n core
2. Choosing a language (WP0b)
3. The 99 languages
4. Region formats
5. Right-to-left
6. Scripts, fonts and text that must fit
7. Server texts
8. Legal texts
9. Web build, website, store and permission texts
10. Stopping new English literals
11. Pseudo-locales
12. Test harness and the merge gate
13. Translation pipeline
14. English freeze
15. Database changes and compatibility
16. What Ryan will see
17. Needs Ryan
Appendix A. Generated files and who makes them
Appendix B. Phone-only checks
Appendix C. Generated outputs: catalogue keys to files
Review answers

## 0. Decisions at a glance

| Topic | Decision | Section |
|---|---|---|
| Message format | ICU MessageFormat subset (arguments with a declared kind, `plural`, `select`, named `number`/`date`/`time` styles, `relative`, `<tag>` rich text, `{@key}` references), parsed by our own parser at build time; the apps only interpret compiled messages | 1.3 |
| Catalogues | One English file per namespace and area, `i18n/en/<namespace>/<area>.json`; translations in `i18n/tr/<locale>/...` with a hash of the English they translate; every argument that is not a number or date declares its kind (`text`, `name`, `ltr`, `code`, `compact`) | 1.2 |
| Keys | `<namespace>.<area>.<path>`, typed per app; `t()` and `<T>`; no `t()` at module top level | 1.4-1.6 |
| Plurals | CLDR cardinal rules compiled from `make-plural`, checked against Node's ICU; the plural takes the number as shown | 1.8 |
| Gender and names | No gender of people is stored or asked; closed sets pass as codes a translation may `select` on; named people and "you" in gender-free constructions set by each language's style guide | 1.9 |
| Fallback | English only; the build fills missing keys with English; a language with missing keys is not visible | 1.11 |
| Loading | English in the JavaScript bundle; every other language a separate asset, listed per platform; small "peek" bundles for the few texts shown in another language | 1.12 |
| Switching | Same direction: instant, through the remount the theme already uses. Phones: direction decided once per start before the splash hides; a direction change writes the native flag and reloads at once. Web: instant | 2.6 |
| Picker | First screen before sign-up (gate with `closesLater`), device language preselected; Language page above Appearance in Settings | 2.1-2.3 |
| Storage | Phone: new AsyncStorage key `voltrix.language`. Account: new `profiles` columns written by `set_my_language()`; newest explicit choice wins; people who used Voltrix before keep today's formats as explicit choices | 2.4-2.5, 2.8 |
| Languages | 99 (all 11 South African, 12 extras of decision 14, 76 more), plus `en-XA` and `ar-XB` for testing; all but English start hidden | 3 |
| Formats | Pinned CLDR 48.0 data generated into the repository; no `Intl` for display; South African house rules for region `ZA`; the server formats with the device's resolved formats, never guessed | 4 |
| Right-to-left | Native "allow RTL" off, so only the app language sets direction; logical style keys, `DirIcon`, `LtrOnly`, signed animations, logical scroll offsets; React Navigation told the direction | 5 |
| Fonts | Inter and Chakra Petch where they cover the language; system fonts elsewhere; Noto Kufi Arabic headings (under 1 MB); Noto Nastaliq Urdu | 6 |
| Server texts | Push words rendered by `send-push` for both platforms from keys; emails by the hook from `profiles.locale`; calendar feed from facts; notices rendered by the apps from `kind` and `ref` | 7 |
| Database errors | Existing refusals mapped from their English sentence to a key; every new or re-created refusal carries `hint 'vt:<key>'` | 7.9 |
| Legal and health | English binding; the long documents stay English with a translated note; short legal texts and the health questions stay English until a native check, then translated and marked as summaries | 8, 7.7 |
| Literal guard | ESLint rules that flag every literal with letters outside a list of non-text uses, plus a counting scanner with a per-file baseline; warnings until the freeze, errors after | 10 |
| Harness | `e2e/` (Playwright on web exports against a fake backend held to the real schema), `node --test` units through a loader, `supabase/tests/` on a local Postgres 16, one gate script, workflows | 12 |
| Pipeline | Per language: glossary and style guide, translation in groups, automatic checks, a reviewer and a fixer per group, a screenshot reviewer per app, a gate that keeps failing languages hidden | 13 |
| Database | Additive only; old app builds unaffected; new builds tolerate an older database | 15 |

## 1. The i18n core

### 1.1 Where things live

A new top-level folder `i18n/` holds everything both apps, the server and the tools share. Metro serves only files
under each app's folder (neither app has a `metro.config.js`, and the repository has no root `package.json` or
workspaces), so the apps never import from `i18n/` directly: a build step copies and compiles what they need into
`apps/*/src/i18n/generated/` (git-ignored).

```
i18n/
  locales.json                 the 99 languages and 2 pseudo-locales (section 3)
  package.json                 "type": "module"; devDependencies for data generation only (cldr-json 48.0.0, make-plural)
  core/                        runtime, TypeScript with erasable syntax only, no imports outside core/ and data/
    types.ts                   the shared types (committed by the conductor in P0, PLAN.md wave 0.1)
    message.ts                 the parser (used by tools and tests only)
    render.ts                  the interpreter the apps and functions run
    plural.ts                  plural category for a number and locale
    bidi.ts                    isolation marks, direction of a locale
    locale.ts                  matching device or browser locales to supported ones (BCP 47 lookup)
    fold.ts                    search folding and sorting: case, accents, width and digits; one cached collator per locale
    text.ts                    graphemes, digit and width mapping, with no Intl and no String.prototype.normalize
    format/                    dates, times, numbers, money, units, durations, relative times, lists (section 4)
    index.ts                   createI18n(), the instance type
  data/                        generated by tools/cldr.mjs and committed
    plurals.ts                 one function per plural rule set
    plural-categories.json     each locale's plural categories, for the checks
    coverage.json              per language, every field filled from root, from another locale or from format.cldr
    cldr/<lang>.json           per-language format data
    regions.json               per-region data (first day, hour cycle, measurement, calling code, currency digits)
    zones.json                 canonical time zones with their metazones
    error-map.json             English database refusal sentence (or pattern) to key (section 7.9)
  en/<namespace>/<area>.json   English source catalogues
  tr/<locale>/<namespace>/<area>.json   translations
  glossary/en.json, glossary/<locale>.json      terms (section 13.2)
  style/<locale>.md            per-language style guide (section 13.2)
  status/<locale>.json         per-language gate result and visibility (section 13.6)
  review/<locale>/             reviewers' findings and their dispositions (section 13.4)
  kits/<locale>/               native checking kits and the CSVs checkers return (section 13.5)
  groups.json                  translation groups, written at the freeze (section 14)
  twins.json                   files that must stay identical in both apps
  literals-baseline.json       per-file, per-rule literal counts (section 10.3)
  legal-pin.json               the commit the binding legal files are compared with (section 8.1)
  en.lock.json, en-changes.json            written at the freeze (section 14)
  eslint/                      the local ESLint plugin: index.cjs, walk.cjs (the AST walk), scope.cjs (section 10)
  tools/                       build.mjs, check.mjs, pseudo.mjs, literals.mjs, provenance.mjs, cldr.mjs, raises.mjs,
                               fonts.mjs, kit.mjs; tools/lib/targets/{site,store,native}.mjs (Appendix C)
  tests/                       node --test suites for core, data, tools and rules, with fixtures per owner
  tsconfig.json                type-checks core/ and data/*.ts with the apps' TypeScript (committed in P0)
```

Tools run on Node 22.23.4 (the container's, and CI's, pinned in `.nvmrc`; Node 22.18 or newer strips TypeScript types
by default, which lets `node --test` load `i18n/core/*.ts` with no build). `build.mjs` runs at every `npm ci` of an app
(section 1.5), so it stops with a clear message under Node 22.18, and both apps' `eas.json` pin Node 22.23.4 for EAS
builds (`apps/coach/eas.json:1-25` pins none today). The tools use no packages, except `tools/cldr.mjs` (its own
devDependencies in `i18n/package.json`), `tools/fonts.mjs` (the exemplar characters from the same CLDR packages) and
`tools/literals.mjs` and `tools/provenance.mjs` (the apps' own `typescript`).

### 1.2 Catalogues

English source, one file per namespace and area, for example `i18n/en/coach/settings.json`:

```json
{
  "title": { "text": "Settings", "note": "Header of the Settings page.", "fit": "header" },
  "units.title": { "text": "Units and formats", "fit": "row" },
  "clients.count": {
    "text": "{count, plural, one {# client} other {# clients}}",
    "note": "Under a trainer's name on the Clients tab.",
    "fit": "row"
  },
  "paid.line": {
    "text": "Paid {method, select, cash {in cash} card {by card} other {by bank transfer}} on {day, date, dayMonth}",
    "args": { "method": { "code": ["cash", "card", "eft"] } },
    "note": "A payment in the client's money page.",
    "fit": "row"
  }
}
```

- The file's keys are relative; the full key is `<namespace>.<area>.<relative key>` (`coach.settings.title`).
- `text` (required): the English message.
- `note`: what translators need: where it shows, who reads it, what each argument holds. Required for every message
  with arguments and every message of three words or fewer (checked from the freeze on, section 14).
- `fit`: the space it has. One of `tab` (tab bar labels), `button`, `chip`, `header` (stack header titles), `row`
  (list rows and labels), `body` (wrapping text), `long` (paragraphs). Each class has a length budget translations
  are checked against (section 13.3) and that `en-XA` fills (section 11).
- `max`: a hard limit in graphemes for places with fixed widths (for example call control labels,
  `app/(app)/call.tsx:934-950`).
- `args`: the kind of each argument that is not a number, date, time or relative time (those are known from the
  message). `"text"` (the default: free text such as a title the person typed), `"name"` (a person's name; the build
  adds the translator note of 1.9), `"ltr"` (phone numbers, codes, email addresses, URLs: always left to right, 1.7),
  `{ "code": [values] }` (a value from a closed set, passed as a code and never as a translated word, 1.9),
  `"compact"` (a count shown in compact form, "1.2K", 4.4).
- `stored`: the value the database stores for content shown by key (section 7.7).
- `peek: true`: the message is also compiled into the language's small peek bundle (1.12), for texts shown in a
  language other than the app's (the offer card of 2.8, the WhatsApp invite of 9.2).
- `translate: false`: shown only in English and never translated (the English half of the offer card, 2.8; the
  bundle-failure toast of 1.11).
- `dynamic`: the file that builds this key at runtime (`"src/lib/content.ts"`), so the unused-key check knows it is
  used (10.3).

Translations, for example `i18n/tr/zu/coach/settings.json`:

```json
{ "title": { "t": "Izilungiselelo", "h": "9f2c1a07", "by": "mt" } }
```

- `t`: the translation. `h`: the first 8 hex digits of the SHA-256 of the English `text` it translates; when English
  changes, the hash no longer matches and the translation is stale. `by`: `mt` (machine), `review` (passed an agent
  review), `native` (checked by a native speaker: only an import of a returned checking CSV sets it, 13.5), `memory`
  (copied from an identical English message already translated in the same language).
- Keys absent from English are errors. Keys absent from a translation are missing.

### 1.3 Message syntax

ICU MessageFormat, this subset only:

| Form | Example | Notes |
|---|---|---|
| Argument | `{name}` | `text` and `name` arguments are isolated (1.7); `ltr` ones are kept left to right |
| Number | `{n, number}`, `{n, number, integer}`, `{n, number, percent}`, `{n, number, compact}` | formatted with the person's format locale |
| Date | `{d, date, short}` and the named styles `medium`, `long`, `full`, `dayMonth`, `dayMonthShort`, `dayMonthYear` (a full date without its weekday, `yMMMMd`), `dayMonthShortOrYear` (`MMMd`, `yMMMd` when not this year), `weekdayDayMonth`, `monthYear`, `monthYearGenitive`, `weekday`, `weekdayShort` | each name maps to a CLDR skeleton (4.3); no free patterns; a translation may use another named style for the same argument (1.9) |
| Time | `{d, time, short}` | hour and minute in the person's hour cycle; on an English 12-hour clock 00:00 is `format.app.time.midnight`, "midnight" (4.3) |
| Time range | `{from, timeRange, to}` | from one time to another, as CLDR writes the interval ("10:00 – 11:00 am"); both are dates, `to` is the argument it ends at; an end at midnight reads as in the row above; a translation keeps the two ends in this order, or shows them as two times (1.9) |
| Relative time | `{when, relative}` | "3 days ago", "in 25 min", "yesterday"; placed by the translator and capitalised for its place in the sentence (4.3) |
| Plural | `{count, plural, =0 {...} one {# client} other {# clients}}` | `#` is the formatted number (compact for a `compact` argument); `other` required; no `offset` |
| Select | `{kind, select, session {...} call {...} other {...}}` | `other` required; on a `code` argument a translation may add one where English has none (1.9) |
| Rich text | `<b>bold</b>`, `<link>open</link>` | tag names chosen by the English; translations keep the same tags |
| Reference | `{@client.home.inviteCode}` | replaced at build time by that key's text in the same language; the key must have no arguments; for sentences that quote a label ("Tap “{@client.home.inviteCode}”") |

Not supported, and refused by the check: `selectordinal`, `offset`, free date patterns, `choice`, HTML, and anything
a translation adds beyond what 1.9 allows (new arguments, tags or references). Quoting is ICU's "double optional":
`'{` and `'}` quote a brace, `''` is one ASCII apostrophe, any other ASCII apostrophe is literal. English uses curly
apostrophes (`DECISIONS.md:60-62`), so quoting is rare.

The parser (`i18n/core/message.ts`) is ours, about 600 lines: no runtime dependency, nothing that needs `Intl`, and
the apps never parse; `tools/build.mjs` resolves references (an unknown key or a cycle is an error) and compiles each
message to a small JSON tree that `render.ts` interprets. Compiled form: a message with no arguments is a plain
string; otherwise an array of parts, each a string or a tuple `[0, arg]` (text or name argument), `[0, arg, 'ltr']`,
`[1, arg, style]` (number), `[2, arg, style]` (date), `[3, arg, style]` (time), `[4, arg, cases]` (plural, `cases` an
object of category or `=n` to parts; `[4, arg, cases, 'compact']` for a compact argument), `[5, arg, cases]` (select),
`[6, tag, parts]` (rich text), `[7, arg]` (relative time), `[8, start, end]` (time range: the names of its two
arguments). Nesting is allowed. References leave no trace.

### 1.4 Keys and namespaces

Keys: segments of `[a-z][a-zA-Z0-9]*` joined by dots. The namespace and area name the file.

| Namespace | What | Used by |
|---|---|---|
| `shared` | texts of the files identical in both apps (`shared.blocks`, `shared.account`, `shared.chat`, `shared.social`, `shared.notify`, `shared.notices`, `shared.food`, `shared.calendarLink`) | both apps |
| `coach`, `client` | each app's own screens, by area (`coach.records`, `client.workouts`) | one app |
| `format` | words the formatters need that CLDR does not give the way the apps use them ("Today", "Yesterday", "midnight") | both apps, functions |
| `language` | the picker, the Language page, the offer card and the "made by machine" note | both apps |
| `errors` | `errors.server.*` (database refusals), `errors.app.*` (the apps' own) | both apps |
| `server` | `server.push.*`, `server.email.*`, `server.calendar.*` | functions (push words also in the apps' tests) |
| `content` | `content.exercises`, `content.templates`, `content.health`, `content.specialties`, `content.reportReasons` | both apps |
| `legal` | `legal.short.*` (generated from `scripts/legal`), `legal.chrome.*` | both apps |
| `native` | iOS permission texts (`native.permissions.*`) | app config |
| `site`, `store` | the invite page; Play listings and release notes | `site/`, `store/` |

No `owner` namespace: the owner centre stays English (decision 19, `DECISIONS.md:30`).

### 1.5 Typed access

`node i18n/tools/build.mjs --app coach` (each app's `npm run i18n`, also run by `postinstall`) writes into
`apps/coach/src/i18n/generated/`:

- `keys.ts`: `export type Key = 'coach.settings.title' | ...` and `export type Args = { 'coach.clients.count': {
  count: number }; ... }`, from the English catalogues of the namespaces the app uses. Argument types come from the
  message and `args`: `plural`, `number` and `compact`: `number`; `date`, `time`, `relative` and both ends of a
  `timeRange`: `Date | string`;
  `code`: the union of its values; tags: `Record<tag, (chunk: ReactNode) => ReactNode>`; anything else `string`.
- `en.ts`: the compiled English bundle, imported statically.
- `bundles/<locale>.i18n`: every other language's compiled bundle, `bundles/peek/<locale>.i18n`: its peek
  messages, and `bundles/format/<locale>.i18n`: its format pack (1.12).
- `loaders.web.ts` and `loaders.native.ts`: three maps, `bundles`, `peeks` and `formatPacks`, each
  `{ [locale]: require('./bundles/…/<locale>.i18n') }` (asset module ids).
  Metro picks the file by platform extension, so the web build carries the languages `visible` on the web and the
  phone builds those `visibleOnPhones` (13.6). One file for both could not: Metro includes every required asset in
  every build.
- `languages.ts`: per language in either loader: code, own name, English name, direction, script, `machine`,
  `legalShort` and `healthNative` (13.6), and on which platforms it is listed. The picker, the Language page, the
  offer card and the health questions read it without loading a bundle.
- `core/` and `data/`, siblings as in `i18n/`, so relative imports such as `../data/plurals` survive the copy: `core/`
  is a copy of `i18n/core` with its relative imports written without the `.ts` extension, so the apps'
  `tsconfig.json` needs no change; `data/` holds `regions.json`, `zones.json`, `plurals.ts`,
  `plural-categories.json`, `error-map.json` and `text-tables.json` (precomposed letters to base letters, compatibility
  forms such as full-width ASCII and Arabic presentation forms to their plain forms, the Unicode `Nd` digit ranges and
  the grapheme break classes, all computed from Node's Unicode data when the build runs; 4.4, 4.9, 4.11).
- `checks.json`, only in builds with `EXPO_PUBLIC_I18N_PSEUDO=1`: the on-device golden vectors (12.2).

`build.mjs` reads `EXPO_PUBLIC_I18N_ALL` and `EXPO_PUBLIC_I18N_PSEUDO` when it runs, not when Metro bundles: with
`EXPO_PUBLIC_I18N_ALL=1` both loaders list every language with any translation, and with `EXPO_PUBLIC_I18N_PSEUDO=1`
they add `en-XA` and `ar-XB`. Generation runs at `npm ci` (`postinstall`), long before Metro inlines `EXPO_PUBLIC_*`
values, so every build that wants a test build runs `npm run i18n` right before `expo export` or Gradle with the same
environment: the harness (12.1), the gate (12.4) and the tester APK of the Android workflow (PLAN F2d).

Bundles are arrays in key order with the hash of the key list; the app checks the hash before using a bundle and
uses English if it does not match.

### 1.6 The API in the apps

```ts
import { t, T, useI18n, peek } from '@/i18n';

t('coach.settings.title');                       // string
t('coach.clients.count', { count: 3 });          // plural
t.plain('shared.chat.shareText', { name });      // no isolation marks: for text that leaves the app
<T k="client.home.welcome" args={{ name }} tags={{ b: (s) => <Text style={bold}>{s}</Text> }} />
const { locale, dir, formats, setLanguage, setFormats } = useI18n();
const zu = await peek('zu');                     // another language's peek messages (1.12)
zu.t('language.offer.question');
```

`@/i18n` is `src/i18n/index.tsx`. It re-exports `src/i18n/runtime.ts`, which holds `t`, `fmt()` (the active
formatters, which `lib/format.ts` and the other helpers call), `peek()`, `onLanguageChange(listener)`, `isRTL()` and
`dirSign()`, and imports nothing from React, React Native or Expo, so Node tests load it (12.2). `index.tsx` adds
`<T>`, `useI18n` and the `Key` type; `align()` lives in `src/i18n/direction.tsx`, because it depends on the platform
(section 5).

- `t` is a plain function over the active instance, not a hook. A language change remounts every screen
  (section 2.6), which also discards React Compiler caches (`apps/*/app.json:96-99` turn the compiler on).
- `t()` must never run at module top level: a module constant made with `t()` would keep English. Module constants
  hold keys (`const TITLE: Key = 'coach.settings.title'`); the lint rule `voltrix/no-top-level-t` enforces it.
- Providers above the remount (`AuthProvider`, `AccountStatusProvider`, `TermsProvider`,
  `apps/coach/src/app/_layout.tsx:86-98`) must not keep translated strings in state: they keep keys or codes and
  translate when drawing.
- Existing exported helpers keep their signatures (for example `plainError(error, fallback = TRY_AGAIN)`,
  `apps/coach/src/lib/errors.ts:89`): callers pass strings made with `t()`. A package never changes a signature that
  files it does not own call, unless the change is backwards compatible.

### 1.7 Interpolation and isolation

- `text` and `name` arguments are wrapped in FSI (U+2068) and PDI (U+2069), so a name in another direction cannot
  scramble the sentence (an English name inside Arabic, an Arabic name inside English).
- `ltr` arguments (phone numbers, codes, email addresses, URLs) are wrapped in LRI (U+2066) and PDI: digit groups
  separated by spaces would otherwise be laid out right to left in an RTL sentence.
- A `code` argument is never shown as it is; it only chooses a `select` branch. A message that shows one bare is a
  check error.
- Numbers, dates, times and relative times are not wrapped; their CLDR patterns carry the marks they need.
- A time range (`{from, timeRange, to}`) is one unit: in a right-to-left language it is wrapped whole in FSI and PDI,
  or its two times and dash would be laid out with the start on the right. Elsewhere it is not wrapped.
- `t.plain()` adds no isolation marks. In a right-to-left language it puts LRM (U+200E) before and after each `ltr`
  argument, so a phone number with a leading `+` or spaces keeps its order. Use it for text that leaves the app:
  share text, clipboard, WhatsApp links, calendar texts, text input values.

### 1.8 Plurals

- `tools/cldr.mjs` compiles CLDR cardinal rules with `make-plural` into `i18n/data/plurals.ts` (one function per
  distinct rule set, a table from locale to function; `en-XA` takes English's rules and `ar-XB` Arabic's). A test
  compares every locale's function with Node's `Intl.PluralRules` (ICU 78.3, CLDR 48.0 in Node 22.23.4) on integers
  0-10,000, on 1,000,000 and its multiples, and on decimals with one to three fraction digits. The test first checks
  that `process.versions.cldr` is `48.0` and stops with a clear message otherwise, so a newer Node never makes anyone
  "fix" the pinned data.
- `rw` has no plural rules in Node's ICU (`Intl.PluralRules('rw')` resolves to `en-US`, checked in this container):
  `locales.json` gives it a `pluralFrom` (section 3), and its tests use hand-written expectations instead of Node.
- Plural operands come from the number as shown: the renderer gives the plural function the formatted number in
  ASCII digits with its visible fraction digits (`"1.0"`) and, for a `compact` argument, CLDR's compact exponent
  (`"1.2c3"` for "1.2K"), so "1.0 kg", "1 kg" and "1.2K likes" choose by what is on the screen.
- English messages use `one` and `other`. The check requires each translation's plural to have exactly its locale's
  categories (`i18n/data/plural-categories.json` lists them, written by `tools/cldr.mjs`), plus optional exact matches
  (`=0`, `=1`). A translation may wrap a number argument in a `plural` where English has none (1.9).
- A branch that drops the count is an error when the English branch has `#`, the translated branch has neither `#`
  nor the argument, and the locale's category covers more than one integer in 0-1,000 (Russian `one` covers 1, 21,
  31 and more; French `one` covers 0 and 1), so `one {один клиент}` cannot hide the count.
- Tests render real catalogue messages through the real rules with the counts 0, 1, 2, 3, 11, 100, 101 and 1.5 in
  `ar`, `ru`, `pl`, `cy` and `lv`, which reach every category those languages have.
- No ordinals: no screen shows one.

### 1.9 Gender, names, codes and select

- No grammatical gender of a person is stored or asked: Voltrix keeps no such field, and asking for one to fix
  grammar is not worth the privacy cost. Sentences never put a stand-in name inside a sentence
  (`DECISIONS.md:48-49`).
- **Closed sets are codes.** An argument whose value comes from a closed set (pay methods, notice kinds, biometric
  kinds, units, weekdays, the kinds of a post) is declared `code` with its values, and the app passes the code,
  never a translated word: "Paid by {method}" today passes the method's English label
  (`components/pay-sheet.tsx:95,133,160`, `coach-texts.md:530-531`), and a notice's `{what}` is one of six English
  nouns (`server-texts.md:977-978`). A translation may wrap a `code` argument in a `select` over its declared values
  (with `other`) even where English has none, and may wrap any number argument in a `plural`, so Russian, Polish,
  Czech or Arabic can agree with it (13.3). A `t()` result passed as an argument of another `t()` is refused by the
  lint rule (10.2). Weekdays are codes `mon` to `sun`: "every {weekday}" takes the accusative in Russian ("каждую
  среду"), which CLDR's names do not give.
- **Dates inside sentences.** The message formats the date itself (`{since, date, monthYear}`, never a formatted
  string passed in), and a translation may choose another named style for the same argument: `monthYearGenitive`
  takes the month in CLDR's format context (genitive in Russian and Polish, "Client since" for C3). Where a language
  needs a case CLDR does not give (Finnish, Hungarian), its style guide uses a label form ("Client since: January
  2026"). A relative time inside a sentence is `{when, relative}` (4.3).
- **Named people.** A name as the subject of a past-tense verb or an adjective ("{who} booked a session", the main
  shape of push and update lines, `server-texts.md:904-927`) must agree with the person's gender in Arabic, Hebrew,
  Russian, Ukrainian, Polish, Czech, Lithuanian, Latvian, Hindi and Urdu, among others. Voltrix stores no gender, so:
  1. every argument declared `name` gets an automatic translator note: "A person's name. Their gender is unknown:
     use a construction that does not show it.";
  2. each language's style guide (13.2) names its gender-free constructions for a named subject: a noun phrase ("New
     booking: {who}"), the name as a label before a colon ("{who}: booked for Friday 9 October"), or a present,
     passive or impersonal form;
  3. the same section gives the language's construction for names that would need an affix: Turkish suffixes with
     vowel harmony and an apostrophe ("Ayşe'nin"), Finnish and Hungarian case endings, Korean particles chosen by the
     final consonant (이/가, 을/를), isiZulu prefixes such as u- and ka- ("ka-Thabo"), Irish initial mutation, Arabic
     and Hebrew prefixed prepositions. Where the affix cannot be written without knowing the name, an apposition or
     label form ("{name}: profile"). The inventory counts 97 English possessives straight after a placeholder and 61
     more in JSX (`coach-texts.md:206-207`);
  4. the check warns when letters touch a `name` argument with no space or punctuation between them (13.3);
  5. native review (13.5) checks every message with a `name` argument;
  6. the harness fixtures name a woman and a man, a vowel-final and a consonant-final name, and a non-Latin name
     (12.1), so screenshot reviewers see each case.
- **Language names are never arguments** inside sentences: they take case, gender and article ("en français", "на
  русском"). A text shown in the language it names is written without an argument (the decision 18 note: "Parts of
  this translation were made by machine.", 2.3; the summary marker of 8.2). A text shown only in English is marked
  `translate: false` (the English half of the offer card, "Use Voltrix in Zulu?", 2.8).
- `select` is also for kinds of things (a session or a call, a reel or a story) where English shares one sentence
  but other languages agree differently. Branches English has must be in every translation.
- The second person: friendly everywhere, polite in Japanese, Korean and Hindi (decision 15). Each language's style
  guide fixes how buttons and sentences avoid a gendered "you" (verbal nouns and infinitives on buttons and titles;
  the language's established neutral form in sentences; never slashes like "/a").

### 1.10 Rich text

`<T>` renders the compiled parts as nested `Text`; each tag maps to a function the caller passes. An unknown tag
renders its content only. Links are tags (`<link>`) mapped to a pressable `Text`. No HTML anywhere.

### 1.11 Fallback

- At build: a key missing from a translation is filled with English and counted. A language is visible only when
  its app bundle has no missing and no stale keys (section 13.6); after a release, a key added later may show in
  English in a visible language until the next translation pass, and the gate lists it.
- At runtime: if a bundle cannot be read (a damaged asset, a failed fetch on the web) or its key-list hash does not
  match, the app stays in English, says so in a toast in English that names the language by its own name ("Couldn't
  load isiZulu. Showing English.", `translate: false`), and tries again at the next start.
- No language falls back to another non-English language (no `pt-PT` to `pt-BR`): a near variant shown silently is
  worse than English shown honestly.

### 1.12 Loading per language

- English is compiled into the JavaScript bundle, so the first frame never waits for it.
- Every other language is a separate asset, `bundles/<locale>.i18n`: a new `metro.config.js` in each app adds `i18n`
  to `resolver.assetExts`. On a phone the app reads the chosen bundle with `Asset.fromModule(id).downloadAsync()` and
  then `new File(asset.localUri).text()` (`expo-file-system`'s `File`, which the apps already use,
  `apps/*/src/lib/share-reel.ts:2`; the legacy `readAsStringAsync` throws at SDK 57,
  `node_modules/expo-file-system/src/legacyWarnings.ts:31-38`). On Android the first `downloadAsync` after an install
  copies the raw resource into the cache, so the first read costs more than later ones (Appendix B item 10 times
  both). On the web it fetches the asset's hashed URL, which the deploy serves as compressible JSON (9.1).
- Peek bundles, `bundles/peek/<locale>.i18n`, hold only the messages marked `peek: true`: a few KB per language.
  `peek(locale)` reads one on demand with the same loader and caches it. They let the offer card (2.8) and the
  WhatsApp invite (9.2) show a language the app is not in, without reading that language's whole bundle.
- Only the chosen language's full bundle is read.
- Why not JSON modules: about 130 KB per language per app, 13 MB for 99 languages, would quintuple the 3.1 MB
  JavaScript bundle (`tooling.md` section 8); as assets they cost nothing until read, and Android keeps them
  compressed in the APK.
- When: `SettingsProvider` already holds the splash screen until its stored settings are read (`ready`,
  `apps/coach/src/lib/settings.tsx:115-131`; `apps/coach/src/app/_layout.tsx:35-36,48-51`). It reads
  `voltrix.language` in the same step and, for a language other than English, reads its bundle before `ready`; on a
  phone it also decides the direction then (2.6). Expected cost: one file read and one `JSON.parse` of about 130 KB;
  measured on a phone (Appendix B).
- A build carries the bundles its loaders list (1.5): production builds the languages visible on that platform
  (section 13.6); test builds (the e2e web exports and tester APKs, generated with `EXPO_PUBLIC_I18N_ALL=1`) every
  language with any translation.
- Budget: the check fails a bundle over 400 KB and a peek bundle over 8 KB.
- `peek(locale)` also reads the language's format pack, `bundles/format/<locale>.i18n` (about 20 KB), so a peek's own
  formatters write that language's numbers, dates and units; the peek bundles themselves carry no formats. Train 2's
  kept difference (M2c: a peek read the language's whole bundle for its pack) is closed by M5c (Train 5).

## 2. Choosing a language (WP0b)

WP0b is the package name the code already uses for the picker (`apps/coach/src/lib/root-gates.ts:95`,
`apps/coach/src/lib/settings-rows.ts:12-14`, `apps/*/config/i18n.js:1-4`); PLAN.md keeps it as F4's other name.

### 2.1 The language gate

- The planned line `{ id: 'language', planned: ... }` at the top of `ROOT_GATES` (coach `root-gates.ts:95`, client
  `:68`) becomes `{ id: 'language', screen: 'language', open: (f) => !f.languageChosen && !f.session, closesLater:
  true }`. While it is open, every later gate stays closed (`rootGates()`, coach `root-gates.ts:130-140`), so the
  sign-in screens wait behind it.
- `languageChosen` is true when `voltrix.language` holds a choice (2.4). A signed-in person with no saved choice
  never meets the gate (2.8).
- The route is `src/app/language.tsx` in both apps.
- On a phone, the gate's first suggestion decides the direction of the first screen (2.6).

### 2.2 The picker

- Top: "Suggested": up to three supported languages matched from the phone's languages in order
  (`expo-localization` `getLocales()`; on the web `navigator.languages`), plus, in the client app, the invite's
  language (`PendingInvite.lang`, `apps/client/src/lib/invite-link.ts:21-22`, cleaned by `languageOf` at `:33-36`).
  The first suggestion is selected when the screen opens, so most people only press Continue.
- Matching (`i18n/core/locale.ts`): exact tag, then language plus script, then language alone (`pt-AO` to `pt-PT`,
  `es-AR` to `es-419`, `zh-HK` and `zh-TW` to `zh-Hant`, `zh-CN` and `zh-SG` to `zh-Hans`, `nb`, `no` and `nn` to `nb`,
  `fil` and `tl` to `fil`, `ku` to `ckb` only with Arabic script), then nothing.
- Below: a search field and every language of `generated/languages.ts` listed on this platform. Each row: the
  language's own name (from `i18n/locales.json` `own`, checked by a person), its name in the current language (CLDR
  display names; the English name if CLDR has none), and a "Made by machine" badge while the language's `machine` is
  true. Rows sort by own name with root collation through the core's cached collator (`fold.ts`, 4.9). Search matches
  both names, folded.
- Screen readers: each row's label starts with the language's own name, then its name in the current language. On iOS
  the row sets `accessibilityLanguage` to its code, and on the web `lang`, so VoiceOver and browsers read each name
  with the right voice. Android has nothing like it: `accessibilityLanguage` is iOS only
  (`react-native/Libraries/Components/View/ViewAccessibility.d.ts:323-328`; set only in
  `React/Fabric/Mounting/ComponentViews/View/RCTViewComponentView.mm:406-409`; `BaseViewConfig.android.js` has no
  entry for it), so TalkBack reads every row with the app language's voice. That is a known limit; the own name first
  keeps each row recognisable. `langProps(code)` in `src/i18n/direction.tsx` returns the right prop per platform
  (react-native-web forwards `lang` to the element, `react-native-web/dist/modules/forwardedProps/index.js:31`), and
  every English text shown inside another language uses it too (7.5, 7.7, 8.1).
- Choosing a row switches at once (2.6), so the Continue button and the screen are already in the new language.
  Under the list: "You can change this later in Settings."
- On phones, right-to-left languages are listed only once `visibleOnPhones` is true (section 13.6).

### 2.3 Settings

- `settings-rows.ts` (coach `:145`, client `:142`): the planned `language` line becomes a row in the `preferences`
  section, above Appearance: icon `language-outline`, title "Language", subtitle the current language's own name,
  `href: '/settings/language'`. Its value comes through `useRowState()` (coach `settings-rows.ts:49-54`), as the file
  intends.
- The `units` row (coach `settings-rows.ts:100-107`, client `:133-140`) becomes "Units and formats", subtitle for example
  "kg · cm · 24-hour".
- `src/app/(app)/settings/language.tsx` (both apps): the picker's list, and at the top the decision 18 note: "Parts of
  this translation were made by machine. If something reads wrong, tell us." with a link to the Help page. The note
  names no language (1.9) and shows while the language's `machine` is true.
- `src/app/(app)/settings/units.tsx` (both apps) becomes "Units and formats": Region (Automatic, or a searchable list
  of regions with CLDR names), Time (Automatic, 24-hour, 12-hour), First day of the week (Automatic, Monday,
  Saturday, Sunday), Digits (shown only for languages with their own digits: Automatic, 0-9, the native digits), and
  today's weight and length units. A live example line shows a date, a time, a number and a weight as they will look.
  For a person whose formats were kept from before the update (2.8), a line says "Kept as before this update. Choose
  Automatic to follow your phone." until they change any of them.

### 2.4 On the phone

A new AsyncStorage key, `voltrix.language`, separate from `valtrix.settings` (`settings.tsx:43`): old builds never
read or write it, and an old build's `clean()` (`settings.tsx:49-60`) would drop unknown keys from
`valtrix.settings`.

```json
{ "v": 1, "locale": "zu", "chosenAt": "2026-12-02T14:41:00Z",
  "formats": { "region": null, "hourCycle": null, "firstDay": null, "digits": null },
  "systemLocale": "zu-ZA", "offered": "zu" }
```

- `locale`: the app language. `chosenAt`: when the person last chose a language (picker, Settings, the offer card, or
  adopting the account's newer choice).
- `formats`: `null` while the person has never chosen formats on this phone (everything automatic); an object once
  they have, each field `null` meaning automatic for that field (section 4.1). `"kept": true` inside it marks today's
  look kept for a person who used Voltrix before the update (2.8); any change in Units and formats removes it.
- `systemLocale`: the phone's first language at the last start. A change to another supported, visible language
  brings the offer card back (2.7).
- `offered`: the language last offered on Home (2.8), so each language is offered once.
- Pseudo-locales (`en-XA`, `ar-XB`) are saved here only and never sent to the account (2.5).
- The web's pre-paint script reads the same key from `localStorage` to set `lang` and `dir` before the first paint
  (section 9.1).

### 2.5 On the account, and how the server learns it

- New `profiles` columns (migration in section 15): `locale text`, `locale_chosen_at timestamptz`, `formats jsonb`.
  They cannot go inside `profiles.preferences`: the apps overwrite that whole object with their known keys
  (`apps/coach/src/lib/settings.tsx:164-170`), so an old build on another phone would erase them.
- Writes go only through `set_my_language(p_locale text, p_formats jsonb, p_chosen_at timestamptz)`, which keeps the
  newest choice: it changes nothing when `p_chosen_at` is not after the stored `locale_chosen_at`, it clamps
  `p_chosen_at` to `now()`, and a null `p_formats` leaves the stored formats as they are. The database checks only the
  tag's shape (at most 16 characters, `^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$`), so a build that adds a
  language is never refused by an older list in a migration. The apps never send `en-XA` or `ar-XB`, and ignore an
  unknown or hidden value when they read one.
- Reads: a new first tier of profile columns, `LANGUAGE_COLUMNS`: today's `COPY_COLUMNS` plus `locale,
  locale_chosen_at, formats` (coach `apps/coach/src/lib/auth.tsx:82-88`, client `apps/client/src/lib/auth.tsx:54-56`).
  On `42703` the read falls into today's chain unchanged: coach `COPY_COLUMNS`, then `ROUND3_COLUMNS`, then
  `PROFILE_COLUMNS` (`auth.tsx:92-117`); client `COPY_COLUMNS`, then `PROFILE_COLUMNS` (`:61-65`). So an older
  database gives exactly today's profile, Terms columns included (the Terms gate reads them, `lib/terms.tsx:378-381`).
  The phone's saved copy stays keyed by today's `COPY_COLUMNS` (`keepCopy` and `readCopy`, coach `auth.tsx:168,217`,
  client `:115,152`; `lib/profile-copy.ts:26-39`), so every phone's copy keeps working after the update; the language
  fields live in `voltrix.language`, not in the copy.
- After sign-in (the rules live in `src/i18n/storage.ts`):
  - Language: the newer `chosenAt` wins. The phone's is sent with `set_my_language`. The account's is adopted; if
    its direction differs from the app's, adopting goes through the direction path of 2.6 (save, write the native
    flag, reload).
  - Formats: a phone whose `formats` is null has never had formats chosen on it, so it takes the account's formats
    when the account has any (an existing person signing in on a new phone keeps today's look). An account whose
    `locale_chosen_at` is null has never had a language choice (it predates Release C, or only an old build used it);
    if this phone's `formats` is null too, both get today's look, kept (2.8). Otherwise formats travel with the
    language choice, and the newer `chosenAt` wins.
  - An unknown or hidden locale from the account is ignored.
- At sign-up the apps add `locale` to the sign-up metadata (client `apps/client/src/app/(auth)/sign-up.tsx:77`, coach
  the same call at `:71-78`). A new trigger copies it into `profiles.locale` (section 15).
- One source of truth: `profiles.locale`. The email hook reads it by the user's id (section 7.3); the sign-up
  metadata only carries it there first. The apps do not call `auth.updateUser` for the language.
- Each phone sends its resolved formats (region, hour cycle, first day and digits as resolved on that phone, 4.1) to
  its own push device row with `set_push_device_formats` (section 7.2), so the server writes each notification as
  that phone would.
- The server reads `profiles.locale`, `profiles.formats` and `push_devices.formats` when it renders push words and
  calendar texts (4.1).

### 2.6 Switching at runtime

**Direction is decided once per JavaScript runtime.** React Native's JavaScript reads the direction once, when the
runtime starts (`react-native/Libraries/ReactNative/I18nManager.js:15,31-32`). Android re-reads the native flags on
every measure and layout of the root (`ReactAndroid/src/main/java/com/facebook/react/runtime/ReactSurfaceView.kt:110-115,
119-128`, through `ReactSurfaceImpl.kt:178-193,217`), and the Expo template's activity resizes when the keyboard
opens (`android:windowSoftInputMode="adjustResize"`, `expo/template.tgz`
`android/app/src/main/AndroidManifest.xml:23`). A flag written in the middle of a session therefore flips the root
the first time a keyboard opens or the screen rotates, while `I18nManager.isRTL` and React Navigation keep the old
direction: a half-mirrored app. iOS re-reads the flags on a Dynamic Type change
(`React/Fabric/Surface/RCTFabricSurface.mm:177-190,279-282`), otherwise at the next launch. So:

1. Native "allow RTL" is off in both apps before the first surface (2.7), so only `forceRTL` decides the direction,
   never the phone's language.
2. At every start, before the splash hides, the app compares `I18nManager.getConstants().isRTL` with the direction
   of the language it is about to show: the saved language, the account's when it is adopted at sign-in, or the
   gate's first suggestion. If they differ, it calls `I18nManager.forceRTL(rtl)` and then `reloadAppAsync('direction')`
   (exported by `expo`, `apps/coach/node_modules/expo-modules-core/src/reload.ts:1-11`, "works for both release and
   debug builds") at once. A one-time guard (`voltrix.directionReload` in AsyncStorage, holding the wanted direction)
   stops a loop: if the next start still differs, the app shows `src/i18n/restart.tsx`, a full screen in the new
   language: "Close Voltrix and open it again to finish switching", with the language already saved.
3. The app never writes the flag without reloading straight after.

On a change of language (the picker, Settings, the offer card, or the account's newer choice at sign-in):

1. Read the new bundle (1.12). If it fails, stay on the current language and show the toast of 1.11.
2. Set the active language in the i18n instance and apply the script settings (section 6.2).
3. Same direction as before: the remount key the theme already uses (`settings.tsx:103,173-181,204`) gains the
   locale, `${scheme}-${accent}-${locale}`, and is bumped. Every screen redraws in the new language and the open
   screens are put back (`settings.tsx:176-181`), exactly as a theme change does today.
4. Direction changes on a phone: save `voltrix.language`; save `navigation.getRootState()` as
   `voltrix.navAfterReload`; call `I18nManager.forceRTL(rtl)` and `reloadAppAsync('language')`. After the restart the
   app puts the saved screens back once with `resetRoot` and deletes the key, so the person stays on the Language
   page, as after a theme change. If the start check of step 2 above still finds a mismatch, the restart screen shows.
5. Direction changes on the web: set `document.documentElement.lang` and `dir`, the root view's `dir` and React
   Navigation's direction (5.2), then bump the key. No reload.
6. Then: save `voltrix.language`; send the choice to the account (2.5); and, through `onLanguageChange()` from
   `@/i18n`, the notifications code renames the Android notification channels, reschedules the local reminders and
   sends the phone's resolved formats (7.2). Channel names are fixed when a channel is made, and both files make
   theirs once per runtime behind a flag: `lib/push.ts` its six channels (`:93-147`, `channelsReady`) and
   `lib/notify.ts` the reminders channel (coach `:11-22`, `channelReady`). The listener resets the flags and calls
   `setNotificationChannelAsync` again with the same ids and the new names; Android renames an existing channel.

After Release C an Android phone in Arabic shows the English app left to right (today it probably mirrors it,
`tooling.md` summary item 11), and so does an iPhone in Arabic once Arabic is in `CFBundleLocalizations`, which would
otherwise make React Native take the app's resolved localization as right to left (`RCTI18nUtil.m:99-103`).

### 2.7 Native configuration and the phone's own language lists

`apps/*/config/i18n.js` (identical, today a pass-through) becomes:

- the `expo-localization` config plugin (added with `npx expo install expo-localization`, `~57.0.2` in
  `expo/bundledNativeModules.json:61`), with `supportedLocales` for Android and iOS: English plus each language that
  has a committed `apps/*/config/locales/<code>.json` (the languages visible on phones). Taking the list from those
  committed files, not from `i18n/status/*.json` at build time, keeps the phone's language list and its permission
  texts the same (they change together, at merges). This writes Android's per-app language list
  (`android:localeConfig`, Android 13 and later) and iOS's `CFBundleLocalizations`;
- "allow RTL" off natively, before the first surface. Today it is on by default on both platforms
  (`ReactAndroid/.../modules/i18nmanager/I18nUtil.kt:40-41`, `React/Modules/RCTI18nUtil.m:48-55`). If the installed
  `expo-localization` has a config option that sets only "allow" (checked after `npx expo install`), it is used; any
  "force" option it has stays unset, because it would be applied again at every start and override the app's choice.
  Otherwise `plugins/with-app-direction.js` (new, identical in both apps, beside `plugins/with-upload-signing.js`)
  calls `I18nUtil.instance.allowRTL(this, false)` in `MainApplication.onCreate` and
  `RCTI18nUtil.sharedInstance().allowRTL(false)` in the AppDelegate before the root view is made;
- `android:supportsRtl="true"` kept (the Expo template's default);
- `expo.locales`: one generated file per language visible on phones, `apps/*/config/locales/<code>.json`, with the iOS
  permission texts under an `ios` object (section 9.4).

What the phone's own lists do and do not do:

- On Android 13 and later the per-app language list offers the languages the app offers. On iOS the Settings app
  lists for the app only the languages that are both in `CFBundleLocalizations` and in the person's iOS preferred
  languages.
- A change in the phone's per-app setting, or a phone-wide change of language, shows up at the next start as a
  `getLocales()[0]` different from `systemLocale`. The app cannot tell the two apart, so it never adopts either
  silently (a phone-wide change would otherwise override an in-app isiZulu choice, and through the account every
  other device). When the new first language matches a supported, visible language that differs from the app
  language and from `offered`, Home shows the offer card again (2.8); one tap switches through 2.6. A change of
  region only (`en-ZA` to `en-GB`) changes nothing. The web never offers on a browser language change after the first
  offer.
- A choice made inside the app does not change the phone's setting, and iOS shows its permission prompts in the
  localization it resolves from the phone's languages, not in the app's choice (section 9.4).

### 2.8 People who already use the app, invited clients

- After the update, a signed-in person has no `voltrix.language`. There is no gate: the app uses the account's
  language if one is saved, else English, and sets `chosenAt` to the epoch so any real choice wins. Their formats
  become today's look as explicit choices, `{ "region": "ZA", "hourCycle": "h23", "firstDay": 1, "digits": null,
  "kept": true }`, so nothing changes on the day of the update, even on a phone or browser set to `en-US` (many South
  African phones are, and so is Ryan's PC browser) and even though CLDR says weeks start on Sunday in `ZA`. The
  account gets the same through the rule of 2.5. New people get automatic formats from their device (4.1).
- Once per language, on Home, if the phone's first language matches a supported, visible language that is not the
  app language, a card offers it: the question in that language ("Sebenzisa i-Voltrix ngesiZulu?", from its peek
  bundle, 1.12, written by that language's translator with its own name in it) and in English ("Use Voltrix in
  Zulu?", `translate: false`), with "Switch" and "Keep English". `offered` records the language.
- Signed out with no choice: the gate.
- Invited clients: the invite page already passes a language (`site/src/invite.js`, `legal-site-store.md`
  section 3.4); the client app saves it with the invite (`apps/client/src/lib/pending-invite.ts`) and the picker
  suggests it.

## 3. The 99 languages

`i18n/locales.json` is the single list. Each entry: `code` (BCP 47), `english` (English name), `own` (the language's
name for itself, checked by a person), `script` (ISO 15924), `dir`, `wave` (section 13.1), `polite` (decision 15),
`fonts` (section 6, filled by `tools/fonts.mjs`), and, for the few languages CLDR leaves without data, `formatsFrom`
and `pluralFrom` (below). Plural categories are in `i18n/data/plural-categories.json` (1.8). Visibility is not in this
file: it lives in `i18n/status/<code>.json`, written by each language's gate (section 13.6). Every language except
English starts hidden. Right-to-left languages stay hidden on phones until the real-phone check (`DECISIONS.md:41-42`,
Appendix B); on the web they show once their gate and the right-to-left sweep pass.

South Africa (11; English visible from the start, the other 10 are wave A):

| Code | English name | Own name | Script | Dir |
|---|---|---|---|---|
| en | English | English | Latn | ltr |
| af | Afrikaans | Afrikaans | Latn | ltr |
| zu | Zulu | isiZulu | Latn | ltr |
| xh | Xhosa | isiXhosa | Latn | ltr |
| nso | Northern Sotho | Sesotho sa Leboa | Latn | ltr |
| tn | Tswana | Setswana | Latn | ltr |
| st | Southern Sotho | Sesotho | Latn | ltr |
| ts | Tsonga | Xitsonga | Latn | ltr |
| ss | Swati | siSwati | Latn | ltr |
| ve | Venda | Tshivenḓa | Latn | ltr |
| nr | South Ndebele | isiNdebele | Latn | ltr |

The 12 extra languages of decision 14 (wave B; shipped, hidden if a check fails):

| Code | English name | Own name | Script | Dir |
|---|---|---|---|---|
| ha | Hausa | Hausa | Latn | ltr |
| yo | Yoruba | Èdè Yorùbá | Latn | ltr |
| ig | Igbo | Igbo | Latn | ltr |
| so | Somali | Soomaali | Latn | ltr |
| om | Oromo | Afaan Oromoo | Latn | ltr |
| ti | Tigrinya | ትግርኛ | Ethi | ltr |
| rw | Kinyarwanda | Ikinyarwanda | Latn | ltr |
| sn | Shona | chiShona | Latn | ltr |
| ps | Pashto | پښتو | Arab | rtl |
| ckb | Central Kurdish (Sorani) | کوردیی ناوەندی | Arab | rtl |
| ga | Irish | Gaeilge | Latn | ltr |
| mt | Maltese | Malti | Latn | ltr |

More of Africa (8, wave B): `sw` Swahili (Kiswahili, Latn), `am` Amharic (አማርኛ, Ethi), `ny` Nyanja (Chichewa,
Latn), `mg` Malagasy (Malagasy, Latn), `lg` Ganda (Luganda, Latn), `wo` Wolof (Wolof, Latn), `ln` Lingala (lingála,
Latn), `ak` Akan (Akan, Latn). All left to right.

Europe (36, wave C; all left to right): `fr` French (Français), `de` German (Deutsch), `it` Italian (Italiano), `es`
Spanish, Spain (Español (España)), `es-419` Spanish, Latin America (Español (Latinoamérica)), `pt-BR` Portuguese,
Brazil (Português (Brasil)), `pt-PT` Portuguese, Portugal (Português (Portugal)), `nl` Dutch (Nederlands), `ca` Catalan
(Català), `eu` Basque (Euskara), `gl` Galician (Galego), `cy` Welsh (Cymraeg), `is` Icelandic (Íslenska), `da` Danish
(Dansk), `sv` Swedish (Svenska), `nb` Norwegian Bokmål (Norsk bokmål), `fi` Finnish (Suomi), `et` Estonian (Eesti),
`lv` Latvian (Latviešu), `lt` Lithuanian (Lietuvių), `pl` Polish (Polski), `cs` Czech (Čeština), `sk` Slovak
(Slovenčina), `sl` Slovenian (Slovenščina), `hr` Croatian (Hrvatski), `sr` Serbian (Српски, Cyrl), `mk` Macedonian
(Македонски, Cyrl), `bg` Bulgarian (Български, Cyrl), `ro` Romanian (Română), `hu` Hungarian (Magyar), `el` Greek
(Ελληνικά, Grek), `sq` Albanian (Shqip), `uk` Ukrainian (Українська, Cyrl), `ru` Russian (Русский, Cyrl), `ka`
Georgian (ქართული, Geor), `hy` Armenian (Հայերեն, Armn). Latin script unless named.

Middle East and Central Asia (8, wave D): `ar` Arabic (العربية, Arab, rtl), `he` Hebrew (עברית, Hebr, rtl), `fa`
Persian (فارسی, Arab, rtl), `tr` Turkish (Türkçe, Latn), `az` Azerbaijani (Azərbaycan, Latn), `kk` Kazakh (Қазақ
тілі, Cyrl), `uz` Uzbek (Oʻzbek, Latn), `mn` Mongolian (Монгол, Cyrl).

South Asia (13, wave D; all left to right except Urdu): `hi` Hindi (हिन्दी, Deva, polite), `bn` Bangla (বাংলা, Beng),
`ur` Urdu (اردو, Arab in Nastaliq style, rtl), `pa` Punjabi (ਪੰਜਾਬੀ, Guru), `gu` Gujarati (ગુજરાતી, Gujr), `mr`
Marathi (मराठी, Deva), `ta` Tamil (தமிழ், Taml), `te` Telugu (తెలుగు, Telu), `kn` Kannada (ಕನ್ನಡ, Knda), `ml`
Malayalam (മലയാളം, Mlym), `or` Odia (ଓଡ଼ିଆ, Orya), `si` Sinhala (සිංහල, Sinh), `ne` Nepali (नेपाली, Deva).

East and South-East Asia (11, wave D; all left to right): `zh-Hans` Chinese, Simplified (简体中文, Hans), `zh-Hant`
Chinese, Traditional (繁體中文, Hant), `ja` Japanese (日本語, Jpan, polite), `ko` Korean (한국어, Kore, polite), `th`
Thai (ไทย, Thai), `vi` Vietnamese (Tiếng Việt, Latn), `id` Indonesian (Bahasa Indonesia, Latn), `ms` Malay (Bahasa
Melayu, Latn), `fil` Filipino (Filipino, Latn), `km` Khmer (ខ្មែរ, Khmr), `my` Burmese (မြန်မာ, Mymr).

Totals: 99 languages (1 + 10 + 20 + 36 + 32); 6 right to left (`ar`, `he`, `fa`, `ur`, `ps`, `ckb`); 3 polite
(`ja`, `ko`, `hi`). Pseudo-locales (section 11): `en-XA` and `ar-XB`, never visible to customers.

**Where CLDR is thin.** Checked in this container with Node 22.23.4 (ICU 78.3, CLDR 48.0): `Intl.NumberFormat`,
`Intl.DateTimeFormat` and `Intl.RelativeTimeFormat` resolve `ts`, `ss`, `ve`, `nr` and `ny` to `en-US`, so ICU carries
no format data for them (their plural rules exist); `Intl.PluralRules('rw')` resolves to `en-US`, so CLDR 48 has no
plural rules for Kinyarwanda (its format data exists). Every other language of the list resolves to itself. So:

- `formatsFrom` names the locale whose patterns and number symbols a language takes when CLDR has none: `ss` and `nr`
  from `zu` (Nguni languages like isiZulu), `ve` and `ts` from `en-ZA`, `ny` from `en-MW` (Malawi). `nso`, `tn` and
  `st` have CLDR data, but their date formats are root's, the year first ("2026 Oktobore 9"), so they take `en-ZA`'s
  too, with its decimal comma ("9 Oktobore 2026", "1 250,5"); their own names, cities and regional data stay. Names
  (months, weekdays, day periods, relative-day words, unit words) are never borrowed: missing names become messages in
  `i18n/en/format/cldr.json`, translated like any other message, and the generator puts the translated names into
  that language's format data.
- A language with CLDR data of its own (`zu`, `tn`, `ps`) can still show root's English, which cldr-json fills in
  where the language has nothing. `tools/cldr.mjs` makes a gap of it where one word can take its place: "now",
  "today", "yesterday" and "tomorrow", the "or" of a list (`lists.orWord`, which takes the word's place in each
  `lists.or` pattern equal to root's), and the narrow weekdays when all seven equal root's "S M T W T F S" (one equal
  letter proves nothing: isiZulu's Sunday is "S" too). Weekday names and "AM" and "PM" equal to root's stay, as many
  languages write them so. Date patterns equal to root's ("y MMMM") stay root's unless `formatsFrom` replaces them.
- Relative times that only root gives ("+{0} min", "-{0} d") are gaps in every language, with or without
  `formatsFrom`: one message for each plural category of the language (`relative.hour.past.one`, "{0} hour ago"),
  which keeps `{0}` where the number goes. A language with patterns of its own (`af`, `zu`) keeps them.
- A regional overlay never puts root's English back over a gap.
- `pluralFrom` names the plural rules a language takes when CLDR has none: `rw` takes Swahili's (`one` for 1 with no
  visible fraction, `other` for the rest, as in `sw` and `lg`); its native review confirms it (13.5).
- `tools/cldr.mjs` fails for a language with neither CLDR data nor `formatsFrom`; it records per locale every field
  it filled from root, from `formatsFrom` or from translations (`i18n/data/coverage.json`), and uses the root (`und`)
  pattern only for a field no source has.
- The tests that compare our output with Node's `Intl` skip the languages with `formatsFrom` or `pluralFrom`, saying
  why in the test; those languages have hand-written expectations instead.

## 4. Region formats

Today no date, time, number, amount or unit goes through `Intl` or `toLocale*`; all are built by hand in English, "the
South African way" (`formats.md` summary item 1). Release C keeps the helpers' names and signatures (75 helpers called
from 685 lines, `formats.md` summary item 4) and changes what they return, so most call sites need no edit.

### 4.1 The format locale

On the device (`fmt()` in `src/i18n/runtime.ts`):

- Language: the app language.
- Region: `formats.region`, else the phone's region (`getLocales()[0].regionCode`; on the web the region of the first
  `navigator.languages` entry that has one), else the language's likely region (CLDR `likelySubtags`; only on the
  device, never on the server).
- Hour cycle: `formats.hourCycle`, else the phone's (`getCalendars()[0].uses24hourClock`; on the web the default of
  the browser's first language), else the region's: 24-hour for `ZA`, CLDR `timeData` elsewhere.
- First day of the week: `formats.firstDay`, else Monday when the region is `ZA`, else the phone's
  (`getCalendars()[0].firstWeekday`, which counts 1 as Sunday), else the region's CLDR week data. `ZA` comes before
  the phone because the phone only repeats CLDR, which says Sunday for `ZA` (an `en-ZA` phone reports Sunday), while
  Voltrix has always started weeks on Monday (`formats.md` section 3.3).
- Digits: `formats.digits`, else the format locale's CLDR default numbering system.
- Calendar: Gregorian, always (decision 21). The generator keeps only Gregorian data.
- House rules for region `ZA` in English: en-GB date patterns (day before month, no comma), "." as the decimal mark
  and a no-break space between thousands (`apps/coach/src/lib/units.ts:13,41`, `lib/money.ts:39,59`). Other South
  African languages keep their own CLDR marks (Afrikaans writes "1,5").
- People who used Voltrix before Release C keep today's look exactly, whatever their phone or browser says: the first
  start of the new build saves today's look as their explicit formats (2.8). Many South African phones and browsers
  run `en-US`, and so does Ryan's PC browser; without that, they would get month-first dates, 12-hour times and ","
  between thousands on the day of the update. New people get the automatic values above.

On the server (push words and calendar texts, 7.2 and 7.4), which has no phone to ask:

- `profiles.locale` null means the person never chose a language in a Release C build (they have not updated, or use
  only an old build). Their words and formats are exactly today's: English, region `ZA`, 24-hour, Monday.
- Otherwise the language is `profiles.locale`, and the formats are those the target phone resolved and sent
  (`push_devices.formats`, 2.5 and 7.2). For a phone that has sent none, and for the calendar feed, each field comes
  from the account's choices (`profiles.formats`), and a field still empty from region `profiles.country` (`not null
  default 'ZA'`, `supabase/migrations/20261010120000_round2.sql:40-41`; only trainers change it) and that region's
  defaults above. The server never uses likely subtags: `en` would become `en-US`.
- The rule is one function in the core (`i18n/core/format/server.ts`), used by `send-push` and `calendar-feed`, with
  tests for each branch.

### 4.2 Data

- Source: CLDR 48 from the `cldr-json` packages (`cldr-core`, `cldr-dates-full`, `cldr-numbers-full`,
  `cldr-localenames-full`, `cldr-units-full`, `cldr-misc-full`), each pinned at exactly `48.0.0` in
  `i18n/package.json`, with `i18n/package-lock.json` committed. CLDR 48 is also what Node 22.23.4's ICU carries
  (`process.versions.cldr` is `48.0`), so tests can compare our output with Node's `Intl`. Those tests stop with a
  clear message when `process.versions.cldr` is not `48.0` (1.8), and `tools/cldr.mjs --check` fails when the
  installed packages are not `48.0.0`.
- `tools/cldr.mjs` writes `i18n/data/cldr/<lang>.json` for each of the 99 languages: Gregorian month and weekday
  names (format and stand-alone, wide, abbreviated, narrow), day periods, the date and time patterns for the skeletons
  in 4.3, interval fallback, number symbols and patterns (compact short patterns included), the native digits,
  currency symbols and names for the 12 currencies of `lib/money.ts:8-21`, the units in 4.4, relative-time patterns,
  `contextTransforms`, list patterns, region names, language names, and time-zone city names. Plus `regions.json`
  (first day, hour cycle, measurement system, calling code per region) and `zones.json`. Gap fills come from
  `formatsFrom` and from `i18n/tr/<locale>/format/cldr.json` (section 3).
- Corrections (M5h). `i18n/data/cldr/corrections.json`, written by hand, holds the few places where CLDR's own data has
  a plain fault that a reader would take for an error of ours (June shown as "Jan" in Sesotho):
  `{ "<locale>": { "<pack path>": { "value", "was", "why" } } }`. `tools/cldr.mjs` puts each into its language's pack and
  into every region that inherits the fault, and `coverage.json` lists it under `corrections`; a `value` of `null` drops
  the field, which then reads as its fallback (a format form as the stand-alone one). Each path is corrected by itself:
  a month wrong both inside a date and alone needs two entries. A correction is allowed for a slip, a clash or a
  spelling at odds with CLDR's other form of the word, never for a preference between two good words, which goes to the
  native check; and only for a field of the language's own CLDR data: a gap is a translation's, a borrowed field
  `formatsFrom`'s, and English is locked. It retires by itself: when CLDR no longer gives `was`, the tool and its
  `--check` fail and name it, and whoever upgrades CLDR removes it or, if the fault is still there in another shape,
  writes the new `was`.
- The app carries English's data in the JavaScript bundle and each other language's data inside that language's
  bundle (1.12), so one read loads both; `regions.json` and `zones.json` ship in `generated/data/` (1.5).
- `Intl` stays only where it is today, for time-zone arithmetic (`apps/*/src/lib/zones.ts:29-36,38-55,91-101`, client
  `lib/trainer-week.ts:139-155`), and a failure there is shown, not hidden (4.7). Nothing is displayed through Hermes'
  `Intl` (`DECISIONS.md:53-55`).
- Hermes. Every core test runs on Node, but the apps run the core on Hermes V1, whose `Intl` and syntax support
  nobody here has measured (`formats.md` section 7.3; the container has no Hermes runtime, `tooling.md` section 1).
  So the gate compiles each app's generated core with the Hermes compiler React Native ships
  (`apps/coach/node_modules/hermes-compiler/hermesc/linux64-bin/hermesc`) and fails on any error; train gates also
  export both apps for Android, which compiles the whole bundle with it (12.4); and test builds carry the on-device
  check page (12.2), which runs the golden vectors on the phone itself (Appendix B item 11).

### 4.3 Dates and times

`apps/*/src/lib/format.ts` (identical) keeps every export; each maps to a CLDR skeleton:

| Helper | Today (`lib/format.ts`) | Skeleton |
|---|---|---|
| `time24` | `18:00` (`:25-27`) | `Hm` or `hm` by hour cycle; English 12-hour writes 00:00 as "midnight" (`DECISIONS.md:61`) |
| `timeRange` | `18:00–19:00` (`:30-32`) | CLDR interval format of the same skeleton |
| `longDate` | `Friday 9 October` (`:35-38`) | `MMMMEEEEd`, `yMMMMEEEEd` when not this year |
| `shortDate` | `Fri 9 Oct` (`:41-44`) | `MMMEd`, `yMMMEd` |
| `dayMonth` | `18 October` (`:47-49`) | `MMMMd` |
| `monthYear` | `October 2026` (`:52-54`) | `yMMMM` (stand-alone month where the language needs it) |
| `dayMonthShort` | `18 Oct` (`:57-59`) | `MMMd` |
| `weekdayShort`, `weekdayLong` | `Mon`, `Monday` (`:62-69`) | stand-alone `ccc`, `cccc` |
| `relative`, `ago` | `in 25 min`, `3 hours ago` (`:72-95`, plural by ternary at `:91`) | CLDR relative-time patterns with plurals; "now", "just now", "tomorrow", "yesterday", "on {date}" from `format.*` keys |
| `minutesSeconds` | `0:42` (`:98-101`) | digits and the CLDR time separator, native digits when chosen |

Named date styles inside messages (1.3) use the same skeletons:

| Style | Skeleton | English, region `ZA` |
|---|---|---|
| `short` | `yMd` | 09/10/2026 |
| `medium` | as `shortDate` | Fri 9 Oct |
| `long` | as `longDate` | Friday 9 October |
| `full` | `yMMMMEEEEd` | Friday 9 October 2026 |
| `dayMonth`, `dayMonthShort` | `MMMMd`, `MMMd` | 18 October, 18 Oct |
| `dayMonthYear` | `yMMMMd`: a full date without its weekday (the version dates of the legal texts, M4c) | 9 October 2026 |
| `dayMonthShortOrYear` | `MMMd`, `yMMMd` when the date is not in this year (the `server.push` series and session lines, M4c) | 9 Oct, 8 Jan 2027 |
| `weekdayDayMonth` | `MMMEd`, as `weekdayDayMonth` (`lib/days.ts:14-17`) | Thu 9 Oct |
| `monthYear` | `yMMMM`, stand-alone month | October 2026 |
| `monthYearGenitive` | `yMMMM` with the format-context month (genitive in Russian, Polish, Ukrainian, Czech) | October 2026 |
| `weekday`, `weekdayShort` | stand-alone `cccc`, `ccc` | Friday, Fri |

- Date and time outputs use no-break spaces, as today (`lib/format.ts:2-3,22`). Which space each output carries is
  fixed for English in `ZA` by the golden table recorded from today's code (F1b `golden.json`). Tests that compare
  other locales with Node's `Intl` map U+00A0 and U+202F to U+0020 on both sides first: ICU 78 puts U+202F in places
  where our patterns follow the golden table.
- Relative times inside sentences: today seven places put `ago()`'s standalone phrase into a sentence (coach
  `components/request-sheet.tsx:141`, `components/person-sheet.tsx:190`, `components/calendar-link-page.tsx:224`,
  `components/notices-list.tsx:98`; client `app/(app)/trainers/[id].tsx:490`, `app/(app)/(tabs)/plan.tsx:826`,
  `app/(app)/(tabs)/index.tsx:812`). They become messages with `{when, relative}` ("Asked {when, relative}"), so the
  translator places the phrase and its form. The renderer passes the formatter the argument's place: `start` (first
  in the message: first letter upper-cased in scripts with case), `standalone` (the whole message, as in a notice's
  time: CLDR `contextTransforms` for relative times), or `middle` (as CLDR gives it).
- Weekdays inside sentences are codes `mon` to `sun` that a translation may `select` on (1.9); a month and year
  inside a sentence is a date argument with `monthYear` or `monthYearGenitive` ("Client since {since, date,
  monthYearGenitive}").
- The other helpers (`formats.md` appendix A.1-A.2: `weekdayDayMonth`, `relativeDay`, `durationWords`,
  `durationLabel`, `leadLabel`, `trialLeft`, `weeksLabel`, `daysLabel`, `yearsLabel` and the rest) move to the same
  core: durations use CLDR unit patterns ("1 h 30 min") joined with the unit list pattern; counted words use
  catalogue plurals.
- The 12 hand-made month and weekday lists (`formats.md` section 2) are replaced by these helpers. The 8 places that
  take formatted text apart or compare it (`formats.md` section 3.7, for example `monthYear(...).split(' ')[0]` at
  coach `app/(app)/earnings.tsx:226` and `label === 'Today'` at `lib/chat.ts:276`) use parts or dates instead.
- Server-made dates: push and calendar texts are formatted by the functions in the person's format locale and time
  zone (4.1, section 7); owner notices by the apps from the facts in `ref` (7.5); the booking time sent as `'HH24:MI'`
  text (`supabase/migrations/20261011120000_round3.sql:1709`, shown as is at client `app/(app)/book.tsx:555`) is
  parsed and formatted by the app.

### 4.4 Numbers and units

- Numbers inside sentences are arguments, never digits written into the English text: "Daily calories should be
  between 500 and 10 000." (coach `components/client-nutrition.tsx:131`) becomes "Daily calories should be between
  {min, number} and {max, number}." and shows the reader's digits, grouping and decimal mark. The check warns on ASCII
  digits in English text outside a short allow-list (13.3).
- `formatNumber` (two functions share the name, `formats.md` A.4), `formatWeight`, `formatKcal`, `formatGrams` and
  the rest use the format locale's symbols, grouping and digits; unit words use CLDR short unit patterns (kilogram,
  pound, centimetre, inch, millilitre, US fluid ounce, gram, kilocalorie, kilometre, mile, hour, minute, second).
- Compact numbers: `compactCount` (`lib/social.ts:41-46`, identical; "1.2K", used at `components/reel-view.tsx:117,123`
  and coach `app/(app)/stories/[author].tsx:319`) becomes `fmt().number(n, 'compact')` and the message form
  `{n, number, compact}`, from CLDR's short compact patterns ("1,2 k" in French, "1,2 тыс." in Russian, "1.2万" in
  Japanese). It rounds toward zero, as today, so a count never shows more than it is and English stays byte for byte.
  A `compact` argument's plural takes CLDR's compact exponent as an operand (1.8).
- Signs: `fmt().number(n, style, { sign: 'auto' | 'always' | 'exceptZero' })` writes the locale's plus and minus
  signs (with the marks CLDR gives right-to-left locales). English keeps today's minus, U+2212, and on request `±0`
  (`signedNumber(n, decimals, 'plusMinusZero')`, `lib/format.ts`), which rounds the size half away from zero as
  today's `units.ts` does; other languages take CLDR's signs. The hand-made signs use it: client
  `app/(app)/progress/index.tsx:85`, coach `components/client-progress.tsx:76`, client `app/(app)/habits.tsx:239`,
  coach `lib/money.ts:59`.
- Units keep today's settings (`apps/coach/src/lib/settings.tsx:24-26`): weight kg or lb, length cm or in; water
  follows the weight unit (`lib/units.ts:85-108`); energy shows kcal (kJ stays an input choice, `lib/food.ts:311-317`);
  distance follows the weight unit, km for kg and miles for lb (today km only, client `lib/trainers.ts:61-63`); steps
  are a catalogue plural.
- Typed numbers. `parseNumber` (`lib/units.ts:20-26`) today accepts one `,` or `.` as the decimal mark and nothing
  else. From Release C it first maps compatibility forms (full-width digits and punctuation from Chinese and Japanese
  keyboards, "１２．５") to plain ones and every Unicode `Nd` digit (Arabic-Indic, Persian, Devanagari and the rest)
  to ASCII, with `text-tables.json` (1.5; no `String.prototype.normalize`). Then: U+066B and the locale's decimal mark
  are decimal marks; a single `.` or `,` followed by exactly three digits is a group mark when it is the locale's group
  mark, and otherwise a decimal mark, as today; spaces, no-break spaces, U+066C and the locale's group mark between
  digit groups are ignored. Examples: `en` (region `ZA`) "62,5" 62.5 as today, "1 250.5" 1250.5; `en-US` "1,250"
  1250; `de` "1.250,5" 1250.5, "1.250" 1250, "62.5" 62.5; `af` "1 250,5" 1250.5, "1,5" 1.5; `ar` "١٢٫٥" 12.5; `fa`
  "۱۲٫۵" 12.5; `ja` "１２．５" 12.5. Keyboards stay `decimal-pad`.

### 4.5 Money (coach only)

- Release C keeps the 12 currencies, cents everywhere, `MAX_PRICE_CENTS` and the caps (`lib/money.ts:8-21,40`). All
  12 have two minor digits in CLDR; NGN keeps two (decision 22).
- `formatMoney` uses the CLDR currency pattern and symbol of the viewer's format locale, with cents only when they are
  not whole (today's rule, `lib/money.ts:55-60`), and the locale's minus sign (4.4). In English for region ZA:
  `R1 250`, `R1 250.50`, as today.
- `spokenMoney` uses CLDR currency plural names instead of `SPOKEN` (`lib/money.ts:24-37`).
- `parseMoney` (`lib/money.ts:78`, its rules at `:91-113`) keeps its rules after the same digit and width mapping as
  `parseNumber`.
- Currency names in pickers come from CLDR.

### 4.6 Phone numbers

- `libphonenumber-js` (`/min` metadata) becomes a runtime dependency of both apps. A new `src/lib/phone.ts`
  (identical in both apps) parses with a default country, formats for display (national format when the number's
  country is the viewer's region, international otherwise), and builds WhatsApp numbers.
- `waNumber` (coach `lib/whatsapp.ts:53-79`) and `isPhoneNumber` (client `lib/trainers.ts:296-316`) are rebuilt on
  it. Default country: the trainer's country in the coach app (`profile.country ?? 'ZA'`, 5 places), the format region
  in the client app (today always 27).
- Phone numbers are always shown left to right: in messages they are `ltr` arguments (1.7), elsewhere inside
  `<LtrOnly>` (5.4).
- Country names come from CLDR, calling codes from `regions.json`.
- The server's `private.norm_phone` (`supabase/migrations/20261015090000_owner_centre.sql:142-174`) serves the owner
  centre's block list only and stays as it is.

### 4.7 Time zones

- Zone names on screen become CLDR's city names in the person's language, falling back to today's English city part
  of the IANA id (`zoneCity`, `lib/zones.ts:84-88`).
- The picker keeps its 12 suggested zones (`lib/zones.ts:10-23`), and search covers every zone in `zones.json`
  (shipped in `generated/data/`, 1.5) whether or not `Intl.supportedValuesOf` exists (today `allZones` needs it,
  `:91-101`).
- `HOME_ZONE` (`lib/zones.ts:6`) stays the fallback where no zone is known.
- A clock in another zone still needs `Intl` with `timeZone` (`wallClock`, `lib/zones.ts:38-55`; client
  `lib/trainer-week.ts:139-155`). Today `zonedParts` uses the phone's clock without a word when `Intl` cannot
  (`:103-114`). From Release C it also returns `exact: false` then (an added field; callers keep working), and a new
  `zoneWorks()` says once per start whether `wallClock` gives the right wall clock for two fixed instants in
  `Africa/Johannesburg` and `America/New_York`, checked against `zones.json`. Where a screen shows times on another
  zone's clock and `zoneWorks()` is false, it says "Times on this phone's clock": the time-zone sheet (coach
  `components/time-zone-sheet.tsx`, F5), the coach Calendar header (C4) and the client's trainer week (K3). The
  on-device check page reports it too (12.2).

### 4.8 Weeks and the clock in lists

- The first day of the week orders week strips, month grids and weekday pickers. Program weeks, booking rules and the
  database's week checks (`extract(isodow ...) = 1`, `formats.md` section 8.4) stay Monday-based in Release C.
- Start-time lists (`lib/sessions.ts:75-78`), quiet hours (`lib/push-rules.ts:131-134`) and booking hours
  (`lib/hours.ts:9-10`) keep their stored `HH:MM` values and show them in the person's hour cycle; the booking-hours
  parser reads both forms.
- Fixed hour boundaries (the greeting at coach `app/(app)/(tabs)/index.tsx:88-93`, meals at `lib/food.ts:45-51`,
  booking parts of the day at client `lib/book-times.ts:21-31`) stay; their labels are translated.

### 4.9 Sorting and search

- Names sort with one `Intl.Collator` per locale and options, made once by `i18n/core/fold.ts` and cached; sorts pass
  `collator.compare`. Today's 5 places (`formats.md` section 7.1) call `localeCompare` inside comparators (client
  `lib/trainers.ts:86,129,139`), which on Hermes builds a collator through the platform at every call. Where
  `Intl.Collator` is missing, the order is the code-point order of the folded key.
- Search folds case, accents, width and digits with the locale's rules (`fold.ts`, through `text-tables.json`):
  compatibility forms (full-width Latin, Arabic presentation forms) to plain ones, every `Nd` digit to ASCII,
  precomposed letters to their base letters, then lower case with Turkish and Azerbaijani dotted and dotless i.

### 4.10 Food search

Food search asks Open Food Facts in English only: `langs=en` (`lib/food.ts:404`, identical), the fields
`product_name` and `product_name_en` (`:255-256`, read at `:346`), and South African products first through
`countries:"en:south-africa"` (`:425`) and a matching pattern (`:401`, used at `:431,441`). From Release C:

- searches send `langs=<language>,en` and ask for `product_name_<language>` too;
- names show `product_name_<language>`, then `product_name`, then `product_name_en`, then `generic_name`;
- the local search uses the format region: `countries:"en:<slug>"`, where the slug is the region's English CLDR name
  in lower case with accents removed and every other character a hyphen (`ZA` gives `en:south-africa`, `GB`
  `en:united-kingdom`), and the local pattern matches the same slug;
- when the language gives nothing, the English results show, as today.

### 4.11 Names, initials and counters

- Names show as typed: a client as `first_name last_name` (`apps/coach/src/lib/clients.ts:33-35`), everyone else by
  their own `full_name`. The order is not changed by the reader's language: it belongs to the name, not the reader (a
  Japanese reader must not see "Nkosi Thabo"), and Voltrix does not know a name's culture. People with a family-first
  name type it in their order.
- Initials (`clients.ts:37-39`; `initialsOf`, `components/avatar.tsx:7-10`, identical) take the first grapheme of each
  part (`core/text.ts`), not the first UTF-16 unit, so an emoji or a letter with a combining mark stays whole, and
  upper-case it only when the result is still one grapheme.
- Inputs keep `maxLength` (60 inputs, `coach-texts.md:235-236`), which counts UTF-16 units on every platform and so
  never lets through more than the database's `char_length` limits count (code points). Counters ("{count}
  characters left", `components/comments-sheet.tsx:433`) count the same units, so they reach zero exactly when the
  field stops taking letters; a counter in graphemes would say room is left when the field refuses more.
- Text the apps cut for display (`slice` for previews and titles) is cut at a grapheme boundary with `clip(text, n)`
  from `core/text.ts`, so an emoji, a Devanagari cluster or a Thai syllable is never split. `core/text.ts` finds
  extended grapheme clusters (UAX #29) from property tables that `build.mjs` computes from Node's Unicode data; a test
  compares it with Node's `Intl.Segmenter` on a sample of every script here and lists the known differences. The
  server cuts the push preview with `Intl.Segmenter` (7.2).

## 5. Right-to-left

### 5.1 Rule

The app's direction follows the app language, never the phone's: native "allow RTL" is off in both apps (2.7), so
only `I18nManager.forceRTL` decides it. React Native reads the direction once per JavaScript runtime, so on phones the
direction is decided once per start, before the splash hides, and a change of direction always writes the native flag
and reloads at once (2.6). On the web the direction is the root's `dir` and changes instantly.

### 5.2 The web root and React Navigation

- react-native-web flips logical styles only under a `View` with a `dir` or `lang` prop, and its `I18nManager.isRTL`
  is always false (`react-native-web/dist/exports/I18nManager/index.js`; `tooling.md` summary item 9).
  `src/i18n/direction.tsx` wraps the whole app in a full-size `<View dir={dir} lang={locale}>` on the web, and our own
  `isRTL()` replaces every use of `I18nManager.isRTL`. The lint rule `voltrix/no-physical-sides` refuses
  `I18nManager` imports outside `src/i18n/`.
- React Navigation does not see that root. expo-router makes its container without a direction
  (`expo-router/build/ExpoRoot.js:135`), so the direction defaults to `I18nManager.getConstants().isRTL`
  (`build/fork/NavigationContainer.js:34`), always false on the web, and is provided as `LocaleDirContext` (`:99`).
  The header's back chevron (`build/react-navigation/elements/Header/HeaderIcon.js:11-12`), the tab bar's sidebar
  border (`build/react-navigation/bottom-tabs/views/BottomTabBar.js:116,208-214`) and the native stack's header
  (`build/react-navigation/native-stack/views/useHeaderConfigProps.js:112,250`) read it. So `SettingsProvider` wraps
  the screens in expo-router's own `LocaleProvider` (`<LocaleProvider direction={dir}>`, exported by `expo-router`,
  `build/exports.js:90-91`, `build/LocaleProvider.js`, which provides `LocaleDirContext`), beside its `ThemeProvider`
  (coach `src/lib/settings.tsx:202-205`, client `:212-215`): inside ExpoRoot's container and under the remount key.
  It is used on every platform; on a phone it equals the native flag after the start check of 2.6.
- Checks: in `ar-XB` on the web, the header's back chevron points right and the wide-window sidebar sits on the right
  (F4's smoke suite, F6a's sweep).

### 5.3 Logical style keys

- The 149 one-sided physical entries (coach 100 in 37 files, client 110 in 35, `tooling.md` appendix A) become logical
  keys: `marginStart`/`marginEnd`, `paddingStart`/`paddingEnd`, `start`/`end`, `borderStartWidth`/`borderEndWidth`,
  `borderStartColor`/`borderEndColor`, `borderTopStartRadius` and the like. Pairs with equal values become
  `marginHorizontal` and `paddingHorizontal`.
- `textAlign: 'left'` and `'right'` (7 in coach, 4 in client) become `align('start')` and `align('end')` from
  `src/i18n/direction.tsx`. On phones `'left'` already means the start in RTL (React Native swaps it); on the web the
  helper returns `'start'` and `'end'`. The phone check confirms the phone half (Appendix B item 4).
- Why: on phones React Native already swaps left and right in RTL (`I18nUtil.kt:47-48`, `RCTI18nUtil.m:20`);
  react-native-web never does. Logical keys make both platforms agree, so a web sweep in `ar-XB` shows what a phone
  shows, except scroll offsets, which differ by platform (5.5).

### 5.4 What must not flip

`<LtrOnly>` (`src/components/dir.tsx`, identical in both apps; `direction: 'ltr'` on phones, `dir="ltr"` on the web)
wraps: the V mark (`components/v-mark.tsx:31,38`), the tab indicator's slanted bar (coach
`app/(app)/(tabs)/_layout.tsx:216-220`, client `:163-167`), the logos placed with `marginLeft: -12` (`tooling.md`
section 11.4), the email code boxes (already `direction: 'ltr'`, `components/email-code.tsx:380`), phone numbers and
invite codes. Media controls (play, pause) do not flip. The owner centre (English, decision 19) is wrapped whole by its
stack layout, `app/(app)/owner/_layout.tsx` (identical in both apps), so it stays left to right in every language:
only its `Stack` (`:56` on) is wrapped. The same file's answer to someone who is not an owner ("This page isn’t
available", `:41-53`) is seen by ordinary people, so it is not part of the owner centre: it becomes
`src/components/not-available.tsx` (identical, X1), translated and in the reader's direction.

### 5.5 What flips on neither platform by itself

| What | Where | Fix |
|---|---|---|
| Segmented pill | `components/ui.tsx:559-560`, `:1629` | `translateX` times `dirSign()`; `left: SEGMENT_INSET` becomes `start` |
| Toggle knob | `ui.tsx:657` | `translateX` times `dirSign()` |
| ProgressBar | `ui.tsx:1293` | `transformOrigin` on the start side |
| Chevrons and arrows | 24 uses in coach, 20 in client (`tooling.md` appendix B), including `ListRow` `ui.tsx:939` and `Section` `:1002` | `<DirIcon name="chevron-forward">` draws `chevron-back` in RTL and the reverse |
| Story tap zones | `app/(app)/stories/[author].tsx` coach `:258`, client `:264` | the start third goes back |
| Charts | `components/line-chart.tsx:145-169,207-211`, `components/day-summary.tsx:163-188` | time runs right to left in RTL: x mirrored, axis labels on the start side |
| Horizontal scroll offsets | `components/chips.tsx:52-58,115-118` (identical: scrolls the chosen chip into view, finds the end), client `components/day-strip.tsx:56-63,111-116` (scrolls to the chosen day; loads more days near the end), coach `components/session-form.tsx:905-913,972-977` (scrolls to the chosen time; edge fades) | `logicalScroll()` in `src/components/dir.tsx` turns a platform offset into a distance from the start edge, and `scrollToStart(n)` does the reverse. On Android in RTL the reported `contentOffset.x` is measured from the left (`ReactAndroid/.../views/scroll/ReactScrollViewHelper.kt:143`) while the view keeps its place from the right (`ReactHorizontalScrollView.java:1348-1351,1439-1441,1674-1680`), so at the start the offset is at its largest: logical = content width − view width − x. In Chrome in RTL the offset is 0 at the start and negative after it: logical = −x. iOS as the phone check finds (Appendix B item 5) |
| Wide-window sidebar | `(tabs)/_layout.tsx` coach `:155`, client `:116`; borders `:117` / `:77` | on the right in RTL, border on its start side |

### 5.6 Checks

- `voltrix/no-physical-sides` (section 10.2) refuses new physical side keys, `textAlign: 'left'|'right'` and
  `I18nManager` imports; a file that draws only inside `<LtrOnly>` opts out with a first-line comment.
- Web sweeps in `ar-XB` (section 11) cover every screen; an `ar-XB` web test checks that the day strip does not ask
  for more days when it first draws; phone checks cover what only a phone can show (Appendix B).

## 6. Scripts, fonts and text that must fit

### 6.1 What exists

- Phones: full TTFs in `apps/*/assets/fonts` (Inter about 410 KB each, Chakra Petch about 78 KB each), loaded by
  `useFonts(FONT_FILES)` (`apps/coach/src/app/_layout.tsx:30`, `constants/fonts.ts:3`); a font that fails or takes
  more than 3 seconds falls back to the system font (`_layout.tsx:28-37`).
- Web: five Latin-subset WOFF2 files, about 90 KB, preloaded (`apps/*/public/index.html:16-22`), with `system-ui`
  behind them (`constants/theme.ts:243-244`).
- `Type` (`constants/theme.ts:274-324`): Chakra Petch in uppercase with letter spacing for `display`, `largeTitle`,
  `title` and `label`; Inter for the rest; fixed line heights; `includeFontPadding: false` on Android (`:255`).
- Coverage (`tooling.md` section 10.5): the phone Inter covers every Latin, Cyrillic and Greek language here except
  Afrikaans' old `ŉ`; Chakra Petch lacks Cyrillic, Greek, Venda, Hausa and Yoruba letters; the web subsets lack
  Latin Extended, Cyrillic, Greek and Vietnamese; nothing covers Arabic, Hebrew, Ethiopic, Indic, Thai, Khmer,
  Myanmar, Georgian, Armenian or CJK.

### 6.2 Type per script

`constants/theme.ts` gains `applyScript(locale)`, which rebuilds `Type` and `Fonts` (`theme.ts:246`) in place and
bumps the `themed()` version, exactly as `applyTheme` does for `Colors` (`theme.ts:189-213`). It runs at start and
before the remount of 2.6.

| Class | Languages | Headings | Body | Uppercase | Letter spacing | Line height |
|---|---|---|---|---|---|---|
| Latin | every Latin-script language | Chakra Petch when its glyphs cover the language's CLDR exemplar characters, else Inter SemiBold | Inter | yes, except `tr`, `az`, `ga` | as today | as today; `vi` x1.1 |
| Cyrillic and Greek | `sr`, `mk`, `bg`, `uk`, `ru`, `kk`, `mn`, `el` | Inter SemiBold | Inter | yes, except `el` | as today | as today |
| Armenian, Georgian | `hy`, `ka` | system | system | `hy` yes, `ka` no | 0 | x1.1; headings (`display`, `largeTitle`, `title`, `stat`) x1.25 |
| Arabic | `ar`, `fa`, `ps`, `ckb` | Noto Kufi Arabic | system | no | 0 | x1.25; headings (Noto Kufi Arabic) x1.45 |
| Nastaliq | `ur` | Noto Nastaliq Urdu | Noto Nastaliq Urdu | no | 0 | x1.8; `headline` x2.15, `button` x2.25 |
| Hebrew | `he` | system | system | no | 0 | x1.1 |
| Ethiopic | `am`, `ti` | system | system | no | 0 | x1.2 |
| Indic | `hi`, `bn`, `pa`, `gu`, `mr`, `ta`, `te`, `kn`, `ml`, `or`, `si`, `ne` | system | system | no | 0 | x1.35 |
| Thai, Khmer, Myanmar | `th`, `km`, `my` | system | system | no | 0 | x1.35 (`my` x1.6, its `timer` x1.7) |
| CJK | `zh-Hans`, `zh-Hant`, `ja`, `ko` | system | system | no | 0 | x1.2 |

- Line heights are measured: no style's ink leaves its line box in any class (`e2e/suites/scripts.mjs` fails if
  it does; M03b and M03c set the heading, Nastaliq and Burmese timer factors above, wave 0.3). `/scripts-check` draws
  every style, and the `timer` style in each set of digits a language shows by default (Arabic-Indic, Extended
  Arabic-Indic, Bengali, Devanagari and Myanmar besides Latin).
- Letter spacing is 0 for every joined or complex script: spacing breaks Arabic joining (a phone check confirms the
  rest, Appendix B).
- `textTransform: 'uppercase'` is off for Turkish and Azerbaijani (the platform cannot uppercase `i` to `İ` by
  language), Greek (accents), Irish (initial mutations) and Georgian (it would switch to Mtavruli).
- On Android, uppercase follows the phone's language, not the app's: React Native calls
  `uppercase(Locale.getDefault())` (`ReactAndroid/.../views/text/TextTransform.kt:31`), so a Turkish or Azerbaijani
  phone shows "SETTİNGS" in an English app; iOS upper-cases without a locale. So the shared `Text`
  (`components/ui.tsx`) upper-cases in JavaScript with `toUpperCase()`, which uses no locale, on Android when the
  phone's language is `tr` or `az`, and passes the original text as the accessibility label.
- Fonts in fixed sheets: three plain `StyleSheet.create` sheets use `Fonts` (`components/reel-view.tsx:202,247,266`,
  identical; coach `app/(app)/stories/[author].tsx:402,465,503`; client `:414,477,515`) and would keep the start-up
  fonts after a switch (in Urdu, reels and stories would not draw in Noto Nastaliq). They move to `themed()` (F6a, F6b,
  F6c), and the lint rule `voltrix/no-static-fonts` (10.2) refuses `Fonts.*` inside `StyleSheet.create`.
- Tall scripts (Nastaliq, Indic, Thai, Khmer, Myanmar) set `includeFontPadding: true` on Android, so
  `tight` (`theme.ts:255`) does not clip them.
- `tools/fonts.mjs` reads each TTF's character map (a small reader, no package) and decides, per language, whether
  Chakra Petch and Inter cover its exemplar characters; the result goes into `locales.json` `fonts`.

### 6.3 Font files

- Arabic headings (decision 16): Noto Kufi Arabic (SIL Open Font License), weights 600 and 700, TTFs taken from
  `@expo-google-fonts/noto-kufi-arabic` and copied into `apps/*/assets/fonts/`. Both together must add under 1 MB;
  `tools/fonts.mjs --budget` fails the check otherwise, and then only 700 ships.
- Urdu (decision 17): Noto Nastaliq Urdu (OFL), weights 400 and 700, same source; budget 1.5 MB, else 400 only.
- These load with `Font.loadAsync` only when the chosen language needs them, before `ready` or before the switch,
  with the same 3-second fallback.
- Web: the same families as WOFF2 subsets from `@fontsource/noto-kufi-arabic` and `@fontsource/noto-nastaliq-urdu`
  (Arabic subset), plus Inter (latin-ext, cyrillic, cyrillic-ext, greek, vietnamese; 400, 500, 600) and Chakra Petch
  (latin-ext, vietnamese; 600, 700) from `@fontsource/inter` and `@fontsource/chakra-petch`, each declared with its
  `unicode-range` in `public/index.html`, not preloaded: a browser downloads one only when a page uses those letters.
- The packages are only sources: the app's font files are copied into the repository with their licences, and no
  package is added to the apps' dependencies. Versions are recorded in `apps/*/assets/fonts/SOURCES.md`. (The test
  harness's fonts are not committed; they come from npm at a pinned version, 12.1.)
- On the web, `<html lang>` lets the browser pick Chinese or Japanese glyph forms. On phones React Native's `Text` has
  no language attribute, so Han characters follow the phone's language; this is a known limit (Appendix B).
- Test builds have a page, `src/app/scripts-check.tsx` (it renders nothing unless `EXPO_PUBLIC_I18N_PSEUDO` is `1`),
  that shows every script class in headings and body, for the sweeps and the phone check.

### 6.4 Text that must fit

- `fitFont` (`components/ui.tsx:53-58`, today `label.length * 0.62`) and `StatStrip`'s character room
  (`ui.tsx:1203-1207`) count graphemes (`core/text.ts`) and use a width factor per script class from `scriptInfo()` in
  `theme.ts`: Latin 0.62, Cyrillic and Greek 0.64, Arabic 0.55, Nastaliq 0.6, Hebrew 0.58, Ethiopic 0.75, Indic 0.7,
  Thai, Khmer and Myanmar 0.7, CJK 1.0; times 1.2 for the uppercase Chakra Petch styles with letter spacing
  (`display`, `largeTitle`, `title`, `label`, `theme.ts:274-311`) where the class keeps uppercase.
- The coach tab bar sizes labels to the longest translated tab label, not to "Calendar"
  (`app/(app)/(tabs)/_layout.tsx:108`); the coach home shortcuts (`app/(app)/(tabs)/index.tsx:126,997`) and the client
  home email (`app/(app)/(tabs)/index.tsx:1065-1066`) do the same.
- Tab labels (`fit: "tab"`) stay one line; on phones they shrink to 85 % at most (`adjustsFontSizeToFit`); the web
  ignores that (`tooling.md` section 9), so the length check (13.3) and the screenshot review carry the load.
- Long words. German, Finnish, isiZulu and others build long words that cannot break. The check limits each
  translation's longest word by fit class (13.3). On Android, body and long texts set
  `android_hyphenationFrequency="normal"` in every language except English (`react-native/Libraries/Text/TextProps.js:139`;
  the default is none, `ReactAndroid/.../views/text/ReactTextViewManager.kt:304-315`, and under Fabric
  `TextLayoutManager.kt:816-818`), so today's English line breaks do not change. Android hyphenates with the patterns
  of the phone's language, not the app's, so the phone check (Appendix B item 14) decides per script whether this
  stays on.
- Fixed widths with words (`tooling.md` section 10.4): call control labels get `max` and may wrap to two lines;
  session-time columns (`minWidth: 54`) are sized from the formatted sample time, since "10:30 PM" is wider than
  "22:30"; weekday chips use narrow weekday names; the row action's fixed width becomes a maximum with an ellipsis.
- Not done: measuring real glyph advances per class. That needs a text shaper and the phones' system fonts, which draw
  most of the 99 languages (6.2) and are not available here. The length budgets and floors (13.3), `en-XA` filling
  each class to its budget (11) and the screenshot reviews in every language (13.4) carry the load instead.

## 7. Server texts in each person's language

The server knows who a text is for in every family, but no language anywhere (`server-texts.md` summary). Release C
gives it one (`profiles.locale`, 2.5) and renders words where JavaScript and the shared core can run: in the Edge
Functions and in the apps. SQL keeps producing English for old builds and as a fallback, and adds the facts a
renderer needs. The owner centre stays English (decision 19).

### 7.1 The server catalogue

- `i18n/en/server/push.json`, `server/email.json`, `server/calendar.json`, translated like any other catalogue.
- `node i18n/tools/build.mjs --functions` writes `supabase/functions/_shared/i18n/` (git-ignored, made before tests
  and before every deploy): a copy of `i18n/core`; per visible language one file, `<locale>.json`, holding that
  language's compiled server messages and only the format data they use (the patterns of the named styles, day
  periods, month and weekday names, number symbols, relative-time and list patterns, the plural rule's name); and
  `packs.ts`, a map from locale to `() => import('./<locale>.json', { with: { type: 'json' } })` with one literal
  specifier per language. The deploy bundles every file the map names, and a cold start parses only the language the
  person needs. JSON imports with `with { type: 'json' }` work in Deno and in Node 22, so the functions keep "no Deno
  globals" and the same files run under Node for tests (`supabase/functions/send-push/send.ts:20`). The check fails a
  pack over 40 KB.
- The deploy file (section 15.3) makes the build a deploy step.

### 7.2 Phone notifications

- `push_render(p_id)` (`supabase/migrations/20261012090000_round4_notifications.sql:418-837`) is re-created under a
  checksum guard. Each branch that sets `title`, `msg` and `sub` also sets keys and arguments, and the result gains a
  top-level `i18n` object: `{ "title": [key, args], "message": [key, args], "subtitle": [key, args], "locale":
  profiles.locale, "device": push_devices.formats, "account": profiles.formats, "country": profiles.country, "zone":
  the zone it already uses }`. `push_claim` renders one outbox row at a time, each for one phone (`:864-926`), so
  `device` is that phone's formats. Dates and times go in `args` as ISO timestamps, not as text (today `push_when` and
  `push_day`, `:204-231`, and `to_char` at `:699-706`); weekdays as codes `mon` to `sun` (1.9); counts as numbers;
  a chat preview as the message's own text, clipped to 1,000 characters. `data.title`, `data.message` and
  `data.subtitle` keep today's English.
- Names. Where a branch uses a stand-in (`Someone`, `A client`, `Your trainer`; `server-texts.md` section 3), it
  passes no name and chooses the key for the no-name sentence; every no-name case is its own whole sentence
  (`DECISIONS.md:48-49`). Where it passes a name ("{who} booked {when}.", `server-texts.md:904-927`), the argument is
  declared `name`, and each translation uses its style guide's gender-free construction (1.9).
- `send-push` renders before sending: a new `localize(item)` runs at the top of `sendOne` (`send.ts:287`), before the
  platform branch (`:289-292`), so both Firebase's message (`message(item)`, `:158-171`, called at `:295`) and Apple's
  payload (`applePayload`, `apns.ts:134-145`, which reads `item.data`) carry the translated words. It resolves the
  format locale by the server rule of 4.1, replaces `data.title`, `data.message` and `data.subtitle` with the words in
  `i18n.locale` (today's English and look when the locale is null, unknown or not visible, or a key is unknown), cuts
  a chat preview to 300 graphemes with `Intl.Segmenter` (Deno has it; today SQL cuts at 300 characters,
  `push_clip`, `:249-257`, used at `:520`), and drops `i18n`, so Firebase and Apple never receive it. The plural
  counts (four in today's texts) use CLDR rules.
- Device formats. Each phone sends its resolved formats with `set_push_device_formats(p_device uuid, p_formats
  jsonb)` (migration 2, section 15.1), for its own row: the id `register_push_device` returns (`:1071-1138`, called at
  `apps/*/src/lib/push.ts:188`). It sends them after registering and after every change of language or formats (2.6).
- Compatibility: `push_claim` passes rendered items through unchanged; the old `send-push` reads only `data`, so a
  database ahead of the function still sends English; `register_push_device` does not change.
- The apps' Android notification channel names are re-created in the new language after a switch (2.6).

### 7.3 Emails

- The Send Email Hook (`supabase/functions/send-email/handler.ts`, built, off; 40 strings, `server-texts.md`
  section 10.1) renders from `server.email.*` in the person's language: it reads `profiles.locale` for the user's id
  with the service role key Supabase gives every function (`SUPABASE_SERVICE_ROLE_KEY`, added to the environment
  object of `supabase/functions/send-email/index.ts:13-16`), waiting at most 1.5 seconds; when that fails or is null,
  `user.user_metadata.locale` from the hook's payload (set at sign-up, 2.5); else English. It sets `<html lang dir>`
  (today fixed `lang="en"`, `handler.ts:477`) and keeps the code left to right (`:456`). The new address goes in as an
  `ltr` argument.
- One source of truth: `profiles.locale`, which `set_my_language` keeps current, so a change of language in Settings
  reaches the next email. The apps never call `auth.updateUser` for the language, and no SQL writes `auth.users` (no
  migration does today). At sign-up the metadata's `locale` reaches `profiles.locale` in the same transaction that
  makes the profile (15.1); if GoTrue calls the hook before that transaction is visible, the metadata answers.
- Until Ryan turns the hook on, Supabase sends the dashboard templates (`supabase/EMAIL-CODES.md`, live), which stay
  English. Turning the hook on is in section 17.
- `handler.test.ts` asserts English words (`:105`, `:187-205`); the tests gain cases per direction, per plural, for
  the profile read timing out, and for the metadata fallback.

### 7.4 Calendar feed

- A new `calendar_feed_v2(p_token text) returns jsonb` (service role only, like `calendar_feed`,
  `round3.sql:3062-3130`) returns facts instead of words: per event the client's first name and last initial, the
  session title, the trainer's first name and business name, whether it is online, the times; and the owner's
  `locale`, `formats`, `country` and time zone.
- `supabase/functions/calendar-feed/feed.ts` words the events from `server.calendar.*` (today `round3.sql:3096-3108`
  and `:3089`: names, "Training with ...", "Busy", "Video call in Voltrix") with the server rule of 4.1, and writes the
  calendar name. If `calendar_feed_v2` does not exist yet (`PGRST202`), it calls `calendar_feed` as today.
- The HTTP error texts (`feed.ts:23-25,46`) stay English: the owner of a dead link is unknown.
- Calendar apps cache the file for hours (`feed.ts:84,152-153`); a language change shows at their next refresh.

### 7.5 Messages from Voltrix (owner notices) and holds

- Stored rendered in English (`private.owner_notices`, `owner_centre.sql:1463-1474`), but `kind` and `ref` already
  hold the facts for most kinds (`server-texts.md` section 4). `my_notices()` (`:1496-1509`) returns both.
- New builds render each notice's title and standard sentence from `kind` and `ref` with `shared.notices.*` keys, and
  show the owner's own words (reasons, warnings) as written, below. When `ref` lacks a fact the key needs, they show
  the stored English. Old builds keep showing the stored English. No database change.
- Holds and removals say why in the person's language. Bans and removals carry a `reason_code`, one of 17
  (`private.reason_ok`, `owner_centre.sql:235-244`; on bans at `:533`, in removal notices' `ref` at
  `:2780,2821,2858,2902`). The hold screen (`components/hold-screen.tsx`, identical; today it shows only
  `ban.reason`, `:112,133-139`) and removal notices show the code's standard sentence first (`shared.hold.reason.<code>`,
  one whole sentence per code), then the owner's own words under "Note from Voltrix", whose translations say the note
  is in English; the owner's words carry `langProps('en')` (2.2).
- Emails to Voltrix from the apps keep English subjects (`translate: false`) with a fixed code in brackets, so support
  can sort them whatever the sender's language: "Please look again: suspended account [hold-suspended]" and "Please
  look again: blocked [hold-blocked]" (`hold-screen.tsx:157-160`), "My information [my-information]" (`:215`).
- Rows tidied after a year (`owner_centre.sql:3592-3593`) never reach the apps: `my_notices()` returns 180 days only.
- The coach store build's English swaps (`lib/notices.tsx:56-75`, both apps) become store-build keys.

### 7.6 Announcements (decision 20)

- `private.announcements` (`owner_centre.sql:1527-1539`) gains `translations jsonb not null default '{}'`:
  `{ "<locale>": { "title": "...", "body": "..." } }`, same limits (60 and 280 characters).
- New `owner_save_announcement_translations(p_id uuid, p_translations jsonb)` (owner only, like
  `owner_save_announcement`, `:3262`), and `current_announcements_v2(p_app text)`, which returns the caller's language
  when the announcement has it, else the English. `current_announcements` (`:1548-1565`) stays for old builds.
- The owner centre's announcement form (English) gains "Add a translation": a language and the two fields.
- The banner (`components/announcement-banner.tsx`, both apps) calls v2 and falls back to v1 on `PGRST202`.

### 7.7 Content shown by key

| Content | Today | Release C |
|---|---|---|
| 50 built-in exercises | English names, unique by `lower(name)` only among rows with no trainer (`20261007170000_exercises_and_workouts.sql:16,117-167`); trainers may add exercises with any name (`:57`); templates join on the English name (`round2.sql:1182`) | new `exercises.key text unique`, set for the 50 library rows only, matched by `trainer_id is null and lower(name) = ...` (a trainer's own "Barbell squat" keeps no key); the apps show `content.exercises.<key>` when `key` is set, the stored name otherwise; the English names never change; the library sorts by the shown name |
| 12 Voltrix templates | `name`, `summary` and a JSON `body` (`round2.sql:1621-1890`); copied in English by `use_voltrix_template` (`:1134-1201`) | shown from `content.templates.<slug>.*`; new `use_voltrix_template_v2(p_template, p_name, p_program, p_texts jsonb)` writes the texts the app passes (the trainer's language), field by field, English where a field is missing; the exercise join stays on English names |
| 8 health questions | English from `health_questions(p_version)` (`round3.sql:2731-2753`); the client signs the answers, and trainers rely on them | shown from `content.health.<key>` only once the language's health texts have passed the native check (`healthNative`, 13.5, 13.6). Until then the questions and their answer choices show in English with `langProps('en')`, under a translated line: "These questions are shown in English until a native speaker has checked the translation." The rest of the screen is in the person's language. The form stores the language its questions were shown in (`health_forms.locale`, 8.3, 15.1). An unknown key shows the server's English |
| Specialties | saved as English values (`apps/coach/src/lib/specialties.ts:2-21`) | catalogue entries carry the stored value (`stored`), the apps show the key for a known value and free text as typed |
| Report reasons | `REPORT_REASONS` in `lib/owner-rules.ts:203-232` (both apps), shown in everyone's report sheet (`components/report-sheet.tsx:95`) | the report sheet shows `content.reportReasons.<code>`, and the English label for an unknown code; `owner-rules.ts` itself, including the South African business days at `:282-332`, is the owner centre's and does not change |
| Meal names | a meal left unnamed is saved as "Meal 1", "Meal 2" (coach `components/client-nutrition.tsx:136-138`) and shown to the client as stored | still saved as the English "Meal N" (old builds show it, and the database takes names of 1 to 100 characters, `supabase/migrations/20261008200000_nutrition.sql:67-92`); `mealName()` in `lib/food.ts` (identical, X5) shows a stored name matching `^Meal \d+$` as `shared.food.mealDefault` ("Meal {n, number}") in the reader's language, and any other name as typed; the coach and client nutrition screens use it (C3, K4) |

Copies stay what they are: once copied, a program is the trainer's own text, and clients' logs keep the names they
were saved with (`20261009220000_training_progress_habits.sql:754-758`).

### 7.8 Stand-in words

`Client`, `Your trainer`, `Someone`, `Session`, `Busy` and `🎬 Reel` come from the server inside answers and rows
(`server-texts.md` section 6). The apps recognise them in the fields where the server puts them and show their own
whole sentence for the no-name case; a shared reel is recognised by `shared_reel` (`lib/social.ts:37-38`), not by the
stored `🎬 Reel` text. The server keeps writing them for old builds.

### 7.9 Database refusals

- Today 201 statements in 66 live functions can reach a person (146 distinct strings); 287 of the 290 live refusals
  give the app only a SQLSTATE, mostly `22023` (`server-texts.md` sections 1.2 and 12).
- Existing statements are not re-created. `tools/raises.mjs` reads every migration and writes
  `i18n/en/errors/server.json` (one key per distinct people-facing sentence, with a note naming the function) and
  `i18n/data/error-map.json` (exact English sentence to key; for the statements with `%` values, a pattern with named
  groups to key and arguments). The 15 "developer wording" strings (58 statements, 42 of them "Not signed in") map to
  one key, `errors.server.generic`. From every later migration it also takes the sentence of each raise that carries a
  `vt:` hint, under that key. After its first run, only train merges re-run it (PLAN.md, the conductor).
- Patterns that capture a person's name get two keys, one with the name and one without: "Message % to cancel" and
  "Agree to what % will see first." (`server-texts.md:510-511,526`; `round3.sql:2083,2086,2402`) can capture the
  stand-in "your trainer" (`round3.sql:2076`) or print `<NULL>`. The map sends a capture that is empty, `<NULL>` or a
  stand-in of 7.8 to the no-name key, so no English stand-in lands inside a translated sentence. `tools/raises.mjs
  --check-map` tests both keys of every such pattern.
- Why a map rather than hints everywhere: adding a hint means re-creating 66 live functions, each under a checksum
  guard, for words the map already identifies exactly.
- From Release C on, every function a migration creates or re-creates raises with a hint and arguments:
  `raise exception '<English sentence>' using errcode = '22023', hint = 'vt:<key>', detail = '<json arguments>'`.
  The hints `busy` (`round3.sql:1993`) and `mfa` (`owner_centre.sql:386`) and the code `VT001` (`terms.sql:271`) stay.
- `plainError` (`apps/coach/src/lib/errors.ts:89-116`, client `:77-104`) finds words in this order: a `vt:` hint (key
  plus JSON arguments from `details`); the request-gate marker and Auth's English (the `AUTH` patterns,
  `errors.ts:12-37`); the error map; the code's own sentence (`CODES`, `errors.ts:41-53`, as keys). An unmapped
  sentence shows as it comes in English and as the code's general sentence in any other language.
- The apps' own errors match codes, not English: the network pattern (`errors.ts:39`, which includes "timed out")
  stays for errors from outside, and the apps' own timeouts throw an error with `code: 'timeout'`
  (`lib/location.ts:30` throws `'Timed out'` today), which `plainError` maps to a key.
- `tools/raises.mjs --check` fails when a migration dated from Release C on (`20261203000000` and later) has a
  people-facing `raise` without a `vt:` hint.
- App code that compares the server's English (`server-texts.md` section 1.2: the request and person sheets,
  `components/request-sheet.tsx:22-28`; the session sheet's `startsWith`, `app/(app)/sessions/[id].tsx:92`; the
  booking patterns, client `lib/booking.ts:219-223`; the share and call patterns, `components/share-sheet.tsx:73`,
  `app/(app)/call.tsx:573`; the store-build swaps) compares keys instead. The owner centre's comparisons stay.
- Other paths that show the database's words (client `saveError`, coach `replyErrorMessage`, coach `addFailure`;
  `server-texts.md` section 1.1) go through the same lookup.

### 7.10 What stays English on the server

The owner-only refusals (71 strings), the `owner-actions` replies, the owner centre's activity-log words, the
calendar feed's HTTP texts, the subjects of emails to Voltrix (7.5), and the owner's own words unless an announcement
has a translation.

## 8. Legal texts

English is the agreement until a professional legal translation exists; translations are marked as summaries
(decision 11). Binding English never changes wording in this release (`DECISIONS.md:59`).

### 8.1 The binding documents stay English

- The Terms of Service, the Health and Safety Notice, the Community Rules and the Privacy Policy (678 strings, about
  17,100 words, `legal-site-store.md` summary item 1) are not translated in Release C.
  `apps/*/src/components/legal/legal-content.ts` does not change by one byte. Train H's merge step is the one
  exception, decided in TRAINS: the Privacy Policy gains the step counter's paragraph through `scripts/legal` at
  version 2026-10-13, flagged for the attorney, and the pin then moves in the commit after the legal commit, because
  a commit cannot name its own hash (a new version still moves it in the same reviewed commit).
- Two things hold that: `scripts/legal/tests/build.test.mjs:15-36` compares `legal-content.ts` with a fresh build of
  the generator, and the legal pin. The pin is needed because a change to the generator together with its output, or
  to that test, would pass the test. `i18n/legal-pin.json` names a commit (first written by F2d at the base commit,
  later only by the conductor), and the gate (12.4) fails when any of `apps/*/src/components/legal/legal-content.ts`,
  `scripts/legal/content/**`, `scripts/legal/history/**` or `scripts/legal/out/**` differs from that commit. A new
  legal version (section 17, item 1) moves the pin in the same reviewed commit.
- In a translated app, the reader shows a translated note above the document: "This document is in English. The
  English text is the agreement." The document itself is wrapped in `<LtrOnly>` with `langProps('en')` (2.2): an
  Arabic app shows it left to right, VoiceOver reads it with an English voice (`accessibilityLanguage`, iOS only), and
  browsers know it is English (`lang`). Android has no such prop, so TalkBack reads it with the app language's voice:
  a known limit (2.2).
- Code that finds sections by their English titles (`components/legal/legal-document.tsx:23-37`,
  `subscribe-view.tsx:28`, `community-rules.tsx:10`) keeps working, because the documents stay English; it is left
  alone in Release C.

### 8.2 Short legal texts

- The acceptance screen (`ACCEPT_SCREEN`, 21 strings, `legal-content.ts:1279`), What's changed (`WHATS_CHANGED`, 5,
  `:1332`), the coach subscription lines (`SUBSCRIPTION_LINES`, 6, `:1347`) and the Community Rules' short version
  (8 points, `:942`, plus the line beside it in `components/community-rules.tsx:31-33`).
- `scripts/legal` also writes `i18n/en/legal/short.json`, one stable id per string (`accept.point1`,
  `whatsChanged.intro`, `subscription.cancel` and so on), from the same content files. A test requires every text in
  `short.json` to equal its string in `legal-content.ts`.
- Each language's status has `legalShort`: `english` until a native speaker has checked that language's short texts
  (decision 12), then `summary`.
  - `english`: the English text, with `langProps('en')`, under a translated note: "Shown in English until a native
    speaker has checked the translation."
  - `summary`: the translation, marked as a summary with "Show the English". The marker's English is "A summary in
    this language. The English text is the agreement."; each translation names its own language in it (1.9).
- The 8 health questions follow the same rule with their own flag, `healthNative` (7.7).
- Translating these texts changes no English, so it needs no new `TERMS_VERSION` (`scripts/legal/README.md:90`),
  provided the attorney agrees: question 2 of `legal-site-store.md` "For the attorney" (`:532-534`) asks whether
  translated consent texts need fresh consent. If the answer is yes, the first language to reach `summary` ships with
  a new `TERMS_VERSION` made with `scripts/legal` (the English unchanged, the version and its history entry new), and
  people accept again in their language.

### 8.3 What the record keeps

- `terms_acceptances` gains `locale` (the app language when the person accepted) and `shown` (`english` or `summary`).
  `TermsPayload` (`apps/*/src/lib/terms.tsx:34-40`) sends both; `record_terms` (`terms.sql:188-250`) is re-created to
  store them. Old builds send neither and the columns stay empty.
- `health_forms` gains `locale`: the language the questions were shown in (`en` while they show in English, 7.7),
  written by `save_health_form_v2` (section 15). There is one row per person (`round3.sql:2790-2791`), and the old
  `save_health_form` re-signs it with an upsert that leaves other columns alone (`:2864-2868`), so a form signed in
  isiZulu with a new build and signed again with an old one would keep `zu` for answers given to English questions.
  So a trigger clears `locale` whenever `signed_at` changes and `locale` keeps its value in the same statement;
  `save_health_form_v2` writes `locale` in a second statement.
- The website's legal pages stay English (`site/tests/legal.test.mjs:69`: every page says the English text applies).

## 9. Web build, website, store and permission texts

### 9.1 The web apps

- `<html lang>` is fixed at build time from `app.json` `web.lang`, unset, so `en` (`public/index.html:2`;
  `tooling.md` section 8). The pre-paint script that already reads `valtrix.settings` for the theme
  (`public/index.html:24-34`) also reads `voltrix.language` and sets `lang` and `dir` on `<html>` before the first
  paint.
- Bundles are assets with hashed names (1.12), cached by the browser. Expo names them `<name>.<hash>.i18n`, and
  Cloudflare Pages serves an unknown extension as `application/octet-stream`, which it does not compress; today's
  `_headers` covers only `sw.js`, the manifest and `index.html` (`.github/workflows/web-deploy.yml:94-100`). So the
  deploy adds a rule for `/assets/src/i18n/generated/bundles/*` with `Content-Type: application/json;
  charset=utf-8`, so Cloudflare compresses them (W1); the release checks it on the live site with `curl -I` and
  `Accept-Encoding: br, gzip` (PLAN REL-4).
- The web deploy runs on `main` only when `apps/client/**`, `apps/coach/**` or the workflow changes
  (`web-deploy.yml:12-19`), so a change to translations alone would never reach the web apps; `i18n/**` joins the
  paths (W1).
- `manifest.webmanifest` stays English (`:6-7`): its name and description must equal the English Microsoft listing
  (`scripts/tests/web-app.test.mjs:19-41`).
- The offline page in `sw.js` (`:25-70`, English, pinned by `web-app.test.mjs:84-120`): after each language load the
  app posts the page's three texts, `lang` and `dir` to the service worker, which keeps them in a Cache Storage entry
  (words only, nothing about the person) and uses them when the network is gone; without them, English. The comment
  "sw.js keeps nothing" (`public/index.html:8`) is updated to say what it keeps.
- Fonts: section 6.3.

### 9.2 The website

- The invite page gets every visible language. `site/src/i/l/<code>.json` and `index.json` are generated by
  `build.mjs --site` from `i18n/en/site/invite.json` and its translations, and committed (the site build reads them;
  its own check at `site/build.mjs:77-94` keeps working). `index.json`'s `rtl` list gains `ps` and `ckb`. The mapping
  from keys to files is in Appendix C.
- The existing Afrikaans and Arabic files seed those languages' translations (`by: "review"`), and the build keeps the
  hand-made `af.json` and `ar.json` until those languages are visible, so the page never loses a language it has
  today. They quote the client app's labels through `{@key}` references (1.3), so the quote always matches the app in
  that language, and English where the app is not yet in that language.
- The coach app's WhatsApp invite (`lib/whatsapp.ts:130-179`) gets a "Message language" choice in the invite sheet,
  set to the trainer's app language at first; the message is written from that language's peek bundle (1.12), and the
  link gains `?l=<that language>` (today none, `lib/whatsapp.ts:121-125`). The page and the client app's picker suggest
  it; the client can change it on both.
- The page's `<noscript>` text and its Open Graph title and description (`legal-site-store.md` section 3.4) stay
  English on purpose: link previews (WhatsApp, Facebook) read them before any language is known, and one address serves
  every language.
- The site's other pages stay English in Release C (about 135 strings; `legal-site-store.md` "For the design"). Their
  support and delete-account steps quote the app's English labels and menu paths (`site/lib/pages.mjs:336-356,414-420,454`,
  `legal-site-store.md` item 12), which a translated app no longer shows: W1 rewrites those steps to name each icon and
  its place ("the gear at the top right of Home") and adds a line that labels are quoted as they read in English.
- The site copies the client app's fonts (`site/build.mjs:24-31`), so it gets the new subsets; headings stop being
  uppercased and letter-spaced for scripts in section 6.2's no-uppercase rows (`site/src/site.css:233-255`), through
  `:lang()` rules.
- Tests: `site/tests/invite-core.test.mjs:103` ("the site has English, Afrikaans and Arabic") becomes "every visible
  language"; `site/tests/e2e.mjs` checks the invite page in each visible language. `site/tests/legal.test.mjs` does
  not change.

### 9.3 Store

- Google Play listings and release notes for every visible language Play supports: `store/listings/<code>.json` and
  `store/whats-new/<code>.txt`, generated by `build.mjs --store` from `i18n/en/store/*.json` and committed, with the
  mapping of Appendix C. `scripts/play-publish.mjs` already maps language codes to Play's (`:34-59`) and uploads
  release notes (`:233-256`); it also uploads the listings. `store/check.mjs` (today `en.json` only, `:19`) checks
  every listing's lengths. App Store text stays English in Release C.
- English has one source: `build.mjs --store --check` fails when the English store catalogue differs from the `play`
  fields of `store/listings/en.json` or does not reproduce `store/whats-new/en.txt` byte for byte (12.4). The other
  fields of `en.json` (contact, ids, categories, App Store and Microsoft text) stay only there (Appendix C).

### 9.4 Permission texts

- The 6 iOS permission texts per app are config-plugin options in `apps/*/app.json`, some repeated for two plugins
  (coach `:35-37`, `:43`, `:59`, `:65`, `:72-73`, `:80-81`; client `:35`, `:49-51`, `:59`, `:65`, `:72-73`,
  `:80-81`); they get keys
  `native.permissions.<app>.<photos|camera|microphone|faceId|location|savePhotos>`; English stays in `app.json`.
- `build.mjs --native` writes `apps/*/config/locales/<code>.json` per language visible on phones, with the texts under
  an `ios` object (Appendix C): Expo's `locales` format puts flat keys on both platforms, and Android would carry
  them as unused string resources. `config/i18n.js` sets `expo.locales` to them, and the same committed list gives
  `supportedLocales` (2.7). Expo's writers do not escape quotes (`@expo/config-plugins` 57.0.10
  `build/ios/Locales.js:70`), so the generator escapes `\` and `"` itself; a test runs Expo's writer on every file and
  parses the result.
- What the phone does with them, stated as limits: iOS shows permission prompts in the localization it resolves from
  the person's preferred languages and the app's `CFBundleLocalizations`, not in the in-app choice, so a person who
  chose isiZulu on an English iPhone sees English prompts. Android's system permission dialogs always use the phone's
  language. The apps do not write `AppleLanguages` to steer iOS (React Native's `Settings.set`): it is unverified
  without an iPhone here, and it would change every system view of the app at the next launch.
- Android's permission explanations are already in-app text shown before each prompt, translated like the rest.
- Native "allow RTL" off (2.7) ships before any right-to-left code enters `supportedLocales`, because adding one to
  `CFBundleLocalizations` would otherwise let React Native mirror the app by the phone's language
  (`RCTI18nUtil.m:99-103`).

## 10. Stopping new English literals

### 10.1 Two guards

ESLint rules give feedback while editing; a counting scanner is the hard gate, because a rule can be silenced line by
line and a count cannot. Both read one scope list, `i18n/eslint/scope.cjs`: every `.ts` and `.tsx` file under
`apps/*/src`, except `src/i18n/**` (the runtime and the generated bundles), git-ignored files and the owner centre,
which stays English (decision 19): `src/components/owner/**`, `src/app/(app)/owner/**`, `src/lib/owner*.ts*`,
`src/components/owner-entry.tsx`. Both use one AST walk, `i18n/eslint/walk.cjs`, so they cannot disagree.

### 10.2 The ESLint plugin

`i18n/eslint/index.cjs` is a local plugin (no package), loaded by `apps/*/eslint.config.js` (identical, today one
project rule at `:10-25`) as `voltrix`:

| Rule | Refuses |
|---|---|
| `voltrix/no-literal-text` | Every string literal, template literal and JSX text with letters, unless its place marks it as not text: import and `require` paths; `testID`, `nativeID`, `href` and route paths; style values; icon names; object keys; operands of comparisons and `switch` cases (codes); the names passed to `.rpc()`, `.from()`, `.channel()`, `.storage.from()` and `.functions.invoke()`; regular expression sources; keys of `t()` and `<T k>`; `console.*` arguments; the brand names "Voltrix" and "Voltrix Coach"; and a line with `// i18n-ignore: <reason>`. This is the inventory's counting method (`coach-texts.md:9-13`). A list of props would miss `setError('...')` (43 in coach), `return '...'`, `throw new Error('...')` (12), `plainError(e, '...')` fallbacks (48), `headerBackTitle: 'Back'` (coach `app/(app)/_layout.tsx:49`), `tabBarAccessibilityLabel` (coach `(tabs)/_layout.tsx:173`) and module constants such as `CHANNEL_NAMES` (`lib/push-app.ts:9-16`) |
| `voltrix/no-plural-ternary` | a conditional or logical expression whose test reads a number (a comparison with a number, a `.length`, a count) and whose branches are texts or `t()` calls: `=== 1`, `=== 0`, `> 1`, `< 2` and the like (at least 106 in coach, `coach-texts.md` pattern C; client `lib/book-times.ts:43-48`, client `app/(app)/(tabs)/chats.tsx:60,63`). Plurals belong in the message (1.8) |
| `voltrix/no-concat-text` | sentences built from pieces: a translated text joined with `+` or inside a template literal; JSX children of one `Text` that mix a `t()` result or an `{expression}` with letters or with another `t()`; `Text` runs side by side inside one `Text` (`coach-texts.md:181-192`, `client-texts.md:80-92`); `.join()` on an array that holds a `t()` result; a `t()` result passed as an argument of `t()` (1.9). The message points at arguments and rich-text tags (1.10) |
| `voltrix/no-top-level-t` | `t()` at module top level (1.6) |
| `voltrix/no-physical-sides` | physical side style keys, `textAlign: 'left'` or `'right'`, and `I18nManager` imports outside `src/i18n/` (section 5); a file that draws only inside `<LtrOnly>` opts out with a first-line comment `// voltrix: ltr-only, <reason>` |
| `voltrix/no-static-fonts` | `Fonts.*` inside `StyleSheet.create`, which a change of script would not reach (6.2) |

They warn until the freeze (the extraction trains remove what is there) and are errors after it (section 14).
Extraction packages also run `npx eslint --max-warnings 0` on the files they own. `react/jsx-no-literals`
(`tooling.md` section 4) is not used: it does not see props or constants, where most of the apps' text lives.

### 10.3 The counting scanner

- `i18n/tools/literals.mjs` parses every file in scope with the apps' own TypeScript
  (`apps/coach/node_modules/typescript`) and counts, per file and per rule, what each of the six rules flags (through
  `walk.cjs`), plus every `i18n-ignore` comment and every `eslint-disable` that names a `voltrix/` rule.
- `i18n/literals-baseline.json` holds the counts. `--check` fails when any count rises or a new file has any.
- `--write` only lowers counts: it refuses to raise one or to add a file with counts. Only the conductor runs it, at a
  train merge, after `--check` has passed (PLAN, the conductor); packages never edit the baseline.
- After the freeze the baseline is zero for every file in scope, except listed `i18n-ignore` lines, each with its
  reason.
- The same scanner lists the keys the code uses (`t('...')`, `<T k="...">`, and string constants typed `Key`).
  `check.mjs` reports catalogue keys no code uses, in the namespaces the apps' code names directly: `shared`, `coach`,
  `client`, `language`, `errors.app` and `format.app`, minus keys whose `dynamic` field names the file that builds
  them (1.2). The other namespaces are read by key from data or by other programs (`content.*`, `errors.server.*`,
  `server.*`, `format.cldr.*`, `legal.short.*`, `native.*`, `site.*`, `store.*`) and are not checked this way. A
  warning until the freeze, an error after.

## 11. Pseudo-locales

`i18n/tools/pseudo.mjs` makes both from English at build time, for every app bundle:

- `en-XA` (accented, longer): letters become accented look-alikes ("Settings" becomes "[Šéţţîñĝš one two]"), wrapped
  in brackets, and each message grows to the budget its `fit` class allows a translation (13.3): tab 1.3x, chip and
  header 1.5x, button 1.6x, row 1.8x, body and long 1.4x, never below the class's floor; at least 2x for `body` and
  `long` messages of 10 characters or fewer; exactly `max` where one is set. Arguments, tags and ICU syntax are kept.
  English plural rules. It shows text that is not from a catalogue (unaccented), text cut short (a missing bracket)
  and layouts that do not stretch as far as a translation may, so a clean `en-XA` sweep means any translation within
  its budget fits.
- `ar-XB` (right to left): direction `rtl`. Each message starts with RIGHT-TO-LEFT MARK (U+200F), as Android's own
  `ar-XB` does, so its first strong character is right to left. Only the literal text parts of the compiled message
  are wrapped in RIGHT-TO-LEFT OVERRIDE (U+202E) and POP DIRECTIONAL FORMATTING (U+202C), so they read reversed.
  Arguments (isolated as in 1.7) and everything the formatters write (numbers, dates, times, money, the plural `#`)
  stay outside the override, wrapped in LRI (U+2066) and PDI in pseudo bundles: under an override every character,
  digits included, is laid out in its direction (Unicode bidi rule X6), so "18:00" would read "00:81". Plurals use
  Arabic's six categories (`zero`, `one`, `two`, `few`, `many`, `other`), each branch the English branch prefixed with
  its category ("[few] 3 clients"), so code that passes a wrong count, or never passes 0 or 2, shows in the sweep.
- The bidi check is automatic (`e2e/checks/bidi.mjs`): in `ar-XB`, every fixture value found in a text node that
  contains U+202E must sit between U+2068 or U+2066 and U+2069; anything else fails, listed by screen. A real
  right-to-left language behaves the same way for arguments, so the check finds only real faults.
- Both, and the key-map mode (`?i18n=keys`, every message replaced by its key's number, so a sweep can record which
  keys each screen shows), exist only in builds made with `EXPO_PUBLIC_I18N_PSEUDO=1`: the e2e web exports and tester
  APKs. Customers never see them. In those builds, `?locale=en-XA` on the web also selects one.

## 12. Test harness and the merge gate

Everything lives in the repository (`DECISIONS.md:69-71`). Nothing needs the network except installing packages.

### 12.1 Web app harness (`e2e/`)

```
e2e/
  package.json                 "type": "module"; exact versions: playwright 1.63.0, prettier 3.8.1 (the legal tests'
                               LEGAL_PRETTIER), pngjs and pixelmatch (image comparison), one Noto font package per
                               script class of 6.2
  run.mjs                      export | smoke | sweep | english | suite <name> | coverage; --app, --locale, --screens,
                               --shard <i>/<n>, --workers <n>
  fake/server.mjs              a fake Supabase on 127.0.0.1:54321: Auth, a PostgREST subset, RPC, Storage, Functions
  fake/postgrest.mjs           every builder form the apps use: select with embeds, filters, order, range, count,
                               insert, update, upsert, delete, single and maybe-single answers
  fake/realtime.mjs            the Realtime socket: Phoenix join, heartbeat, broadcast and presence for the apps' channels
  fake/schema.json             git-ignored: tables, columns, foreign keys and functions with their arguments (F2c)
  fake/strict.mjs              holds the fake to schema.json (F2c)
  tools/schema.mjs             writes schema.json from the database harness (F2c)
  tools/contract.mjs           every call in the apps' code against schema.json and the fake's support (F2c)
  fixtures/base.mjs            two trainers, clients, sessions, programs, chats; clock 2026-11-16 09:00 Africa/Johannesburg
  fixtures/<app>-<area>.mjs    each area's data, owned by that area's package
  screens/<app>/routes.mjs     every route of the app in its default state, from the first wave
  screens/<app>/<area>.mjs     each area's routes and states, owned by that area's package
  known.json                   layout failures today's screens already have, keyed by element and check; only the
                               conductor edits it, and only to remove entries (PLAN rule 5)
  suites/smoke.mjs             start, sign in, every tab, switch language, switch to ar-XB and back; both apps
  suites/sweep.mjs             every listed screen x locales x widths (360 Android, 390 iPhone, 1280 computer)
  suites/<name>.mjs            each package's own suite (language, formats, rtl, rtl-coach, rtl-client, scripts, ...)
  checks/layout.mjs            no sideways scroll, nothing outside the screen, no clipped text, no console errors,
                               no outside requests (rules taken from site/tests/e2e.mjs:120-288)
  checks/bidi.mjs              the ar-XB check of section 11
  checks/fonts.mjs             every glyph drawn from the harness's fonts
  fonts/fonts.conf             fontconfig file naming the Noto fonts in e2e/node_modules
  tests/                       node --test suites for the harness itself
  snapshots/en/<app>/<screen>.json   committed: each screen's English: visible text, dialogs, accessibility tree
  out/                         git-ignored: screenshots, report.html, keys per screen
```

- Exports run `npm run i18n` and then `npx expo export --platform web` (as `web-deploy.yml:82`) with the same
  environment (1.5): `EXPO_PUBLIC_SUPABASE_URL` pointing at the fake (the process environment wins over `.env`),
  `EXPO_PUBLIC_I18N_PSEUDO=1` and `EXPO_PUBLIC_I18N_ALL=1`.
- The fake signs people in by writing the saved login supabase-js reads (`apps/*/src/lib/supabase.ts:15-17`), so a
  sweep can open any screen by URL.
- Realtime. Every signed-in coach screen sits under `ChatProvider` (`app/(app)/_layout.tsx:8`), which joins a private
  `inbox:…` channel (`lib/chat-live.tsx:369,421`) and shows itself offline when it cannot (`:324`); calls and chats
  open more channels. A refused socket would make every signed-in sweep fail on console errors or show offline
  states. `fake/realtime.mjs` accepts `/realtime/v1/websocket`, answers `phx_join` with `phx_reply` status `ok`,
  answers heartbeats, takes `access_token`, and sends only the broadcasts and presence a fixture asks for; a test
  checks that a signed-in screen reaches `SUBSCRIBED` with a clean console.
- Held to the real schema. `fake/schema.json` is written from the database harness (12.3) after every migration has
  applied. It is generated, not committed: the gate writes it before any e2e step (12.4 step 4), and `run.mjs` writes
  it again when a migration is newer than it, so a package that adds a migration never edits a shared file. The fake
  answers an unknown column with `42703` and an unknown function with `PGRST202`, as PostgREST does, and answers
  embeds from the foreign keys. `tools/contract.mjs` scans `apps/*/src` for builder, Auth, Storage and
  function calls (today `.insert(` 30, `.update(` 53, `.delete(` 75 and the filters `.gte`, `.lt`, `.is`, `.match`,
  `.range`, `.neq`, `.lte`, `.not`, `.gt`, `count: 'exact'`; 73 distinct RPC names; `verifyOtp`, `resend`,
  `updateUser`, `signUp`, `signInWithPassword`, `refreshSession`, `setSession`, `resetPasswordForEmail`; signed
  URLs, uploads, public URLs; `functions.invoke`; counted by grep, which also finds `Map.delete` and `String.match`)
  and fails on any table, column or function not in `schema.json`, or any call form the fake does not support. A
  contract test runs each fixture RPC on the database harness, seeded from the same fixture rows, and compares the
  result's keys and types with the fake's answer. One harness state answers `42703` for the language columns, for the
  old-database path (2.5, 15.4).
- Fixtures. A screen state loads `base.mjs` and its own area's fixture only, so a row one package adds cannot change
  another area's screens. Ids are UUIDs with a prefix per area. A test fails on a duplicate primary key or RPC name
  across fixtures. Error answers name a key, and the sentence comes from `i18n/en/errors/server.json`, never retyped.
  Fixtures name people of both sexes, with vowel-final and consonant-final names and one name in a non-Latin script
  (1.9).
- Fonts. Chromium draws only with the Noto fonts of every script class (6.2), installed from npm at exact versions
  into `e2e/node_modules` (TTFs from the `@expo-google-fonts/noto-*` packages; nothing committed) and named in
  `fonts/fonts.conf`, which `run.mjs` sets as `FONTCONFIG_FILE`. `checks/fonts.mjs` fails a screen that draws a glyph
  in any other font (`CSS.getPlatformFontsForNode`, which the site suite already uses). An agent container and CI then
  draw alike; today this container draws Arabic in DejaVu Sans and Telugu, Burmese and Khmer in Unifont
  (`tooling.md:335-339`), which would mislead every screenshot review.
- Determinism. Each run makes its browser context with `locale: 'en-ZA'`, `timezoneId: 'Africa/Johannesburg'` and
  `reducedMotion: 'reduce'`, and freezes time with `page.clock.setFixedTime` at the fixtures' clock. A screen is ready
  when the fake has no open request, no `[aria-label="Loading"]` element remains (`SkeletonRows`,
  `components/ui.tsx:1404-1466`) and `document.fonts.status` is `loaded`. Screenshots are full height: the viewport is
  sized to the content of the screen's scroll view. Images are compared with `pngjs` and `pixelmatch` at threshold
  0.1, after masking a listed set of regions (text caret, video, camera); any other differing pixel is a difference.
- Sweeps record, per screen and language, a screenshot, the visible text, every dialog's text (`page.on('dialog')`;
  on the web `confirm()` and `notice()` are `window.confirm` and `window.alert`, coach `lib/confirm.ts:7-22`) and the
  accessibility tree (`locator('body').ariaSnapshot()`), so labels nobody sees are compared too.
- The English diff. `run.mjs english --base <commit>` exports the base in a `git worktree` and sweeps the same screens.
  A text or pixel difference fails unless the package's own `docs/worldwide/english-changes/<id>.json` lists it:
  `[{ "app", "screen", "key", "before", "after", "why", "kind": "change" | "pixels" | "assembled" }]` (`assembled`: a
  sentence built from pieces that is now one message, same words). A screen's pixels are compared unless its words
  changed (bidi marks left out) or a `pixels` entry names it, so an `assembled` or marks-only entry does not cover a
  pixel difference (M03e). A package run reads only its own file; a train
  merge (`english --train`) reads the files of that train's packages and compares with `snapshots/en`, which the
  conductor rewrites only after that comparison passes.
- What the web never shows: files with a `.web` twin (in coach `call-view`, `biometrics`, `device`, `haptics`,
  `ionicons`, `notify`, `owner-confirm`, `push`, `web-splash`), `Alert.alert` (6 calls in coach, 5 in client) and the
  texts made with `t.plain()`. `i18n/tools/provenance.mjs --base <commit> --files <owned files>` covers them: for every
  catalogue text a package adds, with arguments written as `{}` and each plural or select branch taken alone, it must
  find an equal string or template literal in the base commit's copy of the package's files, or the text must be in
  the package's english-changes file.
- Suites. `run.mjs suite <name> --app <app>` runs one `suites/*.mjs`; the gate runs them all. Right-to-left suites
  assert geometry on test ids: an element at x with width w in `en` sits at W − x − w (±2 px) in `ar-XB`, except
  inside `LtrOnly`, which renders `data-ltr-only`; and no `chevron-forward` glyph shows outside `LtrOnly` in `ar-XB`.
  `run.mjs coverage` fails when a route file under `apps/*/src/app` (not a layout, not the owner centre, not
  `+native-intent`) has no screen state: 62 coach and 50 client routes today, counting `+not-found`.
- Playwright: the local copy (`NODE_PATH`, Chromium 153 in `/opt/pw-browsers`) or `e2e/node_modules` in CI.
- Time. `--shard <i>/<n>` and `--workers <n>` split a sweep. Train gates sweep every screen in `en`, `en-XA` and
  `ar-XB` at three widths. A language's own sweeps (13.4) and the release sweep run every language at 360 px, and
  three widths only for the pseudo-locales and right-to-left languages.

### 12.2 Unit tests

- `node --test 'i18n/tests/**/*.test.*'` (Node 22 takes globs, not folder names): the parser and renderer, plurals and
  formats against Node's ICU for the 99 languages (except those of section 3 with `formatsFrom` or `pluralFrom`), the
  build, the checks, the pseudo-locales, the scanner, the ESLint rules (ESLint's `RuleTester` from the apps'
  `node_modules`), the font reader. Fixtures live per owner: `i18n/tests/fixtures/engine/**` (F1a),
  `fixtures/cldr/**` (F1b), `fixtures/literals/**` (F1c).
- `npm test` in each app is `node --import ./tests/loader.mjs --test 'tests/**/*.test.ts'`. Node can strip the types
  of `.ts` files but cannot load `.tsx`, resolve `@/` or extensionless imports, or import JSON without
  `with { type: 'json' }`. `tests/loader.mjs` (F4) registers a resolve hook (`module.register`) that maps `@/` to
  `src/`, adds `.ts` to extensionless paths and stubs `react-native`, `expo-*` and AsyncStorage. Tests import without
  extensions, so `tsc` passes with the apps' `tsconfig.json` unchanged. What tests load is pure: `src/i18n/runtime.ts`
  (not `index.tsx`, 1.6), `lib/format.ts` and the other helpers, which take JSON data as a parameter (for example
  `lib/errors.ts` passes `error-map.json` to `lib/error-lookup.ts`).
- The existing suites stay: `scripts/tests` (27), `scripts/legal/tests` (35), `site/tests` (110) and `e2e.mjs`
  (964 checks), the function tests (57), `store/check.mjs`.
- On the phone: `src/app/i18n-check.tsx` (both apps, F5; it renders nothing unless `EXPO_PUBLIC_I18N_PSEUDO` is `1`)
  runs the golden vectors of `generated/checks.json` (F1b's `golden.json`: English in `ZA`, a few other locales, time
  zones and digit systems) through the app's own core on the phone's Hermes, and shows pass or fail for each, and
  `zoneWorks()` (4.7). Running it is Appendix B item 11.

### 12.3 Database tests (`supabase/tests/`)

- `run.mjs` makes a throwaway Postgres 16 cluster (`/usr/lib/postgresql/16/bin`, or `pg_config --bindir`) in a
  `mktemp -d` folder, on a Unix socket. `initdb` refuses to run as root, and this container runs as root (uid 0), so
  under uid 0 it runs `initdb` and `postgres` through `runuser -u postgres --` in a folder that user owns.
- `shim.sql` creates what Supabase provides: the roles `anon`, `authenticated`, `service_role` and `authenticator`;
  an `auth` schema with `users` (every column a trigger or function reads, among them `raw_user_meta_data`,
  `email_change`, `phone_change`, `banned_until` and `deleted_at`, `owner_centre.sql:518,959-960`), `sessions`,
  `uid()`, `jwt()` and `role()` reading `request.jwt.claims`; `realtime.messages(topic, extension, event, payload,
  private, inserted_at)` with row level security, `realtime.send()` and `realtime.topic()` reading a setting
  (`chat_and_calls.sql:160,555-561`, `inbox_since.sql:51,73`); `cron.job`, `cron.job_run_details`, `cron.schedule()`
  and `cron.unschedule()` (`round4_notifications.sql:1050-1051`); `net.http_post()`; the `storage` tables the
  migrations touch and `storage.foldername()` (`trainer_profiles.sql:20-25`).
- `pg_cron` and `pg_net` are not installed here (this container's `/usr/share/postgresql/16/extension` has pgcrypto
  but neither), and a `create extension` cannot be stubbed, so `run.mjs` drops the two `create extension` lines of
  `20261008170000_clean_expired_stories.sql:8-9` as it applies that file; the shim has made their objects already.
- It applies every file in `supabase/migrations` in name order, each in one transaction (its first check: all 40
  apply), then runs each `supabase/tests/*.sql` in a transaction it rolls back.
- Tests act as a person with `set local role authenticated` and `set local request.jwt.claims`, and assert with
  `tests.ok(condition, message)`.
- Release C's tests include: old and new app calls side by side (old function signatures still answer as before);
  `set_my_language` keeps the newest choice and takes any well-formed tag, including one no list names; the sign-up
  copy of `locale`; `record_terms` with and without the new keys; a health form signed with v2 in `zu` and then with
  v1 ends with `locale` null; `push_render` golden outputs for every kind (English words unchanged, `i18n` added);
  `set_push_device_formats` only on the caller's own device; `exercises.key` set only where `trainer_id is null`, with
  a trainer's own exercise named like a library one in the seed; `calendar_feed_v2`, `use_voltrix_template_v2`,
  `current_announcements_v2`; and every checksum guard.

### 12.4 The gate

`node scripts/worldwide-gate.mjs` runs, in order, and stops at the first failure:

1. `node --test 'i18n/tests/**/*.test.*'`; `node i18n/tools/check.mjs` and `--twins`; `node i18n/tools/literals.mjs
   --check`; `node i18n/tools/raises.mjs --check` and `--check-map` (the map rebuilt in memory and compared); `node
   i18n/tools/build.mjs --site --store --native --check` (the committed outputs rebuilt in memory and compared, and
   English's store files reproduced, 9.3); `node i18n/tools/cldr.mjs --check` when `i18n/node_modules` exists; the
   legal pin (8.1);
2. per app: `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test`, and the generated core compiled with
   `hermesc` (4.2);
3. `node --test scripts/tests/*.test.mjs`; the legal tests with `LEGAL_PRETTIER`; `node scripts/legal/build.mjs
   --check`; `npm test --prefix site`; `node i18n/tools/build.mjs --functions` and the function tests; `node
   store/check.mjs`;
4. `node supabase/tests/run.mjs`; `node e2e/tools/schema.mjs` (writes `schema.json`); `node --test
   'e2e/tests/**/*.test.mjs'`; `node e2e/tools/contract.mjs`;
5. `node e2e/run.mjs smoke` for both apps in `en`, `en-XA` and `ar-XB`; every `e2e/suites/*.mjs` through `run.mjs
   suite`; `node e2e/run.mjs coverage`.

`--train` adds `node e2e/run.mjs sweep` (every screen, `en`, `en-XA`, `ar-XB`, three widths, in shards), `node
e2e/run.mjs english --train`, `node site/tests/e2e.mjs`, and `npx expo export --platform android` for both apps,
which compiles the whole bundle with Hermes. `--strict` fails on any step skipped because its package has not landed
yet. A package's handover commit passes the gate (PLAN rules 10 to 12); every train merge passes `--train`.

`.github/workflows/worldwide-checks.yml` (PLAN F2d) runs the same script: Node 22.23.4 from `.nvmrc` (an exact
version, so ICU and CLDR match the tests, 1.8), `npm ci` in both apps, `site`, `e2e` and `i18n`, Playwright's
Chromium, the harness's fonts (12.1), the runner's PostgreSQL 16.

- Pushes to `worldwide`: `--train`, both Android apps built as `android-check.yml` does, the sweep report kept as an
  artifact.
- Pushes to a package branch (`worldwide-<id>`): the gate, which reports and blocks nothing; the conductor's own run
  of the named commit decides (PLAN).
- Pushes to a translation branch (`worldwide-gl-*`, `-tr-*`, `-rv-*`, `-tf-*`, `-sf-*`, `-gt-*`, `-ni-*`): only
  `node i18n/tools/check.mjs --locale <l>`.
- A newer push to the same branch cancels the older run (`concurrency` with `cancel-in-progress: true`).

Today no workflow runs `tsc`, `expo lint` or these tests (`tooling.md` summary item 1).

## 13. Translation pipeline

### 13.1 Order

After the English freeze (section 14), in four waves (`DECISIONS.md:23-25,65`: South African languages first):

| Wave | Languages | Count |
|---|---|---|
| A | `af`, `zu`, `xh`, `nso`, `tn`, `st`, `ts`, `ss`, `ve`, `nr` | 10 |
| B | the 12 extras of decision 14, and `sw`, `am`, `ny`, `mg`, `lg`, `wo`, `ln`, `ak` | 20 |
| C | Europe | 36 |
| D | Middle East, Central Asia, South Asia, East and South-East Asia | 32 |

### 13.2 Terminology and style, per language

- `i18n/glossary/en.json`, made at the freeze: about 150 terms (trainer, client, session, check-in, program, workout,
  template, pack, reel, story, plan, habit, booking, and the status words), each with a definition and where it
  shows, plus the names that stay as they are ("Voltrix", "Voltrix Coach", `coach-texts.md` "Names that stay as they
  are").
- `i18n/glossary/<locale>.json`: the chosen term for each, with its forms where the language inflects, and a `same`
  list of words that stay identical to English on purpose.
- `i18n/style/<locale>.md`: the form of "you" (friendly, polite for `ja`, `ko` and `hi`, decision 15); how buttons
  and sentences avoid a gendered "you"; the gender-free constructions for a named person as the subject of a verb or
  adjective; the construction for names that would need an affix, a case ending or a possessive (1.9; the inventory
  counts 97 possessives straight after a placeholder and 61 more in JSX, `coach-texts.md:206-207`); which date style
  a month and year takes inside a sentence (4.3); capitalisation of titles and buttons; quotation marks and
  punctuation; loanword policy; and the app's tone (plain, short, warm).

### 13.3 Automatic checks (`i18n/tools/check.mjs --locale <code>`)

Errors (block the language):

- the message does not parse; it is empty; its hash is stale; it is over `max` (graphemes);
- its arguments, tags or references differ from English, beyond what 1.9 allows: wrapping a `code` argument in a
  `select` over its declared values (with `other`), and any number argument in a `plural`;
- a plural's categories are not exactly the locale's (plus optional `=n`); a branch drops the count (1.8);
- a `select` lacks a branch English has; a `code` argument is shown bare (1.7);
- a key marked `by: "native"` whose text is not in a checking CSV committed under `i18n/kits/<locale>/` (13.5): only
  an import sets it, so no review by machine can mark the legal or health texts as checked.

Warnings (a reviewer clears each one or records why it stands):

- length over the `fit` class's budget, in width units (graphemes times the script factor of 6.4, times 1.2 for the
  uppercase classes): tab 1.3x, button 1.6x, chip 1.5x, header 1.5x, row 1.8x the English width, and never less than
  the class's floor (tab 8, button and chip 10, header 12, row 18 width units), so a two-letter English label leaves
  room for a real word;
- a word longer than the class allows, since long words cannot break (tab 10, button and chip 14, header 16, row 22,
  body and long 24 width units; 6.4);
- letters outside the language's script (ignoring arguments and kept names);
- identical to English with two or more words and not in `same`;
- a glossary term in the English without its chosen term in the translation (stem match); a term inside a longer kept
  name (`names` of `glossary/en.json`, `same` of the language's glossary) does not count, in either text: "Health
  Connect" is not the term `connect`;
- letters touching a `name` argument with no space or punctuation between them (1.9);
- punctuation (final mark, quotation marks, spaces, brackets) against the style guide; a `›` or `‹` that the English
  holds too is a path sign, not a quotation mark.

On English (`--locale en`, from the freeze): digits written into a message outside a short allow-list (4.4); a
message with arguments, or of three words or fewer, without a `note`.

### 13.4 Roles

Per language, the freeze splits the catalogues into groups of 300 to 800 messages (`i18n/groups.json`, section 14).
Each group goes through three agent sessions; each app then gets a screenshot review.

| Role | Does | Writes |
|---|---|---|
| Translator | translates the group's messages with the glossary, style guide, notes and `fit`; clears every check error | `i18n/tr/<locale>/...`, `by: "mt"` |
| Reviewer | reads every message of the group against English and its note: meaning, grammar, tone, consistency, glossary, gender-free constructions; does not edit | `i18n/review/<locale>/<group>.json`: key, problem, suggestion, severity |
| Fixer | applies the findings it accepts, records why it rejects any other, re-runs the checks | translations with `by: "review"`, dispositions in the review file |
| Screenshot reviewer (one per app) | runs the sweep in the language (`e2e/run.mjs sweep --locale <code>`, with the harness's fonts, 12.1) and looks at every screen: clipped or overflowing text, glyphs from a wrong font, mixed directions, English left over, bad line breaks | `i18n/review/<locale>/screens-<app>.json`; problems that need code go to `i18n/review/<locale>/layout-<app>.json` |
| Screenshot fixer | shortens or rewords what the screenshot reviewers found | translations |
| Gate | runs every check and reads every review | `i18n/status/<locale>.json` |

Messages identical in English to one already translated in the same language are filled from it first (`by:
"memory"`) and still pass through the reviewer.

### 13.5 Native checks (decision 12)

- `tools/kit.mjs` makes, per language, a checking kit: an HTML page and a CSV with the English, the translation, the
  note and an empty column for corrections. First kit, for the 10 South African languages other than English: the
  short legal texts (8.2), the 8 health questions with their answer choices (7.7) and every message with a `name`
  argument (1.9). Second: the whole app for `zu`, `af` and `xh`. Kits are committed in `i18n/kits/<locale>/`.
- Ryan finds the checkers (section 17). Their answers come back as the CSV, which the import package commits as
  `i18n/kits/<locale>/returned-<date>.csv` and applies with `by: "native"`. The gate then sets `legalShort` to
  `summary` once the short legal texts of that language are all `native`, and `healthNative` to true once its health
  questions are.

### 13.6 The gate

`i18n/status/<locale>.json`:

```json
{ "locale": "zu", "visible": true, "visibleOnPhones": true, "legalShort": "english", "healthNative": false,
  "machine": true, "missing": 0, "stale": 0, "errors": 0, "openWarnings": 0, "groups": { "G1": "pass" },
  "screens": { "coach": "pass", "client": "pass" }, "checkedAt": "2027-01-10" }
```

- `visible` only when: no missing or stale keys in either app bundle and in the server catalogue, no check errors, no
  open warnings, every group's review passed with no open finding marked high, both screenshot reviews passed with no
  open high finding, and the language's script draws on both platforms (section 6).
- `visibleOnPhones`: `visible`, and the on-device check page passed (Appendix B item 11); for a right-to-left
  language also the real-phone checks (Appendix B items 1 to 7, and 8 for `ur`), recorded in
  `i18n/status/rtl-phone.json`; a language whose script fails Appendix B item 9 also stays off phones.
- `machine`: any key not `by: "native"`; drives the decision 18 note and the picker badge. `legalShort` and
  `healthNative` drive 8.2 and 7.7.
- A language that fails stays hidden and is not shipped broken (`DECISIONS.md:41`). Its open findings stay in its
  review files for the next pass.
- Build targets read the status files: the web loaders list `visible` languages and the phone loaders
  `visibleOnPhones` ones (1.5); the phones' own language lists follow the committed `config/locales` files (2.7); the
  invite page and the Play listings include visible languages only.

## 14. English freeze

Before any translation, English is reviewed once and locked (PLAN Train 4).

- When: after the last extraction train (client screens) has merged and its gate passes.
- First the glossary, alone: `i18n/glossary/en.json` (13.2), so the three English reviews that follow use one word
  for one thing.
- Then the review of every English catalogue, each reviewer over its own namespaces: the wording defaults Ryan was
  told about (`DECISIONS.md:60-62`): real plurals; curly apostrophes; "midnight" on 12-hour clocks; "Bank transfer"
  instead of EFT; "Paid in cash" and "Paid by card"; "Final week"; the client tab "Food" (today "Nutrition", client
  `app/(app)/(tabs)/_layout.tsx:128-142`); short header titles (today up to 26 characters, "Privacy and blocked
  people", coach `app/(app)/_layout.tsx:91`); "{count} characters left" (`DECISIONS.md` writes `{{count}}`, the first
  build's syntax); "5 years of experience". Plus: a `note` on every message with arguments or of three words or
  fewer; `fit` everywhere; `max` where widths are fixed; `select` where a sentence changes with a kind; every value
  from a closed set passed as a `code` argument (1.9); every number in a sentence an argument, not digits in the text
  (4.4); and every sentence that quotes a button, tab or menu label quoting it through a `{@key}` reference (1.3), so
  a translation always quotes the label as the app shows it in that language.
- Every change to English wording is listed in the changing package's `docs/worldwide/english-changes/<id>.json`
  (12.1); the freeze gathers all of them into one list for Ryan, `docs/worldwide/ENGLISH-CHANGES.md`, generated from
  those files and grouped by screen (section 16).
- Sweeps in `en-XA` and `ar-XB` on every screen. What they find in code is fixed before the lock, by one package for
  the identical files, one for the coach's and one for the client's; each also owns the additions its fixes need in
  its catalogues (`i18n/en/shared/**`, `i18n/en/coach/**`, `i18n/en/client/**`), recorded in its english-changes
  file.
- The lock: `i18n/en.lock.json` (key to hash). From then on, changing an English text needs an entry in
  `i18n/en-changes.json` (key, old hash, new hash, reason, date); `check.mjs` enforces it, and the key becomes stale
  in every language.
- At the lock the six `voltrix/*` rules (10.2) become errors in both apps' `eslint.config.js`; the literal baseline
  (10.3) is zero for every file in scope, except listed `i18n-ignore` lines with their reasons; unused keys are errors
  in the namespaces 10.3 names; and `i18n/groups.json` (13.4) is written.

## 15. Database changes and compatibility

### 15.1 Migrations

Four new files, applied in this order. Each is applied whole as one transaction, and each guard runs first and
stops the file with nothing changed if a function it re-creates is not what it was written against (the pattern of
`supabase/migrations/20261016090000_ghost_and_week.sql:30-42`; `supabase/RELEASE-B-DEPLOY.md:24-33`).

**`20261203100000_release_c_language.sql`** (package F3)

- Guard: `public.record_terms(uuid,jsonb,text)`.
- `profiles`: `locale text` (null, or a well-formed tag: at most 16 characters matching
  `^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$`), `locale_chosen_at timestamptz`, `formats jsonb` (null, or
  an object of at most 512 bytes with only the keys of 2.4). No existing row is changed: people who used Voltrix
  before keep nulls, and the apps keep today's look for them (2.8).
- `public.set_my_language(p_locale text, p_formats jsonb, p_chosen_at timestamptz) returns jsonb`: security definer;
  the signed-in person's own row only; refuses a tag that is not well formed (`hint 'vt:errors.server.language.invalid'`)
  and nothing else, so a build that adds a language, or a tester build, is never refused by a list frozen in this
  file; keeps the newest choice (2.5: nothing changes when `p_chosen_at` is not after the stored `locale_chosen_at`;
  `p_chosen_at` is clamped to `now()`; a null `p_formats` leaves the stored formats); returns the stored `locale`,
  `locale_chosen_at` and `formats`. Execute for `authenticated` only.
- Sign-up: `private.profiles_signup_locale()` and the trigger `profiles_signup_locale`, before insert on
  `public.profiles`. When the new row has no `locale`, it reads `raw_user_meta_data ->> 'locale'` of the matching
  `auth.users` row and, when the tag is well formed, sets `locale` and `locale_chosen_at = now()`. The profile is
  inserted by `handle_new_user` (`20261011130000_terms.sql:291-311`) inside the trigger `on_auth_user_created`
  (`20261007160000_trainers_and_clients.sql:72`), in the transaction that makes the user, so the language is in place
  before anything can read the profile. `handle_new_user` is not touched, no trigger is added to `auth.users`, and no
  statement of this release writes `auth.users` (7.3).
- `terms_acceptances`: `locale text`, `shown text` (`english` or `summary`), both nullable. `record_terms`
  (`terms.sql:188-250`) re-created to store `p_terms ->> 'locale'` and `p_terms ->> 'shown'` when valid; everything
  else unchanged.
- `health_forms`: `locale text`. `public.save_health_form_v2(p_answers jsonb, p_details text, p_emergency_name text,
  p_emergency_phone text, p_signed_name text, p_locale text) returns jsonb`: calls `save_health_form`
  (`round3.sql:2839-2878`), then stores the locale on the caller's row in a second statement, in one transaction; same
  grants. A new name, not an overload: PostgREST cannot choose between two functions that take the same named
  arguments. A trigger before update on `health_forms` sets `locale` to null when `signed_at` changes and `locale`
  keeps its old value in the same statement, so a form signed again by an old build never keeps a language its
  questions were not shown in (8.3).
- Tests: section 12.3.

**`20261203110000_release_c_push_calendar.sql`** (package V1)

- Guard: `public.push_render(bigint)`.
- `push_devices.formats jsonb`: null, or an object of at most 256 bytes with the keys `region`, `hourCycle`,
  `firstDay` and `digits`, as that phone resolved them (4.1, 7.2).
- `public.set_push_device_formats(p_device uuid, p_formats jsonb) returns void`: security definer; changes only a row
  whose `person_id` is the caller; refuses an object of the wrong shape. Execute for `authenticated` only.
- `push_render` re-created (7.2); same signature, same grants (`round4_notifications.sql:839`); English words in
  `data` unchanged for every kind; `i18n` added.
- `public.calendar_feed_v2(p_token text) returns jsonb` (7.4), service role only.

**`20261203120000_release_c_content.sql`** (package V2)

- `exercises.key text unique`, set for the 50 library rows only, each by `trainer_id is null and lower(name) =
  lower(<its English name>)` (`20261007170000_exercises_and_workouts.sql:16,117-167`). The file stops, with nothing
  changed, unless each of the 50 names matches exactly one row. A trainer's own exercise with a library name (trainers
  may insert any name, `:57`) keeps a null key.
- `public.use_voltrix_template_v2(p_template uuid, p_name text default null, p_program uuid default null, p_texts jsonb
  default null)`: calls `use_voltrix_template` (`round2.sql:1134-1201`), then replaces the copied names, summary,
  notes and rep texts with those in `p_texts`, matched by position, field by field; same result and grants as v1
  (`round2.sql:1200-1201`).

**`20261203130000_release_c_announcements.sql`** (package O1)

- `private.announcements.translations jsonb not null default '{}'` (7.6).
- `public.owner_save_announcement_translations(p_id uuid, p_translations jsonb)`, owner only, with the same owner
  checks as `owner_save_announcement` (`owner_centre.sql:3262`).
- `public.current_announcements_v2(p_app text)`: as `current_announcements` (`:1548-1565`), with each row in the
  caller's language when a translation exists, plus the language of the row.

### 15.2 Rules

- Additive only: no column dropped, renamed or narrowed; no signature changed; new columns nullable or defaulted.
- No data changes, except `exercises.key` on the 50 library rows. No existing profile is rewritten, and nothing
  writes `auth.users`.
- A function is re-created only when nothing else works (`record_terms`, `push_render`), under a guard. Everything
  else is a new function with `_v2`, or a new trigger.
- Every new or re-created people-facing refusal carries `hint 'vt:<key>'` (7.9).
- Grants follow the existing pattern: revoke from `public` and `anon`, grant to `authenticated` or to the service
  role only.

### 15.3 Deploy

`supabase/RELEASE-C-DEPLOY.md` (written by REL-2, in the style of `RELEASE-B-DEPLOY.md`): a read-only preflight in
SQL (Release B's migrations present on live; the checksums of `record_terms` and `push_render` as the guards expect;
each of the 50 library exercise names found exactly once where `trainer_id is null`), the md5 of each file, then in
order: the four migrations; `node i18n/tools/build.mjs --functions`; the functions `send-push`, `calendar-feed` and
`send-email`; the web apps (the deploy workflow, which runs on `main` for changes under `i18n/**` too, 9.1); the
Android apps (`android-apps.yml` runs only when started, `android-apps.yml:19-25`, so the release starts it on
`main`). Release C's migrations need Release B's on live (`push_render` is Release B's); if live does not have them,
Release B goes first, by its own file.

### 15.4 Old and new builds

| Case | What happens |
|---|---|
| Old app, new database | Old functions and columns answer as before; `record_terms` without the new keys leaves them empty; an old `save_health_form` clears `health_forms.locale` (8.3); push words stay English in `data` for an old `send-push`; announcements and notices unchanged |
| New app, old database | The profile read starts with `LANGUAGE_COLUMNS` and on `42703` falls into today's chain unchanged (coach `COPY_COLUMNS`, `ROUND3_COLUMNS`, `PROFILE_COLUMNS`; client `COPY_COLUMNS`, `PROFILE_COLUMNS`; 2.5), so the Terms columns still come; the language stays on the phone only; `set_my_language`, `set_push_device_formats`, `save_health_form_v2`, `use_voltrix_template_v2` and `current_announcements_v2` fall back on `PGRST202` to the old function or to nothing; push and email stay English |
| New app, old database: the exercise selects | The exercise selects read `exercises.key` (coach `EXERCISE_COLUMNS`, `lib/workouts.ts:83`, and `WORKOUT_EXERCISE_COLUMNS`' embedded `exercises(...)`, `:123`), which `20261203120000_release_c_content.sql` adds; against a database without it they fail with `42703`. Covered by REL-4's order, no fallback: Release C's migrations are applied before any Release C build is published, so no Release C app meets a database without the column (TRAINS.md, Train 2, Merge) |
| New database, old functions | `send-push` sends the English in `data`; `calendar-feed` calls `calendar_feed`; the email hook (off) unchanged |
| A tag a build does not know | A newer or tester build saves a tag an older build does not list: the database takes any well-formed tag (15.1), the older build ignores it and keeps its own language (2.5), and the server writes English for a language it has no pack for (7.2) |

## 16. What Ryan will see

- A new phone, or a signed-out app: the first screen is "Choose your language", with the phone's language already
  chosen. Continue, and sign-up and sign-in are in that language.
- Settings: "Language" above Appearance, and "Units and formats" (region, 12- or 24-hour clock, first day of the week,
  digits, kg or lb, cm or in) with a live example.
- The whole app in the chosen language, with dates, times, numbers and prices written the way that language and
  region write them. People already using Voltrix see no change: their dates, times and numbers keep today's look as
  their own choice, even on a phone or browser set to US English (Units and formats says "Kept as before this
  update"), and the one new thing is a one-time offer of their phone's language.
- Phone notifications, the calendar link, Messages from Voltrix and the hold screen in each person's language (a
  hold's reason as a standard sentence, the owner's own words below in English); emails too once the email hook is
  on.
- On the Language page, while a language was made by machine: "Parts of this translation were made by machine. If
  something reads wrong, tell us."
- Legal documents still in English, with a note in the person's language that the English is the agreement. The
  short legal texts and the 8 health questions show in English with a translated note until a native speaker has
  checked that language; then they show translated, the legal ones marked as summaries.
- Right-to-left languages (Arabic, Hebrew, Persian, Urdu, Pashto, Sorani) on the web apps first; on phones after the
  real-phone check (Appendix B).
- The owner centre unchanged and in English; the announcement form gains "Add a translation".
- After each translation wave: a short report (which languages passed, which stay hidden and why, screenshots),
  published as a private page.
- At the freeze: the list of every English wording change, `docs/worldwide/ENGLISH-CHANGES.md`, as a private page.
- At the end: Release C live under his 2026-11-04 rule (`DECISIONS.md:13`). The web apps on his PC take the new
  version the next time they open (`.github/workflows/web-deploy.yml:1-4`). His Android phone needs the new APKs
  installed from the release links, because the apps have no over-the-air updates (no `expo-updates` in
  `apps/*/package.json`); section 17, item 6.

## 17. Needs Ryan

1. The attorney's answers to `legal-site-store.md` "For the attorney" questions 1 to 5 (`:526-545`). The release
   waits on 4 and 5 (recording the language with the acceptance; saving a language setting under the current Privacy
   Policy, which names "appearance, units and how long before a session you’re reminded",
   `scripts/legal/content/privacy.mjs:42`). Showing translated short legal texts waits on 1 to 3, and question 2
   decides whether the first translated summary needs a new `TERMS_VERSION` (8.2). If question 5 needs new wording, a
   new Privacy Policy version, made with `scripts/legal` and approved by the attorney, ships with Release C and moves
   the legal pin (8.1).
2. Native speakers for the checks of decision 12: first the short legal texts, the 8 health questions and every
   message with a person's name in the 10 South African languages other than English; then the whole app in isiZulu,
   Afrikaans and isiXhosa. The kits are ready to send (13.5).
3. Turning on the Send Email Hook and adding its secret (`supabase/EMAIL-CODES.md:238-259`), for emails in each
   person's language.
4. About 30 minutes with an Android phone running the tester APK, following Appendix B: item 11 must pass before any
   language other than English shows on phones, and items 1 to 7 (and 8 for Urdu) before a right-to-left language
   does.
5. Later, for WhatsApp reminders (decisions 23 to 26): the Meta business account, message template approval, and the
   new Privacy Policy version they need.
6. Installing the two new Android apps on his phone from the release links the release gives him: the apps have no
   over-the-air updates, so a phone gets Release C only from the new APKs.

## Appendix A. Generated files and who makes them

| Path | Made by | In git | Rewritten by |
|---|---|---|---|
| `apps/*/src/i18n/generated/**` | `build.mjs --app`, from `npm run i18n` and `postinstall` | no | anyone, locally |
| `supabase/functions/_shared/i18n/**` | `build.mjs --functions` | no | the gate, the deploy |
| `apps/*/config/locales/*.json` | `build.mjs --native` | yes | W1 first, then the conductor at train merges; `--check` in the gate |
| `site/src/i/l/*.json` | `build.mjs --site` | yes | W1 first, then the conductor at train merges; `--check` in the gate |
| `store/listings/*.json`, `store/whats-new/*.txt` (other than `en`) | `build.mjs --store` | yes | W1 first, then the conductor at train merges; `--check` in the gate |
| `i18n/en/legal/short.json` | `node scripts/legal/build.mjs` | yes | whoever changes `scripts/legal` |
| `i18n/legal-pin.json` | by hand: one commit id | yes | F2d first, then the conductor only, with a new legal version (8.1) |
| `i18n/en/errors/server.json`, `i18n/data/error-map.json` | `tools/raises.mjs --write` | yes | F3 first, then the conductor at train merges; `--check-map` in the gate |
| `i18n/data/**` except `error-map.json` (CLDR, plurals, plural categories, regions, zones, coverage) | `tools/cldr.mjs` | yes | F1b, and a deliberate CLDR upgrade; `cldr.mjs --check` in the gate |
| `i18n/literals-baseline.json` | `tools/literals.mjs --write` | yes | F1c first, then the conductor at train merges, lowering counts only (10.3) |
| `i18n/twins.json` | `check.mjs --twins --write` | yes | F1a first, then the conductor at train merges: it adds files; it removes one only with `--allow <path>` and a reason in `TRAINS.md` |
| `i18n/locales.json` `fonts` field | `tools/fonts.mjs` | yes | F7 |
| `i18n/en.lock.json` | `check.mjs --lock` | yes | FZ-lock, then only with an entry in `i18n/en-changes.json` (section 14) |
| `e2e/fake/schema.json` | `e2e/tools/schema.mjs` | no | the gate, and `run.mjs` when a migration is newer |
| `e2e/snapshots/en/**` | `e2e/run.mjs english --write` | yes | the conductor at train merges, after `english --train` passes |
| `e2e/out/**` | sweeps | no | anyone |

## Appendix B. Phone-only checks

Run on a real Android phone with the tester APK (`EXPO_PUBLIC_I18N_PSEUDO=1`, `EXPO_PUBLIC_I18N_ALL=1`, made by the
Android workflow's `tester` input, PLAN F2d), during REL-3. Release C ships the web and Android apps only (section 16);
the iOS halves of items 1, 4, 5, 6, 7 and 12 are run on an iPhone before any iOS release. Each line says what the
answer decides; the answers go to `docs/worldwide/release/phone-check.md` and `i18n/status/rtl-phone.json`.

1. Switch to `ar-XB` in Settings, then open the keyboard and rotate the phone; switch back and do the same. The app
   reloads once into the new direction, is wholly mirrored or wholly not after the keyboard and the rotation, and
   comes back on the Language page (2.6). Decides whether `reloadAppAsync` suffices, or the "close and open again"
   screen shows.
2. First start of a fresh install on a phone set to Arabic: the gate shows right to left in Arabic after at most one
   reload, with no loop (2.6, start check).
3. Phone in Arabic, app in English (choose English on the gate, and an existing install updated to the tester build):
   the app is left to right everywhere, the gate included (2.7, "allow RTL" off).
4. `textAlign: 'left'` shows on the right in RTL, so `align('start')` returns `'left'` on phones (5.3).
5. Horizontal lists start on the right in RTL: the chips scroll the chosen chip into view, the day strip loads more
   days only near its end, the session form's edge fades sit on the correct side; `logicalScroll()` reads 0 at the
   start. On iOS, the rule found is written into 5.5 (5.5).
6. FSI, PDI, LRI, RLM and LRM draw nothing on Android 7 (API 24, the lowest supported) and on a current Android
   (1.7, 11).
7. Letter spacing 0 keeps Arabic letters joined; Noto Kufi Arabic headings and system Arabic body text draw (6.2,
   6.3).
8. Urdu in Noto Nastaliq Urdu is not clipped with `includeFontPadding: true` and the taller line heights (6.2).
9. On `/scripts-check`, Devanagari, Thai, Myanmar, Ethiopic and the other system-font scripts draw without clipping;
   Han characters in Japanese follow the phone's language (a known limit, 6.3). A script that fails keeps its
   languages off phones (13.6).
10. Reading a language bundle at start takes under 50 ms on a low-cost Android phone, both the first read after an
    install (Android copies the asset into the cache first) and a later one (1.12); a language switch with the
    remount takes under 1 second.
11. The on-device check page (`/i18n-check`, 12.2): every golden vector passes on the phone's Hermes, and
    `zoneWorks()` is true. It must pass before any language other than English shows on phones (13.6); a failure
    blocks the Android release until fixed (PLAN REL-3).
12. TalkBack reads each picker row with the app language's voice (the known limit of 2.2), and every row starts with
    the language's own name, so each stays recognisable: recorded, not a pass or fail. On an iPhone, VoiceOver reads
    each row's own name with that language's voice.
13. On a phone set to Turkish, the English app's uppercase titles show a plain I ("SETTINGS", not "SETTİNGS") (6.2).
14. Hyphenation in body text, with the phone in English and the app in German, isiZulu and Finnish: where Android's
    breaks read wrongly for a script class, `android_hyphenationFrequency` stays `none` for that class (6.4).

A right-to-left language gets `visibleOnPhones` only when items 1 to 7 and 11 pass, and item 8 too for Urdu.

## Appendix C. Generated outputs: catalogue keys to files

The three targets live in `i18n/tools/lib/targets/{site,store,native}.mjs` (W1); `build.mjs` (F1a) only calls them.
Each writes visible languages only (13.6) and has a `--check` mode that compares its output with the committed files
(12.4).

**Site** (`site.mjs`)

- In: `i18n/en/site/invite.json` and `i18n/tr/<l>/site/invite.json`, keys `site.invite.<name>`.
- Out: `site/src/i/l/<code>.json`, a flat object whose keys are the last segments, the 23 keys of today's `en.json`
  (`title`, `lead`, `codeLabel`, `copy`, `copied`, `getPlay`, `getAppStore`, `getApk`, `getWeb`, `getMs`, `open`,
  `openNote`, `noPlay`, `iosNote`, `apkNote`, `desktopNote`, `qrLabel`, `badTitle`, `bad`, `privacy`, `quiet`,
  `soon`, `language`); each value is the message with its `{@key}` references resolved. `site.*` messages take no
  arguments, because the page has no message runtime; the check refuses one that has any. The one number in today's
  texts (`soon`, "Your code lasts 30 days") is on the English check's digit allow-list (13.3).
- Out: `site/src/i/l/index.json`: `languages` (code and own name, English first, then by own name), `rtl` (every
  right-to-left language code, today's four plus `ps` and `ckb`), and `aliases` (the matching rules of
  `i18n/core/locale.ts` as a table, `zh-TW` to `zh-Hant` and the like, 9.2).
- Today's hand-made `af.json` and `ar.json` are kept until those languages are visible (9.2).

**Store** (`store.mjs`)

- In: `i18n/en/store/listing.json`, keys `store.listing.<app>.play.{title,shortDescription,fullDescription}` for
  `client` and `coach`; `i18n/en/store/whatsNew.json`, keys `store.whatsNew.<app>`.
- Out: `store/listings/<code>.json`: `{ "locale": "<code>", "apps": { "<app>": { "play": { "title",
  "shortDescription", "fullDescription" } } } }`, for each visible language that has a Play code
  (`scripts/play-publish.mjs:34-59`, or the language code itself). Every other field of `store/listings/en.json`
  (`about`, `contact`, `ids`, `categories`, `apple`, `microsoft`) stays only there; App Store and Microsoft text stay
  English in Release C (9.3).
- Out: `store/whats-new/<code>.txt` in `en.txt`'s layout: one block per app, headed by the app's English Play title in
  brackets (`[Voltrix: Personal Training]`, `[Voltrix Coach]`), which is how `play-publish.mjs` finds the block
  (`:233-256`), then the translated note.
- English: `--check` requires the catalogue to equal the `play` fields of `en.json` and to reproduce `en.txt` byte for
  byte.

**Native** (`native.mjs`)

- In: `i18n/en/native/permissions.json`, keys `native.permissions.<app>.<name>`, from `apps/*/app.json:35-81`.
- Out: `apps/<app>/config/locales/<code>.json` per language visible on phones: `{ "ios": { <plist key>: <text> } }`,
  nothing at the top level (no Android strings).

| Name | iOS key | Plugin options it comes from |
|---|---|---|
| `photos` | `NSPhotoLibraryUsageDescription` | `expo-image-picker` and `expo-media-library` `photosPermission` (one text) |
| `camera` | `NSCameraUsageDescription` | `expo-image-picker` and `expo-camera` `cameraPermission` |
| `microphone` | `NSMicrophoneUsageDescription` | `expo-image-picker`, `expo-audio` and `expo-camera` `microphonePermission` |
| `faceId` | `NSFaceIDUsageDescription` | `expo-local-authentication` `faceIDPermission` |
| `location` | `NSLocationWhenInUseUsageDescription` | `expo-location` `locationWhenInUsePermission` |
| `savePhotos` | `NSPhotoLibraryAddUsageDescription` | `expo-media-library` `savePhotosPermission` |

- The generator escapes `\` and `"` (9.4), and a test runs Expo's writer on every file it makes.

## Review answers

Three reviews (platform: RN; coverage: M, S, N; process: P) gave 92 findings. Each line says what was done and where.
Section numbers are this file's; "PLAN" names a package in `docs/worldwide/PLAN.md`.

| Id | Answer |
|---|---|
| RN-1 | fixed (2.6 "Direction is decided once per JavaScript runtime": start check before the splash hides, flag write always followed by `reloadAppAsync`, loop guard and restart screen; adoption goes through it, 2.5; "allow RTL" off natively, 2.7; 5.1; Appendix B items 1 to 3; PLAN F4) |
| RN-2 | fixed (5.2: expo-router's own `LocaleProvider` with `direction={dir}` inside `SettingsProvider`, under the remount key; web check in F4's smoke suite; PLAN F4) |
| RN-3 | fixed (2.8: existing people keep today's look as explicit formats with `kept: true`, region `ZA`, 24-hour, Monday; the account gets the same by 2.5's rule; region `ZA` house rules for automatic formats, 4.1; the "Kept as before this update" line, 2.3; PLAN F4, F5) |
| RN-4 | fixed (5.5 row "Horizontal scroll offsets": `logicalScroll()` and `scrollToStart()` for the chips, the day strip and the session form; 5.6 day-strip web test; Appendix B item 5; PLAN F6a, F6b, F6c) |
| RN-5 | fixed (11: RLM first, the override on literal parts only, formatter output in LRI and PDI; automatic check `e2e/checks/bidi.mjs`; PLAN F1a, F2a) |
| RN-6 | fixed (2.2 and 8.1 state that `accessibilityLanguage` is iOS only and TalkBack reads in the app language's voice; `langProps()` gives `lang` on the web; Appendix B item 12 records the limit instead of a check that cannot pass) |
| RN-7 | fixed differently (2.7: a changed phone language is never adopted; it brings back the offer card, one tap to switch; a region-only change does nothing; the web never re-offers). The in-app choice is not written into Android's per-app setting: that needs a native module for Android 13 and later only, and the offer card already covers the case |
| RN-8 | fixed (1.5: `loaders.web.ts` and `loaders.native.ts` chosen by Metro's platform extension; `build.mjs` reads the two variables when it runs, and every test build runs `npm run i18n` right before exporting; the tester APK by the workflow's `tester` input; PLAN F1a, F2d) |
| RN-9 | fixed (4.2: `Intl` only for zones, with its failure shown; `hermesc` on the generated core in the gate and an Android export in `--train`, 12.4; the on-device check page, 12.2, Appendix B item 11; PLAN F1b, F2d, F5) |
| RN-10 | fixed (9.1: `_headers` rule serving the bundles as JSON so Cloudflare compresses them, checked with `curl -I` at release; `i18n/**` in the deploy paths; PLAN W1, REL-4). The optional preload map in `index.html` is not added: the first-read time is measured instead (Appendix B item 10, the web smoke suite) |
| RN-11 | fixed (12.1 "Fonts": Noto fonts from npm through `fonts.conf`, `checks/fonts.mjs` fails any other font; screenshot reviewers run that harness, 13.4; PLAN F2a) |
| RN-12 | fixed (6.2: on Android with a `tr` or `az` phone the shared `Text` upper-cases in JavaScript without a locale and keeps the original as the accessibility label; Appendix B item 13; PLAN X1) |
| RN-13 | fixed (2.7 "What the phone's own lists do and do not do"; 9.4 limits; "allow RTL" off ships before any right-to-left language enters `supportedLocales`, 9.4) |
| RN-14 | fixed (7.1: one pack per language with only the data its server messages use, and `packs.ts` with one literal JSON import per language; 40 KB budget; PLAN F1a) |
| RN-15 | fixed (2.6 step 6: the listener resets both flags and re-creates the reminders channel as well as the six push channels; PLAN X5 owns `lib/notify.ts`, `lib/notify.web.ts` and `lib/push-app.ts`) |
| RN-16 | fixed (1.5: `generated/languages.ts`; the offer texts come from peek bundles, 1.12, instead of an `offer.ts`; `zones.json` in generated `data/`) |
| RN-17 | fixed (1.1: both `eas.json` pin Node 22.23.4; `build.mjs` stops with a message under Node 22.18; PLAN F4) |
| RN-18 | fixed (1.12: `new File(asset.localUri).text()`; Android's first read copies the asset; Appendix B item 10 times both reads) |
| RN-19 | fixed (2.6 step 4: `voltrix.navAfterReload` saved before the reload and restored once with `resetRoot`) |
| RN-20 | fixed (4.9: one cached collator per locale and options in `fold.ts`; sorts pass `collator.compare`) |
| RN-21 | fixed (6.2: the three fixed sheets move to `themed()`, `applyScript` rebuilds `Fonts` too, and `voltrix/no-static-fonts` refuses new ones, 10.2; PLAN F6a, F6b, F6c, F7, F1c) |
| M1 | fixed (1.2 `args` kind `code`; 1.9 "Closed sets are codes"; 13.3 lets a translation add a `select` on a code and a `plural` on a number; pay methods and notice kinds named as examples; PLAN C5, X5) |
| M2 | fixed (1.9 "Named people": automatic note on every `name` argument, gender-free constructions in each style guide, a check warning, native review, varied fixture names; 7.2 for push lines; 13.2) |
| M3 | fixed (10.2: `voltrix/no-literal-text` flags every literal with letters outside a list of places that are not text; the scanner counts it, 10.3; PLAN F1c) |
| M4 | fixed (10.2: `no-plural-ternary` covers any conditional on a number whose branches are texts; `no-concat-text` covers mixed JSX children, side-by-side `Text` runs, `.join()` and `t()` inside `t()`; PLAN F1c) |
| M5 | fixed (4.1 server rule: `profiles.locale` null gives today's look; otherwise the device's resolved formats, then the account's, then `profiles.country`, never likely subtags; 7.2 `push_devices.formats` and `set_push_device_formats`; 7.4; 15.1 file 2; PLAN V1) |
| M6 | fixed (PLAN X5 alone owns `lib/push-app.ts`, `lib/notify.ts` and `lib/notify.web.ts` in both apps; C2 and K5 no longer list them; the conductor checks before each wave that no two of its packages own a file). "One owner across all trains" is not adopted: by design a file changes in several trains one after another (F6b and C2 both change coach `(tabs)/_layout.tsx`), which is safe because trains merge in order |
| M7 | fixed (7.7 health row: questions and answers in English with `langProps('en')` under a translated line until `healthNative`; 8.2; 13.5; 13.6; PLAN V2, C3, K4) |
| S1 | fixed (1.9: weekdays as codes, dates formatted inside the message, a translation may pick another named style; 4.3 `monthYearGenitive`; PLAN contract `DateStyle`, C3 "Client since") |
| S2 | fixed (1.9 "Named people" item 3; 13.2 style guide section; 13.3 warning for letters touching a `name` argument; 12.1 fixture names) |
| S3 | fixed (2.2 and 8.1 state that the language tag reaches VoiceOver and the web only; `langProps('en')` on every English text shown inside another language, 7.5, 7.7, 8.1). Not built: an Android `LocaleSpan` module, which would need native code around every such text and cannot be checked here; recorded as a limit (Appendix B item 12) |
| S4 | fixed (1.12 peek bundles and `peek()`; 2.8 offer card; 9.2 "Message language" in the invite sheet; PLAN F4, C1) |
| S5 | fixed differently (2.8 and 2.5: the apps keep today's formats as explicit choices at the first start after the update and give them to an account that has none; 2.3 shows they can go back to Automatic). No mass update in the migration: 15.2 changes no existing profile, and old builds never read `formats` |
| S6 | fixed (11: formatter output outside the override, in LRI and PDI; `checks/bidi.mjs`; same fix as RN-5 and P15) |
| S7 | fixed (11: `ar-XB` uses Arabic's six categories with prefixed branches; 1.8 tests with 0, 1, 2, 3, 11, 100, 101 and 1.5 in `ar`, `ru`, `pl`, `cy` and `lv`; PLAN F1a, F1b) |
| S8 | fixed (4.4 compact numbers and the sign option; 1.8 plural operands from the number as shown, compact exponent included; PLAN contract: `PluralFn` takes a string, `NumberStyle` gains `compact`, `number()` takes `sign`; X4 moves `compactCount`) |
| S9 | fixed (7.9: name-capturing patterns get a name key and a no-name key; an empty, `<NULL>` or stand-in capture goes to the no-name key; `raises.mjs --check-map` tests both) |
| S10 | fixed (7.5: a standard sentence per `reason_code` first, the owner's words below under "Note from Voltrix" with `langProps('en')`; removal notices the same; PLAN X1, X5) |
| S11 | fixed (5.4: the non-owner answer becomes `src/components/not-available.tsx`, translated and in the reader's direction; only the owner `Stack` is wrapped in `LtrOnly`; PLAN F6a, X1) |
| S12 | fixed (4.10: food search with the app language and the format region, English results when the language gives none; PLAN X5) |
| S13 | fixed (2.5 and 7.3: one source of truth, `profiles.locale`; the hook reads it by user id, with the sign-up metadata as a fallback; nothing writes `auth.users`; the sign-up copy is a trigger on `profiles`, 15.1; PLAN F3, V2) |
| S14 | fixed (1.3 `{@key}` references resolved at build time; 9.2; the freeze review, section 14; PLAN FZ-a, FZ-b, FZ-c) |
| S15 | fixed (4.4: numbers in messages are arguments, parse examples per locale; 13.3 English digit check; section 14; PLAN C3) |
| S16 | fixed (section 3 "Where CLDR is thin": `formatsFrom` and `pluralFrom`; `cldr.mjs` fails a language with no data and no `formatsFrom`; Node comparisons skip these languages, 1.8, 12.2; PLAN F1b) |
| S17 | partly fixed (6.4: graphemes, 1.2 for the uppercase styles, long-word limits, Android hyphenation outside English with Appendix B item 14; 13.3 floors and longest-word warnings; 11 `en-XA` fills each class's budget). Not done: measuring glyph advances, because most of the 99 languages draw in the phones' system fonts, which are not available here (6.4) |
| S18 | fixed (1.3 and 4.3: `{when, relative}` placed by the translator, with the contexts `start`, `standalone` and `middle`, for the seven sites; PLAN contract `relative(d, now, context?)`) |
| S19 | fixed (4.4 number parser: compatibility forms and every `Nd` digit to ASCII, U+066B and U+066C accepted; 4.9 width folding; `text-tables.json`, 1.5; PLAN F1a, F1b, F5) |
| S20 | fixed (9.4 states the iOS and Android limits; the in-app explanations before each prompt are translated). `AppleLanguages` is not written: it cannot be checked without an iPhone here, and it would change every system view of the app at the next launch |
| S21 | fixed differently (7.7 "Meal names": still stored as "Meal N", which old builds show and the database's 1-to-100-character rule needs; `mealName()` shows a stored name matching `^Meal \d+$` in the reader's language; PLAN X5, C3, K4) |
| S22 | fixed (9.2: W1 rewrites the support and delete-account steps, `site/lib/pages.mjs:336-356,414-420,454`, to name icons and places; PLAN W1) |
| S23 | fixed (1.9 "Language names are never arguments"; 2.3 note without a language name; 2.8 offer card from the language's own peek bundle; 8.2 marker) |
| N1 | fixed (9.4 and Appendix C: permission texts under an `ios` object) |
| N2 | fixed (1.7: `t.plain()` keeps LRM around `ltr` arguments in right-to-left languages) |
| N3 | fixed (9.2: `<noscript>` and Open Graph texts stay English on purpose, with the reason) |
| N4 | fixed (7.5: subjects of emails to Voltrix stay English with a fixed code in brackets) |
| N5 | partly fixed (4.11: initials by grapheme, upper-cased only when still one grapheme). Name order is not changed by the reader's language: it belongs to the name, and Voltrix does not know a name's culture (4.11) |
| N6 | fixed (8.2: no new `TERMS_VERSION` only if the attorney agrees on question 2; otherwise one ships with the first translated summary; section 17 item 1) |
| N7 | partly fixed (4.11 `clip()` cuts at grapheme boundaries; 7.2 the server cuts the push preview with `Intl.Segmenter`). Counters keep counting UTF-16 units, as `maxLength` and the database's limits do; a grapheme counter would say room is left when the field refuses more (4.11) |
| N8 | fixed (4.3: spaces normalised before comparing with Node, and the space each pattern uses stated; PLAN F1b) |
| P1 | not done in this step: its rules forbid `git commit` and `git push`. PLAN P0 now checks that `git status --porcelain docs/worldwide i18n` is empty and `HEAD` equals `origin/worldwide`, and is the conductor's first action, before any package starts |
| P2 | fixed (PLAN rules 10 to 12: work-in-progress pushes at any time without checks; only the handover commit must pass the gate, and the report names its SHA; package-branch CI reports and blocks nothing, 12.4) |
| P3 | fixed (PLAN conductor step 3: `--twins`, `literals.mjs --check` and `english --train` before any `--write`; twins added only, a removal needs `--allow` and a reason; literal counts only lowered; snapshots rewritten after the diff passes; 10.3, 12.1, Appendix A) |
| P4 | fixed (7.2: `localize` at the top of `sendOne`, before the platform branch; PLAN V1 owns that line and adds an iOS case to `localize.test.ts`) |
| P5 | fixed (12.2: `tests/loader.mjs` registered with `module.register`, tests import without extensions, `runtime.ts` apart from `index.tsx`, 1.6; PLAN F4 owns the loader and the test script) |
| P6 | fixed (12.3: `runuser`, the full shim list, the two `create extension` lines dropped while applying; PLAN F2b) |
| P7 | fixed (12.1 "Realtime": `fake/realtime.mjs` speaks the minimal Phoenix protocol; a test for `SUBSCRIBED` with a clean console; PLAN F2a) |
| P8 | fixed (12.1 "Held to the real schema": `schema.json` generated and git-ignored, `strict.mjs`, `contract.mjs`, a contract test against the database, the `42703` state; new PLAN package F2c). Generated rather than committed, so that no two packages of a wave edit it |
| P9 | fixed (12.1 "Determinism": `pngjs` and `pixelmatch` pinned, threshold 0.1 with masks, `en-ZA`, Johannesburg, reduced motion, fixed clock, a ready condition, full-height shots; pixel differences fail unless listed; PLAN rule 10, F2a) |
| P10 | fixed (2.5: `LANGUAGE_COLUMNS` as a new first tier that falls into today's chain; the phone copy stays keyed by today's `COPY_COLUMNS`; 15.4; the `42703` harness state, 12.1; PLAN F4) |
| P11 | fixed (8.3 and 15.1 file 1: a trigger clears `health_forms.locale` when `signed_at` changes without a new locale; v2 writes it in a second statement; test v2 then v1, 12.3; PLAN F3) |
| P12 | fixed (12.1 "Suites": `run.mjs suite`, the gate runs every suite, right-to-left suites assert geometry on test ids, `run.mjs coverage`; 12.4 step 5; PLAN F2a, F4, F6a to F6c, F7) |
| P13 | fixed (12.1: dialogs through `page.on('dialog')` and `ariaSnapshot()` in each snapshot; `provenance.mjs` for `.web` twins, `Alert.alert` and `t.plain()`; PLAN extraction checks) |
| P14 | fixed (12.1: `english-changes/<id>.json` with a fixed shape and `kind`; a package run reads only its own file, a train merge its train's files; the Markdown list is generated at the freeze, section 14; PLAN rule 8) |
| P15 | fixed (11: formatter output outside the override; `checks/bidi.mjs` automatic; PLAN F1a, F2a, extraction checks) |
| P16 | fixed (11: `en-XA` grows each message to its class's budget, at least 2x for short body text, exactly `max` where set; PLAN F1a) |
| P17 | fixed (1.8 and 13.3: a plural branch that drops the count is an error under the stated condition; PLAN F1a) |
| P18 | fixed (2.5 and 15.1 file 1: the database checks only the tag's shape; pseudo-locales never leave the phone; unknown values are ignored on read; 15.4 row for an unknown tag; PLAN F3) |
| P19 | fixed (7.7 and 15.1 file 3: matched with `trainer_id is null`, each name exactly once or the file stops; seed with a trainer's own library name, 12.3; REL-2's preflight counts the 50 names on live, 15.3; PLAN V2, REL-2) |
| P20 | fixed (12.4 step 1: `build.mjs --site --store --native --check`, `raises.mjs --check-map`, `cldr.mjs --check`, the English store check; 2.7 `supportedLocales` from the committed `config/locales` files; Appendix A) |
| P21 | fixed (Appendix C gives the three mappings; W1 owns `i18n/tools/lib/targets/{site,store,native}.mjs`, F1a only the driver; PLAN F1a, W1) |
| P22 | fixed (PLAN conductor: `TRAINS.md` pushed at each wave's start; merges pushed to `worldwide-merge-<train>` before the gate, `worldwide` moved only after it; package reports committed as `docs/worldwide/reports/<id>.md`; returned CSVs committed by the import package, 13.5) |
| P23 | fixed (8.1: `i18n/legal-pin.json` and the gate's legal step; PLAN X2 adds its tests in new files and leaves `build.test.mjs` alone; W1 owns only the site test files it changes) |
| P24 | fixed (1.8 and 4.2: Node 22.23.4 in `.nvmrc` and the workflow, cldr-json at exactly 48.0.0, the CLDR version assert; PLAN F1b, F2d) |
| P25 | fixed (9.1: `i18n/**` in the web deploy's paths, PLAN W1; PLAN F2d adds the workflow's `tester` input, which never publishes; REL-4 starts `android-apps.yml` on `main` and Ryan installs the APKs, section 17 item 6). A run off `main` already never publishes (`android-apps.yml:15-16`) |
| P26 | fixed (12.1 "Fixtures": base plus the area's own only, prefixed ids, a duplicate test, error answers by key; PLAN rule 9) |
| P27 | fixed (PLAN C1, C2, C4, K3, X3 and X4 each add a unit test that reads the migration sentences through `error-map.json` and asserts the key the code compares; 7.9) |
| P28 | fixed (10.1: one scope list for ESLint and the scanner, skipping `src/i18n/**` and git-ignored files; 10.3 counts all six rules; `eslint --max-warnings 0` on owned files, 10.2; unused keys only in the namespaces the code names, minus `dynamic`, 10.3; PLAN F1c, extraction checks, FZ-lock) |
| P29 | fixed (PLAN P0: the conductor commits `i18n/core/types.ts` and `i18n/tsconfig.json`; 1.5: generated `core/` and `data/` are siblings; fixtures per owner, 12.2; PLAN F1a, F1b, F1c) |
| P30 | fixed (section 14 and PLAN Train 4: FZ-g makes the glossary in a wave of its own first; FX-a, FX-b and FX-c own additions to the `shared`, `coach` and `client` catalogues) |
| P31 | fixed (12.1 "Fonts": the harness draws only with npm Noto fonts named in `fonts.conf`, in any container; the reviewers' sweeps use it, 13.4; PLAN F2a) |
| P32 | fixed (12.1: `known.json` keyed by element and check; PLAN rule 5 gives it to the conductor, remove-only) |
| P33 | fixed (12.1 "Time": `--shard` and `--workers`; language and release sweeps at 360 px, three widths only for the pseudo-locales and right-to-left languages; 12.4: translation branches run only `check.mjs --locale`, and a newer push cancels the older run; PLAN F2d, REL-1) |
