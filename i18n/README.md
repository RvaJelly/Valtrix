# i18n

The languages of Voltrix: English catalogues, translations, the engine the apps and the server functions run, and
the tools that build, check and hand out the texts. The design is `docs/worldwide/DESIGN.md`; this file says where
things are, what each command does, and the formats of the files the tools read and write.

Every tool needs Node 22.18 or newer (the repository pins 22.23.4 in `.nvmrc`): the tools import the TypeScript of
`core/` directly, which Node strips by default from 22.18 on. An older Node stops with a message saying so.

## Layout

| Path | What | Made by |
|---|---|---|
| `locales.json` | the 99 languages and the two pseudo-locales (DESIGN 3) | F1a; `fonts` by `tools/fonts.mjs` (F7) |
| `en/<namespace>/<area>.json` | English catalogues (DESIGN 1.2, 1.4) | the extraction packages; frozen at the lock |
| `tr/<locale>/<namespace>/<area>.json` | translations | translation packages, `build.mjs --memory`, `kit.mjs --import` |
| `core/` | parser, renderer, isolation marks, locale matching, folding, graphemes, `createI18n` | F1a; `plural.ts` and `format/` F1b; `types.ts` P0 |
| `data/` | CLDR packs, plural rules and categories, regions, zones, error map | `tools/cldr.mjs` (F1b), `tools/raises.mjs` (F3) |
| `data/cldr/corrections.json` | plain faults of CLDR's data put right in the packs, each with its reason (DESIGN 4.2); after a change, run `tools/cldr.mjs` | by hand (M5h) |
| `tools/build.mjs` | the build (below) | F1a; `tools/lib/targets/` W1 |
| `tools/check.mjs` | the checks (below) | F1a |
| `tools/pseudo.mjs` | the pseudo-locales `en-XA` and `ar-XB` (DESIGN 11) | F1a |
| `tools/kit.mjs` | native checking kits and their import (DESIGN 13.5) | F1a |
| `twins.json` | files both apps share byte for byte | `check.mjs --twins --write` |
| `groups.json` | review groups (DESIGN 13.4) | `check.mjs --lock`, FZ-lock |
| `en.lock.json`, `en-changes.json` | the English lock and every change after it (DESIGN 14) | `check.mjs --lock`, then by hand |
| `glossary/en.json`, `glossary/<locale>.json` | terms (DESIGN 13.2) | FZ-g, the glossary packages |
| `style/<locale>.md` | style guides (DESIGN 13.2) | the glossary packages |
| `review/<locale>/*.json` | review findings and dispositions (DESIGN 13.4) | reviewers and fixers |
| `status/<locale>.json`, `status/rtl-phone.json` | what each language's gate found (DESIGN 13.6) | `check.mjs --status <code> --write`; REL-3 |
| `kits/<locale>/` | checking kits and the CSVs that come back | `kit.mjs` (KIT-A); returned CSVs NI-<l> |
| `tests/` | `node --test 'i18n/tests/**/*.test.*'` | each package its own files |

## Catalogues

English, `en/<namespace>/<area>.json`, one message per key; the full key is `<namespace>.<area>.<key>`:

```json
{
  "title": { "text": "Settings", "note": "Header of the Settings page.", "fit": "header" },
  "clients.count": { "text": "{count, plural, one {# client} other {# clients}}", "note": "…", "fit": "row" }
}
```

Fields: `text` (required), `note`, `fit` (`tab`, `button`, `chip`, `header`, `row`, `body`, `long`; a message
without one is measured as `body`), `max` (graphemes), `args` (`"text"`, `"name"`, `"ltr"`, `"compact"` or
`{ "code": [values] }`), `stored`, `peek`, `translate: false`, `dynamic` (DESIGN 1.2). Namespaces: `shared`,
`coach`, `client`, `format`, `language`, `errors`, `server`, `content`, `legal`, `native`, `site`, `store`. Keys
and areas are segments of `[a-z][a-zA-Z0-9]*`. A key that appears twice in a file is an error (JSON would keep the
last one silently).

Translations, `tr/<locale>/<namespace>/<area>.json`: `{ "title": { "t": "Izilungiselelo", "h": "9f2c1a07", "by":
"mt" } }`. `h` is the first 8 hex digits of the SHA-256 of the English `text`; `by` is `mt`, `review`, `native` or
`memory`. Tools write catalogue files one entry per line, in the English file's key order.

The message syntax is DESIGN 1.3. `{@key}` references are replaced at build time by that key's text in the same
language; the parser (`core/message.ts`) refuses everything 1.3 refuses, with the offset of the problem.

Every argument declared `name` carries an automatic note for translators and checkers: "A person's name. Their
gender is unknown: use a construction that does not show it." (DESIGN 1.9; `translatorNote()` in
`tools/lib/catalog.mjs`, shown in the kits).

## The build: `node i18n/tools/build.mjs`

| Target | Writes |
|---|---|
| `--app coach`, `--app client` | `apps/<app>/src/i18n/generated/` (each app's `npm run i18n` and `postinstall` run this) |
| `--functions` | `supabase/functions/_shared/i18n/` |
| `--site`, `--store`, `--native` | `site/src/i/l/` (the invite page's words and `index.json`), `store/listings/` and `store/whats-new/` (Google Play, languages other than English), both apps' `config/locales/` (permission texts); each writes visible languages only (`tools/lib/targets/<target>.mjs`) |
| `--memory [--locale <code>]` | translation memory: fills missing and stale messages from identical English already translated in the same language, `by: "memory"` (DESIGN 13.4) |

`--check` compares with what is on disk and exits 1 on any difference, writing nothing. `--out <dir>` writes under
another root (tests); `--root <dir>` reads another repository (tests). Generated folders that git must not see get a
`.gitignore` holding `*`, written by the build; files the build no longer makes are removed.

### `apps/<app>/src/i18n/generated/`

| File | Holds |
|---|---|
| `keys.ts` | `KEY_COUNT`, `KEY_HASH`, the `Key` union, `PEEK_KEYS` and `PEEK_HASH` (the peek bundles' key list and the hash `readBundle` expects of them), `Args` (each key's argument types: `number` for plurals, numbers and compact; `Date \| string` for dates, times and relative times; the union of its values for a code; `string` otherwise) and `Tags` |
| `en.ts` | English as a `BundleData`, with its key list and format pack |
| `bundles/<code>.i18n` | each language listed by a loader: `{ v, locale, dir, hash, messages, format, missing, stale }` (JSON) |
| `bundles/peek/<code>.i18n` | the `peek: true` messages: `{ v, locale, dir, hash, keys, messages }` |
| `bundles/format/<code>.i18n` | the language's format pack alone, for `peek()`: `{ v, locale, format }`, `format` as in the full bundle (`null` without a pack) |
| `loaders.web.ts`, `loaders.native.ts` | `bundles`, `peeks` and `formatPacks` (code to asset module) and `locales`: the web lists `visible` languages, phones `visibleOnPhones` ones |
| `loaders.ts` | the fallback with the same exports, listing no language: Metro always takes the platform file first, while TypeScript (the apps' tsconfig sets no `moduleSuffixes`) and Node tests resolve `./generated/loaders` to this one |
| `languages.ts` | `LANGUAGES`: English and every listed language with its names, direction, script, `machine`, `legalShort`, `healthNative`, `web`, `phones`, `pseudo` |
| `core/` | a copy of `i18n/core` with relative imports written without `.ts` |
| `data/` | `text-tables.json` (computed by `tools/lib/text-tables.mjs` from Node's Unicode data), and when they exist `regions.json`, `zones.json`, `plurals.ts`, `plural-categories.json`, `error-map.json` |
| `checks.json` | pseudo builds only: F1b's `tests/fixtures/cldr/golden.json` for the on-device check page |

The keys of an app are its namespaces (`shared`, its own, `format`, `language`, `errors`, `content`, `legal`), sorted;
`format.cldr.*` is not a message but fills format packs. `hash` is the first 16 hex digits of the SHA-256 of the
keys joined by newlines; a bundle built for another key list is refused at runtime (`readBundle`). Each message is
the compiled form of DESIGN 1.3; a missing translation, a stale one, or one that breaks DESIGN 13.3's structure
rules is replaced by English and counted in `missing` (missing and broken) or `stale`.

A language is listed when its `status/<code>.json` says `visible` (web) or `visibleOnPhones` (phones).
`EXPO_PUBLIC_I18N_ALL=1` lists every language with any translation on both; `EXPO_PUBLIC_I18N_PSEUDO=1` adds `en-XA`
and `ar-XB`, made from English by `tools/pseudo.mjs`.

A format pack is F1b's `data/cldr/<code>.json` (a pseudo-locale takes its `formatsFrom`'s; a regional code its
language's). Each path in its `gaps` list is filled with the language's message `format.cldr.<path>`, English when
it has no usable translation: the compiled string of a message without arguments, the text as written otherwise.
A relative-time gap (`format.cldr.relative.<minute|hour|day>.<future|past>.<plural category>`, since M5e) keeps its
`{0}` exactly as written: the formatter puts the number in its place.

Budgets: an app bundle over 400 KB and a peek bundle over 8 KB fail (DESIGN 1.12).

The apps lint this folder with the rest of `src` (`npx expo lint`), so the generated TypeScript carries no blanket
`eslint-disable`: ESLint reports one that turns nothing off. The loaders alone turn off
`@typescript-eslint/no-require-imports`, and only when they hold a `require()`, which Metro needs for asset modules.

### `supabase/functions/_shared/i18n/`

`core/` (with `.ts` specifiers, which Deno needs), `data/` (`plurals.ts`, `regions.json`, `zones.json`,
`plural-categories.json` when they exist, and `text-tables.json`), one `<code>.json` per visible language and English
(`{ v, locale, dir, hash, keys, messages, format, missing, stale }`: the `server.*` messages), and `packs.ts`, with
one literal `import('./<code>.json', { with: { type: 'json' } })` per language so the deploy bundles each and a cold
start parses one. A pack over 40 KB fails (DESIGN 7.1).

A pack keeps only the format data its server messages use (`tools/lib/prune.mjs`). The pack's layout belongs to F1b,
so nothing names its fields. The pack goes behind a proxy that records which top-level fields are read, and is
exercised through F1b's own code:

- the server messages, rendered through `createFormatters` over a battery of values (numbers, dates around a fixed
  now, every select code), in the language's region with both hour cycles and every numbering system the pack names;
- every formatter call those renders made, replayed under every region the pack's read fields name (the overlays),
  every numbering system Intl knows, every first day and a few time zones;
- F1b's `serverPrefs` for every region, since the server rule reads the pack's default digits (DESIGN 4.1).

The pack keeps every field that was read, whole: only whole top-level fields are dropped (region and language names,
zone cities, units, currencies and the like), never a child of a field that is read, because those are keyed by
region or numbering system. The replays run again on the smaller pack, and if anything differs or fails the whole pack
is kept. The build prints, per language, the fields it dropped. Before F1b's formatters exist the whole pack is kept.

### The target context (W1)

A module `tools/lib/targets/<target>.mjs` exports `default` (or `build`), an async function given:

| Field | What |
|---|---|
| `target` | `site`, `store` or `native` |
| `root`, `i18nDir` | where sources are read |
| `check` | true under `--check` |
| `catalog` | `{ locales, en, tr, problems }`: `en` maps a key to its entry (`key`, `ns`, `area`, `rel`, `file`, `text`, and the catalogue fields); `tr` maps a locale to key to `{ t, h, by, file }` |
| `compiler` | `compiler.compiled(locale, key)` gives `{ compiled, from: 'tr' \| 'en', state }` (`ok`, `missing`, `stale`, `broken`, `english`); `compiler.language(locale, keys)` gives `{ messages, missing, stale, broken, errors }` |
| `visible('web' \| 'phones')` | `en` and the languages visible there |
| `write(relPath, content)`, `remove(relPath)` | write (or compare, under `--check`) a file given from the repository root |
| `path(relPath)`, `rel(path)` | paths under the output root |
| `env`, `log` | the environment and the logger |
| `fail(message)` | stops the build with that message |

## The checks: `node i18n/tools/check.mjs`

| Run | Checks |
|---|---|
| (no mode) `[--group <n>]` | every catalogue: shape, keys, references (unknown, cycles, messages with arguments), parsing, argument kinds, plural categories, select branches, tags, `max`; every translation's structure; `locales.json`, `groups.json`, `glossary/en.json`; unused keys as warnings. Once `en.lock.json` exists, DESIGN 14: notes, digits, the lock and unused keys are errors |
| `--locale <code> [--group <n>]` | one language, DESIGN 13.3: English errors, then every error and warning on its translations; with `--group`, a message of the group left untranslated is an error too |
| `--locale en` | English: a `note` on every message with arguments or of three words or fewer (error), digits in the text (warning; an error once locked) |
| `--twins [--write [--allow <path>]...]` | the twins list (below) |
| `--glossary <code>` | `glossary/en.json`; the language's glossary against it: every term has an entry; and the language's style guide, `style/<code>.md`: it exists and has the nine headings below, each with text under it. `--glossary en` checks `glossary/en.json` alone |
| `--status <code> [--write]` | the fields of DESIGN 13.6, printed; written to `status/<code>.json` with `--write` |
| `--lock` | writes `en.lock.json` (key to hash), `en-changes.json` (`[]`) and `groups.json` when absent; refuses while the locked checks have errors, and refuses once the lock exists |

Plural categories come from `data/plural-categories.json`; until F1b writes it, the checks skip them and say so.
Whether a category covers more than one number (for a dropped count) comes from `core/plural.ts` once it exists,
from `Intl.PluralRules` until then.

Exit codes: 0 pass, 1 errors, 2 usage. Warnings never fail a run; `--all-warnings` also lists those a reviewer
recorded a reason for.

### What each code means

Errors: `shape` (a file or field is malformed), `locales`, `parse`, `empty`, `stale`, `missing` (with `--group`),
`max`, `args`, `tags`, `refs`, `code-bare` (a code argument shown as it is), `plural-categories`, `count-dropped` (a
branch shows neither `#` nor the argument where English shows the count and the category covers more than one number
in 0 to 1000), `select-branch`, `native-unchecked`, `note`, `lock`, `unused` (locked), `groups`, `glossary`, `style`
(the style guide, with `--glossary`).

Warnings: `length` and `long-word` (below), `script` (letters outside the language's script, leaving out brand
names and the glossary's `same` words), `same-as-english` (two or more words, identical, not in `same`), `glossary`
(an English term without the chosen term in the translation: the term, its forms, their common prefix of three
letters or more, or a form of six letters or more without its last two; a term inside a longer kept name, from
`names` or `same`, does not count: "Health Connect" is not `connect`), `name-touch` (letters straight before or
after a `name` argument), `punctuation` (final mark against English, spaces at the ends, two spaces in a row,
brackets that do not pair, quotation marks missing or straight, or not the glossary's `quotes`; a `›` or `‹` the
English holds too is a path sign), `digits` (English), `unused` (before the lock), `dynamic` (a `dynamic` file neither
app has), `args` (an English `args` entry the message does not use; a `code` may be declared for translations to select
on).

Width units: graphemes times the script class's factor (DESIGN 6.4), times 1.2 where the class is drawn in capitals
(Latin, Cyrillic with Greek, Armenian; not for `tr`, `az`, `ga`, `el`). A translation may take the fit class's ratio
times the English width and never less than the floor: tab 1.3 (floor 8), button 1.6 (10), chip 1.5 (10), header 1.5
(12), row 1.8 (18), body and long 1.4, twice for ten characters or fewer, as `en-XA` fills them (DESIGN 11). One word
may take tab 10, button and chip 14, header 16, row 22, body and long 24 width units; scripts written without spaces
(Chinese, Japanese, Korean, Thai, Khmer, Myanmar) are not checked for long words.

The unused-key check reads every string in `apps/*/src` that looks like a key (`t('…')`, `<T k="…">`, constants
typed `Key`), plus every `{@key}` reference, for the namespaces of DESIGN 10.3: `shared`, `coach`, `client`,
`language`, `errors.app`, `format.app`. A key the code builds at runtime names that file in `dynamic`.

The digit allow-list for English is `DIGIT_ALLOW` in `tools/lib/checks.mjs`: `12-hour`, `24-hour`, `24/7`, `2FA`,
`0–9`, `0-9`, `1:1`.

## File formats the tools read

`twins.json`: a sorted list of paths from each app's folder (`"src/lib/format.ts"`). `--twins` fails when a listed
file differs or is missing; `--twins --write` adds every file under `src/` identical in both apps (tracked, or
untracked and not ignored) and drops a listed one that no longer is only when `--allow <path>` names it, writing
nothing otherwise.

`groups.json`: `{ "groups": [ { "id": "g1", "messages": 512, "files": ["shared/chat.json", …] } ] }`. Files are
from `en/`; a group's translations are the same paths under `tr/<locale>/`. `--lock` proposes groups of whole files
in namespace order, closing a group at about 550 messages or before the next file would take it over 800, counting a
repeated English text once; FZ-lock may adjust them. Every English file must be in exactly one group. `--group`
takes `3`, `g3` or `G3`.

`en.lock.json`: key to hash. `en-changes.json`: a list of `{ "key", "old", "new", "reason", "date" }`, hashes as in
translations, `old: null` for a key added after the lock and `new: null` for one removed; the chain of entries for a
key must lead from its locked hash to its current one.

`glossary/en.json`: `{ "terms": { "<id>": { "word": "trainer", "forms": ["trainers"], "definition": "…", "shows":
["coach.clients.title"], "differs": [keys] } }, "names": ["Voltrix", "Voltrix Coach"] }`.
`glossary/<locale>.json`: `{ "terms": { "<id>": { "term": "umqeqeshi", "forms": ["abaqeqeshi"], "note": "…" } },
"same": ["OK"], "quotes": "«»" }` (`quotes`, optional: the opening and closing marks the style guide uses).

`style/<locale>.md`: Markdown with these nine `## ` headings, each once, in this order and wording, with text under
each (DESIGN 13.2; `STYLE_HEADINGS` in `tools/lib/glossary.mjs`). Deeper headings, code blocks and HTML comments do not
count as text; other `## ` sections are allowed.

```
## You
## Buttons and sentences without a gendered you
## A named person as the subject
## Names that need an affix, a case ending or a possessive
## Month and year in a sentence
## Capitals in titles and buttons
## Quotation marks and punctuation
## Loanwords
## Tone
```

`review/<locale>/g<n>.json`, `screens-<app>.json`, `layout-<app>.json`: `{ "findings": [ { "key", "screen",
"problem", "suggestion", "severity": "high" | "medium" | "low", "disposition": "accepted" | "rejected", "reason" } ],
"warnings": [ { "key", "code", "reason" } ] }` (a bare list is read as findings). A finding is open until it is
`accepted`, or `rejected` with a reason. A warning listed with a reason is recorded: it stays in the output with
`--all-warnings` and no longer counts as open.

`status/<locale>.json`, written by `--status <code> --write`:

```json
{ "locale": "zu", "visible": true, "visibleOnPhones": false, "legalShort": "english", "healthNative": false,
  "machine": true, "missing": 0, "stale": 0, "errors": 0, "openWarnings": 0, "groups": { "g1": "pass" },
  "screens": { "coach": "pass", "client": "pass" }, "checkedAt": "2027-01-10" }
```

`missing` and `stale` count over both apps' keys and the server's, and of `format.cldr.*` only the paths in the
language's own pack's `gaps` (a language with full CLDR data needs none of them). `--locale <code>` and the kits leave
out the other `format.cldr.*` messages the same way. `errors` and `openWarnings` are `--locale <code>`'s. A group is
`pass` when its review file exists and has no open high finding, `fail` otherwise, `missing` without a file; an app's
screens likewise over `screens-<app>.json` and `layout-<app>.json`. `visible` holds when all of those are clean,
there is at least one group and every group and both apps pass. `machine` is true while any message is not `by:
"native"`; `legalShort` is `summary` once every `legal.short.*` message is native, `healthNative` once every
`content.health.*` one is. `visibleOnPhones` is `visible` and `status/rtl-phone.json` (REL-3, Appendix B): `{
"items": { "1": "pass", …, "14": "pass" }, "scripts": { "Mymr": "fail" } }`: item 11 passed, the language's script
not failed (item 9), and for a right-to-left language items 1 to 7 (and 8 for Urdu).

## Native checking kits: `node i18n/tools/kit.mjs`

Kit 1, for wave A's ten languages: the short legal texts (`legal.short.*`), the health questions
(`content.health.*`) and every message with a `name` argument. Kit 2, for `zu`, `af` and `xh`: every other message of
both apps and the server. `--kit 1|2` and `--locale <code>` narrow a run; `--check` compares.

Each kit is `kits/<locale>/kit-<n>.csv` (UTF-8 with a byte-order mark, CRLF: `key,english,translation,note,correction`)
and `kit-<n>.html`, a page to read and print with the same rows, each translation marked with its language and
direction.

A checker returns the CSV with corrections. It is committed as `kits/<locale>/returned-<YYYY-MM-DD>.csv` and applied
with `node i18n/tools/kit.mjs --import i18n/kits/<locale>/returned-<date>.csv`: each row whose English still matches
becomes `{ t, h, by: "native" }`, its text the correction or, when that is empty, the translation the checker kept.
Rows whose English changed, that have no text, or whose text breaks the English's arguments, tags or references are
listed and left out. `--locale <code>` then fails any `by: "native"` text that no returned CSV holds.

## Pseudo-locales: `node i18n/tools/pseudo.mjs`

`--locale en-XA|ar-XB --text "<message>" [--fit <class>] [--max <n>]` or `--key <key>...` prints what a message
becomes (DESIGN 11). The build makes both for every app bundle in pseudo builds.

## Tests

`node --test 'i18n/tests/**/*.test.*'`. The engine's tests use `tests/fixtures/engine/repo/` (a small repository
with catalogues, translations, status files and app files) and `tests/fixtures/engine/helpers.mjs` (stub formatters
and plural rules, temporary repositories). `tests/fixtures/engine/twins-0.1.json` is the first `twins.json` (the 133
files of `coach-texts.md`); `twins.test.mjs` checks that the repository's list, which grows at every train merge,
still holds each of them that is identical in both apps.
