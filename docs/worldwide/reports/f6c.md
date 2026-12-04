# F6c. Right-to-left: client files: report

- Branch: `worldwide-f6c`, from wave 0.3 base `f2dc71d3d7dc8f599db38077649a2dff05d28dc1`.
- Handover commit (the checks below passed on it): `b4f7fca2c2d21c23959522dcdcfded67c87c66ab`.
- Commits: `e980273` (a merge of F6a's handover `27bdd6a`: `dir.tsx`, its tests and `e2e/suites/rtl.mjs`, which F6c
  builds on; "For the conductor"), `58b5a6e` (the owned client files), `b4f7fca` (`e2e/suites/rtl-client.mjs`).
- Date: 3 December 2026. Node 22.23.4. The machine has 4 CPUs, shared with other packages; every run used at most 2
  workers.
- English changes: none. No text, catalogue or English literal changed, so there is no
  `docs/worldwide/english-changes/f6c.json`; `english --base` finds every screen the same as the base in text,
  accessibility tree and pixels (section "Checks").

## What changed

All in `apps/client`; nothing here is a twin of a coach file. Logical keys (`start`/`end`, `marginStart`, `paddingEnd`,
`borderStartWidth` ...) replace the physical ones everywhere in the owned files, so the screens mirror in a
right-to-left language on the web (under `DirectionRoot`'s `dir`) and on phones (Yoga), and `npx expo lint` reports no
`voltrix/no-physical-sides` or `voltrix/no-static-fonts` warning in any of them.

**`src/app/(app)/_layout.tsx`.** The stack header's side containers pad with `paddingStart`/`paddingEnd`: React
Navigation's left container is the header's start, so the back button keeps its inset from the screen's edge on the
right in right to left. The back arrow itself is React Navigation's, flipped by it (`scaleX(-1)`) from the
`LocaleProvider` direction.

**`(tabs)/_layout.tsx`.**
- The bottom bar's slanted orange mark sits in an `LtrOnly` (filling the icon box, `start: 4` inside it): it is part
  of the Rising V, so it slants and sits the same in every language (DESIGN 5.4, "the tab indicator's slanted bar").
- The wide window's sidebar is React Navigation's `tabBarPosition: 'left'`, which is the row's start, so it moves to
  the right in right to left by itself. Its line faces the screens: `borderEndWidth`/`borderEndColor` (the right in
  English, the left in right to left). On the web the tab bar also draws its own `borderRightWidth` for a left
  sidebar whatever the direction; the bar's `borderColor: 'transparent'` keeps that one clear in right to left, and
  the Reels tab's dark bar no longer sets `borderColor` on the sidebar (its end colour always won in English). The
  brand at the top pads with `paddingStart`.

**`(tabs)/index.tsx` (Home).** The two chevrons (Book another session, the next session card) are `DirIcon`s. The
email row (the client's address with a Copy button) keeps the address in an `LtrOnly`: it is shown in two parts (before
and from the `@`) that wrap, and a right-to-left row would put the part from the `@` first; right to left the parts line
up at the end of their box, next to the mail icon on the start side. Its padding and the Copy button's `marginStart:
'auto'` are logical.

**`(tabs)/nutrition.tsx`, `(tabs)/plan.tsx`, `progress/index.tsx`, `(tabs)/reels.tsx`, `reel/[id].tsx`.** Logical
margins and paddings (the next-day button's edge, the "Back to today" and "See all check-ins" links' `marginStart:
-14`, the nutrition plan row's indent, the trash button's `marginEnd`), the plan note's quote bar on the start side (`borderStartWidth`), the
reels' scrims and headers `start: 0, end: 0` with the title padded on the start side. The reel screen's back chevron is
a `DirIcon` (F6a pointed it out).

**`stories/[author].tsx`.** The tap zones: `pageX` counts from the left on every platform, so the distance from the
start edge is `width - pageX` in right to left; the start third goes back and the rest goes on (DESIGN 5.5). The close
button sits at the end (`end`), the bottom row and the header use `start`/`end`/`paddingStart`, the likes pill
`marginEnd: 'auto'`. The fixed sheet (`StyleSheet.create` with `Fonts.textMedium`, `:414,477,515` in the plan) is now
`themed()`, so its fonts follow the language's script (DESIGN 6.2).

**`workouts/[id].tsx`, `workouts/live.tsx`, `workouts/log/[id].tsx`.** The trainer's note quotes have their bar on the
start side; the exercise rows' paddings and the thumbnail's gap are logical; the log's set number aligns to
`align('end')` (it was `textAlign: 'right'`).

**`src/app/(auth)/index.tsx` and `components/auth-page.tsx`.** The logo is in an `LtrOnly` with `marginStart: -12`, as
F6a did in the terms gate (DESIGN 5.4 names "the logos placed with `marginLeft: -12`"); the welcome screen's faint V
watermark runs off the end edge (`end: -180`, its frame `start`/`end`), its drawing kept by `v-mark.tsx`'s own
`LtrOnly`; the invite code is in an `LtrOnly` (DESIGN 5.4, "invite codes").

**`components/day-strip.tsx`** (the booking day strip; DESIGN 5.5 "Horizontal scroll offsets").
- Opening on the chosen day: the pill's `onLayout` x (from the left) becomes its distance from the track's start
  with `logicalStart`, and the strip scrolls there with `scrollToStart`, so the chosen day is in view with the day
  before it, in both directions and on Android, iOS and the web. Right to left it waits until the strip's, the
  content's and the track's widths are known (`onLayout`, `onContentSizeChange`).
- Loading near the end: `onScroll` reads `logicalScroll(e.nativeEvent)`, so "near the end" is near the logical end.
  Before, Android's right-to-left offset (largest at the start) would have read as "at the end" on the first scroll
  event and asked for the next fortnight at once.
- The fade sits at the end edge (`end: 0`), its gradient at 270deg in right to left and 90deg in left to right (the
  same picture as `to right` in English; angles, as F6a did in `chips.tsx`, so no new literal).

**`components/plan-video.tsx`.** The play triangle is in an `LtrOnly` (media controls do not flip, DESIGN 5.4), with its
optical nudge `marginStart: 2` inside it.

**`components/day-switcher.tsx`, `trainer-week.tsx`.** The day switcher's arrows and the week's "Book" chevron are
`DirIcon`s; the week's earlier/next buttons were already `IconButton`s, which draw through `DirIcon` (F6a).

**`components/elapsed-clock.tsx`, `exercise-card.tsx`, `today-card.tsx`, `waiting-sheet.tsx`.** Logical margins and
paddings (the clock at the header's end, the info button's `marginEnd`, the best-set indent, the set buttons'
`marginStart: -14`, the today rows' paddings) and the waiting sheet's note quote bar on the start side.

**`e2e/suites/rtl-client.mjs`** (new). Each case opens a client screen state in `en` and in each right-to-left
`--locale` (`ar-XB` when none is given; left-to-right locales passed by the gate are skipped with a line in the log),
at 360, 390 and 1280 px (or `--width`), two workers by default, `--screens` to pick cases, `--verbose` to print what
each check read. It runs only for the client (`--app coach` alone logs that and passes). It uses F6a's helpers from
`suites/rtl.mjs`:
- **mirror** over the whole page (`body`) for the screens whose files are F6c's: an element at x with width w in `en`
  sits at W − x − w (±2 px) in `ar-XB`, with its transform mirrored; inside `LtrOnly` it sits where it does in `en`
  (the logo, the V watermark's bars, the tab bar's mark, the email, the invite code, the play button). For the
  trainer's week and the day strip, whose screens are other packages', only that component is the scope;
- **chevrons** on the whole page (or the component): no `chevron-forward` outside `LtrOnly`, except where `en` draws a
  back chevron;
- **segmented** on the Plan tab (Workouts, Sessions) and **chart** on Progress;
and its own:
- **sides**: every box whose left and right borders differ (the quote bars, the wide sidebar's line, the stat strip's dividers)
  draws on the other side in `ar-XB` with the same width and colour (the same side inside `LtrOnly`); a transparent
  border counts as none;
- **story-taps**: with the story's photo timer running, a tap in the start third (a sixth of the width in) goes back (the bar starts
  again) and a tap on the end side goes on (Thandi's one story is her last, so the viewer closes): left then right in `en`, right
  then left in `ar-XB`, and each side does in `ar-XB` what the other side does in `en`;
- **day-strip**: counted from the fake's requests, the strip asks for open times once when it first draws (the first
  fortnight) in `ar-XB` as in `en` (the test the plan asks for), opens with the chosen day in view, scrolled the same
  distance from its start edge as in `en` (negative offsets in `ar-XB`), shows its fade at the end edge, and, scrolled to
  its logical end, asks for the next fortnight (`p_from` 30 November) and drops the fade. Two cases: the first day with
  times (Tuesday 17 November, no scroll) and a link's `day=2026-11-27` (scrolled 503 px at 360 px). On a wide window
  the strip shows every day and the booking page loads every fortnight at once by design; there it checks three
  requests, the same as `en`.
- **ltr text** and **back-arrow**, two readings of the mirror check: react-native-web gives every outer `Text`
  `dir="auto"`, so a text whose first strong letter is Latin (an English sentence no catalogue has yet, a trainer's
  name) is a left-to-right paragraph in `ar-XB` too; the runs inside it (the "Create an account" link inside "New
  here? Create an account", the verified mark after "Thandi") keep their order and are compared with `en` inside that
  `Text`, while the `Text` itself is mirrored. The header's back arrow is a picture React Navigation flips
  (`scaleX(-1)`) in right to left; the check requires that flip in `ar-XB` and none in `en`, and the mirror check places
  it.
Cases: welcome, invite link (`/i/K7QM2XJ9`), sign-in, Home, Plan (workouts), Plan (sessions, with a waiting request),
the waiting sheet, Nutrition, Reels, Progress, a reel, stories (held still), story taps, a workout, the live workout, a
workout log, the trainer's week (`/trainers/<Thandi>` as Kagiso) and the two day-strip cases: 19 cases, 57 jobs. The
waiting request is an inline fixture in the suite (prefix `f6c0`, a pending request with a note, which no base fixture
has), given to the plan state through `fixtures`, which `loadFixtures` takes as objects; no screens or fixtures file
changed.

The suite was shown to catch what it checks: with the day strip reading Android's offsets on the web
(`logicalScroll(..., { os: 'android' })`), it failed `day-strip-chosen` in `ar-XB` with five failures (three requests at
first draw, no fade, no request at the end); with the waiting sheet's quote bar on `borderLeftWidth` and the story tap
zones read from the left in every language, it failed with four (the bar on the left in `ar-XB`; a right tap going on).
With the files put back it passes.

## Readings where the plan left room

- **The sidebar's line is on its end side.** DESIGN 5.5's table says the sidebar is "on the right in RTL, border on its
  start side". The line in English is on the sidebar's right, against the screens, which is its end side; mirrored it
  is on its left, still the end side (its start side in right to left is the window's edge). F6c draws it on the end
  side ("For the conductor").
- **Logos stay where they are in English.** DESIGN 5.4 wraps "the logos placed with `marginLeft: -12`" in `LtrOnly`, so
  the welcome and sign-in logos stay on the left with their clear-space offset, as F6a did in the terms gate and F6b in
  coach. The sidebar's wordmark is an image placed by the sidebar's start padding, so it moves with the sidebar and is
  not wrapped (an image never flips).
- **The email address on Home is left to right** (in `LtrOnly`), like the phone numbers and invite codes of DESIGN 5.4:
  its two parts would otherwise swap places in a right-to-left row.
- **The stepper-like controls flip with the row**: the day switcher's back/forward arrows and the week's earlier/next
  buttons point the reading way (DESIGN 5.5's chevrons), and their places mirror.
- **Story taps**: "the start third goes back" (DESIGN 5.5) is read as the third nearest the start edge; the rest goes on,
  as the left third and the rest do in English.
- **Untranslated English stays left to right inside its box.** As F6a noted, texts that are still English literals (and
  people's Latin names) render as left-to-right paragraphs in `ar-XB` until Train 1 makes them keys. The suite mirrors
  their boxes and compares what is inside them as `en` does; it does not ask a Latin sentence to reorder.

## Checks

In this worktree, with `npm ci` already run in `apps/coach`, `apps/client`, `site`, `i18n` and `e2e`. All runs on the
handover commit's files (the planted-fault runs on a copy with the faults, put back after). Times are wall-clock (4
CPUs, shared with other packages, two of which ran `english --base` at the same time).

| Check | Command | Result | Time |
| --- | --- | --- | --- |
| Voltrix types | `npx tsc --noEmit` (apps/client) | pass | 7 s |
| Voltrix lint | `npx expo lint` (apps/client) | pass: 0 errors; no `voltrix/no-physical-sides` or `voltrix/no-static-fonts` warning in an owned file (the side warnings left are in the files listed under "For the conductor") | 7 s |
| Voltrix unit tests | `npm test` (apps/client) | pass: 61 of 61 (7 of them `dir-scroll.test.ts`) | 1 s |
| Voltrix Coach types, lint, unit tests | `npx tsc --noEmit`, `npx expo lint`, `npm test` (apps/coach) | pass (no coach file changed; run because the branch carries F6a's twins): 0 errors, 61 of 61 | 9 s, 2 s, 1 s (in the gate) |
| Twins | `node i18n/tools/check.mjs --twins` | pass: 143 listed, 0 differ | under 1 s |
| Literals | `node i18n/tools/literals.mjs --check` | pass: no count above the baseline (`no-physical-sides` 83, `no-static-fonts` 2 over both apps) | 2 s |
| Right to left, client | `node e2e/run.mjs suite rtl-client --app client` | pass: 57 jobs (19 cases at 360, 390 and 1280 px), `en` against `ar-XB` | 1 min 24 s |
| Right to left, shared | `node e2e/run.mjs suite rtl --app client` | pass: 36 jobs (F6a's 12 client cases) | 49 s |
| Right to left, planted faults | `node e2e/run.mjs suite rtl-client --app client --width 360 --screens 'day-strip*'` and `--screens 'story-taps,waiting-sheet'`, with the faults of section "What changed" planted | fail as expected: 5 and 4 failures naming each fault; the files were put back | not timed (a client build each) |
| English | `node e2e/run.mjs english --base f2dc71d3d7dc8f599db38077649a2dff05d28dc1 --id f6c` | pass: 369 screens (201 coach, 168 client) the same as the base in text, accessibility tree and pixels (`e2e/out/english-base/report.html`: "369 screens, 0 with failures") | 14 min, with both base builds |
| Gate | `node scripts/worldwide-gate.mjs --workers 2` | pass, all five steps; `suite rtl-client --locale en --locale en-XA --locale ar-XB` ok in 1 min 23 s (both apps asked; it checks the client, en-XA skipped as left to right), `suite rtl` in 1 min 39 s, `suite language` in 2 min 54 s; the three `build.mjs` targets not run until W1, as the gate allows without `--strict` | 9 min 36 s |

The first full `suite rtl-client` run failed one job (`stories` at 360: `clock.pauseAt` "Cannot fast-forward to the past",
the page's clock having passed the moment the suite asked to stop at); the suite now asks for a moment 250 ms ahead
and reads the time again if it has passed, and every run since, the gate's among them, passed. The English result is
read from this checkout's `e2e/out/english-base/report.html`, which only that run writes (`english` fails exactly
when a screen has a failure there): its console log went to a scratch file another package's run wrote to at the same
time.

## Left

- **Phones.** The e2e checks run on the web. The native side (Yoga's `start`/`end`, `LtrOnly`'s `direction: 'ltr'`,
  Android's scroll offsets in the day strip) rests on `dir.tsx`'s unit tests and React Native's sources, not on a
  device; iOS's offsets wait for the phone check of DESIGN Appendix B item 5, as F6a said.
- **Fixed widths with words in them** that DESIGN 6.4 lists in client files (the trainer's week time column, the email
  row's `fitFont` factor) are K3's and K1's to size for other languages (PLAN K3 owns `trainer-week.tsx`'s words, K1
  "the Home email fit ... uses the script factor"), not right-to-left fixes; they are unchanged.
- **Quotes without a fixture.** The plan's and the workout's trainer notes have no note in the base fixtures, so the
  `sides` check sees the quote bar of the workout log and of the waiting sheet (and the sidebar's line and the stat
  strip's dividers); the other quotes are the same three style keys.
- **The tab bar labels and other English literals** in the owned files are Train 1's keys (the K packages); the 563
  `no-literal-text`, 29 `no-plural-ternary` and 24 `no-concat-text` warnings in them are unchanged and the literal
  counts did not rise.
- Nothing else of the spec is left.

## For the conductor

- **F6c contains F6a's handover.** F6c's files use `src/components/dir.tsx` and its suite imports `e2e/suites/rtl.mjs`,
  both F6a's and absent from the wave base, so `worldwide-f6c` merges F6a's handover `27bdd6a` (commit `e980273`), as
  F6b does. `git diff --name-only f2dc71d..worldwide-f6c` therefore lists F6a's files too; merging F6a first leaves only
  F6c's: the 22 client files and `e2e/suites/rtl-client.mjs`.
- **DESIGN 5.5's "border on its start side"** for the wide sidebar reads as the side against the screens, which is the
  sidebar's end side in both directions; F6c draws the line there (section "Readings").
- **The web tab bar draws `borderRightWidth` for a left sidebar in every direction** (React Navigation's
  `BottomTabBar`), and react-native-web 0.21 lets a physical key in the merged style win over a logical one; F6c clears
  that line with `borderColor: 'transparent'` and draws its own on the end side. If the coach sidebar (F6b) does it the
  same way, both apps agree.
- **Side warnings left in files no F6 package owns** (client `npx expo lint`): `src/app/(app)/trainers/[id].tsx:610-611`,
  `app-lock.tsx:90-91`, `barcode-scanner.tsx:335-336,352-353`, `hold-screen.tsx:258-259`, `sheet.tsx:118-119`,
  `toast.tsx:176-183`, as F6a listed.
- **react-native-web's `dir="auto"` on every outer `Text`** makes Latin names and English literals left-to-right
  paragraphs in a right-to-left page (the verified mark after "Thandi" sits on the name's right in `ar-XB`). That is the
  browser's bidi, right for a Latin name; once Train 1's keys give `ar-XB` pseudo-Arabic text, the sentence-level runs
  mirror by themselves. `rtl-client` reads such runs inside their `Text` (section "What changed").
- **`e2e/fake/schema.json` was older than the migrations** in this worktree, so the first `run.mjs` call ran
  `e2e/tools/schema.mjs` and rewrote it (git-ignored; no tracked file changed).
