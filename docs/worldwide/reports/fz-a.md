# FZ-a. English review of the shared, server and store catalogues: report

- **Package.** FZ-a (PLAN.md "#### FZ-a, FZ-b, FZ-c. English review", Train 4, wave 4.1; TRAINS.md at 617f8d6).
- **Branch.** `worldwide-fz-a`, from 617f8d6.
- **Handover commit.** `31a56d744eceaf2dae1e313221f94e0b44a705bd` (after the second review; the earlier handovers were
  `b9ab9ee` and `2bcaecf`).
- **Files.** `i18n/en/{shared,content,format,language,server,store}/**` (11 files) and
  `docs/worldwide/english-changes/fz-a.json`. No app code, no snapshot, nothing in `e2e/known.json`.
- **Outside Owns** (the loan in TRAINS.md, "Loans (wave 4.1)", commit b5028fc on `worldwide-merge-4`):
  - `apps/client/tests/social-keys.test.ts` and `apps/coach/tests/social-keys.test.ts`, lines 96, 171-173 and 193, alike
    in both: they state the new English of three messages.
  - `store/listings/en.json`: "to accept" is "to approve" in six texts (Play, Apple and Microsoft, client and coach).

## 0. Fix rounds after the reviews

**Second review (this round, commit `31a56d7`).** Both findings were right and are fixed, with the script the last
version of this report carried in its section 6, run unchanged:

- **Blocking, `shared/social.json`.** `comments.lettersLeft` says "# character left / # characters left",
  `share.sendFailed` says "Check your connection and try again.", and `stories.storyNew` has curly apostrophes, so a
  seen and an unseen story now read alike. Both test copies changed with them.
- **Minor, the store descriptions.** "sent to your trainer to approve" and "sent to you to approve" in
  `store/listing.json` and `store/listings/en.json`.
- **Correction.** The last version said that no loan of the test file was recorded. It was, in b5028fc (07:04 UTC), on
  `worldwide-merge-4`; I had not looked there.

**First review (`2bcaecf`).** `stories.story` got its curly apostrophe. The finding about `english-base.test.mjs` had
nothing for FZ-a.

## 1. What changed

All 30 files (1,247 messages at the base) were read. Every message already had a note and a fit class.
`errors/app.json`, `native`, `site`, `server/email.json`, `server/calendar.json`, `store/whatsNew.json`,
`legal/chrome.json` and most of `content` needed nothing.

- **English on screen** (`fz-a.json`, 224 entries; 9 messages have `screen` "", as no harness state shows them, so only the unit tests and the checks saw those):
  - "Check your connection and try again." for "Check your internet" and "Check your internet connection" (glossary).
  - "Couldn't" for "Could not", 13 messages. FZ-g left the choice open; "Couldn't" stood in 149 messages, "Could not" in 48.
  - "phone settings" for the phone's own settings: the call screen's and the barcode scanner's button now both read
    "Open phone settings" (19 graphemes; the call label's `max` is 20).
  - Curly apostrophes in `shared.social`: `seeProfile`, `comments.options`, `share.chatsFailed`, `stories.story`,
    `stories.storyNew`.
  - "characters left" for "letters left" under a comment (DECISIONS.md:60-62).
  - "to approve" for "to accept" of a requested time, in the two Play descriptions (glossary).
- **References where a sentence quotes a label, English the same:** Settings (`social.block.*`, `language.picker.later`),
  Automatic (`format.app.page.kept`), the Verified badge (`notices.verified.body`, `unverified.*`), and "Needs you" and
  "Requests" in the coach's store description.
- **TRAINS' items for FZ-a:** `notify.messageText.off` quotes `{@server.push.chat.newMessage}` and
  `messageText.placeholder` is gone; the notes that called Settings a tab are right, and `label.settings` is a `header`
  (`label.notifications` too: it is also a page title). `legal.chrome.part.sections` keeps its `ltr` numbers.
- **Argument kinds:** `money.spoken` `{currency}`, `page.automaticRegion` `{region}` and `zone.usePhone` `{city}` were
  declared `name`, so translators were told "A person's name. Their gender is unknown". They are `text`.
- **Notes:** the template workouts say to write the template's name as its own key does; food notes say "packaging"
  where "pack" could read as a pack of sessions; `farmersCarry` explains its straight apostrophe.

## 2. Checks

UTC, 25 December 2026, on the handover commit.

| Check | Command | Result | Time |
|---|---|---|---|
| Catalogues | `node i18n/tools/check.mjs` | pass: 4,476 messages, 0 errors, 0 warnings | seconds |
| English | `node i18n/tools/check.mjs --locale en` | 0 errors; 15 `digits` warnings, the same as at the base, 11 in the coach's and client's files and 4 in `legal/short.json` (binding) | seconds |
| Glossary | `node i18n/tools/check.mjs --glossary en` | 0 errors, 0 warnings | seconds |
| Store | `node i18n/tools/build.mjs --store --check`, `node store/check.mjs` | pass | seconds |
| Unit tests | `npm run i18n`, then `npm test`, in each app | pass: client 355, coach 410 | seconds |
| Gate | `node scripts/worldwide-gate.mjs --strict --workers 2` | pass (exit 0) | 20 min 16 s, 12:40 to 13:00 |
| English diff, client | `node e2e/run.mjs english --base 617f8d6 --id fz-a --app client --shard 1/2 --workers 2`, then `2/2` | pass: 980 and 979 screens, none flaky | 13:00 to 13:43, 13:43 to 14:26 |
| English diff, coach | the same, `--app coach` | pass: 1,190 and 1,189 screens, none flaky | 14:26 to 15:22, 15:22 to 16:18 |
| Extra: pseudo-locales, on `b9ab9ee` only | `node e2e/run.mjs sweep --app <app> --screens 'chat-call*'`, `'notify*'` and `'settings*'`, `--locale en-XA --locale ar-XB` | pass: 1,416 screens | 04:46 to 05:21 |

The diff's run passes when the listed changes explain every difference; the entries were made from the words in
`e2e/snapshots/en`, so each entry with a screen (71 screen names) names words that screen showed at the base.

## 3. Readings

- **`shared.notices.report.kept` keeps "Community rules"**, against the glossary. `lib/news.ts` `noticeWords()` shows the
  key only when its English equals the sentence the database stored (`20261015090000_owner_centre.sql`). With a capital R,
  every reader in another language would have got the stored English. This is the "stored value" rule of the spec; the
  note tells translators to use the document's name.
- `shared.chat.call.media.other` keeps "your settings": it shows on phones and in browsers.
- "Connect to the internet" (`legal.chrome.gate.overdue`) and "couldn't reach the internet" (`shared.offline.body`) stay:
  they mean the internet itself.
- `format.app.hours.overlap` keeps "overlaps": two ranges of opening hours, not a clash in the calendar.
- M4c's keys were not touched. In `shared/notices.json` and `server/push.json` only other keys' own lines changed;
  `legal/chrome.json` did not change.

## 4. For the conductor

1. **Nothing is held back.** The script of the last version has been run: do not run it at the merge.
2. `store/listings/en.json` changed here, so any other branch that touches it needs care.
3. **Glossary `differs`.** Done, can be removed: `phoneSettings` (all three), and the `shared.*` keys of `connection`.
   `communityRules` / `shared.notices.report.kept` stands on purpose (section 3).
4. **"Couldn't" or "Could not".** FZ-b and FZ-c own the rest of the 48; the three should agree at the merge. The generated
   `errors/server.json` stays as it is.
5. `coach.frame.title.needsYou` and `.requests` are now quoted by the store text: if FZ-b changes either, the store build
   stops until `store/listings/en.json` says the same.
6. Nothing to add to `e2e/known.json`.
7. The commits carry this session's own trailer (Claude Opus 5.6), as "Notes for Train 4" allows, except `2bcaecf`,
   which carries the Fable 5.1 one by mistake.

## 5. Left

Nothing of the spec.
