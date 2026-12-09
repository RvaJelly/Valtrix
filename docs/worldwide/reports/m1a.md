# M1a. Train 1 merge follow-ups, the gate and the harness: report

- **Package.** M1a, added at the Train 1 merge (docs/worldwide/PLAN.md "#### M1a."; `TRAINS.md` "Train 1", "Sent to
  M1a and M1b" and "Follow-ups"; `reports/{x1,x2,x3,x4,x5}.md` "For the conductor"; DESIGN 1.7, 11, 12.1; rules 8, 9,
  10 and 12).
- **Branch.** `worldwide-m1a`, from `68f43776c0fad582e75d0f67a42ab0fa4cd8a747` ("Release C plan and log: W1 merged,
  M1a and M1b, Train 1 follow-ups and records", on `worldwide-merge-1`). Commits, in order:

  | Commit | What |
  |---|---|
  | `75c72d6` | Contract: the fixtures answer as the database does; eleven KNOWN entries gone (item 5 below) |
  | `0f51bec` | Harness: the state `chat-list-reel` (item 2), with no app code (rule 9) |
  | `8b15774` | Bidi check: a value that is exactly one override run is a message's own words (item 1) |
  | `af4f469` | English diff: the failure detail names the first line the listed changes miss (item 6) |
  | `9217951` | Food rows: the food's name and brand go through `isolate()` (item 3) |
  | `741676e` | Readiness wait: placeholders by test id, a reel's spinner in view, the call screen (item 4) |
  | `e462b40` | `docs/worldwide/english-changes/m1a.json` (English changes, below) |
  | `dc7b12d` | The readiness test's below-the-viewport case proved by the wait ending ready, with no time bound |
  | `5d07734` | Contract: `report_content` files a report under the nearest of the six reasons, as the function does |
  | `80f144b` | `rtl` suite: the call case waits for a visible menu button (item 4, and Readings) |

  The first eight are an earlier attempt's, which stopped before its checks and report; this attempt checked each
  against the spec (all as the spec says) and added the last two. This report is committed alone after them (rule 12).
  Nothing force-pushed, no history rewritten.
- **Handover commit (the checks passed on it).** `80f144b1181172c8c27a92a683fc71932e1e2e72`.
- **Files.** `git diff --name-only 68f4377 80f144b` lists 15 files, each named by M1a's Owns list:
  `e2e/checks/bidi.mjs`, `e2e/tests/bidi.test.mjs`, `e2e/fixtures/shared-chat.mjs`, `e2e/fixtures/base/functions.mjs`,
  `e2e/tools/contract.mjs`, `e2e/lib/browser.mjs`, `e2e/lib/english.mjs`, `e2e/suites/rtl.mjs`,
  `e2e/tests/ready.test.mjs` (new), `e2e/tests/run.test.mjs`, coach `src/components/client-nutrition.tsx`, client
  `src/app/(app)/(tabs)/nutrition.tsx`, both apps' `src/components/calendar-link-page.tsx`, and
  `docs/worldwide/english-changes/m1a.json` (new). Both apps' `e2e/screens/<app>/chat.mjs` needed no change: they are
  `chatStates(app)`, so the new state reaches both. No catalogue, no `e2e/known.json`, no `lib/auth.tsx`, no
  `i18n/en/errors/server.json`, none of M1b's lines (`src/components/language-list.tsx`, `e2e/suites/language.mjs`).
  Both apps' `calendar-link-page.tsx` stay identical (`check.mjs --twins`: 0 differ).

## What changed

### 1. The bidi check takes a message's own words for its own (`e2e/checks/bidi.mjs`)

- `const PDF` (U+202C) beside `RLO` and `PDI`. In `unisolated()`, an occurrence of a fixture value that is exactly
  one override run, the character before it RLO and the one after it PDF, is a message's own words that a fixture also
  stores: `const ownWords = text[at - 1] === RLO && text[end] === PDF; if (!ownWords && !isolated(text, at, end))
  bad.push(value);`. The comment says why: `i18n/tools/pseudo.mjs` wraps the literal words of a message in one RLO ...
  PDF run and keeps every argument outside it, isolated (`pseudo.mjs:107-112,137-138`); a value inside a longer run,
  or right after a run's PDF, is still an argument outside an isolate. Not the wider form (any occurrence inside a
  run), as the spec says.
- Cases in `e2e/tests/bidi.test.mjs`, with the stored values as `harness.mjs` gathers them (an `owner_notices` title,
  a `messages` body, a client's name): `<RLM><RLO>About your report<PDF>` passes for "About your report";
  `<RLM><RLO>About your report today<PDF>` fails on it; `Sipho, in Voltrix · <RLM><RLO>just now<PDF>` fails on
  "Sipho"; a value right after another run's PDF and outside an isolate fails, with and without a run after it;
  `<RLM><RLO>🎬 Reel<PDF>` passes for "🎬 Reel"; `<RLM><RLO>htiw noisses Sipho<PDF>` still fails on "Sipho".
- Effect: on the base, the `ar-XB` sweep of `notify*` failed 24 of its 192 screens on `bidi` (coach
  `notify-notices`, `notify-notices-trainer`, `notify-client-food-over`; client `notify-notices`, `notify-food-day`,
  `-edit`, `-over`, `-target-failed`; each at 360, 390 and 1280 px; builds coach `968c0c7af07af504`, client
  `a34f7126b7705624`), as X5's report (section 0a) recorded on its handover. The 9 notices screens pass with this
  change; the 15 food screens with item 3.

### 2. A reel as a chat's newest message (`e2e/fixtures/shared-chat.mjs`)

- A state `chat-list-reel` for both apps (`{ name: 'chat-list-reel', ...side.list, as: side.as, fixtures, hooks:
  reelLast(side) }`): the Chats list with one more message, `REEL_LAST` (`id(0x800)`), in the signed-in person's
  first chat: kind `text`, body "🎬 Reel" (the database's words for a shared reel,
  `20261008190000_comments_shares_story_likes.sql`), `shared_reel` true, `post_id` the base reel, sent by the person
  at 08:55 on the 16th, unread. An rpc hook on `my_chats` adds it once, before the base handler answers, so the list
  reads it as that chat's newest message and draws `shared.chat.preview.reel`, which no state reached before.
- Ayesha's rows are unchanged, so every recorded screen stays as it was; the comment above them (`:183-185`) now
  says so and names the state.
- In the sweeps: `en` draws "🎬 Reel" (coach: the row's spoken label `⁨Naledi Dube⁩. ⁨🎬 Reel⁩. 1 unread`; client:
  Zola Dube); `en-XA` "[🎬 Ŕééļ one two three fo]", the app's own message, not the stored body; `ar-XB`
  `<RLM><RLO>🎬 Reel<PDF>`, which item 1 passes. Every width, all three locales, both apps: ok.

### 3. Food rows: the name and brand isolated (lent from C3 and K4)

- Coach `src/components/client-nutrition.tsx` (now `:543`, the spoken label, and `:549`, the subtitle) and client
  `src/app/(app)/(tabs)/nutrition.tsx` (`:379`, the subtitle, and `:388`, the spoken label), plus one import line in
  each: `import { isolate } from '@/i18n/generated/core/index';`, as M03d did. The spoken label is
  `` `${isolate(name)}, ${formatAmount(...)}, ${formatKcal(...)}` ``; the subtitle `[isolate(brand ?? ''),
  formatAmount(...)].filter(Boolean).join(' · ')` (`isolate('')` is `''`, so a row with no brand stays as it was).
- So in `ar-XB` the name and brand stay out of `shared.food.servings`' override, and the 15 food screens pass. The
  row's visible title (the name alone, a whole text node) is unchanged.

### 4. Readiness wait (`e2e/lib/browser.mjs`, `calendar-link-page.tsx`, `e2e/suites/rtl.mjs`)

- `waitReady`: a placeholder counts by the selector list `'[aria-label="Loading"], [data-testid="loading"]'`, so
  each element counts once (`SkeletonRows` has `testID="loading"`), still only when `checkVisibility()`; a reel's
  spinner, `[data-testid="reel-view"] [role="progressbar"]`, holds the wait only while it is visible and its box
  meets the viewport. The comments at `:4` and in the wait say so.
- Both apps' `src/components/calendar-link-page.tsx:134`: `testID="loading"` on the loading view, whose label is now
  `t('shared.calendarLink.loading')`.
- `e2e/suites/rtl.mjs`, the `call` case: `act: (page) =>
  page.locator('[data-testid="call-more"]').filter({ visible: true }).first().waitFor({ state: 'visible', timeout:
  10000 })`. The spec's form, without `.filter({ visible: true }).first()`, failed the first of three runs in Voltrix
  Coach at 360 px: "strict mode violation: locator('[data-testid=\"call-more\"]') resolved to 2 elements". The coach
  inbox's `ring()` (`lib/chat-live.tsx:235`) pushes a second call screen for the same ringing call while the one the
  address opened is starting (`currentCall()` is not yet set), and the screen behind keeps its own, hidden, menu
  button. The wait is for the screen the person sees (Readings; For the conductor 3).
- `e2e/tests/ready.test.mjs` (new): a page whose placeholder has `data-testid="loading"` and an Arabic label is
  removed after 1.5 s, and `waitReady` returns ready only after it is gone; a reel spinner in view holds the wait until
  it is removed; one below a 3000 px spacer, never removed, does not (the wait ends ready).

### 5. Contract (`e2e/tools/contract.mjs`, `e2e/fixtures/base/functions.mjs`, `e2e/fixtures/shared-chat.mjs`)

1. **`accept_terms`.** The `RPC_CALLS` call gets `{ with: 'shared-legal' }`, which publishes the fixtures' Terms
   version; it keeps the old build's payload (no locale or shown; today's is replayed through `shared-legal.mjs`'s own
   `contract` export). Its KNOWN entry is gone.
2. **`my_account_status`.** `caller()` sets `session_id: id`, and a new `sessionsSql(people)` inserts one
   `auth.sessions` row per signed-in caller (`id` and `user_id` the person's id, `aal1`), after `seed.sql` and inside
   the transaction the replay rolls back, as `tests.new_session` does (`supabase/tests/lib.sql`). The database then
   answers as for a signed-in person, `owner` key included, so the fake keeps its `owner`. Both KNOWN entries are gone.
   No other function answered differently with real sessions: the same 34 remaining entries hold, none new.
3. **`start_call` and `update_call`.** `callPayload(db, row)` in `base/functions.mjs` (exported; `shared-chat.mjs`
   imports it in place of its `payload()`) is `call_payload`'s row: the call, `callee_role`, and each person's name
   and avatar as `20261008150000_chat_and_calls.sql` writes them (the trainer's `full_name`, else `business_name`,
   else "Your trainer"; the client's first and last name, else `full_name`, else "Client"). `start_call` checks the
   link as the function does, refuses calling yourself (`cantCallYourself`) and a chat that is not yours (42501),
   first ends the calls that cannot still be going (the caller's own, one ringing over a minute, one accepted over 4
   hours), then rings, or answers `busy` when the person called is on another call; each ended call adds its chat line
   (`finishCall`, as `finish_call` does). `update_call` takes `accept` (sets `answered_here`; a call that rang over a
   minute is missed), `decline`, `cancel`, `missed` and `end` with the transitions of
   `20261016220000_hang_up_ends_answered_call.sql:31-60`, answers the call as it is now, and refuses any other action
   with "Unknown call action %". `callAnswers()` in `shared-chat.mjs` keeps only busy, yourself and the fixed `CALL`
   id. The six KNOWN entries, `CALL_ROW` and `WHY.callRow` are gone (nothing else used them).
4. **`report_content`.** The base handler answers `{ reported }`, as the function does
   (`20261015090000_owner_centre.sql:1406-1455`), and, since `5d07734`, files the report as it does: one per person
   and post or comment (`post_reports` or `comment_reports`, under the nearest of their six reasons; `reported: false`
   for a second one), refusing a reason it does not take (`chooseReason`) and a kind that is not a post or comment
   (`chooseReport`). The apps read only the error (`report-sheet.tsx:68`); the only fixtures that name it refuse it
   (`shared-social.mjs:251-254`) or fail its request (`:637`), so none reads more. Both KNOWN entries are gone.

`KNOWN` had 45 entries at the base and has 34: eleven fewer, none added.

### 6. The English diff's failure detail (`e2e/lib/english.mjs`)

- `applied(before, changes)` returns `before` with each listed change made (the loop `explained()` had);
  `explained` is `before === after || applied(before, changes) === after`; a failure's detail is
  `firstDifference(applied(a ?? '', mine), b ?? '')`, so it names the first line the listed changes do not explain,
  not the first line that changed. Pass and fail are as before.
- A case in `e2e/tests/run.test.mjs`: a listed change on line 1 and an unlisted one on line 2; the text's detail is
  `line 2: "Up next" became "Coming up"`, and so is the accessibility tree's.

## Checks

In this container: Node 22.23.4, Playwright's Chromium from `/opt/pw-browsers`, 2 workers at most (other sessions
shared the 4 CPUs). Times are UTC on 9 December 2026. A fresh `npm ci` in `apps/coach`, `apps/client`, `site`, `i18n`
and `e2e` came first (00:58 to 01:00), then `node e2e/tools/schema.mjs` (01:00:07). Each command ran from the folder
named with no tracked file changed; the exit code is the command's own. The per-app checks, `check.mjs`, the sweeps and
the first three `rtl` runs ran on `5d07734`; `80f144b` changes only `e2e/suites/rtl.mjs`, which none of them reads.

| Command | Folder | Result | Time (UTC) |
|---|---|---|---|
| `npx expo lint` | `apps/coach` | pass: exit 0, 0 errors, 2800 warnings (`voltrix/no-literal-text` of code not yet in catalogues) | 01:02:03 to 01:02:33 |
| `npx tsc --noEmit` | `apps/coach` | pass: exit 0, no output | 01:02:33 to 01:02:43 |
| `npm test` | `apps/coach` | pass: exit 0, 322 tests, 322 pass | 01:02:43 to 01:02:47 |
| `npx expo lint` | `apps/client` | pass: exit 0, 0 errors, 1675 warnings | 01:02:47 to 01:03:10 |
| `npx tsc --noEmit` | `apps/client` | pass: exit 0, no output | 01:03:10 to 01:03:19 |
| `npm test` | `apps/client` | pass: exit 0, 274 tests, 274 pass | 01:03:19 to 01:03:22 |
| `node --test 'e2e/tests/**/*.test.mjs'` | root | pass: exit 0, 107 tests, 106 pass, 0 fail, 1 skipped ("snapshots/en/coach exists"); the same in an earlier run at 01:00:44 | 01:55:30 to 01:56:01 |
| `node i18n/tools/check.mjs --twins` | root | pass: exit 0, "twins: 148 listed, 0 differ" | 01:02:29 |
| `node e2e/tools/contract.mjs` | root | pass: exit 0, coach 319 replays, client 213, "124 answers alike (27 of them with nothing to compare ...), 4 refused alike, 17 differ", "34 known difference(s)" (45 at the base: eleven fewer, none added), "Passed (13.7 s)"; the same in an earlier run at 01:01:13 | 01:55:11 to 01:55:25 |
| `node e2e/run.mjs sweep --screens 'notify*' --locale en --locale en-XA --locale ar-XB --workers 2` | root | pass: exit 0, "Passed.", 576 screens (coach 252, client 324), no failure, `bidi` included; the 12 known are `e2e/known.json`'s (client `notify-push-ask` clipped name), unchanged | 01:04:18 to 01:17:12 |
| `node e2e/run.mjs sweep --screens 'chat*' --locale en --locale en-XA --locale ar-XB --workers 2` | root | pass: exit 0, "Passed.", 855 screens (coach 414, client 441), `chat-list-reel` among them, no failure; 36 known, `e2e/known.json`'s | 01:17:12 to 01:35:48 |
| `node e2e/run.mjs sweep --screens 'social*' --locale en --locale en-XA --locale ar-XB --workers 2` | root | pass: exit 0, "Passed.", 864 screens (coach 432, client 432), no failure; 57 known, `e2e/known.json`'s | 01:35:48 to 01:54:43 |
| `node e2e/run.mjs suite rtl`, on `5d07734` (the spec's call case) | root | run 1 fail (coach `call` 360: strict mode violation, 2 elements); runs 2 and 3 pass | 01:54:59 to 02:01:37 |
| `node e2e/run.mjs suite rtl`, three times in a row on `80f144b` | root | pass: exit 0 each, "Passed." | 02:02:37 to 02:04:50, 02:04:50 to 02:07:02, 02:07:02 to 02:09:11 |
| `node e2e/run.mjs english --base 68f43776c0fad582e75d0f67a42ab0fa4cd8a747 --id m1a --workers 2` | root | pass: exit 0, "changes from m1a", "Passed.", 1554 screens, every one the same or explained by `m1a.json`: coach 780 (this checkout `093f1fc772b52796`, base `968c0c7af07af504`), client 774 (`0a00364449cba332`, base `a34f7126b7705624`); `chat-list-reel` the same on both builds at every width; run on `80f144b` | 02:09:22 to 03:11:11 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | root | pass: exit 0, "Commit 80f144b11811 on worldwide-m1a", "Gate passed in 13 min 59 s": 39 checks ok, none skipped or not run. Among them: i18n tests 457 pass; coach 322 and client 274 pass; site 125; `e2e/tests` 107 (106 pass, 1 skipped); lint 0 errors in both apps; `literals.mjs --check` ok; `raises.mjs --check-map` ok, with the two notes `TRAINS.md` leaves to the merge step's `--write`; `contract.mjs` (34 known); smoke in both apps and the suites `language`, `rtl` (a fourth run in a row on `80f144b`), `rtl-client`, `rtl-coach` and `scripts` in `en`, `en-XA` and `ar-XB`; coverage ok | 03:11:41 to 03:25:40 |

Sweep builds: coach `093f1fc772b52796`, client `0a00364449cba332`.

## Readings where the spec could be read more than one way

- **The `rtl` call case.** The spec gives the act as `page.locator('[data-testid="call-more"]').waitFor(...)`. In
  Voltrix Coach that locator can find two call screens (item 4), and Playwright's strict mode then fails the case
  before any geometry is checked: it did on the first of three runs. `.filter({ visible: true }).first()` waits for
  the screen the person sees, which is what "as the cases at `:501-522` wait for their screen" asks, and the geometry
  checks then read that screen as before. The race itself is in `lib/chat-live.tsx`, not M1a's (For the conductor 3).
- **`report_content`.** "Answers what the function returns" is met by `{ reported }`. The handler also keeps the
  function's one report per person and post or comment, and its two refusals of the arguments, so that a fixture that
  reports twice sees what the database answers. It does not check whether the person may see the post ("You can't
  report that."), which no state reaches.
- **"In one commit".** The contract is `75c72d6` and `5d07734`, and the readiness wait `741676e`, `dc7b12d` and
  `80f144b`: the earlier attempt's commits were pushed, and pushed history is not rewritten, so each later change is
  its own small commit.
- **`chat-list-reel`'s English.** The spec expected `m1a.json` to list the state's differences from the base
  (isolating marks in `list.row`'s spoken label). `english --base` draws this checkout's states on both builds, and M1a
  changes no chat code, so the base build draws the same row, marks included: there is no difference to list, and the
  run found none (Checks). The state is new to the snapshots; the merge step's `--write` adds it.

## English changes

`docs/worldwide/english-changes/m1a.json`, 36 entries, all kind `change` (rule 8), all for item 3: the food row's
spoken label (`food-row.spoken`; client `nutrition`, `notify-food-day`, `-edit`, `-over`, `-no-target`,
`-target-failed`; coach `notify-client-food`, `notify-client-food-over`) and subtitle (`food-row.subtitle`; client
`notify-food-day`, `-edit`, `-target-failed`) gain FSI (U+2068) and PDI (U+2069) around the food's name and brand,
for example "Oats with banana, 1 serving, 380 kcal" becomes "⁨Oats with banana⁩, 1 serving, 380 kcal". The same
letters and the same pixels: `english --base` compares the screenshots when only bidi marks differ, and they were the
same. No key: the lines are not messages until C3 and K4 make them one (Train 2 and 3). Each entry's `why` says so.
Nothing else changed in English: the bidi check, the readiness wait, the contract and the English diff's detail are
the harness's, and `chat-list-reel` is drawn the same on both builds.

## Left

Nothing in M1a's list: every item of the Owns list is done and every check of the Checks list passed on the
handover.

## For the conductor

1. **The food rows' `isolate()` is temporary.** It goes when C3 (coach `components/client-nutrition.tsx`, now
   `:543,549`; its `:546` title is the name alone, a whole text node, and needs nothing) and K4 (client
   `(tabs)/nutrition.tsx`, now `:379,388`, and `nutrition/search.tsx:90`) make each line one message of their
   catalogue, kind `assembled`, with the name as an argument (`TRAINS.md` Follow-ups already says so). When they do,
   the 36 entries of `m1a.json` are superseded by theirs. Owners: C3 (Train 2), K4 (Train 3).
2. **Loading placeholders.** `waitReady` now counts `testID="loading"`; the placeholders that still have only
   `accessibilityLabel="Loading"` are listed in `TRAINS.md` Follow-ups for C2, C3, C4, C5, C6, C7, K1, K2, K3 and K4,
   who add the test id when they move the label into a catalogue. Nothing new.
3. **Two call screens for one ringing call (coach).** When the call screen is opened by its address
   (`/call?id=...&incoming=1`), the coach inbox's `ring()` (`apps/coach/src/lib/chat-live.tsx:229-235`) can push a
   second one for the same call, because `currentCall()` is not set until the first screen has started. In the harness
   only the `rtl` suite's `call` case met it (one run of three with the spec's locator); outside the harness it needs
   the same order, the screen opened by its address while the inbox hears the same call ring. M1a's suite waits for the
   visible screen. Owner: C2 (`src/lib/chat-live.tsx` is in its list, PLAN.md C2); the client's copy is K5's and was
   not seen to do this.
4. **`my_chats` has no `shared_reel` column.** The Chats list knows a reel by the database's words "🎬 Reel"
   (`lib/stand-ins.ts:37`, X3); `chat-list-reel` follows the database and covers that. Nothing to do unless a later
   migration adds the column.
5. **The 34 KNOWN entries left** are none of M1a's five functions (`book_series`, `book_slot`, `cancel_my_session`,
   `finish_workout`, `my_plan_workout_v2`, `my_nutrition_plans` and the seed values, among others); each names its
   reason in `contract.mjs`. Owner: the packages of those screens, or a later harness follow-up.
