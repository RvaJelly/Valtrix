# F6b. Right-to-left: coach files: report

- Branch: `worldwide-f6b`, from wave 0.3 base `f2dc71d3d7dc8f599db38077649a2dff05d28dc1`.
- Handover commit (the checks below passed on it): `28278517e40ee8e51fe6b630748ed370db295089`.
- Commits: `69cb31f` (merge of F6a's handover `27bdd6a`, which F6b builds on: `dir.tsx` and the helpers of
  `e2e/suites/rtl.mjs`), `b53ddf6` (logical keys in the owned files, the signed-out logos in `LtrOnly`), `92db489`
  (takes out an `apps/coach/node_modules` link `b53ddf6` committed by mistake), `24e856a` (sidebar line, tab bar mark,
  story taps, row actions, time chips, direct chevrons), `4807e03` (the time row's first scroll right to left),
  `2827851` (`e2e/suites/rtl-coach.mjs`).
- Date: 3 December 2026. Node 22.23.4. The machine has 4 CPUs, shared with another package; every run used at most 2
  workers.
- English changes: none. No text, catalogue or English literal changed, so there is no
  `docs/worldwide/english-changes/f6b.json`; `english --base` finds every screen the same as the base in text,
  accessibility tree and pixels (section "Checks").

## What changed

Apart from the suite, all in `apps/coach`; no client file and no file outside F6b's list changed (apart from the merge
of F6a).

**Logical keys** (`voltrix/no-physical-sides` now reports nothing in an owned file):
- `(app)/_layout.tsx`: the headers' inset is `paddingStart` on the start container and `paddingEnd` on the end one.
- `(tabs)/programs.tsx` (a workout row's menu button `end`), `(tabs)/reels.tsx` (the top scrim and the header
  `start`/`end`, `paddingStart`/`paddingEnd`), `clients/[id]/index.tsx`, `exercises/index.tsx`, `programs/[id].tsx`
  (`marginEnd`, and `end` for a row's menu button), `workouts/[id].tsx`, `header-button.tsx` (`marginEnd`),
  `client-plan.tsx` (the card actions' `marginEnd`, a row's menu button `end`), `reel/[id].tsx` (the header
  `start`/`end`), `templates/[slug].tsx` (`marginStart`,
  `paddingEnd`), `client-nutrition.tsx` (`marginStart: -Spacing.three`), `client-overview.tsx` (the money row's
  loading line), `needs-you-row.tsx` and `row-action.tsx` (the row's own button over the row's end, `end`),
  `session-row.tsx` and `visibility.tsx` (`paddingStart`/`paddingEnd`).

**The signed-out screens.** `(auth)/index.tsx` and `components/auth-page.tsx` wrap the logo in `LtrOnly` with
`marginStart: -12` inside it, so it stays where it is in English (DESIGN 5.4, "the logos placed with
`marginLeft: -12`"), as F6a's terms gate does; the welcome screen's watermark V runs off the end edge
(`end: -180`).

**The tab bar, `(tabs)/_layout.tsx`.**
- The open tab's slanted bar is drawn in an `LtrOnly` filling the icon (`start: 4` inside it), so it sits and slants
  as in English in every language (DESIGN 5.4).
- The sidebar of a wide window is on the start side (the right in right to left: the navigator's row flips), with
  its line on its end side, against the screens. React Navigation's tab bar gives a `left` sidebar a hairline
  `borderRightWidth` of its own, which on the web stays on the right in every direction, so the bar sets
  `borderColor: 'transparent'` and draws its own `borderEndWidth`/`borderEndColor`; the Reels tab's dark bar sets its
  border colour only on the bottom bar, so it does not paint that fixed line back. The sidebar's logo is placed with
  `paddingStart`.

**Stories, `stories/[author].tsx`.** A tap on the start third goes back and a tap on the rest goes on: `pageX` counts
from the left on every platform, so it is turned into a distance from the start edge right to left. The close
button is at the end (`end`); the fixed sheet (`:402,465,503` before) is now built by `themed()`, so its fonts follow
the language (DESIGN 6.2), and its overlays use `start`/`end`, `paddingStart` and `marginEnd: 'auto'`.

**Rows with their own button, `row-action.tsx`.** `measureLayout` gives the gap's x from the row's left edge on every
platform; right to left the button is placed with `start` from the row's start edge (`logicalStart`, which needs the
row's width, kept from the row's `onLayout`), so it covers the gap in both directions; it stays hidden until placed.

**The session form, `session-form.tsx`.**
- The start times on a phone: the row runs from the start edge; its first scroll to the chosen (or the next
  sensible) time measures the chip with `logicalStart` and scrolls with `scrollToStart`, waiting right to left for the
  widths of the row and its content; the edges read with `logicalScroll`; the two fades are `fadeStart` (`start: 0`)
  and `fadeEnd` (`end: 0`), each darkening towards its own edge (`to left`/`to right` chosen by direction); the
  booked-time dot `end: 9`.
- react-native-web reads a view's `onLayout` when its size changes and calls it a moment later, so a layout callback
  can be one from an earlier render. Right to left that left the row at its start (the row's own `onLayout` arrived
  last, with the time to open at from the first render). The layout callbacks now call the latest `place()` through
  a ref; left to right the row opens exactly where it did.
- The repeat's Until value aligns `align('end')` (it was `'right'`).

**Chevrons drawn directly** are `DirIcon`s: the hero's `chevron-forward` on Home (`(tabs)/index.tsx`), the next
session's on a client's overview (`client-overview.tsx`) and the reel viewer's back chevron (`reel/[id].tsx`).

**No change needed** in `(tabs)/calendar.tsx`, `earnings.tsx` and `day-pick-sheet.tsx`: their chevrons are
`IconButton` icons, which F6a's `IconButton` draws through `DirIcon`, and their rows and the month grid are flex rows,
which follow the direction. No owned file had a `StyleSheet.create` sheet with `Fonts` other than the story viewer's.

**`e2e/suites/rtl-coach.mjs`** (new). Each case opens a coach screen state in `en` and in each right-to-left
`--locale` (`ar-XB` when none is given; left-to-right locales passed by the gate are skipped with a line in the log),
at 360, 390 and 1280 px (or `--width`, and only the widths a case names), and checks, with F6a's helpers from
`rtl.mjs`:
- **mirror** and **ltr-only** over the whole page for most cases (DESIGN 12.1: x and w in `en`, W − x − w ±2 px in
  `ar-XB`; unchanged inside `LtrOnly`), and **chevrons** over the whole page;
- **sidebar** (1280 px): the tab sidebar on the start side, its line on its end side and none on the window's edge;
- **tab mark** (360 and 390 px): exactly one `LtrOnly` showing in the bottom bar, the open tab's slanted mark, with the
  same skew as in `en`;
- **story taps**: the page clock is stopped once the story's bar has filled a little; a tap on the start third
  plays the story again from the start (the bar falls, the viewer stays), a tap on the end side goes on past the last
  story and closes the viewer;
- **time chips** (360 and 390 px): the row opened away from its start, at the same distance from its start edge as in
  `en`, a time in view, a fade at each edge with more, each darkening towards its edge, and the end fade gone once the
  row is scrolled to its end;
- **align**: the Until value is aligned right in `en` and left in `ar-XB`;
- **back arrow**: the stack header's back arrow (React Navigation's picture, not a glyph) is drawn mirrored
  (scaleX −1) right to left and as is in `en`.
Two things are left out of the mirror check, as the screen's direction does not lay them out: the runs of a text
(nested `Text`, drawn inline; their order is the text's own, which `dir="auto"` takes from its first strong letter, so
English words keep English order in `ar-XB` until Train 1 makes them keys), and the back arrow's transform, checked
as above. Cases (27): welcome, sign-in, Home, the tab bar, the sidebar, Calendar, Clients, Programs and its Workouts
segment, Reels, a client (overview and plan), Exercises, a program, a template, a workout, Earnings, a reel, stories,
the needs-you, owed and requests lists, a session, the new-session form, its time row, its Until row and the day
sheet it opens.

The suite was shown to catch what it checks: with seven faults planted at once (the story tap computed from the left,
the tab mark out of its `LtrOnly`, the sidebar's transparent border removed, the time row's fades darkening by side
not direction, the Until value at `'right'`, `needs-you-row.tsx`'s button at `right:`, Home's hero chevron a raw
`Ionicons`), `suite rtl-coach --screens 'home,tab-bar,sidebar,stories,needs-you,time-chips,until'` failed with 40
failures naming every fault; with the files put back (`git checkout`) the whole suite passes.

## Readings where the plan left room

- **Logos and marks.** As F6a: the logos DESIGN 5.4 names with `marginLeft: -12` stay where they are in English, in
  an `LtrOnly`; the welcome watermark is placed from the end edge. The sidebar's logo is a picture that never flips and
  is not one of those, so it is placed from the sidebar's start like the tabs under it.
- **The tab indicator** keeps its place over the icon as well as its slant (the whole bar is in the `LtrOnly`).
- **Story taps.** "The left third goes back" is read as the start third: the right third in right to left, where the
  stories run from the right.
- **Only forward and back icons mirror**, the chevrons and arrows `tooling.md` appendix B lists, through `DirIcon`.
  The other icons of the owned files (the restore button's `arrow-undo-outline`, `repeat-outline`, `arrow-up` and
  `arrow-down` for reordering, close and the rest) are drawn as they are, as F6a's `mirrorIcon` has it ("For the
  conductor" on undo).
- **Where the time row opens** is a distance from its start edge, the same in both directions (the time before the
  chosen one in view, a gutter from the edge).
- **Text inside a box** (alignment of English literals, nested runs) is not mirrored in `ar-XB` until the text is
  translated; the suite compares boxes, as F6a's does.

## Checks

In this worktree, with `npm ci` already run in `apps/coach`, `apps/client`, `site`, `i18n` and `e2e`. Times are
wall-clock (4 CPUs, shared with another package at the same time).

| Check | Command | Result | Time |
| --- | --- | --- | --- |
| Voltrix Coach types | `npx tsc --noEmit` (apps/coach) | pass | 10 s |
| Voltrix Coach lint | `npx expo lint` (apps/coach) | pass: 0 errors; no `voltrix/no-physical-sides` or `voltrix/no-static-fonts` warning in an owned file | 31 s |
| Voltrix Coach unit tests | `npm test` (apps/coach) | pass: 61 of 61 | 2 s |
| Literals | `node i18n/tools/literals.mjs --check` | pass: no count above the baseline (`no-physical-sides` 97, `no-static-fonts` 2) | 2 s |
| Twins | `node i18n/tools/check.mjs --twins` | pass: 143 listed, 0 differ (`dir.tsx` not listed, as F6a reported) | under 1 s |
| Right to left (F6a's) | `node e2e/run.mjs suite rtl` | pass: both apps, 72 jobs at 360, 390 and 1280 px | 2 min 35 s |
| Right to left (coach) | `node e2e/run.mjs suite rtl-coach --app coach --workers 2` | pass: 27 cases, 77 jobs at 360, 390 and 1280 px, `en` against `ar-XB` | 1 min 46 s |
| Right to left (coach), planted faults | `node e2e/run.mjs suite rtl-coach --app coach --workers 2 --screens 'home,tab-bar,sidebar,stories,needs-you,time-chips,until'` with seven faults planted | fail as expected: 40 failures naming every fault; the files were put back | 1 min 11 s, with a build |
| English | `node e2e/run.mjs english --base f2dc71d3d7dc8f599db38077649a2dff05d28dc1 --workers 2` | pass: 369 screens (201 coach, 168 client) the same as the base in text, accessibility tree and pixels | 13 min 9 s, with this checkout's coach build |
| Gate | `node scripts/worldwide-gate.mjs --workers 2` | pass, all five steps; `suite rtl-coach --locale en --locale en-XA --locale ar-XB` ok in 1 min 43 s (en-XA skipped as left to right) and `suite rtl` in 1 min 36 s; the three `build.mjs` targets not run until W1, as the gate allows without `--strict` | 10 min 22 s |

Every check ran on the handover commit's files (the full `rtl-coach` run just before they were committed, unchanged;
the gate ran it again on the commit), except the planted-fault run. The first `english --base` run stopped before
comparing anything (`ENOENT` on this checkout's cached coach build, removed by the base build because the
planted-fault build was newer: "For the conductor"); after deleting the planted-fault build it ran in full and
passed, as above. The client app's types, lint and tests ran in the gate (F6b changes no client file).

## Left

- **Phones.** The e2e checks run on the web. On a phone the same code relies on Yoga's `start`/`end`, React
  Navigation's own mirroring of the tab row and the header, `LtrOnly`'s `direction: 'ltr'`, and F6a's scroll offsets
  for Android (iOS's wait for the phone check of DESIGN Appendix B item 5); the story taps use `pageX`, which counts
  from the left on both phone platforms too.
- **DESIGN 6.4's sizing** of the coach tab labels to the longest translated label (`(tabs)/_layout.tsx:114`) and the
  Home shortcuts (`(tabs)/index.tsx:1000`) waits for the labels to be catalogue keys (Train 1); `fitFont`'s width
  factor per script is in `ui.tsx`, not F6b's.
- F6c's client files and `rtl-client` are F6c's.
- Nothing else of the spec is left.

## For the conductor

- **Merge order.** F6b merges F6a's handover `27bdd6a` (`69cb31f`): merge F6a first, then F6b. F6b's own changes are
  `git diff 27bdd6a HEAD` (24 files: 23 owned coach files and `e2e/suites/rtl-coach.mjs`).
- **React Navigation's sidebar line on the web.** With the fix above, right to left the library's own hairline
  (transparent now) still takes its width on the sidebar's right, the window's edge: one transparent device pixel,
  nothing drawn. Left as it is.
- **react-native-web calls `onLayout` handlers from an earlier render** (it reads the handler when the size changes and
  calls it after a `setTimeout`). Any component that reads props or state inside `onLayout` can act on stale values;
  `session-form.tsx` now calls through a ref. Worth a look wherever right to left made `onLayout` order matter (F6a's
  `chips.tsx` waits on the content width the same way and passed its suite).
- **`english --base` and the build cache** (F6a's note, seen again): a build made with temporary changes (here the
  planted faults) is newer than this checkout's build, so the base build evicted this checkout's and the first run
  stopped with `ENOENT`; deleting the temporary build and running again worked.
- **Undo in right to left.** Material's guidance mirrors undo and redo with the reading direction; Ionicons'
  `arrow-undo` and `arrow-redo` are each other's mirror image, so `mirrorIcon` in `dir.tsx` (F6a's) could swap them as
  it swaps forward and back, and the coach's "Restore client" button and tile would follow. Not done here: it is
  F6a's file and DESIGN 5 names only chevrons and arrows.
- **Side warnings in coach files no F6 package owns** (`npx expo lint`, 17 `voltrix/no-physical-sides`):
  `src/app/(app)/settings/booking.tsx` (1), `src/components/app-lock.tsx` (2), `barcode-scanner.tsx` (4),
  `client-progress.tsx` (2), `hold-screen.tsx` (2), `sheet.tsx` (2), `toast.tsx` (4), as F6a listed.
