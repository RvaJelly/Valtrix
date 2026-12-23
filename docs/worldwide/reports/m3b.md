# M3b. Train 3 merge follow-ups, client app fixes: report

- **Package.** M3b (docs/worldwide/PLAN.md "#### M3b." under "## Train 3.", "Rules for every package"; `TRAINS.md` as
  of 6f40aa1, the Train 3 sections and "Sent to M3a and M3b").
- **Branch.** `worldwide-m3b`, from `worldwide-merge-3` at `6f40aa129dcd2e360e8da84ef08ebb45efc55d77`. Built across one
  container restart (03:17 UTC, 23 December 2026). Commits: `448a503` (the code), `b94c60d`, `49d9192`, `50c7342`
  (`m3b.json`), `18043f1` (the waiting row's lines). This report is committed alone after them. Nothing force-pushed.
- **Handover commit.** `18043f126991ac75cd6f61f68506cc1cf213bb14`.
- **Files.** All on M3b's Owns list; no `e2e/`, `src/i18n/**`, `lib/zones.ts`, `lib/sessions.ts` or K5 file.
  `apps/client/tests/booking-keys.test.ts` named no `answerLine`, so it did not change.

## 1. What changed

1. **One copy of the answer notice (option B).** `answerLine()` is gone from client `lib/book-times.ts`, with
   `client.booking.answer.time`, `.timeWords` and `.training` and their three `k3.json` entries. K1's `answerText()`
   stays and takes its year from `yearOf()`.
2. **Home.** `client.home.next.spoken` takes `{day}` as a code (today, tomorrow, later), `{start}` as a date and
   `{from}`, `{to}` as times. `client.home.waiting.when` takes its range the same way: the bullet names only its year
   select, but the package's goal says that no Home sentence takes a separator as text.
3. **"This year" in the format zone.** `sameYear(at, now, zone?)` in both apps' `lib/format.ts` compares the years of
   `zonedParts()` in `formatPrefs().timeZone`, the zone `fmt(now).date` uses, else the phone's clock. `shortDate`,
   `yearOf`, the answer notice, Home's waiting rows and Plan's waiting row use it. Nothing sets a format zone on the
   phones today, so nothing changes on screen.
4. **Plan's waiting row.** The title is one message, `client.workouts.plan.request.title`. `<nowrap>` marks the day and
   the times, and `wholeParts()` in `plan.tsx` turns it into no-break spaces and word joiners, because ListRow's title
   must be a string. `client.workouts.plan.request.spoken` takes the times as arguments too. The title now takes as many
   lines as it needs (`titleLines={0}`, was 2): the first `en-XA` sweep found it clipped at 360 and 390 px in
   `workouts-sessions` and `workouts-sessions-past`.
5. **The web "Go back".** The client has the coach's `webBack()`, with `client.home.frame.backSpoken`.
6. **Test.** `apps/client/tests/home-answer.test.ts`, 8 tests: New Year in a zone east and west of the phone, no zone, an
   unknown zone, the year select against the date formatter in six phone zones, and the new messages' English.

## 2. Checks

All times are UTC, 23 December 2026. The gate, the sweeps and the coach English diff ran on the
handover commit; the rows marked (a) ran before `18043f1`, whose only code change is one prop and a comment in client
`plan.tsx`.

| Check | Command | Result | Time |
| --- | --- | --- | --- |
| Gate | `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, exit 0, all 39 checks ok in 20 min 06 s | 10:02-10:23 |
| Both apps (also in the gate) | `npm run i18n`, `npx tsc --noEmit`, `npx expo lint --no-cache`, `npm test` | client 2,118 keys, `tsc` clean, 0 lint errors, 340 tests pass; coach 3,031 keys, clean, 0 errors, 406 tests pass (a) | 03:23-03:27 |
| Twins | `cmp` on the two `lib/format.ts`; `node i18n/tools/check.mjs --twins` | identical; 153 listed, 0 differ | 10:23; in the gate |
| Catalogues | `node i18n/tools/check.mjs`; `node i18n/tools/literals.mjs --check` | 4,304 messages, 0 errors, 0 warnings; no count above the baseline | in the gate |
| Provenance | `node i18n/tools/provenance.mjs --base 6f40aa1 --files <M3b's app files and catalogues> --changes docs/worldwide/english-changes/m3b.json` | 5 texts, all 5 listed, 0 neither | 10:23 |
| Client sweep, en, en-XA, ar-XB | `node e2e/run.mjs sweep --app client --screens 'start*,home*'` | 477 ok | 04:42-04:53 |
| | `--screens 'workout*,plan*'` | 540 ok | 04:53-05:06 |
| | `--screens 'booking*,book,sessions,trainer*'` | 990 ok | 05:06-05:28 |
| | `--screens 'food*,nutrition*,notify-food*'` | 468 ok | 05:28-05:39 |
| Coach sweep, en, en-XA, ar-XB | `node e2e/run.mjs sweep --app coach --screens 'notify-client-food*,records*,calendar*,earnings*,money*,owner*,chat*'` | 3,033 ok | 08:46-10:02 |
| Client English diff | `node e2e/run.mjs english --id m3b --base 6f40aa1 --app client` | every one of the 1,770 screens passes, in parts (below) | 02:17-06:07 |
| Coach English diff | `node e2e/run.mjs english --id m3b --base 6f40aa1 --app coach` | every one of the 2,376 screens passes, in parts; two states flake (below) | 06:40-08:46 |

**The client English diff was not one run.** The first (02:17, cut off by the restart; the same build hash, d4d4b5f2159d5700) had 1,015
screens the same (a).
The second (03:27) ran all three widths of every state that had not passed or not run, 252 states: 635 the same, the
rest this package's own changes, now listed in `m3b.json`, and `workout-live` at 360 px. Those states ran again until
all passed (04:08, 04:14) (a). After `18043f1`, `--screens 'workouts*,booking*,plan*,sessions*,book,home*,start-home*'`
ran again: 576 of 576 the same (05:39-06:07). The other client screens were not run again after `18043f1`: none of
them had shown a waiting row.

**`workout-live`**: the clock read one second apart ("00:19", "00:18") in some runs, in both directions; it is K2's live
state. It passed at 04:14 at every width, and in four runs of this build against itself.

**The coach English diff was cut by the two-hour limit** on background commands after 2,326 same; the last 16 states and
the two that differed ran again (08:43): 52 of 54 the same. The two are pixels only, and flaky:
`calendar-book-blocked` (360 or 390 px, 4,106 to 4,362 pixels) and `money-sell-moves` (390 px, 894 pixels, on the
conductor's list of flakes). In four runs of this build against itself each differed twice; in three more against the
base, one run had both the same at every width. Neither is listed in `m3b.json`.

**A coach run was thrown away.** The first (06:07) reported every screen the same, but both builds were crashing on a
blank page: the shared install has a stray link, `apps/coach/node_modules/node_modules`, and copying it in brought React
into the bundle twice. No result here comes from that run. See item 6 of section 4.

## 3. English changes

`docs/worldwide/english-changes/m3b.json`: 56 entries, 5 with screen "" (3 `change`, 2 `assembled`)
and 51 `change` entries on 40 client screens. No coach screen changes.

- In region ZA (24-hour) the visible words are the same. The isolation marks around the times (and, in the next
  session's spoken line, around the day) are gone, as are the word joiners in Plan's spoken line.
- The next session's spoken line says "today" and "tomorrow" in lower case inside the sentence (was "Today",
  "Tomorrow").
- **A visible change on a 12-hour clock**: Plan's and Home's waiting rows read "10:00 am–11:00 am" where `timeRange()`
  wrote "10:00 – 11:00 am", and "12:00 am" where it wrote "midnight". This follows from the message the spec gives
  (`{from, time, short}–{to, time, short}`).

## 4. For the conductor

1. On a 12-hour clock the session rows under Plan's waiting row still use `timeRange()` ("10:00 – 11:00 am"), so two
   shapes stand on one page (state `booking-plan-12-hour`). The message contract has no time-range argument; one in the
   core would bring CLDR's interval back into these four messages. Not M3b's to add.
2. In `ar-XB`, bare times inside a message follow the right-to-left line, so Plan's waiting row draws 08:00–09:00 with
   the start on the right, while the session rows under it, which are only a time range, draw the start on the left.
   Plan's row had the same characters before; Home's waiting rows had an isolated range until now. The range argument
   of item 1 could settle this too.
3. `client.workouts.plan.request.title` is `assembled` with screen ""; M3a's no-name waiting row state may need screen
   entries at pass 2, as the spec says: "⁨10:00⁠–⁠11:00⁩" becomes "10:00–11:00" in the spoken line.
4. `workout-live`'s clock (K2's live state) can differ by one second between two recordings on a busy machine; see
   section 2. No entry lists it.
5. The coach's `(tabs)/calendar.tsx:193` and `lib/paid.ts:116` can now use `sameYear()`.
6. **The English diff passes two blank builds.** When both builds crash at start, every screen compares the same (the
   thrown-away run above); only the slow pace, about 25 s a screen, showed it. `english --base` could fail a state that
   is blank on both sides and not listed `blank`. The sweep does catch it ("not ready", a page error). The stray
   `node_modules/node_modules` links are in the shared `/home/claude/valtrix` installs of `apps/coach`, `site`, `i18n`
   and `e2e`; I left them there. A coach diff made from a `cp -a` or `cp -al` copy of that install needs a look.
7. An English run killed at the limit leaves its base worktree registered, and the next run stops with a git error until
   `e2e/.cache/base/<sha>` is deleted and `git worktree prune` has run.

## 5. Left

Nothing of the spec. Not run: the English diff of each app as one uninterrupted run, for the reasons in section 2.
