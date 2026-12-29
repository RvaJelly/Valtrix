# tr-nr-g3: group g3 in isiNdebele (`nr`)

Base e29db85. Branch `worldwide-tr-nr-g3`. Handover commit 478bc48a827864bd8c8994356ad4adc3ab160796.

## What changed

The four files of the group, new, every key with `by: "mt"`: `i18n/tr/nr/coach/{money,nutrition,programs,records}.json`.
909 messages: 187, 60, 300 and 362, all of the English files but `coach.records.voltrix` (`translate: false`). Nothing
else was touched; no English change.

The worktree already held a full, uncommitted draft of the four files from an interrupted attempt of this package.
It was committed as it was (first commit), then every message was read against its English and the start of its note, and
46 were changed (second commit). The translation was made without a speaker, dictionary or corpus.

## Checks

| Command | Result | When |
|---|---|---|
| `node i18n/tools/check.mjs --locale nr --group 3` | pass: 909 translated, 0 missing, 0 stale, 0 broken, 0 errors, 164 warnings (172 before the second commit) | 2026-12-29 08:52 UTC, 4 s |

## Hard choices

- The weekly check-in's question and answers, and the photo poses, follow `client/progress.json` of tr-nr-g4 (pushed):
  the trainer reads what the client's form asked. So “Beyinjani iveke yakho?”, “Kumbi / Akukuhle / Kulungile / Kuhle /
  Kuhle khulu”, energy “ma-”, stress “Isitresi”, “si-”. Search is “Funa”, as in g2 and g4; “Check with a doctor” is
  “Buza udorhodere”, as in g2.
- “Mark paid” buttons are “Kubhadelwe” (the glossary’s short button); an amount follows as “Kubhadelwe u-{amount}”.
- A program or workout name typed by the trainer stands in quotation marks inside a sentence.
- Dates that start with a weekday stand after a colon; `dayMonth` and `monthYear` take “ngo-”.
- `workout.line`, `templateLine.exercise`: the `hyphen` branch shows “6–8” with a dash, as its note allows and the
  style guide asks.
- `records.habits.rowSpoken`, `habits.meta`: an average is said as “pheze … ngelanga” (about … a day) or “… ngelanga”;
  no word for “average”.
- `earnings.weekRange`, `earnings.emptyWeek`: isiNdebele puts the month first, so both dates are written in full in the
  `same` branch.
- `money.prices.ownHint`: “More” is the “…” button of the client’s page, so it is named by its sign.
- `nutrition.plan.whatToEatExample` is a local breakfast: “umratha nebisi, amaqanda amabili, itiye”.

## For the native review

“Pheze” (about), “Isifinyezo” (Overview), “Phumuza” chips, “Ikhalo”, “Iinyonga”, “Ithanga”, “Tjhidisela” (move),
“Okungenziwa” (options), “akukho okutshwenyako” (no flags), “Umuntu wesimo esirhabako” (emergency contact),
“Ibhukiwe / abhukiweko” agreement in the pack lines, “I-1RM ephezulu (elinganisiweko)”, “Dlala” (play a video).

## Same English, another translation in another group (for the fixers)

Seen against g1, g2 and g4 as pushed; g5 and g6 had nothing pushed. Agreement differences are left out.

- “Couldn’t save. Try again.”: “Akukabulungwa.” (here, g1) or “Akukakghoneki ukubulunga.” (g2).
- “No end date”: “Ayipheli” (here, for a pack) or “Akunalanga lokuphela” (g2).
- “Loading”: “Kuyalayishwa” (here, g2) or “Kuyalayisha” (g1).
- “View”: “Vula” (here) or “Buka” (g1). “Replace”: “Faka enye” (here) or “Jamiselela” (g4).
- “Previous week”: “Iveke yangaphambili” (here) or “Iveke edlulileko” (g2).
- “Nothing booked”: “Akukabhukwa litho” (here) or “Akunalitho elibhukiweko” (g2).
- “Message {name}”: “Thumelela u-{name} umlayezo” (here), “Thumela umlayezo ku-{name}” or “Umlayezo ku-{first}” (g2).
- “Choose from your phone”: “efowunini” (here) or “kufowuni” (g1).
- “{credit}. Products from your region show first.”: two wordings (here, g4).

## Warnings left (164), for the fixer

- **glossary, 88.** The term is there but its first vowel is fused into a prefix, or it is inflected (“weplani yokudla”,
  “ehlelweni”, “yephakheji”, “kusifanekiso”, “nombiko weveke”, “kudla”); or the words come in through a `{@key}`
  reference; or the English word is not the term (“pack” as packaging, “sets the code”, “price sessions”, “Best one-rep
  max”, “chat and history”, “share of the pack”).
- **length, 76.** Mostly a few letters over: isiNdebele words are long and the glossary’s own terms fill many labels.
  Worth a look on a screenshot are the tabs, chips and buttons. All of them (width, budget):
  - `coach.money.client.owedWhat`: 36.5 (body, 30.2)
  - `coach.money.client.paidRecently`: 27.5 (header, 24.6)
  - `coach.money.client.sellPack`: 13.4 (button, 13.1)
  - `coach.money.earnings.earned`: 10.4 (chip, 10.0)
  - `coach.money.earnings.fillFailed`: 40.9 (body, 40.6)
  - `coach.money.earnings.more`: 11.9 (button, 10.7)
  - `coach.money.earnings.moreFailed`: 33.5 (body, 31.2)
  - `coach.money.earnings.next`: 13.4 (button, 11.9)
  - `coach.money.earnings.packsSold`: 18.6 (row, 18.0)
  - `coach.money.earnings.refreshFailed`: 35.0 (body, 32.3)
  - `coach.money.earnings.setPrice.body`: 55.1 (body, 44.8)
  - `coach.money.item.label`: 24.6 (row, 21.4)
  - `coach.money.item.spoken`: 26.0 (row, 24.1)
  - `coach.money.markPaid.done`: 28.3 (row, 24.1)
  - `coach.money.method.eft`: 16.4 (chip, 14.5)
  - `coach.money.owed.markSpoken`: 17.9 (button, 11.9)
  - `coach.money.owed.refreshFailed`: 35.7 (body, 31.2)
  - `coach.money.pack.atLeast`: 43.2 (body, 40.6)
  - `coach.money.pay.paidLine`: 29.8 (body, 26.0)
  - `coach.money.prices.change.confirm`: 18.6 (button, 17.9)
  - `coach.money.prices.priced`: 23.8 (row, 21.4)
  - `coach.money.prices.usual`: 15.6 (header, 12.3)
  - `coach.money.priceSheet.usual`: 11.9 (chip, 10.0)
  - `coach.money.sell.sold`: 40.2 (body, 29.2)
  - `coach.money.sell.title`: 17.1 (header, 13.4)
  - `coach.money.undoFailed`: 28.3 (body, 26.0)
  - `coach.nutrition.plan.macroSum`: 81.8 (body, 81.2)
  - `coach.programs.equipment.band`: 11.2 (chip, 10.0)
  - `coach.programs.give.noClients.message`: 29.0 (body, 27.1)
  - `coach.programs.give.summary`: 31.2 (body, 29.2)
  - `coach.programs.program.later.message`: 96.7 (body, 87.5)
  - `coach.programs.program.slot.from.less`: 18.6 (button, 17.9)
  - `coach.programs.program.slot.from.more`: 19.3 (button, 17.9)
  - `coach.programs.program.slot.to.less`: 17.1 (button, 15.5)
  - `coach.programs.program.slot.to.more`: 17.9 (button, 15.5)
  - `coach.programs.program.slot.weeksOf`: 12.6 (body, 12.5)
  - `coach.programs.video.addSpoken`: 12.6 (button, 10.7)
  - `coach.programs.video.tip`: 49.1 (body, 39.6)
  - `coach.programs.weeksStepper.more`: 13.4 (button, 13.1)
  - `coach.programs.workout.addExercise`: 15.6 (button, 14.3)
  - `coach.records.archive.title`: 12.6 (header, 12.0)
  - `coach.records.booking.on`: 40.2 (body, 38.5)
  - `coach.records.booking.paused`: 71.4 (body, 63.5)
  - `coach.records.checkIns.showFewer`: 12.6 (button, 11.9)
  - `coach.records.checkIns.showMore`: 11.2 (button, 10.7)
  - `coach.records.doctorOk.title`: 13.4 (header, 12.3)
  - `coach.records.edit.save`: 15.6 (button, 14.3)
  - `coach.records.habits.rowSpoken`: 87.0 (row, 84.4)
  - `coach.records.healthForm.answeredNo`: 14.1 (header, 12.3)
  - `coach.records.healthForm.answeredYes`: 14.1 (header, 13.4)
  - `coach.records.healthForm.message`: 15.6 (button, 10.0)
  - `coach.records.healthForm.signed`: 29.8 (body, 26.0)
  - `coach.records.invite.addNew`: 23.8 (button, 22.6)
  - `coach.records.invite.leftOn`: 12.6 (header, 12.0)
  - `coach.records.invite.sent`: 14.1 (header, 12.3)
  - `coach.records.log.cardSpoken`: 48.4 (long, 41.7)
  - `coach.records.log.newBests`: 13.4 (header, 12.0)
  - `coach.records.log.newBestsCount`: 17.1 (chip, 11.2)
  - `coach.records.log.showFewer`: 12.6 (button, 11.9)
  - `coach.records.log.showMore`: 11.9 (button, 10.7)
  - `coach.records.next.title`: 14.1 (header, 13.4)
  - `coach.records.pack.usedUp`: 20.1 (row, 18.0)
  - `coach.records.photo.spoken`: 23.1 (row, 21.4)
  - `coach.records.plan.end.title`: 15.6 (header, 12.0)
  - `coach.records.plan.moveFailed`: 29.8 (body, 29.2)
  - `coach.records.plan.remove.message`: 23.1 (body, 19.8)
  - `coach.records.plan.renameFailed`: 34.2 (body, 31.2)
  - `coach.records.progress.bodyWeight`: 12.6 (header, 12.3)
  - `coach.records.progress.measureSpoken`: 33.5 (long, 29.2)
  - `coach.records.progress.noPose`: 14.9 (chip, 10.0)
  - `coach.records.progress.showFewer`: 12.6 (button, 11.9)
  - `coach.records.same.confirm`: 17.1 (button, 13.1)
  - `coach.records.sellPack`: 13.4 (button, 13.1)
  - `coach.records.since`: 18.6 (row, 18.0)
  - `coach.records.stat.weekSpoken`: 37.2 (row, 33.5)
  - `coach.records.waiting.count`: 28.3 (row, 26.8)

## For the glossary and style guide

- Terms used in several groups that the glossary lacks: search (“funa”), load (“layisha”), refresh (“vuselela”), move
  (“tjhidisa”), copy (“khopha”, “ikhophi”), currency (“umhlobo wemali”), stress (“isitresi”), undo (“buyisela”).
- “Undo” and “Restore” are both “buyisela”; a speaker may know a better word for “Undo”.

## For the conductor

- `i18n/groups.json` counts a repeated English text once (737 messages for g3); the check counts 909, every message.
- The worktree was not fresh: it held this package’s uncommitted draft. Another interrupted package may have the same.
