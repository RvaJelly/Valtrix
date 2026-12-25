# FZ-a. English review of the shared, server and store catalogues: report

- **Package.** FZ-a (PLAN.md "#### FZ-a, FZ-b, FZ-c. English review", Train 4, wave 4.1; TRAINS.md at 617f8d6).
- **Branch.** `worldwide-fz-a`, from 617f8d6.
- **Handover commit.** `b9ab9eef1d0cf3a7cc91e6ae26bc22edbac0ede7`.
- **Files.** `i18n/en/{shared,content,format,language,server,store}/**` (11 files) and
  `docs/worldwide/english-changes/fz-a.json`. No code, no test, no snapshot, nothing in `e2e/known.json`.

**Not all of the review is in.** Four messages keep today's English because a test outside this package's files states
it. They are ready to apply at the merge (section 4, item 1). One of them is the "characters left" default of
DECISIONS.md.

## 1. What changed

All 30 files (1,247 messages at the base) were read. Every message already had a note and a fit class.
`errors/app.json`, `native`, `site`, `server/email.json`, `server/calendar.json`, `store/whatsNew.json`,
`legal/chrome.json` and most of `content` needed nothing.

- **English on screen** (`fz-a.json`, 166 entries; 7 messages have `screen` "", as no harness state shows them, so only the unit tests and the checks saw those):
  - "Check your connection and try again." for "Check your internet" and "Check your internet connection" (glossary).
  - "Couldn't" for "Could not", 13 messages. FZ-g left the choice open; "Couldn't" stood in 149 messages, "Could not" in 48.
  - "phone settings" for the phone's own settings: the call screen's and the barcode scanner's button now both read
    "Open phone settings" (19 graphemes; the call label's `max` is 20).
  - Curly apostrophes in `shared.social`: `seeProfile`, `comments.options`, `share.chatsFailed`.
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

UTC, 24 and 25 December 2026, on the handover commit. The machine was shared (load 17 to 35 on 4 CPUs).

| Check | Command | Result | Time |
|---|---|---|---|
| Catalogues | `node i18n/tools/check.mjs` | pass: 4,476 messages, 0 errors, 0 warnings | seconds |
| English | `node i18n/tools/check.mjs --locale en` | 0 errors; 15 `digits` warnings, the same as at the base, 11 in the coach's and client's files and 4 in `legal/short.json` (binding) | seconds |
| Glossary | `node i18n/tools/check.mjs --glossary en` | 0 errors, 0 warnings | seconds |
| Lint | `npx expo lint --no-cache`, both apps | pass | |
| English diff, client | `node e2e/run.mjs english --base 617f8d6 --id fz-a --app client --shard 1/2 --workers 2`, then `2/2` | pass: 980 and 979 screens, none flaky | 22:43 to 00:11, 00:12 to 01:29 |
| English diff, coach | the same, `--app coach` | pass: 1,190 and 1,189 screens, none flaky | 01:29 to 03:06, 03:06 to 04:17 |
| Gate | `node scripts/worldwide-gate.mjs --strict --workers 2` | pass (exit 0) | 25 min 50 s, to 04:46 |
| Extra: pseudo-locales | `node e2e/run.mjs sweep --app <app> --screens 'chat-call*'`, `'notify*'` and `'settings*'`, `--locale en-XA --locale ar-XB` | pass: 1,416 screens | 04:46 to 05:21 |

The diff's run passes when the listed changes explain every difference; the entries were made from the words in
`e2e/snapshots/en`, so each entry with a screen (48 screens) names words that screen showed at the base.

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

1. **Four messages held back.** `apps/{client,coach}/tests/social-keys.test.ts` (identical, not in FZ-a's list) states
   their old English, so changing them fails `npm test` in both apps. I asked the main conversation on 24 December whether to edit it and had no answer by the handover.
   To apply, change these together:

   | Key in `i18n/en/shared/social.json` | New text | Test line (both copies) |
   |---|---|---|
   | `comments.lettersLeft` | `{count, plural, one {# character left} other {# characters left}}` | `:171-173` "1 character left", "0 characters left", "50 characters left" |
   | `share.sendFailed` | `Couldn’t send it. Check your connection and try again.` | `:96` |
   | `stories.story` | `{who, select, named {{name}’s story} other {Voltrix member’s story}}` | none |
   | `stories.storyNew` | `{who, select, named {{name}’s story, new} other {Voltrix member’s story, new}}` | `:193` "Layla Haddad’s story, new" |

   and add their `change` entries, by screen:
   - `lettersLeft`, both apps: `social-comments-counter` ("letters left"), `social-comments-counter-one` ("letter left").
   - `sendFailed`, both apps: `social-share-failed`.
   - `story` and `storyNew` ("'s story" becomes "’s story"), client: `announcements-home-arabic`, `announcements-home-older`, `announcements-home-zulu`, `blocks-link-switch`, `booking-home-cancelled-two`, `booking-home-cancelled`, `booking-home-invite-accept-failed`, `booking-home-invite-decline`, `booking-home-invite`, `call`, `chats-join-home`, `health-saved-older`, `health-saved`, `home-no-language-columns`, `home`, `notify-home`, `social-stories`, `start-home-afternoon`, `start-home-code`, `start-home-email-copied`, `start-home-evening`, `start-home-invited`, `start-home-lerato`, `start-home-long-email`, `start-home-new`, `start-home-no-names`, `start-home-nothing-booked`, `start-home-pounds`, `start-home-request-answered`, `start-home-request-withdraw`, `start-home-request`, `start-home-sessions-failed`, `start-home-today-failed`, `start-home-trainer-books`, `start-home-waiting-two`, `start-home-waiting`, `start-home-workout-discard`, `start-home-workout-going`, `start-home-workout-old`, `start-home-workout-unsaved`.
   - The same, coach: `announcements-home-arabic`, `announcements-home-older`, `announcements-home-zulu`, `home-last-day`, `home-live-call`, `home-new-trainer`, `settings.home-ghost`, `social-stories`.

   The screens come from `e2e/snapshots/en`. With `story` still straight, `comments.options` beside it is already curly.
2. **Store descriptions: "to approve" for "to accept"** (glossary `approve`) is not made. The build demands that
   `store/listings/en.json` says the same as `i18n/en/store/listing.json`, and that file is not FZ-a's. In both, for the
   Play `fullDescription`: client "or sent to your trainer to accept" becomes "to approve"; coach "or sent to you to
   accept" becomes "to approve". The Apple and Microsoft texts of `en.json` say the same line.
3. **Glossary `differs`.** Done, can be removed: `phoneSettings` (all three), and the `shared.*` keys of `connection`
   except `shared.social.share.sendFailed`. `communityRules` / `shared.notices.report.kept` stands on purpose (section 3).
4. **"Couldn't" or "Could not".** FZ-b and FZ-c own the rest of the 48; the three should agree at the merge. The generated
   `errors/server.json` stays as it is.
5. `coach.frame.title.needsYou` and `.requests` are now quoted by the store text: if FZ-b changes either, the store build
   stops until `store/listings/en.json` says the same.
6. Nothing to add to `e2e/known.json`.
7. The commits carry this session's own trailer (Claude Opus 5.6), as "Notes for Train 4" allows.

## 5. Left

Items 1 and 2 of section 4. Nothing else of the spec.
