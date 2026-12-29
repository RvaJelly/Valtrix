# tr-st-g1: group g1 in Sesotho

Train 5, step 2. Base e29db85, branch `worldwide-tr-st-g1`. Handover commit: 30e82784deee3e5c94d27bddc18a190aaaab8755.

## 1. What changed

Ten new files, `i18n/tr/st/shared/` `account`, `blocks`, `calendarLink`, `chat`, `food`, `hold`, `notices`, `notify`,
`offline` and `social`: 608 messages, `by: "mt"`. The five `translate: false` messages of `hold` (three email subjects, two
preview labels) have no entry. No English, code, glossary, style guide or other group changed.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale st --group 1` | pass: 608 translated, 0 missing, 0 stale, 0 errors, 46 warnings (92 on the first pass) | 4 s |

The translations are machine work. No Sesotho speaker has read them, and they were not looked at on a screen.

## 3. Hard choices

- **“You said” and “They said” in a chat.** Both are “O itse” in writing. Screen readers now hear “Wena o itse …” and
  “Yena o itse …”; the same for photos and reels.
- **Status after a message.** The words agree with the thing sent: “O rometswe” (molaetsa), “Se rometswe” (senepe), “E
  rometswe” (reel). A photo or reel that was read is “bonwe” (seen). The ticks in the Chats list take the bare “Badilwe” and
  “Rometswe”.
- **Unread messages** in a spoken row of the Chats list are “melaetsa e metjha” (new), shorter than “e sa balwang”.
- **Why something was removed** (`notices.reason.*`). “It” may be a reel, story, comment, photo or profile, of different
  noun classes, so most sentences are impersonal: “Ho hlorisitswe motho.” Exceptions: “E ne e le spam.” and “… hore re e
  tlose.”
- **`notices.report.kept`.** “It doesn’t break the Community rules” moved inside the `select`, so it agrees with “setori”.
- **Blocking.** “You won’t see each other’s …” is said both ways: “O ke ke wa bona … tsa hae, mme le yena a ke ke a bona tsa
  hao.” A person is “mo”, “tlelaente” takes “e” and “setho” takes “se”.
- **Intimate images** are “dinepe tsa bofeela kapa tsa thobalano” (of nakedness or sex). No settled phrase is known to me.
- **On and off** are “bula / kwala”, “di butswe / di kwetswe”, for notifications, camera, microphone and sound. The torch is
  “kgantsha / tima lebone”.
- **`stories.yours`** is “Setori sa ka” (my story): “Setori sa hao” is 13 characters and `max` is 12.
- **“Send report”** is the verb “Tlaleha”, because the glossary keeps the noun “tlaleho” for the weekly check-in.
- **“Subscribe”** is “lefa ka kgwedi”; “your records stay” is “dintlha tsa hao di bolokehile” (are safe).
- **Owner centre** stays English in `social.owner.open`: those pages are English only.
- **Calorie ring** (`max` 12): “kcal jelwe”, “kcal ho feta”, “kcal setse”, without the concord for room.
- **Notes from Voltrix** are marked “(Senyesemane)”, as their notes ask.

## 4. Warnings left for the fixer (46)

35 are length, given as width of budget; rewording further would have dropped meaning or, for `list.failed.message` and
`checkInternet`, the style guide’s fixed sentence about the connection.

| Message (`shared.`) | Kind | Width, or why it stands |
|---|---|---|
| `blocks.leave.leave` | glossary | to go off a page is “tswa” (the glossary’s own note on “tlohela”) |
| `blocks.leave.title` | glossary | the glossary’s own sentence for this question |
| `blocks.notFound.message` | length | 33.5 of 33.3 (body) |
| `blocks.verified.hint` | length | 29.0 of 26.0 (body) |
| `blocks.verified.label` | length | 20.8 of 17.9 (chip) |
| `calendarLink.confirmOff.message` | length | 39.4 of 34.4 (body) |
| `calendarLink.elsewhere` | glossary | only product names hold “Calendar” |
| `calendarLink.google` | glossary | only the product name holds “Calendar” |
| `calendarLink.intro` | glossary | only product names hold “Calendar” |
| `calendarLink.toast.copied` | length | 14.1 of 11.5 (body) |
| `calendarLink.toast.new` | length | 14.9 of 14.6 (body) |
| `chat.bubble.mine.photo` | length | 29.8 of 29.2 (body) |
| `chat.bubble.mine.text` | length | 22.3 of 21.9 (body) |
| `chat.call.control.mute` | length | 11.9 of 10.0 (button) |
| `chat.call.control.unmute` | length | 11.2 of 10.0 (button) |
| `chat.call.end.answerFailed` | length | 58.8 of 55.2 (body) |
| `chat.call.end.ended` | length | 11.9 of 11.5 (body) |
| `chat.call.end.missed` | length | 14.9 of 12.5 (body) |
| `chat.chat.photoReady` | length | 41.7 of 40.6 (body) |
| `chat.chat.voiceCall` | length | 27.5 of 27.4 (button) |
| `chat.list.failed.message` | length | 41.7 of 37.5 (body) |
| `food.chart.empty` | length | 20.1 of 19.8 (body) |
| `food.scan.intro.body` | glossary | the product’s packaging, “pakete” (glossary note on “pack”) |
| `hold.button.email` | length | 15.6 of 15.5 (button) |
| `hold.maintenance.back` | length | 14.1 of 11.5 (body) |
| `hold.noteFromVoltrix` | length | 24.6 of 22.8 (row) |
| `hold.reason.privacy` | length | 67.0 of 64.6 (body) |
| `hold.reason.safety` | length | 74.4 of 74.0 (body) |
| `hold.reason.sexual` | length | 73.7 of 67.7 (body) |
| `notices.noteFromVoltrix` | length | 24.6 of 22.8 (row) |
| `notices.reason.sexual` | length | 61.0 of 59.4 (body) |
| `notices.recordsStay` | length | 42.4 of 41.7 (body) |
| `notices.trialEnded.body` | length | 61.0 of 58.3 (body) |
| `notices.trialEnded.titleStore` | glossary | the term is there with a possessive inside it: “Matsatsi a hao a mahala” |
| `notify.ask.sessions.client` | length | 52.8 of 48.2 (row) |
| `notify.ask.updates.coach` | glossary | “ditlelaente tse ntjha” (new clients), shorter; “tse ikopanyang le wena” went over the row budget |
| `notify.choice.updates.coach` | glossary | as above |
| `notify.messageText.off` | glossary | the word comes from `server.push.chat.newMessage` (another group), not translated yet |
| `notify.privacy` | length | 77.4 of 74.0 (body) |
| `notify.quiet.sheetUntil` | length | 12.6 of 12.3 (header) |
| `notify.reminder.off` | punctuation | the › is the path sign of the English, not a quotation mark |
| `social.checkInternet` | length | 41.7 of 37.5 (body) |
| `social.comments.post` | length | 14.9 of 14.3 (button) |
| `social.likers.failed` | length | 18.6 of 13.5 (body) |
| `social.report.sendFailed` | length | 68.4 of 63.5 (body) |
| `social.share.copied` | length | 14.1 of 11.5 (body) |

## 5. For the glossary, the style guide and native review

- Words used here that the glossary lacks. Other groups need the same ones: phasewete (password), browser, maekrofono
  (microphone), khamera, skrine, khomphutha, webosaete, kopitsa (copy), kgomaretsa (paste), sekena (scan), linki, modumo
  (sound), letshwao (badge), ntjhafatsa (update), phetolelo (version), mohala wa thuso (helpline), lengolo (qualification).
- Least sure, for a native speaker first: “kgomaretsa”, “sekena”, “maekrofono”, “diseneke”, the wording for intimate images,
  “ho intsha kotsi” (self-harm), “ho sotla” (bully) against “ho hlorisa” (harass), and the helpline text.

## 6. For the conductor

- `i18n/groups.json` and the brief say 561 messages for g1; its files hold 613, of which 608 are translated.
- `notify.messageText.off` quotes `server.push.chat.newMessage`, so it is complete only once that group is merged.
- The first commit carries the trailer the brief gave; the later ones name the model that did the work.

English changes: none.
