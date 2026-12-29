# tr-zu-g4: isiZulu, translate group g4

Base e29db85. Handover commit: d758d21f0e67ebecb46764b35a3493e52df2dc40
(after the fix round; 03c92a2423a88447ff6e1a44642bad4ebe0ad570 was the reviewed one). Branch `worldwide-tr-zu-g4`.

## What changed

Eight new files under `i18n/tr/zu/`: `coach/settings.json`, `coach/social.json`, `coach/start.json`,
`client/booking.json`, `client/food.json`, `client/health.json`, `client/home.json`, `client/progress.json`. Every
message that is translated has an entry with `by: "mt"`: 846. The files hold 847 messages; `coach.start.plan.card.name`
is `translate: false` and has no entry. (`i18n/groups.json` and the brief say 618 for g4; the tool counts 846.)
No English, code, glossary or style guide was changed.

## Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale zu --group 4` | pass: 846 translated, 0 missing, 0 stale, 0 broken, 0 errors, 175 warnings | 2026-12-29 05:16 UTC, a few seconds |
| the same, after the fix round | pass: 846 translated, 0 missing, 0 stale, 0 broken, 0 errors, 175 warnings | 2026-12-29 05:21 UTC, 3.9 s |

A machine translation: nobody who speaks isiZulu has read it. The reviewer (step 3) and native review should look first at
the choices below.

## Fix round

- `client.booking.book.zone` (blocking, confirmed): “sase-{city}” doubled the prefix, because the CLDR isiZulu city names
  already carry one (“i-Johannesburg”, “iMaputo”). Both branches now read “Izikhathi zihambisana nesikhathi sendawo lapho …
  eqeqesha khona ({city}).”: the city stands in brackets at the end, next to the place it names, with no prefix. No other
  message of the group takes a city from CLDR. The new text is longer (60.3 of 47.9); it is a notice that wraps.

## Hard choices

- **App**: neither the glossary nor the guide has a word for “app”. Used “i-app” (ku-app, ye-app), because “uhlelo”
  is a training program here.
- **Greeting on Home**: “Good morning / afternoon / evening” is “Sawubona” in all three branches; isiZulu greets the same
  way all day.
- **Theme and colours**: themes agree with “itimu” (Enevi, Ekhanyayo, Ezenzakalelayo); colours take oku- (Okubomvu).
  Teal is “Okuluhlaza solwandle” (sea green), the least certain of them.
- **“You cancelled” / “{name} cancelled”**: “Ikhanselwe nguwe” / “Ikhanselwe ngu-{name}”, because “Ukhansele” reads as
  both “you” and “he or she cancelled”.
- **Dates inside sentences**: `medium` and `weekdayDayMonth` follow a colon (“…iseshini yakho: {date}, ngo-{time}”), as the
  guide says, so several sentences are reordered.
- **Labels quoted after a preposition**: ku-“…” (as the glossary does for Home), also for the meals: “Engeza ku-“…””.
- **Counts of one**: isiZulu’s `one` also covers 0, so `one` shows the number; where English says it without a number
  (`book.noTimesTitle`, `cancelled.notice`) an extra `=1` branch does so. `forgot.codeSent` drops English’s `=8` branch,
  which only chooses “an”.
- **Short forms**: the password hint is “Izinhlamvu ezingu-8+” (the full “at least” does not fit `max` 26); the step chip is
  “Isinyathelo 1/2”; `today.unsaved.save` is “Londoloza” and `page.syncNow` “Vumelanisa”, both without “now”.
- **Shorter than the English**: `stories.noLikes` and `photos.none` leave out “yet”; `plan.card.trial` leaves out
  “free” (the label above it says it); `plan.freeDaysLeft` is “Izinsuku zamahhala: #”, without “left”.
- **Early access**: the glossary’s “Ukusebenzisa kusenesikhathi” is the row; chips use its short form “Kusenesikhathi”.
- **Waist and hips**: “Ukhalo” and “Amanqulu”, kept apart from “izinqe” (glutes). Photo from behind: “Ngemuva”, not the
  button “Emuva”.
- **Headline** of the coach app: “Qeqesha kakhulu. / Amaphepha ambalwa.” (coach more, few papers).
- **P, C, F** in the nutrition plan’s figures stay: iphrotheni, ama-carbs, amafutha.
- **Examples**: eThekwini, Amandla Fitness, ikhari yenkukhu; Weet-Bix and Woolworths stay.
- Two sentences lose a no-break space of the English (`signUp.haveAccount.link`, `signUp.checkEmail.confirmed.link`):
  “Ngena” is one word.

## Warnings left, for the fixer

90 `glossary`: the term is there with a prefix or concord the stem match does not know (nomqeqeshi, kwentuthuko,
“le seshini”), or it is quoted by a reference another group translates, or the English word has another sense (“Health
Connect” read as “connect”, a product’s “pack”, “plan” and “story” as ordinary words, “in progress”).

- `client.booking.book.pageFailed`: trainer
- `client.booking.book.timesFailed`: trainer
- `client.booking.sheet.cancelledAlready`: session
- `client.booking.sheet.cancelTitle`: session
- `client.booking.waiting.settled`: request
- `client.booking.waiting.withdrawTitle`: request
- `client.food.add.scanDetail`: pack
- `client.food.custom.unknownBarcode`: barcode
- `client.food.diary.loadFailed`: food
- `client.food.diary.refreshFailed`: food
- `client.food.search.credit`: food
- `client.food.search.noRecent`: food
- `client.health.card.connectNote`: connected, steps
- `client.health.card.getHealthConnect`: connected
- `client.health.card.getHealthConnectNote`: connected
- `client.health.card.refused`: Settings
- `client.health.consent.read`: connected, steps
- `client.health.consent.stop`: Settings
- `client.health.page.healthConnect`: connected
- `client.health.page.missing`: connected
- `client.health.page.open`: connected
- `client.health.page.privacy`: Privacy Policy, Privacy
- `client.health.page.problem.missing`: connected
- `client.health.page.problem.permission`: connected
- `client.health.page.problem.read`: connected
- `client.health.page.statusOffNote`: connected
- `client.health.page.trainers`: connected, steps
- `client.health.stop.message`: connected
- `client.home.frame.title.calendarLink`: calendar
- `client.home.frame.title.notifications`: notification
- `client.home.frame.title.photos`: progress
- `client.home.frame.title.privacy`: Privacy
- `client.home.frame.title.settings`: Settings
- `client.home.frame.title.units`: Units and formats
- `client.home.health.text`: plan
- `client.home.inviteCode`: invite
- `client.home.settings`: Settings
- `client.home.today.discard.body`: remove
- `client.home.today.going.label`: progress
- `client.home.today.inProgress`: progress
- `client.home.trainerAccount.email`: client
- `client.home.trainerAccount.label`: trainer
- `client.home.trainerAccount.text`: calendar
- `client.home.trainerAccount.title`: trainer
- `client.progress.health.intro`: trainer, plan, remove
- `client.progress.photos.addFirst`: progress
- `client.progress.photos.deleteBody`: delete
- `client.progress.photos.full`: progress
- `client.progress.weight.removeBody`: remove
- `coach.settings.account.note`: Settings
- `coach.settings.blocked.empty.title`: block
- `coach.settings.blocked.loadFailed`: block
- `coach.settings.delete.ask.message`: exercise, progress, progress photos, profile
- `coach.settings.delete.deleting`: delete
- `coach.settings.delete.owner`: remove
- `coach.settings.privacy.all`: booked
- `coach.settings.profile.bio.placeholder`: story
- `coach.settings.reminder.blockedWeb`: block
- `coach.settings.reminder.off`: session
- `coach.settings.reminder.on`: session
- `coach.settings.reminder.onWeb`: session
- `coach.settings.reminder.title`: session
- `coach.settings.rows.calendar.subtitle`: calendar
- `coach.settings.rows.calendar.title`: calendar
- `coach.settings.rows.notifications`: notification
- `coach.settings.rows.units.title`: Units and formats
- `coach.settings.visibility.ghost.spoken`: leave
- `coach.settings.visibility.ghost.subtitle`: leave
- `coach.social.post.storyIntro`: Home
- `coach.social.post.uploading`: done
- `coach.social.stories.likesSpokenUnknown`: likes
- `coach.social.stories.unlike`: story
- `coach.start.plan.benefits.bookings`: calendar
- `coach.start.plan.benefits.programs`: exercise, exercise library
- `coach.start.plan.headline.trial`: free trial
- `coach.start.save.notActive`: plan, account
- `coach.start.updatePending.intro`: waiting
- `coach.start.welcome.clients.text`: progress
- `coach.start.wrongApp.title`: client

71 `length` (width of budget). Look at the chips and buttons first; the rest wraps:

- `client.booking.book.booked`: 36.5 of 32.3
- `client.booking.book.moreFailed`: 57.3 of 55.2
- `client.booking.book.noTimes`: 49.8 of 41.7
- `client.booking.book.pageFailed`: 47.6 of 41.7
- `client.booking.book.timesFailed`: 47.6 of 41.7
- `client.booking.book.zone`: 60.3 of 47.9
- `client.booking.sheet.toChange`: 48.4 of 43.7
- `client.food.custom.badMacros`: 64.0 of 56.2
- `client.food.custom.basis`: 11.2 of 10.0
- `client.food.diary.refreshFailed`: 35.7 of 34.4
- `client.health.card.labelFailed`: 73.7 of 61.5
- `client.health.card.labelFailedNever`: 48.4 of 38.5
- `client.health.card.labelNotSynced`: 30.5 of 28.1
- `client.health.card.labelPhone`: 52.1 of 47.9
- `client.health.card.labelSetByYou`: 28.3 of 24.0
- `client.home.answer.time`: 55.8 of 53.1
- `client.home.email.copiedSpoken`: 14.9 of 14.3
- `client.home.today.kcalSpoken`: 26.8 of 25.0
- `client.home.today.saved`: 15.6 of 13.5
- `client.home.today.workoutsFailed`: 32.7 of 32.3
- `client.progress.checkIn.ask`: 22.3 of 21.9
- `client.progress.checkIn.energy.veryHigh`: 11.9 of 10.0
- `client.progress.checkIn.energy.veryLow`: 11.2 of 10.0
- `client.progress.checkIn.pastWins`: 11.9 of 8.9
- `client.progress.checkIn.sent`: 19.3 of 17.7
- `client.progress.checkIn.start`: 15.6 of 10.0
- `client.progress.checkIn.stress.veryHigh`: 11.9 of 10.0
- `client.progress.checkIn.stress.veryLow`: 11.2 of 10.0
- `client.progress.checkIn.wins`: 19.3 of 18.7
- `client.progress.habits.addSteps`: 19.3 of 18.0
- `client.progress.habits.lastWeek`: 18.6 of 12.0
- `client.progress.habits.setSteps`: 11.9 of 10.7
- `client.progress.habits.stepsRange`: 29.0 of 27.1
- `client.progress.habits.weekNone`: 83.3 of 72.3
- `client.progress.habits.weekSleep`: 98.2 of 84.4
- `client.progress.habits.weekSteps`: 92.3 of 72.3
- `client.progress.habits.weekWater`: 87.8 of 80.4
- `client.progress.health.loadFailed`: 35.0 of 32.3
- `client.progress.photos.add`: 22.3 of 20.1
- `client.progress.photos.none`: 23.1 of 20.8
- `client.progress.photos.sheetTitle`: 14.1 of 12.3
- `client.progress.weight.empty`: 61.0 of 50.0
- `client.progress.weight.title`: 12.6 of 12.3
- `coach.settings.password.short`: 29.8 of 26.0
- `coach.settings.plan.trial`: 33.5 of 29.5
- `coach.settings.privacy.clientsSee`: 12.6 of 12.3
- `coach.settings.profile.newClients.title`: 13.4 of 12.3
- `coach.settings.profile.save`: 15.6 of 14.3
- `coach.settings.profile.saved`: 17.9 of 14.5
- `coach.settings.rows.appearance.subtitle`: 30.5 of 29.5
- `coach.settings.subscription.earlyAccess`: 20.1 of 18.0
- `coach.settings.theme.note`: 26.8 of 25.0
- `coach.settings.theme.system`: 10.4 of 10.0
- `coach.settings.visibility.ghost.off`: 17.9 of 15.6
- `coach.social.media.tooBig`: 86.3 of 81.2
- `coach.social.media.tooLong`: 49.8 of 44.8
- `coach.social.post.shareFailed`: 32.7 of 30.2
- `coach.social.reels.loadFailed`: 25.3 of 20.8
- `coach.social.stories.likes`: 10.4 of 10.0
- `coach.social.stories.loadFailed`: 26.0 of 22.9
- `coach.social.stories.next`: 13.4 of 11.9
- `coach.start.auth.password.short`: 29.8 of 26.0
- `coach.start.plan.card.trial`: 20.8 of 16.7
- `coach.start.plan.ends.text`: 83.3 of 81.2
- `coach.start.plan.footnote`: 38.7 of 34.4
- `coach.start.plan.intro.trial`: 29.8 of 29.2
- `coach.start.plan.pill.daysFree`: 17.9 of 11.2
- `coach.start.plan.pill.freeUntil`: 16.4 of 12.3
- `coach.start.setup.next`: 47.6 of 39.6
- `coach.start.welcome.headline`: 26.0 of 25.7
- `coach.start.welcome.startTrial`: 32.0 of 31.0

12 `same-as-english`: only units, references or symbols:

- `client.food.custom.energyUnit`
- `client.food.plan.figure`
- `client.health.page.privacy`
- `client.home.frame.title.units`
- `client.home.today.water.add`
- `client.home.today.water.goal`
- `client.progress.habits.sleepChip`
- `client.progress.habits.waterChange`
- `client.progress.habits.waterValue`
- `client.progress.measure.change`
- `coach.settings.rows.units.subtitle`
- `coach.settings.rows.units.title`

2 `punctuation`: the “›” of a Settings path, as in the English:

- `client.health.card.refused`
- `client.health.consent.stop`

## For the conductor

- Glossary: add “app” (i-app, ku-app, ye-app, ama-app) so that all six groups agree. Also used here and in no glossary
  entry: iphasiwedi, i-imeyili, inothi/amanothi, Ukubukeka (Appearance), Usizo (Help), ibhayomethrikhi, ibhrawuza,
  vumelanisa (sync), Ingcindezi (Stress), Maphakathi (Avg).
- Glossary forms that would clear many warnings: “seshini” (le seshini, ngale seshini), “sicelo” (lesi sicelo),
  “omqeqeshi”/“baqeqeshi”, “zinyathelo”, “bhakhodi”, “khalenda”, “ntuthuko”.
- CLDR’s isiZulu “{0} days ago” ends with a full stop (“ezinsukwini ezingu-2 ezedlule.”), which shows inside
  sentences and rows that use `{when, relative}` (`client.home.waiting.row`, `client.health.card.fromPhone`); it is in
  `i18n/data/cldr/zu.json`, not in this package.
- `client.start` and `client.settings` (g5) repeat texts of this group (the password, email, lock and profile lines): the
  memory step fills only what is missing, so compare the two after the merge.

English changes: none.
