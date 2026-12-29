# tr-st-g2: Sesotho, group g2

Handover commit: bc67ea1d81294fe5d819b23acbea1050cfa842d9 (base e29db85). Machine translation, not read by a native speaker.

## What changed

New files `i18n/tr/st/coach/{booking,calendar,clients,exercises,frame,home}.json`: every message of the six
English files, `by: "mt"`. The files hold 660 messages; `i18n/groups.json` and the brief say 561 for g2.
No English, code, glossary, style guide or other language changed. No English change is asked for.

## Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale st --group 2` | pass: 660 translated, 0 missing, 0 stale, 0 broken; 0 errors, 77 warnings | 4 s |

The row's only check. The gate, a build and the screens were not run: they are the conductor's and later steps'.

## Hard choices

- **Booked, as a status** (`calendar.status.scheduled`, at most 10 characters): “beheleditswe” has 12, so “E beilwe”
  (it is set). Everywhere else “beheleditswe”.
- **Every Monday**: “ka Mantaha beke le beke”, one form for every day; “o mong le o mong” would change with the day's
  noun class. On a session's page the row says “E phetwa beke le beke” and the chip beside it only “Ka Mantaha”.
- **Couldn't load, couldn't save**: “… ha di a buleha”, “Ha e a bolokeha. Leka hape.”, shorter than “Ha re a kgona ho …”.
- **No end date**: “Ha e na pheletso” (it has no end).
- **Sessions a client can hold**: “Moedi wa dikwetliso ka tlelaente” (limit of sessions per client).
- **Book them anyway**: “Di beheletse feela”.
- **More details, Install anyway** in the WhatsApp invite stay in English: to my knowledge Android has no Sesotho, so the
  phone shows them in English. Not checked on a phone.
- **Message {first}** is “Molaetsa ho {first}” on the small buttons, for room.
- **Mark paid** on the very small button of Needs you is “Tshwaya tefo”; on a session's page it is the glossary's
  “Tshwaya e lefilwe”. One wording for both would be better if the screens have room.
- “gym” stays English (“Gym e kgolo”); the sample gym is “Maluti Gym”. “Sled Push” stays as gyms say it.

## Doubts for the reviewer

- “E beilwe”; the greetings “Hoseng ho monate”, “Thapama e monate”, “Mantsiboya a monate”; “Hang-hang” for Instant.
- “Ha e eso …” (not yet) is written as two words throughout.
- “Nako ya sebaka” for time zone, “Dintlha” for notes, “Disebediswa” for equipment.
- `calendar.form.pack.split` and `.uses`: the last sentence says only “Se fela ka …” (the pack, by its concord).

## Warnings left (77)

References to other groups' labels cause the glossary and same-as-english ones for settings, notifications, privacy, units,
muscles, equipment, Lehae and `home.sheet.busy`; they should clear once every st group is merged. Glossary words
used in another sense: “block time” (glossary: “ipeheletsa nako”), “join” a call (“kena”), “share” of a pack (“karolo”), “plan” as a
verb. The other glossary ones come from word order or a verb form (“theko ya hao ya kamehla”), or from a choice
above. The length ones are mostly glossary terms with no shorter form. All of them:

- `coach.calendar.book.repeatBooked` (length): 61.0 width units, over the body budget of 57.3
- `coach.calendar.book.repeatBookedOwn` (length): 34.2 width units, over the body budget of 29.2
- `coach.calendar.form.book.count` (length): 18.6 width units, over the button budget of 16.7
- `coach.calendar.form.clash.doubleBooked` (glossary): the English uses the glossary term "booked" and the translation lacks "beheleditswe"
- `coach.calendar.form.clash.failed` (glossary): the English uses the glossary term "booked" and the translation lacks "beheleditswe"
- `coach.calendar.form.client.none` (glossary): the English uses the glossary term "block" and the translation lacks "thibela"
- `coach.calendar.form.client.noneActive` (glossary): the English uses the glossary term "block" and the translation lacks "thibela"
- `coach.calendar.form.client.spoken` (glossary): the English uses the glossary term "block" and the translation lacks "thibela"
- `coach.calendar.form.day.next` (length): 16.4 width units, over the button budget of 10.0
- `coach.calendar.form.day.previous` (length): 14.9 width units, over the button budget of 14.3
- `coach.calendar.form.error.client` (glossary): the English uses the glossary term "block" and the translation lacks "thibela"
- `coach.calendar.form.pack.split` (length): 68.4 width units, over the body budget of 61.5
- `coach.calendar.form.price.setUsual` (glossary): the English uses the glossary term "usual price" and the translation lacks "theko ya kamehla"
- `coach.calendar.form.until.explain` (glossary): the English uses the glossary term "booking" and the translation lacks "peheletso"
- `coach.calendar.form.where.placeholderOnline` (glossary): the English uses the glossary term "Home" and the translation lacks "Lehae"
- `coach.calendar.repeat.lastDay` (length): 15.6 width units, over the header budget of 12.0
- `coach.calendar.repeat.until.explain` (glossary): the English uses the glossary term "booking" and the translation lacks "peheletso"
- `coach.calendar.session.noShowAgain` (length): 55.1 width units, over the body budget of 52.1
- `coach.calendar.session.payment.markPaid` (length): 12.6 width units, over the button budget of 10.7
- `coach.calendar.session.price.packShare` (glossary): the English uses the glossary term "share" and the translation lacks "arolelana"
- `coach.calendar.session.price.use` (glossary): the English uses the glossary term "usual price" and the translation lacks "theko ya kamehla"
- `coach.calendar.status.scheduled` (glossary): the English uses the glossary term "booked" and the translation lacks "beheleditswe"
- `coach.calendar.tab.empty.message` (glossary): the English uses the glossary term "free days" and the translation lacks "matsatsi a mahala"
- `coach.clients.invite.home` (glossary): the English uses the glossary term "Home" and the translation lacks "Lehae"
- `coach.clients.invite.message.accept` (glossary): the English uses the glossary term "invite code" and the translation lacks "khoutu ya memo"
- `coach.clients.invite.message.accept` (glossary): the English uses the glossary term "Home" and the translation lacks "Lehae"
- `coach.clients.invite.message.download` (glossary): the English uses the glossary term "invite code" and the translation lacks "khoutu ya memo"
- `coach.clients.invite.message.download` (glossary): the English uses the glossary term "Home" and the translation lacks "Lehae"
- `coach.clients.invite.message.link` (glossary): the English uses the glossary term "invite" and the translation lacks "memo"
- `coach.clients.invite.message.link` (glossary): the English uses the glossary term "Home" and the translation lacks "Lehae"
- `coach.clients.invite.sentHome` (glossary): the English uses the glossary term "Home" and the translation lacks "Lehae"
- `coach.clients.status.paused` (length): 14.1 width units, over the chip budget of 10.0
- `coach.clients.tab.empty.message` (glossary): the English uses the glossary term "plan" and the translation lacks "leano"
- `coach.exercises.equipment.band` (glossary): the English uses the glossary term "band" and the translation lacks "rekere"
- `coach.exercises.equipment.none` (glossary): the English uses the glossary term "bodyweight" and the translation lacks "mmele wa hao"
- `coach.exercises.library.line` (same-as-english): identical to the English
- `coach.exercises.library.line` (glossary): the English uses the glossary term "glutes" and the translation lacks "marao"
- `coach.exercises.library.line` (glossary): the English uses the glossary term "core" and the translation lacks "mesifa ya mpa"
- `coach.exercises.library.line` (glossary): the English uses the glossary term "full body" and the translation lacks "mmele wohle"
- `coach.exercises.library.line` (glossary): the English uses the glossary term "bodyweight" and the translation lacks "mmele wa hao"
- `coach.exercises.library.line` (glossary): the English uses the glossary term "band" and the translation lacks "rekere"
- `coach.exercises.muscle.core` (glossary): the English uses the glossary term "core" and the translation lacks "mesifa ya mpa"
- `coach.exercises.muscle.fullBody` (same-as-english): identical to the English
- `coach.exercises.muscle.fullBody` (glossary): the English uses the glossary term "full body" and the translation lacks "mmele wohle"
- `coach.exercises.muscle.glutes` (glossary): the English uses the glossary term "glutes" and the translation lacks "marao"
- `coach.frame.tab.clients` (length): 8.2 width units, over the tab budget of 8.0
- `coach.frame.title.booking` (length): 17.9 width units, over the header budget of 15.6
- `coach.frame.title.healthForm` (length): 12.6 width units, over the header budget of 12.3
- `coach.frame.title.newClient` (length): 12.6 width units, over the header budget of 12.0
- `coach.frame.title.newPost` (length): 14.1 width units, over the header budget of 12.0
- `coach.frame.title.newProgram` (length): 12.6 width units, over the header budget of 12.3
- `coach.frame.title.newWorkout` (length): 15.6 width units, over the header budget of 12.3
- `coach.frame.title.notifications` (glossary): the English uses the glossary term "notification" and the translation lacks "tsebiso"
- `coach.frame.title.privacy` (glossary): the English uses the glossary term "Privacy" and the translation lacks "Lekunutu"
- `coach.frame.title.settings` (glossary): the English uses the glossary term "Settings" and the translation lacks "Ditlhophiso"
- `coach.frame.title.subscription` (length): 18.6 width units, over the header budget of 13.4
- `coach.frame.title.units` (same-as-english): identical to the English
- `coach.frame.title.units` (glossary): the English uses the glossary term "Units and formats" and the translation lacks "Diyuniti le dibopeho"
- `coach.home.account.trial.title` (glossary): the English uses the glossary term "free days" and the translation lacks "matsatsi a mahala"
- `coach.home.join.button` (glossary): the English uses the glossary term "join" and the translation lacks "ikopanya le"
- `coach.home.join.spoken` (glossary): the English uses the glossary term "join" and the translation lacks "ikopanya le"
- `coach.home.need.inviteSent` (length): 29.8 width units, over the row budget of 28.1
- `coach.home.need.noShows` (length): 37.2 width units, over the row budget of 36.2
- `coach.home.need.pack` (length): 27.5 width units, over the row budget of 22.8
- `coach.home.needRow.markPaid` (glossary): the English uses the glossary term "mark paid" and the translation lacks "tshwaya e lefilwe"
- `coach.home.needRow.markPaidSpoken` (length): 16.4 width units, over the button budget of 11.9
- `coach.home.needRow.sellSpoken` (length): 15.6 width units, over the button budget of 14.3
- `coach.home.needs.empty.message` (length): 96.7 width units, over the body budget of 95.8
- `coach.home.requests.status.expired` (length): 11.9 width units, over the chip budget of 10.0
- `coach.home.requests.status.withdrawn` (length): 10.4 width units, over the chip budget of 10.0
- `coach.home.settings` (glossary): the English uses the glossary term "Settings" and the translation lacks "Ditlhophiso"
- `coach.home.sheet.busy` (same-as-english): identical to the English
- `coach.home.sheet.pack` (length): 30.5 width units, over the row budget of 26.8
- `coach.home.shortcut.clientSpoken` (length): 12.6 width units, over the button budget of 11.9
- `coach.home.shortcut.workoutSpoken` (length): 15.6 width units, over the button budget of 13.1
- `coach.home.stats.activeClients` (length): 17.1 width units, over the chip budget of 15.6
- `coach.home.toast.booked` (length): 23.8 width units, over the body budget of 20.8

## For the conductor

- Glossary and style guide could settle: time zone, note(s), equipment, undo (“Etsolla”), “gym”, “every {weekday}”,
  the pattern for “couldn't load/save”, a 10-character “booked” status, and a short “Mark paid”. This package changed
  neither file.
- `groups.json` counts 561 messages for g2; the files hold 660. Worth a look at the count, not a blocker.
- Commits carry two co-author lines: the task's, and that of the model that did the work (Notes for Train 5).
