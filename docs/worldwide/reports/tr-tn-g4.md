# tr-tn-g4: Setswana, group g4

Branch `worldwide-tr-tn-g4`, from e29db85. Handover: 27fe94127c4bf9eb2a97798c6eaa0d089fedf457.

## 1. What changed

Eight new files, all `by: "mt"`: `i18n/tr/tn/coach/{settings,social,start}.json` and
`i18n/tr/tn/client/{booking,food,health,home,progress}.json`. 846 messages, which is every message of the group but
`coach.start.plan.card.name` (`translate: false`). The brief and `i18n/groups.json` say 618 messages; the eight
English files hold 847 keys, and all of them are done. No English, code, glossary or style guide changed; no English
change is asked for.

No Setswana speaker, dictionary or corpus was consulted.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale tn --group 4` | pass: 846 translated, 0 missing, 0 stale, 0 broken, 0 errors, 85 warnings | 5 s (29 December 2026, 05:51 UTC) |
| The same in a scratch copy with g1 and g2 of `tn` as pushed at that moment laid over it | pass: 0 errors, 80 warnings | 5 s |

The first draft had two `max` errors (`client.food.custom.barcodePlaceholder`,
`client.progress.weight.chartRange`) and 162 warnings; both errors are fixed, and rewording brought the warnings to 85.

## 3. Hard choices

- **Password: "phasewete".** It has no glossary entry. g1 (as pushed) writes "phasewete", g2 "khunololamoraba"; this
  group follows g1. One word should win across the language (section 5).
- **Themes** `coach.settings.theme`: "Navy" and "Light" are "Lefifi" and "Lesedi" (dark, light), which say what the choice
  does; "Auto" is "Ka boyone". The heading "Theme" is "Tebego ya app", so that it differs from "Colour" ("Mmala").
- **Colours**: Setswana has one word, "botala", for blue and green: "Botala jwa legodimo" (sky), "Botala jwa tlhaga"
  (grass), "Botala jwa lewatle" (sea) for teal. Worth a native look, with "Perepole" and "Pinki".
- **Fingerprint and face unlock**: "ka monwana", "ka sefatlhego" (with the finger, the face). "Biometrics" is "sefatlhego
  kgotsa monwana" (face or finger), as no plain word exists.
- **Greetings by time of day**: "Moso o montle", "Motshegare o montle", "Maitseboa a mantle". "Dumela" is more usual in
  speech but does not tell the parts of the day apart.
- **Check-in answers**: energy and stress use "Tlase thata, Tlase, Magareng, Godimo, Godimo thata"; sleep "Maswe thata,
  Maswe, Go siame, Sentle, Sentle thata"; the week "E thata, E seng sentle, E siame, E ntle, E ntle thata" (agreeing with
  "beke"). Stress is "Kgatelelo ya maikutlo", "Kgatelelo" where short.
- **Steps from the phone**: "sync" is "bala", which means both read and count: "Bala jaanong", "Ga di ise di balwe".
- **"Couldn't load X"** is "Ga re a kgona go laisa X"; where the connection sentence follows and room is short, "X ga e a
  laisiwa" (with the noun's concord).
- **"Waiting for X"** is the impersonal "Go letetswe X", as Voltrix is not the one waiting.
- **Meal names after "to"**: the name is a reference and cannot take a locative, so "Tsenya mo go Sefitlholo".
- **Examples**: Mahikeng for Cape Town (as g2), Seswaa for Chicken curry, "Maatla Fitness" for Strong Start; Weet-Bix and
  Woolworths stay.
- **Very short forms**: "sk." (sekao) for "e.g."; "lets. 1", "mal. 2" for "1d", "2d"; M for fat ("mafura").
  `weight.chartRange` drops the "di le" that a number normally takes ("Dikgwedi 3") to stay within `max` 11.
- **Coach more. Admin less.**: "Katisa thata. / Dipampiri gannye." (Train much, papers little).

## 4. Warnings left (85)

- **Go when g1, g5 and g6 land (16)**: a `{@key}` reference to a label not translated yet. Glossary:
  `client.health.card.refused`, `client.health.consent.stop`, `client.health.page.privacy` (2),
  `client.home.frame.title.{notifications,privacy,settings,units}`, `client.home.settings`,
  `coach.settings.rows.{notifications,units.title}`, `coach.social.post.storyIntro`; and `same-as-english` on the
  messages that are only a reference (`client.health.page.privacy`, `client.home.frame.title.units`,
  `coach.settings.rows.units.title`, `coach.settings.rows.units.subtitle`).
- **Not the glossary's sense**: "Connect" inside the name Health Connect (all 13 "connected" warnings on
  `client.health`); "progress" in "in progress" (`today.going.label`, `today.inProgress`); "plan" as a verb
  (`client.home.health.text`, `client.progress.health.intro`); "pack" as packaging (`client.food.add.scanDetail`,
  "paketeng" by the glossary's own note); "leave it empty" (`custom.badBarcode`, `custom.badServing`); "your story", a
  life story (`profile.bio.placeholder`); "plan" and "account" inside references to error texts
  (`coach.start.save.notActive`).
- **Term left out or in another form on purpose**: `book.moreFailed` ("dinako tse dingwe", the open times are on the
  screen); `reminder.title` ("Katiso le {name}", a session with); `waiting.title` ("Ga e a beelediwa", the verb's negative);
  `stories.next` ("Se se latelang", spoken on the story itself); `plan.ends.text` ("malatsi a gago a mahala" has a word
  between).
- **`same-as-english` on numbers and units**: `custom.energyUnit`, `today.water.{add,goal}`,
  `habits.{sleepChip,waterChange,waterValue}`, `measure.change`. Nothing to translate.
- **`punctuation`** on `card.refused` and `consent.stop`: "›" is the path arrow of the English, not a quotation mark.
- **`length` (32)**, with the width and the budget. Most are a glossary term or fixed sentence that is longer than the
  English; the week summaries (`week*`) are only spoken. To look at on the screens: `trainers.paused`, `pill.daysFree`,
  `pill.freeUntil`, `freeDaysLeft`, `habits.lastWeek`, `frame.title.healthForm`.
  - `client.booking.book.booked`: 37.2 (body 32.3)
  - `client.food.custom.basis`: 11.2 (chip 10.0)
  - `client.food.diary.loadFailedHint`: 40.2 (body 37.5)
  - `client.home.frame.title.healthForm`: 15.6 (header 12.3)
  - `client.home.frame.title.newPost`: 14.1 (header 12.0)
  - `client.home.today.saved`: 17.9 (body 13.5)
  - `client.home.today.unsaved.save`: 10.4 (button 10.0)
  - `client.home.trainers.paused`: 14.9 (chip 10.0)
  - `client.progress.habits.lastWeek`: 22.3 (header 12.0)
  - `client.progress.habits.weekNone`: 85.6 (row 72.3)
  - `client.progress.habits.weekSleep`: 93.7 (row 84.4)
  - `client.progress.habits.weekSteps`: 82.6 (row 72.3)
  - `client.progress.habits.weekWater`: 84.8 (row 80.4)
  - `client.progress.photos.sheetTitle`: 13.4 (header 12.3)
  - `coach.settings.help.contactSoon`: 92.3 (body 90.6)
  - `coach.settings.plan.trial`: 29.8 (row 29.5)
  - `coach.settings.privacy.clientsSee`: 12.6 (header 12.3)
  - `coach.settings.profile.newClients.title`: 13.4 (header 12.3)
  - `coach.settings.profile.saved`: 15.6 (chip 14.5)
  - `coach.settings.reminder.title`: 21.6 (header 21.2)
  - `coach.settings.rows.booking.title`: 19.3 (row 18.7)
  - `coach.settings.visibility.ghost.note`: 49.8 (body 49.0)
  - `coach.settings.visibility.ghost.off`: 23.8 (body 15.6)
  - `coach.settings.visibility.ghost.on`: 49.8 (body 49.0)
  - `coach.settings.visibility.week.on`: 38.7 (body 33.3)
  - `coach.social.reel.checkInternet`: 40.2 (body 37.5)
  - `coach.start.plan.freeDaysLeft`: 20.8 (chip 16.7)
  - `coach.start.plan.pill.daysFree`: 16.4 (chip 11.2)
  - `coach.start.plan.pill.earlyAccess`: 14.1 (chip 13.4)
  - `coach.start.plan.pill.freeUntil`: 14.9 (chip 12.3)
  - `coach.start.setup.title`: 12.6 (header 12.0)
  - `coach.start.updatePending.title`: 14.9 (header 13.4)

With g1 laid over, `client.food.add.title` and `client.food.addTo` (a button) also go over their length budget, because
"Dijo tsa motshegare" and "Dijo tsa maitseboa" are long.

## 5. For the conductor

- Glossary `tn`: add "password" (phasewete here and in g1, khunololamoraba in g2), "theme", "location" (lefelo) and
  "average" (palogare). g5 has the client's own Appearance page: its theme and colour words should match section 3's.
- Glossary `same`: "kcal", "kJ", "ml", "oz", "cm", "in" and "h" would clear the unit warnings.
- Checker, for every language: the glossary check could skip the name "Health Connect", and the quotation-mark check a
  "›" that the English has too.
- "Not now": g1 has "Moragonyana", g2 "E seng jaanong"; this group uses g1's.
- `i18n/groups.json` gives g4 618 messages where its files have 847 keys; the other groups' counts may be off too.
- The first two commits (9f90cae, 2fbb1f5) carry the trailer the brief gave; the later ones carry the attribution this
  session's own settings require, so the two differ. Pushed history was not rewritten.
