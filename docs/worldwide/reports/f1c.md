# F1c report: literal guards

Package F1c of wave 0.1 (PLAN.md "#### F1c."), branch `worldwide-f1c`, base `e074a3f`.

Handover commit (all checks passed on it): `d18e9c5c2296fb977292c1af9e1e6e78ad12234d`.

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
- **`apps/coach/eslint.config.js` and `apps/client/eslint.config.js`** (identical): they load `../../i18n/eslint/index.cjs` as `voltrix` and set the six rules to `warn` on `scope.files`, with `scope.ignores(module.path)`. The existing `no-restricted-imports` rule is unchanged.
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
  | `--file <path>` | Lists every finding with its line, column, rule and place. Exits 1 while there is one, and prints `<path>: 0` when clean. |
  | `--keys` | The keys the code names, as JSON, for `check.mjs`. |
  | `--json` | The counts per file, as JSON. |
  | `--root` and `--baseline` | Point at another tree or baseline. The tests use them. |

- **`i18n/literals-baseline.json`**: the first version, written with `--init`.
  - 356 of the 480 files in scope have counts.
  - Totals: no-literal-text 5805, no-plural-ternary 216, no-concat-text 147, no-top-level-t 0, no-physical-sides 313, no-static-fonts 8, i18n-ignore 0, eslint-disable 0.
  - `expo lint` reports the same total: 3819 warnings in coach and 2670 in client, together 6489, the sum of the six rule counts.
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
    - types and `as const`-typed values
    - a line with `// i18n-ignore: <reason>`, on the same line or alone on the line before; JSX `{/* */}` counts
  - **Not text by value:** the brand names, wherever they stand.
  - The inventory patterns are all caught: `setError`, `return`, `throw new Error`, `plainError` fallbacks, `headerBackTitle`, `tabBarAccessibilityLabel`, and module constants such as `CHANNEL_NAMES`.
- **no-plural-ternary**: a conditional or `&&` whose test reads a number, with a branch that is a text or a `t()` call. Reading a number means:
  - a comparison with a number, `.length`, `.size` or a count-named value, or
  - a bare count, including under `!`.
- **no-concat-text**: each of these:
  - a `+` chain or a template literal holding a translated text; variables holding `t()` results are followed within a function
  - JSX children of one element that mix a `t()` result with letters, punctuation, another `t()`, an expression or a run
  - an expression next to letters
  - `Text` runs side by side inside a `*Text` element
  - `.join()` on an array holding a `t()` result, including one built with `.push`
  - a `t()` result passed in the arguments of `t()` or in `<T args>`
- **no-top-level-t**: `t()`, `t.plain()`, `x.t()` or `x.t.plain()` outside any function. A static class property counts as top level.
- **no-physical-sides**:
  - the 14 physical style keys, each with its logical replacement in the message; shorthand properties too
  - `textAlign` with `'left'` or `'right'`, through conditionals
  - `I18nManager` imports, and `.I18nManager` reads
  - A first line `// voltrix: ltr-only, <reason>` opts the file out of the side keys and `textAlign`, but not out of `I18nManager`.
- **no-static-fonts**: `Fonts.*` and `Type.*` inside `StyleSheet.create(...)`.

## Readings where the spec left a choice

Each was chosen to fit DESIGN, and each is tested.

1. **`legal-content.ts` is out of scope**, beyond the list in DESIGN 10.1.
   - It is the generated binding English (DESIGN 8.1). PLAN rule 5 forbids touching it, and X2 keeps it byte for byte.
   - So its literals could never reach the zero baseline FZ-lock asks for. It is English by design, like the owner centre.
2. **Code-shaped values in code places are not text.**
   - DESIGN 10.2 counts "every literal with letters" outside the listed places. Read literally, that would flag `variant="primary"`, `setMode('edit')` and `tone = 'warning'`.
   - PLAN extraction step 5 allows `i18n-ignore` only for text that is not language, so those codes must not be findings.
   - The walker therefore reads each value's place:
     - **Text places:** JSX text; props, keys and variables named as text (`title`, `label`, `accessibilityLabel`, `placeholder`, `*Hint`, `*Words` and the like); toasts, alerts, confirms, `set*Error` and similar setters; `Error` constructors; the second argument of `plainError`; `+` and template pieces; returns of functions named for text (`labelFor`, `formatX`, `describe*`). Here every literal with letters is a finding.
     - **Code places:** other props, other arguments, other variables. Here a "code-shaped" value is not a finding: printable ASCII with no space that is not a single Capitalised or ALLCAPS word.
   - `'Today'`, `'Calls'` and any sentence are still findings in code places. These are the module constants and returns of the inventories.
   - A word and its plural as the two branches of a number test (`'set'` and `'sets'`) are text anywhere.
3. **More values that are never text**, wherever they stand:
   - catalogue keys
   - colours
   - CSS values with a length, a colour or a function. A keyword alone such as `left` or `to` is a word, and its place decides.
   - URLs and paths
   - Ionicons `*-outline` and `*-sharp` names
   - PostgREST column lists (`'id, starts_on, clients(first_name)'`)
   - request `headers`
   - two- and three-letter ISO codes under `code`, `country` or `currency` names
   - HTML token attributes (`allow`, `rel`, `autoComplete` and the like)
4. **`i18n-ignore` in `--check` and `--write`.**
   - In one file, the `i18n-ignore` count may rise only when no-literal-text falls at least as much: their sum may not rise. Every other count may only fall.
   - Without this, no package could ever add the ignores PLAN extraction step 5 asks for, because `--write` refuses raises.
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

All of these ran on the handover commit `d18e9c5`.

| Check | Command | Result | Time |
|---|---|---|---|
| Tests | `node --test --test-concurrency=2 'i18n/tests/**/*.test.*'` | pass: 133 tests, 25 suites, 0 failures | 2.9 s |
| Lint, coach | `npx expo lint` in `apps/coach` | exit 0: 0 errors, 3819 warnings (all `voltrix/*`) | 29.0 s |
| Lint, client | `npx expo lint` in `apps/client` | exit 0: 0 errors, 2670 warnings (all `voltrix/*`) | 26.4 s |
| Literal counts | `node i18n/tools/literals.mjs --check` | pass: 480 files in scope, no count above the baseline | 1.6 s |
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
- **The apps' configs** are identical and load the plugin with the six rules at `warn` on the scope's files and ignores.
- **Scanner counts on the five samples** equal the hand counts in the test, file by file and rule by rule. Sample 1 also has its finding lines and its ignore checked.
- **Scanner and ESLint report the same places** (rule, start and end line and column) on all five samples. On the real tree both give 6489.
- **Scanner behaviour:**
  - The byte order mark is handled like ESLint.
  - `--init` writes only the first baseline.
  - `--check` passes on no change. It fails on a raised count, a new file with counts, a new `eslint-disable`, and an `i18n-ignore` on top of a literal; it passes an `i18n-ignore` in place of one.
  - `--write` lowers counts, drops gone files and refuses raises.
  - `--check --zero`, `--file` and `--keys` behave as described above.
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

- **Scope:** `scope.cjs` leaves out `apps/*/src/components/legal/legal-content.ts` (reading 1). DESIGN 10.1 could name it next to the owner centre.
- **`i18n-ignore` in `--check` and `--write`:** reading 4 means `--write` records a raised `i18n-ignore` count when no-literal-text fell at least as much in the same file.
- **New files:** a new file with any count, including only an `i18n-ignore` line, fails `--check` (DESIGN 10.3, "a new file has any"). A package that needs an `i18n-ignore` in a file it creates cannot pass. If that comes up, allowing `i18n-ignore`-only counts in new files is a one-line change in `compare()`.
- **For F1a's `check.mjs`:** `node i18n/tools/literals.mjs --keys` prints `{ "keys": [{ "key", "file", "line", "dynamic"? }] }`. Today it lists no keys, because the apps call no `t()` yet.
- **For FZ-lock:** use `node i18n/tools/literals.mjs --check --zero`.
- **For extraction packages:**
  - `node i18n/tools/literals.mjs --file <path>` prints `<path>: 0` for a clean file.
  - `provenance.mjs --files` takes globs (`'apps/coach/src/components/**'`), which it expands against the base commit's files and the working tree.
- **The contract:** `i18n/core/types.ts` was not touched, and nothing in it needed working around.
