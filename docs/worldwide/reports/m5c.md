# M5c. Before step 1 of Train 5: the peek's format pack: report

- **Package.** M5c (PLAN.md "#### M5c." under "## Train 5."; TRAINS.md Train 2 "Follow-ups" and "Differences from
  DESIGN.md, kept", the M2c bullets, and "Notes for Train 5"; DESIGN 1.5 and 1.12).
- **Branch.** `worldwide-m5c` from the train base `6f57f41`, 28 December 2026, one session.
- **Handover commit.** `fca8136fb76f789365a5852ad48d18e89e78321e`. The gate, sweeps and English diffs ran on
  it; the static checks of the table's first half ran on the same files just before the commit, and again on it in the gate
  (`provenance.mjs` excepted). This report is committed alone after it.
- **Files.** `i18n/tools/lib/app.mjs`, `i18n/tests/peek-pack.test.mjs` (new), both apps' `src/i18n/runtime.ts` and
  `tests/language-runtime.test.ts` (identical in both), coach `tests/whatsapp-peek.test.ts`. Of the rest of the Owns
  list nothing needed a change, coach `components/invite-sheet.tsx` included.

## 1. The design taken: a format-pack asset per language

`build.mjs --app` writes `bundles/format/<code>.i18n` beside `bundles/peek/<code>.i18n` for each language a loader
lists: `{ v: 1, locale, format }`, where `format` is exactly the full bundle's (gaps filled; `null` while a language has
no pack, which the runtime answers with English's, as before). `loaders*.ts` list them as `formatPacks`. `peekPack()`
reads that asset, and reads it together with the peek bundle instead of after it. `loadLanguage()` has no part in a peek
any more.

Why this and not the `formats` opt-in:

- **What it saves.** Measured in the harness's web build, choosing `ar-XB` in the coach invite sheet: before, 4,491 +
  388,249 bytes; now 4,491 + 23,577. With the opt-in the invite sheet would still read the whole bundle, the larger
  half of the problem.
- **What it costs.** The pack is in the build twice. All 99 packs are 2.1 MB raw and 0.8 MB gzipped an app, and only
  the listed languages are carried; the full bundles beside them are 260 to 390 KB each, so it adds 6 to 9 percent to
  the language assets, and nothing to the JavaScript bundle.
- **What stays simple.** Every peek formats in its own language with no option a caller can forget.

Home's language offer card reads the pack too (about 20 KB; its two messages hold no number), so it does not read "the
peek bundle alone" as Train 2's follow-up put it. It no longer reads the full bundle, which is this package's goal.

Unchanged: the asset is read once and kept; a pack that cannot be read, is damaged or is another language's leaves the
peek on the app's formatters; English and the active language read nothing.

## 2. Checks

The machine was shared with other packages' harness runs (load 12 to 26), hence the times.

| Check | Result | Time |
|---|---|---|
| `npm run i18n`, both apps | ok | 3 s each |
| `npx tsc --noEmit`, coach and client | ok | 17 s, 15 s |
| `npx expo lint --no-cache`, coach and client | ok | 32 s, 27 s |
| `npm test`, coach and client | 417 and 360 passed | 8 s, 7 s |
| `node i18n/tools/check.mjs` | 4,463 messages, English locked, 0 errors, 0 warnings | 3 s |
| `node i18n/tools/check.mjs --twins` | 153 listed, 0 differ | 1 s |
| `node i18n/tools/build.mjs --app coach --app client --functions --site --store --native --check` | generated files match | 4 s |
| `node --test 'i18n/tests/*.test.mjs'` | 320 passed | 37 s |
| `node i18n/tools/provenance.mjs --base 6f57f41 --files "i18n/en/*/*.json"` | 0 added or changed texts | 6 s |
| `node i18n/tools/literals.mjs --check` | passed | 1 s |
| `node e2e/run.mjs sweep --app coach --screens 'start-invite*' --locale en,en-XA,ar-XB --workers 2` | 99 ok (11 states) | 3 min 32 s |
| the same, `--screens 'records-client-invited*'` | 18 ok (2 states) | 23 s |
| `node e2e/run.mjs english --base 6f57f41 --id m5c --app coach --workers 2`, `--shard 1/2`, `2/2` | 1,190 and 1,189 same, no DIFF | 1 h 28 min, 1 h 26 min |
| the same, `--app client` | 980 and 979 same, no DIFF; one flaky in pixels (`announcements-owner-languages` 1280), the same on its second recording | 1 h 18 min each |
| `node scripts/worldwide-gate.mjs --train --strict --workers 2`, in parts by `--only`: steps 1 to 4, smoke, the five suites, coverage | 43 checks ok | 32 min 44 s |
| the gate's sweep, `--shards 8 --only sweep-<1 to 8>of8` | 13,014 screens ok (`en`, `en-XA`, `ar-XB`), no new failure | 39 to 59 min a shard |
| the gate's `english` (`node e2e/run.mjs english --train`) | **failed once**: 4,337 same, 1 DIFF, `social-comments-owner` 360 (see below) | 146 min 19 s |
| the coach half again, `english --train --app coach`, `--shard 1/2`, `2/2` | 1,190 and 1,189 same, no DIFF | 30 min, 28 min |

**The gate's one red check.** `english --train` recorded coach `social-comments-owner` at 360 px without the comment's
options menu (its last lines, "Report comment" on, were missing). It is not this change: nothing on that screen peeks, the
same build was the same as the base there in `english --base`, three runs of that screen alone straight after gave 9 of 9
same, and the whole coach half then passed. The client half passed in the first run. So every part of the gate has
passed on `fca8136`, but the gate never went green in one single run.

New tests: `i18n/tests/peek-pack.test.mjs` (the asset equals the full bundle's pack, the loaders list it by platform,
`--check` compares it, and both real apps' assets are under a quarter of the full bundle); `whatsapp-peek.test.ts` and
`language-runtime.test.ts` record what a peek reads (the peek bundle and the pack, once, never the full bundle) and what
it does with a damaged, swapped or absent pack.

## 3. English changes

None. No file under `i18n/en/` changed and there is no english-changes file.

## 4. For the conductor

1. **`i18n/README.md` (M5b's now).** In the table of `apps/<app>/src/i18n/generated/`, a row after
   `bundles/peek/<code>.i18n`: "`bundles/format/<code>.i18n` | the language's format pack alone, for `peek()`:
   `{ v, locale, format }`, `format` as in the full bundle (`null` without a pack)". The loaders' row: "`bundles`, `peeks`
   and `formatPacks` (code to asset module) and `locales`".
2. **DESIGN.md.** 1.5: the `bundles/` bullet gains `bundles/format/<locale>.i18n`, its format pack (1.12), and the
   loaders' bullet the three maps. 1.12: the "Kept difference (Train 2, M2c)" bullet can go; in its place, "`peek(locale)`
   also reads the language's format pack, `bundles/format/<locale>.i18n` (about 20 KB), so a peek's own formatters write
   that language's numbers and dates". TRAINS.md: Train 2's kept difference and follow-up are closed.
3. **`loadersTs()` is in `lib/codegen.mjs`, which is in no package's Owns list** (the spec places the loaders in
   `lib/app.mjs`). `app.mjs` therefore adds the third map in `loadersWithPacks()`, around it. Folding that into
   `loadersTs()` is a tidy-up with the same output but for the order of the exports.
4. **`ar-XB`'s coach bundle is 388,249 bytes of a 409,600 budget.** A pseudo-language only, there before this package
   and unchanged by it, but a long real language could come near the limit too.
5. **A third load flake for the harness's list:** `social-comments-owner` 360, above. `english.mjs` records a screen again
   on a pixel difference only; M5a's item 4 (once more on a text DIFF) would cover it.
6. The web's `_headers` rule (`/assets/src/i18n/generated/bundles/*`) already covers the new folder.
7. The commits carry this session's own trailer (Claude Opus 5.6) and not the Fable line of the task text.
