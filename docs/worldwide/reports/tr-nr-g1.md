# tr-nr-g1: group g1 in isiNdebele

Handover commit: `0655ba09d7705b67ace9aabda64a745e62810b76`. Base: e29db85. Branch: `worldwide-tr-nr-g1`.

## What changed

- The ten files `i18n/tr/nr/shared/{account,blocks,calendarLink,chat,food,hold,notices,notify,offline,social}.json`,
  608 messages, all `by: "mt"`. Nothing else. `i18n/groups.json` gives 561 as the group's count; the files hold 608
  messages to translate (and 5 in `hold.json` marked `translate: false`, left out).
- No English change.
- Translated by machine, from the glossary, the style guide and the notes. No speaker, dictionary or corpus was
  consulted, so the choices below need the native review.

## Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale nr --group 1` | pass: 608 translated, 0 missing, 0 stale, 0 broken, 0 errors, 109 warnings | 4 s, 2026-12-29 06:33 UTC |

## Hard choices

- **You and they look the same.** The past tense "u-" is both "you" and "he or she" in writing. The chat texts a screen
  reader says start with "Wena" (you) or "Yena" (they): "Wena uthe…", "Yena uthe…".
- **Read, sent, not sent** agree with the thing: umlayezo "Ufundiwe", isithombe "Sibonwe" (seen), i-reel "Ibonwe".
- **Quoted labels** stand in “ ” where English has none (“Go to Sign in”): a prefix cannot join a label such as
  "Ngena", as the style guide says for "Ikhaya". These are `account.links.*.message`, `hold.checkTip`,
  `blocks.verified.footnote`, `notices.verified.body`, `notices.unverified.*`, `notify.ask.where`,
  `notify.reminder.off` and `social.block.*`.
- **Report** (a post or person): "isinghonghoyilo" for the noun, "bika" for the verb. The Send report button is only
  "Thumela", because the full phrase is too wide.
- **Shortened on purpose:** Send code "Thumela"; the Change email title "I-imeyili etjha" (New email); the ring in food
  "kcal adliwe / adlule / asele"; Your story "Story yakho", without its "i-", for the limit of 12.
- **Qualification** is "isitifikhethi (sokubandula)", a certificate: narrower than the English, but plain.
- **Call control "Open phone settings"** (limit 20) is "Vula iinlungiselelo": "Iinlungiselelo zefowuni" has 23 letters.
  The small letter is all that separates it from Voltrix's own page.
- **SADAG's Suicide Crisis Helpline** keeps its English name with a short explanation in brackets, so that people can
  recognise it.
- **Underage reasons** say "Voltrix is for people 18 and older" (accounts left out), to stay short.

## For the native review first

- `social.report.helpline`, `social.report.emergency` and the suspension reasons in `hold` and `notices` (safety texts).
- Words the glossary does not have, chosen here: phenya (search), kopa (copy), namathisela (paste), thinta (tap),
  tjhugulula (change), vuselela (update), iphasiwedi, umazisi (ID), itshwayo (badge), umdumo (sound), dlikiza (vibrate),
  lila (a phone ringing), fowuna (to call), inturhu (violence), tlhorisa (bully), tshwenya (harass), ubunqunu (nudity),
  inomboro yezerhabo (emergency number), inomboro yesizo (helpline), isidlo santambama (dinner), i-spam, asudusiweko
  (moved).
- The locatives "eklayentini" and "elungeni", and the possessives before names.

## For the conductor

- The glossary or style guide could fix the words above for groups g2 to g6, above all phenya, thinta, kopa, vuselela,
  fowuna and umdumo; other groups were translated at the same time and may differ.
- The style guide could say how to quote a label after a prefix (ku-“…”), and that "Wena" and "Yena" separate you from
  they in spoken lines.
- The commits carry this session's own attribution line (Claude Opus 5.6), not the model named in the brief.

## Warnings left (109)

Most glossary warnings are the right term behind a prefix (`yekhalenda`, `kweseshini`, `kwebhakhowudi`,
`ngombono`), which the stem match does not see. Those where another word or none was chosen on purpose:
`blocks.leave.*` (leaving a page is "phuma"), `hold.reason.safety` (an account is "jamisa"), `food.scan.intro.body`
(packaging is "iphakethe"), `calendarLink.google`, `.elsewhere` and `.intro` (product names), `food.error.busy` (food left
out), `notices.reason.privacy` and `.sexual` ("shared" as showing), the two `reason.underage`, `social.report.send`
and `chat.call.control.openSettings`. The length warnings are nearly all wrapping text or spoken lines; the ones to look
at on screen are `social.share.title` and `notify.quiet.fromSpoken`. The punctuation warning is the English's own ›.

```
[glossary] shared.account.signOutOthers.busy: the English uses the glossary term "sign out" and the translation lacks "phuma"
[glossary] shared.account.signOutOthers.message: the English uses the glossary term "sign in" and the translation lacks "ngena"
[glossary] shared.blocks.leave.leave: the English uses the glossary term "leave" and the translation lacks "tjhiya"
[glossary] shared.blocks.leave.title: the English uses the glossary term "leave" and the translation lacks "tjhiya"
[glossary] shared.blocks.photo.none: the English uses the glossary term "profile" and the translation lacks "iphrofayili"
[glossary] shared.blocks.verified.body: the English uses the glossary term "trainer" and the translation lacks "umbanduli"
[glossary] shared.blocks.verified.title: the English uses the glossary term "verified" and the translation lacks "Uhloliwe"
[glossary] shared.calendarLink.confirmOff.title: the English uses the glossary term "calendar" and the translation lacks "ikhalenda"
[glossary] shared.calendarLink.elsewhere: the English uses the glossary term "calendar" and the translation lacks "ikhalenda"
[glossary] shared.calendarLink.failed: the English uses the glossary term "calendar" and the translation lacks "ikhalenda"
[glossary] shared.calendarLink.footnote: the English uses the glossary term "calendar" and the translation lacks "ikhalenda"
[glossary] shared.calendarLink.get: the English uses the glossary term "calendar" and the translation lacks "ikhalenda"
[glossary] shared.calendarLink.google: the English uses the glossary term "calendar" and the translation lacks "ikhalenda"
[glossary] shared.calendarLink.intro: the English uses the glossary term "calendar" and the translation lacks "ikhalenda"
[glossary] shared.calendarLink.toast.addElsewhere: the English uses the glossary term "calendar" and the translation lacks "ikhalenda"
[glossary] shared.calendarLink.toast.off: the English uses the glossary term "calendar" and the translation lacks "ikhalenda"
[length] shared.chat.bubble.mine.photo: 33.5 width units, over the body budget of 29.2 (1.4 times the English, at least 0)
[length] shared.chat.bubble.mine.photoCaption: 35.0 width units, over the body budget of 31.2 (1.4 times the English, at least 0)
[length] shared.chat.bubble.mine.reel: 35.7 width units, over the body budget of 34.4 (1.4 times the English, at least 0)
[length] shared.chat.bubble.mine.reelPlain: 32.7 width units, over the body budget of 30.2 (1.4 times the English, at least 0)
[length] shared.chat.bubble.mine.text: 23.8 width units, over the body budget of 21.9 (1.4 times the English, at least 0)
[length] shared.chat.bubble.theirs.photo: 21.6 width units, over the body budget of 19.8 (1.4 times the English, at least 0)
[length] shared.chat.bubble.theirs.photoCaption: 23.1 width units, over the body budget of 21.9 (1.4 times the English, at least 0)
[glossary] shared.chat.call.control.openSettings: the English uses the glossary term "phone settings" and the translation lacks "iinlungiselelo zefowuni"
[length] shared.chat.call.end.ended: 11.9 width units, over the body budget of 11.5 (1.4 times the English, at least 0)
[length] shared.chat.call.end.missed: 13.4 width units, over the body budget of 12.5 (1.4 times the English, at least 0)
[glossary] shared.chat.chat.delete.message: the English uses the glossary term "delete" and the translation lacks "sula"
[glossary] shared.chat.list.noMatch.title: the English uses the glossary term "chats" and the translation lacks "iinkulumo"
[length] shared.chat.list.row: 34.2 width units, over the row budget of 30.8 (1.8 times the English, at least 18)
[glossary] shared.chat.person.more: the English uses the glossary term "trainer" and the translation lacks "umbanduli"
[glossary] shared.food.credit: the English uses the glossary term "food" and the translation lacks "ukudla"
[glossary] shared.food.day.noTarget: the English uses the glossary term "target" and the translation lacks "ithagethi"
[glossary] shared.food.error.busy: the English uses the glossary term "food" and the translation lacks "ukudla"
[glossary] shared.food.row.detail: the English uses the glossary term "serving" and the translation lacks "isabelo"
[glossary] shared.food.row.spoken: the English uses the glossary term "serving" and the translation lacks "isabelo"
[glossary] shared.food.row.spokenNoBrand: the English uses the glossary term "serving" and the translation lacks "isabelo"
[glossary] shared.food.row.subtitle: the English uses the glossary term "serving" and the translation lacks "isabelo"
[glossary] shared.food.scan.blocked.phone: the English uses the glossary term "barcode" and the translation lacks "ibhakhowudi"
[glossary] shared.food.scan.blocked.web: the English uses the glossary term "barcode" and the translation lacks "ibhakhowudi"
[glossary] shared.food.scan.failed.body: the English uses the glossary term "barcode" and the translation lacks "ibhakhowudi"
[glossary] shared.food.scan.field: the English uses the glossary term "barcode" and the translation lacks "ibhakhowudi"
[glossary] shared.food.scan.intro.body: the English uses the glossary term "pack" and the translation lacks "iphakheji"
[glossary] shared.food.scan.intro.title: the English uses the glossary term "food" and the translation lacks "ukudla"
[glossary] shared.food.scan.noCamera: the English uses the glossary term "barcode" and the translation lacks "ibhakhowudi"
[glossary] shared.food.scan.type: the English uses the glossary term "barcode" and the translation lacks "ibhakhowudi"
[glossary] shared.hold.link.information: the English uses the glossary term "delete" and the translation lacks "sula"
[length] shared.hold.maintenance.back: 13.4 width units, over the body budget of 11.5 (1.4 times the English, at least 0)
[glossary] shared.hold.reason.safety: the English uses the glossary term "paused" and the translation lacks "phumuza"
[glossary] shared.hold.reason.underage: the English uses the glossary term "account" and the translation lacks "i-akhawunti"
[length] shared.hold.suspended.until: 32.7 width units, over the body budget of 32.3 (1.4 times the English, at least 0)
[glossary] shared.notices.empty.message: the English uses the glossary term "report" and the translation lacks "bika"
[glossary] shared.notices.empty.title: the English uses the glossary term "message" and the translation lacks "umlayezo"
[glossary] shared.notices.home.line: the English uses the glossary term "message" and the translation lacks "umlayezo"
[glossary] shared.notices.listingHidden.body: the English uses the glossary term "chats" and the translation lacks "iinkulumo"
[glossary] shared.notices.reason.privacy: the English uses the glossary term "share" and the translation lacks "yabelana"
[glossary] shared.notices.reason.sexual: the English uses the glossary term "share" and the translation lacks "yabelana"
[glossary] shared.notices.reason.underage: the English uses the glossary term "account" and the translation lacks "i-akhawunti"
[glossary] shared.notices.removed.title: the English uses the glossary term "profile" and the translation lacks "iphrofayili"
[glossary] shared.notices.report.banned: the English uses the glossary term "comment" and the translation lacks "umbono"
[glossary] shared.notices.report.banned: the English uses the glossary term "profile" and the translation lacks "iphrofayili"
[glossary] shared.notices.report.title: the English uses the glossary term "report" and the translation lacks "bika"
[glossary] shared.notify.ask.bookings.title: the English uses the glossary term "request" and the translation lacks "isibawo"
[glossary] shared.notify.ask.client.message: the English uses the glossary term "trainer" and the translation lacks "umbanduli"
[glossary] shared.notify.ask.updates.client: the English uses the glossary term "plan" and the translation lacks "iplani"
[glossary] shared.notify.ask.updates.client: the English uses the glossary term "check-in" and the translation lacks "umbiko weveke"
[glossary] shared.notify.ask.where: the English uses the glossary term "message" and the translation lacks "umlayezo"
[glossary] shared.notify.choice.sessions.client: the English uses the glossary term "booking" and the translation lacks "ukubhuka"
[glossary] shared.notify.choice.updates.client: the English uses the glossary term "request" and the translation lacks "isibawo"
[glossary] shared.notify.choice.updates.client: the English uses the glossary term "plan" and the translation lacks "iplani"
[glossary] shared.notify.choice.updates.client: the English uses the glossary term "check-in" and the translation lacks "umbiko weveke"
[glossary] shared.notify.messageText.off: the English uses the glossary term "message" and the translation lacks "umlayezo"
[glossary] shared.notify.messageText.title: the English uses the glossary term "message" and the translation lacks "umlayezo"
[glossary] shared.notify.privacy: the English uses the glossary term "notification" and the translation lacks "isaziso"
[length] shared.notify.quiet.fromSpoken: 23.1 width units, over the row budget of 22.8 (1.8 times the English, at least 18)
[punctuation] shared.notify.reminder.off: quotation marks ›: this language quotes with “ … ”
[glossary] shared.notify.reminder.on: the English uses the glossary term "session" and the translation lacks "iseshini"
[glossary] shared.notify.reminder.phone: the English uses the glossary term "session" and the translation lacks "iseshini"
[glossary] shared.notify.reminder.title: the English uses the glossary term "session" and the translation lacks "iseshini"
[glossary] shared.notify.reminder.web: the English uses the glossary term "session" and the translation lacks "iseshini"
[glossary] shared.notify.settings.loadFailed: the English uses the glossary term "notification" and the translation lacks "isaziso"
[length] shared.notify.settings.saved: 8.2 width units, over the body budget of 7.4 (1.4 times the English, at least 0)
[glossary] shared.notify.status.ask.body: the English uses the glossary term "booking" and the translation lacks "ukubhuka"
[glossary] shared.notify.status.ask.body: the English uses the glossary term "message" and the translation lacks "umlayezo"
[glossary] shared.notify.status.blocked.body: the English uses the glossary term "booking" and the translation lacks "ukubhuka"
[glossary] shared.notify.status.blocked.body: the English uses the glossary term "message" and the translation lacks "umlayezo"
[glossary] shared.notify.status.web: the English uses the glossary term "sign in" and the translation lacks "ngena"
[glossary] shared.offline.title: the English uses the glossary term "connection" and the translation lacks "ithungelelwano"
[glossary] shared.social.comments.empty.title: the English uses the glossary term "comment" and the translation lacks "umbono"
[glossary] shared.social.comments.options: the English uses the glossary term "Voltrix member" and the translation lacks "ilunga le-Voltrix"
[glossary] shared.social.comments.options: the English uses the glossary term "comment" and the translation lacks "umbono"
[glossary] shared.social.deleteAsk.message: the English uses the glossary term "remove" and the translation lacks "susa"
[length] shared.social.likers.empty.title: 12.6 width units, over the body budget of 12.5 (1.4 times the English, at least 0)
[length] shared.social.likers.failed: 17.9 width units, over the body budget of 13.5 (1.4 times the English, at least 0)
[glossary] shared.social.menu.deleting: the English uses the glossary term "delete" and the translation lacks "sula"
[glossary] shared.social.report.anonymousContent: the English uses the glossary term "report" and the translation lacks "bika"
[glossary] shared.social.report.anonymousPerson: the English uses the glossary term "report" and the translation lacks "bika"
[glossary] shared.social.report.commentGone: the English uses the glossary term "report" and the translation lacks "bika"
[glossary] shared.social.report.send: the English uses the glossary term "report" and the translation lacks "bika"
[glossary] shared.social.report.thanks.message: the English uses the glossary term "report" and the translation lacks "bika"
[glossary] shared.social.seeProfile: the English uses the glossary term "Voltrix member" and the translation lacks "ilunga le-Voltrix"
[length] shared.social.share.chatsFailed: 30.5 width units, over the body budget of 26.0 (1.4 times the English, at least 0)
[length] shared.social.share.empty.title: 12.6 width units, over the body budget of 12.5 (1.4 times the English, at least 0)
[glossary] shared.social.share.empty.title: the English uses the glossary term "chats" and the translation lacks "iinkulumo"
[length] shared.social.share.link: 11.9 width units, over the body budget of 11.5 (1.4 times the English, at least 0)
[glossary] shared.social.share.sendTo: the English uses the glossary term "Voltrix member" and the translation lacks "ilunga le-Voltrix"
[glossary] shared.social.share.sentTo: the English uses the glossary term "Voltrix member" and the translation lacks "ilunga le-Voltrix"
[length] shared.social.share.title: 12.6 width units, over the header budget of 12.0 (1.5 times the English, at least 12)
[glossary] shared.social.stories.story: the English uses the glossary term "Voltrix member" and the translation lacks "ilunga le-Voltrix"
[glossary] shared.social.stories.storyNew: the English uses the glossary term "Voltrix member" and the translation lacks "ilunga le-Voltrix"
```
