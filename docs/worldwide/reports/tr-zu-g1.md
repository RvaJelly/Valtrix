# tr-zu-g1. isiZulu (`zu`), group g1: report

- **Package.** tr-zu-g1 (PLAN.md "Trains 5 to 8", step 2 row; Train 5, wave A).
- **Branch.** `worldwide-tr-zu-g1`, from e29db85.
- **Handover commit.** `7fb80a0451ac9b59251770b73dfbe823ac76c4d6`.
- **Files.** Ten new files, `i18n/tr/zu/shared/{account,blocks,calendarLink,chat,food,hold,notices,notify,offline,social}.json`:
  608 messages, all `by: "mt"`. The five `translate: false` messages of `hold.json` are left out. No English change.

The translation is made from knowledge of the language: no speaker, dictionary or corpus was consulted.

## 1. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale zu --group 1` | pass: 608 translated, 0 missing, 0 stale, 0 errors, 109 warnings (section 3) | 3.5 s, 2026-12-29 05:06 UTC |
| `node i18n/tools/check.mjs --locale zu` (what CI runs) | 0 errors; the 3,752 missing messages are the other groups' | about 4 s |

The no-break spaces were compared with the English by script: the same number in every message but `hold.link.information`
(two for three, since "noma ukuthi isulwe" is one word shorter; it still stays together).

## 2. Hard choices, for the reviewer

- **You and they in the past tense** are the same word in isiZulu ("uthe", "uthumele"). The spoken chat bubbles therefore start
  with "Wena" and "Yena" (`chat.bubble.*`). Their status agrees with the thing sent: umlayezo u-, isithombe si-, i-reel i-; a photo
  or reel that was read is "Sibonwe", "Ibonwe" (seen).
- **App** is "uhlelo lokusebenza", as phones say, always with "lokusebenza", because "uhlelo" alone is a program. The glossary has no entry.
- **Turn on, turn off** are "vula" and "cisha", so that "vala" stays "close". The scanner's light is "ithoshi" (torch).
- **They**, for a person with no name, is "lo muntu" where a bare "u-" would read as "you" (`chat.call.end.busy`, `callingYou`, `chat.paused`).
- **Kept and removed reports** (`notices.report.kept`): the second English sentence went into the branches, because "it stays up" agrees with the noun.
- **Intimate images** are "izithombe zocansi zangasese" (private sexual pictures); **bullying** is "ubuqhwaga". Read these first, with
  `social.report.helpline`, `report.emergency` and the `hold.reason.*` texts.
- **Records** in the end-of-access notices are "okubhaliwe" (what was written down): "amarekhodi" is personal bests here.
- **Send report** is "Faka isikhalazo" (lodge a complaint), the usual phrase.
- **Your story** (`social.stories.yours`, at most 12) is "I-story yami" (my story): "I-story yakho" has 13 characters.
- **Open phone settings** on the call screen (at most 20) is "Vula izilungiselelo": "Izilungiselelo zefoni" has 21.
- **Minutes** are "amaminithi", the word the format data uses beside them.
- **Dates** in the `medium` style follow a colon, as the style guide asks (`hold.suspended.until`, `hold.maintenance.back`).
- **Accounts are for people 18 and older**: "Voltrix" is left out of the sentence to keep it short.

## 3. Warnings left (109)

Length (11): shorter wording would lose the meaning or the glossary's word.

- `chat.bubble.mine.text`, `.photo`, `.photoCaption`, `.reelPlain`: heard, never seen; "Wena" is needed.
- `chat.call.end.ended`, `chat.call.end.missed`, `food.sheet.factsServing`, `notify.quiet.sheetUntil`, `social.share.title`: over by one width unit or less.
- `hold.suspended.until`; `notify.settings.saved` ("Kulondoloziwe", the glossary's save).

Punctuation (1): `notify.reminder.off`, the English's own › between two page names, read as a quotation mark.

Glossary (97), by term. Most are the chosen term with another noun-class prefix, which the check does not recognise. The real departures are:
`leave` (leaving a page is "phuma", as the glossary's note says), `pack` in `food.scan.intro.body` (packaging, "iphakethe"),
`paused` in `hold.reason.safety` (an account is "misa"), `sign out` in `hold.*signedOut*` ("ukhishiwe": Voltrix did it),
`phone settings` in `chat.call.control.openSettings` (above), and `Needs you` (not the list's title here).

- Needs you: `notify.ask.coach.answered`
- Voltrix member: `social.comments.options`, `social.owner.suspend`, `social.seeProfile`, `social.share.sendTo`, `social.share.sentTo`, `social.stories.story`, `social.stories.storyNew`
- barcode: `food.scan.blocked.phone`, `food.scan.blocked.web`, `food.scan.failed.body`, `food.scan.field`, `food.scan.noCamera`, `food.scan.type`
- block: `social.block.title`
- booking: `notify.choice.sessions.client`, `notify.status.ask.body`, `notify.status.blocked.body`
- calendar link: `calendarLink.get`
- calendar: `calendarLink.confirmOff.title`, `calendarLink.elsewhere`, `calendarLink.failed`, `calendarLink.footnote`, `calendarLink.get`, `calendarLink.google`, `calendarLink.intro`, `calendarLink.toast.addElsewhere`, `calendarLink.toast.off`
- calories: `food.row.detail`, `food.row.spoken`, `food.row.spokenNoBrand`, `food.row.subtitle`
- check-in: `notify.ask.updates.client`, `notify.choice.updates.client`
- client: `chat.chat.delete.message`, `chat.chat.videoCall`, `chat.chat.voiceCall`, `chat.person.more`, `social.share.sendTo`, `social.share.sentTo`
- comment: `notices.report.banned`, `social.comments.empty.title`, `social.comments.options`, `social.report.commentGone`, `social.report.thanks.message`, `social.report.titleContent`
- decline: `chat.call.leave.declineTitle`
- delete: `hold.link.information`, `social.menu.deleting`
- food: `food.credit`, `food.scan.intro.title`
- leave: `blocks.leave.leave`, `blocks.leave.title`
- log: `food.chart.empty`
- message: `chat.chat.error.delete`, `notices.home.line`, `notify.announcement.close`, `notify.ask.where`, `notify.messageText.off`, `notify.messageText.title`, `notify.status.ask.body`, `notify.status.blocked.body`
- notification: `notify.privacy`, `notify.settings.loadFailed`
- pack: `food.scan.intro.body`
- paused: `hold.reason.safety`
- phone settings: `chat.call.control.openSettings`
- profile: `blocks.photo.none`, `notices.removed.title`, `notices.report.banned`
- remove: `social.deleteAsk.message`
- report: `notices.empty.message`, `notices.report.title`, `social.report.anonymousPerson`, `social.report.commentGone`, `social.report.thanks.message`
- request: `notify.ask.bookings.title`, `notify.choice.updates.client`
- serving: `food.row.detail`, `food.row.spoken`, `food.row.spokenNoBrand`, `food.row.subtitle`
- session: `notify.channel.reminders`, `notify.reminder.on`, `notify.reminder.title`, `notify.row.remindersOff`, `notify.status.later.android`, `notify.status.later.ios`
- sign in: `notify.status.web`
- sign out: `hold.signedOut.body`, `hold.title.signedOut`
- suspended: `hold.reason.legal`, `hold.reason.other`
- trainer: `blocks.verified.body`, `chat.person.more`, `notify.ask.client.message`
- verified: `blocks.verified.title`

## 4. For the conductor

1. **A double full stop.** `i18n/data/cldr/zu.json` has a full stop inside `relative.day.past.other` ("ezinsukwini ezingu-{0} ezedlule."), so
   `calendarLink.lastUsed` ends in ".." for 2 to 6 days ago, and `notices.sentRecent` shows a stop the other times lack. CLDR's own slip;
   the fix is in the format data, outside this package.
2. **Glossary forms.** These forms would clear most of the 97 warnings: "lekhalenda", "yekhalenda", "ekhalenda"; "bhakhodi"; "layezo"; "mbono", "mibono";
   "klayenti"; "qeqeshi"; "seshini"; "lungu le-Voltrix"; "phrofayela"; "khalori"; "sabelo"; "sikhalazo", "zikhalazo"; "saziso", "zaziso";
   "bhukha"; "mibiko yeviki".
3. **Glossary entries to add**, so the groups agree: app "uhlelo lokusebenza", browser "isiphequluli", turn on "vula", turn off "cisha", tap "thepha",
   badge "ibheji", photo "isithombe", minutes "amaminithi", loading "iyalayisha". The other isiZulu groups may have chosen differently: worth a look at the merge.
4. **Style guide.** It could say how to tell "you" from "he or she" in the past tense (Wena, Yena), and that › in a page path is not a quotation mark.
5. **Report file.** PLAN.md rule 12 says translation packages write no report; the launcher's brief asks for this one, so it is written.
6. **Counts.** `groups.json` gives 561 messages for g1; the check counts 608 that need a translation (613 with the five English-only ones).
7. **Commit trailers.** The two translation commits carry only the task's trailer; the agent's own model trailer is beside it on the report commit.
