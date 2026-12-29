# tr-tn-g3. Setswana (`tn`), group g3: report

- **Package.** tr-tn-g3 (PLAN.md "Trains 5 to 8", step 2; Train 5, wave A).
- **Branch.** `worldwide-tr-tn-g3`, from e29db85.
- **Handover commit.** `fc7eb62976b3cb299af651d8ce7002494baf9e56`.
- **Files.** Four new files, nothing else: `i18n/tr/tn/coach/money.json` (187), `nutrition.json` (60),
  `programs.json` (300), `records.json` (362). No English change.

## 1. What changed

Every message of the group is translated, `by: "mt"`: 909 keys. `groups.json` says 737 because it does not count
repeated English texts. `coach.records.voltrix` is `translate: false` and has no entry.

**How sure this is.** The Setswana is a model's own work. No native speaker, dictionary or term bank was consulted.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale tn --group 3` | 0 errors, 170 warnings; 909 translated, 0 missing, 0 stale, 0 broken | 5 s |

Also compared by script: every message with a no-break space in English has one in Setswana. Nothing was looked at on a
screen; that is step 5.

## 3. Hard choices (for the reviewer)

- **"Any day"** is "Letsatsi lepe" ("letsatsi lepe fela" in a sentence). "Letsatsi lengwe le lengwe" reads as "every
  day" too, which is the other choice on the same screens ("Malatsi otlhe"). **(check)** by a native speaker.
- **Very small places on a client's Overview** (`max` 12 and 14). "3 days" is "malatsi a 3" and "2 weeks" "dibeke di
  2", without the style guide's "le", which does not fit. "Last week" is "Beke e le 1" (one week), because "Beke e e
  fetileng" has 16 characters. "Last workout" is "O itshidilile" (he or she exercised). The small Mark paid button
  (`records.markPaid`, `max` 14) is "E duetswe", not "Tshwaya e duetswe".
- **"Couldn't ..."** is "Ga re a kgona go ...": Voltrix speaks as "re". Load is "laisa", refresh "ntšhwafatsa", undo
  "dirolola".
- **"This is your own record"** (money) is "Fano o ikwalela ...": here you write down for yourself. "Rekoto" is a
  personal best and "pego" the check-in.
- **Note** is "ntlha", "dintlha" for the trainer's own notes, and "molaetsana" (short message) for a note a client reads.
- **Currency** is "mofuta wa madi". **No-shows** as a money heading is "Ba ba sa tlang"; "Charge for no-shows" is
  "Duedisa ba ba sa tlang".
- **From week, To week** are "Go tloga bekeng" and "Go fitlha bekeng". "Beke ya bofelo" is the program's final week.
- **Levels** are "Tshimologo", "Magareng", "Kwa godimo" (start, middle, high), three words of one kind.
- **Core** is "Mpa", one of the glossary's forms: "Mesifa ya mpa" is too wide for the chip.
- **Check-in answers.** "Okay" is "Fela jalo" (so-so). Energy is "Maatla", which is also strength. Stress is
  "Kgatelelo ya mogopolo", "Kgatelelo" where short; it looks close to "Kgatelopele". **(check)**
- **No flags** on the health form is "Ga go tlhagiso" (no warning), so that it does not say the client is healthy.
- **min, s, kg, MB** stay as symbols in lines; sentences say "metsotso" and "metsotswana".
- **Show fewer** is "Di fokotse". "Bontsha tse dinnye" would read as "show the small ones".
- **Quoted page names.** Where a sentence names a page by reference, the Setswana adds “ ” so that a name such as "Ba
  ba go kolotang" does not run into the sentence.
- **Finished program or workout given by name** (`{name} e phimotswe`, `{program} e fela`) takes the class 9 concord,
  as the class of a typed title is unknown.

## 4. Warnings left for the fixer

None is an error. **Glossary** (38): the glossary's idea is there in another form.

- Negatives and relatives the stem match misses: "duelwa/duelwang/duela" for "paid", "ga a kolote" for "paid up",
  "beelediwe" for "booked", "sa tle/sa tlang" for "no-show", "tlhwatlhwa ya gago ya ka metlha" for "usual price",
  "mmusetsa" for "restore", "polokelong" for "archive".
- False matches: "sets the code" (not an exercise set), "share of the pack" (not to share), "the pack" of a food
  (packaging, "paketeng"), "What they've done", "Done 3 times" ("E dirilwe ga 3").
- Words that arrive by reference: "Home" and "Earnings".
- Dropped because the screen says it: "Beke le beke" (Book weekly, beside "Beeletsa"), "ya gagwe" (Own price), "Ga re a
  kgona go ntšhwafatsa lethathamo le" (the page is named above it).

**Length** (132): Setswana runs longer, and the fixed terms ("Tshwaya e duetswe", "Sephuthelo",
"Tlhwatlhwa ya ka metlha", "Rekoto e ntšhwa") are longer than the English. Most are wrapping `body` or `row` texts. Those
in tight places, for step 5 to look at first:

- `coach.money.client.markAll`: 13.4 of 11.9 (button)
- `coach.money.client.paidRecently`: 34.2 of 24.6 (header)
- `coach.money.earnings.noPrice`: 11.9 of 10.0 (chip)
- `coach.money.earnings.setPrice.button`: 12.6 of 10.7 (button)
- `coach.money.earnings.setYourPrice`: 18.6 of 16.7 (button)
- `coach.money.earnings.usePrices`: 20.8 of 17.9 (button)
- `coach.money.ends.months`: 11.2 of 10.0 (chip)
- `coach.money.ends.pick`: 11.9 of 11.2 (chip)
- `coach.money.ends.title`: 13.4 of 12.0 (header)
- `coach.money.markPaid.button`: 22.3 of 19.0 (button)
- `coach.money.markPaid.title`: 12.6 of 12.0 (header)
- `coach.money.owed.markPaid`: 12.6 of 10.7 (button)
- `coach.money.owed.markSpoken`: 16.4 of 11.9 (button)
- `coach.money.pack.notPaid`: 10.4 of 10.0 (chip)
- `coach.money.paidOn.pick`: 11.9 of 11.2 (chip)
- `coach.money.prices.usual`: 17.1 of 12.3 (header)
- `coach.money.priceSheet.title`: 20.1 of 17.9 (header)
- `coach.money.priceSheet.usual`: 11.2 of 10.0 (chip)
- `coach.money.sell.save`: 12.6 of 10.7 (button)
- `coach.money.sell.title`: 15.6 of 13.4 (header)
- `coach.nutrition.diary.title`: 13.4 of 12.0 (header)
- `coach.programs.addToPlan.title`: 19.3 of 19.0 (header)
- `coach.programs.doneEditing`: 14.9 of 14.3 (button)
- `coach.programs.program.slot.to.less`: 18.6 of 15.5 (button)
- `coach.programs.program.slot.to.more`: 17.9 of 15.5 (button)
- `coach.programs.tab.segment.workouts`: 8.2 of 8.0 (tab)
- `coach.programs.video.playWorkout`: 21.6 of 21.4 (button)
- `coach.records.archive.confirm`: 10.4 of 10.0 (button)
- `coach.records.archive.title`: 14.9 of 12.0 (header)
- `coach.records.checkIn.sleep.great`: 10.4 of 10.0 (chip)
- `coach.records.checkIn.sleep.veryPoor`: 10.4 of 10.0 (chip)
- `coach.records.doctorOk.title`: 12.6 of 12.3 (header)
- `coach.records.edit.title`: 16.4 of 12.0 (header)
- `coach.records.habits.onTarget`: 22.3 of 21.2 (chip)
- `coach.records.healthForm.message`: 13.4 of 10.0 (button)
- `coach.records.invite.addNew`: 24.6 of 22.6 (button)
- `coach.records.invite.sent`: 13.4 of 12.3 (header)
- `coach.records.log.newBests`: 15.6 of 12.0 (header)
- `coach.records.log.newBestsCount`: 20.8 of 11.2 (chip)
- `coach.records.log.personalBests`: 16.4 of 15.6 (header)
- `coach.records.log.title`: 17.1 of 16.7 (header)
- `coach.records.next.title`: 14.1 of 13.4 (header)
- `coach.records.plan.pastTitle`: 14.9 of 14.5 (header)
- `coach.records.plan.takeOff.title`: 21.6 of 20.1 (header)
- `coach.records.progress.measurements`: 14.1 of 13.4 (header)
- `coach.records.progress.noPose`: 14.1 of 10.0 (chip)
- `coach.records.progressEmpty.title`: 32.7 of 29.0 (header)
- `coach.records.tab.progress`: 8.2 of 8.0 (tab)

The other length warnings (`body`, `row`, `long`):

- `coach.money.client.empty.message`: 53.6 of 52.1 (body)
- `coach.money.client.owedWhat`: 37.9 of 30.2 (body)
- `coach.money.earnings.footOld`: 99.7 of 99.0 (long)
- `coach.money.earnings.moreFailed`: 33.5 of 31.2 (body)
- `coach.money.earnings.packsSold`: 22.3 of 18.0 (row)
- `coach.money.earnings.priced`: 64.0 of 58.3 (body)
- `coach.money.earnings.refreshFailed`: 34.2 of 32.3 (body)
- `coach.money.earnings.unpriced`: 38.7 of 30.2 (body)
- `coach.money.ends.missing`: 30.5 of 28.1 (body)
- `coach.money.item.label`: 25.3 of 21.4 (row)
- `coach.money.item.spoken`: 26.8 of 24.1 (row)
- `coach.money.markPaid.done`: 26.0 of 24.1 (row)
- `coach.money.owed.refreshFailed`: 32.0 of 31.2 (body)
- `coach.money.pack.atLeast`: 61.8 of 40.6 (body)
- `coach.money.pack.removeBooked`: 65.5 of 58.3 (body)
- `coach.money.pay.paidLine`: 26.8 of 26.0 (body)
- `coach.money.prices.change.body`: 75.1 of 66.7 (body)
- `coach.money.prices.chargeNote`: 106.4 of 105.2 (body)
- `coach.money.prices.fill.body`: 152.5 of 140.6 (body)
- `coach.money.prices.loadFailed`: 33.5 of 32.3 (body)
- `coach.money.prices.priced`: 26.8 of 21.4 (row)
- `coach.money.priceSheet.note`: 68.4 of 66.7 (body)
- `coach.money.sell.bookedKeep`: 45.4 of 38.5 (body)
- `coach.money.sell.bookedMove`: 59.5 of 52.1 (body)
- `coach.money.sell.sold`: 42.4 of 29.2 (body)
- `coach.money.sell.unpaidMove`: 78.1 of 66.7 (body)
- `coach.money.undoFailed`: 27.5 of 26.0 (body)
- `coach.nutrition.diary.loadFailed`: 72.2 of 68.7 (body)
- `coach.nutrition.plan.saveOffline`: 63.2 of 62.5 (body)
- `coach.nutrition.plan.wholeNumbers`: 59.5 of 57.3 (body)
- `coach.programs.give.ending`: 59.5 of 55.2 (body)
- `coach.programs.give.summary`: 38.7 of 29.2 (body)
- `coach.programs.length`: 29.0 of 28.1 (row)
- `coach.programs.program.giveNeedsWorkout`: 37.9 of 36.5 (body)
- `coach.programs.program.slot.to.spoken`: 19.3 of 18.7 (row)
- `coach.programs.program.slot.weeksOf`: 17.9 of 12.5 (body)
- `coach.programs.tab.refreshFailed`: 32.7 of 32.3 (body)
- `coach.programs.template.missing.message`: 33.5 of 29.2 (body)
- `coach.programs.video.tip`: 53.6 of 39.6 (body)
- `coach.programs.workout.checkFailed.message`: 40.2 of 37.5 (body)
- `coach.programs.workout.videosLine`: 35.0 of 34.8 (row)
- `coach.records.archive.checkFailedMessage`: 40.2 of 37.5 (body)
- `coach.records.archive.message`: 244.0 of 240.6 (long)
- `coach.records.archivedNoBooking`: 36.5 of 34.4 (body)
- `coach.records.booking.on`: 44.6 of 38.5 (body)
- `coach.records.booking.paused`: 83.3 of 63.5 (body)
- `coach.records.doctorOk.hint`: 47.6 of 41.7 (body)
- `coach.records.habits.failed`: 68.4 of 63.5 (body)
- `coach.records.habits.none`: 47.6 of 36.5 (body)
- `coach.records.habits.rowSpoken`: 96.0 of 84.4 (row)
- `coach.records.healthForm.refreshFailed`: 37.9 of 34.4 (body)
- `coach.records.leave.reply`: 39.4 of 38.5 (body)
- `coach.records.log.best.e1rm`: 40.9 of 38.8 (row)
- `coach.records.log.best.mostReps`: 20.1 of 18.0 (row)
- `coach.records.log.bestSpoken`: 107.1 of 84.4 (long)
- `coach.records.log.cardSpoken`: 49.8 of 41.7 (long)
- `coach.records.log.e1rmNote`: 101.9 of 80.2 (body)
- `coach.records.log.failed`: 71.4 of 65.6 (body)
- `coach.records.log.moreFailed`: 73.7 of 67.7 (body)
- `coach.records.log.setLine`: 18.6 of 18.0 (row)
- `coach.records.more.pause`: 19.3 of 18.0 (row)
- `coach.records.nothingBooked`: 22.3 of 18.7 (row)
- `coach.records.pack.title`: 37.9 of 34.8 (row)
- `coach.records.pausedNoBooking`: 43.2 of 32.3 (body)
- `coach.records.photo.failed`: 65.5 of 64.6 (body)
- `coach.records.photo.spoken`: 22.3 of 21.4 (row)
- `coach.records.plan.end.message`: 73.7 of 64.6 (body)
- `coach.records.plan.failed`: 31.2 of 28.1 (body)
- `coach.records.plan.notLinked`: 28.3 of 27.1 (body)
- `coach.records.plan.programLine`: 24.6 of 24.1 (row)
- `coach.records.plan.remove.message`: 20.1 of 19.8 (body)
- `coach.records.plan.takeOff.message`: 85.6 of 85.4 (body)
- `coach.records.plan.weekNote`: 21.6 of 20.1 (row)
- `coach.records.progress.failed`: 72.2 of 65.6 (body)
- `coach.records.progress.measureChart`: 25.3 of 15.6 (long)
- `coach.records.progress.measureSpoken`: 29.8 of 29.2 (long)
- `coach.records.progress.replyFailed`: 61.8 of 56.2 (body)
- `coach.records.progress.weightChange`: 25.3 of 24.1 (row)
- `coach.records.progress.weightSpoken`: 37.2 of 30.2 (long)
- `coach.records.since`: 18.6 of 18.0 (row)
- `coach.records.stat.weekSpoken`: 39.4 of 33.5 (row)
- `coach.records.toast.paused`: 23.8 of 18.0 (row)
- `coach.records.toMark`: 25.3 of 22.8 (row)
- `coach.records.waiting.count`: 33.5 of 26.8 (row)

## 5. For the conductor

- **Glossary and style guide.** They could settle: "note" (ntlha or molaetsana), "currency" (mofuta wa madi), "load",
  "refresh" and "undo" (laisa, ntšhwafatsa, dirolola), "stress" and "energy", "any day" (letsatsi lepe), and whether a
  tight label may drop "le" before a number.
- **More.** `coach.money.prices.ownHint` names the More button of a client's page in plain words, not by reference. It
  says “Tse dingwe”; the button's own text must match (g2 or another group).
- The other groups should use the same words for the shared phrases above; `build.mjs --memory` fills missing keys only.
