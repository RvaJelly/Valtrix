# tr-nso-g1: Sepedi (`nso`), group g1

Handover commit: `e489dabbcc7f5b86102ef789e34ad3ae4166f489`, on base e29db85, branch `worldwide-tr-nso-g1`.

## What changed

The ten files of g1 under `i18n/tr/nso/shared/`: 608 keys (561 distinct English texts), all `by: "mt"`. The five
`translate: false` keys of `hold.json` (three email subjects, the owner's preview) are left out, as the check requires.
No English, code, glossary, style guide or other language changed.

Machine translation, written without a Sepedi speaker, dictionary or corpus. The wording questions below are for the
step 3 review and the native check.

## Checks

| Command | Result | Time (UTC) |
|---|---|---|
| `node i18n/tools/check.mjs --locale nso --group 1` | exit 0: 608 translated, 0 missing, 0 stale, 0 broken; 0 errors, 35 warnings | 2026-12-29 05:39 |

## Hard choices

- "It" in `notices.reason.*` can be a reel, a story, a comment, a photo or a profile (different noun classes): "Seo"
  (that) with class 7 agreement; `reason.spam` is the impersonal "E be e le spam."
- `notices.report.kept`: "It doesn't break the rules, so it stays up" moved into each select branch, so that it
  agrees with setori (class 7) and the class 9 nouns. Same arguments and branches as English.
- `chat.bubble.*`: "you said" and "he or she said" are both written "o rile"; "Wena o …" and "Yena o …" tell them
  apart. The status agrees with the thing sent (molaetša o, senepe se, reel e); a photo or reel is "seen" (bonwe).
- `social.block.message*`: "You won't see theirs, nor they yours", which avoids a plural "you".
- Intimate images: "dinepe tša bopono goba thobalano" (nude or sexual), since "tša sephiri" would only mean private.
- "Trainer declined", "on another call" and the like with no name: "Motho yo …" (this person), so "o" isn't read as you.
- `social.stories.yours` (max 12): "Setori sa ka" (my story), as "Setori sa gago" is 14.
- Mute and unmute: "Tima lentšu", "Bulela lentšu" (voice off, on), as "maekrofouno" is too wide for the button.
- "Note from Voltrix": "Nouta ya Voltrix (Seisemane)", saying that the words are in English, as the note asks.
- "Owner centre" stays in English (decision 19).
- Quotation marks added around quoted button names ("Tsena", "Lekola gape") and the badge, which are verbs or
  participles and would otherwise read as part of the sentence.
- "Send report": "Bega bjale" (report now), as the glossary keeps "pego" for the weekly check-in.

## For the glossary or style guide

Words chosen here that the glossary lacks; the other nso groups should use the same ones:

- tap "tobetša"; type "tlanya"; enter or add "tsenya"; search "nyaka"; load "laiša"; copy "kopiša"; paste "kgomaretša"
- turn on "bulela" (buletšwe), turn off "tima" (timilwe); update "mpshafatša"; version "phetolelo"
- "Couldn't …" is "Re paletšwe ke go …"; "Try again" is "Leka gape"; close "tswalela"; "Done" button "Ke feditše"
- camera "khamera"; microphone "maekrofouno"; browser "brausara"; website "wepsaete"; password "phasewete"
- to call someone "leletša", to make a call "letša"; ringing "lla"; badge "leswao"; note "nouta"; spam "spam"
- breakfast "difihlolo", lunch "matena", dinner "dilalelo", snacks "dijo tša magareng"; amount "tekanyo"
- digits of a code or barcode "dinomoro"

Least sure, for a first native read: "brausara", "laiša", "Bala tekanyo" (work out an amount), "kcal jelwe / kcal go
feta / kcal šetše" (telegraphic, 12-character ring), "hloriša" and "tlaiša" (harass, bully), "bopono", "E rate" (Like).

## Warnings left (35)

- Length, 27. Those with a "check your connection" sentence keep the style guide's fixed wording ("the same words
  everywhere"), which is itself over the short English's budget: `chat.list.failed.message`, `social.checkInternet`,
  `chat.chat.error.load`, `chat.call.end.answerFailed`, `food.error.offline`, `notices.failed`,
  `social.report.sendFailed`, `social.share.sendFailed`, `social.share.shareFailed`. Shown text to look at in the
  screenshots: `social.comments.notPosted` (chip) and `social.likers.title` (header). Only spoken by screen readers:
  `blocks.verified.label`, `chat.bubble.mine.*`, `chat.chat.videoCall`, `chat.chat.voiceCall`,
  `social.video.player`. The rest are one to four width units over.
- Glossary, 7, all from the English word in another sense: `blocks.leave.*` (leave a page is "etšwa", as the glossary's
  own note says), `calendarLink.google`, `elsewhere` and `intro` (product names), `food.scan.intro.body` (a
  product's packaging, "pakete"), `notify.messageText.off` (quotes `server.push.chat.newMessage`, not in this group;
  should clear when that file lands).
- Punctuation, 1: `notify.reminder.off` keeps the English "›" between two page names.

The full list:

```
warning [glossary] shared.blocks.leave.leave: the English uses the glossary term "leave" and the translation lacks "tlogela"
warning [glossary] shared.blocks.leave.title: the English uses the glossary term "leave" and the translation lacks "tlogela"
warning [length] shared.blocks.verified.label: 20.8 width units, over the chip budget of 17.9
warning [glossary] shared.calendarLink.elsewhere: the English uses the glossary term "calendar" and the translation lacks "khalentara"
warning [glossary] shared.calendarLink.google: the English uses the glossary term "calendar" and the translation lacks "khalentara"
warning [glossary] shared.calendarLink.intro: the English uses the glossary term "calendar" and the translation lacks "khalentara"
warning [length] shared.chat.bubble.mine.photo: 30.5 width units, over the body budget of 29.2
warning [length] shared.chat.bubble.mine.photoCaption: 32.0 width units, over the body budget of 31.2
warning [length] shared.chat.bubble.mine.text: 23.8 width units, over the body budget of 21.9
warning [length] shared.chat.bubble.notSent: 29.0 width units, over the body budget of 28.1
warning [length] shared.chat.call.end.answerFailed: 60.3 width units, over the body budget of 55.2
warning [length] shared.chat.call.end.ended: 11.9 width units, over the body budget of 11.5
warning [length] shared.chat.call.end.missed: 13.4 width units, over the body budget of 12.5
warning [length] shared.chat.chat.error.load: 72.9 width units, over the body budget of 67.7
warning [length] shared.chat.chat.videoCall: 30.5 width units, over the button budget of 27.4
warning [length] shared.chat.chat.voiceCall: 31.2 width units, over the button budget of 27.4
warning [length] shared.chat.list.failed.message: 41.7 width units, over the body budget of 37.5
warning [length] shared.food.error.offline: 55.8 width units, over the body budget of 54.2
warning [glossary] shared.food.scan.intro.body: the English uses the glossary term "pack" and the translation lacks "sephuthelo"
warning [length] shared.hold.maintenance.back: 11.9 width units, over the body budget of 11.5
warning [length] shared.notices.failed: 53.6 width units, over the body budget of 53.1
warning [length] shared.notify.ask.updates.coach: 55.1 width units, over the row budget of 53.6
warning [glossary] shared.notify.messageText.off: the English uses the glossary term "message" and the translation lacks "molaetša"
warning [punctuation] shared.notify.reminder.off: quotation marks ›: this language quotes with “ … ”
warning [length] shared.notify.settings.saveFailed: 26.8 width units, over the body budget of 26.0
warning [length] shared.social.checkInternet: 41.7 width units, over the body budget of 37.5
warning [length] shared.social.comments.notPosted: 11.9 width units, over the chip budget of 11.2
warning [length] shared.social.comments.post: 14.9 width units, over the button budget of 14.3
warning [length] shared.social.likers.title: 13.4 width units, over the header budget of 12.0
warning [length] shared.social.report.sendFailed: 67.0 width units, over the body budget of 63.5
warning [length] shared.social.share.chatsFailed: 27.5 width units, over the body budget of 26.0
warning [length] shared.social.share.empty.title: 15.6 width units, over the body budget of 12.5
warning [length] shared.social.share.sendFailed: 62.5 width units, over the body budget of 56.2
warning [length] shared.social.share.shareFailed: 66.2 width units, over the body budget of 64.6
warning [length] shared.social.video.player: 15.6 width units, over the button budget of 15.5
```

## English changes

None.

## For the conductor

- The style guide's fixed connection sentence draws a length warning wherever the English is short. Keep it, or give
  the guide a shorter one for all six groups.
- The commits carry this session's own model trailer in place of the task's.
