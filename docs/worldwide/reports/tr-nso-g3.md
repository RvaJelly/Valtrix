# tr-nso-g3: Sepedi (`nso`), group g3

Handover commit: e7dcbe7dbbfd6f00fbc5ba7db1a0bebde1538ee4 on `worldwide-tr-nso-g3`, from e29db85.

## What changed

Four new files, nothing else: `i18n/tr/nso/coach/money.json` (187 keys), `nutrition.json` (60), `programs.json` (300)
and `records.json` (362 of 363). All `by: "mt"`. That is 909 keys; `groups.json` counts 737 because it counts a
repeated English text once. `coach.records.voltrix` is `translate: false` and stays out. No English change.

The translation was made by machine. No speaker, dictionary or corpus was consulted.

## Checks

Run on the handover commit's content, 2026-12-29 05:43 UTC.

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale nso --group 3` | pass: 909 translated, 0 missing, 0 stale, 0 errors, 121 warnings (70 length, 51 glossary) | about 4 s |
| `node i18n/tools/check.mjs --locale nso` (what CI runs) | pass: 0 errors; the other groups are not translated on this branch | a few seconds |
| `node i18n/tools/check.mjs` | pass: 4,475 messages, English locked, 0 errors, 0 warnings | a few seconds |

Not run, as the spec asks for the group check only: the apps, the sweep and the gate. No screen was looked at.

## Hard choices

- **Add** is “Tsenya” (put in). “Oketša” also means to increase, and “Oketša boitšhidullo” reads as “exercise more”;
  “Oketša” and “Fokotša” are kept for the plus and minus buttons.
- **Call** is “Founela”, because “Leletša” sits beside “Laletša” (invite) in the same row of shortcuts and looks like it.
- **Undo** “Dirolla”, **load** “laiša”, **refresh** “mpshafatša”, **note** “nouto”, **copy** “khopi”, **edit** “Fetola”,
  **view** “Lebelela”, **build** “hlama”, **currency** “mohuta wa tšhelete”, **average** “palogare”.
- **Couldn’t load X** is mostly passive, “X ga se ya laišwa”, which is shorter than “Ga se ra kgona go laiša X”. The
  longer form stays where the thing has no name in the sentence.
- **Deleted, removed, added** messages with a typed name say “O phumotše {name}” (you deleted), because the verb would
  otherwise have to agree with a noun class the app cannot know. Where a program's name is the subject, the verb takes
  the concord of “lenaneo”; an exercise's takes that of “tlwaetšo”.
- **Levels** are “Mathomo, Magareng, Godimo” (beginning, middle, high): levels, not kinds of people.
- **Weeks**: “Beke ya bo 3 go tše 8”; a range is “Dibeke 1–4”.
- **Narrow labels** on a client's Overview: Done “Di fedile”, No-shows “Ga se a tla”, Last workout “O itšhidullile” (has
  exercised), Last check-in “Pego ya beke”, None yet “Ga se ešo”, Last week “Ya go feta”.
- **Mark paid** on the Overview is “Swaya tefo” (mark the payment): “Swaya e lefilwe” is 15 letters and `max` is 14.
- **Show more, fewer, all** are “Tše dingwe”, “Tše mmalwa”, “Ka moka” on the buttons, and full sentences for screen
  readers. “Tše dingwe” is also the More button named in `money.prices.ownHint`.
- **Page names quoted by reference** take quotation marks in a sentence even where English has none.
- The example breakfast is eggs, toast and coffee; the example food stays Weet-Bix.

## For a first native read

“Founela”, “Dirolla”, “nouto”, “mpshafatša”, “Dinoka” (hips; the same word means rivers), “Kgwatha” (tap), “Gatiša”
(record a video), “ditemošo” (health flags), “Motho wa tšhoganetšo” (emergency contact), “tekanyetšo” (estimated), “hlama”,
and the narrow Overview labels above. Also “modirelwa o 1” against “yo 1”, and the levels of energy and stress
(“Tlase, Magareng, Godimo”).

## Warnings left for the fixer

Length, 70. Most are a few units over. The ones furthest over, to look at on a screen first: `money.sell.sold`,
`money.item.label`, `records.log.newBestsCount`, `records.plan.anyDay`, `records.pack.title`, `records.progress.measureChart`
(screen readers only) and `records.progress.noPose`.

- `money.client.notPaid` (12.6 of 12.0, header)
- `money.client.owedWhat` (35.0 of 30.2, body)
- `money.client.paidRecently` (25.3 of 24.6, header)
- `money.earnings.next` (12.6 of 11.9, button)
- `money.item.label` (25.3 of 21.4, row)
- `money.item.spoken` (26.8 of 24.1, row)
- `money.markPaid.button` (19.3 of 19.0, button)
- `money.owed.markPaid` (11.2 of 10.7, button)
- `money.owed.markSpoken` (14.9 of 11.9, button)
- `money.pack.notPaid` (11.9 of 10.0, chip)
- `money.pay.paidLine` (26.8 of 26.0, body)
- `money.prices.change.body` (69.2 of 66.7, body)
- `money.prices.priced` (21.6 of 21.4, row)
- `money.prices.usual` (12.6 of 12.3, header)
- `money.priceSheet.own` (10.4 of 10.0, chip)
- `money.priceSheet.usual` (10.4 of 10.0, chip)
- `money.sell.bookedKeep` (41.7 of 38.5, body)
- `money.sell.save` (12.6 of 10.7, button)
- `money.sell.sold` (40.9 of 29.2, body)
- `money.sell.title` (15.6 of 13.4, header)
- `nutrition.diary.title` (13.4 of 12.0, header)
- `programs.days.any` (10.4 of 10.0, chip)
- `programs.give.summary` (29.8 of 29.2, body)
- `programs.pick.noMatch` (20.1 of 18.7, body)
- `programs.program.facts` (37.2 of 34.8, row)
- `programs.program.slot.to.less` (15.6 of 15.5, button)
- `programs.program.slot.weeksOf` (14.9 of 12.5, body)
- `programs.tab.segment.workouts` (8.9 of 8.0, tab)
- `programs.template.workoutLine` (30.5 of 29.5, row)
- `programs.video.tip` (40.2 of 39.6, body)
- `programs.workout.checkFailed.message` (41.7 of 37.5, body)
- `programs.workout.videosLine` (35.7 of 34.8, row)
- `records.archive.checkFailedMessage` (41.7 of 37.5, body)
- `records.archive.confirm` (10.4 of 10.0, button)
- `records.archived.body` (119.0 of 116.7, body)
- `records.booking.paused` (64.7 of 63.5, body)
- `records.doctorOk.title` (12.6 of 12.3, header)
- `records.edit.contact` (18.6 of 17.9, header)
- `records.habits.failed` (64.7 of 63.5, body)
- `records.habits.none` (41.7 of 36.5, body)
- `records.healthForm.emptyTitle` (23.1 of 20.1, header)
- `records.healthForm.message` (11.9 of 10.0, button)
- `records.invite.sent` (13.4 of 12.3, header)
- `records.log.bestSpoken` (93.7 of 84.4, long)
- `records.log.cardSpoken` (44.6 of 41.7, long)
- `records.log.failed` (67.7 of 65.6, body)
- `records.log.moreFailed` (69.9 of 67.7, body)
- `records.log.newBests` (13.4 of 12.0, header)
- `records.log.newBestsCount` (17.1 of 11.2, chip)
- `records.log.personalBests` (16.4 of 15.6, header)
- `records.log.title` (17.1 of 16.7, header)
- `records.notFound.title` (18.6 of 17.9, header)
- `records.pack.title` (41.7 of 34.8, row)
- `records.photo.spoken` (22.3 of 21.4, row)
- `records.plan.anyDay` (17.1 of 12.0, header)
- `records.plan.empty.title` (14.1 of 12.3, header)
- `records.plan.notLinked` (28.3 of 27.1, body)
- `records.plan.pastTitle` (14.9 of 14.5, header)
- `records.plan.programLine` (24.6 of 24.1, row)
- `records.progress.failed` (68.4 of 65.6, body)
- `records.progress.measureChart` (22.3 of 15.6, long)
- `records.progress.measurements` (14.1 of 13.4, header)
- `records.progress.measureSpoken` (29.8 of 29.2, long)
- `records.progress.noPose` (13.4 of 10.0, chip)
- `records.progress.weightSpoken` (34.2 of 30.2, long)
- `records.progressEmpty.title` (35.7 of 29.0, header)
- `records.stat.lastCheckInSpoken` (19.3 of 18.7, row)
- `records.stat.lastWorkoutSpoken` (20.1 of 18.0, row)
- `records.stat.weekSpoken` (36.5 of 33.5, row)
- `records.tab.progress` (8.2 of 8.0, tab)

Glossary, 51. The text uses the term in another concord or form (“ga se tša lefelwa”, “theko ya gago ya ka mehla”,
“maswao”), quotes it by a reference to a label another group translates, uses the English word in another sense
(“share of the pack”, a food's packaging, “the country sets the code”), or leaves the noun out because the screen shows
it (`records.toast.paused`, `records.pausedNoBooking`, `records.archivedNoBooking`, `records.booking.paused`).

- `money.client.noPacks` (book, paid up, paid)
- `money.client.notPaid` (paid)
- `money.client.paidUp` (paid)
- `money.earnings.fill.body` (usual price)
- `money.earnings.footMoney` (share)
- `money.earnings.priced` (usual price)
- `money.earnings.setPrice.body` (Home)
- `money.earnings.unpriced` (done)
- `money.ends.title` (pack)
- `money.owed.empty.message` (paid)
- `money.owed.empty.title` (paid)
- `money.owed.refreshFailed` (owes)
- `money.pack.atLeast` (pack)
- `money.pack.notPaid` (paid)
- `money.pack.removeBooked` (own price)
- `money.pay.toastUnpaid` (paid)
- `money.pay.unpaid` (paid)
- `money.prices.fill.body` (usual price)
- `money.prices.fillFailed` (earnings)
- `money.prices.footnote` (sets)
- `money.priceSheet.none` (usual price)
- `money.sell.bookedKeep` (own price)
- `money.sell.bookedMove` (pack)
- `money.sell.unpaidMove` (paid)
- `money.sell.useUnpaid` (paid)
- `nutrition.check.credit` (food)
- `nutrition.check.scanHint` (pack)
- `programs.doneEditing` (done)
- `programs.give.ending` (tick off)
- `records.archive.message` (archive, restore)
- `records.archivedNoBooking` (client, booked)
- `records.booking.paused` (client)
- `records.bookWeekly` (book)
- `records.invite.sentAccount` (Home)
- `records.log.best.done` (done)
- `records.log.bestSpoken` (done)
- `records.markPaid` (mark paid)
- `records.more.sessions` (no-show)
- `records.paidUp` (paid)
- `records.pausedNoBooking` (client, booked)
- `records.plan.remove.message` (tick off)
- `records.plan.takeOff.message` (tick off)
- `records.price.line` (usual price)
- `records.progress.measurementsLatest` (log)
- `records.toast.paused` (client)
- `records.waiting.count` (reply)

## For the conductor

- Glossary or style guide: worth adding “Tsenya” for add, “Founela” for call, “Dirolla” for undo, “nouto” for note,
  “laiša” for load and “hlama” for build, so the six groups agree. The other `nso` groups were translated without them,
  so the reviews should compare. Forms worth adding: “lefelwa” under `paid`, “ya ka mehla” under `usualPrice`.
- The style guide gives “ye #” for a class 9 count and “o 1” for class 3, but no form for one person; I wrote
  “modirelwa o #”.
- Commit trailers: the first commit (the draft) carries the task's “Claude Fable 5.1” line. The later commits name
  Claude Opus 5.6, the model that did the work, as this session's attribution rule asks. Pushed history was not rewritten.
- PLAN.md rule 12 says translation packages write no report file; this one exists because the task text asks for it.
