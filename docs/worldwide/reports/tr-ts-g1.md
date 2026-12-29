# tr-ts-g1: group g1 in Xitsonga

Handover: f3e05b813daefae5ef3a348adf697886f00f2f70 on `worldwide-tr-ts-g1`, from e29db85. No English, code, glossary or style guide changed.

## 1. What changed

Ten new files in `i18n/tr/ts/shared/` (account, blocks, calendarLink, chat, food, hold, notices, notify, offline,
social): 608 messages, all `by: "mt"` (the task text says 561; the check counts 608). The five `translate: false`
messages of `hold.json` are left out.

## 2. Check

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale ts --group 1` | 0 errors, 104 warnings; 608 translated, 0 missing, 0 stale, 0 broken | 2026-12-29 06:16 UTC, 0m4.348s |

No speaker, dictionary or corpus was consulted: these are machine translations and need the native review.

## 3. Hard choices

- **Other person's messages (chat.bubble).** "You said" and "they said" are both "u te" in Xitsonga (only the tone
  differs), so the pronoun is written: "Wena u te…", "Yena u te…". "Read" of a photo or a reel is "voniwile" (seen).
- **"It" with no noun** (why something was removed) takes the neutral concord **swi**.
- **Khasimende takes ri, xirho takes xi**: "Khasimende ra wena a ri nge byeriwi", "Xirho xa Voltrix a xi nge byeriwi".
- **Quotes around quoted labels that are verbs**: "Yana eka “Nghena”", "“U kamberiwile”", "“Kambela nakambe”", where the
  English has none; without them the sentence reads as a verb. "Malulamiselo" and "Switiviso" are nouns and stay bare.
- **Meals**: Fihlulo, Swa nhlikanhi, Swa madyambu, Swakudyanyana (snacks), to fit the rows.
- **stories.yours** (12 letters at most): "Story: wena", since "Story ya wena" has 13.
- **Sent**: the short perfect "Rhumeriwe", like the glossary's "Khanseriwe"; **Read** (chat tick): "Hlayiwile".
- **Turn on / off**: "Lumeka" / "Tima" for notifications, camera, light and sound.
- **Safety texts**: self-harm "ku tivavisa", intimate image "xifaniso xa xihundla", nudity "ku nga ambali", sexual
  content "timhaka ta masangu", bully "xanisa", harass "karhata", threaten "xungeta". SADAG's helpline keeps its name.
- **notices.trialEnded.title** and **freeAccess.ends.title** drop "your" to fit the header.

## 4. For a first read by a native speaker

"tshikelela" (tap), "namarheta" (paste), "lumeka" (turn on), "miyeta" (mute), "Xeweta" (say hi), "A mi nge he
vonelani…" (you won't see each other's…), "ndzindzakhombo" (insurance), "tidyondzo" (qualification), "pheji" with
the concord ri, "mayikirofoni", "buraweza", "vhexini", "bumabumela" (recommend), and the safety words above.

## 5. For the conductor: the glossary or style guide could say

- Words this group needed and the other groups will meet: tap tshikelela, paste namarheta, copy kopa, turn on lumeka,
  turn off tima, load layicha, photo xifaniso, camera khamera, microphone mayikirofoni, browser buraweza, website
  webusayiti, app "app" / "ti-app", page pheji (ri), screen xikirini, update pfuxeta, warning xilemukiso, note notsi,
  badge mfungho, password phasiwedi, email imeyili, search lava, phone foni, amount mpimo.
- "app", "Owner centre" and "spam" are kept in English spelling but are not in `same`.
- `leaveTrainer` (siya) also matches the English "Leave" of a page, where the glossary itself asks for "huma".
- Commit trailer: the first commit names the model the task text gave; the later ones name the model that did the
  work, as this session's own attribution rule asks. Pushed history was not rewritten.

## 6. Warnings left, for the fixer (104)

- **length (76)**: mostly `body` texts that wrap; the fixed sentences of the style guide ("A swi kotekanga ku…",
  "Kambela vuhlanganisi…") and the glossary's "Ringeta nakambe" (0.5 over on each button) cause most. Worth a look on
  screen: `chat.chat.videoCall` and `voiceCall` (screen readers only), `notify.notNow`, `offline.title`,
  `social.likers.title`, `notify.row.onLead`.
- **glossary (27)**: the term is there in a form the stem match does not see (sula: suriwa; susa: hi susile, susiwa;
  vika: vikeke, vikiwa, xivilelo; huma: humesiwile; hungu: the reference to the server's words), "leave" a page is
  "huma", product names (Google Calendar, Apple Calendar), a suspended account is "yimisa" and not "wisisa", the verb
  "post" is "veka", missed calls "leti hupiweke" as the glossary's own note says, and "booked" is written as "ku
  bukha" or "leti bukhiweke".
- **punctuation (1)**: `notify.reminder.off`: the English's own "›" between two page names.

The full list:

```
[length] account.code.short: 39.4 >body 34.4
[length] account.code.tooMany: 61.8 >body 53.1
[glossary] blocks.leave.leave: the English uses the glossary term "leave" and the translation lacks "siya"
[glossary] blocks.leave.title: the English uses the glossary term "leave" and the translation lacks "siya"
[length] blocks.notFound.message: 36.5 >body 33.3
[length] calendarLink.confirmOff.message: 42.4 >body 34.4
[glossary] calendarLink.elsewhere: the English uses the glossary term "calendar" and the translation lacks "khalendara"
[glossary] calendarLink.google: the English uses the glossary term "calendar" and the translation lacks "khalendara"
[glossary] calendarLink.intro: the English uses the glossary term "calendar" and the translation lacks "khalendara"
[length] calendarLink.lastUsed: 44.6 >body 38.5
[length] calendarLink.toast.copied: 12.6 >body 11.5
[length] calendarLink.toast.new: 20.8 >body 14.6
[length] calendarLink.tryAgain: 11.2 >button 10.7
[length] chat.bubble.mine.photo: 32.7 >body 29.2
[length] chat.bubble.mine.photoCaption: 34.2 >body 31.2
[length] chat.bubble.mine.reelPlain: 31.2 >body 30.2
[length] chat.bubble.mine.text: 23.1 >body 21.9
[length] chat.bubble.notSent: 36.5 >body 28.1
[length] chat.call.end.answerFailed: 57.3 >body 55.2
[length] chat.call.end.busy: 34.2 >body 33.3
[length] chat.call.end.cancelled: 18.6 >body 15.6
[length] chat.call.end.declinedHere: 14.9 >body 14.6
[length] chat.call.end.ended: 14.1 >body 11.5
[length] chat.call.end.missed: 17.1 >body 12.5
[glossary] chat.call.end.missed: the English uses the glossary term "missed" and the translation lacks "U yi hupile"
[length] chat.call.end.startFailed: 64.0 >body 63.5
[glossary] chat.chat.delete.message: the English uses the glossary term "delete" and the translation lacks "sula"
[length] chat.chat.error.load: 69.2 >body 67.7
[length] chat.chat.videoCall: 30.5 >button 27.4
[length] chat.chat.voiceCall: 28.3 >button 27.4
[length] chat.line.missed: 24.6 >row 22.8
[glossary] chat.line.missed: the English uses the glossary term "missed" and the translation lacks "U yi hupile"
[length] chat.line.spokenCallBack: 28.3 >body 21.9
[length] chat.list.row: 39.4 >row 30.8
[length] chat.tryAgain: 11.2 >button 10.7
[glossary] food.chart.empty: the English uses the glossary term "log" and the translation lacks "tsala"
[length] food.day.eaten: 12.6 >body 12.5
[length] food.day.ofTarget: 37.2 >body 34.4
[length] food.error.busy: 49.1 >body 44.8
[length] food.error.slow: 55.8 >body 55.2
[length] food.scan.tryAgain: 11.2 >button 10.7
[length] food.sheet.removeFailed: 35.0 >body 33.3
[length] food.sheet.saveFailed: 37.2 >body 31.2
[length] hold.button.tryAgain: 11.2 >button 10.7
[glossary] hold.link.information: the English uses the glossary term "delete" and the translation lacks "sula"
[length] hold.maintenance.back: 12.6 >body 11.5
[length] hold.reason.hate: 61.0 >body 58.3
[length] hold.reason.nudity: 70.7 >body 68.7
[glossary] hold.reason.nudity: the English uses the glossary term "post" and the translation lacks "post"
[length] hold.reason.privacy: 72.9 >body 64.6
[glossary] hold.reason.safety: the English uses the glossary term "paused" and the translation lacks "wisisa"
[length] hold.reason.sexual: 69.2 >body 67.7
[length] hold.reason.underage: 46.9 >body 44.8
[glossary] hold.signedOut.body: the English uses the glossary term "sign out" and the translation lacks "huma"
[length] hold.suspended.until: 33.5 >body 32.3
[glossary] hold.title.signedOut: the English uses the glossary term "sign out" and the translation lacks "huma"
[length] notices.failed: 55.1 >body 53.1
[length] notices.freeAccess.carriesOn.body: 97.5 >body 94.8
[length] notices.freeAccess.ended.body: 88.5 >body 82.3
[length] notices.freeAccess.ends.body: 103.4 >body 94.8
[length] notices.reason.hate: 38.7 >body 37.5
[length] notices.reason.spam: 14.1 >body 12.5
[length] notices.reason.underage: 46.9 >body 44.8
[length] notices.recordsStay: 50.6 >body 41.7
[glossary] notices.removed.title: the English uses the glossary term "remove" and the translation lacks "susa"
[glossary] notices.report.banned: the English uses the glossary term "report" and the translation lacks "vika"
[glossary] notices.report.kept: the English uses the glossary term "report" and the translation lacks "vika"
[length] notices.report.removed: 77.4 >body 77.1
[glossary] notices.report.removed: the English uses the glossary term "report" and the translation lacks "vika"
[glossary] notices.report.removed: the English uses the glossary term "remove" and the translation lacks "susa"
[length] notices.tryAgain: 11.2 >button 10.7
[glossary] notify.ask.sessions.client: the English uses the glossary term "booked" and the translation lacks "Bukhiwile"
[glossary] notify.choice.sessions.client: the English uses the glossary term "booked" and the translation lacks "Bukhiwile"
[glossary] notify.messageText.off: the English uses the glossary term "message" and the translation lacks "hungu"
[length] notify.notNow: 11.9 >button 10.0
[length] notify.quiet.fromSpoken: 23.1 >row 22.8
[length] notify.reminder.off: 75.1 >body 72.9
[punctuation] notify.reminder.off: quotation marks ›: this language quotes with “ … ”
[length] notify.reminder.on: 52.8 >body 36.5
[length] notify.reminder.web: 72.2 >body 71.9
[length] notify.row.onLead: 29.8 >row 29.5
[length] notify.settings.loadFailed: 46.1 >body 41.7
[length] notify.settings.saved: 11.2 >body 7.4
[length] notify.settings.saveFailed: 32.7 >body 26.0
[length] notify.tryAgain: 11.2 >button 10.7
[length] offline.button: 11.2 >button 10.7
[length] offline.title: 14.9 >header 14.5
[length] social.actionFailed: 37.2 >body 33.3
[length] social.comments.empty.title: 16.4 >body 15.6
[length] social.comments.retry: 22.3 >body 17.7
[glossary] social.deleteAsk.message: the English uses the glossary term "remove" and the translation lacks "susa"
[length] social.likers.empty.title: 15.6 >body 12.5
[length] social.likers.failed: 19.3 >body 13.5
[length] social.likers.title: 12.6 >header 12.0
[glossary] social.menu.deleting: the English uses the glossary term "delete" and the translation lacks "sula"
[glossary] social.report.anonymousContent: the English uses the glossary term "report" and the translation lacks "vika"
[glossary] social.report.commentGone: the English uses the glossary term "report" and the translation lacks "vika"
[glossary] social.report.thanks.message: the English uses the glossary term "report" and the translation lacks "vika"
[length] social.share.chatsFailed: 31.2 >body 26.0
[length] social.share.copied: 12.6 >body 11.5
[length] social.share.empty.title: 14.9 >body 12.5
[length] social.share.sendFailed: 59.5 >body 56.2
[length] social.share.sentTo: 27.5 >button 26.2
[length] social.tryAgain: 11.2 >button 10.7
```
