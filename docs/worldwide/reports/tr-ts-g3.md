# tr-ts-g3. Group g3 in Xitsonga (`ts`): report

Handover commit: 705affefe1e6fc335d09883ecba51ad8d32ff3c7, on branch `worldwide-tr-ts-g3`, from e29db85.

## 1. What changed

Four new files, every translatable message of the group, `by: "mt"`: `i18n/tr/ts/coach/money.json` (187),
`nutrition.json` (60), `programs.json` (300) and `records.json` (362). That is 909 keys; `groups.json` counts 737.
`coach.records.voltrix` is `translate: false` and has no entry. No other file changed, and no English.

These are a machine's translations. No Xitsonga speaker has read them and no dictionary was consulted; section 3 lists
the words most in need of one.

## 2. Checks

| Check | Command | Result | When (UTC) |
|---|---|---|---|
| Group g3 | `node i18n/tools/check.mjs --locale ts --group 3` | pass: 909 translated, 0 missing, 0 stale, 0 broken; 0 errors, 249 warnings | 2026-12-29 06:16, 4 s |

Besides the check, the messages with a plural or a select were expanded into their variants with a scratch script and
about the first ten of each were read as sentences. The apps were not run: that is the screenshot review's step.

## 3. Hard choices, for the reviewer and the native check

Words neither the glossary nor the style guide gives, least sure first:

| English | Xitsonga | Doubt |
|---|---|---|
| Thigh (measurement) | Nenge wa le henhla | "Upper leg": no single word was sure, and "nyonga" is the hip. Too long for its chip. |
| Waist, Hips | Xisuti, Tinyonga | Check that these are what a tape measure goes round. |
| No flags (health form) | Ku hava mhaka | "Nothing the matter": must mean only that every answer was no, not that a doctor agreed. |
| Stress | Ntshikelelo | "Pressure"; also said of blood pressure. |
| Low, High (energy, stress) | Hansi, Henhla | Adverbs, so one pair serves both questions; a class concord would not fit the chips. |
| Overall (week) | Vhiki | "Week: Good". "Ringene" (Okay) leaves its concord out. |
| Rough, Not great | Ri tikile, Hayi kahle | "It was hard", "not well". |
| Beginner, Intermediate, Advanced | Vasunguri, Va le xikarhi, Va ntokoto | The people a template is for, not the level. |
| Note, Notes | Notsi, Tinotsi | "Xitsundzuxo" is the glossary's reminder. |
| Average | Avhareji | "Xiringaniso" can be read as a measure. |
| Currency, another currency | Muxaka wa mali, mali ya tiko rin’wana | "Kind of money", "another country's money". |
| Page | Pheji | Rather than "tluka". |
| Refresh, load and upload | Pfuxeta, layicha | One verb for load and upload. |
| Undo | Tlherisela | The same verb as Restore. |
| Tap to play | Tshikelela ku tlanga | |
| Breakfast | Xifihlulo | |
| Emergency contact | Wo foneriwa hi xihatla | "The one to phone in an emergency". |

Constructions:

- **Counts in short lines** are labels, "Endliwile: 6 · Ku nga ti: 1", since "done" and "no-show" would need a noun to
  agree with. One client's no-shows are "Ku nga ti" (not coming); the settings heading is "Lava nga tanga".
- **Mark paid** buttons state the result, "R2 300 yi hakeriwile", after the glossary's "Swi hakeriwile". The message
  after it (`markPaid.done`) reads the same.
- **Last workout, Last check-in** (at most 14 characters) are "U jimile rini" (when did they train) and "Xiviko rini"
  (report when): "Ku jima ko hetelela" and even "Xiviko xa vhiki" are too long.
- **Last week** in `stat.week` (at most 12) is "Vhiki ra 1", the same as one week ago: "Vhiki leri hundzeke" is too long.
- **Any day** is "rihi na rihi", so that it is not read as "every day" ("masiku hinkwawo"). The chip drops "siku".
- **Book weekly** is only "Vhiki na vhiki": it stands beside "Bukha".
- **Reps in a range** put the noun first, "ti-rep ta 8–12", so both plural branches hold the bare number.
- **Quotation marks** were added around quoted labels and some program and exercise names, as the style guide asks.
- **`checkIn.answers`, `checkIn.answersSpoken`** keep the English text: they are references, numbers and marks only.
- **Examples**: breakfast is eggs, bread and tea; Weet-Bix stays, being sold in South Africa.

Some English texts have more than one translation on purpose, by the noun they stand for: Other, Not paid, Couldn’t
remove it, Done, Show more, Show fewer, Show all, No-shows, Not set, Back (the body, the button), Any day.

## 4. Warnings left, for the fixer (249)

### Length (172), as width/budget

Xitsonga writes its concords and linking words apart, so sentences grow. Most of these are `body` and `long` texts that
wrap; the tabs, chips, buttons and headers are the ones to look at on the screens.

- tab, programs (1): `tab.segment.programs` 8.2/8.0.
- tab, records (1): `tab.overview` 8.2/8.0.
- chip, money (4): `method.eft` 16.4/14.5, `pack.notPaid` 11.9/10.0, `priceSheet.usual` 11.2/10.0, `saved` 11.2/10.0.
- chip, records (3): `log.yourPlan` 10.4/10.0, `progress.measure.thigh` 13.4/10.0, `progress.noPose` 12.6/10.0.
- button, money (3): `earnings.next` 12.6/11.9, `owed.markSpoken` 19.3/11.9, `tryAgain` 11.2/10.7.
- button, nutrition (2): `plan.addMeal` 20.1/11.9, `plan.edit` 11.2/10.7.
- button, programs (8): `addToPlan.submit` 14.1/13.1, `give.weekLater` 15.6/14.3, `program.slot.from.less` 20.1/17.9,
  `program.slot.from.more` 19.3/17.9, `program.slot.to.less` 18.6/15.5, `program.slot.to.more` 17.9/15.5, `tryAgain`
  11.2/10.7, `video.addSpoken` 11.9/10.7.
- button, records (9): `archive.confirm` 14.9/10.0, `edit.save` 15.6/14.3, `healthForm.message` 10.4/10.0,
  `invite.addNew` 27.5/22.6, `notFound.back` 18.6/17.9, `plan.addToPlan` 14.1/13.1, `progress.showAll` 10.4/10.0,
  `same.confirm` 16.4/13.1, `tryAgain` 11.2/10.7.
- header, money (3): `client.notPaid` 12.6/12.0, `client.paidRecently` 33.5/24.6, `prices.usual` 13.4/12.3.
- header, nutrition (2): `diary.title` 13.4/12.0, `plan.meals` 14.9/12.0.
- header, programs (1): `addToPlan.title` 20.1/19.0.
- header, records (11): `archive.title` 17.9/12.0, `archived.title` 14.9/13.4, `checkIns.title` 12.6/12.0,
  `doctorOk.title` 16.4/12.3, `edit.contact` 20.8/17.9, `healthForm.emptyTitle` 21.6/20.1, `invite.sent` 17.1/12.3,
  `log.newBests` 15.6/12.0, `plan.anyDay` 12.6/12.0, `plan.empty.title` 14.9/12.3, `plan.pastTitle` 18.6/14.5.
- row, money (6): `client.packLine` 72.9/72.3, `earnings.emptyMonth` 24.6/24.1, `earnings.emptyWeek` 29.0/28.1,
  `earnings.packsSold` 18.6/18.0, `pay.methodSpoken` 32.7/30.8, `pay.toastPaid` 29.8/28.1.
- row, programs (5): `addToPlan.added` 24.6/22.8, `program.slot.from.spoken` 21.6/21.4, `program.slot.to.spoken`
  20.1/18.7, `template.addedProgramShort` 29.8/29.5, `template.minutesRangeSpoken` 40.2/37.5.
- row, records (13): `doctorOk.cleared` 31.2/25.4, `habits.rowSpoken` 93.0/84.4, `log.best.done` 28.3/25.4,
  `more.archive` 23.1/18.7, `more.restoreHint` 33.5/32.1, `phone.copied` 21.6/18.0, `photo.spoken` 26.0/21.4,
  `progress.photoSpoken` 43.2/42.9, `stat.lastCheckInSpoken` 21.6/18.7, `stat.noCheckIn` 21.6/20.1, `stat.weekSpoken`
  40.2/33.5, `toast.active` 22.3/21.4, `waiting.since` 32.7/30.8.
- body, money (28): `client.empty.message` 74.4/52.1, `client.noPacks` 119.0/94.8, `client.owedWhat` 36.5/30.2,
  `client.putOnDone` 52.8/47.9, `client.putOnFailed` 41.7/40.6, `earnings.emptyMessage` 60.3/52.1,
  `earnings.fillFailed` 44.6/40.6, `earnings.loadFailed` 38.7/34.4, `earnings.moreFailed` 39.4/31.2,
  `earnings.notReady` 59.5/58.3, `earnings.priced` 60.3/58.3, `earnings.refreshFailed` 38.7/32.3,
  `earnings.setPrice.body` 50.6/44.8, `earnings.unpriced` 31.2/30.2, `markPaid.loadFailed` 44.6/41.7,
  `owed.empty.message` 74.4/60.4, `owed.loadFailed` 34.2/33.3, `owed.refreshFailed` 32.7/31.2, `pack.atLeast`
  50.6/40.6, `pack.removeFailed` 32.7/31.2, `pay.paidLine` 34.2/26.0, `prices.change.body` 68.4/66.7,
  `prices.chargeNote` 125.0/105.2, `prices.fillFailed` 61.8/56.2, `saveFailed` 32.7/26.0, `sell.sold` 37.2/29.2,
  `sell.unpaidMove` 69.2/66.7, `undoFailed` 35.0/26.0.
- body, nutrition (6): `diary.loadFailed` 71.4/68.7, `plan.emptyMeals` 67.7/56.2, `plan.intro` 149.5/145.8,
  `plan.nothing` 53.6/44.8, `plan.saveFailed` 37.9/35.4, `plan.wholeNumbers` 60.3/57.3.
- body, programs (29): `addToPlan.whoGets` 47.6/46.9, `deleteFailed` 33.5/31.2, `give.alongside` 108.6/107.3,
  `give.clientsFailed` 35.7/33.3, `give.noClients.message` 36.5/27.1, `give.noPrograms` 58.8/55.2, `give.planFailed`
  28.3/28.1, `give.programsFailed` 35.0/34.4, `give.summary` 35.7/29.2, `pick.noMatch` 22.3/18.7,
  `pick.noWorkouts.message` 39.4/35.4, `program.later.message` 94.5/87.5, `program.slot.afterEnd` 43.9/41.7,
  `program.slot.daysHint` 50.6/50.0, `program.slot.weeksOf` 15.6/12.5, `tab.deleteWorkout.message` 68.4/64.6,
  `tab.loadFailed` 35.0/34.4, `tab.refreshFailed` 35.0/32.3, `template.addedProgram` 49.8/42.7, `video.addFailed`
  45.4/42.7, `video.error.load` 58.0/55.2, `video.error.photo` 40.9/39.6, `video.tip` 49.1/39.6, `workout.clientNote`
  40.2/39.6, `workout.delete.client` 57.3/56.2, `workout.delete.library` 117.6/116.7, `workout.directNote` 61.0/47.9,
  `workout.empty.message` 78.1/77.1, `workout.removeItem.message` 63.2/62.5.
- body, records (30): `account.notExpected` 78.1/76.0, `archived.body` 135.4/116.7, `archivedNoBooking` 42.4/34.4,
  `booking.off` 43.9/43.7, `booking.on` 42.4/38.5, `booking.paused` 79.6/63.5, `habits.failed` 68.4/63.5,
  `habits.none` 46.9/36.5, `healthForm.disclaimer` 97.5/95.8, `healthForm.signed` 34.2/26.0, `healthForm.signedAgain`
  47.6/40.6, `invite.leftBody` 174.1/170.8, `leave.both` 64.7/62.5, `leave.nutrition` 49.1/49.0, `leave.reply`
  43.9/38.5, `log.failed` 66.2/65.6, `log.moreFailed` 69.9/67.7, `notes.placeholder` 59.5/53.1, `notes.spoken`
  14.1/13.5, `pausedNoBooking` 32.7/32.3, `photo.failed` 67.7/64.6, `photo.unreadable` 25.3/25.0, `plan.end.failed`
  39.4/37.5, `plan.end.message` 67.0/64.6, `plan.failed` 28.3/28.1, `plan.moveFailed` 42.4/29.2, `plan.remove.failed`
  32.7/31.2, `plan.remove.message` 21.6/19.8, `plan.renameFailed` 35.0/31.2, `progress.failed` 67.0/65.6.
- long, money (2): `earnings.footMoney` 188.2/159.4, `earnings.footOld` 114.6/99.0.
- long, records (5): `log.bestSpoken` 86.3/84.4, `log.cardSpoken` 45.4/41.7, `progress.measureChart` 32.7/15.6,
  `progress.measureSpoken` 43.9/29.2, `progress.weightSpoken` 39.4/30.2.

### Glossary (77)

Most are the term in a form the stem match does not know: relative and negative forms ("leti endliweke", "a yi si
hakeriwa", "leswi kolotiwaka"), "nxavo wa tona" or "nxavo wa {first}" for "nxavo wa yena", or a word met inside a
`{@key}` reference or in another sense ("sets the code", "share of the pack", "one-rep max"). A few leave the term out on
purpose, for space or because the noun is already said: `sell.useUnpaid`, `owed.empty.title`, `bookWeekly`,
`stat.lastCheckIn`.

- money: `client.footer` (paid), `client.noPacks` (paid up, paid), `client.nothingOwed` (owes), `client.notPaid`
  (paid), `client.paidRecently` (paid), `client.paidUp` (paid), `client.putOnDone` (owes), `earnings.ahead` (booked),
  `earnings.fill.body` (own price), `earnings.footMoney` (done, share), `earnings.footOld` (booked, no-show),
  `earnings.notReady` (done), `earnings.setPrice.body` (Home), `earnings.unpriced` (done), `markPaid.loadFailed`
  (owes), `markPaid.nothing` (owes), `markPaid.owedIn` (owes), `owed.empty.message` (done), `owed.empty.title` (paid
  up, paid), `pack.atLeast` (done), `pack.notPaid` (paid), `pack.removeBooked` (own price), `paidOn.label` (paid),
  `pay.toastUnpaid` (paid), `pay.unpaid` (paid), `pickMethod` (paid), `prices.change.body` (booked),
  `prices.chargeNote` (owes), `prices.fill.body` (booked, own price), `prices.fillFailed` (earnings),
  `prices.footnote` (booked, sets), `prices.ownHint` (own price), `priceSheet.note` (booked), `sell.bookedKeep`
  (booked, own price), `sell.unpaidMove` (done, owes, paid, not paid), `sell.useBooked` (booked), `sell.useUnpaid`
  (session, done, paid, not paid).
- nutrition: `plan.intro` (meal).
- programs: `video.keepOpen` (done), `workout.removeItem.message` (demo video, delete).
- records: `archive.message` (archive), `archivedNoBooking` (booked), `booking.paused` (paused), `bookWeekly` (book),
  `habits.none` (log), `invite.sentAccount` (Home), `log.best.done` (done), `log.best.e1rm` (reps), `log.bestSpoken`
  (done), `log.e1rmNote` (reps), `log.empty` (log), `more.pauseHint` (delete), `nothingBooked` (booked), `paidUp`
  (paid), `pausedNoBooking` (paused, booked), `plan.end.message` (done), `price.line` (own price), `progress.empty`
  (log), `progress.measurementsLatest` (log), `stat.lastCheckIn` (check-in), `stat.noWorkout` (log), `stat.unknown`
  (check-in).

## 5. For the conductor

- **Glossary forms** to consider, aimed at the glossary warnings (not tried): "endliweke", "bukhiweke", "bukheriwi",
  "hakeriwa", "hakeriweke", "kolotiwa", "kolotiwaka", "tsariwa", "tsariweke", "suriwa", "wiseke", "nxavo wa tona",
  "nxavo wa rona".
- **Glossary terms** worth adding, so the groups agree: note, average, currency, page, load, refresh, undo, emergency
  contact, the five body measurements and the check-in answers. The client app asks the same check-in questions and
  shows the same measurements (group g4), so the two should be compared after the merge.
- **Style guide**: a line on counts as labels ("Endliwile: 6").
- PLAN.md rule 12 says translation packages write no report file; this one follows the package's brief, which asks for it.
- Commits carry the session's own model trailer instead of the one in the brief.

## 6. Left

Nothing of the package's spec. The warnings above go to `tf-ts-g3`.
