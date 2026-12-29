# tr-zu-g3: isiZulu, group g3

Handover: 572f1611f8b99717753834235a346e15222a4c6e, from base e29db85.

## 1. What changed

- New: `i18n/tr/zu/coach/money.json` (187 messages), `nutrition.json` (60), `programs.json` (300) and `records.json`
  (362), all `by: "mt"`. That is every translatable message of the group: 909 keys, the 737 distinct English texts of
  `groups.json`. `coach.records.voltrix` is `translate: false` and has no entry.
- No English change, no other file.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale zu --group 3` | pass: 909 translated, 0 missing, 0 stale, 0 broken, 0 errors, 216 warnings | 4 s |

Beside the check, about 50 of the harder messages were rendered with the i18n core and the `zu` format pack (scratch
script, not committed) and read. No native speaker has read any of this.

## 3. Hard choices, for the reviewer

- **Mark paid**: buttons say “Kukhokhiwe” with the amount or name after a colon; the note after it “Sekukhokhiwe: …”.
- **Pack of 10** is “Iphakheji ka-10”: short, but the 10 is not said to be sessions.
- **Counts of done and no-shows** are label forms (“Kwenziwe: 6 · Akafikanga: 1”), so no concord has to follow a number.
- **Another currency** is “imali yelinye izwe” (another country’s money): “enye imali” reads as “more money”. A currency’s
  CLDR name starts with “i-”, so it stands after a colon or in brackets, never after a prefix.
- **Week on Earnings** (`earnings.weekRange`, `earnings.emptyWeek`): isiZulu puts the month first, so “5 – Okt 11” would
  be wrong. `same` and `different` both show “Okt 5 – Okt 11”. The checker needs `{fromDay}` shown, so it stands in
  `other`, which the app never reaches (`earnings.tsx` passes only `same` or `different`).
- **Dates that start with a weekday** take no prefix (style guide): “luphela: Son, Okt 18”; ranges use “–”.
- **Reps**: “4 × ama-rep angu-8–12”, noun first as the style guide counts.
- **Levels** are people: Abaqalayo, Abajwayele, Abanolwazi.
- **One-rep max**: “I-1RM ephezulu (elinganiselwe)”; the note under the list explains it.
- **Check-in answers**: energy and stress “Phansi impela … Phezulu impela” (“kakhulu” is longer still); how the week went
  “Kunzima, Akukuhle, Kulungile, Kuhle, Kuhle kakhulu”. `client/progress.json` (g4) has the same English and
  should end with the same words.
- **Last check-in** (`stat.lastCheckIn`, max 14) is “Umbiko weviki”: “last” does not fit.
- **Last week** (`stat.week`, max 12) is the short spoken “Ngeledlule”.
- **No flags** on the health form is “Zonke: Cha” (all answers no), because “no problem” would claim more than the form.
- **Rest two minutes** (max 30) uses “imizuzu” in the example; everywhere else a minute is “iminithi”.
- **Average** is “i-avareji”: “isilinganiso” is this app’s word for a measurement.
- **Example breakfast**: eggs, brown toast, coffee; the examples start with “Isb.” as g1 does.

## 4. Warnings left (216)

No `punctuation`, `name-touch`, `script`, `long-word` or `same-as-english` warning is left.

**Length, 69.** Class, width and budget in brackets. Most are a few letters over. The ones to look at on screen:
`money.ends.months`, `programs.equipment.band` (expected by the glossary), `records.log.newBestsCount`,
`records.progress.noPose` (chips) and `money.sell.title`, `records.invite.sent` (headers).

```
money.client.owedWhat (body 37.9 of 30.2); money.client.paidRecently (header 28.3 of 24.6); money.client.sellPack 
(button 13.4 of 13.1); money.earnings.fillFailed (body 41.7 of 40.6); money.earnings.moreFailed (body 32.7 of 
31.2); money.earnings.next (button 13.4 of 11.9); money.earnings.refreshFailed (body 33.5 of 32.3); 
money.ends.months (chip 12.6 of 10.0); money.item.label (row 23.1 of 21.4); money.item.spoken (row 24.6 of 24.1); 
money.markPaid.button (button 19.3 of 19.0); money.method.eft (chip 14.9 of 14.5); money.owed.refreshFailed (body 
35.7 of 31.2); money.pay.paidLine (body 27.5 of 26.0); money.prices.chargeNote (body 105.6 of 105.2); 
money.prices.priced (row 23.1 of 21.4); money.sell.sold (body 41.7 of 29.2); money.sell.title (header 17.1 of 
13.4); money.undoFailed (body 28.3 of 26.0); nutrition.plan.wholeNumbers (body 60.3 of 57.3); 
programs.equipment.band (chip 11.2 of 10.0); programs.give.ending (body 56.5 of 55.2); programs.give.summary (body 
34.2 of 29.2); programs.give.weekEarlier (button 19.3 of 16.7); programs.length (row 29.8 of 28.1); 
programs.program.facts (row 38.7 of 34.8); programs.program.giveNeedsWorkout (body 42.4 of 36.5); 
programs.program.slot.to.less (button 16.4 of 15.5); programs.program.slot.to.more (button 15.6 of 15.5); 
programs.program.slot.weeksOf (body 13.4 of 12.5); programs.video.tip (body 40.2 of 39.6); records.archive.title 
(header 13.4 of 12.0); records.booking.on (body 39.4 of 38.5); records.booking.paused (body 64.0 of 63.5); 
records.checkIn.energy.veryHigh (chip 10.4 of 10.0); records.checkIn.stress.veryHigh (chip 10.4 of 10.0); 
records.doctorOk.title (header 12.6 of 12.3); records.edit.save (button 14.9 of 14.3); records.habits.none (body 
40.2 of 36.5); records.habits.rowSpoken (row 101.2 of 84.4); records.health.clear (row 28.3 of 28.1); 
records.healthForm.signed (body 26.8 of 26.0); records.invite.sent (header 14.1 of 12.3); 
records.invite.sentAccount (body 70.7 of 68.7); records.log.best.mostReps (row 19.3 of 18.0); 
records.log.bestSpoken (long 90.8 of 84.4); records.log.cardSpoken (long 47.6 of 41.7); records.log.newBests 
(header 12.6 of 12.0); records.log.newBestsCount (chip 14.1 of 11.2); records.next.title (header 14.1 of 13.4); 
records.notFound.title (header 18.6 of 17.9); records.pack.title (row 37.9 of 34.8); records.photo.spoken (row 23.1 
of 21.4); records.plan.anyDay (header 13.4 of 12.0); records.plan.empty.title (header 13.4 of 12.3); 
records.plan.failed (body 28.3 of 28.1); records.plan.remove.message (body 20.1 of 19.8); records.plan.renameFailed 
(body 32.7 of 31.2); records.progress.bodyWeight (header 12.6 of 12.3); records.progress.measureChart (long 20.8 of 
15.6); records.progress.measureSpoken (long 34.2 of 29.2); records.progress.noPose (chip 13.4 of 10.0); 
records.progress.weightChange (row 24.6 of 24.1); records.progress.weightSpoken (long 35.7 of 30.2); 
records.same.confirm (button 16.4 of 13.1); records.sellPack (button 13.4 of 13.1); records.since (row 18.6 of 
18.0); records.stat.weekSpoken (row 35.0 of 33.5); records.toMark (row 23.1 of 22.8)
```

**Glossary, 147.** Nearly all are the chosen term in a form the matcher does not know: a possessive, locative or copulative
prefix (“lohlelo”, “yeklayenti”, “yeseshini”, “ephakhejini”), “kukhokhwe” for “kukhokhiwe”, or a concord (“enziwe”). Left out or
replaced on purpose:

- the noun the screen already says: `records.checkIn.send` “Thumela”, `nutrition.plan.save` “Londoloza”;
  `records.bookWeekly` “Njalo ngeviki” stands beside “Bhukha”; `records.healthForm.message` “Bhalela u-…”;
- another sense of the English word: “pack” as packaging (`nutrition.check.scanHint`, “iphakethe”), “share” of a pack
  (`money.earnings.footMoney`, “ingxenye”), “sets the code” (`money.prices.footnote`), “paid up front” (`money.client.noPacks`),
  “one-rep max” (1RM).

```
money.client.empty.message [done]; money.client.noPacks [client]; money.client.noPacks [paid up]; 
money.client.noPacks [paid]; money.client.notPaid [paid]; money.client.packLine [paid]; money.client.paidLine 
[paid]; money.client.paidRecently [paid]; money.client.paidUp [paid]; money.client.putOnDone [client]; 
money.earnings.emptyMessage [done]; money.earnings.expired [pack]; money.earnings.fill.body [client]; 
money.earnings.fill.title [session]; money.earnings.fillFailed [session]; money.earnings.footMoney [done]; 
money.earnings.footMoney [share]; money.earnings.footOld [booked]; money.earnings.footOld [done]; 
money.earnings.fromPacks [pack]; money.earnings.notReady [done]; money.earnings.setPrice.body [Home]; 
money.earnings.setPrice.title [session]; money.owed.empty.message [done]; money.owed.empty.title [paid up]; 
money.owed.empty.title [paid]; money.pack.atLeast [pack]; money.pack.notPaid [paid]; money.pack.removeBooked 
[client]; money.pack.removeBooked [own price]; money.pack.removeTitle [pack]; money.paidOn.label [paid]; 
money.pay.footnote [paid]; money.pay.howTitle [paid]; money.pay.methodSpoken [paid]; money.pay.paidLine [paid]; 
money.pay.putOn [client]; money.pay.toastPaid [paid]; money.pay.toastUnpaid [paid]; money.pay.unpaid [paid]; 
money.pickMethod [paid]; money.prices.chargeNote [owes]; money.prices.fill.body [client]; money.prices.fill.title 
[session]; money.prices.fillFailed [session]; money.prices.fillFailed [earnings]; money.prices.footnote [sets]; 
money.priceSheet.note [booking]; money.priceSheet.title [session]; money.sell.bookedMove [client]; 
money.sell.bookedMove [pack]; money.sell.countsFailed [client]; money.sell.paidNow [paid]; money.sell.save [pack]; 
money.sell.unpaidMove [paid]; money.sell.useUnpaid [done]; money.sell.useUnpaid [paid]; money.sell.useUnpaid [not 
paid]; nutrition.check.credit [food]; nutrition.check.scanHint [pack]; nutrition.diary.empty [food]; 
nutrition.diary.loadFailed [food]; nutrition.diary.title [food]; nutrition.plan.save [plan]; nutrition.plan.seen 
[plan]; nutrition.plan.wholeNumbers [calories]; nutrition.plan.wholeNumbers [protein]; nutrition.plan.wholeNumbers 
[fat]; programs.backToPrograms [program]; programs.doneEditing [done]; programs.give.addingToPrograms [program]; 
programs.give.ending [workout history]; programs.give.keepRunning [program]; programs.give.noPrograms [template]; 
programs.nameLabel [program]; programs.pick.newWorkoutSubtitle [program]; programs.program.editSpoken [program]; 
programs.program.empty.title [program]; programs.program.giveNeedsWorkout [program]; programs.program.later.title 
[program]; programs.program.missing.message [delete]; programs.program.removeSlot.only [program]; 
programs.program.removeSlot.shared [program]; programs.program.slot.afterEnd [program]; 
programs.program.slot.to.spokenEnd [program]; programs.tab.addSheet.template [template]; programs.tab.library.title 
[exercise]; programs.tab.noWorkouts.message [template]; programs.tab.noWorkouts.message [exercise]; 
programs.tab.noWorkouts.message [exercise library]; programs.tab.programExtra [template]; 
programs.tab.programSpoken [template]; programs.template.addedProgram [program]; 
programs.template.addedProgramShort [program]; programs.template.missing.back [template]; programs.template.use 
[template]; programs.video.keepOpen [done]; programs.workout.clientNote [client]; programs.workout.delete.client 
[client]; programs.workout.delete.library [plan]; programs.workout.forClient [client]; programs.workout.partOf 
[program]; programs.workout.removeItem.message [demo video]; programs.workout.removeItem.message [delete]; 
programs.workout.saveToLibrarySubtitle [workout]; records.account.notExpected [client]; records.archive.message 
[archive]; records.archivedNoBooking [booked]; records.bookWeekly [book]; records.checkIn.send [reply]; 
records.edit.contact [goal]; records.healthForm.message [message]; records.healthForm.signedAgain [doctor’s OK]; 
records.invite.addNew [client]; records.invite.declined [decline]; records.invite.declinedBody [invite]; 
records.invite.goneBody [client]; records.invite.goneBody [workout history]; records.invite.leftBody [client]; 
records.invite.leftBody [food]; records.invite.notYetBodyEmail [sign up]; records.invite.sentAccount [Home]; 
records.leave.both [reply]; records.leave.both [nutrition plan]; records.leave.nutrition [nutrition plan]; 
records.leave.reply [check-in]; records.log.best.e1rm [reps]; records.log.e1rmNote [sets]; records.log.e1rmNote 
[reps]; records.log.empty [log]; records.more.archive [client]; records.more.pauseHint [delete]; 
records.more.sessions [no-show]; records.notFound.message [client]; records.paidUp [paid]; records.pausedNoBooking 
[booked]; records.plan.programName [program]; records.plan.savedTemplate [program]; records.plan.saveTemplate 
[program]; records.price.spoken [session]; records.price.title [session]; records.progress.empty [log]; 
records.progress.empty [check-in]; records.progress.measurementsLatest [log]; records.progressEmpty.message 
[check-in]; records.stat.noWorkout [log]; records.waiting.since [waiting]
```

## 5. What the glossary or style guide could say

- Forms that would clear most of section 4: uhlelo “lohlelo, lolu hlelo, izinhlelo zakho, ezinhlelweni”; iklayenti “yeklayenti,
  eklayenti, leklayenti, klayenti”; iseshini “yeseshini, kumaseshini”; iphakheji “yephakheji, kumaphakheji, phakheji”;
  isifanekiso “kusifanekiso, sifanekiso”; paid “kukhokhwe, ikhokhwe, engakakhokhwa”; done “eyenziwe, enziwe, njengenziwe”.
- Words this group had to choose: undo “hlehlisa”, currency “uhlobo lwemali”, average “i-avareji”, view “buka”, duplicate
  “yenza ikhophi”, less and more “nciphisa, khulisa” (g1’s), “couldn’t …” “akukwazekanga uku-…” (g1’s).

## 6. For the conductor

- `i18n/data/cldr/zu.json` has a full stop inside a pattern: `relative.day.past.other` is “ezinsukwini ezingu-{0} ezedlule.”.
  Every `{when, relative}` of two or more days ago gets it, so `coach.records.invite.sentShared` renders “ezedlule.. Uzoxhuma”
  and `coach.records.stat.lastCheckInSpoken` ends in a stray stop. It needs a fix in `cldr.mjs` or the pack; no
  translation can remove it. `ss` and `nr` may share it where their formats come from `zu`.
- The commits end with `Co-Authored-By: Claude Opus 5.6`, the model that did the work, not the Fable 5.1 line of the task
  text.
