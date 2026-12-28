# M5e. Relative times and the Sotho-Tswana date order: report

- **Package.** M5e (PLAN.md "#### M5e." under "## Train 5."; M5d's report 3.1, 3.2 and 3.5).
- **Branch.** `worldwide-m5e`, from `worldwide-merge-5` at `b1191f1`.
- **Handover commit.** `5e64821244c5181d1f14b51f802ec0637b15dc82`. **It fails the i18n tests by itself.** Nine tests in three
  files outside my Owns list still expect the old output. With the patch in section 6 every check passes; the gate ran
  on the handover commit with that patch in the working tree.
- **Files.** `i18n/tools/cldr.mjs`, 17 packs, `coverage.json`, `en/format/cldr.json` (12 new keys), `en-changes.json`
  (12 entries), `locales.json` (`formatsFrom` of `nso`, `tn`, `st`), `cldr-gaps.test.mjs` (M5d's file), the header of
  `format-thin.test.mjs`, the new `cldr-relative.test.mjs`, DESIGN 3 "Where CLDR is thin".

## 1. What changed

1. **Relative times.** A pattern that is root's is a gap for each plural category of the language, in both branches of
   `languageRecord()`. The message keeps `{0}`, and its note tells the translator to. `check.mjs` refuses a translation
   that writes `{0, number}`. `af`, `zu` and every other language with patterns of its own keep them.
2. **English.** Twelve new keys: `relative.<minute|hour|day>.<future|past>.<one|other>`. No existing text or note changed.
   Until translated, the 17 languages show "in 5 min." where they showed "+5 min".
3. **`nso`, `tn`, `st`** take `formatsFrom: "en-ZA"` (section 3).
4. **`coverage.json`** counts a root pattern with one letter ("{0} h").
5. **Header of `format-thin.test.mjs`.** `rw`'s letters are gaps; relative times are gaps, no longer root's.

## 2. Gaps

| | `xh` | `nso` | `tn` | `st` | `ts` | `ss` | `ve` | `nr` | `yo` | `ig` | `rw` | `sn` | `ckb` | `ny` | `mg` | `lg` | `ln` |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Before | 1 | 2 | 9 | 12 | 14 | 90 | 90 | 90 | 0 | 7 | 9 | 2 | 5 | 90 | 2 | 2 | 2 |
| After | 13 | 16 | 23 | 26 | 26 | 102 | 102 | 102 | 6 | 13 | 21 | 14 | 17 | 102 | 14 | 14 | 14 |

Twelve each; six in `yo` and `ig`, which have only `other`. `nso`, `tn` and `st` gain two more, AM and PM (section 3).
The other 82 languages, `af` and `zu` among them, did not change.

Messages missing by `check.mjs --locale` (0 errors in all ten; `af` has 5 warnings on its existing site texts):

| | `af` | `zu` | `xh` | `nso` | `tn` | `st` | `ts` | `ss` | `ve` | `nr` |
|---|---|---|---|---|---|---|---|---|---|---|
| Before (M5d's report) | 4336 | 4360 | 4360 | 4361 | 4368 | 4371 | 4373 | 4449 | 4449 | 4449 |
| After | 4336 | 4360 | 4372 | 4375 | 4382 | 4385 | 4385 | 4461 | 4461 | 4461 |

## 3. Every field that changed for nso, tn and st, besides the relative times

| Field | Before | After |
|---|---|---|
| `dates.monthYear` | y MMMM | MMMM y |
| `dates.dayMonthYear` | y MMMM d | d MMMM y |
| `dates.dayMonth`, `dayMonthShort` | MMMM d, MMM d | d MMMM, dd MMM |
| `dates.long`, `longYear` | MMMM d, EEEE; y MMMM d, EEEE | EEEE, dd MMMM; EEEE, d MMMM y |
| `dates.medium`, `mediumYear` | MMM d, EEE; y MMM d, EEE | EEE, dd MMM; EEE, dd MMM y |
| `dates.dayMonthShortYear` (`tn`, `st`) | y MMM d | dd MMM y |
| `dates.short` (`tn`, `st`; `nso` keeps its own dd-MM-y) | y-MM-dd | y/MM/dd |
| `numbers.latn.decimal` | . | , |
| `numbers.latn.group` (`nso`, `st`) | , | no-break space |
| `numbers.latn.money` (`nso`), `moneyAlpha` (all) | ¤, no-break space, #,##0.00 | ¤#,##0.00 |
| `numbers.latn.compact`, billions | 0G | 0B |
| `lists.or.end` | {0}, {w} {1} | {0} {w} {1} |
| `periods.am`, `periods.pm` | AM, PM | the same, now gaps |
| `transforms.relative` | none | 1: a relative time standing alone starts with a capital |
| `currencies.*.one`, `.other` | none | English plural names ("US dollars"), as in `ts` |

- **Number symbols go the right way.** `nso` and `st` write "1 250,5", as `af` and `ts` do, so I kept `formatsFrom`. The
  currency spacing still shows "R 1 250,50". `tn` keeps the group mark of its own CLDR data, an apostrophe: "1'250,5"
  (before, "1'250.5"). That mark looks odd for South Africa; it is a question for the Setswana native review.
- **`tn` and `st`'s all-number date still starts with the year**, "2026/10/09": that is en-ZA's own pattern.
- **Three side effects of plain `formatsFrom` that I prevented in `cldr.mjs`**, for languages with CLDR data of their own:
  72 city names fell back to old zone spellings ("Calcutta" for "Kolkata"); `tn` lost its Botswana data (the pula's
  "P"); `nso`'s Monday "M" became a gap. `ts` follows the same rule, so it gains the 72 city names.

## 4. Checks

28 December 2026, with linked `node_modules`, on the handover commit with section 6's patch in the working tree.

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/cldr.mjs --check` | pass, 105 files, 99 languages | 52 s |
| `node --test --test-concurrency=2 'i18n/tests/*.test.mjs'` | pass inside the gate, 338 tests; **9 fail without the patch** | 190 s |
| `node i18n/tools/check.mjs` | pass, locked, 0 errors, 0 warnings | 4 s |
| `git diff --stat b1191f1 -- i18n/en` | `format/cldr.json` alone, 60 lines added | 0 s |
| `node i18n/tools/check.mjs --locale <l>`, ten languages | pass, 0 errors | 3 to 5 s each |
| `node i18n/tools/provenance.mjs --base b1191f1 --files "i18n/en/*/*.json"` | exactly the 12 added keys, no changed text; exits 1, as it does for any added text | 14 s |
| `node i18n/tools/build.mjs --site --store --native --check` | pass | under 1 s |
| `npm run i18n` in coach, client | pass | 5 s, 4 s |
| `npm test` in coach, client | pass, 416 and 359 | 19 s, 12 s |
| `npx expo lint --no-cache` in coach, client | pass | 59 s, 47 s |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | pass | 38 min 37 s |

- The 9 failures without the patch come from a run of the five CLDR and format test files alone. The full i18n run before
  the last correction to the patch had one failure, in `format-intl.test.mjs`; the gate's run is the one that passed.
- `plurals.ts`, `plural-categories.json`, `regions.json` and `zones.json` did not change.
- Both apps' `format-locales.test.ts` needed no edit: they do not compare the three languages.

## 5. For the conductor

1. **Apply section 6's patch when you merge this branch**, or allow it. The goal and the Owns list conflict. New gaps change
   what `format-thin.test.mjs` expects below its header and what `format-intl.test.mjs` compares, and
   `cldr-data.test.mjs` needs `fixtures/cldr/locales.json` to name the same `formatsFrom` as `locales.json`. I asked in
   the main conversation, had no answer while I worked, and left the three files alone.
2. **Style guides.** `nso.md`, `tn.md` and `st.md`: the "either order" sentences can go. None of the three has a line for AM
   and PM, which their translators are now asked for, nor for the relative times.
3. **`i18n/README.md`.** One line would help: a `format.cldr.relative.*` message keeps `{0}` as it is.
4. **ENGLISH-CHANGES.md** needs no row; TRAINS.md takes the note the spec asks for.
5. **`i18n/groups.json`** still gives g5 as 617 messages. It is a stored estimate, and `check.mjs` accepts it.
6. **Commit trailer.** My commits name Claude Opus 5.6, the model that ran, as this session's attribution setting says; the
   task's text asked for Claude Fable 5.1.

## 6. The patch

`git apply` it from the repository root. The expected values for `nso`, `tn` and `st` were checked against the CLDR 48 files.

```diff
diff --git a/i18n/tests/fixtures/cldr/locales.json b/i18n/tests/fixtures/cldr/locales.json
index 3dae7b3..7272e6a 100644
--- a/i18n/tests/fixtures/cldr/locales.json
+++ b/i18n/tests/fixtures/cldr/locales.json
@@ -1,8 +1,8 @@
 {
   "note": "The 99 languages and 2 pseudo-locales of DESIGN 3, as tools/cldr.mjs needs them (code, formatsFrom, pluralFrom, pseudo). tools/cldr.mjs reads i18n/locales.json (F1a) when it exists and this file only until then; tests/cldr-data.test.mjs checks that both agree.",
   "languages": [
-    { "code": "en" }, { "code": "af" }, { "code": "zu" }, { "code": "xh" }, { "code": "nso" }, { "code": "tn" },
-    { "code": "st" }, { "code": "ts", "formatsFrom": "en-ZA" }, { "code": "ss", "formatsFrom": "zu" },
+    { "code": "en" }, { "code": "af" }, { "code": "zu" }, { "code": "xh" }, { "code": "nso", "formatsFrom": "en-ZA" },
+    { "code": "tn", "formatsFrom": "en-ZA" }, { "code": "st", "formatsFrom": "en-ZA" }, { "code": "ts", "formatsFrom": "en-ZA" }, { "code": "ss", "formatsFrom": "zu" },
     { "code": "ve", "formatsFrom": "en-ZA" }, { "code": "nr", "formatsFrom": "zu" },
     { "code": "ha" }, { "code": "yo" }, { "code": "ig" }, { "code": "so" }, { "code": "om" }, { "code": "ti" },
     { "code": "rw", "pluralFrom": "sw" }, { "code": "sn" }, { "code": "ps" }, { "code": "ckb" }, { "code": "ga" },
diff --git a/i18n/tests/format-intl.test.mjs b/i18n/tests/format-intl.test.mjs
index 642d48d..80c88c7 100644
--- a/i18n/tests/format-intl.test.mjs
+++ b/i18n/tests/format-intl.test.mjs
@@ -145,7 +145,8 @@ function compare(name, check, service = Intl.DateTimeFormat) {
       if (!supports(service, c.tag)) continue;
       const gaps = gapTexts(c.p);
       check(c, (what, ours, theirs) => {
-        if (gaps.some((g) => ours.includes(g))) return;
+        // A pattern's gap ("in {0} min.") shows with a number in it: each part of it is looked for.
+        if (gaps.some((g) => g.split('{0}').every((part) => ours.includes(part)))) return;
         const same = spaces(ours) === spaces(theirs);
         const entry = entries.find((d) => d.tags.includes(c.tag) && (!d.only || d.only.test(what)));
         if (entry) {
diff --git a/i18n/tests/format-thin.test.mjs b/i18n/tests/format-thin.test.mjs
index 536b5f0..fbbf279 100644
--- a/i18n/tests/format-thin.test.mjs
+++ b/i18n/tests/format-thin.test.mjs
@@ -54,10 +54,10 @@ const EXPECTED = {
     usd: 'US$12,50',
     and: 'a, b, c',
     or: 'a or b',
-    inMinutes: '+5 min',
+    inMinutes: 'in 5 min.',
     tomorrow: 'tomorrow',
     yesterday: 'yesterday',
-    daysAgo: '-5 d',
+    daysAgo: '5 days ago',
     now: 'now',
     region: 'South Africa',
     language: 'Tsonga',
@@ -92,10 +92,10 @@ const EXPECTED = {
     usd: '$12,50',
     and: 'a, b, c',
     or: 'a or b',
-    inMinutes: '+5 min',
+    inMinutes: 'in 5 min.',
     tomorrow: 'tomorrow',
     yesterday: 'yesterday',
-    daysAgo: '-5 d',
+    daysAgo: '5 days ago',
     now: 'now',
     region: 'South Africa',
     language: 'siSwati',
@@ -130,10 +130,10 @@ const EXPECTED = {
     usd: 'US$12,50',
     and: 'a, b, c',
     or: 'a or b',
-    inMinutes: '+5 min',
+    inMinutes: 'in 5 min.',
     tomorrow: 'tomorrow',
     yesterday: 'yesterday',
-    daysAgo: '-5 d',
+    daysAgo: '5 days ago',
     now: 'now',
     region: 'South Africa',
     language: 'Venda',
@@ -168,10 +168,10 @@ const EXPECTED = {
     usd: 'US$12.50',
     and: 'a, b, c',
     or: 'a or b',
-    inMinutes: '+5 min',
+    inMinutes: 'in 5 min.',
     tomorrow: 'tomorrow',
     yesterday: 'yesterday',
-    daysAgo: '-5 d',
+    daysAgo: '5 days ago',
     now: 'now',
     region: 'South Africa',
     language: 'Nyanja',
@@ -206,10 +206,10 @@ const EXPECTED = {
     usd: 'US$\u00a012,50',
     and: 'a, b, c',
     or: 'a or b',
-    inMinutes: '+5 min',
+    inMinutes: 'in 5 min.',
     tomorrow: 'ejo',
     yesterday: 'ejo',
-    daysAgo: '-5 d',
+    daysAgo: '5 days ago',
     now: 'now',
     region: 'South Africa',
     language: 'Ikinyarwanda',
@@ -224,6 +224,44 @@ const EXPECTED = {
 };
 // nr reads as ss: both take zu's patterns and have the same symbols of their own; only its own name differs.
 EXPECTED.nr = { ...EXPECTED.ss, language: 'South Ndebele' };
+// nso, tn and st read as ts, with CLDR data of their own for the names (Oktobore, Labohlano, gosasa, Afrika Borwa),
+// nso's own "dd-MM-y" and letter H, and tn's own group mark "'"; st has no word for tomorrow or yesterday.
+EXPECTED.nso = {
+  ...EXPECTED.ts,
+  short: '09-10-2026',
+  medium: 'Hla, 09 Okt',
+  long: 'Labohlano, 09 Oktobore',
+  full: 'Labohlano, 9 Oktobore 2026',
+  monthYear: 'Oktobore 2026',
+  tomorrow: 'gosasa',
+  yesterday: 'maabane',
+  region: 'Afrika Borwa',
+  language: 'Sesotho sa Leboa',
+  weekdayNarrow: 'H',
+};
+EXPECTED.tn = {
+  ...EXPECTED.ts,
+  medium: 'Labt, 09 Dip',
+  long: 'Labotlhano, 09 Diphalane',
+  full: 'Labotlhano, 9 Diphalane 2026',
+  monthYear: 'Diphalane 2026',
+  number: "1'234'567,891",
+  zar: "R\u00a01'250,50",
+  zarNeg: "-R\u00a01'250",
+  tomorrow: 'kamoso',
+  yesterday: 'maabane',
+  region: 'Aforika Borwa',
+  language: 'Setswana',
+};
+EXPECTED.st = {
+  ...EXPECTED.ts,
+  medium: 'Hla, 09 Mph',
+  long: 'Labohlano, 09 Mphalane',
+  full: 'Labohlano, 9 Mphalane 2026',
+  monthYear: 'Mphalane 2026',
+  region: 'Afrika Borwa',
+  language: 'Sesotho',
+};
 
 function outputs(lang) {
   const p = pack(lang);
@@ -284,14 +322,14 @@ test('ICU has no format data for ts, ss, ve, nr and ny, and no plural rules for
 test('the language list names these sources (DESIGN 3)', () => {
   const byCode = Object.fromEntries(localeList().map((l) => [l.code, l]));
   assert.deepEqual(
-    Object.fromEntries(['ts', 'ss', 've', 'nr', 'ny'].map((c) => [c, byCode[c].formatsFrom])),
-    { ts: 'en-ZA', ss: 'zu', ve: 'en-ZA', nr: 'zu', ny: 'en-MW' },
+    Object.fromEntries(['ts', 'ss', 've', 'nr', 'ny', 'nso', 'tn', 'st'].map((c) => [c, byCode[c].formatsFrom])),
+    { ts: 'en-ZA', ss: 'zu', ve: 'en-ZA', nr: 'zu', ny: 'en-MW', nso: 'en-ZA', tn: 'en-ZA', st: 'en-ZA' },
   );
   assert.equal(byCode.rw.pluralFrom, 'sw');
   // The pseudo-locales name sources too (en-XA from en; ar-XB with Arabic plurals), but they are made from English at
   // build time (DESIGN 11) and need no CLDR expectations of their own.
   const others = localeList().filter(
-    (l) => !l.pseudo && (l.formatsFrom || l.pluralFrom) && !['ts', 'ss', 've', 'nr', 'ny', 'rw'].includes(l.code),
+    (l) => !l.pseudo && (l.formatsFrom || l.pluralFrom) && !['ts', 'ss', 've', 'nr', 'ny', 'rw', 'nso', 'tn', 'st'].includes(l.code),
   );
   assert.deepEqual(others.map((l) => l.code), [], 'a thin language without hand-written expectations');
 });
```

## 7. Left

Only the patch of section 6. English changes on screen for English readers: none.
