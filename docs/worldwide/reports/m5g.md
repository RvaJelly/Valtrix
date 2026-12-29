# M5g. Month names alone and the week ranges: report

Branch `worldwide-m5g`, from 0d80d54 (`worldwide-merge-5`). Handover commit:
`19ccf14eb582d13a6944ada1e59927269e73104d`. The branch was started from scratch. I read the first
attempt's unpushed commits (local, 8ca10b5) for its findings and took no commit from it.

**Three checks do not pass as worded.** `english --train` shows 30 DIFF, and the gate's `site-tests` and
`suite-language` fail. None comes from this package (section 4). The rendered English is identical in South Africa, but
**it changes in eight other regions**, mostly for the better (section 2).

## 1. What changed

- **Two date styles**, `month` ("November") and `monthShort` ("Nov"): the stand-alone name, or the format name where a
  pack has none. In `i18n/core/types.ts`, `message.ts` and `format/index.ts`, and DESIGN 1.3 and 4.3. `i18n/README.md`
  does not list the styles, so it did not change. `types.ts` is a contract file; the spec names it.
- **Four messages** take the last day's number and the month apart: `{lastDay}` in `coach.calendar.tab.week` and
  `client.trainers.week.range`, `{toDay}` in `coach.money.earnings.weekRange` and `earnings.emptyWeek`. Their `args` did
  not change: number arguments are not declared.
- **The space between the number and the month is a no-break space** (`\u00a0`), not the plain space the spec shows:
  the date had one in region ZA, so a plain space would have changed the text and where a line can break.
- **The apps** pass the new numbers: coach `calendar.tsx` and `earnings.tsx`, client `lib/trainer-week.ts`.
- **The lock:** four entries in `i18n/en-changes.json` and four `assembled` entries in `english-changes/m5g.json`.
- **Tests:** new `i18n/tests/week-ranges.test.mjs` and `apps/client/tests/trainer-week.test.ts`; more cases in coach
  `money-words.test.ts` and in the i18n message and format tests. `format-intl.test.mjs` compares the names with Node's
  Intl and leaves out four languages whose CLDR pattern for a month alone is not the stand-alone name (`bg`, `lt`,
  `el`, `zh-Hans-SG`).

## 2. English before and after

Region ZA (`~` is a no-break space). All identical:

| Message | Shape | Before and after |
|---|---|---|
| `calendar.tab.week` | `month` | 16–22~November |
| | `monthYear` | 11–17~January 2027 |
| | `months` | 30~Nov – 6~Dec |
| | `monthsYear` | 28~Dec – 3~Jan 2027 |
| `trainers.week.range` | `month` | 12–18~Oct |
| | `months` | 28~Oct – 3~Nov |
| `earnings.weekRange` | `same` | 5 – 11~Oct |
| | `different` | 28~Sep – 4~Oct |
| `earnings.emptyWeek` | `same` | Nothing earned in 5 – 11~Oct |
| | `different` | Nothing earned in 28~Sep – 4~Oct |

I also compared base and branch in all 115 English regions of the pack, for every week starting in 2026 and 2027
(335,800 renderings). ZA is identical throughout. In 106 regions only the space differs (plain before, no-break now).
In eight the words change, always for a week inside one month:

| Regions | Before | After | Messages |
|---|---|---|---|
| US, CA, JP | 16–November 22; 12–Oct 18; 5 – Oct 11 | 16–22 November; 12–18 Oct; 5 – 11 Oct | all four |
| BW, BZ, MT, ZW | 1–07 Jan; 1 – 07 Jan | 1–7 Jan; 1 – 7 Jan | all but `tab.week` |
| AU | 1–7 June; 1 – 7 July | 1–7 Jun; 1 – 7 Jul | all but `tab.week` |

These follow from the texts the spec fixes. The first two rows repair broken ranges. AU is CLDR's own difference between
its two short names. The spec's reason "English readers see no change" is therefore not true everywhere, so the lock
entries say "in South Africa" and `m5g.json` names the regions.

## 3. The two styles, and the translations for step 4

| | `month`, January to December | `monthShort` |
|---|---|---|
| `zu` | Januwari, Februwari, Mashi, Ephreli, Meyi, Juni, Julayi, Agasti, Septhemba, Okthoba, Novemba, Disemba | Jan, Feb, Mas, Eph, Mey, Jun, Jul, Aga, Sep, Okt, Nov, Dis |
| `xh` | Janyuwari, Februwari, Matshi, Epreli, Meyi, Juni, Julayi, Agasti, Septemba, Okthoba, Novemba, Disemba | Jan, Feb, Mat, Epr, Mey, Jun, Jul, Aga, Sep, Okt, Nov, Dis |
| `ru` | январь, февраль, март, апрель, май, июнь, июль, август, сентябрь, октябрь, ноябрь, декабрь | янв., февр., март, апр., май, июнь, июль, авг., сент., окт., нояб., дек. |
| `pl` | styczeń, luty, marzec, kwiecień, maj, czerwiec, lipiec, sierpień, wrzesień, październik, listopad, grudzień | sty, lut, mar, kwi, maj, cze, lip, sie, wrz, paź, lis, gru |

Inside a date `ru` and `pl` differ ("22 ноября", "22 listopada"); `xh` writes "Okthobha 22" and "Sept 22".

A month-first language puts the name before both numbers. I tried these with the format core and the checks of a
translation's arguments; all are accepted:

| Message | Branch | `zu` and `xh` show |
|---|---|---|
| `tab.week` | `month {{last, date, month}\u00a0{firstDay, number}–{lastDay, number}}` | Novemba 16–22 |
| | `monthYear`: the same, then `, {year}` | Januwari 11–17, 2027; Janyuwari 11–17, 2027 |
| `week.range` | `month {{last, date, monthShort}\u00a0{firstDay, number}–{lastDay, number}}` | Okt 12–18 |
| `weekRange` | `same {{to, date, monthShort}\u00a0{fromDay, number} – {toDay, number}}` | Okt 5 – 11 |
| `emptyWeek` | the same after "Ayikho imali oyisebenzele: " or "Akukho mali uyisebenzeleyo: " | … Okt 5 – 11 |

- `af` keeps the English order, and its text reads as it did ("16–22 November", "12–18 Okt.").
- `ss` and `nr` write the month first in the same way.
- Until step 4 the stale translations fall back to the English message with the language's own month names.
- **Languages whose month changes form after a day** (Russian "16–22 ноября") cannot use `month` there. They keep
  `{last, date, dayMonth}`. The checks refuse a translation that leaves out `{lastDay}`, so it goes into an `other`
  branch that never shows, with every code named. The notes say so, and a test holds a Russian example. The packs whose
  wide stand-alone names differ from the format names are ca, cs, el, fa, fi, hr, hy, kk, lt, mn, pl, ps, ru, sk, so,
  uk, uz, vi and xh.

## 4. Checks

All on the handover commit, 29 December 2026.

| Check | Result | Time |
|---|---|---|
| `node --test 'i18n/tests/*.test.mjs' 'i18n/tests/*.test.cjs'` | pass, 536 tests, 0 skipped | 1 min 36 s |
| `npm run i18n`, both apps | pass | 4 s each |
| `npm test`, coach and client | pass, 417 and 361 | 10 s, 12 s |
| `node i18n/tools/check.mjs` (locked) | 0 errors, 0 warnings | 5 s |
| `node i18n/tools/check.mjs --locale en` | 0 errors, 0 warnings | 4 s |
| `node i18n/tools/provenance.mjs --base 0d80d54 --files "i18n/en/*/*.json"` | 4 changed, 4 listed in `m5g.json`, 0 neither | 6 s |
| `node i18n/tools/build.mjs --site --store --native --check` | pass | under 1 s |
| `git diff --stat 0d80d54 -- i18n/en` | the three files alone | |
| `node e2e/run.mjs english --train --app client`, shards 1/2 and 2/2 | **exit 1**: 1,959 same, 15 DIFF, 0 new | 40 min 47 s, 40 min 39 s |
| `node e2e/run.mjs english --train --app coach`, shards 1/2 and 2/2 | **exit 1**: 2,367 same, 15 DIFF, 0 new | 55 min 27 s, 54 min 58 s |
| `node e2e/run.mjs english --base 0d80d54 --screens …`, every screen with a DIFF, both apps | pass, all the same as the base | 2 min 27 s, 1 min 51 s; the last screen untimed |
| `node e2e/run.mjs sweep --locale en,en-XA,ar-XB`, the calendar week, Earnings and trainer's week screens | pass, 207 coach and 63 client | |
| `node scripts/worldwide-gate.mjs --strict`, in parts with `--only` | **38 of 40 pass**; `site-tests` and `suite-language` fail | |

- **The 30 DIFF** are ten screens at three widths: `announcements-home-zulu`, `announcements-home-older`, `language`
  and `language-settings` in both apps, `language-invite` in the client and `start-invite-language` in the coach. They
  show isiZulu or Afrikaans text, or list the languages, and `e2e/snapshots/en` predates those translations ("Home"
  became "Ikhaya"). Compared with 0d80d54 itself, every one is the same. Every screen that shows the four messages is
  among the "same".
- **`site-tests`** ("today's Afrikaans and Arabic files …") fails the same way on a clean copy of 0d80d54.
- **`suite-language`** (the invite page with `?l=af`: "html lang went back to af") was not run on the base here. It is
  the failure M5i's spec records for `worldwide-merge-5`, and this package touches nothing it reads.
- The gate ran in parts so that `npm run i18n` never ran during an English diff; steps 1 and 3 used one worker.

## 5. For the conductor

1. **The eight regions of section 2** are a change of rendered English outside South Africa. `ENGLISH-CHANGES.md` has
   no row for them, as the spec says; decide whether the owner's list should.
2. **`e2e/snapshots/en`** needs the ten screens above rewritten, or `english --train` fails for every package.
3. **M5h's two patches** (its report, section 5) were made against this handover commit, 19ccf14, which has not changed.
   Patch 2 is needed when both are merged: M5h corrects isiXhosa's stand-alone "Okthoba" to "Okthobha", and
   `week-ranges.test.mjs` expects the first.
4. **Step 4's briefs** for the four keys can point at section 3.

Nothing of the spec is left undone.
