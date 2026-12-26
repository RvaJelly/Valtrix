# FX-a. Layout fixes in the files identical in both apps: report

- **Package.** FX-a (PLAN.md "#### FX-a" under wave 4.2; `freeze/defects.md` A1 to A15).
- **Branch.** `worldwide-fx-a`, from `worldwide` at `0da265b`.
- **Handover commit.** `cb9df5a7616097e1d5a5039001fb9f71cc9db539` (after the review; the first was `ea10f698925e14a1dee4bdb4a8e31d51a1c9386f`).
- **Trailer.** Commits end with the lines this session gives (rule 11), so they name another model than the task's text.

## 1. What changed

All in `apps/coach/src/` and `apps/client/src/` alike. `--twins`: 153 listed, 0 differ.

| Defect | What it does now | Where |
|---|---|---|
| A1, A12 | A notice's button goes under its words when they would get less than 143 px beside it. "Try again" leaves 143.84 px in English at 360, so those notices stay as they were. The row wraps by itself; nothing is measured. The compact empty state is a row (A4) and lost its line caps. The workaround in `report-sheet.tsx` is gone. | `components/ui.tsx`, `report-sheet.tsx` |
| A2 | On the web a message takes the app's direction. A person's own words keep theirs, but start at the page's start edge. See section 2. | `ui.tsx` `Text` |
| A3 | In a right-to-left language an empty field takes the app's direction. Once typed in, it starts at the start edge. | `ui.tsx` `useFieldDir`, `TextField`, `SearchField`; `comments-sheet.tsx`, `food-sheet.tsx`, `chat/[id].tsx` |
| A4, A5 | A row's status or trailing part goes under the words when they would get less than half of the space the two share. Words that need less than half never push it down. A pill may take two lines. | `ui.tsx` `ListRow`, `StatusPill`, `StatusDot` |
| A4, languages | The "Made by machine" pill takes at most 45% of the row, on two lines if needed. It does not go under the names: `e2e/suites/language.mjs` requires it after them. | `language-list.tsx` |
| A6 | The label of a one-line button uses up the side padding first, then takes a second line (web). The button's size in English is unchanged. | `ui.tsx` `Button` |
| A7 | The chat list's time stays on one line. It goes under a name that would get less than half the line. | `chat-list.tsx` |
| A8 | A person without a name has "V" in the circle. | `comments-sheet`, `reel-card`, `reel-view`, `stories-row`, `share-sheet`, `chat-list`, `chat/[id]`, `call` |
| A9 | The scanner's example has a `max` of 14 letters and a note that says why. The English is the same. In `en-XA` at 360 it fits. | `i18n/en/shared/food.json` |
| A10 | Nothing, as `defects.md` says. | |
| A11 | No cap on a page's title, a sheet's title or an empty state; three lines for a stat's label, two for the small line; `subtitleLines={0}` means unlimited at large text too. | `ui.tsx`, `sheet.tsx` |
| A13 | A reel that could play once stays ready until the reel changes. | `reel-view.tsx` |
| A14 | Sheets rest on whole pixels; `Notice` takes `testID`; the nameless story's label is sized to its circle; a bare icon at a row's end is hidden from screen readers. | `sheet.tsx`, `comments-sheet.tsx`, `ui.tsx`, `stories-row.tsx` |
| A15 | "You", and the words for someone with no name, may take two lines on a reel. | `reel-view.tsx` |

`formatAmount` and its tests are deleted in both apps. The key `shared.food.servings` is not (section 5, 1).

## 2. How a text's direction is chosen (web only)

- `Text` settles nothing for a text without a right-to-left letter in a left-to-right app: react-native-web's `dir="auto"` stays.
- A text that holds a `<T>` is a message, in both directions. `ui.tsx` knows a `<T>` by its `k` prop, because importing it would be circular.
- Any other text is a message when it holds the marks messages put round their arguments, or when most of its letters go the
  app's way. In a right-to-left app a text without letters and with at most one number is one too.
- Anything else keeps `dir="auto"` and is aligned to the page's start edge.
- A caller's own `dir` or `lang`, and everything in `LtrOnly`, is left alone.
- This is a rule of thumb. A person's own text that is mostly in the app's script but starts in the other one follows the app. A message with
  no marks and mostly Arabic letters in an English app still reads right to left: "ليلى حسن and Group class" is right, two
  Arabic names joined by "and" are not.
- **A3 is done differently for typed numbers.** `defects.md` asks for the app's direction in number fields. I kept a
  typed number's own order and only moved it to the start edge, because with `dir="rtl"` a half-typed "12." shows as ".12".
- Phones are untouched by A2 and A3: these are properties of the web build. Nothing here was run on a phone.

## 3. English changes (`docs/worldwide/english-changes/fx-a.json`, 330 entries)

They are on 183 coach and 77 client screens. No message's wording changed.

- 180 `pixels` entries: Arabic names at the start edge (A2), sheets on whole pixels (A14), statuses under their rows (A4),
  notice buttons under their words (A1), titles shown whole (A11), one pill on two lines (`booking-trainers-not-taking`).
- 77 `change` entries for the icon that leaves a row's spoken name (A14). Nothing visible changes.
- 73 `change` entries for "V" in place of "YT", "VM" or "C" (A8).

These are the visible ones to look at in English at 360: "Every Wednesday" under "Repeats", "Until 1 day before" under
"Cancel in the app", "Not on Voltrix" under a client's name, "Check with a doctor" under "Health form", "Use your
prices" under the notice on Earnings (at 390 too), and "Save to your programs" under a past program.

## 4. Checks

Times UTC, 26 December 2026. Node modules were installed with `npm ci`.

Everything in this table ran on the handover commit, unless its row says otherwise.

| Check | Result | Time |
|---|---|---|
| `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, exit 0, every check `ok`, none skipped | 18:53-19:09, 16 min 3 s |
| in it: `node i18n/tools/check.mjs`; `--twins` | 0 errors, 1 warning (`unused`, section 5, 1); 153 listed, 0 differ | 4 s |
| in it: `npx tsc --noEmit`, `npx expo lint`, `npm test`, both apps | passed | 44 s |
| `node i18n/tools/check.mjs --locale en` | 0 errors, 6 `digits` warnings, none in a file of mine | 23:02 |
| `node e2e/run.mjs english --base 0da265b --id fx-a --app coach --shard 1/2 --workers 2` | 1,190 same, no DIFF, no flaky | 19:09-20:00 |
| the same, `--app coach --shard 2/2` | 1,189 same, no DIFF, no flaky | 20:00-20:47 |
| the same, `--app client --shard 1/2` | 980 same, no DIFF, no flaky | 20:47-21:26 |
| the same, `--app client --shard 2/2` | 979 same, no DIFF, no flaky | 21:26-22:02 |
| `node e2e/run.mjs sweep --app <app> --locale <locale> --width 360 --workers 2`, both apps, `en-XA` and `ar-XB` | passed, every screen (coach 793, client 653 in each) | 22:02-22:58 |
| the same for the client's `progress*` screens at 390 and 1280 | passed, 136 | 22:58-23:01 |
| the same at `--width 390`, the screens of A1 to A9, A11, A12, A14 and A15 | passed, on `4a7599d` (before the last button change and section 6) | 08:19-08:33 |

I also measured every row and notice of both apps in `en-XA` at 360, on an earlier commit: no notice's words had less than 143 px beside a
button, and the rows with less than half had short words that needed no more. 12 coach sheets measured at 1280 in `ar-XB` rested
on whole pixels. I looked at screenshots of the screens each defect names, not of every one.

**Failures on the way, fixed:** the language suite (the pill under a language's names), three chat-list screens in
`en-XA` (a name cut at 45 px), and in English a "+250 ml" button on two lines and smaller "Sell" and "Mark paid" buttons.

**Not covered.** The full sweeps in `en-XA` and `ar-XB` were at 360. At 390 I swept the screens of the defects only, and at 1280
only the language and gate suites, the English diff and the sheets' measurements. The train's gate sweeps all widths.

## 5. For the conductor

1. **`shared.food.servings` is still in the catalogue.** No code uses it, so `check.mjs` gives one `unused` warning. Deleting it makes
   `check.mjs` fail, because `i18n/glossary/en.json` `terms.serving.shows` names it, and the glossary is not mine. To finish: delete
   the key from `i18n/en/shared/food.json` and the line `"shared.food.servings",` from that list, in one commit.
2. **`e2e/known.json`, entries no longer hit** (360, `en-XA` and `ar-XB`): "Single-arm landmine press…" (coach), the copied program's
   name "[Home Strength (çöþý)…" (coach), "[Ýöû one two three four ]" (both apps). "[Þŕîṽáçý áñð ƀļöçķéð þéöþļé…" (client) was
   not hit at 360 either; that title is C13's. Coach "Photo and specialties…" (`home`) and
   "Strong in 4 weeks…" (`client`) were not hit in English either; I did not check whether they still were at the base. The `bidi` entry for "Home Strength" is still hit. Nothing needs adding.
3. **FX-b and FX-c can take their workarounds out** (B11 to B13, C11, C14, C15). `Notice` takes `testID`, and `subtitleLines={0}` and
   an `EmptyState`'s or `PageHeader`'s own words are unlimited now.
4. **`session-form.tsx` ("Until", B's).** The value sets its own end alignment, so in `en-XA` its two lines sit at the end edge under
   the label. English takes one line and is fine.
5. **The list format puts no marks round names** (the last case of section 2). Isolating each item in `list()` would settle it.
6. **A row's own chevron** is still a glyph in the accessibility tree. `defects.md` names only the trailing icon.
7. **`peekPack()` is still open** (TRAINS.md, Train 2's Follow-ups, names FX-a): a peek's format pack still reads the whole
   language bundle. Its files (`tools/lib/app.mjs`, the loaders, `src/i18n/runtime.ts`) are not in FX-a's Owns list, so I left
   them. Please give the item to another package or close it.
8. **No harness state has a trainer with an Arabic name replying to a check-in** (section 6). The fixture is another package's;
   renaming a trainer there would keep the case in the sweeps.
9. **On a phone** please look at: a notice with a long button, a row with a status, a one-line button at large text, and Arabic names in English lists.
   Phones have no `max-content`, so a row there moves its status down at 46% whatever its words need.

## 6. After the review

1. **Fixed (blocking): a `<T>` message in a left-to-right app.** `Text` could not see the words of a `<T>`, so a check-in reply under
   an Arabic trainer's name still turned round. Now a `Text` that holds a `<T>` takes the app's direction, in both copies of `ui.tsx`.
   I checked it in Chromium with a script, not a committed test: the client's `progress-check-in-full` and `progress-full`, with
   Thandi's name replaced by "ليلى حسن" in the fixtures, `en` and `ar-XB`, 360 and 390. At 360 in `en` the name stands at 96-149 px
   and " · 15 Nov" at 149-202, in a box of 96-308.
   No English screen of the harness changed, so `english-changes/fx-a.json` is as it was.
2. **Added (minor): `tests/text-direction.test.ts`, the same file in both apps.** It draws `Text` and the real `<T>` and reads the direction and
   edge. It covers an Arabic name at the start of an English message, a `<T>`, a name alone, one number, a range, mixed scripts,
   and `LtrOnly`. Without the fix, its `<T>` case fails. The two test files are new paths, not in FX-a's Owns list.
3. **Not done (minor): `shared.food.servings`.** It needs the glossary; see section 5, 1.
4. **Written down (minor): `peekPack()`.** Section 5, 7.
