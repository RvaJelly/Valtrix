# M5h. The CLDR faults of wave A: report

- **Package.** M5h (PLAN.md "#### M5h." under "## Train 5.").
- **Branch.** `worldwide-m5h`, from `worldwide-merge-5` at `6de458d`.
- **Handover commit.** `cc72929d3d926e662bd9c0b09b3dbe91af9115dc`. **It fails two i18n tests by itself**, both in
  `i18n/tests/format-intl.test.mjs`, which compares the packs with Node's `Intl`, and `Intl` has CLDR's faults. That
  file is outside my Owns list and M5g is changing it now, so the tested patch is in section 5 ("Notes for Train 5").
- **English.** No change. `i18n/en/format/cldr.json` came out byte for byte the same.

## 1. What changed

1. **`i18n/data/cldr/corrections.json`** (new) and `tools/cldr.mjs`, which puts each correction into its language's pack
   and into every region that inherits the fault. `coverage.json` lists them by path under `corrections`.
2. **What the tool refuses**, with `--check` and without, naming every entry: a `was` that CLDR no longer gives; a field
   that is not the language's own CLDR data (a gap, or one borrowed or filled); English; a `null` with no fallback; a
   language the app does not have; a malformed entry. Nothing is written then. A run never deletes the file.
3. **`--corrections <file>`**, for tests, as `--locales` and `--out` are.
4. **Speed.** `cldr.mjs` now looks up each field's fallback once: `--check` takes 10 s; it took 28.8 s at the step 1 gate.
5. DESIGN 4.2 bullet, `i18n/README.md` row, the new `i18n/tests/cldr-corrections.test.mjs` (13 tests), and two lines of
   `cldr-data.test.mjs` (the file is not a pack; `corrections` is a source).

## 2. The corrections

| Language, field | CLDR | Now | Why |
|---|---|---|---|
| `zu` `relative.day.past.other` | "ezinsukwini ezingu-{0} ezedlule." | the same without the stop | The other eleven isiZulu relative-time patterns end without one. |
| `st` `months.format.abbr.m6` | "Jan" | "Phj" | June is Phupjane. "Phu" would fit July (Phupu) too; "Phe" is January and "Pha" August. `client.booking.row.month` already writes "Phj". |
| `st` `months.standalone.abbr.m6` | "Jan" | dropped: reads "Phj" | CLDR has the same slip in the stand-alone form. Without this entry June would still be "Jan" there. |
| `xh` `months.standalone.wide.m10` | "Okthoba" | dropped: reads "Okthobha" | The style guide's spelling, and the form inside a date. |
| `xh` `days.format.abbr.tue` | "Lwesb" | dropped: reads "Bin" | The other six short days are the same in both forms, without "Lwesi-". |

**Sesotho September stays "Leo".** It does not match the pack's "Lwetse", but it is no other month's short form and it is
probably the start of another spelling of the name (Leotse). So it is odd, not wrong, and `client.booking.row.month` writes "Leo"
too. It is a question for the native check.

## 3. On screen, before and after

Translations of the base, rendered with the old and new packs; three days ago, 16 June, and Tuesday 6 October 2026.

| Text | Before | After |
|---|---|---|
| `zu` `shared.calendarLink.lastUsed` | Igcine ukusetshenziswa yikhalenda ezinsukwini ezingu-3 ezedlule.. | … ezedlule. |
| `zu` `shared.notices.sentRecent` | ezinsukwini ezingu-3 ezedlule. | ezinsukwini ezingu-3 ezedlule |
| `zu` `coach.records.invite.sentShared` | Uthumelele u-Thandi isimemo ezinsukwini ezingu-3 ezedlule.. Uzoxhuma … | … ezedlule. Uzoxhuma … |
| `zu` `coach.records.stat.lastWorkoutSpoken` | Ukujima kokugcina: ezinsukwini ezingu-3 ezedlule. | … ezedlule |
| `zu` `coach.home.sheet.asked` | Ucele ezinsukwini ezingu-3 ezedlule. | … ezedlule |
| `st` `dayMonthShort`, `medium` | 16 Jan; Bed, 16 Jan | 16 Phj; Bed, 16 Phj |
| `xh` `medium` | Okt 6, Lwesb | Okt 6, Bin |

isiXhosa's `monthYear` was already "Okthobha 2026": no date style of my base shows the stand-alone month. M5g's `month`
style does, so "Okthoba" would have reached the week heading.

## 4. Checks

29 December 2026, Node 22.23.5. "Patch" is section 5's first patch, applied in the working tree on the handover commit.

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/cldr.mjs --check` | pass, 105 files, 99 languages | 10 s |
| `node --test --test-concurrency=2 'i18n/tests/*.test.mjs'` (through the gate, both apps' `node_modules` in) | **2 fail without the patch**; with it all 543 pass | 1 min 45 s |
| `node i18n/tools/build.mjs --site --store --native --check` | pass | under 1 s |
| `node i18n/tools/check.mjs` | pass, locked, 0 errors, 0 warnings | 4 s |
| `check.mjs --locale zu`, `st`, `xh` | 0 errors; output byte for byte the base's (926, 451, 1023 warnings) | seconds each |
| `npm run i18n`, `npm test` in `apps/coach` | pass, 417 tests | 4 s, 8 s |
| `npm run i18n`, `npm test` in `apps/client` | pass, 360 tests | 3 s, 8 s |
| `git diff --stat 6de458d -- i18n/data` | `cldr/{zu,st,xh}.json`, `coverage.json`, `cldr/corrections.json` | |
| `node scripts/worldwide-gate.mjs --strict --workers 2`, with the patch | **stopped at `site-tests`**, which fails on the base too | 4 min 17 s |
| the 16 checks after it, each with `--only <check>`, with the patch | 15 pass; **`suite-language` fails**, and on the base too | about 20 min |

**The two gate failures are the base's, not this package's.** I ran both on `6de458d`, with the same result:

- `site-tests`: `site/tests/languages.test.mjs` 21, "today's Afrikaans and Arabic files are what their seeded
  translations give": the Afrikaans text differs.
- `suite-language`: "client <en, en-XA, ar-XB> language invite /i/K7QM2XJ9?l=af: html lang went back to af". The suite
  expects a build that does not list Afrikaans.

Both look like the result of step 2 merging the Afrikaans translations; I did not look further.

## 5. For the conductor

**Patch 1, at the merge: `i18n/tests/format-intl.test.mjs`.** The comparison with `Intl` puts CLDR's own text back at each
corrected path, so nothing is left out of it and a later correction needs no edit here. All 20 tests of the file pass
with it. It also applies to the file as M5g has it at `19ccf14`, and passes there.

```diff
diff --git a/i18n/tests/format-intl.test.mjs b/i18n/tests/format-intl.test.mjs
index 80c88c7..6ae12f9 100644
--- a/i18n/tests/format-intl.test.mjs
+++ b/i18n/tests/format-intl.test.mjs
@@ -5,9 +5,12 @@
 // count as U+0020 on both sides (DESIGN 4.3). Not compared: English in region ZA (house rules, the golden test),
 // fields that are gaps (translated messages), the languages with formatsFrom or pluralFrom, whose expectations are
 // hand-written in format-thin.test.mjs because Node resolves them to en-US, plural-dependent text where ICU's plural
-// rules for the region differ from the app language's, and the places where ICU's data leaves CLDR (ICU_DATA).
+// rules for the region differ from the app language's, and the places where ICU's data leaves CLDR (ICU_DATA). ICU
+// has CLDR's plain faults too, so a corrected pack (data/cldr/corrections.json, DESIGN 4.2) is compared with CLDR's own
+// text put back; cldr-corrections.test.mjs checks what the corrections show.
 import { test } from 'node:test';
 import assert from 'node:assert/strict';
+import fs from 'node:fs';
 import { defaultDigits, localeList, pack, regions, requireCldr48, spaces, supports, tagOf, textOps } from './fixtures/cldr/helpers.mjs';
 
 requireCldr48();
@@ -63,12 +66,25 @@ const REGIONS_SHOWN = ['ZA', 'DE', 'US', 'JP', 'BR', 'EG', 'IN', 'GB', 'CN', 'NG
 const LISTS = [['a'], ['a', 'b'], ['a', 'b', 'c'], ['a', 'b', 'c', 'd']];
 const UNIT_INTL = { 'fluid-ounce': 'fluid-ounce' };
 
+// A pack as CLDR has it, without the corrections: `was` back at each corrected path.
+const CORRECTIONS = JSON.parse(fs.readFileSync(new URL('../data/cldr/corrections.json', import.meta.url), 'utf8'));
+function uncorrected(p) {
+  const out = structuredClone(p);
+  for (const [at, { was }] of Object.entries(CORRECTIONS[p.lang] ?? {})) {
+    const parts = at.split('.');
+    let node = out;
+    for (const part of parts.slice(0, -1)) node = node[part] ??= {};
+    node[parts.at(-1)] = was;
+  }
+  return out;
+}
+
 // Which languages and regions: each language Node supports in its own region and in every regional overlay.
 function cases() {
   const out = [];
   for (const l of localeList()) {
     if (l.pseudo || l.formatsFrom || l.pluralFrom) continue;
-    const p = pack(l.code);
+    const p = uncorrected(pack(l.code));
     if (!Intl.DateTimeFormat.supportedLocalesOf([l.code]).length) continue;
     const regionsOfPack = [p.region, ...Object.keys(p.overlays ?? {})];
     for (const region of regionsOfPack) {
```

**Patch 2, when M5g merges: `i18n/tests/week-ranges.test.mjs`.** I tried M5g at `19ccf14` together with this branch: git
merges them with no conflict, and one of the format and week-range tests fails, because it expects CLDR's "Okthoba".
With both patches the format, week-range and cldr tests of the merged tree pass:

```diff
-  // isiXhosa has stand-alone names of its own for two months only.
-  assert.equal(envOf('xh').formatters.date('2026-10-22', 'month'), 'Okthoba');
+  // isiXhosa has a stand-alone name of its own for one short month only.
+  assert.equal(envOf('xh').formatters.date('2026-10-22', 'month'), 'Okthobha');
```

**For KIT-A (the native check), wording that I left alone:**

- isiZulu: the short durations ("1 hora", "2 hr", "30 iminithi") and the past hour and minute ("{0} ihora eledlule").
- Sesotho: "Leo" beside "Lwetse"; "Phj" for June is ours, not a settled abbreviation.
- isiXhosa: short September is "Sept" inside a date and "Sep" alone. Both are readable, so it is not a fault.

**Also:** `i18n/tr/st/format/cldr.json` still holds "Jan" for June, in `months.format.abbr.m6` and
`months.standalone.abbr.m6`. They are not gaps, so they reach no screen, but a kit made from that file would show them.
