# tr-xh-g1: group g1 in isiXhosa

Handover commit: 2a39bffaf3ac187ebbafc752f946909f176ee838 on `worldwide-tr-xh-g1`, from e29db85.

## 1. What changed

Ten new files, `i18n/tr/xh/shared/{account,blocks,calendarLink,chat,food,hold,notices,notify,offline,social}.json`:
608 messages, `by: "mt"` (the group's 561 counts repeated English once). The five `translate: false` messages of
`hold.json` are left out. No English, code, glossary or style change; nothing outside the package's files.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale xh --group 1` | exit 0: 608 translated, 0 missing, 0 stale, 0 broken; 0 errors, 122 warnings | 3.8 s, 2026-12-29 05:14 UTC |

The no-break spaces were also compared with the English, message by message, by a scratch script: same count in each.
No isiXhosa speaker, dictionary or corpus was consulted, and no screen was looked at.

## 3. Hard choices, for the reviewer

- "You" and "they" in the past tense are spelled the same ("uthumele"), so the spoken chat lines start with "Wena" for
  the reader and "Yena" for the other person (`chat.bubble.*`).
- Questions that confirm an action use "shall we": "Siwucime umyalezo?", "Simvimbe u-{name}?". The imperative with a
  question mark reads as an order.
- On and off are "vula" and "vala" (notifications, camera, sound, calendar link); "cima" is kept for delete, except
  the torch ("Cima isibane"). The calendar link's button is "Vala ilinki", beside "Vala" for Close.
- Signed out by Voltrix is "Ukhutshiwe", not "Uphumile", which says the person did it.
- Leaving a page is "phuma", as the glossary note on `leaveTrainer` says.
- "Digits" are "amanani"; a whole barcode or phone number is "inombolo".
- `account.code.short`, `code.sentTo` and `hold.appeal` carry words inside the plural branches, for the concord.
- `food.error.barcode` says "between {min} and {max}"; its two plural branches are the same.
- `hold.reason.underage` and `notices.reason.underage` say "Voltrix is for people aged…", without "accounts", to fit.
- `notices.freeAccess.ends.title` says "You use it free until {ends}": "kuphela" (ends) also means "only".
- `notices.reason.*`: "it" is the impersonal ku-, since what was removed may be of any class.
- `notices.*` "records" are "izinto ozibhalileyo": "irekhodi" is the glossary's personal best.
- `social.likers.title` is "Ithandwe ngaba" (liked by these): "Ithandwe ngu-" cannot stand alone as a title.
- `social.owner.open` keeps "Owner centre", a part of the app that is English only.
- `account.email.placeholder` is "igama@example.com" (igama: name).
- Sentences that name a button or page without quotation marks in English have “ ” here, because of the prefix.

Least sure, for a native speaker first: "ugaxekile" (spam), "ukuxhaphaza" (bullying), "izigrogriso" (threats),
"umnxeba woncedo" (helpline), "Vula ilizwi" (unmute), "ilungile" for "ready", "Kwenziwe" on a button that only closes.

## 4. Warnings left

122: 30 length, 1 punctuation, 91 glossary.

- Glossary (91). Most are the right term behind a prefix the stem match does not see: "yekhalenda", "yebhakhowudi",
  "ngesabelo", "kweseshoni", "ngemiyalezo", "zoluvo", "lwelungu". On purpose without the term: `blocks.leave.*`
  (phuma), `food.scan.intro.body` ("ipakethe", the packaging, as the glossary note says), `hold.title.signedOut` and
  `signedOut.body` (ukhutshiwe), `hold.reason.nudity` ("izinto ozifakileyo"), the two `reason.underage`,
  `offline.title` ("intanethi").
- Punctuation (1). `notify.reminder.off`: the › between two page names, as in English.
- Length (30):

  - `calendarLink.lastUsed`: 38.7 of 38.5 (body)
  - `calendarLink.toast.copied`: 11.9 of 11.5 (body)
  - `calendarLink.toast.new`: 16.4 of 14.6 (body)
  - `chat.bubble.mine.photo`: 31.2 of 29.2 (body)
  - `chat.bubble.mine.photoCaption`: 32.7 of 31.2 (body)
  - `chat.bubble.mine.reel`: 36.5 of 34.4 (body)
  - `chat.bubble.mine.reelPlain`: 33.5 of 30.2 (body)
  - `chat.bubble.mine.text`: 24.6 of 21.9 (body)
  - `chat.call.end.answerFailed`: 58.0 of 55.2 (body)
  - `chat.call.end.ended`: 12.6 of 11.5 (body)
  - `chat.call.end.missed`: 14.1 of 12.5 (body)
  - `chat.chat.error.load`: 69.2 of 67.7 (body)
  - `chat.list.failed.message`: 37.9 of 37.5 (body)
  - `chat.list.row`: 35.0 of 30.8 (row)
  - `hold.maintenance.back`: 14.1 of 11.5 (body)
  - `hold.reason.violence`: 58.8 of 58.3 (body)
  - `hold.suspended.until`: 35.0 of 32.3 (body)
  - `notices.failed`: 55.1 of 53.1 (body)
  - `notify.settings.saveFailed`: 28.3 of 26.0 (body)
  - `social.actionFailed`: 35.0 of 33.3 (body)
  - `social.checkInternet`: 37.9 of 37.5 (body)
  - `social.likers.empty.title`: 13.4 of 12.5 (body)
  - `social.likers.failed`: 17.9 of 13.5 (body)
  - `social.report.send`: 13.4 of 13.1 (button)
  - `social.share.chatsFailed`: 29.0 of 26.0 (body)
  - `social.share.copied`: 11.9 of 11.5 (body)
  - `social.share.link`: 11.9 of 11.5 (body)
  - `social.share.sendFailed`: 58.8 of 56.2 (body)
  - `social.share.shareFailed`: 64.7 of 64.6 (body)
  - `social.share.title`: 12.6 of 12.0 (header)

  The guide's fixed sentences ("Khangela uqhagamshelwano lwakho uze uzame kwakhona.", "Kukho into engahambanga
  kakuhle.", "Akukwazekanga…") account for eleven of them; six (`chat.bubble.mine.*`, `chat.list.row`) are heard, not
  seen. Look at `social.report.send` (button) and `social.share.title` (header) on screen first.

## 5. For the conductor

The glossary and guide do not settle these words, and other groups meet them too; the words used here:

- copy "kopa" ("ikotshiwe"), paste "ncamathisela", tap "cofa", search and check "khangela", turn on and off "vula" and
  "vala", app "i-app", spam "ugaxekile", ID "isazisi", qualification "isiqinisekiso", version "inguqulelo", update
  "hlaziya", screen "isikrini", "Not now" "Hayi ngoku", the "shall we…?" confirmation, and "“Label”" with ku-.
- "app" is not in the glossary's `same`, though the guide's loanword rule 3 allows only the words listed there.
- `--memory` keeps one translation per English text: g1's "Turn off" is "Vala ilinki" (`calendarLink.off`), "End call"
  is "Phelisa", and "Turn on" is "Zivule" (`notify.reminder.turnOn`, agreeing with izikhumbuzo). They suit their own
  screens only; do not copy them to other keys.
- The commits end with the model trailer this session was given, not the one in the task text.

English changes: none.
