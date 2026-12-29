# tr-st-g3: group g3 in Sesotho

Branch `worldwide-tr-st-g3`, from e29db85. Handover commit: 80203ea7b50dd5d97b074c6b6d8c47860e692b65
(first handover 8d71752, reviewed at b52a8c3).

## What changed

- New: `i18n/tr/st/coach/money.json` (187 messages), `nutrition.json` (60), `programs.json` (300) and `records.json` (362),
  all `by: "mt"`. `coach.records.voltrix` is `translate: false` and is left out. 909 keys in all; the brief's 737 is
  probably the count of the group without repeats.
- Nothing else is touched. No English change is needed.

## Fixes after the first review

All three findings were right and are fixed; nothing else changed.

- `money.owed.markPaid` and `records.markPaid`: "Ke lefuwe" (let me be paid) is now "Ke lefilwe" (I have been paid).
- `nutrition.json`, concords of "dikhalori": `plan.kcalRange` "di be pakeng tsa", `plan.notSet` "Ha di a behwa",
  `plan.intro` "O di bona" and "O tla di bona".
- `nutrition.json` `diary.dayBefore`: "Letsatsi le ka pele" (the day ahead) is now "Letsatsi le fetileng".

## Checks

| Command | Result | When | Took |
|---|---|---|---|
| `node i18n/tools/check.mjs --locale st --group 3` | exit 0: 909 translated, 0 missing, 0 stale, 0 errors, 88 warnings (24 glossary, 64 length) | 2026-12-29 05:58 UTC, on the fixed files | 5 s |

The texts have not been seen on a screen; that is the screenshot review's step.

## Hard choices (for the reviewer)

- "Couldn't load" is "ha e a buleha" (did not open) and "couldn't refresh" "ha e a ntjhafala"; "load" has no everyday
  Sesotho word. "Undo" is "Etsolla".
- The small "Mark paid" button (`money.owed.markPaid`, `records.markPaid`, the second with `max` 14) is "Ke lefilwe" (I have
  been paid). The glossary's short form, "E lefilwe", would read as a status beside a client who still owes. The sheet
  and its large button keep "Tshwaya e lefilwe".
- A session done is "E fedile / Tse fedileng", a workout done "phethilwe", the button "Ke qetile". Counts of sessions are
  written as labels ("Di fedile: 6 · Tse sa tlang: 1").
- Under the figures of a client's Overview (`max` 14) "Last workout" and "Last check-in" are "Boikwetliso" and "Tlaleho":
  "last" does not fit; the spoken texts say it. "Last week" there is "E fetileng" (`max` 12).
- Template levels name the people: "Ba qalang", "Ba mahareng", "Ba tlwaetseng".
- "Currency" is "mofuta wa tjhelete"; stress is "kgatello ya maikutlo", short "Kgatello"; hips "dinoka", waist "letheka";
  breakfast "Sefihlolo".
- The trainer's notes are "Dintlha", so a client's details and "About" are "Lesedi".
- "No flags" on the health form is "Ha ho bothata" (no problem), and "Check with a doctor" is "Botsa ngaka pele". Both
  are worth a native check.
- Minutes and seconds keep "min" and "s" in the short lines.

## Warnings left

- Glossary, not real: a reference supplies the word (Home, Earnings), another sense ("sets the code", a food pack, "at
  home", "their share"), an inflected or prefixed form the stem match misses ("beheletswe", "ipeheletsa"), or "paid up",
  which the glossary itself renders "ha e kolote".
- Glossary, chosen: "Beke le beke" for "Book weekly", which shares a row with "Beheletsa";
  own prices written "theko ya {first}" or "ya tlelaente"; `owed.refreshFailed` and `sell.bookedKeep`, shortened.
- Length: Sesotho runs longer. Most are a few letters over. Look first at `records.log.newBestsCount`,
  `records.plan.anyDay`, `records.progress.noPose`, `money.sell.sold`, `money.markPaid.button` and the tabs "Kgatelopele"
  and "Maikwetliso", one letter over.

```text
[glossary] coach.money.client.noPacks: the English uses the glossary term "paid up" and the translation lacks "ha e kolote"
[glossary] coach.money.client.paidUp: the English uses the glossary term "paid" and the translation lacks "lefilwe"
[glossary] coach.money.earnings.fill.body: the English uses the glossary term "own price" and the translation lacks "theko ya hae"
[glossary] coach.money.earnings.footMoney: the English uses the glossary term "share" and the translation lacks "arolelana"
[glossary] coach.money.earnings.setPrice.body: the English uses the glossary term "Home" and the translation lacks "Lehae"
[glossary] coach.money.owed.empty.title: the English uses the glossary term "paid" and the translation lacks "lefilwe"
[glossary] coach.money.owed.refreshFailed: the English uses the glossary term "owes" and the translation lacks "kolota"
[glossary] coach.money.pack.removeBooked: the English uses the glossary term "own price" and the translation lacks "theko ya hae"
[glossary] coach.money.prices.fill.body: the English uses the glossary term "own price" and the translation lacks "theko ya hae"
[glossary] coach.money.prices.fillFailed: the English uses the glossary term "earnings" and the translation lacks "lekeno"
[glossary] coach.money.prices.footnote: the English uses the glossary term "sets" and the translation lacks "sete"
[glossary] coach.money.sell.bookedKeep: the English uses the glossary term "own price" and the translation lacks "theko ya hae"
[glossary] coach.money.sell.bookedKeep: the English uses the glossary term "session" and the translation lacks "kwetliso"
[glossary] coach.nutrition.check.scanHint: the English uses the glossary term "pack" and the translation lacks "sephuthelo"
[glossary] coach.programs.tab.filter.home: the English uses the glossary term "Home" and the translation lacks "Lehae"
[glossary] coach.records.archive.message: the English uses the glossary term "archive" and the translation lacks "isa polokelong"
[glossary] coach.records.archivedNoBooking: the English uses the glossary term "booked" and the translation lacks "beheleditswe"
[glossary] coach.records.bookWeekly: the English uses the glossary term "book" and the translation lacks "beheletsa"
[glossary] coach.records.booking.loading: the English uses the glossary term "book" and the translation lacks "beheletsa"
[glossary] coach.records.booking.title: the English uses the glossary term "book" and the translation lacks "beheletsa"
[glossary] coach.records.invite.sentAccount: the English uses the glossary term "Home" and the translation lacks "Lehae"
[glossary] coach.records.paidUp: the English uses the glossary term "paid" and the translation lacks "lefilwe"
[glossary] coach.records.pausedNoBooking: the English uses the glossary term "booked" and the translation lacks "beheleditswe"
[glossary] coach.records.price.line: the English uses the glossary term "own price" and the translation lacks "theko ya hae"
[length] coach.money.client.markAll: 13.4 > button 11.9
[length] coach.money.client.owedWhat: 36.5 > body 30.2
[length] coach.money.client.paidRecently: 29.8 > header 24.6
[length] coach.money.earnings.packsSold: 20.1 > row 18.0
[length] coach.money.earnings.unpriced: 32.7 > body 30.2
[length] coach.money.ends.title: 13.4 > header 12.0
[length] coach.money.item.label: 25.3 > row 21.4
[length] coach.money.item.spoken: 26.8 > row 24.1
[length] coach.money.markPaid.button: 22.3 > button 19.0
[length] coach.money.markPaid.done: 26.0 > row 24.1
[length] coach.money.markPaid.title: 12.6 > header 12.0
[length] coach.money.owed.markSpoken: 16.4 > button 11.9
[length] coach.money.pack.atLeast: 46.1 > body 40.6
[length] coach.money.pack.notPaid: 10.4 > chip 10.0
[length] coach.money.priceSheet.none: 16.4 > chip 15.6
[length] coach.money.prices.priced: 23.1 > row 21.4
[length] coach.money.sell.save: 12.6 > button 10.7
[length] coach.money.sell.sold: 43.9 > body 29.2
[length] coach.money.sell.title: 15.6 > header 13.4
[length] coach.nutrition.diary.title: 13.4 > header 12.0
[length] coach.nutrition.plan.dailyCalories: 16.4 > chip 15.6
[length] coach.programs.days.any: 10.4 > chip 10.0
[length] coach.programs.give.summary: 35.7 > body 29.2
[length] coach.programs.pick.noMatch: 19.3 > body 18.7
[length] coach.programs.program.facts: 40.9 > row 34.8
[length] coach.programs.program.slot.to.less: 17.9 > button 15.5
[length] coach.programs.program.slot.to.more: 17.1 > button 15.5
[length] coach.programs.program.slot.weeksOf: 13.4 > body 12.5
[length] coach.programs.tab.segment.workouts: 8.2 > tab 8.0
[length] coach.programs.template.workoutLine: 30.5 > row 29.5
[length] coach.programs.workout.checkFailed.message: 41.7 > body 37.5
[length] coach.records.archive.checkFailedMessage: 41.7 > body 37.5
[length] coach.records.archive.confirm: 10.4 > button 10.0
[length] coach.records.booking.on: 42.4 > body 38.5
[length] coach.records.booking.paused: 76.6 > body 63.5
[length] coach.records.checkIn.sleep.great: 11.2 > chip 10.0
[length] coach.records.checkIn.sleep.veryPoor: 10.4 > chip 10.0
[length] coach.records.checkIns.title: 13.4 > header 12.0
[length] coach.records.edit.contact: 19.3 > header 17.9
[length] coach.records.habits.none: 37.2 > body 36.5
[length] coach.records.health: 19.3 > row 18.0
[length] coach.records.healthForm.message: 11.9 > button 10.0
[length] coach.records.healthForm.notOnApp: 41.7 > body 40.6
[length] coach.records.log.best.done: 26.0 > row 25.4
[length] coach.records.log.bestSpoken: 99.7 > long 84.4
[length] coach.records.log.cardSpoken: 44.6 > long 41.7
[length] coach.records.log.newBests: 13.4 > header 12.0
[length] coach.records.log.newBestsCount: 17.1 > chip 11.2
[length] coach.records.log.personalBests: 16.4 > header 15.6
[length] coach.records.pack.title: 36.5 > row 34.8
[length] coach.records.pausedNoBooking: 35.7 > body 32.3
[length] coach.records.plan.anyDay: 17.1 > header 12.0
[length] coach.records.plan.notLinked: 29.0 > body 27.1
[length] coach.records.plan.remove.message: 21.6 > body 19.8
[length] coach.records.progress.measureChart: 23.1 > long 15.6
[length] coach.records.progress.measureSpoken: 29.8 > long 29.2
[length] coach.records.progress.measurements: 14.1 > header 13.4
[length] coach.records.progress.noPose: 13.4 > chip 10.0
[length] coach.records.progress.weightSpoken: 34.2 > long 30.2
[length] coach.records.progressEmpty.title: 32.0 > header 29.0
[length] coach.records.stat.lastWorkoutSpoken: 19.3 > row 18.0
[length] coach.records.stat.weekSpoken: 34.2 > row 33.5
[length] coach.records.tab.progress: 8.2 > tab 8.0
[length] coach.records.toast.paused: 21.6 > row 18.0
```

## For the conductor

- Glossary `markPaid`: "Ke lefilwe" could be added as the form for the small button. The check passes without it.
- Glossary or style guide could fix words other groups need too: load ("buleha"), refresh ("ntjhafala"), undo
  ("etsolla"), currency ("mofuta wa tjhelete"), notes ("dintlha"), details ("lesedi"), stress ("kgatello ya maikutlo").
- `coach.money.prices.ownHint` names the More button without a reference; this group writes "Tse ding". The group that
  translates that button should match.
- Commits carry the trailer of the model that did the work, Claude Opus 5.6, not the brief's "Claude Fable 5.1".
