# F1c report: literal guards

Package F1c of wave 0.1 (PLAN.md "#### F1c."), branch `worldwide-f1c`, base `e074a3f`.

Handover commit (all checks passed on it): `4cc3122ca93fe524d4bc96e9d341a09c5b30f5d7`. It replaces the handovers
`d18e9c5` (first) and `16887f0` (after the first review), after the second review's fixes below.

## Second review fixes

Each finding was checked on today's code before it was fixed. All five were right, and all five were fixed as the
reviewer suggested. Finding 3 also covers the two codes it listed without a suggested fix: `type: 'POP'` and the
injected script.

| Finding | Fix | Effect on today's code |
|---|---|---|
| 1 (blocking). The config test fixed the six rules at `warn`. FZ-lock sets them to `error` and its gate runs this test, and FZ-lock does not own the test, so it could not pass. | The test now checks that the six voltrix rules (and only they) are set, all at `error` when `i18n/en.lock.json` exists and all at `warn` before. FZ-lock writes that file and sets `error` in the same package, as DESIGN 10.2 and 14 say. The level is read in every form ESLint takes (`'error'`, `2`, `['error', {...}]`), with a test of its own. The test title says this. | None. Checked both ways: with a planted `i18n/en.lock.json` the test fails while the configs say `warn`, and passes once they say `error`. |
| 2 (minor). `const empty = !items.length` was not recorded as a number test, so `empty ? 'No items' : 'Items'` was missed while the inline form was flagged. | A constant is recorded when its true-or-false value holds a `.length` or `.size` under `!`, alone or with `&&` and `\|\|` (`!owed.length && !packs.length`), or a recorded constant under `!` (`const full = !empty`). A count-named value under `!` still does not make one (`!clients`, `!data.items`), as it may be an array. | None. Client `components/trainer-week.tsx:194` and coach `clients/[id]/money.tsx:170` are now recorded, but neither chooses a text yet. A planted `empty ? 'No items' : 'Items'` in `trainer-week.tsx` fails `--check` (`no-plural-ternary 1 -> 2`). |
| 3 (minor). Some codes in code places were findings. | ISO codes are read by the last word of the name (`savedCountry`, `savedCurrency`, `regionCode`), and also where a code stands in for a value so named, as the right of `??` or `\|\|` (`s.currency ?? 'ZAR'`, `profile?.country ?? 'ZA'`). HTTP methods (`GET`, `POST` and the rest) under a name whose last word is `method` are codes. So are the `type` of an object passed to `dispatch()` (`navigation.dispatch({ type: 'POP' })`) and the argument of `injectJavaScript()`. | -12 no-literal-text: coach `settings/prices.tsx:56-57`, `earnings.tsx:473` and `:488`, `session-row.tsx:59`, `person-sheet.tsx:70`; `lib/calls.ts:145`, `call.tsx:210` and `components/call-view.tsx:17` in both apps. Four files drop out of the baseline: both `lib/calls.ts` and both `components/call-view.tsx`. |
| 4 (minor). `--file <path> --json` printed a summary line after the JSON, so stdout did not parse. | With `--json`, `--file` prints one JSON document for all the files: `{ "found": n, "files": [{ "file", "inScope", "found", "counts", "findings", "ignores", "disables", "keys", "ltrOnly" }] }`. A file out of scope is `{ "file", "inScope": false, "found": 0 }`. The exit code is unchanged: 1 while there is a finding. | None. |
| 5 (minor). no-concat-text missed Text runs built with `.map()`, and a run in a conditional whose other branch is a text. | In `childKinds()`, a `.map()` or `.flatMap()` whose callback returns a `*Text` element counts as two runs, because one such child is already runs side by side. The callback may have an expression body or a block of returns. A conditional that can give a `*Text` element counts as a run whatever its other branch is. | +2 no-concat-text, both real: client `progress/check-in.tsx:294` (a name, then `{... ? '' : <Text> · {date}</Text>}`) and coach `client-progress.tsx:453` (answers joined with `' · '` in runs built with `.map()`). |

- **New RuleTester cases** cover every fix. The seven cases the fixes change fail on the walker of `16887f0` and pass now. The cases that pin what must not change (the invalid no-literal-text shapes, `!data.items`, the `.map()` cases that stay valid) pass on both:
  - **no-literal-text, valid:** `savedCurrency`, `savedCountry`, `s.currency ?? 'ZAR'` in a call, `profile?.country || 'ZA'`, `method: 'POST'`, `const method = 'GET'`, `navigation.dispatch({ type: 'POP' })` and `injectJavaScript(...)`.
  - **no-literal-text, invalid:** words that stay text, `'NEW'` as a badge, `s.currency ?? 'Rand'` as a label, `{ type: 'POP' }` outside `dispatch()` and `{ method: 'Card' }`.
  - **no-plural-ternary:** `const empty = !items.length`; `!a.length && !b.length && !c?.size` with `const full = !empty`; and `!data.items` not followed.
  - **no-concat-text:** `{label}{x ? <Text>a</Text> : 'b'}`, `.map()` runs with an expression body and with a block body, and a `.map()` of other elements, or of runs outside a Text, which stay valid.
- **Sample 2** (`sample-row.tsx`) gained one case for each finding of the walker, with its hand count: no-literal-text 20, no-plural-ternary 5, no-concat-text 4. So the scanner-equals-ESLint test covers them too.
- **The scanner test** checks `--file ... --json` on three files (one with findings, one clean, one out of scope): the output parses, and the exit codes are 1 and 0.
- **Today's tree:** the fixes remove 12 findings and add 2. Every other finding is unchanged.

## First review fixes

Each finding was checked on today's code before it was fixed. All seven were right.

| Finding | Fix | Effect on today's code |
|---|---|---|
| 1 (blocking). Words with spaces around them (`' and '`, `' at '`) passed as codes, because the code-shape test ran on the trimmed value. | `judge()` runs `codeShaped()` and `strongCode()` on the untrimmed value. The trimmed value is still used for brands, keys, colours, CSS, paths and URLs. | +5 no-literal-text: coach `lib/sessions.ts:88`, `clients/[id]/index.tsx:257`, `clients/[id]/money.tsx:59`, `give-program-sheet.tsx:439` and `(tabs)/index.tsx:401`. +1 more: `'KSh '` in coach `lib/money.ts:18`. |
| 2 (blocking). Everything under `as const` was taken as a code, so no array under it was ever checked. | `as const` no longer ends the climb in `slotOf()`. The place beyond it decides. Where that place says nothing (a `.map()` receiver, an unnamed return), it counts as a code place: a code-shaped value (`'protein'`) is still exempt, and anything else is text. Other assertions (`as Mode`) work as before. | +20: coach `lib/specialties.ts` (17) and `client-nutrition.tsx:225-227` (3). |
| 3 (blocking). no-concat-text did not see a `Text` run inside a conditional (`{optional ? <Text> (optional)</Text> : null}`). | In `childKinds()`, a JSX-valued expression whose branches (through `?:`, `&&`, `\|\|` and `??`) can give a `*Text` element counts as a run. | +3 no-concat-text: coach and client `components/ui.tsx:409`, and client `app/(app)/habits.tsx:390`. |
| 4 (minor). Hand-made formats in code places were not flagged. | All three widenings the reviewer suggested, each checked against the whole tree:<br>- `ago`, `relative` and `compact` are text function words.<br>- An object held by a text-named variable makes its nested values text, unless a written type says they are codes (`const message: Message`, `Record<string, ReportReason>`).<br>- A template literal with holes in a code place needs a strong code mark.<br>For that last one, names whose last word is `key` and storage methods on any object are now exempt. Without that, it would flag four storage keys in `lib/supabase.ts`. | +18 for `timeAgo`, `compactCount`, `relative` and `ago` in both apps. +17 for `SPOKEN` in coach `lib/money.ts` and `'No-shows'` in coach `lib/needs-you.ts:40`. +1 for `` `${one}s` `` in coach `lib/needs-you.ts:84`. |
| 5 (minor). no-plural-ternary did not follow a number test through a boolean constant (`const one = a + b === 1; ... one ? 'ends' : 'end'`). | Constants are recorded per scope when their value is true-or-false and holds a comparison that reads a number. Reading such a constant then counts as reading a number. A bare count under `!` (`!clients`) does not make one. A plural ending (`'s'`, `'es'`) chosen by a number is text in any place (`count > 1 && 's'`). | +12 no-plural-ternary. Each is a test the rule already flags when it is written inline: `give-program-sheet.tsx:441`, `lengths-sheet.tsx:52`, both `day-summary.tsx` (2 each), client `settings/privacy.tsx` (2), coach `clients/[id]/money.tsx:207`, coach `workouts/[id].tsx` (2), client `(tabs)/nutrition.tsx:446`. |
| 6 (minor). Two forms were missed: `const { I18nManager } = require('react-native')`, and an aliased StyleSheet. | `I18nManager` is flagged in a destructured `require('react-native')`. StyleSheet is found under its local names (`import { StyleSheet as SS }`, `const { StyleSheet: S } = require(...)`) and as `RN.StyleSheet`, for no-static-fonts and for the style places of no-literal-text. | None. Today's code uses neither form. |
| 7 (minor). The differences from DESIGN should be recorded. | They are listed under "For the conductor" below, each with its reason, because `TRAINS.md` and `DESIGN.md` belong to the conductor.<br>On new files the decision is to keep DESIGN 10.3 as written: a new file may have no count at all, `i18n-ignore` included. `--check` now says this in its message when a new file's only count is an `i18n-ignore`. | None. |

- **New RuleTester cases** cover every fix:
  - `names.join(' and ')`, `f(x, ' at ')`, `['Overview', 'Plan and money'] as const` and `['Saved', 'Sent'] as const`
  - the nutrition labels, `timeAgo`, `compactCount`, `relative`, `SPOKEN` and `` `${one}s` ``
  - the `as const` codes, storage keys, and typed holders that stay valid
  - `one ? 'ends' : 'end'` through a constant, `count > 1 && 's'`, and `!clients` not followed
  - the `?:` and `&&` runs inside a Text, and the forms that stay valid
  - the destructured `require` of I18nManager
  - the aliased, required and `RN.` StyleSheet
- **Sample 2** (`sample-row.tsx`) gained one case for each blocking fix, with its hand count: no-literal-text 17, no-plural-ternary 4, no-concat-text 2. So the scanner-equals-ESLint test covers them too.
- **Planted checks:** the planted `n.join(' and ')` and `['Saved', 'Sent'] as const` from the review now fail `literals.mjs --check` (exit 1, `no-literal-text 14 -> 17`).
- **Today's tree:** across all of it, the fixes add 77 findings and remove none.

## What changed

- **`i18n/eslint/scope.cjs`**: the one scope list (DESIGN 10.1).
  - In scope: every `.ts` and `.tsx` file under `apps/<app>/src`.
  - Out of scope: `src/i18n/**`, the owner centre (the four patterns of 10.1), `src/components/legal/legal-content.ts`, and files git ignores.
  - Exports:
    - `files` and `ignores(appDir)` for ESLint
    - `list(root)` for the scanner (480 files today)
    - `inScope`, `locate` and `globToRegExp`
  - Uses Node's own modules only.
- **`i18n/eslint/walk.cjs`**: the one AST walk behind both ESLint and the scanner. It walks TypeScript's own tree, parsed with the apps' TypeScript. It returns:
  - the findings of the six rules
  - the `i18n-ignore` comments and their reasons
  - the counted `eslint-disable` comments
  - the catalogue keys the code names
  - the ltr-only reason
- **`i18n/eslint/index.cjs`**: the `voltrix` plugin with its six rules.
  - Each rule re-parses `sourceCode.text` with the TypeScript the linted app has installed, and reports `walk.cjs` findings at the same offsets. One walk serves all six rules.
  - A file `scope.cjs` leaves out gets no report, even when a config lints it.
  - The plugin's version is a hash of its code, so ESLint's cache (`expo lint` keeps one in `.expo/cache`) never keeps old findings after a rule changes.
- **`apps/coach/eslint.config.js` and `apps/client/eslint.config.js`** (identical): they load `../../i18n/eslint/index.cjs` as `voltrix` and set the six rules to `warn` on `scope.files`, with `scope.ignores(module.path)`. The existing `no-restricted-imports` rule is unchanged. The config test expects `error` instead once `i18n/en.lock.json` exists (FZ-lock).
- **`i18n/tools/literals.mjs`**: the counting scanner (DESIGN 10.3). It counts per file and per rule:
  - the six rules
  - `i18n-ignore` comments
  - `eslint-disable` comments that name a `voltrix/` rule

  Its modes:

  | Mode | What it does |
  |---|---|
  | (no flag) | Prints the totals. |
  | `--check` | Fails when a count rose or a new file has counts. |
  | `--check --zero` | Also fails on any count other than `i18n-ignore`. This is the freeze check of PLAN FZ-lock. |
  | `--write` | For the conductor. Only lowers counts: it refuses to raise one or to add a file with counts, and drops files that are gone or at zero. |
  | `--init` | Writes the first baseline, and refuses when one exists. |
  | `--file <path>` | Lists every finding with its line, column, rule and place. Exits 1 while there is one, and prints `<path>: 0` when clean. With `--json`, one JSON document for all the files given (second review, finding 4). |
  | `--keys` | The keys the code names, as JSON, for `check.mjs`. |
  | `--json` | The counts per file, as JSON. |
  | `--root` and `--baseline` | Point at another tree or baseline. The tests use them. |

- **`i18n/literals-baseline.json`**: the first version, written with `--init` (deleted and rewritten after each review's fixes).
  - 353 of the 480 files in scope have counts.
  - Totals: no-literal-text 5855, no-plural-ternary 228, no-concat-text 152, no-top-level-t 0, no-physical-sides 313, no-static-fonts 8, i18n-ignore 0, eslint-disable 0.
  - `expo lint` reports the same total: 3872 warnings in coach and 2684 in client, together 6556, the sum of the six rule counts.
  - The file also lists each file's `i18n-ignore` lines with their reasons. There are none yet; these are the "listed i18n-ignore lines" of DESIGN 10.3.
- **`i18n/tools/provenance.mjs`**: `--base <commit> --files <paths or globs>... [--changes <file>...] [--head <commit>] [--json]` (DESIGN 12.1).
  - **Texts it checks:** every `text` in `i18n/en/**/*.json` that is new or different from the base. These are read from the working tree, or from `--head`.
  - **How it takes a message apart:**
    - Arguments are written as `{}`.
    - Each plural or select branch is taken alone, and the message around it keeps a `{}`.
    - In a plural branch, `#` is `{}`, or the number for `one` and `=N`.
    - Tags are dropped and their content kept.
    - `{@key}` references are resolved.
    - ICU quoting is undone.
  - **When a text passes:**
    - every part equals a string or template literal (holes as `{}`) in the base copies of the given files; or
    - every whole variant does; or
    - the package's english-changes file lists it, by `key` or by `after`.
  - **What the base copies give:**
    - string and template literals
    - JSX texts, and whole JSX elements read as one text (expressions as `{}`, entities decoded)
    - single-quoted strings in `.sql`
    - string values in `.json`
    - lines of any other file
  - Exit codes: 0 when every text is found or listed, 1 when a text is neither, 2 for wrong arguments.
- **Tests:**
  - `i18n/tests/eslint-rules.test.cjs`
  - `i18n/tests/literals-scanner.test.mjs`
  - `i18n/tests/provenance-tool.test.mjs`
  - Fixtures in `i18n/tests/fixtures/literals/**`:
    - five sample files with hand counts in their head comments
    - an owner-centre sample and a `src/i18n` sample

## The rules as built (DESIGN 10.2)

- **no-literal-text**
  - **What it flags:** every string literal, template literal and JSX text with letters, unless its place marks it as not text.
  - **Not text by place:**
    - import and `require` paths
    - `testID`, `nativeID`, `href`, `key` and route paths (`router.push` and the like)
    - style values: `style` and `*Style` props and keys, `StyleSheet.create`, `.compose`, `.flatten`, `themed()`
    - icon names
    - object keys
    - comparison operands and `switch` cases
    - the first argument of `.rpc()`, `.from()`, `.channel()`, `.storage.from()` and `.functions.invoke()`
    - PostgREST filter and column arguments
    - storage keys
    - regular expressions
    - keys of `t()` and `<T k>`
    - `console.*` arguments
    - types, and values asserted to a code type (`as Mode`). `as const` is not one of these: the place beyond it decides.
    - the `type` of an object passed to `dispatch()`, and the script passed to `injectJavaScript()`
    - a line with `// i18n-ignore: <reason>`, on the same line or alone on the line before; JSX `{/* */}` counts
  - **Not text by value:** the brand names, wherever they stand.
  - The inventory patterns are all caught: `setError`, `return`, `throw new Error`, `plainError` fallbacks, `headerBackTitle`, `tabBarAccessibilityLabel`, and module constants such as `CHANNEL_NAMES`.
- **no-plural-ternary**: a conditional or `&&` whose test reads a number, with a branch that is a text or a `t()` call. Reading a number means:
  - a comparison with a number, `.length`, `.size` or a count-named value, or
  - a bare count, including under `!`, or
  - a constant whose true-or-false value holds such a comparison (`const one = a + b === 1`), or a `.length` or `.size` under `!` (`const empty = !items.length`), or another such constant under `!`.
- **no-concat-text**: each of these:
  - a `+` chain or a template literal holding a translated text; variables holding `t()` results are followed within a function
  - JSX children of one element that mix a `t()` result with letters, punctuation, another `t()`, an expression or a run
  - an expression next to letters
  - `Text` runs side by side inside a `*Text` element, including a run inside a conditional whatever its other branch (`{x && <Text>...</Text>}`, `{x ? <Text>...</Text> : 'b'}`), and runs built with `.map()` or `.flatMap()`, which count as runs side by side even alone
  - `.join()` on an array holding a `t()` result, including one built with `.push`
  - a `t()` result passed in the arguments of `t()` or in `<T args>`
- **no-top-level-t**: `t()`, `t.plain()`, `x.t()` or `x.t.plain()` outside any function. A static class property counts as top level.
- **no-physical-sides**:
  - the 14 physical style keys, each with its logical replacement in the message; shorthand properties too
  - `textAlign` with `'left'` or `'right'`, through conditionals
  - `I18nManager` imports, destructured `require('react-native')`, and `.I18nManager` reads
  - A first line `// voltrix: ltr-only, <reason>` opts the file out of the side keys and `textAlign`, but not out of `I18nManager`.
- **no-static-fonts**: `Fonts.*` and `Type.*` inside `StyleSheet.create(...)`, under any local name of StyleSheet (an import alias, a destructured `require`, `RN.StyleSheet`).

## Readings where the spec left a choice

Each was chosen to fit DESIGN, and each is tested.

1. **`legal-content.ts` is out of scope**, beyond the list in DESIGN 10.1.
   - It is the generated binding English (DESIGN 8.1). PLAN rule 5 forbids touching it, and X2 keeps it byte for byte.
   - So its literals could never reach the zero baseline FZ-lock asks for. It is English by design, like the owner centre.
2. **Code-shaped values in code places are not text.**
   - DESIGN 10.2 counts "every literal with letters" outside the listed places. Read literally, that would flag `variant="primary"`, `setMode('edit')` and `tone = 'warning'`.
   - PLAN extraction step 5 allows `i18n-ignore` only for text that is not language, so those codes must not be findings.
   - The walker therefore reads each value's place:
     - **Text places:**
       - JSX text
       - props, keys and variables named as text (`title`, `label`, `accessibilityLabel`, `placeholder`, `*Hint`, `*Words` and the like)
       - the values of an object held by a text-named variable or key (`SPOKEN`), unless a written type says they are codes
       - toasts, alerts, confirms, `set*Error` and similar setters
       - `Error` constructors, and the second argument of `plainError`
       - `+` and template pieces
       - returns of functions named for text: `labelFor`, `formatX`, `describe*`, and the relative-time and compact-number helpers (`timeAgo`, `relative`, `compactCount`)

       Here every literal with letters is a finding.
     - **Code places:** other props, other arguments, other variables, and values under `as const` where nothing else says what they are. Here a "code-shaped" value is not a finding: printable ASCII with no space, spaces around it included, that is not a single Capitalised or ALLCAPS word. A template literal with holes needs a code mark here (`_ . : / @ # =`, a digit, an inner capital and the like), so `` `${n}m` `` and `` `${one}s` `` are findings.
   - `'Today'`, `'Calls'`, `' and '` and any sentence are still findings in code places. These are the module constants and returns of the inventories.
   - Text anywhere:
     - a word and its plural as the two branches of a number test (`'set'` and `'sets'`)
     - a plural ending chosen by a number (`count > 1 && 's'`)
   - **Hand-made formats the reading still misses:** a bare unit or word returned by a function with no text word in its name, and currency symbols with no space (`symbol: 'N$'`). They fit the code shape. F5 rebuilds `lib/format.ts`, `lib/money.ts` and `lib/units.ts` on `fmt()`, and the inventory lists them.
3. **More values that are never text**, wherever they stand:
   - catalogue keys
   - colours
   - CSS values with a length, a colour or a function. A keyword alone such as `left` or `to` is a word, and its place decides.
   - URLs and paths
   - Ionicons `*-outline` and `*-sharp` names
   - PostgREST column lists (`'id, starts_on, clients(first_name)'`)
   - request `headers`
   - two- and three-letter ISO codes under a name whose last word is `code`, `country`, `currency`, `region`, `locale`, `lang`, `language`, `iso`, `iso2` or `iso3`, or standing in for a value so named (`s.currency ?? 'ZAR'`)
   - HTTP methods under a name whose last word is `method`
   - HTML token attributes (`allow`, `rel`, `autoComplete` and the like)
   - values of variables, props and keys whose last word is `key` (`LOGIN_KEY`, `sortKey`), and arguments of the storage methods (`getItem`, `multiRemove` and the like) on an object of any name
4. **`i18n-ignore` in `--check` and `--write`.**
   - In one file, the `i18n-ignore` count may rise only when no-literal-text falls at least as much: their sum may not rise. Every other count may only fall.
   - Without this, no package could ever add the ignores PLAN extraction step 5 asks for, because `--write` refuses raises.
   - A new file may have no count at all, an `i18n-ignore` included, as DESIGN 10.3 says. An ignore takes the place of a counted literal, and a new file has none, so a new file would be the one place an ignore could come on top. `--check` says so in its message.
5. **A bare `eslint-disable`**, with no rule list, silences the voltrix rules too, so it is counted. `/* eslint voltrix/...: off */` configuration comments are counted as well.
6. **The scanner ignores disable comments.**
   - It counts a finding even where an `eslint-disable` comment silences it in ESLint, and it counts the comment.
   - So a disable can never lower a count.
   - The "same places" test therefore compares with ESLint's inline config off. A further test shows that the only difference with it on is the silenced line.
7. **`Type.*` counts for no-static-fonts.** DESIGN 6.2's `applyScript` rebuilds `Type` like `Fonts`. Today all 8 findings are `Fonts.*`, in `reel-view.tsx` and `stories/[author].tsx` of both apps.
8. **The ltr-only comment** counts only on the first line (after a byte order mark), and only with a reason. It never lets `I18nManager` through.
9. **Physical keys are not flagged** in touch-area and inset objects (`hitSlop`, `insets` and the like), nor when the value is a word other than `auto` (`{ left: 'Left' }` is a status).
10. **Added modes:**
    - `--init`, because `--write` must refuse to add files, so it cannot write the first baseline.
    - `--check --zero` for FZ-lock.
    - `--keys` for F1a's unused-key check. It lists key-shaped literals, and the fixed part of a `t()` template key, marked `dynamic`.
11. **provenance:**
    - A text passes when every part is found, or when every whole variant is. The second covers code that wrote each full sentence.
    - Only ASCII whitespace runs are loosened, on both sides. A changed apostrophe or a no-break space that became a space counts as a change of English.
    - With no `--changes`, the english-changes files are the ones under `docs/worldwide/english-changes/` that differ from the base, or are new.

## Checks

All of these ran on the handover commit `4cc3122`.

| Check | Command | Result | Time |
|---|---|---|---|
| Tests | `node --test --test-concurrency=2 'i18n/tests/**/*.test.*'` | pass: 167 tests, 25 suites, 0 failures | 3.0 s |
| Lint, coach | `npx expo lint` in `apps/coach` | exit 0: 0 errors, 3872 warnings (all `voltrix/*`) | 36.6 s |
| Lint, client | `npx expo lint` in `apps/client` | exit 0: 0 errors, 2684 warnings (all `voltrix/*`) | 29.0 s |
| Literal counts | `node i18n/tools/literals.mjs --check` | pass: 480 files in scope, no count above the baseline | 1.7 s |
| Contract (extra) | `node apps/coach/node_modules/typescript/bin/tsc -p i18n/tsconfig.json` | pass (the P0 contract check still holds) | 0.3 s |

About these runs:

- The test command is PLAN's `node --test 'i18n/tests/**/*.test.*'` with `--test-concurrency=2` added, to keep to the environment's limit of 2 workers. It runs the same three files.
- The lint runs started with an empty `.expo/cache`. The caches were deleted afterwards.
- `scripts/worldwide-gate.mjs` does not exist in this base, so rule 10's gate does not apply.

**What the tests cover:**

- **Every rule through ESLint's RuleTester** (`apps/coach/node_modules/eslint` 9.39.5 with `@typescript-eslint/parser`), with valid and invalid cases:
  - **Inventory patterns:** `setError`, `return`, `throw`, `plainError` fallbacks, `headerBackTitle` and `tabBarAccessibilityLabel`, module constants, `=== 0`, `> 1`, `< 2`, `!count`, `.length` ternaries, `&&`, mixed JSX children, `Text` runs, `.join()`, nested `t()`.
  - **Allowed places, one case each:** every place listed in DESIGN 10.2.
  - **`i18n-ignore`:** on the line, on the line before, and in JSX. Without a reason, or too far away, it does not count.
  - **Scope exclusions:** the owner centre (three of its patterns), `src/i18n` and `legal-content.ts`.
  - **The ltr-only comment:** with a reason, without one, not on the first line, and with `I18nManager`.
  - **The reviews' cases:** see "Second review fixes" and "First review fixes" above.
- **The apps' configs** are identical and load the plugin with the six rules on the scope's files and ignores, all at `warn` before the freeze and all at `error` once `i18n/en.lock.json` exists.
- **Scanner counts on the five samples** equal the hand counts in the test, file by file and rule by rule. Sample 1 also has its finding lines and its ignore checked.
- **Scanner and ESLint report the same places** (rule, start and end line and column) on all five samples. On the real tree both give 6566.
- **Scanner behaviour:**
  - The byte order mark is handled like ESLint.
  - `--init` writes only the first baseline.
  - `--check` passes on no change. It fails on a raised count, a new file with counts (an `i18n-ignore` line alone included), a new `eslint-disable`, and an `i18n-ignore` on top of a literal; it passes an `i18n-ignore` in place of one.
  - `--write` lowers counts, drops gone files and refuses raises.
  - `--check --zero`, `--file` (also with `--json`) and `--keys` behave as described above.
- **The committed baseline** is well formed.
- **provenance.mjs on a planted base and change** (a throwaway git repository). A base commit with:
  - a screen: an `Alert`, a plural ternary, a nested-`Text` sentence, a template, a quoted label and `&nbsp;`
  - a `.web` file
  - a migration

  The change adds ten catalogue texts, all found. The tests then cover:
  - an invented text, a changed apostrophe and a changed old key, which fail
  - an english-changes file listing by key and by `after`, which then passes
  - texts only in files not given, or written after the base, which are not found
  - globs, and `--head`
  - the command's exit codes 0, 1 and 2

## Anything left

- Nothing of F1c's spec.
- The source files the rules flag are left as they are: area packages fix those (PLAN F1c "Not").

## English changes

None. No user-visible text changed, and there is no english-changes file.

## For the conductor

- **Differences from DESIGN to record in `TRAINS.md`** (PLAN conductor step 5), or to write into DESIGN 10.1 and 10.3. Each one has its reason:
  1. **`scope.cjs` leaves out `apps/*/src/components/legal/legal-content.ts`**, which DESIGN 10.1 does not list.
     - It is the generated binding English (DESIGN 8.1), and PLAN rule 5 forbids touching it.
     - So its literals could never reach the zero FZ-lock asks for (reading 1).
  2. **In `compare()`, `--check` and `--write` let a file's `i18n-ignore` count rise when its no-literal-text falls at least as much.** DESIGN 10.3 says `--write` refuses to raise any count.
     - Without this, no package could add the ignores PLAN extraction step 5 asks for (reading 4).
  3. **A new file whose only count is an `i18n-ignore` line fails `--check`, as DESIGN 10.3 says.** This was kept on purpose (reading 4).
     - App tests live in `apps/*/tests/`, outside the scope, so a new file needing an ignore should be rare.
     - A package that meets the case keeps the line in the file it came from.
     - If the design should allow it, the change is one condition in `compare()`: let a new file through when every count it has is `i18n-ignore`.
  4. **no-static-fonts also counts `Type.*`**, because DESIGN 6.2's `applyScript` rebuilds `Type` like `Fonts` (reading 7). Today all 8 findings are `Fonts.*`.
  5. **A bare `eslint-disable`**, with no rule list, is counted, because it silences the voltrix rules too (reading 5).
  6. **no-literal-text reads a value's place beyond the list in DESIGN 10.2.** A code-shaped value in a code place is not text, and more shapes and names are never text (readings 2 and 3). Otherwise every `variant="primary"` would need an `i18n-ignore`, which PLAN extraction step 5 forbids for codes.
- **Baseline changes from the reviews:**
  - After the first review, the baseline had 77 more findings than the first one: no-literal-text +62, no-plural-ternary +12, no-concat-text +3. Each one was read by hand. Each is English the person sees or hears, or a text chosen by a number. None of the first baseline's findings went away. The largest additions are coach `lib/specialties.ts` (17, a file the first baseline did not list) and coach `lib/money.ts` (`SPOKEN`, 16).
  - After the second review: no-literal-text -12 (ISO codes, HTTP methods, a dispatched action type and an injected script, all codes) and no-concat-text +2 (client `progress/check-in.tsx:294`, coach `client-progress.tsx:453`, both real). Four files left the baseline. Totals now: 6556 findings in 353 files.
- **For F1a's `check.mjs`:** `node i18n/tools/literals.mjs --keys` prints `{ "keys": [{ "key", "file", "line", "dynamic"? }] }`. Today it lists no keys, because the apps call no `t()` yet.
- **For FZ-lock:**
  - Use `node i18n/tools/literals.mjs --check --zero`.
  - `i18n/tests/eslint-rules.test.cjs` expects the six rules at `error` once `i18n/en.lock.json` exists, and at `warn` before. FZ-lock does both in one package, so its gate passes with no change to F1c's files.
- **For extraction packages:**
  - `node i18n/tools/literals.mjs --file <path>` prints `<path>: 0` for a clean file. Add `--json` for one parseable document over every `--file` given.
  - `provenance.mjs --files` takes globs (`'apps/coach/src/components/**'`), which it expands against the base commit's files and the working tree.
- **The contract:** `i18n/core/types.ts` was not touched, and nothing in it needed working around.
