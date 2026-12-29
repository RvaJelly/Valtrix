# tr-ve-g3. Tshivenda, group g3 (coach money, nutrition, programs, records): report

- **Package.** tr-ve-g3 (PLAN.md "Trains 5 to 8", step 2, wave A).
- **Branch.** `worldwide-tr-ve-g3`, from e29db85.
- **Handover commit.** `15b1a3418a05f738ab026b6e346ada5771d83a68`.
- **Files.** `i18n/tr/ve/coach/money.json`, `nutrition.json`, `programs.json`, `records.json`, all new, nothing else.
- **English change.** None.

## 1. What changed

Every message of the four files that is to be translated has a Tshivenda text, `by: "mt"`: 909 by the check's count.
`coach.records.voltrix` is `translate: false` and has no entry. No text was left in English on purpose except the
words of the glossary's `same` list and brand names.

**How sure this is.** The texts come from the author's own knowledge of the language, by model. No native speaker,
dictionary or term bank was consulted. Section 3 lists what a native checker should see first.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale ve --group 3` | 909 translated, 0 missing, 0 stale, 0 broken; 0 errors, 131 warnings | 0m3.576s |

A one-off script (not committed) also looked for characters outside the language's letters, a small first letter where
English has a capital, and one English text with several translations; what it found is either fixed or explained by
noun class.

## 3. Hard choices

Words marked **(check)** are the ones a native speaker should confirm.

- **"Couldn't load, save, refresh".** "Ro kundelwa u vula / vhulunga / vusuludza ...": Voltrix speaks as "ri/ro" (style
  guide). "Vusuludza" (renew) is the refresh **(check)**.
- **Paid, of a session or a pack alike.** "Yo badelwa", agreeing with "tshelede" (the money), so one text fits both
  nouns; "Tsho badelwa" on a pack's own sheet and "Zwo badelwaho" over a mixed list.
- **"Mark paid" on small buttons.** "Swaya mbadelo" (mark the payment), because `coach.records.markPaid` allows 14
  characters and "swaya sa wo badelwaho" has 21. The two money buttons with the same English say the same. Longer
  sentences use the glossary's form.
- **No-shows with a count.** A label and a colon ("Yo fhelaho: 6 · Vha songo ḓaho: 1"; for one client "Ha ngo ḓa: 1"),
  as the glossary's term is a verb and cannot be counted.
- **Last workout, last check-in (14 characters at most).** "O nyonyolosa" and "O ita muvhigo" (trained, reported),
  under "Ṋamusi" or "maḓuvha a 3". They do not say "last" by themselves **(check)**.
- **Another currency.** "Tshelede ya ḽiṅwe shango" (another country's money); "iṅwe tshelede" would read as "other
  money".
- **Any day, every day.** "Ḓuvha ḽifhio na ḽifhio" and "ḓuvha ḽiṅwe na ḽiṅwe", which are easily confused; the chip beside
  the weekdays is "Ḽifhio na ḽifhio".
- **Check-in answers.** Sleep uses adverbs ("Luvhisa, Luvhi, Zwo luga, Zwavhuḓi, Zwavhuḓisa"), energy and stress places on
  a scale ("Fhasisa, Fhasi, Vhukati, Nṱha, Nṱhesa"), the week agrees with "vhege" ("Yo konḓa, A si yavhuḓi, Yo luga,
  Yavhuḓi, Yavhuḓisa") **(check)**. The client app's form shows the same answers and should use the same words.
- **Body parts.** "Khundu" waist, "Nyonga" hips, "Tshirumbi" thigh, "Khana" chest, "Mutana" back, "Mahaḓa" shoulders,
  "Zwanḓa" arms (also "hands") **(check, waist and hips first)**.
- **Levels.** "Vha thomaho", "Vha vhukati", "Vho ḓowelaho": the people, as there is no settled word **(check)**.
- **No flags** on a health form is "A hu na thaidzo" (no problem) **(check)**: "flag" has no Tshivenda word in this
  sense. The note says it means every answer was no.
- **Stress** is "Mutsiko", **energy** "Nungo" (also strength), **a note** "notsi", **to play a video** "ṱalela" (watch;
  "tamba" is to play a game) **(check "notsi")**.
- **Breakfast example.** "Matsheloni" (morning) in a field of 21 characters.

## 4. Warnings left for the fixer

**Glossary, 18.**

- `money.client.markAll`, `money.markPaid.title`, `money.owed.markPaid`, `records.markPaid`: "Swaya mbadelo", above.
- `money.client.paidUp`, `money.owed.empty.title`, `records.paidUp`: the check sees "paid" inside "paid up", which has
  its own term, used here. `money.client.noPacks` is the reverse: "paid up front" is not "paid up".
- `money.earnings.setPrice.body`, `money.prices.fillFailed`, `records.invite.sentAccount`: the word comes from a `{@key}`
  of another group and should clear when that group merges.
- `money.earnings.footMoney`: "share" is a part ("tshipiḓa", as the glossary's note says), not the verb.
- `money.prices.footnote`: "sets" is a verb there. `nutrition.check.scanHint`: the pack is packaging ("phakhethe", as the
  glossary's note says).
- `money.prices.chargeNote`, `records.more.sessions`: the no-show is in another form of the verb ("a songo ḓa").
- `records.archive.message`: "Archived" is quoted by reference. `records.plan.takeOff.message`: the ticks are "nswayo",
  the noun of "swaya" **(check)**.

**Length, 113** (class, width / budget). Tshivenda sentences run longer than English, and the budget is tight on short
English labels. The ones to look at on screen are the buttons, chips, headers and tabs; `body` and `long` texts wrap.

`money.client.markAll` (button 16.4/11.9); `money.client.notPaid` (header 14.1/12.0); `money.client.owedWhat` (body
32.7/30.2); `money.client.sellPack` (button 13.4/13.1); `money.earnings.counts` (row 23.1/22.8);
`money.earnings.moreFailed` (body 32.0/31.2); `money.earnings.noPrice` (chip 10.4/10.0); `money.ends.missing` (body
28.3/28.1); `money.ends.title` (header 14.1/12.0); `money.item.label` (row 24.6/21.4); `money.item.spoken` (row
26.0/24.1); `money.markPaid.button` (button 27.5/19.0); `money.markPaid.done` (row 32.0/24.1);
`money.owed.markSpoken` (button 12.6/11.9); `money.pack.atLeast` (body 45.4/40.6); `money.pack.notPaid` (chip
13.4/10.0); `money.pack.removeFailed` (body 32.0/31.2); `money.pay.paidLine` (body 29.0/26.0); `money.pay.unpaid`
(button 19.3/19.0); `money.priceSheet.none` (chip 20.8/15.6); `money.priceSheet.usual` (chip 11.9/10.0);
`money.prices.priced` (row 23.8/21.4); `money.prices.usual` (header 15.6/12.3); `money.saveFailed` (body 30.5/26.0);
`money.sell.save` (button 13.4/10.7); `money.sell.sold` (body 35.0/29.2); `money.sell.title` (header 15.6/13.4);
`money.undoFailed` (body 29.0/26.0); `nutrition.diary.loadFailed` (body 69.2/68.7); `nutrition.diary.title` (header
12.6/12.0); `nutrition.plan.edit` (button 11.2/10.7); `nutrition.plan.meals` (header 13.4/12.0);
`nutrition.plan.save` (button 11.2/10.7); `nutrition.plan.saveFailed` (body 35.7/35.4); `nutrition.plan.saveOffline`
(body 64.0/62.5); `programs.addToPlan.submit` (button 13.4/13.1); `programs.addToPlan.whoGets` (body 48.4/46.9);
`programs.days.any` (chip 11.9/10.0); `programs.doneEditing` (button 15.6/14.3); `programs.give.ending` (body
69.2/55.2); `programs.give.summary` (body 31.2/29.2); `programs.newProgram.create` (button 11.2/10.0);
`programs.pick.noMatch` (body 20.8/18.7); `programs.program.editSpoken` (button 14.9/14.3);
`programs.program.slot.afterEnd` (body 43.9/41.7); `programs.program.slot.daysHint` (body 51.3/50.0);
`programs.program.slot.from.less` (button 19.3/17.9); `programs.program.slot.to.less` (button 18.6/15.5);
`programs.program.slot.to.more` (button 17.1/15.5); `programs.program.slot.weeksOf` (body 14.9/12.5);
`programs.tab.deleteWorkout.message` (body 64.7/64.6); `programs.tab.noPrograms.title` (row 20.8/20.1);
`programs.tab.segment.programs` (tab 8.2/8.0); `programs.template.stat.days` (chip 12.6/12.3);
`programs.template.workoutLine` (row 29.8/29.5); `programs.video.tip` (body 42.4/39.6);
`programs.workout.checkFailed.message` (body 40.9/37.5); `programs.workout.directNote` (body 50.6/47.9);
`records.archive.checkFailedMessage` (body 40.9/37.5); `records.archive.confirm` (button 11.9/10.0);
`records.archive.title` (header 13.4/12.0); `records.archived.body` (body 116.8/116.7); `records.archivedNoBooking`
(body 35.7/34.4); `records.booking.paused` (body 81.1/63.5); `records.doctorOk.title` (header 14.9/12.3);
`records.edit.title` (header 14.9/12.0); `records.habits.failed` (body 65.5/63.5); `records.habits.none` (body
40.2/36.5); `records.habits.rowSpoken` (row 86.3/84.4); `records.healthForm.message` (button 11.9/10.0);
`records.healthForm.signed` (body 30.5/26.0); `records.healthForm.signedAgain` (body 42.4/40.6);
`records.invite.leftOn` (header 12.6/12.0); `records.invite.sent` (header 12.6/12.3); `records.log.best.done` (row
32.0/25.4); `records.log.best.e1rm` (row 45.4/38.8); `records.log.best.heaviest` (row 20.8/20.1);
`records.log.bestSpoken` (long 119.0/84.4); `records.log.e1rmNote` (body 84.8/80.2); `records.log.failed` (body
67.7/65.6); `records.log.moreFailed` (body 69.2/67.7); `records.log.recordLine` (row 54.3/53.6);
`records.log.recordSpoken` (row 55.1/54.9); `records.log.setLine` (row 18.6/18.0); `records.log.title` (header
19.3/16.7); `records.more.archive` (row 19.3/18.7); `records.more.pause` (row 26.0/18.0); `records.next.title`
(header 15.6/13.4); `records.pack.title` (row 35.7/34.8); `records.pausedNoBooking` (body 45.4/32.3);
`records.plan.addToPlan` (button 13.4/13.1); `records.plan.anyDay` (header 16.4/12.0); `records.plan.end.failed`
(body 37.9/37.5); `records.plan.pastTitle` (header 17.1/14.5); `records.plan.programLine` (row 26.8/24.1);
`records.plan.remove.message` (body 20.1/19.8); `records.plan.renameFailed` (body 35.0/31.2); `records.plan.weekNote`
(row 20.8/20.1); `records.progress.bodyWeight` (header 15.6/12.3); `records.progress.failed` (body 67.7/65.6);
`records.progress.measureChart` (long 22.3/15.6); `records.progress.measureSpoken` (long 33.5/29.2);
`records.progress.noPose` (chip 14.1/10.0); `records.progress.replyFailed` (body 56.5/56.2);
`records.progress.weightSpoken` (long 38.7/30.2); `records.same.confirm` (button 16.4/13.1); `records.sellPack`
(button 13.4/13.1); `records.stat.lastCheckInSpoken` (row 22.3/18.7); `records.stat.lastWorkoutSpoken` (row
22.3/18.0); `records.stat.noShowsSpoken` (row 40.2/38.8); `records.stat.weekSpoken` (row 38.7/33.5);
`records.tab.progress` (tab 8.2/8.0); `records.toast.paused` (row 28.3/18.0)

## 5. What the glossary or style guide should say

- "Mark paid": a short form for buttons ("swaya mbadelo").
- Words it lacks and this group had to choose: note, currency, refresh, undo ("humisa"), energy, stress, the levels,
  the body measurements, and the five-step answers of the check-in.
- The agreement of "paid" where one text serves a session and a pack: "yo badelwa", with "tshelede".

## 6. For the conductor

- The check-in answers, body measurements and "notsi" also appear in other `ve` groups, translated at the same time. Only
  texts identical in English are compared by `build.mjs --memory`, and only where one is missing, so the reviewers
  should compare these words across groups.
- Commits end with both the task's trailer and the agent's own model trailer, except 5dfda7c, pushed with the task's
  alone (TRAINS.md, "Notes for Train 5", allows both).
