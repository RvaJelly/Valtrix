# tr-ss-g4: siSwati, group 4

Handover: 901533b8b7d28c40cbb84377fe9596ee80c2fd27 (branch `worldwide-tr-ss-g4`, base e29db85).

## What changed

Eight new files, every message `by: "mt"`: `i18n/tr/ss/coach/{settings,social,start}.json` and
`i18n/tr/ss/client/{booking,food,health,home,progress}.json`. Nothing else is touched; no English change.

`groups.json` says 618 messages because it counts an English text repeated across the catalogues once (README); the
eight files hold 847 keys, and all 846 translatable ones are translated. `coach.start.plan.card.name` is `translate: false` and is left out.

## Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale ss --group 4` | pass: 846 translated, 0 missing, 0 stale, 0 broken, 0 errors, 143 warnings | 4 s |

No speaker, dictionary or corpus was consulted. The language needs the native review.

## Hard choices (for the reviewer)

- Greetings: siSwati has no everyday greeting for each part of the day, so morning, afternoon and evening all say
  "Sawubona, {name}".
- Dates stand after a colon (style guide): "Mahhala kuze kube: 30 Lweti", "Bhukha: … · …".
- "You cancelled" is "Ikhanselwe nguwe" (cancelled by you): "Ukhansele" is also "he or she cancelled".
- Labels quoted with a prefix take quotes: "ku-“{@…}”". The meals of the food diary are written the same way.
- Health Connect: "sync" is "landza" (fetch), "Atikalandvwa" (not fetched yet); "fundza" is "read".
- Colours: blue "Luhlata sasibhakabhaka", green "Luhlata satjani", teal "Luhlata salwandle" (made on the same
  pattern), navy, purple and pink are loans (Inevi, Phephuli, Phinki). "Ithimu" (theme) and "Itentekela" (Auto).
- Check-in scales: Kumatima, Hhayi kahle, Kulungile, Kahle, Kamnandzi; Phansi kakhulu to Etulu kakhulu; "some"
  stress is "Ikhona". Stress is "Ingcindzetelo".
- "Average" is the loan "i-avareji"; "silinganiso" is a body measurement here.
- Biometrics is "luphawu lwemtimba" (a mark of the body); fingerprint and face unlock are "Vula ngemunwe", "Vula ngebuso".
- "Step 1 of 2" is "Sigaba 1 ku-2", because "sinyatselo" is a walked step.
- `coach.social.ago.days` ("2d") is "1 lil" (lilanga) and "2 mal" (emalanga): an abbreviation made for this
  chip. A native reader should say what is usual.
- Examples: Mbombela (city), "Cala Ngemandla" (business name), "Inyama yenkhukhu" (dish); Woolworths and Weet-Bix kept.
- `health.inEnglish` names the native speaker as "umuntfu lokhuluma siSwati njengelulwimi lwakhe lwekutalwa".

Shared words (libito, vuselela, i-app, nyalo nje, Kubukeka) follow the pushed drafts of tr-ss-g1 and tr-ss-g2.

## Warnings left (143), for the fixer

- Glossary, 96: nearly all are the right term behind a prefix the stem match does not see (weseshini, kumceceshi,
  lebhakhodi, yentfutfuko, isuswa/isulwa passives), "Health Connect" read as the term "connected", references to labels
  of other groups that are not translated yet, or another sense of the English word (a product's pack, "leave it
  empty", "plan" as a verb, "in progress"). Wording that departs from the term on purpose: the toasts and buttons
  "Londvolota", "Ilondvolotiwe" (what is saved is on the screen), `welcome.kicker` "Yebaceceshi" (the glossary says so
  inside the apps), "bhalela" (write to) for "message" in two booking sentences, "Bhala umbiko" for the
  Check in button, "phuma" for leaving a list.
- Same as English, 12: messages of arguments, units and references only.
- Punctuation, 2: the path sign › of the English, read as a quotation mark.
- Length, 33:

  - `client.booking.book.booked`: 37.2 of 32.3 (body)
  - `client.home.email.copiedSpoken`: 14.9 of 14.3 (button)
  - `client.home.frame.title.healthForm`: 12.6 of 12.3 (header)
  - `client.home.today.saved`: 15.6 of 13.5 (body)
  - `client.progress.checkIn.energy.veryLow`: 10.4 of 10.0 (chip)
  - `client.progress.checkIn.pastWins`: 12.6 of 8.9 (body)
  - `client.progress.checkIn.sent`: 20.1 of 17.7 (body)
  - `client.progress.checkIn.stress.veryLow`: 10.4 of 10.0 (chip)
  - `client.progress.checkIn.title`: 17.1 of 14.5 (header)
  - `client.progress.checkIn.week`: 12.6 of 12.0 (header)
  - `client.progress.habits.addSteps`: 20.1 of 18.0 (row)
  - `client.progress.habits.lastWeek`: 18.6 of 12.0 (header)
  - `client.progress.habits.setSteps`: 11.9 of 10.7 (button)
  - `client.progress.habits.weekNone`: 77.4 of 72.3 (row)
  - `client.progress.habits.weekSleep`: 91.5 of 84.4 (row)
  - `client.progress.habits.weekSteps`: 86.3 of 72.3 (row)
  - `client.progress.habits.weekWater`: 83.3 of 80.4 (row)
  - `client.progress.photos.sheetTitle`: 12.6 of 12.3 (header)
  - `client.progress.weight.title`: 12.6 of 12.3 (header)
  - `coach.settings.privacy.clientsSee`: 13.4 of 12.3 (header)
  - `coach.settings.profile.newClients.title`: 14.9 of 12.3 (header)
  - `coach.settings.saved`: 10.4 of 10.0 (chip)
  - `coach.settings.subscription.earlyAccess`: 19.3 of 18.0 (row)
  - `coach.settings.visibility.ghost.off`: 17.9 of 15.6 (body)
  - `coach.settings.visibility.week.on`: 41.7 of 33.3 (body)
  - `coach.social.stories.next`: 14.9 of 11.9 (button)
  - `coach.start.plan.card.trial`: 19.3 of 16.7 (chip)
  - `coach.start.plan.footnote`: 40.2 of 34.4 (body)
  - `coach.start.plan.freeDaysLeft`: 23.1 of 16.7 (chip)
  - `coach.start.plan.notice.ended`: 71.4 of 69.8 (body)
  - `coach.start.plan.pill.daysFree`: 17.1 of 11.2 (chip)
  - `coach.start.plan.pill.freeUntil`: 14.1 of 12.3 (chip)
  - `coach.start.welcome.headline`: 26.0 of 25.7 (header)

  The ones to look at on a screen first: `plan.pill.daysFree`, `plan.pill.freeUntil`, `plan.freeDaysLeft` and
  `plan.card.trial` (chips), `habits.lastWeek` and `checkIn.title` (headers), `habits.setSteps` (button).

## For the conductor

- Glossary or style guide, for a later pass: add screen "sikrini", button "inkinobho", password "iphasiwedi", photo
  "sitfombe", name "libito", update "vuselela", app "i-app", average "i-avareji", the meal and colour names, and the short form
  for "days ago". The style guide's rule 3 ("add no others") does not list "i-app", which three groups now use.
- `client.home.greeting` has one text for its three parts of the day (above).
