# tr-xh-g3: group g3 in isiXhosa

Branch `worldwide-tr-xh-g3` from e29db85. Handover: deb1e5e7005fae9b5e99843375b3809d13900fd5 (this report is the commit after it).

## 1. What changed

`i18n/tr/xh/coach/money.json`, `nutrition.json`, `programs.json` and `records.json`: 909 translations, all `by: "mt"`. The four
English files hold 910 keys; `groups.json` says 737 messages. The one key left out is
`coach.records.voltrix` (`translate: false`). No English change, nothing else touched. The texts are a machine translation
that no isiXhosa speaker has read.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale xh --group 3` | exit 0: 909 translated, 0 missing, 0 stale, 0 broken; 0 errors, 215 warnings (82 length, 133 glossary) | about 1 s |

Also rendered 16 of the nested messages through `core/render.ts` with stub formatters (sample dates, not the real CLDR pack)
and read them. No screen was looked at: that is step 5.

## 3. Hard choices, for the reviewer

- **Paying.** The buttons, the sheet title and the short note after it all say “Kuhlawulwe” (“Kuhlawulwe u-{amount}”), so the note
  no longer says “marked”. “Mark as not paid” is “Phawula: ayihlawulwanga”.
- **No-shows.** “Abangafikanga” for several clients (Prices, Earnings), “Akafikanga” on one client's page.
- **Last workout** (max 14) is “Ugqibele ejima” (last trained); **Last check-in** is “Ingxelo yeveki” with “last” dropped: no form
  with both fits.
- **Counts in the narrow figures** (`records.stat.day`, `stat.week`, max 12): “Iintsuku 3”, “Iiveki 2”, without the guide's
  “eziyi-”, which is over the limit.
- **Reps in a range**: “ii-rep 8–12”; the inner plural is kept with the bare number in both branches. Rest: “ukuphumla 2 min 30 s”.
- **Check-in answers** agree with their question: iveki “Ibinzima, Ibingentle, Ibiphakathi, Ibintle, Ibimnandi”; amandla a-;
  ukulala ku-; uxinzelelo lu-. The client app's form has the same answers in another group: they should be the same words.
- **Levels** name the people: “Abaqalayo, Abaphakathi, Abanamava”.
- **Dates.** `medium` became `dayMonthShortOrYear` after “ngo-” in `give.ending` and `give.alongside` (starts with the month in
  both years; the weekday is lost). Elsewhere `medium` and `long` stand after a colon.
- **“In the Voltrix app”** is “kwi-Voltrix”: the glossary has no word for “app”.
- **“No flags”** on the health form is “Akukho ngxaki” (no problem). It may sound more reassuring than the English: a native
  checker should see it.
- **Currencies.** The CLDR names come with their own prefix (“IRandi yaseMzantsi Afrika”), so they stand in brackets or after a colon.

## 4. For the conductor

- `money.earnings.weekRange` and `earnings.emptyWeek`, a week inside one month: isiXhosa writes the month first, so
  “{fromDay} – {to}” reads “5 – Okt 11”. “Okt 5 – Okt 11” would be right, but the check refuses a translation that leaves out
  `{fromDay}`. Any month-first language has this. It needs either the check to allow it or an English change.
- The glossary check knows a term only with the prefixes in `forms`. Adding forms with concords would clear most of its 133
  warnings here: “yeklayenti, leklayenti, zeklayenti, klayenti”, “lephakheji, kwephakheji, phakheji”, “yenkqubo, nkqubo”, “seshoni”, “mithambo”.
- The guide could say: “app”; “X of Y” (here “3 kwi-8”); “Undo” (here “Hlehlisa”); “Search” (here “Khangela”, the word also used for
  “Check your connection”); counts where “eziyi-” does not fit.
- Commit trailer: these commits name the model that wrote them, as the session's own attribution rule asks, not the
  model name in the task text (TRAINS.md records the same for K5).

## 5. Warnings left for the fixer

Length (82), measured against budget. Worth a look on screen first: the chips, buttons and headers.

`money.client.owedWhat` 38.7 of 30.2 (body), `money.client.paidLine` 20.8 of 18.7 (row), `money.client.sellPack` 13.4 
of 13.1 (button), `money.earnings.earned` 10.4 of 10.0 (chip), `money.earnings.moreFailed` 35.0 of 31.2 (body), 
`money.earnings.next` 13.4 of 11.9 (button), `money.earnings.packsSold` 19.3 of 18.0 (row), 
`money.earnings.refreshFailed` 34.2 of 32.3 (body), `money.ends.months` 11.2 of 10.0 (chip), `money.item.label` 23.1 
of 21.4 (row), `money.item.spoken` 24.6 of 24.1 (row), `money.method.eft` 16.4 of 14.5 (chip), 
`money.owed.empty.message` 61.0 of 60.4 (body), `money.owed.markSpoken` 18.6 of 11.9 (button), 
`money.owed.refreshFailed` 35.0 of 31.2 (body), `money.pack.atLeast` 48.4 of 40.6 (body), `money.pay.paidLine` 29.0 
of 26.0 (body), `money.pickMethod` 23.1 of 21.9 (body), `money.prices.chargeNote` 106.4 of 105.2 (body), 
`money.prices.priced` 24.6 of 21.4 (row), `money.prices.usual` 16.4 of 12.3 (header), `money.priceSheet.usual` 12.6 
of 10.0 (chip), `money.saveFailed` 28.3 of 26.0 (body), `money.sell.save` 13.4 of 10.7 (button), `money.sell.sold` 
41.7 of 29.2 (body), `money.sell.title` 17.1 of 13.4 (header), `money.undoFailed` 30.5 of 26.0 (body), 
`nutrition.diary.loadFailed` 69.2 of 68.7 (body), `programs.equipment.band` 11.2 of 10.0 (chip), 
`programs.give.ending` 57.3 of 55.2 (body), `programs.give.summary` 33.5 of 29.2 (body), `programs.length` 29.0 of 
28.1 (row), `programs.pick.noMatch` 20.8 of 18.7 (body), `programs.program.slot.from.less` 18.6 of 17.9 (button), 
`programs.program.slot.to.less` 17.1 of 15.5 (button), `programs.program.slot.to.more` 16.4 of 15.5 (button), 
`programs.template.minutesRangeSpoken` 38.7 of 37.5 (row), `programs.video.addSpoken` 11.2 of 10.7 (button), 
`programs.video.tip` 49.8 of 39.6 (body), `programs.workout.checkFailed.message` 37.9 of 37.5 (body), 
`programs.workout.clientNote` 42.4 of 39.6 (body), `records.archive.checkFailedMessage` 37.9 of 37.5 (body), 
`records.archive.title` 12.6 of 12.0 (header), `records.booking.on` 40.2 of 38.5 (body), `records.booking.paused` 
78.1 of 63.5 (body), `records.checkIn.answers` 80.4 of 80.2 (body), `records.checkIn.answersSpoken` 78.1 of 77.1 
(long), `records.checkIn.energy.veryHigh` 11.9 of 10.0 (chip), `records.checkIn.energy.veryLow` 11.9 of 10.0 (chip), 
`records.checkIn.send` 12.6 of 11.9 (button), `records.checkIn.stress.veryHigh` 12.6 of 10.0 (chip), 
`records.checkIn.stress.veryLow` 12.6 of 10.0 (chip), `records.doctorOk.hint` 46.9 of 41.7 (body), 
`records.habits.failed` 68.4 of 63.5 (body), `records.habits.none` 43.2 of 36.5 (body), `records.habits.onTarget` 
23.1 of 21.2 (chip), `records.healthForm.signed` 27.5 of 26.0 (body), `records.invite.sent` 14.1 of 12.3 (header), 
`records.leave.reply` 39.4 of 38.5 (body), `records.log.cardSpoken` 48.4 of 41.7 (long), `records.log.failed` 67.7 of 
65.6 (body), `records.log.moreFailed` 68.4 of 67.7 (body), `records.log.newBests` 13.4 of 12.0 (header), 
`records.log.newBestsCount` 14.9 of 11.2 (chip), `records.next.title` 14.1 of 13.4 (header), 
`records.pausedNoBooking` 36.5 of 32.3 (body), `records.phoneLabel` 43.2 of 40.2 (row), `records.plan.moveFailed` 
31.2 of 29.2 (body), `records.plan.pastTitle` 16.4 of 14.5 (header), `records.plan.remove.message` 20.1 of 19.8 
(body), `records.plan.renameFailed` 35.7 of 31.2 (body), `records.progress.bodyWeight` 12.6 of 12.3 (header), 
`records.progress.failed` 67.7 of 65.6 (body), `records.progress.measureChart` 23.1 of 15.6 (long), 
`records.progress.measureSpoken` 35.7 of 29.2 (long), `records.progress.noPose` 11.9 of 10.0 (chip), 
`records.progress.weightChange` 25.3 of 24.1 (row), `records.progress.weightSpoken` 35.0 of 30.2 (long), 
`records.sellPack` 13.4 of 13.1 (button), `records.since` 19.3 of 18.0 (row), `records.stat.lastCheckInSpoken` 20.8 
of 18.7 (row), `records.stat.weekSpoken` 41.7 of 33.5 (row).

Glossary (133). In those I read, the term is there with a concord the stem match does not know (“yeklayenti”, “lephakheji”), or the
English word has another meaning (“sets the code”, a food “pack”). Exceptions, where the term is left out on purpose:
`money.client.paidUp` and `money.owed.empty.title` (“paid” inside “paid up”), `programs.doneEditing`, `programs.video.keepOpen`,
and `money.earnings.footMoney` (“share” is “inxalenye”, as the glossary's note says).

`money.client.alsoOwed` (owes), `money.client.empty.message` (pack), `money.client.noPacks` (client), 
`money.client.noPacks` (paid up), `money.client.nothingOwed` (owes), `money.client.notPaid` (paid), 
`money.client.paidUp` (paid), `money.client.putOnDone` (client), `money.client.putOnDone` (owes), 
`money.earnings.fill.body` (client), `money.earnings.fillFailed` (session), `money.earnings.footMoney` (pack), 
`money.earnings.footMoney` (share), `money.earnings.owedNow` (owes), `money.earnings.setPrice.body` (Home), 
`money.earnings.setPrice.title` (session), `money.markPaid.nothing` (owes), `money.owed.empty.message` (pack), 
`money.owed.empty.title` (paid), `money.owed.total` (owes), `money.pack.atLeast` (session), `money.pack.atLeast` 
(pack), `money.pack.notPaid` (paid), `money.pack.priceLabel` (pack), `money.pack.priceMissing` (pack), 
`money.pack.removeBooked` (client), `money.pack.removeBooked` (own price), `money.pack.removeTitle` (pack), 
`money.pay.putOn` (client), `money.pickMethod` (paid), `money.prices.change.body` (booking), 
`money.prices.chargeNote` (pack), `money.prices.chargeNote` (owes), `money.prices.fill.body` (client), 
`money.prices.fillFailed` (session), `money.prices.fillFailed` (earnings), `money.prices.footnote` (sets), 
`money.prices.ownHint` (client), `money.prices.ownHint` (own price), `money.priceSheet.title` (session), 
`money.sell.bookedMove` (client), `money.sell.bookedMove` (pack), `money.sell.countsFailed` (client), 
`money.sell.unpaidMove` (owes), `money.sell.unpaidMove` (paid), `money.sell.useUnpaid` (paid), `money.sell.useUnpaid` 
(not paid), `nutrition.check.credit` (food), `nutrition.check.scanHint` (pack), `nutrition.diary.empty` (food), 
`nutrition.diary.loadFailed` (food), `nutrition.diary.title` (food), `nutrition.plan.macroSum` (calories), 
`nutrition.plan.notesField` (plan), `nutrition.plan.seen` (plan), `programs.doneEditing` (done), 
`programs.give.ending` (workout history), `programs.give.keepRunning` (program), `programs.give.noClients.title` 
(client), `programs.give.noClients.title` (active clients), `programs.give.noPrograms` (program), 
`programs.give.noPrograms` (template), `programs.nameLabel` (program), `programs.pick.newWorkoutSubtitle` (program), 
`programs.program.empty.title` (program), `programs.program.giveNeedsWorkout` (program), 
`programs.program.later.title` (program), `programs.program.removeSlot.only` (program), 
`programs.program.removeSlot.shared` (program), `programs.program.slot.afterEnd` (program), 
`programs.program.slot.to.spokenEnd` (program), `programs.tab.library.title` (exercise), 
`programs.tab.noPrograms.title` (program), `programs.tab.noTemplates.title` (template), 
`programs.tab.noWorkouts.message` (template), `programs.tab.noWorkouts.message` (exercise), `programs.template.use` 
(template), `programs.video.keepOpen` (done), `programs.workout.clientNote` (client), 
`programs.workout.delete.client` (client), `programs.workout.directNote` (client), `programs.workout.empty.title` 
(exercise), `programs.workout.forClient` (client), `programs.workout.partOf` (program), 
`programs.workout.removeItem.message` (demo video), `programs.workout.removeItem.message` (delete), 
`programs.workout.saveToLibrarySubtitle` (workout), `programs.workout.videosEmpty` (demo video), 
`records.account.notExpected` (client), `records.archive.message` (client), `records.archive.message` (archive), 
`records.archive.message` (session), `records.edit.contact` (goal), `records.habits.none` (log), 
`records.habits.none` (habits), `records.healthForm.emptyTitle` (health form), `records.healthForm.signedAgain` 
(doctor’s OK), `records.invite.addNew` (client), `records.invite.declinedBody` (invite), `records.invite.goneBody` 
(client), `records.invite.goneBody` (workout history), `records.invite.leftBody` (client), `records.invite.leftBody` 
(plan), `records.invite.leftBody` (food), `records.invite.sentAccount` (Home), `records.invite.sentShared` (message), 
`records.leave.both` (plan), `records.leave.both` (reply), `records.leave.both` (nutrition plan), 
`records.leave.nutrition` (plan), `records.leave.nutrition` (nutrition plan), `records.log.best.done` (done), 
`records.log.best.e1rm` (reps), `records.log.bestSpoken` (done), `records.log.e1rmNote` (reps), 
`records.more.pauseHint` (delete), `records.more.restoreHint` (client), `records.more.sessions` (no-show), 
`records.notFound.message` (client), `records.pack.none` (pack), `records.paidUp` (paid), `records.plan.empty.title` 
(plan), `records.plan.programName` (program), `records.plan.takeOff.message` (tick off), `records.price.spoken` 
(session), `records.price.title` (session), `records.progress.empty` (log), `records.progress.empty` (check-in), 
`records.progress.measurementsLatest` (log), `records.progressEmpty.message` (check-in), 
`records.stat.lastCheckInSpoken` (check-in), `records.stat.noCheckIn` (check-in), `records.waiting.since` (waiting).
