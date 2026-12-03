# F6a. Right-to-left: identical files: report

- Branch: `worldwide-f6a`, from wave 0.3 base `f2dc71d3d7dc8f599db38077649a2dff05d28dc1`.
- Handover commit (the checks below passed on it): `27bdd6ae1b58a59ebc05a85a2b2ba2a76b2c5f87`.
- Commits: `b175c8a` (`dir.tsx` and its tests), `9968444` (the owned files), `a4a0d8a` (`e2e/suites/rtl.mjs` and three
  test ids), `27bdd6a` (one comment in the suite's header).
- Date: 3 December 2026. Node 22.23.4. The machine has 4 CPUs, shared with other packages; every run used at most 2
  workers.
- English changes: none. No text, catalogue or English literal changed, so there is no
  `docs/worldwide/english-changes/f6a.json`; `english --base` finds every screen the same as the base in text,
  accessibility tree and pixels (section "Checks").

## What changed

Every app file below is the same in both apps (`node i18n/tools/check.mjs --twins`: 143 listed, 0 differ).

**`src/components/dir.tsx` (new).** It imports `@/i18n/runtime` (`isRTL`), not `@/i18n`, so the language provider's
imports (provider, toast, `ui.tsx`, `dir.tsx`) have no cycle, and Node tests load it.
- `LtrOnly`: a View that lays out and draws left to right in every language: `direction: 'ltr'` on a phone; on the
  web `dir="ltr"` and `data-ltr-only` (react-native-web 0.21 resolves logical keys by the nearest `dir`, and the suites
  find the wrapped parts by the attribute). It also gives React Navigation inside it `direction="ltr"` (the owner
  centre's headers) and tells its children through a context.
- `useRTL()` and `useDirSign()`: the direction where a component is drawn (the app language's, never inside
  `LtrOnly`), and the sign of a move towards the end (1 or -1).
- `mirrorIcon(name, rtl)` and `DirIcon`: an Ionicons icon that points the way the language reads. `chevron-`,
  `arrow-` and `caret-` `forward` and `back` (with any suffix such as `-outline` or `-circle`) change places in right to
  left; every other icon (play, pause, close) is drawn as it is.
- `logicalScroll(metrics | x, contentWidth, viewWidth, how?)`: a horizontal ScrollView's offset as the distance of the
  view's start edge from the content's: `x` itself left to right on every platform; right to left on Android
  `content - view - x` (the start is at the largest offset), on the web `-x` (Chrome counts 0 at the start and negative
  after it). `scrollToStart(distance, contentWidth, viewWidth, how?)` is its inverse, the `x` to give `scrollTo`, kept
  between 0 and the room there is in right to left. `logicalStart(x, width, contentWidth, how?)` turns an `onLayout`
  x (always from the left) into a distance from the content's start edge. `how` (`{ os, rtl }`) defaults to the
  running platform and the app language; a list inside `LtrOnly` passes `{ rtl: false }`. No `-0` comes out.

**`src/components/ui.tsx`.**
- Logical keys: `Notice`'s stacked action (`marginStart`), grouped rows' corner radii (`borderTop/BottomStart/EndRadius`),
  `Divider`'s inset (`marginStart`), the text link's end (`marginEnd`), the input box's end and the search field's clear
  button (`paddingEnd`, `marginEnd`), the Segmented pill (`start: SEGMENT_INSET`), list rows (`paddingStart`,
  `paddingEnd`, leading `marginEnd`), the section action, the page actions (`marginEnd: -10`) and the stat strip's
  dividers (`borderStartWidth`, `borderStartColor`, the start radii).
- `DirIcon` for the chevrons of `ListRow` and `Section`, and for the icon of `Button`, `IconButton`, the field's
  leading icon, `IconTile`, `Shortcut` and `EmptyState`, so a `chevron-forward` or `arrow-back` passed to them points
  the reading way.
- Signed animations: the Segmented pill's `translateX` and the Toggle knob's are multiplied by `useDirSign()`;
  `ProgressBar` grows from `transformOrigin` `right` in right to left.
- Fonts: the loose body style was a module constant read from `Type` at start-up; it is now computed when drawn
  (`looseBody()`), so it follows `applyScript` (DESIGN 6.2). All of `ui.tsx`'s sheets were already `themed()`.

**`chips.tsx`.** The fade sits at the end edge (`end: 0`, its gradient at 270deg in right to left, 90deg left to
right); "at the end" is read with `logicalScroll`. The first scroll to the chosen chip waits for the content's width
in right to left, measures the chip with `logicalStart` and scrolls with `scrollToStart`, so the chosen chip lands
lined up with the page's text on Android, iOS and the web, in both directions.

**`line-chart.tsx`.** Every x is a distance from the start edge (`start` for the target dashes, the line segments and
the dots, the grid and the value-label column; `paddingStart` for the dates); each segment's angle is multiplied by
`useDirSign()`; the value labels align to `align('end')`, next to the plot. Time runs from the start edge: the oldest
point is on the right in right to left, and the value labels on the right too. Test id `line-chart` on the chart.

**`day-summary.tsx`.** The calorie ring: `start` keys, its two half-rings' `borderStartColor` and `borderEndColor`, and
its rotations multiplied by `useDirSign()`, so the ring fills clockwise from the top in left to right and the other
way in right to left. Test id `day-summary` on the ring and its macros.

**`email-code.tsx`.** The code boxes are an `LtrOnly` (they were `direction: 'ltr'`, which the web ignores); the hidden
input covers them with `start`/`end`; the links' `marginStart`/`marginEnd`.

**`v-mark.tsx`.** The Rising V's two bars sit in an inner `LtrOnly` filling the mark, so the drawing never flips
while the caller still places the mark with logical keys in the reader's direction. The file opts out of the side rule
with its first line (`// voltrix: ltr-only, ...`), as the lint walker allows: the bars are drawn with `left`.

**`legal/terms-gate.tsx`.** The watermark V runs off the end edge (`end: -180`); the logo is wrapped in `LtrOnly`
(`marginStart: -12` inside it, so it stays where it is in English: DESIGN 5.4, "the logos placed with
`marginLeft: -12`"); the check rows' `paddingStart`/`paddingEnd`.

**`reel-view.tsx`.** The fixed sheet is now `themed()` (its fonts follow the language, DESIGN 6.2); the video, the
scrims, the side buttons (now at the end edge), the muted sign and the caption use `start`/`end`. Test id `reel-view`
on the reel.

**`reel-card.tsx`.** The play button is an `LtrOnly` (media controls do not flip, DESIGN 5.4), the badge and the author
line `start`/`end`.

**`comments-sheet.tsx`.** The author chevron is a `DirIcon`; the remaining-count aligns `align('end')`; the cover and
sheet `start`/`end`, top radii logical; the close button `end`; rows `paddingStart`/`paddingEnd`; the send target
`marginEnd`.

**Smaller files.** `stories-row.tsx` (the plus badge `end: 0`), `video-viewer.tsx` (the player `start: 0`),
`announcement-banner.tsx` (`paddingEnd`), `chat-list.tsx` (`paddingStart`, `paddingEnd`, `marginStart`),
`src/app/(app)/call.tsx` (the more button `end`), `src/app/(app)/chat/[id].tsx` (the bubbles' tail corners
`borderBottomEndRadius`/`borderBottomStartRadius`, the viewer's close button `end`).

**`src/app/(app)/owner/_layout.tsx`.** Only its `Stack` (`:56` on) is wrapped in `<LtrOnly style={{ flex: 1 }}>`; the
"not available" answer above it is untouched and stays in the reader's direction (DESIGN 5.4, decision 19).

**`legal/legal-reader.tsx`** needed no change: its back chevron is an `IconButton`, which now draws through `DirIcon`,
and its bar lines up with flex, which follows the direction.

**Unit tests: `apps/*/tests/dir-scroll.test.ts`** (new, identical; the path TRAINS "Notes for wave 0.3" allows). Seven
tests: left to right the offset is the distance on every platform; Android right to left (start at the largest
offset); the web right to left (0, then negative); `scrollToStart` undoes `logicalScroll` (both platforms and
directions, clamped); `logicalStart` from the right in right to left; the running platform and language as defaults;
`mirrorIcon` swaps forward and back (with suffixes) and keeps the rest. The file registers a small load hook that
compiles `dir.tsx` with the app's TypeScript, since `npm test`'s loader (F4's) handles `.ts` only.

**`e2e/suites/rtl.mjs`** (new). Each case opens a screen state in `en` and in each right-to-left `--locale` (`ar-XB`
when none is given; left-to-right locales passed by the gate are skipped with a line in the log), at 360, 390 and
1280 px (or `--width`), on two workers by default, and checks:
- **mirror**: inside each scope the case names (a component shared by both apps, found by test id, role, a Segmented's
  tablist or a sideways scroller), an element at x with width w in `en` sits at W − x − w, ±2 px, in `ar-XB`, W and x
  measured in the scope; an element whose width changed with its text keeps its start edge, end edge or centre
  mirrored; its transform is the mirror image (rotation the other way, translateX negated, origin on the other side);
  glyphs' own rotations (the call's hang-up icon) are left alone;
- **ltr-only**: inside `LtrOnly` (`data-ltr-only`) an element sits where it does in `en`, relative to its `LtrOnly`,
  with the same transform (in these cases the V mark's bars, the logo and the email code boxes);
- **chevrons**: no `chevron-forward` glyph outside `LtrOnly` in `ar-XB` except where `en` draws `chevron-back` (a back
  chevron points right in right to left), and every `chevron-forward` of `en` is a `chevron-back` there;
- **segmented**: the pill sits under the same segment as in `en`, and choosing the furthest segment slides it the
  mirror distance (to the left for a later segment);
- **toggle**: every knob mirrored about its track, and pressing a switch moves its knob the other way than in `en`;
- **chart**: the chart's value-label column is on the start side, and the oldest dot lies towards the start edge from
  the newest;
- **chips**: the chosen chip is scrolled into view, the fade is at the end edge, and it goes once the row is
  scrolled to its logical end.
Cases (both apps): Settings rows, Appearance (Segmented), notification switches, the Terms gate (rows, documents,
logo and V), the email code (forgot password, code sent and typed), a chat, a call, a reel, the reel's comments;
coach also the Messages list, Home's needs-you rows and stats, and a client's sessions chips (`?show=cancelled`, a
chip off screen); client also the Chats list, Progress (chart and Segmented) and Nutrition (ring and macros). The
checks stay inside the components F6a owns; the screens around them are F6b's and F6c's (`rtl-coach`, `rtl-client`),
which can import the exported helpers (`snapshotPage`, `compareSnapshots`, `toggleCheck`, `segmentedCheck`,
`chartCheck`, `chipsCheck`, `directionalGlyphs`). State is read from geometry because react-native-web 0.21 drops
`accessibilityState` (no `aria-checked` or `aria-selected` on the web; "For the conductor").

The suite was shown to catch what it checks: with the sign taken out of the Segmented and Toggle animations, a raw
`chevron-forward` in `ListRow`, the chips' scroll computed from the left and the email code boxes in a plain View
(coach copies only, at 360 px, cases settings, appearance, switches, email-code, chips), it failed with 34 failures
naming each one; with the files put back it passes.

## Readings where the plan left room

- **What "does not flip" means for placed marks.** The V mark's drawing never flips, but the terms gate's watermark is
  placed with `end: -180`, so it runs off the end edge in right to left as it runs off the right edge in English
  (DESIGN 5.4 lists the mark, not its place). The logo, which DESIGN 5.4 names with its `marginLeft: -12`, stays where
  it is in English, in an `LtrOnly`.
- **Icons passed into `ui.tsx` components flip through `DirIcon`.** DESIGN 5.5 names the row chevrons; a
  `chevron-back` or `arrow-forward` given to `Button`, `IconButton`, `IconTile`, `Shortcut`, `EmptyState` or a field
  is just as directional, and any other icon is unchanged, so every caller is right without an edit.
- **iOS scroll offsets** are taken to be Android's until the phone check of DESIGN Appendix B item 5 says otherwise
  (one line in `dir.tsx` to change).
- **Extra exports in `dir.tsx`:** `useRTL`, `useDirSign`, `mirrorIcon` and `logicalStart`, plus a second form of
  `logicalScroll` taking numbers, which the chips and the tests need.
- **The chips' fade gradient** is written with angles (90deg, 270deg), not `to right`/`to left`, which the literal
  checker counted as two new English literals.
- **Three test ids** (`line-chart`, `day-summary`, `reel-view`) were added to owned components so the suite can scope
  its checks; they draw nothing and no `known.json` entry names an element by them.
- **Text alignment in `ar-XB`.** Texts that are still English literals render with `dir="auto"` and stay left aligned
  in `ar-XB` until Train 1 makes them keys; the suite compares boxes, which mirror, not where the glyphs sit inside a
  box.

## Checks

In this worktree, with `npm ci` already run in `apps/coach`, `apps/client`, `site`, `i18n` and `e2e`. The gate ran on
the handover commit `27bdd6a`; the other runs on `a4a0d8a`, whose app, `i18n` and suite code are the same (`27bdd6a`
changes two comment lines of `e2e/suites/rtl.mjs`). Times are wall-clock (4 CPUs, shared with other packages at the
same time).

| Check | Command | Result | Time |
| --- | --- | --- | --- |
| Voltrix Coach types | `npx tsc --noEmit` (apps/coach) | pass | 9 s |
| Voltrix Coach lint | `npx expo lint` (apps/coach) | pass: 0 errors; no `voltrix/no-physical-sides` or `voltrix/no-static-fonts` warning in an owned file | 4 s (warm cache) |
| Voltrix Coach unit tests | `npm test` (apps/coach) | pass: 61 of 61, 7 of them `dir-scroll.test.ts` (Android, web, left to right, `scrollToStart`, `logicalStart`, defaults, `mirrorIcon`) | 1 s |
| Voltrix types | `npx tsc --noEmit` (apps/client) | pass | 9 s |
| Voltrix lint | `npx expo lint` (apps/client) | pass: 0 errors; no side or font warning in an owned file | 3 s (warm cache) |
| Voltrix unit tests | `npm test` (apps/client) | pass: 61 of 61 | 1 s |
| Twins | `node i18n/tools/check.mjs --twins` | pass: 143 listed, 0 differ (one more identical file not listed: `dir.tsx`, "For the conductor") | under 1 s |
| Literals | `node i18n/tools/literals.mjs --check` | pass: no count above the baseline (`no-physical-sides` 147, `no-static-fonts` 4) | 2 s |
| Right to left | `node e2e/run.mjs suite rtl` | pass: 72 jobs (12 cases in each app at 360, 390 and 1280 px), `en` against `ar-XB` | 1 min 33 s |
| Right to left, planted faults | `node e2e/run.mjs suite rtl --app coach --width 360 --screens 'settings,appearance,switches,email-code,chips'` with five faults planted (section "What changed") | fail as expected: 34 failures naming every fault; the files were put back | not timed (a coach build and five jobs) |
| English | `node e2e/run.mjs english --base f2dc71d3d7dc8f599db38077649a2dff05d28dc1` | pass: 369 screens (201 coach, 168 client) the same as the base in text, accessibility tree and pixels | 12 min 29 s, with both base builds |
| Gate | `node scripts/worldwide-gate.mjs --workers 2` | pass, all five steps; `suite rtl --locale en --locale en-XA --locale ar-XB` ok in 1 min 34 s (en-XA skipped as left to right); the three `build.mjs` targets not run until W1, as the gate allows without `--strict` | 7 min 50 s |

The first `english --base` run stopped before comparing anything (`ENOENT` on this checkout's cached coach build,
removed by the base build: "For the conductor"); after deleting the stale build it ran in full and passed, as above.

## Left

- **`rtl-coach` and `rtl-client`**, named beside `rtl` in the checks, are F6b's and F6c's suites and are not on this
  branch; only `suite rtl` runs here. The screens around the shared components (headers, tab bars, the welcome
  screens, the needs-you row's own layout) are theirs to check.
- **Phones.** The e2e checks run on the web. The native side (Yoga's `start`/`end`, `direction: 'ltr'` in `LtrOnly`,
  Android's scroll offsets) is covered by the unit tests and React Native's sources, not by a device; iOS's offsets
  wait for the phone check of DESIGN Appendix B item 5.
- **The legal reader** has no suite case: its only directional part, the back chevron, shows after following a link
  from one document to another, and it draws through `IconButton`'s `DirIcon`, which the settings and terms cases
  cover.
- Nothing else of the spec is left.

## For the conductor

- **`i18n/twins.json`** does not list the new `src/components/dir.tsx` (`check.mjs --twins`: "1 more file is identical
  in both apps and not listed"). `node i18n/tools/check.mjs --twins --write` adds it; F6a does not own the file.
- **react-native-web 0.21 drops `accessibilityState`** (it reads `aria-*` props only), so on the web `Toggle`
  (`role="switch"`), the Segmented's tabs and the chips carry no `aria-checked`, `aria-selected` or `aria-disabled`:
  a screen reader on the web does not hear which is on or chosen. Not changed here: it is not a right-to-left fix, and
  adding the props changes the English accessibility tree that `english --base` holds still. The suite reads those
  states from geometry instead. Whoever owns accessibility (X1 or a later train) can pass `aria-checked` /
  `aria-selected` beside `accessibilityState` in `ui.tsx` and `chips.tsx`.
- **`e2e/lib/export.mjs` can delete the build `english --base` is about to serve** (F2a's file). `english` takes this
  checkout's cached build, then builds the base, and the base build keeps only the two newest builds by the time of
  their `.done`. When the cache held a newer build of other inputs (here, a run with temporary changes to prove the
  suite), this checkout's older build was removed and `english` stopped with `ENOENT ... e2e/.cache/export/coach/<hash>/index.html`.
  Worked around by deleting the stale build and running again. A fix: touch `.done` when `exportApp` returns a cached
  build (`utimesSync`), so a build just used counts as the newest, or let `english` pass the hash to keep.
- **For F6b and F6c** (their files, seen while building the suite): the welcome screens (`(auth)/index.tsx`) still
  place the watermark with `right: -180`, and they and `auth-page.tsx` the logo with `marginLeft: -12`; the terms gate
  now uses `end: -180` and `<LtrOnly><Logo …/></LtrOnly>` with `marginStart: -12`, so the signed-out screens agree if
  they do the same. Coach `needs-you-row.tsx:105` has `right: Spacing.gutter`; both `reel/[id].tsx` draw a raw
  `Ionicons` `chevron-back` (`DirIcon` from `@/components/dir`). Their suites can import the helpers of
  `e2e/suites/rtl.mjs`.
- **Side warnings in files no F6 package owns** (`npx expo lint`, `voltrix/no-physical-sides`): `app-lock.tsx`,
  `barcode-scanner.tsx`, `hold-screen.tsx`, `sheet.tsx` and `toast.tsx` (identical in both apps), coach
  `src/app/(app)/settings/booking.tsx:254` and `src/components/client-progress.tsx:617,624`, client
  `src/app/(app)/trainers/[id].tsx:610-611`. Most are `left: 0, right: 0` or matching corner pairs, which draw the same
  in both directions; the three `textAlign: 'right'` in coach `booking.tsx` and `client-progress.tsx` do not flip.
