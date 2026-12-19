# M2a. Train 2 merge follow-ups (the gate, the fake and the harness): report

- **Package.** M2a, Train 2 merge follow-ups (docs/worldwide/PLAN.md "#### M2a.", "Rules for every package";
  TRAINS.md Train 2 as of c2d5c68).
- **Branch.** `worldwide-m2a`, from `c2d5c68204d6c0625c1a1864ac5bf9d044b5e761`. Commits, in order: `53d2515` (the fake
  answers single values as JSON and computes `clients.app_status`; C1's and C2's hooks go), `94a9c8a` (a time limit per
  screen, a DIFF's evidence, blank-on-base entries, the clock race, the reel spinner settle), `cccf381` (`booked_by` as
  a profile id, specialties as stored English, v2 and the `'everyone'` audience in the base, `use_voltrix_template`
  v1), `df082f3` (owner announcement translation states), `406f182` (Settings failure states), `dd7a3bd` (the banner
  reads v2 first; `testID="loading"` on the chat and comments loading views), `b315431`, `adf248c` and `ddc9993`
  (`m2a.json`), `a76905c` (a screen whose act throws fails by name and the run goes on), `266e7f7` (`m2a.json`) and
  `6a1cc0a` (`money-sell-sold*` wait for the sheet's counts). This report is committed alone after the handover.
  Nothing force-pushed, no history rewritten.
- **Handover commit.** `6a1cc0ab391f797acae3c984332e72cb4900cf96` (`6a1cc0a`).
- **Files.** `git diff --name-only c2d5c68 6a1cc0a` lists 32 files, all on M2a's Owns list: the fake
  (`postgrest.mjs`, `server.mjs`), the fixtures (`base.mjs`, `base/functions.mjs`, `coach-home.mjs`,
  `coach-money.mjs`, `coach-records.mjs` (the `booked_by` line only), `coach-settings.mjs`, `coach-start.mjs`,
  `shared-announcements.mjs`), the screens (`coach/{home,start,money,settings,announcements}.mjs`,
  `client/announcements.mjs`), the lent `e2e/lib/{english,harness,browser}.mjs`, `e2e/suites/sweep.mjs`,
  `e2e/tools/contract.mjs`, four test files (new cases only; `run.test.mjs` lines 48-50 untouched), both apps'
  `announcement-banner.tsx`, `chat/[id].tsx` and `comments-sheet.tsx` (the loading view's testID line only) and
  `m2a.json`. `e2e/fake/strict.mjs`, `e2e/suites/rtl.mjs`, `e2e/known.json`, the
  catalogues and `e2e/lib/hooks.mjs` are unchanged.

## 1. What changed

- **Single values as JSON.** `e2e/fake/postgrest.mjs` `handleRpc`: a function's string answer goes out as
  `JSON.stringify(body)` with `application/json; charset=utf-8`, as PostgREST does (a HEAD stays bodiless). Every
  string-answering handler in the base (`invite_code`, `invite_shared`, `answer_request`, `start_my_trial`,
  `answer_booking`, `current_terms_version`, `signup_check` and the rest) goes through this one path, so none needs
  its own fix. Case in `e2e/tests/fake.test.mjs` (supabase-js reads `invite_code` as "K7QM2XJ9"; the raw body is
  `"K7QM2XJ9"` with a JSON content type; two more string functions). C2's `approveAnswersJson` (`coach-home.mjs`) and
  its use in `home-request-approved`, and C1's `textAnswers` (`coach-start.mjs`) with its six uses in
  `screens/coach/start.mjs`, are removed.
- **Computed fields.** A fixture module may export `computed: { <table>: { <field>: (row, ctx) => value } }`
  (`server.mjs` merges them, a second definition of a field is an error naming both fixtures; `createRest` takes
  them). A select that names the field (also aliased and inside an embed) gets the function's value, null when no
  function is given, as before; `*` leaves it out, as PostgREST does for a computed column. Filters and order on a
  computed field are not modelled (no screen uses them). `base/functions.mjs` defines `clients.app_status` with the
  base's `appStatus()` (the trainer's own clients; null for others). C1's `appStatuses` hook and its four uses are
  removed. Cases in `e2e/tests/strict-fake.test.mjs` (a planted table: alias, embed, `*`, null without a function,
  duplicate error; the real schema: Sipho `joined`, Pieter `not_on_app`).
- **A time limit per screen.** `e2e/suites/sweep.mjs` `sweepOne` races the screen against `SCREEN_TIMEOUT_MS`
  (180 s, or `state.timeout`). A screen that runs out fails by name as `timeout` ("no result after 180 s, while
  <step>": opening and waiting for ready, checking, recording or closing), its context is closed (bounded at 10 s) and
  the run goes on. `english.mjs` fails such a screen as `english-timeout` in every mode and never writes it as a
  snapshot. A screen whose act throws (a click on a button that stays disabled) fails the same way, as `error`
  (`english-error`) with the error's first line and the step, and its page is closed: before, it stopped the whole run
  and left its page open, so closing the app's server waited for ever (the second `english --base` run sat idle from
  13:04 to 13:20 on `programs-program-given`, C6's state, whose Give button stayed disabled under load; it passed
  twice alone at 13:25). Cases in `ready.test.mjs` (a hung act fails in about 4 s by name, a throwing act by name;
  a normal screen is unaffected) and `run.test.mjs`.
- **A DIFF keeps its evidence.** On a DIFF in `--base`, `english.mjs` writes `<screen>.png` (this checkout's),
  `<screen>.base.png` and `<screen>.diff.png` (the differing pixels in red on a faded copy; none when the sizes differ)
  under `out/english-base/<app>/en/<width>/`. `diffEvidence()` is exported and tested.
- **A screen blank on the base.** A new entry kind `blank`: it names a screen that shows no text and no dialog on the
  base (a crash); with the base's recording blank, the screen is taken as it is. Once the base shows the screen, the
  entry explains nothing. `applied()` skips it. Header of `english.mjs`; case in `run.test.mjs`.
- **The clock race.** `harness.mjs` `pauseClock()`: reads the page clock, pauses at the record time or, when the page
  is already past it, `PAUSE_MARGIN_MS` (250 ms) after now, and retries up to five times on "Cannot fast-forward to the
  past" (any other error throws). A late page is noted as before. Unit case in `ready.test.mjs`.
- **Reel spinner settle.** `browser.mjs` `settle()`: after the pause, `waitReady` is retried (up to five times) while a
  reel spinner (`[data-testid="reel-view"] [role="progressbar"]`) is in view, so a reel is not recorded mid-load.
  Case in `ready.test.mjs`.
- **Loading views.** `testID="loading"` on the loading view of `chat/[id].tsx` (`shared.chat.chat.loading`) and
  `comments-sheet.tsx` (`shared.social.comments.loading`), in both apps (twins). English does not change.
- **`sessions.booked_by`.** A profile id or null, as the database has it (round3.sql:305; null when the trainer
  booked, round3.sql:296): the five base rows the trainer booked are null and the two the client booked are Lerato's
  profile id (`base.mjs`, with a comment); `answer_booking` writes the request's `user_id`, `book_series` null,
  `book_slot` the caller; `booked_by_me` compares with the caller; `coach-home.mjs`, `coach-money.mjs` and
  `coach-records.mjs:155` follow. `contract.mjs` loses KNOWN rows 201 to 207 and `WHY.bookedBy` (34 known differences
  before, 27 now).
- **Specialties.** The base trainers' specialties are the stored English (`['Strength', 'Weight loss']`,
  `['Strength']`; DESIGN 7.7), with a comment.
- **v2 in the base; `'everyone'`.** `current_announcements_v2` moves from `shared-announcements.mjs` into
  `base/functions.mjs`, beside v1, both on one `liveAnnouncements()` that filters on the app's audience or
  `'everyone'` (owner_centre.sql:1531), not `'both'`. v2 gives the row's translation in the caller's profile language,
  with `locale`. `contract.mjs` calls v2 as Thandi (coach) and Sipho (client); `shared-announcements.mjs`'s contract
  calls now run `with: 'shared-announcements'`.
- **The banner calls v2 first** (both apps, twins): `current_announcements_v2` first; on PGRST202 only,
  `current_announcements`; any other error shows nothing. The client-side translation of v1 rows and the account
  language dependency are gone. The language suite passes (in the gate).
- **`use_voltrix_template` v1** makes a workout for a workout template (the name given, else the template's first
  workout, else its name; the program given must be the trainer's, else `programNoLongerAvailable`), a program for a
  program template, and refuses `templateNoLongerAvailable` for a template it does not find. Two more contract calls
  (with `coach-programs`); the KNOWN entry for template ...0501 stays (still refused by the database).
- **Owner announcement failures** (both apps' `announcements.mjs`, via `shared-announcements.mjs`):
  `announcements-owner-translations-failed` (owner_announcement_translations aborted: "Couldn’t load the
  translations." with Try again), `-older` (404 PGRST202: "Translations need the latest database…") and `-unsaved`
  (the message saves, the translations save is aborted: "The message is saved, but not its translations. …"). The
  abort hook now gets the request body (`server.mjs` `attach`), so it can abort only the save that carries
  translations.
- **Settings failure states** (`screens/coach/settings.mjs`, `fixtures/coach-settings.mjs`):
  `settings.profile-wait-failed` (the profile cached, then the profile select aborted: ProfileWait's failure with
  Try again), `settings.profile-location-denied` (the browser's permission and position stubbed to denied: the web
  wording), `settings.profile-location-failed` (position unavailable), `settings.profile-photo-failed` (the avatar
  upload answers 500: "The photo could not be saved.") and `settings.post-story-unreadable` (a file that is not an
  image: "Could not open that. Try another one.").
- **`money-exercises-failed`.** Nothing changed: at c2d5c68 (C5's code) the failed library shows its notice with no
  skeleton, so the state settles on both builds of `english --base c2d5c68` (`same` at 360, 390 and 1280). The build
  that never settled was the pre-C5 train base.
- **`money-sell-sold` flake.** `money-sell*` passed three sweeps in a row (section 2), but the third `english --base`
  run had `money-sell-sold-moved` at 390 px fail the same way (Sell pack disabled for 30 s). The cause: the state's
  `justBeforeRecording` pauses the page's clock, and a sheet whose two counts had not arrived by then could not get
  past it under load. `e2e/screens/coach/money.mjs`: `money-sell-sold` and `money-sell-sold-moved` now wait for the
  counts (`sell-booked-loading` gone, at most 20 s) before the clock stops.
- **The `rtl` call case.** `suite rtl` passed three times in a row under the sweeps' load (section 2), so `rtl.mjs`
  is unchanged.

## 2. Checks

All with `--workers 2` where the tool takes it; times UTC, 18 Dec 2026.

| Command | Result | When |
| --- | --- | --- |
| `node --test 'e2e/tests/**/*.test.mjs'` | passed: 115 tests, 114 pass, 1 skipped, 0 fail | 07:17:01-07:17:39 (and in the gate) |
| `node e2e/tools/contract.mjs` | passed: 27 known differences (34 at c2d5c68: rows 201-207 gone) | 12:11:41-12:11:55 (13.3 s; and in the gate) |
| `node e2e/run.mjs sweep --screens 'programs-template*' --locale en --locale en-XA --locale ar-XB` | passed, 99 ok | 07:01:06-07:03:52, before the app commit (first, as rule 9 asks) |
| the same with `'start*'` | passed, 657 ok | 07:17:46-07:31:07 |
| `'home*'` | passed, 333 ok | 07:31:07-07:38:43 |
| `'money*'` | passed, 864 ok (`money-sell*` run 1) | 07:38:43-07:55:40 |
| `'settings*'` | passed, 738 ok (the five new states in all three locales) | 07:55:40-08:08:10 |
| `'announcements*'` (en, en-XA, ar-XB: the en-XA sweep O1 did not run) | passed, 198 ok | 08:08:10-08:13:29 |
| `'notify*'` | passed, 576 ok | 08:13:29-08:23:56 |
| `'social*'` | **failed**: 851 ok, 13 `clipped` in en-XA at 360 px, the same on c2d5c68 (section 4); nothing added to `known.json` | 08:23:56-08:41:52 |
| `node e2e/run.mjs sweep --screens 'money-sell*' --locale en --locale en-XA --locale ar-XB`, runs 2 and 3 | passed, 99 ok each | 08:43:21-08:45:28, 08:45:28-08:47:36 |
| `node e2e/run.mjs suite rtl`, three times in a row | passed, passed, passed | 08:47:36-08:49:39, -08:51:41, -08:53:50 |
| `node e2e/run.mjs suite language` | passed | 08:53:50-08:55:32 (and in the gate) |
| `node e2e/run.mjs english --id m2a --base c2d5c68`, run 1 (on `adf248c`; the apps' code is the handover's) | 3,183 compared, 3,176 same, 7 pixels-only DIFFs, no timeout: all on sheets that differ from themselves (section 3) | 09:43:23-11:51:29 |
| the 7 again, alone, without entries | 4 of the 7 same; `money-sell` 390 and `calendar-booking-preview-unsaved` 390 differed again (each width varies from run to run) | 11:51:38-11:54:43 |
| the same screens with the `pixels` entries (`money-sell*`, `calendar-booking-preview-unsaved`, `money-owed-mark-nothing`) | passed | 11:52:51-11:54:43 |
| `node e2e/run.mjs english --id m2a --base c2d5c68`, run 2 (on `ddc9993`) | stopped: `programs-program-given` (C6's state) threw (Give stayed disabled 30 s) and the run sat idle until stopped; this led to `a76905c` | 12:09:01-13:20:27 |
| run 3 (on `266e7f7`; app code the handover's) | 3,183 compared, 3,181 same, no text, tree, dialog or pixel DIFF, no timeout; 2 `english-error`: `money-sell-sold-moved` 390 and `programs-program-given` 1280 (Sell pack and Give disabled 30 s under load), the run going on past both | 13:38:42-15:49:41 |
| `node e2e/run.mjs sweep --screens 'money-sell*' --locale en --locale en-XA --locale ar-XB`, three times on `6a1cc0a` | passed, 99 ok each | 15:50:00-15:52:15, -15:54:35, -15:56:59 |
| `node e2e/run.mjs english --id m2a --base c2d5c68 --app coach --screens 'money-sell*'` on `6a1cc0a` | passed (33 screens) | 15:56:59-15:58:32 |
| the same with `--screens 'programs-program-given'` | passed (3 screens) | 15:58:32-15:58:44 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` on `ddc9993`, and on `266e7f7` (13:24:59-13:38:42) | **passed** (steps 1-5, 39 checks, none skipped; it ran both apps' `npm run i18n`, `npx tsc --noEmit`, `npx expo lint`, `npm test`, `node i18n/tools/check.mjs --twins`, `node i18n/tools/literals.mjs --check`, the e2e tests, contract, smoke, language and the rtl suites) | 11:54:54-12:09:01 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` on `6a1cc0a`, the handover commit | **passed** (steps 1-5, none skipped) | 15:58:44-16:13:27 |

The area sweeps, `rtl` and `language` ran on `dd7a3bd` to `adf248c` (the handover's app, fixtures and harness, but
for `a76905c`, which changes only what happens to a screen that throws, and `6a1cc0a`, which only adds a wait to two
`money-sell` states, swept again above). Before the gate, on the app commit: both apps' `npm run i18n` (coach 3,033 keys, client 1,136), `npx tsc --noEmit`,
`npx expo lint` (0 errors; coach 6 warnings as at c2d5c68, client warnings as at c2d5c68) and `npm test` (coach 401 of
401, client 280 of 280); `node i18n/tools/check.mjs --twins` (153 listed, 0 differ) and `node i18n/tools/literals.mjs
--check` passed. The `english` runs print `[agent-proxy] cdp.expo.dev ... 403` lines (Expo's optional devtools
fetch); nothing depends on them.

## 3. English changes (`docs/worldwide/english-changes/m2a.json`, 68 entries)

- **New states (11, kind `change`, before and after empty).** The three owner translation states in each app and the
  five Settings states. The app code is the base's, so `english --base` sees them the same on both builds; the
  entries name them, their texts and their keys (owner centre texts are English by decision 19, so those have none).
- **Fixture data that changes English (36 hunks on 18 screens, kind `change`).** `english --base` sweeps this
  checkout's fixtures on both builds, so it cannot see these; they matter for the snapshots (`english --train`). Found
  by sweeping every screen of both apps in `en` at 390 px with the c2d5c68 harness and with this one (08:58-09:38,
  1,032 screens the same) and checked at 360 and 1280 px: each entry turns the c2d5c68 recording into this one, and
  changes nothing in this one.
  - `booked_by` null for a session the trainer booked: the "Booked by …, in Voltrix" row goes from
    `calendar-session-12-hour`, `-delete`, `-done`, `-edit`, `-no-show`, `-price` and `session` (as a real database
    shows them). `calendar-session-booked-by-client` and `calendar-session-price-pack` still show the row.
  - `app_status` computed: `records-client-declined`, `-gone`, `-invited-account` and `-left` show their real statuses
    (declined, deleted their account, invite waiting, left) instead of "Not on Voltrix yet"; `start-invite-home`
    (after "Show on their Home again", which sets the invite back to waiting) shows Precious as not on Voltrix yet,
    where C1's hook kept her declined.
  - Specialties: the client's `trainers`, `trainer`, `blocks-verified` and `announcements-home-arabic`, `-older`,
    `-zulu` show "Strength" and "Weight loss" instead of "strength" and "weight_loss".
- **Sheets that differ from themselves (21, kind `pixels`).** The eight `money-sell*` states `c5.json` lists, plus
  `money-sell-example`; the Online booking preview sheet (`calendar-booking-preview`, `-unsaved`); the Mark paid sheet
  (`money-owed-mark`, `-failed`, `-nothing`, `money-mark-paid` and its six variants). Chips' letters a fraction of a
  pixel apart between two openings of the same code (TRAINS Train 2, "Train 4 (FX-a)": a sheet at a fractional
  position): run 1 had 7 such DIFFs (174 to 894 pixels), each the same when rerun alone at that width but for two that
  moved to another width, and run 2 had `money-owed-mark-failed` 1280 (811 pixels). The app code of these screens is
  the same on both builds; words, dialogs and trees the same. The Mark paid and preview states are listed beside the
  ones seen because they open the same sheets.

## 4. Left, and for the conductor

- **`social*` en-XA 360 clip, not M2a's.** `coach social-reel-mine`, `social-comments`, `-failed`, `-counter`,
  `-counter-one`, `-unsent`, `-options`, `-delete`, `-block`, `-report`, `-reported`, `-owner` and `social-menu-delete`
  fail `clipped [data-testid="reel-view"] div "[Ýöû one two three four ]" (177 px of text in 165 px)` in en-XA at
  360 px: the author line "You" on the trainer's own reel (`reel-view.tsx`, X4's). The same failure on a sweep of
  c2d5c68 with its own harness (`social-reel-mine` en-XA 360, 08:42). Not in `known.json` and not on any Train 2
  package's list; M2a may not add to `known.json`. Give it to the package that owns `reel-view.tsx` (let the author
  line take the width, or wrap) or add a known entry at the merge.
- **Sheets at fractional positions.** Train 4's FX-a item (round the sell-pack sheet's position) should cover every
  sheet (`components/sheet.tsx`): the Online booking preview sheet and the Mark paid sheet differ from themselves too.
  Then remove the `pixels` entries in `c5.json` and `m2a.json`.
- **Snapshots.** `english --train` at the merge reads `m2a.json`'s 36 fixture hunks for the 18 screens above.
- **`programs-program-given` (C6's state, `e2e/screens/coach/programs.mjs:214-223`, not M2a's).** The same flake as
  `money-sell-sold`: its act calls `justBeforeRecording` (which pauses the page's clock) before the give sheet's data
  has arrived, so under load Give stays disabled and the click times out (run 2 at 360 px, run 3 at 1280 px; it
  passed alone three times). Give its act the same wait as `money-sell-sold*` (for the sheet's loading row, or Give
  enabled) before `justBeforeRecording`. Any other state that pauses the clock before pressing a button that waits
  for data can do the same; with `a76905c` such a state now fails by name instead of stopping the run.
- `e2e/fixtures/coach-programs.mjs:341` (C6's) still answers one function with its own JSON Refusal; with the fake
  quoting strings, it can go (harmless as it is).
- `e2e/lib/{english,harness,browser}.mjs` were lent and are changed (section 1).
