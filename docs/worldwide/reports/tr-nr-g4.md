# tr-nr-g4: group g4 in isiNdebele (`nr`)

Base e29db85. Branch `worldwide-tr-nr-g4`. Handover commit 496f815a053eff2112e470425b59dd39bcc96ac2.

## What changed

The eight files of the group, new, every key with `by: "mt"`: `i18n/tr/nr/coach/{settings,social,start}.json` and
`i18n/tr/nr/client/{booking,food,health,home,progress}.json`. 846 messages: all of the eight English files but
`coach.start.plan.card.name` (`translate: false`). Nothing else was touched; no English change.

The translation was made without a speaker, dictionary or corpus. The words under "For the native review" are the ones
to doubt first.

## Checks

| Command | Result | When |
|---|---|---|
| `node i18n/tools/check.mjs --locale nr --group 4` | pass: 846 translated, 0 missing, 0 stale, 0 broken, 0 errors, 155 warnings | 2026-12-29 06:36 UTC, 4 s |

## Hard choices

- Greeting on Home: “Lotjha, {name}” for morning, afternoon and evening alike. I had no greeting for each part of the
  day that I was sure of; the style guide gives only “Lotjha”.
- “Couldn’t load X” is “Akukakghoneki ukulayisha X.” (style guide). Where that ran over its length it is the shorter
  “X azikalayisheki.”, impersonal too.
- “Message {name}” on a button is “Umlayezo ku-{name}”, in a sentence “thumela umlayezo ku-{name}”.
- Dates that start with a weekday stand after a colon; `dayMonth` and `dayMonthShort` take “ngo-” (“sango-”, “yango-”
  as a possessive).
- “X of Y” is “X ku-Y” everywhere.
- Fingerprint is “ngomuno” (with a finger), face unlock “ngobuso”, “biometrics” “ngobuso namkha ngomuno”.
- Check-in answers agree with their question: the week and sleep “ku-”, energy (amandla) “ma-”, stress (isitresi) “si-”.
- `client.home.answer.time`: “that time” is “isikhathi osibawileko”, so the date only follows it; the branch for an
  unknown time adds nothing.
- Food examples: “Umratha nenyama” for the dish; Weet-Bix and Woolworths stay. City “Pitori”, business “Amandla Amatjha”.
- Slogan: “Bandula khulu. / Tlola kancani.” (train more, write less).

## For the native review

The colours (hlaza kwesibhakabhaka, hlaza satjani, hlaza kwelwandle for teal, phephuli, sarulana, i-orentji); “Itimu”,
“Inevi”, “Kuyazenzela” (Auto); “Khopha” (copy); “Vumelanisa” (sync); “Jamiselela” (replace); “Madanisa” (compare);
“Funa” (search); “i-avareji”; “isitresi”; the body parts ikhalo (waist), iinyonga (hips), ithanga (thigh), umkhono
(arm); “Awa” and “Iye” for No and Yes on the health form; “Ezepilo” (Health); “Entambama” (evening); “i-awunsi”.

## Warnings left (155), for the fixer

- **glossary, 101.** Three kinds, none a wrong term as far as I can see:
  - The term is there with its first vowel fused into a prefix, which the stem match does not see: “zombanduli”,
    “yokudla”, “yekhalenda”, “neenthombe zetuthuko”, “kweseshini”, “neenkulumo”; or as a verb form:
    “sizokususwa”, “iyasulwa”, “ovinjiweko”, “usangenile”.
  - The words are filled in by a `{@key}` reference from a group not merged yet (`shared.notify.label.*`,
    `format.app.page.title`, `legal.chrome.doc.privacy`, `errors.*`): expected to go at the merge.
  - The English word is not the term: “Health Connect” (16, “connected”), “In progress”, “pack” as packaging, “leave it
    empty”, “leave the Trainers list” (“phuma”), “your story” in a biography, “plan” as a verb.
- **same-as-english, 12.** Only symbols, numbers, units and references (`{change} ml`, “P {n} g”).
- **punctuation, 2.** The “›” of the Settings path in `client.health.card.refused` and `consent.stop`; the English has it.
- **length, 40.** Mostly one to four letters over. The ones worth a look on a screenshot are the chips and buttons
  `coach.start.plan.pill.daysFree`, `plan.pill.freeUntil`, `plan.card.trial`, `plan.freeDaysLeft`,
  `client.progress.checkIn.start` (the glossary’s own button text), `coach.start.setup.continue` and
  `client.home.today.going.continue` (“Ragela phambili”). All of them:
  - `client.booking.book.booked`: 35.0 (body, 32.3)
  - `client.booking.book.noTimes`: 49.8 (body, 41.7)
  - `client.booking.sheet.onPack`: 19.3 (row, 18.0)
  - `client.booking.sheet.toChange`: 52.1 (body, 43.7)
  - `client.food.custom.badBarcode`: 60.3 (body, 58.3)
  - `client.food.search.noRecent`: 17.1 (header, 16.7)
  - `client.home.answer.time`: 54.3 (body, 53.1)
  - `client.home.today.going.continue`: 11.2 (button, 10.0)
  - `client.home.today.tooOld.title`: 20.8 (row, 20.1)
  - `client.progress.checkIn.pastWins`: 12.6 (body, 8.9)
  - `client.progress.checkIn.sent`: 18.6 (body, 17.7)
  - `client.progress.checkIn.start`: 15.6 (button, 10.0)
  - `client.progress.checkIn.wins`: 19.3 (row, 18.7)
  - `client.progress.habits.addSteps`: 18.6 (row, 18.0)
  - `client.progress.habits.lastWeek`: 17.9 (header, 12.0)
  - `client.progress.habits.setSteps`: 11.2 (button, 10.7)
  - `client.progress.habits.weekSteps`: 75.1 (row, 72.3)
  - `client.progress.photos.add`: 20.8 (row, 20.1)
  - `client.progress.photos.sheetTitle`: 15.6 (header, 12.3)
  - `client.progress.weight.title`: 12.6 (header, 12.3)
  - `coach.settings.privacy.clientsSee`: 12.6 (header, 12.3)
  - `coach.settings.profile.newClients.title`: 14.1 (header, 12.3)
  - `coach.settings.profile.photo.change`: 14.9 (button, 14.3)
  - `coach.settings.profile.photo.saved`: 15.6 (chip, 12.3)
  - `coach.settings.profile.saved`: 16.4 (chip, 14.5)
  - `coach.settings.reminder.title`: 21.6 (header, 21.2)
  - `coach.settings.subscription.earlyAccess`: 21.6 (row, 18.0)
  - `coach.settings.visibility.ghost.off`: 19.3 (body, 15.6)
  - `coach.settings.visibility.week.off`: 40.2 (body, 39.6)
  - `coach.settings.visibility.week.on`: 42.4 (body, 33.3)
  - `coach.social.media.tooLong`: 45.4 (body, 44.8)
  - `coach.social.stories.next`: 13.4 (button, 11.9)
  - `coach.start.plan.card.trial`: 22.3 (chip, 16.7)
  - `coach.start.plan.ends.text`: 82.6 (body, 81.2)
  - `coach.start.plan.footnote`: 37.9 (body, 34.4)
  - `coach.start.plan.freeDaysLeft`: 22.3 (chip, 16.7)
  - `coach.start.plan.pill.daysFree`: 17.1 (chip, 11.2)
  - `coach.start.plan.pill.freeUntil`: 15.6 (chip, 12.3)
  - `coach.start.setup.continue`: 11.2 (button, 10.0)
  - `coach.start.setup.next`: 43.2 (body, 39.6)

## For the glossary and style guide

- A line for the time-of-day greetings, if a speaker gives them.
- Terms used in several groups that the glossary lacks: app (“i-app”), password (“iphasiwedi”), email (“i-imeyili”),
  search (“funa”), continue (“ragela phambili”), upload and load (“ukulayisha”), camera (“ikhamera”), “not now”
  (“ingasi nje”).
- The guide says to add no English words outside `same`; “i-app” is used here and is not in it.

## For the conductor

- `i18n/groups.json` says 618 messages for g4; the check counts 846, every message of the eight files.
