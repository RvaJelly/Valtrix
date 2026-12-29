# tr-tn-g1. Translate group g1 into Setswana (`tn`): report

- Handover commit: `82eb7448237448192929b8be6f1183fd4d31cd39` on `worldwide-tr-tn-g1`, from base e29db85.
- Changed: ten new files, `i18n/tr/tn/shared/{account,blocks,calendarLink,chat,food,hold,notices,notify,offline,social}.json`,
  608 keys, `by: "mt"` (561 distinct English texts, as `groups.json` counts; five more keys of `hold` are
  `translate: false` and are left out). No English, code, glossary or style guide was changed.
- No speaker, dictionary or corpus was consulted: this is one machine translation, for step 3's review.

## Checks

| Check | Result | Time (UTC, 29 December 2026) |
|---|---|---|
| `node i18n/tools/check.mjs --locale tn --group 1` | pass: 608 translated, 0 missing, 0 stale, 0 broken; 0 errors, 48 warnings | 05:41 |

The first run had 87 warnings; rewording cleared the rest. The gate was not run (a translation package runs its row's
check only).

## Hard choices, for the reviewer

- **"You said" and "They said"** (`chat.bubble.*`): both are "O rile" in writing, told apart only by tone. They read
  "Wena o rile …" and "Ene o rile …"; "on another call" in the chat line is "ene o mo mogaleng o mongwe".
- **On and off**: "bulela" and "tima" (sound, camera, notifications), "tshuba lebone" for the phone's light.
- **Couldn't …**: "Ga re a kgona go …". **Load**: "laisa". **Tap**: "tobetsa". **Update**: "ntšhwafatsa".
- **Call someone**: "leletsa"; the call buttons read "Mogala wa bidio le {name}". **End call**: "Fetsa mogala".
- **Mute, Unmute**: "Didimatsa" and "Bulela lentswe". **Like, Unlike**: "Naya like" and "Tlosa like".
- **Open phone settings** (`chat.call.control.openSettings`, 20 letters at most): "Founo: dithulaganyo", as
  "Dithulaganyo tsa founo" has 22. The other two buttons have the full "Bula dithulaganyo tsa founo".
- **Your story** (12 letters at most): "Setori sa me" (my story), as "Setori sa gago" has 14.
- **Note from Voltrix**: "Voltrix ya re (ka Seesemane)" (Voltrix says, in English), which fits the row.
- **Send report**: "Bega jaanong" (report now), as the guide keeps the noun "pego" for the check-in.
- **Intimate image**: "senepe sa sephiri sa mmele" (a private picture of the body). **Self-harm**: "go ikutlwisa
  botlhoko". **Suicide helpline**: "mogala wa SADAG wa thibelo ya go ipolaya". A native reader should see these first,
  with `social.report.emergency` and `social.report.helpline`.
- **Why something was removed** (`notices.reason.*`): "it" may be of any noun class, so the sentences are impersonal
  ("Go tshwentswe motho."). `reason.spam` and `reason.legal` use the class 9 concord "e", which does not agree with
  "setori" or "senepe".
- **report.kept**: the second sentence is repeated inside each branch, so that it agrees with "setori" (se).
- **Suspend {name}** (owner only): "Kgaola akhaonto ya ga {name}…", as "kgaola {name}" would read as cutting a person.
- **Shortened**: `social.comments.empty.title`, `likers.empty.title` and `share.empty.title` drop "yet";
  `notify.reminder.on` says "before sessions" for "before each session"; `call.media.other` drops "your" before
  settings; `chat.photoReady` says "send it" for "tap send".

## Warnings left (48)

- `leave` (2, `blocks.leave.*`): the glossary's "tlogela" is for leaving a trainer; its note gives "O tswa o sa boloka?".
- `calendar` (3, `calendarLink.google`, `elsewhere`, `intro`): only in the names Google Calendar and Apple Calendar.
- `pack` (`food.scan.intro.body`): the product's packaging, "pakete" by the glossary's note.
- `sign out` (2, `hold.title.signedOut`, `signedOut.body`): "ntshitswe", signed out by Voltrix; "tswa" is to leave oneself.
- `message` (`notify.messageText.off`): the word is in `{@server.push.chat.newMessage}`, another group's text. It
  should go once that is translated.
- `punctuation` (`notify.reminder.off`): the "›" between two page names is the English's own, not a quotation mark.
- `length` (38), left because a shorter text would lose meaning or the glossary's words:

  - `calendarLink.confirmOff.message` 44.6, body 34.4
  - `calendarLink.lastUsed` 42.4, body 38.5
  - `calendarLink.toast.copied` 13.4, body 11.5
  - `calendarLink.toast.new` 16.4, body 14.6
  - `chat.bubble.mine.photo` 29.8, body 29.2
  - `chat.bubble.mine.text` 22.3, body 21.9
  - `chat.call.control.unmute` 10.4, button 10.0
  - `chat.call.end.answerFailed` 58.0, body 55.2
  - `chat.call.end.ended` 11.9, body 11.5
  - `chat.call.end.missed` 16.4, body 12.5
  - `chat.chat.voiceCall` 28.3, button 27.4
  - `chat.line.missed` 23.8, row 22.8
  - `chat.list.failed.message` 40.2, body 37.5
  - `chat.list.row` 36.5, row 30.8
  - `food.day.ofTarget` 42.4, body 34.4
  - `food.error.offline` 55.8, body 54.2
  - `hold.maintenance.back` 11.9, body 11.5
  - `hold.reason.privacy` 81.1, body 64.6
  - `hold.reason.underage` 49.1, body 44.8
  - `hold.suspended.until` 33.5, body 32.3
  - `notices.freeAccess.carriesOn.title` 31.2, header 30.1
  - `notices.freeAccess.ended.body` 86.3, body 82.3
  - `notices.freeAccess.ends.body` 97.5, body 94.8
  - `notices.freeAccess.ends.title` 29.8, header 27.9
  - `notices.reason.underage` 49.1, body 44.8
  - `notices.recordsStay` 43.9, body 41.7
  - `notify.quiet.sheetFrom` 14.9, header 12.0
  - `notify.quiet.sheetUntil` 15.6, header 12.3
  - `notify.settings.saved` 8.9, body 7.4
  - `social.block.message` 128.7, body 122.9
  - `social.block.messagePosts` 119.8, body 112.5
  - `social.checkInternet` 40.2, body 37.5
  - `social.likers.failed` 16.4, body 13.5
  - `social.likers.title` 12.6, header 12.0
  - `social.report.anonymousPerson` 46.1, body 45.8
  - `social.report.sendFailed` 65.5, body 63.5
  - `social.share.copied` 13.4, body 11.5
  - `social.share.empty.title` 13.4, body 12.5

## English changes

None.

## For the conductor

- Words the glossary or the style guide should fix for all six groups, with what g1 uses: on and off (bulela, tima),
  load (laisa), tap (tobetsa), update (ntšhwafatsa), browser (borausara), microphone (maekerofouno), password
  (phasewete), notes (dinoutu), qualification (borutegi), insurance (inshorense), ID, options (ditlhopho), warning
  (tlhagiso), paste (kgomaretsa).
- The style guide should say that a bare "o" is both "you" and "he or she", and give "wena o" and "ene o" for the
  places where nothing else tells them apart.
- `build.mjs --memory` fills by identical English. In g1 three texts have two translations on purpose: "Read"
  ("O badilwe", a message; "Bala", a button), "Sent" ("O rometswe", "E rometswe") and "Open phone settings".
- `check.mjs` reads "›" as a quotation mark in every language whose quotes are not ‹ ›; `notify.reminder.off` will
  warn in all of them.
- The brief asked for a "Claude Fable 5.1" co-author line; the commits carry the model that did the work instead
  (Claude Opus 5.6), as this session's own attribution rule says.
