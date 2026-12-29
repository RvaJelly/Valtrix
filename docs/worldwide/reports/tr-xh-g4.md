# tr-xh-g4: isiXhosa, group g4

Handover: `7029028f9ad12a3bf2363052813f179986368d31` on `worldwide-tr-xh-g4`, from the train base e29db85.

## What changed

Eight new files in `i18n/tr/xh/`: `coach/settings.json`, `social.json`, `start.json`; `client/booking.json`,
`food.json`, `health.json`, `home.json`, `progress.json`. 846 messages, all `by: "mt"`: every message of the group
except `coach.start.plan.card.name`, which is `translate: false`. (The eight English files hold 847 messages;
`groups.json` and the brief say 618.) No English change, no code, no other file.

## Check

| Command | Result | When, time |
|---|---|---|
| `node i18n/tools/check.mjs --locale xh --group 4` | xh g4: 846 translated, 0 missing, 0 stale, 0 broken; 0 errors, 213 warnings (exit 0) | 2026-12-29 05:16 UTC, 4 s |

## Hard choices, for the reviewer

No speaker, dictionary or corpus was consulted: these words are the translator's own judgement.

- **On and off** are "vula" and "vala" (ivuliwe, ivaliwe), because "cima" is this app's Delete: "cima izaziso" would read
  as deleting the notifications.
- **App, browser, version, sync.** "i-app", "ibrawuza", "inguqulelo", and "hlaziya" for reading the steps again.
- **Theme** is "umxholo"; Navy, Light and Auto are "Omnyama", "Okhanyayo" and "Ngokwawo". "Omnyama" says dark, not navy
  blue: the full phrase does not fit three choices on a row.
- **Colours.** Blue is the loan "Blowu" and green "Luhlaza" (the word covers both); teal is "Blowu eluhlaza".
- **Greetings:** "Intsasa emnandi", "Imva kwemini emnandi", "Urhatya olumnandi", to keep three parts of the day; "Molo" is
  the everyday word for all of them.
- **Dates** follow a colon ("ukhansele iseshoni yakho: Okt 9, Hla, ngo-10:00"), as the style guide asks; `dayMonth` and
  `dayMonthShort` take "ngo-".
- **"X of Y"** is "X kwi-Y"; "Step 1 of 2" is "Inyathelo 1/2" for its chip.
- **Labels named by reference** take "ku-“…”" ("Yongeza ku-“…”" for the meals), since the label's own prefix cannot
  change; for a person with no name a colon is used ("Vulela: Ilungu le-Voltrix").
- **Check-in answers** agree with their question: the week "Intle", sleep "Kuhle". Energy and stress share the bare
  "Phantsi", "Phakathi", "Phezulu". "Overall" is "Iveki".
- **Short forms:** protein, carbs and fat are P, C and A (amafutha); "e.g." is "umz.". "2d" stays "2d", beside the
  minutes and hours that come from the format pack.
- **Pack as packaging** is "ipakethe", apart from "iphakheji".
- **Trial chip** `coach.start.plan.card.trial` drops "free" ("Ulingo: iintsuku eziyi-14") for room; the button and the
  footnote on the same page say "simahla".
- **Examples:** iKapa, "Qina Fitness" and "Umngqusho"; Weet-Bix and Woolworths stay.
- **Headline:** "Qeqesha kakhulu. / Bhala kancinci." (coach a lot, write little).
- **Hips** are "iinyonga" and waist "isinqe": worth a first look, as speakers differ on where "isinqe" sits.
- `client.progress.health.inEnglish` names isiXhosa and calls the native speaker "umntu olwimi lwakhe lweenkobe
  lusisiXhosa".

## Warnings left for the fixer

- **Glossary.** Most are inflections or concords that the stem match does not see (iiseshoni, umqeqeshi in "omqeqeshi",
  ayicinywanga, zibhaliwe, imithambo in "nemithambo"). Others come from `{@…}` references to labels of g1, g5 and g6 not
  translated in this branch, or from English words used in another sense ("in progress", "to plan", "leave it empty",
  "leave the list", "pack" as packaging). Each "connected" warning in `client/health.json` is the name Health Connect,
  or the word in another form.
- **Punctuation (2).** `client.health.card.refused` and `consent.stop`: the "›" of the path, which the English has too.
- **Same as English.** Units, figures, and references not translated yet.
- **Length.** Most are `body` texts a little over, from the style guide's fixed sentences. The ones with little room, to
  look at on screen first: `coach.start.plan.freeDaysLeft`, `plan.pill.daysFree`, `plan.pill.freeUntil`, the four "very
  low" and "very high" chips, `client.progress.habits.lastWeek`.

The full list, from the run above:

```
[length] client.booking.book.booked: 32.7, body budget 32.3
[length] client.booking.book.moreFailed: 64.0, body budget 55.2
[glossary] client.booking.book.notePlaceholder: "session"
[length] client.booking.book.noTimes: 53.6, body budget 41.7
[length] client.booking.book.pageFailed: 46.1, body budget 41.7
[glossary] client.booking.book.pageFailed: "trainer"
[length] client.booking.book.requested: 47.6, body budget 45.8
[length] client.booking.book.timesFailed: 46.1, body budget 41.7
[glossary] client.booking.book.timesFailed: "trainer"
[length] client.booking.book.zone: 50.6, body budget 47.9
[length] client.booking.reminder.body: 34.2, body budget 32.3
[length] client.booking.sheet.cancelFailed: 58.0, body budget 55.2
[glossary] client.booking.sheet.cancelledAlready: "session"
[glossary] client.booking.sheet.cancelTitle: "session"
[length] client.booking.sheet.toChange: 51.3, body budget 43.7
[glossary] client.booking.waiting.settled: "request"
[glossary] client.booking.waiting.withdrawTitle: "request"
[glossary] client.food.add.scanDetail: "pack"
[length] client.food.custom.badBarcode: 61.8, body budget 58.3
[glossary] client.food.custom.badBarcode: "leave"
[glossary] client.food.custom.badServing: "serving"
[glossary] client.food.custom.barcodePlaceholder: "barcode"
[length] client.food.custom.basis: 10.4, chip budget 10.0
[same-as-english] client.food.custom.energyUnit
[glossary] client.food.custom.noName: "food"
[length] client.food.custom.saveFailed: 66.2, body budget 63.5
[glossary] client.food.custom.tooMuch: "calories"
[glossary] client.food.custom.unknownBarcode: "barcode"
[glossary] client.food.custom.wayTooMuch: "calories"
[glossary] client.food.diary.loadFailed: "food"
[length] client.food.diary.loadFailedHint: 37.9, body budget 37.5
[length] client.food.diary.refreshFailed: 35.0, body budget 34.4
[glossary] client.food.diary.refreshFailed: "food"
[length] client.food.diary.targetsFailed: 43.9, body budget 39.6
[glossary] client.food.search.credit: "food"
[length] client.food.search.noRecent: 18.6, header budget 16.7
[glossary] client.food.search.noRecent: "food"
[length] client.food.search.recent: 14.1, header budget 13.4
[length] client.food.search.recentFailed: 38.7, body budget 38.5
[length] client.food.search.recentTitle: 14.1, header budget 13.4
[length] client.health.card.connectNote: 49.8, body budget 49.0
[glossary] client.health.card.connectNote: "connected"
[glossary] client.health.card.getHealthConnect: "connected"
[glossary] client.health.card.getHealthConnectNote: "connected"
[length] client.health.card.labelFailed: 69.2, body budget 61.5
[length] client.health.card.labelFailedNever: 43.9, body budget 38.5
[glossary] client.health.card.refused: "Settings"
[punctuation] client.health.card.refused: quotation marks ›
[glossary] client.health.consent.read: "connected"
[glossary] client.health.consent.stop: "Settings"
[punctuation] client.health.consent.stop: quotation marks ›
[glossary] client.health.page.healthConnect: "connected"
[glossary] client.health.page.missing: "connected"
[glossary] client.health.page.open: "connected"
[same-as-english] client.health.page.privacy
[glossary] client.health.page.privacy: "Privacy Policy"
[glossary] client.health.page.privacy: "Privacy"
[glossary] client.health.page.problem.missing: "connected"
[glossary] client.health.page.problem.permission: "connected"
[glossary] client.health.page.problem.read: "connected"
[length] client.health.page.problem.save: 67.0, body budget 63.5
[glossary] client.health.page.statusOffNote: "connected"
[glossary] client.health.page.trainers: "connected"
[glossary] client.health.stop.message: "connected"
[length] client.home.answer.time: 56.5, body budget 53.1
[glossary] client.home.frame.title.calendarLink: "calendar"
[glossary] client.home.frame.title.notifications: "notification"
[glossary] client.home.frame.title.photos: "progress"
[glossary] client.home.frame.title.privacy: "Privacy"
[glossary] client.home.frame.title.settings: "Settings"
[same-as-english] client.home.frame.title.units
[glossary] client.home.frame.title.units: "Units and formats"
[length] client.home.health.text: 81.1, body budget 79.2
[glossary] client.home.health.text: "plan"
[glossary] client.home.inviteCode: "invite"
[glossary] client.home.inviteCode: "invite code"
[length] client.home.loadFailed: 65.5, body budget 64.6
[glossary] client.home.none.title: "session"
[length] client.home.profileFailed: 66.2, body budget 65.6
[glossary] client.home.settings: "Settings"
[glossary] client.home.today.discard.body: "remove"
[glossary] client.home.today.going.label: "progress"
[glossary] client.home.today.inProgress: "progress"
[same-as-english] client.home.today.water.add
[length] client.home.today.water.failed: 46.9, body budget 43.7
[same-as-english] client.home.today.water.goal
[length] client.home.today.workoutsFailed: 34.2, body budget 32.3
[glossary] client.home.trainerAccount.email: "client"
[glossary] client.home.trainerAccount.label: "trainer"
[glossary] client.home.trainerAccount.text: "calendar"
[glossary] client.home.trainerAccount.title: "trainer"
[glossary] client.progress.checkIn.editSpoken: "check-in"
[length] client.progress.checkIn.energy.veryHigh: 11.2, chip budget 10.0
[length] client.progress.checkIn.energy.veryLow: 11.2, chip budget 10.0
[length] client.progress.checkIn.loadFailed: 73.7, body budget 68.7
[length] client.progress.checkIn.pastWins: 13.4, body budget 8.9
[length] client.progress.checkIn.sent: 19.3, body budget 17.7
[length] client.progress.checkIn.start: 11.2, button budget 10.0
[glossary] client.progress.checkIn.start: "check-in"
[length] client.progress.checkIn.stress.veryHigh: 11.2, chip budget 10.0
[length] client.progress.checkIn.stress.veryLow: 11.2, chip budget 10.0
[length] client.progress.checkIn.wins: 19.3, row budget 18.7
[length] client.progress.habits.lastWeek: 20.8, header budget 12.0
[length] client.progress.habits.loadFailed: 68.4, body budget 65.6
[length] client.progress.habits.setSteps: 11.9, button budget 10.7
[same-as-english] client.progress.habits.sleepChip
[same-as-english] client.progress.habits.waterChange
[same-as-english] client.progress.habits.waterValue
[length] client.progress.habits.weekNone: 76.6, row budget 72.3
[length] client.progress.habits.weekSleep: 89.3, row budget 84.4
[length] client.progress.habits.weekSteps: 84.1, row budget 72.3
[length] client.progress.habits.weekWater: 81.8, row budget 80.4
[glossary] client.progress.health.intro: "trainer"
[glossary] client.progress.health.intro: "plan"
[glossary] client.progress.health.intro: "remove"
[length] client.progress.health.loadFailed: 35.0, body budget 32.3
[length] client.progress.health.saveFailed: 55.8, body budget 53.1
[same-as-english] client.progress.measure.change
[length] client.progress.measure.chart: 28.3, row budget 28.1
[glossary] client.progress.measure.chartNone: "log"
[glossary] client.progress.measure.replaces: "log"
[glossary] client.progress.measure.replaces: "measurements"
[glossary] client.progress.photos.addFirst: "progress"
[glossary] client.progress.photos.deleteBody: "delete"
[glossary] client.progress.photos.deleteFailed: "delete"
[glossary] client.progress.photos.full: "progress photos"
[length] client.progress.photos.loadFailed: 67.0, body budget 65.6
[length] client.progress.photos.none: 23.8, body budget 20.8
[length] client.progress.photos.olderFailed: 69.2, body budget 66.7
[glossary] client.progress.weight.chartNone: "log"
[glossary] client.progress.weight.removeBody: "remove"
[glossary] client.progress.weight.removeFailed: "remove"
[glossary] client.progress.weight.removeTitle: "weight"
[glossary] client.progress.weight.replaces: "log"
[length] client.progress.weight.title: 12.6, header budget 12.3
[glossary] coach.settings.account.note: "Settings"
[length] coach.settings.blocked.loadFailed: 40.2, body budget 38.5
[glossary] coach.settings.blocked.loadFailed: "block"
[glossary] coach.settings.delete.ask.message: "exercise"
[glossary] coach.settings.delete.ask.message: "progress"
[glossary] coach.settings.delete.ask.message: "progress photos"
[glossary] coach.settings.delete.ask.message: "profile"
[glossary] coach.settings.delete.deleting: "delete"
[glossary] coach.settings.delete.owner: "remove"
[length] coach.settings.help.contactSoon: 91.5, body budget 90.6
[length] coach.settings.password.short: 26.8, body budget 26.0
[length] coach.settings.plan.trial: 30.5, row budget 29.5
[glossary] coach.settings.privacy.all: "booked"
[length] coach.settings.privacy.clientsSee: 12.6, header budget 12.3
[glossary] coach.settings.profile.bio.placeholder: "story"
[glossary] coach.settings.profile.newClients.note: "train with"
[length] coach.settings.profile.newClients.title: 14.1, header budget 12.3
[glossary] coach.settings.reminder.blockedWeb: "block"
[glossary] coach.settings.reminder.off: "session"
[glossary] coach.settings.reminder.on: "session"
[glossary] coach.settings.reminder.onWeb: "session"
[glossary] coach.settings.reminder.title: "session"
[glossary] coach.settings.rows.calendar.subtitle: "calendar"
[glossary] coach.settings.rows.calendar.title: "calendar"
[glossary] coach.settings.rows.notifications: "notification"
[same-as-english] coach.settings.rows.units.subtitle
[same-as-english] coach.settings.rows.units.title
[glossary] coach.settings.rows.units.title: "Units and formats"
[length] coach.settings.theme.note: 25.3, body budget 25.0
[length] coach.settings.visibility.ghost.off: 21.6, body budget 15.6
[glossary] coach.settings.visibility.ghost.spoken: "leave"
[glossary] coach.settings.visibility.ghost.subtitle: "leave"
[length] coach.settings.visibility.week.on: 39.4, body budget 33.3
[same-as-english] coach.social.ago.days
[length] coach.social.media.tooBig: 85.6, body budget 81.2
[glossary] coach.social.media.tooBig: "share"
[length] coach.social.post.shareFailed: 34.2, body budget 30.2
[glossary] coach.social.post.storyIntro: "Home"
[glossary] coach.social.post.uploading: "done"
[length] coach.social.reel.checkInternet: 37.9, body budget 37.5
[length] coach.social.reels.loadFailed: 24.6, body budget 20.8
[glossary] coach.social.stories.likesSpokenUnknown: "likes"
[length] coach.social.stories.loadFailed: 25.3, body budget 22.9
[length] coach.social.stories.next: 13.4, button budget 11.9
[length] coach.social.stories.unlike: 15.6, button budget 14.3
[glossary] coach.start.auth.email.enter: "sign up"
[length] coach.start.auth.password.short: 26.8, body budget 26.0
[glossary] coach.start.connecting.intro: "sign in"
[glossary] coach.start.plan.benefits.bookings: "calendar"
[glossary] coach.start.plan.benefits.chat: "client"
[glossary] coach.start.plan.benefits.chat: "video call"
[glossary] coach.start.plan.benefits.programs: "exercise"
[length] coach.start.plan.card.trial: 17.1, chip budget 16.7
[glossary] coach.start.plan.ends.text: "card"
[length] coach.start.plan.footnote: 36.5, body budget 34.4
[glossary] coach.start.plan.footnote: "card"
[length] coach.start.plan.freeDaysLeft: 23.8, chip budget 16.7
[glossary] coach.start.plan.freeDaysLeft: "free days"
[length] coach.start.plan.headline.back: 16.4, header budget 15.6
[length] coach.start.plan.headline.trial: 27.5, header budget 26.8
[length] coach.start.plan.notice.ended: 73.7, body budget 69.8
[glossary] coach.start.plan.notice.ended: "card"
[glossary] coach.start.plan.notice.trial: "card"
[length] coach.start.plan.pill.daysFree: 17.1, chip budget 11.2
[length] coach.start.plan.pill.freeUntil: 14.9, chip budget 12.3
[glossary] coach.start.plan.subscriptionTerms: "subscription"
[glossary] coach.start.plan.today.text: "card"
[glossary] coach.start.save.inUse: "client"
[glossary] coach.start.save.notActive: "session"
[glossary] coach.start.save.notActive: "plan"
[glossary] coach.start.save.notActive: "account"
[length] coach.start.setup.next: 42.4, body budget 39.6
[length] coach.start.signIn.title: 14.9, header budget 13.4
[length] coach.start.signUp.checkEmail.sentAgain: 14.1, button budget 11.9
[glossary] coach.start.updatePending.intro: "waiting"
[glossary] coach.start.updatePending.intro: "plan"
[glossary] coach.start.welcome.clients.text: "progress"
[glossary] coach.start.wrongApp.title: "client"
```

## Left

Nothing of the group is untranslated. The warnings above are left to step 4.

## For the conductor

1. The brief's 618 messages for g4 does not match the files (847); `i18n/groups.json` carries the same count.
2. The glossary check reads the name "Health Connect" as the term `connected`, and the punctuation check reads "›" in a
   path as a quotation mark: both will warn in every language.
3. For the glossary or style guide: on and off (vula, vala), app, browser, password (ipasiwedi), theme (umxholo), "X of Y"
   (kwi-), the form for a label named by reference (ku-“…”) and P, C, A, so that the other groups use the same words.
