# tr-ss-g3: siSwati, group g3

Handover commit: 9d50159874bb5c55d17ba39e5d55de53b84a91f3, on `worldwide-tr-ss-g3` from e29db85.

## 1. What changed

- New: `i18n/tr/ss/coach/money.json` (187 messages), `nutrition.json` (60), `programs.json` (300) and `records.json` (362):
  909 keys, all `by: "mt"`. The group's 737 counts distinct English texts. `coach.records.voltrix` is
  `translate: false` and stays out.
- No English, code, glossary, style guide or other language changed. No English change is needed.
- Translated by a model from the glossary, the style guide and the notes. No speaker, dictionary or corpus was consulted:
  siSwati is one of the languages step 1 called least sure, so section 4 names what a native reader should look at first.

## 2. Checks

| Command | Result | When, how long |
|---|---|---|
| `node i18n/tools/check.mjs --locale ss --group 3` | exit 0; 909 translated, 0 missing, 0 stale, 0 broken, 0 errors, 138 warnings | 2026-12-29 06:25 UTC, 3.7 s |

Nothing was looked at on a screen: that is step 5.

## 3. Hard choices

- **Dates** always follow a colon or stand in brackets, or a range takes a dash ("Liphela: …", "{start} – {end}"), as the guide asks.
- **"Couldn't save"** is "Akukalondvolotwa. Tama futsi." (it has not been saved): short and blames nobody. Loading and
  refreshing use "Akukakhoneki kulayisha / kuvuselela …".
- **Mark paid** is "Kukhokhiwe" on titles and buttons, with the amount after a colon ("Kukhokhiwe: R2 300").
- **"in the Voltrix app"** is "ku-Voltrix": the glossary has no word for "app".
- **Last workout / Last check-in** (14 letters at most): "Wagcina kujima" (last trained) and "Umbiko wakhe" (their report).
  "Last" is lost in the second, since "Umbiko wekugcina" has 16; the time over it carries the meaning.
- **No-shows** for one client is "akafikanga ka-#" (didn't come # times); for several clients "labangafikanga: #".
- **Reps** in the sets line are "ema-rep 8–12", noun first, without the concord "langu-", which would make the line long.
- **End of plans** is "Kutawuphela …" (will end): "Kuphela …" can also be read as "only".
- **Any day** is "Noma nini" (any time), so the chip and the lines under workouts use the same short words.
- **Example breakfast** is two eggs, not three: "lamatsatfu" went one letter over the limit of 66.
- **Agreement** gives some repeated English texts more than one translation: Other, Paid, Not paid, Not set, No-shows,
  Show more, Show fewer, Show all, Couldn't remove it, Back (the body, a button, a photo).

## 4. For the native check and the reviewer, first

- Check-in answers: week "Kamatima, Hhayi kahle, Kulungile, Kahle, Kahle kakhulu"; energy and stress "Phansi kakhulu"
  to "Etulu kakhulu"; stress itself "Kukhatsateka" (being troubled).
- "I-1RM lesetulu (lelinganisiwe)" for the estimated best one-rep max; "Kute lokuphawuliwe" for "No flags";
  "Lotsintfwa nakuphutfuma" for "Emergency contact"; "Labaphakatsi" and "Labachubekile" for the levels.
- Body parts "Lukhalo", "Litsanga", "Emahlombe"; "Fonela" for calling; "umzuzwana" for a second.
- "ite / ate intsengo" (has no price) and the forms "nasemukele", "nasajoyinile" (once they have …).

## 5. Warnings left, for tf-ss-g3

Length: mostly siSwati's long words on short English. Glossary: the term is there in another inflected form (a passive,
another class, a locative) that the stem match does not see, or the English word has another meaning in that message
("pack" as packaging, "sets", "share"). Left out on
purpose: buttons and titles that drop what the screen already says (`money.sell.save`, `money.ends.title`,
`nutrition.plan.save`, `records.checkIn.send`, `records.bookWeekly`, which stands beside "Bhukha"), "umbiko" without
"weliviki" where the line is short (`records.stat.lastCheckIn`, `stat.unknown`, `stat.weekSpoken`),
`programs.doneEditing` ("Cedza kuhlela") and `programs.video.keepOpen` ("kuze kuphele").

### Length (62)

- `money.client.noPacks` (body, 100.4 of 94.8), `money.client.owedWhat` (body, 37.2 of 30.2),
  `money.client.paidRecently` (header, 29.8 of 24.6), `money.client.sellPack` (button, 14.1 of 13.1),
  `money.earnings.moreFailed` (body, 32.0 of 31.2), `money.earnings.priced` (body, 58.8 of 58.3),
  `money.earnings.refreshFailed` (body, 32.7 of 32.3), `money.item.label` (row, 22.3 of 21.4), `money.markPaid.button`
  (button, 20.1 of 19.0), `money.pack.atLeast` (body, 43.2 of 40.6), `money.prices.change.body` (body, 67.7 of 66.7),
  `money.prices.priced` (row, 24.6 of 21.4), `money.prices.usual` (header, 17.1 of 12.3), `money.priceSheet.own`
  (chip, 10.4 of 10.0), `money.priceSheet.usual` (chip, 12.6 of 10.0), `money.saved` (chip, 10.4 of 10.0),
  `money.sell.sold` (body, 43.2 of 29.2), `money.sell.title` (header, 16.4 of 13.4), `nutrition.diary.dayBefore` (row,
  20.1 of 18.0), `programs.equipment.band` (chip, 11.9 of 10.0), `programs.give.ending` (body, 60.3 of 55.2),
  `programs.give.noClients.message` (body, 27.5 of 27.1), `programs.give.summary` (body, 35.7 of 29.2),
  `programs.length` (row, 31.2 of 28.1), `programs.muscle.fullBody` (chip, 10.4 of 10.0), `programs.program.facts`
  (row, 35.0 of 34.8), `programs.program.later.message` (body, 89.3 of 87.5), `programs.program.slot.to.less` (button,
  16.4 of 15.5), `programs.program.slot.to.more` (button, 15.6 of 15.5), `programs.program.slot.weeksOf` (body, 14.1
  of 12.5), `programs.template.minutesRangeSpoken` (row, 37.9 of 37.5), `programs.template.stat.days` (chip, 13.4 of
  12.3), `programs.workout.directNote` (body, 48.4 of 47.9), `records.booking.paused` (body, 64.0 of 63.5),
  `records.checkIn.energy.veryLow` (chip, 10.4 of 10.0), `records.checkIn.stress.veryLow` (chip, 10.4 of 10.0),
  `records.checkIn.week` (header, 12.6 of 12.0), `records.doctorOk.title` (header, 12.6 of 12.3),
  `records.habits.none` (body, 38.7 of 36.5), `records.habits.rowSpoken` (row, 98.2 of 84.4),
  `records.healthForm.emptyTitle` (header, 23.1 of 20.1), `records.invite.sent` (header, 13.4 of 12.3),
  `records.leave.reply` (body, 41.7 of 38.5), `records.log.cardSpoken` (long, 51.3 of 41.7), `records.log.newBests`
  (header, 13.4 of 12.0), `records.log.newBestsCount` (chip, 14.1 of 11.2), `records.log.yourPlan` (chip, 10.4 of
  10.0), `records.notFound.title` (header, 19.3 of 17.9), `records.plan.empty.title` (header, 16.4 of 12.3),
  `records.plan.end.title` (header, 16.4 of 12.0), `records.plan.pastTitle` (header, 14.9 of 14.5),
  `records.plan.prevWeek` (row, 19.3 of 18.0), `records.progress.bodyWeight` (header, 12.6 of 12.3),
  `records.progress.measureChart` (long, 20.8 of 15.6), `records.progress.noPose` (chip, 11.2 of 10.0),
  `records.progress.weightChange` (row, 29.8 of 24.1), `records.progress.weightSpoken` (long, 32.0 of 30.2),
  `records.same.confirm` (button, 17.1 of 13.1), `records.sellPack` (button, 14.1 of 13.1),
  `records.stat.lastCheckInSpoken` (row, 20.1 of 18.7), `records.stat.noCheckIn` (row, 21.6 of 20.1),
  `records.stat.weekSpoken` (row, 37.9 of 33.5).

### Glossary stem not found (76)

- Home: `records.invite.sentAccount`.
- archive: `records.archive.message`.
- book: `records.bookWeekly`.
- booked: `money.earnings.footOld`, `records.archivedNoBooking`, `records.pausedNoBooking`.
- check-in: `records.progress.empty`, `records.progressEmpty.message`, `records.stat.lastCheckIn`,
  `records.stat.unknown`, `records.stat.weekSpoken`.
- delete: `programs.deleteFailed`, `programs.program.missing.message`, `programs.workout.removeItem.message`,
  `records.more.pauseHint`.
- demo video: `programs.workout.removeItem.message`.
- doctor’s OK: `records.healthForm.signedAgain`.
- done: `money.client.empty.message`, `money.earnings.emptyMessage`, `money.earnings.footMoney`,
  `money.earnings.footOld`, `money.earnings.notReady`, `money.owed.empty.message`, `money.sell.useUnpaid`,
  `programs.doneEditing`, `programs.video.keepOpen`.
- earnings: `money.prices.fillFailed`.
- exercise: `programs.tab.library.title`, `programs.tab.noWorkouts.message`.
- food: `nutrition.check.credit`.
- goal: `records.edit.contact`.
- invite: `records.invite.declinedBody`.
- log: `nutrition.diary.empty`, `records.progress.measurementsLatest`.
- no-show: `records.more.sessions`.
- not paid: `money.sell.useUnpaid`.
- nutrition plan: `records.leave.both`, `records.leave.nutrition`.
- own price: `money.pack.removeBooked`.
- pack: `money.ends.title`, `money.sell.save`, `nutrition.check.scanHint`.
- paid: `money.client.noPacks`, `money.client.notPaid`, `money.client.paidLine`, `money.client.paidUp`,
  `money.owed.empty.title`, `money.owed.markSpoken`, `money.pack.notPaid`, `money.paidOn.label`, `money.pay.howTitle`,
  `money.pay.methodSpoken`, `money.pay.paidLine`, `money.pay.toastPaid`, `money.pay.toastUnpaid`, `money.pay.unpaid`,
  `money.pickMethod`, `money.sell.unpaidMove`, `money.sell.useUnpaid`, `records.paidUp`.
- paid up: `money.client.noPacks`, `money.owed.empty.title`.
- plan: `nutrition.plan.save`.
- remove: `nutrition.plan.removeFailed`.
- reply: `records.checkIn.send`.
- reps: `records.log.best.e1rm`, `records.log.e1rmNote`.
- session: `money.earnings.setPrice.title`, `money.priceSheet.title`, `records.price.spoken`, `records.price.title`.
- sets: `money.prices.footnote`.
- share: `money.earnings.footMoney`.
- sign up: `records.invite.notYetBodyEmail`.
- workout history: `programs.give.ending`, `records.invite.goneBody`.

## 6. For the conductor

- The glossary could gain, so that g3 and the client's own check-in form (g4) agree: Energy "Emandla", Stress
  "Kukhatsateka" and the answer words of section 4; beginner, intermediate and advanced; copy "ikhophi"; note
  "inothi, emanothi"; "app" (here always "ku-Voltrix"). tr-ss-g4 runs beside this package and may have chosen others.
- Forms the stem match lacks: paid "kukhokhwe, likhokhwe", not paid "langakakhokhwa", done "lentiwe", booked
  "labhukhiwe, akabhukhelwa".
- `coach.money.prices.ownHint` quotes the client page's "More" button, which has no key of its own to refer to: written
  "Lokunye", as `coach.records.header.more` says it.
- The commits carry the trailer of the model that wrote them (Claude Opus 5.6), from the agent's own attribution
  instruction, not the Fable line of the task text (as K5's did in Train 3).
