# M4a. The time-range argument, and the coach's year tests: report

- **Package.** M4a (docs/worldwide/PLAN.md "#### M4a." under "## Train 4."; `TRAINS.md` as of 215aca9).
- **Branch.** `worldwide-m4a`, from `worldwide` at `215aca9e0f69f6ad3963743a32a48a1d79917c04`. Commits: `59d33c1` (the
  code), `0b419cc` (`m4a.json`), then this report alone. Nothing force-pushed.
- **Handover commit.** `0b419cce3adc4066610108fea3de02275bf356ad`. Every check below ran on its code.

## 1. What changed

1. **The argument.** `{from, timeRange, to}`: the start, the kind, then the argument it ends at. It compiles to
   `[8, from, to]` and renders `formatters.timeRange(from, to)`, CLDR's interval. Both names are dates in the checks and
   in `keys.ts` (`Date | string`), which needed no change in the generator. The parser refuses a range without its end,
   with a bad end, with a style, or that ends at its own start. With either end missing at run time it shows nothing.
2. **What a translation may do.** Each end counts as a time the message shows. A translation may keep the range, or show
   the two ends as times of their own ("from {from, time} to {to, time}"); one that drops an end is an error.
3. **Direction.** In a right-to-left language the renderer puts the range between FSI and PDI, the marks a range passed
   as text gets, so it lies as the session rows' range does. `t.plain()` adds none, and left-to-right languages get
   none, so English has no new marks. In `ar-XB` the pseudo tool also holds the whole range in one LRI ... PDI.
4. **The four messages** (`client.home.next.spoken`, `client.home.waiting.when`, `client.workouts.plan.request.title`,
   `.spoken`) use it, and their notes tell translators to keep it whole and add no dash. The app lines that pass `from`
   and `to` did not have to change.
5. **The coach's year tests.** `(tabs)/calendar.tsx` and `yearOf()` in `lib/paid.ts` use `sameYear()`. Nothing sets a
   format zone on the phones today, so nothing changes on screen.
6. **Tests.** `i18n/tests/time-range.test.mjs` (8), `apps/coach/tests/same-year.test.ts` (3: a week across New Year in
   Johannesburg on a UTC phone), and `apps/client/tests/home-answer.test.ts` now expects the interval at 12 hours. The
   Calendar screen is `.tsx`, which Node cannot load: its test checks the same comparison and reads the source line.

Both apps' `src/i18n/runtime.ts` needed no change.

**Seen in the screenshots** (`ar-XB`, 360 px): Plan's waiting row reads "10:00–11:00" (`booking-plan`) and
"10:00 – 11:00 am" (`booking-plan-12-hour`), and Home's waiting rows "10:00–11:00" (`start-home-waiting`), each with the
start on the left, as the session rows are.

## 2. Checks

Times are UTC, 23 and 24 December 2026.

| Check | Command | Result | Time |
| --- | --- | --- | --- |
| Gate | `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, exit 0, all 39 checks ok in 17 min 26 s | 02:01-02:18 |
| i18n tests | `node --test 'i18n/tests/**/*.test.*'` | 468 pass, 0 fail (also in the gate) | before 22:05 |
| Catalogues, twins | `node i18n/tools/check.mjs`; `--twins` | 4,477 messages, 0 errors, 0 warnings; 153 listed, 0 differ (also in the gate) | before 22:05 |
| Both apps | `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test` | client 354 tests pass, coach 409; types and lint clean (also in the gate) | before 22:05 |
| Provenance | `node i18n/tools/provenance.mjs --base 215aca9 --files <the two catalogues, plan.tsx, index.tsx> --changes docs/worldwide/english-changes/m4a.json` | 4 texts, all 4 listed, 0 neither | 22:08 |
| Client sweep | `node e2e/run.mjs sweep --app client --screens 'home*,booking*,plan*,workout*' --locale en --locale en-XA --locale ar-XB --workers 2` | 1,521 ok, exit 0 | 22:09-22:40 |
| Home's waiting rows (extra) | the same with `--screens 'start-home*'` | 234 ok, exit 0 | 22:40-22:45 |
| Client English diff | `node e2e/run.mjs english --base 215aca9 --id m4a --app client --workers 2` | one run, all 1,956 screens the same with `m4a.json`, exit 0 | 22:45-00:06 |
| Coach English diff | the same with `--app coach` | **exit 1**: 2,375 of 2,376 the same, one difference (below) | 00:06-02:00 |
| The coach screen that differed | the same with `--screens social-comments`, three times | 3 of 3 widths the same each time | 02:00-02:01 |

**The coach difference.** `social-comments` at 1280 px: the base's recording had a loading spinner (`progressbar`) where
this build's had the reel's "Turn sound on" button. The base recording was taken before the reel was ready, the case
M4b's "a recording that is not ready" is about. M4a changes nothing on that screen, and it passed in the three reruns.
There is no single coach run with exit 0.

Both builds draw real screens (screenshots looked at), so this is not the two-blank-builds case.

## 3. English changes

`docs/worldwide/english-changes/m4a.json`: 7 entries, all `change`. Four with screen "" give the four messages' text
before and after. Three are for the one harness screen that changes, `booking-plan-12-hour`: "10:00 am–11:00 am" is
"10:00 – 11:00 am" again (the visible title, the title in the accessibility tree, the spoken line). On a 24-hour clock,
English is the same.

Home's two messages change the same way on a 12-hour clock. No harness state shows them there; `home-answer.test.ts`
does.

## 4. For the conductor

1. **Midnight on a 12-hour English clock still differs.** The spec asks for `fmt().timeRange`, which writes
   "10:00 pm – 12:00 am"; the session rows call `timeRange()` of `lib/format.ts`, which writes "10:00 pm – midnight". So a
   waiting time that starts or ends at midnight reads differently from the rows under it. This was so before M4a, and it
   is the freeze question of TRAINS.md:740 (`{x, time, short}` at midnight), now for ranges too.
2. **`i18n/tools/lib/prune.mjs:44`** (not M4a's): `METHODS` needs `'timeRange'` before any server message uses the
   argument. Without it the functions' packs could lose the interval patterns without an error. No server message uses it.
3. **`i18n/tools/lib/shape.mjs`** (not M4a's): a translation that swaps the ends, `{to, timeRange, from}`, passes the
   checks. Worth an error before Train 5.
4. **DESIGN.md** does not know the argument: 1.3 (the table and the compiled forms, `[8, start, end]`), 1.5 (its type) and
   1.7, which says times are not wrapped; a range now is, in right-to-left languages.
5. **`calendar.tsx`, a few lines below the changed one**: the label's `{year}` is still `last.getFullYear()`, on the
   phone's clock. It matters only if a format zone is ever set, and was outside the line given.
6. **Commit trailers** carry this session's own attribution line (rule 11), not the one in the task text.

## 5. Left

Nothing of the spec.
