# tr-st-g4. Sesotho (`st`), group g4: report

Handover: 525c8b5a07e2a432a280973501ea34d33c46a848 on `worldwide-tr-st-g4`, from e29db85.

## 1. What changed

Eight new files, `i18n/tr/st/` `coach/settings.json`, `coach/social.json`, `coach/start.json`, `client/booking.json`,
`client/food.json`, `client/health.json`, `client/home.json` and `client/progress.json`: 846 keys (the group's 618
distinct English texts), all `by: "mt"`. `coach.start.plan.card.name` is `translate: false` and has no entry. No English
change, no other file. TRAINS.md has no bullet that names this package.

This is machine translation: no speaker, dictionary or corpus was consulted.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale st --group 4` | pass: 846 translated, 0 missing, 0 stale, 0 broken, 0 errors, 128 warnings | 2026-12-29 05:54 UTC, 4.4 s |
| `node i18n/tools/check.mjs --locale st` | pass: 0 errors, the same 128 warnings; 3,539 missing are the other groups' | 05:54 UTC, 4.7 s |

Run with the main checkout's `i18n/node_modules` linked in. No screen was looked at (step 5).

## 3. Choices for the reviewer

- "Couldn't be loaded": "ha e a buleha" (did not open), with the noun's concord; for open times "ha di a hlaha", as
  "bulehileng … buleha" would clash. "Didn't save": "ha e a bolokeha".
- Turn on and off: "bulela" and "tima"; a state is "e a sebetsa" or "e timilwe".
- "You cancelled", "{name} cancelled": the passive, "E khansetswe ke wena / ke {name}", since "o khansetse" is both
  "you" and "he or she" cancelled. The same for booked and marked.
- "Welcome": "O amohelehile". Greetings: "Hoseng ho hotle", "Thapama e ntle", "Mantsiboya a matle".
- Steps from the phone: "sync" is said as counting or reading, "bala" ("Ha e eso balwe", "E badilwe la ho qetela").
- "You" of a trainer who is not there yet: "Ha o se o fumane mokwetlisi", as "ha o na le" also means "you have no".
- Example texts: Bloemfontein for Cape Town, "Papa le moroho" for the dish, "Qala ka Matla" for the business name;
  Weet-Bix and Woolworths stay.
- Brand (of a food) is "Moetsi" (maker); "letshwao" is also a tick.
- Least sure, for a first read by a native speaker: "Mokgabo" (theme), "Palohare" (average), "matshwao a mmele"
  (biometrics), "Motho wa tshohanyetso" (emergency contact), "sebatli" (browser), "Bolou" (blue) beside "Botala ba
  jwang" (green), the slogan "Eketsa kwetliso. Fokotsa dipampiri.", "Stress" kept in English, and
  `client.progress.health.*`, which is health text.
- `client.progress.weight.chartRange` says "Dikgwedi 3" without its concord ("dikgwedi tse 3"), to stay within `max` 11.
- `client.booking.row.month` follows the CLDR short months except June, "Phj" (see 5).

## 4. Warnings left (128)

- **Length, 69** (width / budget): Sesotho runs longer, most are over by a few units; the largest are chips and
  headers for the screenshot review. `client.booking.book.booked` (35.0/32.3), `client.booking.book.moreFailed`
  (63.2/55.2), `client.booking.book.noTimes` (47.6/41.7), `client.booking.book.pageFailed` (43.2/41.7),
  `client.booking.book.timesFailed` (43.2/41.7), `client.booking.sheet.toChange` (46.9/43.7),
  `client.booking.status.scheduled` (10.4/10.0), `client.booking.waiting.withdrawFailed` (61.8/57.3),
  `client.food.diary.loadFailedHint` (41.7/37.5), `client.food.search.noRecent` (18.6/16.7),
  `client.food.search.recent` (14.1/13.4), `client.food.search.recentTitle` (14.1/13.4),
  `client.health.card.labelFailed` (64.7/61.5), `client.health.card.labelPhone` (48.4/47.9),
  `client.health.card.labelSetByYou` (24.6/24.0), `client.health.page.problem.save` (65.5/63.5),
  `client.home.email.copiedSpoken` (14.9/14.3), `client.home.frame.title.healthForm` (12.6/12.3),
  `client.home.frame.title.newPost` (14.1/12.0), `client.home.none.title` (23.1/22.8), `client.home.today.kcalSpoken`
  (28.3/25.0), `client.home.today.saved` (17.9/13.5), `client.home.today.tooOld.text` (40.2/39.6),
  `client.home.trainers.paused` (12.6/10.0), `client.home.withdraw.failed` (61.8/57.3),
  `client.progress.checkIn.energy.veryHigh` (11.2/10.0), `client.progress.checkIn.energy.veryLow` (10.4/10.0),
  `client.progress.checkIn.past` (16.4/15.6), `client.progress.checkIn.sent` (17.9/17.7),
  `client.progress.checkIn.sleep.great` (11.2/10.0), `client.progress.checkIn.sleep.veryPoor` (10.4/10.0),
  `client.progress.checkIn.start` (10.4/10.0), `client.progress.checkIn.stress.veryHigh` (11.2/10.0),
  `client.progress.checkIn.stress.veryLow` (10.4/10.0), `client.progress.habits.lastWeek` (17.9/12.0),
  `client.progress.habits.weekNone` (77.4/72.3), `client.progress.habits.weekSleep` (90.0/84.4),
  `client.progress.habits.weekSteps` (77.4/72.3), `client.progress.habits.weekWater` (83.3/80.4),
  `client.progress.health.loadFailed` (35.7/32.3), `client.progress.health.saveFailed` (54.3/53.1),
  `client.progress.photos.compareLabel` (10.4/10.0), `client.progress.photos.empty` (69.9/68.7),
  `client.progress.photos.older` (12.6/11.9), `client.progress.photos.sheetTitle` (12.6/12.3),
  `coach.settings.blocked.empty.message` (38.7/38.5), `coach.settings.privacy.clientsSee` (14.1/12.3),
  `coach.settings.profile.newClients.title` (15.6/12.3), `coach.settings.profile.photo.saved` (14.1/12.3),
  `coach.settings.profile.saved` (14.9/14.5), `coach.settings.profile.specialties.title` (21.6/20.1),
  `coach.settings.reminder.off` (27.5/27.1), `coach.settings.theme.dark` (11.2/10.0),
  `coach.settings.visibility.ghost.off` (21.6/15.6), `coach.settings.visibility.week.off` (40.9/39.6),
  `coach.settings.visibility.week.on` (43.2/33.3), `coach.social.media.tooLong` (47.6/44.8),
  `coach.social.reel.checkInternet` (41.7/37.5), `coach.social.stories.next` (13.4/11.9),
  `coach.start.plan.card.trial` (22.3/16.7), `coach.start.plan.earlyAccess` (46.9/43.7), `coach.start.plan.footnote`
  (37.9/34.4), `coach.start.plan.freeDaysLeft` (23.1/16.7), `coach.start.plan.pill.daysFree` (16.4/11.2),
  `coach.start.plan.pill.freeUntil` (14.1/12.3), `coach.start.setup.next` (40.2/39.6), `coach.start.welcome.headline`
  (26.0/25.7), `coach.start.welcome.startTrial` (31.2/31.0), `coach.start.welcome.tagline` (89.3/88.5).
- **Glossary, 45.** False alarms or a different sense: the product name Health Connect; labels that are `{@…}`
  references to groups not translated yet; food packaging, “in progress”, “your story” (a life story), leaving a list
  or a field empty; the verb where the glossary has the noun. `client.booking.book.missing` (booking),
  `client.booking.reminder.title` (train with), `client.booking.waiting.title` (booked), `client.food.add.scanDetail`
  (pack), `client.food.custom.badBarcode` (leave), `client.food.custom.badServing` (leave),
  `client.food.search.credit` (food), `client.health.card.connectNote` (connected),
  `client.health.card.getHealthConnect` (connected), `client.health.card.getHealthConnectNote` (connected),
  `client.health.card.refused` (Settings), `client.health.consent.read` (connected), `client.health.consent.stop`
  (Settings), `client.health.page.healthConnect` (connected), `client.health.page.missing` (connected),
  `client.health.page.open` (connected), `client.health.page.privacy` (Privacy Policy), `client.health.page.privacy`
  (Privacy), `client.health.page.problem.missing` (connected), `client.health.page.problem.permission` (connected),
  `client.health.page.problem.read` (connected), `client.health.page.statusOffNote` (connected),
  `client.health.page.trainers` (connected), `client.health.stop.message` (connected),
  `client.home.frame.title.notifications` (notification), `client.home.frame.title.privacy` (Privacy),
  `client.home.frame.title.settings` (Settings), `client.home.frame.title.units` (Units and formats),
  `client.home.health.text` (plan), `client.home.settings` (Settings), `client.home.today.going.label` (progress),
  `client.home.today.inProgress` (progress), `client.progress.health.intro` (train with),
  `client.progress.health.intro` (plan), `client.progress.weight.replaces` (log),
  `coach.settings.profile.bio.placeholder` (story), `coach.settings.profile.location.deniedWeb` (share),
  `coach.settings.rows.notifications` (notification), `coach.settings.rows.units.title` (Units and formats),
  `coach.settings.visibility.ghost.spoken` (leave), `coach.settings.visibility.ghost.subtitle` (leave),
  `coach.social.post.storyIntro` (Home), `coach.social.post.uploading` (done), `coach.start.save.notActive` (plan),
  `coach.start.save.notActive` (account).
- **Same as English, 12.** Only units, numbers and references. `client.food.custom.energyUnit`,
  `client.health.page.privacy`, `client.home.frame.title.units`, `client.home.today.water.add`,
  `client.home.today.water.goal`, `client.progress.habits.sleepChip`, `client.progress.habits.waterChange`,
  `client.progress.habits.waterValue`, `client.progress.measure.change`, `coach.settings.rows.units.subtitle`,
  `coach.settings.rows.units.title`, `coach.social.ago.days`.
- **Punctuation, 2.** The “›” of a settings path, as in English. `client.health.card.refused`,
  `client.health.consent.stop`.

## 5. For the conductor

- `i18n/data/cldr/st.json` abbreviates June as "Jan" (`months.format.abbr.m6`), which reads as January in every short
  date ("16 Jan" for 16 June). It is CLDR's own value; it needs an override outside this package. The full month names
  July "Phupu", September "Lwetse" and December "Tshitwe" also belong in the native review.
- The glossary or style guide could add: on/off ("bulela", "tima"), "couldn't be loaded" ("ha e a buleha"), password
  ("phasewete"), location ("sebaka"), notes ("dintlha"), "Try again" ("Leka hape"), so all six groups agree. Compare
  these across the groups at step 3.
- PLAN.md rule 12 says translation packages write no report; this file follows the package's brief.
