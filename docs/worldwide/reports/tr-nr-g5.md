# tr-nr-g5: isiNdebele, group g5

Base e29db85, branch `worldwide-tr-nr-g5`. Handover commit: d1bbbe9a1d1fd1167fc824fefcf5339649385580.

## 1. What changed

The thirteen files of group g5 under `i18n/tr/nr/` (client settings, social, start, trainers, workouts; format app and
cldr; language offer, picker, settings, start; errors app and server), 971 entries, `by: "mt"` (the group's 617 counts a
repeated English text once). The three `translate: false` messages (`language.offer.english`, `language.start.failed`,
`format.app.time.midnight`) have no entry. No English, code, glossary, style guide, other language or other group
changed. English changes: none.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale nr --group 5` | exit 0: 971 translated, 0 missing, 0 stale, 0 broken; 0 errors, 223 warnings | 2026-12-29 06:37 UTC, 4 s |

Beside it, the client bundle was built to a scratch folder and 36 renderings of messages with dates, times, relative
times, plurals and selects were made with the isiNdebele format pack and read. No screen was looked at. **No speaker,
dictionary or corpus was consulted**: the isiNdebele comes from the model's own knowledge, and it is one of the least sure
languages of the wave. The words marked (check) are guesses at the usual word.

## 3. Hard choices

- **`client.trainers.week.range`**: the pack writes the month first (“Nof 9”), so “9–Nof 18” would be wrong. Both declared
  shapes show two dates (“Nof 9 – Nof 18”); `firstDay`, which the check requires, stands in an `other` branch no value
  reaches. Same answer as tr-ss-g5.
- **Relative times** are adverbs that follow a verb: “emalangeni ama-3 adlulileko”, “ngemva kwamalanga ama-3”, “izolo”.
  Minutes are written out, not shortened. Months have no prefix, as asked (“ngo-Nofemba 9”).
- **Short names** (check): Mvu, Bil, Tha, Ne, Hla, Gqi, Son; Jan, Feb, Mat, Apr, Mey, Jun, Jul, Arh, Sep, Okt, Nof, Dis;
  one letter M B T N H G S. AM and PM stay.
- **Any day** is “Nanyana nini” (any time): “nanyana ngiliphi ilanga” is too long for a chip. In the narrow day column it
  breaks as “Nanyana / nini”; the first line has 7 letters where the note gives room for about 5, so sr-nr-client should
  look at it. Every day is “Qobe langa”.
- **`language.offer.keep`** is “Hlala ngesiNdebele” (stay in isiNdebele).
- **Theme**: “Ithimu” (check), with “Emnyama”, “Ekhanyako” and “Ngokwayo” (by itself); Automatic in Units and formats is
  also “Ngokwayo”. Appearance is “Ukuqaleka” (check).
- **Colours** (check): blue “Hlaza kwesibhakabhaka” (sky), green “Hlaza satjani” (grass), teal “Hlaza kwelwandle” (sea),
  yellow “Sarulani”, purple “Phephuli”, pink “Pinki”, red “Bomvu”, orange “I-orentji”.
- **Phone unlock**: “ngobuso” (face), “ngomunwe” (finger), “ngeempawu zomzimba” (marks of the body, check).
- **Region** is “Inarha” (country), because the list holds countries. **Time zone** is “indawo yesikhathi” (check).
- **Clipboard** is not named: “Akunakhowudi oyikopileko” (there is no code you copied).
- **Undo** (done today) is “Susa ithikhi” (take the tick off), which is what happens.
- **Workout in progress** is “Ukujima okuthomiweko” (started), not “ituthuko”. **Weight lifted** on the chip is “kg zizoke”
  (kg in all). The chip `history.log.newBests` leaves out “new”.
- **Reps**: the word stands before the number, so in “ama-rep ama-8–12” {repsFrom} moved inside the plural on {repsTo};
  a range typed with a hyphen is shown with a dash. `packHoldsSessions` and `showDaysTime` do the same with {min}.
- **Screen-reader labels with an exercise** put it first (“{name}: ngezelela isethi”), so no prefix touches it. A workout or
  program in a sentence is quoted (“Thoma “{name}””).
- **Consent texts** (`ask.shares`, `invite.shares`) keep every item. “Ni-” stands only in “Ningathumelelana imilayezo
  nifowunelane”, where it means the client and the trainer. “Accept” there is “uyavuma”, as in the style guide's example.
- **Declined**: the chip is “Saliwe”; `trainerSaidNoLast` says the trainer did not accept the request (“akhange amukele”).
- **Subscription plan** (`planEndedSubscribeAgain`) names Voltrix Coach, so it is not read as a training plan.
- **`post.rules.intro`** says “agree to follow these rules:”, because the rules under it are orders.
- **`alreadyTrainerChangeLeave`** names the page “Iinlungiselelo” in words, as its English has no reference.
- **Database** (`delete.owner`) stays “ku-database” and **app** “i-app”: neither is in the glossary or its `same` list.

## 4. For the reviewer and native review

Words the glossary does not have, for which other groups may have chosen otherwise: password “iphasiwedi”, browser
“ibhrawuza”, download “dawuniloda”, load “layisha”, paste “namathisela”, copy “kopa”, tap “gandelela”, search “sesha”,
button “ikinobho”, note “inothi”, change “tjhugulula”, update “vuselela”, call (verb) “fowunela”, sort “landelanisa”,
skip “yeqa”, discard “lahla”, on and off “ivuliwe, ivaliwe”, tick “ithikhi”, sound “umdumo”, version “inguqulo”, now and
just now “nje, khonokho nje”, first “qangi”, or “namkha”. The glossary could settle them, password first.

Read first: “akhange” against “ayika-” for “didn't”, “mamavidiyo” (are videos), “zizoke”, “esekoteni ye-iri” (on the quarter
hour), “okungasenani” (at least), “nakuphele”, and the possessives before names.

## 5. Warnings left, for the fixer (223)

- **glossary, 128**. Read one by one: nearly all are the right word behind a prefix that the stem match does not see
  (“wombanduli”, “kweseshini”, “lephakheji”, “neenkulumo”, “yokudla”, “iimemo”), or a reference to a label of a
  group not merged here (Settings, Home, Notifications, Community Rules, Profile, Calendar link), which should clear at the
  merge. The rest are the English word in another sense (rest of today, sets of hours, sets your baseline, in
  progress, leave it out) or a choice above.
- **punctuation, 2**: `client.settings.calendar.inCoach` and `client.trainers.page.isMe` keep the English “›” of a menu path.
- **same-as-english, 4**: `client.social.ago.days` (“2d”, beside the pack's own “m” and “h”), `post.rules.title` (a reference
  only), `card.unit` (kg, lb), `duration.minutes` (min).
- **length, 89**. Mostly a few units over. The fixed phrases “Akukakghoneki ukulayisha …” and “Ragela phambili” (Continue)
  make many of them. To look at on screen first: the chips `card.newBest`, `equipment.band` (expected, by the glossary),
  `profile.photo.saved`, `profile.saved`; the buttons `card.addSet`, `picker.continue`, `page.h23`, `page.h12`.

The whole list, as the check prints it:

```
[glossary] client.settings.account.note: English "Settings", lacks "Iinlungiselelo"
[glossary] client.settings.blocked.empty.title: English "block", lacks "vimba"
[length] client.settings.blocked.loadFailed: 39.4 width units, over the body budget of 38.5
[glossary] client.settings.blocked.loadFailed: English "block", lacks "vimba"
[glossary] client.settings.calendar.inCoach: English "calendar", lacks "ikhalenda"
[glossary] client.settings.calendar.inCoach: English "Settings", lacks "Iinlungiselelo"
[punctuation] client.settings.calendar.inCoach: quotation marks ›: this language quotes with “ … ”
[glossary] client.settings.delete.ask.message: English "message", lacks "umlayezo"
[glossary] client.settings.delete.deleting: English "delete", lacks "sula"
[glossary] client.settings.delete.owner: English "remove", lacks "susa"
[glossary] client.settings.delete.photosFailed: English "progress", lacks "ituthuko"
[length] client.settings.password.short: 28.3 width units, over the body budget of 26.0
[glossary] client.settings.privacy.trainersSee.text: English "food", lacks "ukudla"
[glossary] client.settings.privacy.trainersSee.text: English "chats", lacks "iinkulumo"
[length] client.settings.profile.photo.add: 14.1 width units, over the button budget of 13.1
[length] client.settings.profile.photo.change: 14.9 width units, over the button budget of 14.3
[length] client.settings.profile.photo.saved: 15.6 width units, over the chip budget of 12.3
[length] client.settings.profile.saved: 16.4 width units, over the chip budget of 14.5
[glossary] client.settings.reminder.blockedWeb: English "block", lacks "vimba"
[glossary] client.settings.reminder.title: English "session", lacks "iseshini"
[glossary] client.settings.rows.calendar.title: English "calendar", lacks "ikhalenda"
[glossary] client.settings.rows.notifications: English "notification", lacks "isaziso"
[length] client.settings.theme.note: 25.3 width units, over the body budget of 25.0
[glossary] client.settings.trainers.code.subtitle: English "trainer", lacks "umbanduli"
[glossary] client.settings.trainers.none.message: English "Home", lacks "Ikhaya"
[glossary] client.settings.wait.calendar: English "calendar", lacks "ikhalenda"
[same-as-english] client.social.ago.days: identical to the English
[glossary] client.social.chats.empty.invites: English "Home", lacks "Ikhaya"
[length] client.social.chats.empty.message: 25.3 width units, over the button budget of 23.8
[glossary] client.social.chats.empty.noTrainer: English "trainer", lacks "umbanduli"
[glossary] client.social.chats.empty.title: English "chats", lacks "iinkulumo"
[length] client.social.post.rules.intro: 96.7 width units, over the body budget of 95.8
[same-as-english] client.social.post.rules.title: identical to the English
[glossary] client.social.post.rules.title: English "Community Rules", lacks "Imithetho Yomphakathi"
[length] client.social.post.shareFailed: 32.7 width units, over the body budget of 30.2
[glossary] client.social.post.storyIntro: English "Home", lacks "Ikhaya"
[glossary] client.social.post.uploading: English "done", lacks "Kwenziwe"
[length] client.social.reels.loadFailed: 25.3 width units, over the body budget of 20.8
[glossary] client.social.stories.likesSpokenUnknown: English "likes", lacks "ama-like"
[length] client.social.stories.loadFailed: 26.0 width units, over the body budget of 22.9
[length] client.social.stories.more: 14.9 width units, over the button budget of 14.3
[length] client.social.stories.next: 13.4 width units, over the button budget of 11.9
[glossary] client.social.stories.profile: English "Voltrix member", lacks "ilunga le-Voltrix"
[glossary] client.social.stories.spoken: English "Voltrix member", lacks "ilunga le-Voltrix"
[length] client.social.stories.unlike: 14.9 width units, over the button budget of 14.3
[length] client.start.auth.password.short: 28.3 width units, over the body budget of 26.0
[glossary] client.start.forgot.enter: English "sign up", lacks "vula i-akhawunti"
[glossary] client.start.invite.broken: English "invite", lacks "isimemo"
[length] client.start.lock.use: 35.7 width units, over the body budget of 33.3
[glossary] client.start.paste.lead: English "invite", lacks "isimemo"
[glossary] client.start.paste.nothing: English "trainer", lacks "umbanduli"
[glossary] client.start.paste.nothing: English "invite", lacks "isimemo"
[glossary] client.start.paste.nothing: English "invite code", lacks "ikhowudi yesimemo"
[glossary] client.start.signUp.codeNote: English "invite", lacks "isimemo"
[glossary] client.start.signUp.codeNote: English "Home", lacks "Ikhaya"
[length] client.start.signUp.inviteIntro: 87.8 width units, over the body budget of 80.2
[glossary] client.start.signUp.inviteIntro: English "trainer", lacks "umbanduli"
[glossary] client.start.signUp.inviteIntro: English "Home", lacks "Ikhaya"
[glossary] client.start.welcome.invite.code: English "invite", lacks "isimemo"
[glossary] client.start.welcome.invite.text: English "Home", lacks "Ikhaya"
[glossary] client.start.welcome.invite.title: English "trainer", lacks "umbanduli"
[glossary] client.start.welcome.kicker: English "personal trainer", lacks "umbanduli womuntu ngamunye"
[glossary] client.start.welcome.sessions.text: English "reminder", lacks "isikhumbuzo"
[glossary] client.start.welcome.tagline: English "food", lacks "ukudla"
[glossary] client.start.welcome.trainer.lead: English "personal trainer", lacks "umbanduli womuntu ngamunye"
[glossary] client.trainers.ask.sees: English "accept", lacks "yamukela"
[glossary] client.trainers.ask.sees: English "share", lacks "yabelana"
[glossary] client.trainers.ask.shares: English "accept", lacks "yamukela"
[glossary] client.trainers.ask.shares: English "habits", lacks "umukghwa"
[glossary] client.trainers.ask.shares: English "food", lacks "ukudla"
[glossary] client.trainers.ask.shares: English "chats", lacks "iinkulumo"
[glossary] client.trainers.ask.shares: English "Settings", lacks "Iinlungiselelo"
[length] client.trainers.circle.spoken: 27.5 width units, over the row budget of 26.8
[length] client.trainers.code.continue: 11.2 width units, over the button budget of 10.0
[glossary] client.trainers.code.fromInvite: English "trainer", lacks "umbanduli"
[glossary] client.trainers.code.fromInvite: English "invite", lacks "isimemo"
[glossary] client.trainers.code.inviteTitle: English "trainer", lacks "umbanduli"
[glossary] client.trainers.code.label: English "invite", lacks "isimemo"
[length] client.trainers.code.noMatch: 95.2 width units, over the body budget of 93.7
[glossary] client.trainers.code.noMatch: English "trainer", lacks "umbanduli"
[glossary] client.trainers.code.oldDatabase: English "invite", lacks "isimemo"
[glossary] client.trainers.code.title: English "invite", lacks "isimemo"
[length] client.trainers.distance: 19.3 width units, over the row budget of 18.0
[glossary] client.trainers.invite.goneTitle: English "trainer", lacks "umbanduli"
[glossary] client.trainers.invite.shares: English "habits", lacks "umukghwa"
[glossary] client.trainers.invite.shares: English "food", lacks "ukudla"
[glossary] client.trainers.invite.shares: English "chats", lacks "iinkulumo"
[glossary] client.trainers.invite.shares: English "Settings", lacks "Iinlungiselelo"
[length] client.trainers.list.cardFacts: 31.2 width units, over the row budget of 26.8
[length] client.trainers.list.cardSpoken: 85.6 width units, over the long budget of 72.9
[glossary] client.trainers.list.deniedWeb: English "share", lacks "yabelana"
[length] client.trainers.list.failed: 26.8 width units, over the body budget of 24.0
[glossary] client.trainers.list.hasTrainer: English "Settings", lacks "Iinlungiselelo"
[glossary] client.trainers.list.notTaking: English "client", lacks "iklayenti"
[glossary] client.trainers.list.notTaking: English "taking new clients", lacks "uthatha amaklayenti amatjha"
[glossary] client.trainers.list.openSettings: English "Settings", lacks "Iinlungiselelo"
[glossary] client.trainers.list.sort.experienceDetail: English "trainer", lacks "umbanduli"
[length] client.trainers.list.sortTitle: 16.4 width units, over the header budget of 14.5
[glossary] client.trainers.page.about: English "trainer", lacks "umbanduli"
[glossary] client.trainers.page.hasTrainer: English "Settings", lacks "Iinlungiselelo"
[glossary] client.trainers.page.isMe: English "profile", lacks "iphrofayili"
[glossary] client.trainers.page.isMe: English "Settings", lacks "Iinlungiselelo"
[punctuation] client.trainers.page.isMe: quotation marks ›: this language quotes with “ … ”
[glossary] client.trainers.page.more: English "trainer", lacks "umbanduli"
[glossary] client.trainers.settings.archived: English "food", lacks "ukudla"
[glossary] client.trainers.settings.archived: English "chats", lacks "iinkulumo"
[glossary] client.trainers.settings.leaveBody: English "food", lacks "ukudla"
[glossary] client.trainers.settings.sees: English "food", lacks "ukudla"
[glossary] client.trainers.settings.sees: English "chats", lacks "iinkulumo"
[length] client.trainers.week.blockSpoken: 26.0 width units, over the body budget of 18.7
[glossary] client.trainers.week.blockSpoken: English "booked", lacks "Ibhukiwe"
[glossary] client.trainers.week.booked: English "booked", lacks "Ibhukiwe"
[glossary] client.trainers.week.daySpoken: English "rest", lacks "ukuphumula"
[glossary] client.trainers.week.emptyDay: English "booked", lacks "Ibhukiwe"
[glossary] client.trainers.week.emptyToday: English "booked", lacks "Ibhukiwe"
[glossary] client.trainers.week.emptyToday: English "rest", lacks "ukuphumula"
[length] client.trainers.week.failed: 35.7 width units, over the body budget of 35.4
[glossary] client.trainers.week.failed: English "trainer", lacks "umbanduli"
[length] client.trainers.week.next: 11.9 width units, over the button budget of 10.7
[length] client.trainers.week.noHours: 74.4 width units, over the body budget of 69.8
[length] client.trainers.week.zoneNote: 87.8 width units, over the body budget of 76.0
[length] client.workouts.card.addSet: 11.9 width units, over the button budget of 10.0
[glossary] client.workouts.card.firstTime: English "sets", lacks "isethi"
[length] client.workouts.card.newBest: 11.9 width units, over the chip budget of 10.0
[same-as-english] client.workouts.card.unit: identical to the English
[length] client.workouts.equipment.band: 11.2 width units, over the chip budget of 10.0
[glossary] client.workouts.finish.checkSets: English "sets", lacks "isethi"
[glossary] client.workouts.history.best.e1rm: English "reps", lacks "i-rep"
[glossary] client.workouts.history.e1rmNote: English "sets", lacks "isethi"
[glossary] client.workouts.history.e1rmNote: English "reps", lacks "i-rep"
[length] client.workouts.history.loadMore: 11.2 width units, over the button budget of 10.7
[length] client.workouts.history.recent: 24.6 width units, over the row budget of 21.4
[glossary] client.workouts.live.conflict.kicker: English "progress", lacks "ituthuko"
[glossary] client.workouts.live.empty.title: English "progress", lacks "ituthuko"
[glossary] client.workouts.live.finishSummary: English "sets", lacks "isethi"
[glossary] client.workouts.live.keepLogging: English "log", lacks "tlola"
[glossary] client.workouts.live.noExercises.title: English "exercise", lacks "umthabululo"
[length] client.workouts.live.old.title: 20.8 width units, over the row budget of 20.1
[glossary] client.workouts.log.deleteFailed: English "delete", lacks "sula"
[glossary] client.workouts.log.deleteMessage: English "personal bests", lacks "irekhodi"
[glossary] client.workouts.log.deleteMessage: English "remove", lacks "susa"
[length] client.workouts.plan.ahead.restWeek: 12.6 width units, over the header budget of 12.0
[glossary] client.workouts.plan.declined.title: English "booked", lacks "Ibhukiwe"
[length] client.workouts.plan.messageTrainer: 25.3 width units, over the button budget of 23.8
[length] client.workouts.plan.past.emptyMessage: 28.3 width units, over the body budget of 28.1
[length] client.workouts.plan.restDay.message: 49.8 width units, over the body budget of 49.0
[glossary] client.workouts.plan.restDay.message: English "rest day", lacks "ilanga lokuphumula"
[glossary] client.workouts.plan.sessions.empty: English "booked", lacks "Ibhukiwe"
[length] client.workouts.rest.addSpoken: 18.6 width units, over the button budget of 14.3
[length] client.workouts.rest.skipSpoken: 11.2 width units, over the button budget of 10.7
[length] client.workouts.rest.sound: 13.4 width units, over the button budget of 11.9
[glossary] client.workouts.workout.empty.title: English "exercise", lacks "umthabululo"
[length] client.workouts.workout.loadFailed: 29.0 width units, over the body budget of 28.1
[length] client.workouts.workout.undoTitle: 18.6 width units, over the header budget of 17.9
[glossary] client.workouts.workout.undoTitle: English "done", lacks "Kwenziwe"
[length] errors.app.auth.signupsOff: 58.8 width units, over the body budget of 56.2
[length] errors.app.code.forbidden: 28.3 width units, over the body budget of 28.1
[length] errors.app.code.slow: 32.0 width units, over the body budget of 31.2
[length] errors.app.gate.update: 30.5 width units, over the body budget of 28.1
[glossary] errors.app.signedOut: English "sign out", lacks "phuma"
[length] errors.app.timeout: 32.0 width units, over the body budget of 31.2
[glossary] errors.server.addWorkoutProgramsWeeks: English "program", lacks "ihlelo"
[glossary] errors.server.bookedLotTodayTry: English "booked", lacks "Ibhukiwe"
[glossary] errors.server.cantReportYourself: English "report", lacks "bika"
[length] errors.server.chooseOnOrOff: 22.3 width units, over the body budget of 17.7
[glossary] errors.server.clientAlreadyConnected: English "connected", lacks "nihlangene"
[glossary] errors.server.clientCantBooked: English "booked", lacks "Ibhukiwe"
[length] errors.server.clientCantGetPack: 38.7 width units, over the body budget of 34.4
[length] errors.server.clientCantGetPlan: 36.5 width units, over the body budget of 34.4
[glossary] errors.server.enterPackPriceUp: English "pack", lacks "iphakheji"
[glossary] errors.server.enterPriceWholePack: English "pack", lacks "iphakheji"
[glossary] errors.server.habitsLoggedLastMonth: English "log", lacks "tlola"
[length] errors.server.markUpTime: 31.2 width units, over the body budget of 22.9
[length] errors.server.messageCancel: 20.8 width units, over the body budget of 19.8
[glossary] errors.server.messageCancel: English "message", lacks "umlayezo"
[glossary] errors.server.messageCancelNoName: English "message", lacks "umlayezo"
[length] errors.server.nameBusinessFirst: 26.8 width units, over the body budget of 26.0
[length] errors.server.nothingSave: 17.9 width units, over the body budget of 16.7
[glossary] errors.server.onlyVoltrixCoachAccount: English "free trial", lacks "ukulinga simahla"
[glossary] errors.server.packEndsBeforeSession: English "session", lacks "iseshini"
[length] errors.server.packHoldsSessions: 30.5 width units, over the body budget of 28.1
[length] errors.server.packNoSessionsLeft: 32.7 width units, over the body budget of 32.3
[length] errors.server.packSessionsBookedOr: 63.2 width units, over the body budget of 56.2
[glossary] errors.server.phoneNumberCantUsedOn: English "leave", lacks "tjhiya"
[glossary] errors.server.phonesNotificationAddressIsnt: English "notification", lacks "isaziso"
[length] errors.server.pickDaysFromMonday: 36.5 width units, over the body budget of 33.3
[length] errors.server.pickEndDateFrom: 53.6 width units, over the body budget of 44.8
[length] errors.server.pickLastDayWithin: 48.4 width units, over the body budget of 44.8
[glossary] errors.server.pickSessionLengthsTrainer: English "session", lacks "iseshini"
[length] errors.server.pickStartTimeLength: 59.5 width units, over the body budget of 57.3
[length] errors.server.pickTime: 12.6 width units, over the body budget of 12.5
[length] errors.server.pickUpYearSessions: 32.0 width units, over the body budget of 31.2
[length] errors.server.planEndedSubscribeAgain: 57.3 width units, over the body budget of 51.0
[glossary] errors.server.repeatBookingsStopNo: English "booking", lacks "ukubhuka"
[length] errors.server.sessionMarkedPaidMark: 78.9 width units, over the body budget of 75.0
[glossary] errors.server.sessionsBookedAlreadyBook: English "booked", lacks "Ibhukiwe"
[glossary] errors.server.sessionsOnPackRun: English "pack", lacks "iphakheji"
[length] errors.server.showDaysTime: 37.9 width units, over the body budget of 26.0
[length] errors.server.skipUpWeeks: 25.3 width units, over the body budget of 18.7
[length] errors.server.timeTooSoonBook: 52.1 width units, over the body budget of 51.0
[length] errors.server.typeFullNameSign: 32.7 width units, over the body budget of 29.2
[glossary] errors.server.versionTermsIsntPublished: English "Terms of Service", lacks "Imibandela Yesevisi"
[glossary] errors.server.voltrixCoachAccountDelete: English "delete", lacks "sula"
[length] format.app.check.got: 8.2 width units, over the body budget of 6.0
[length] format.app.check.title: 16.4 width units, over the header budget of 14.5
[length] format.app.check.zones: 13.4 width units, over the header budget of 12.0
[same-as-english] format.app.duration.minutes: identical to the English
[length] format.app.hours.badTime: 46.1 width units, over the body budget of 43.7
[length] format.app.hours.tooMany: 29.0 width units, over the body budget of 24.0
[glossary] format.app.hours.tooMany: English "sets", lacks "isethi"
[length] format.app.page.h12: 10.4 width units, over the button budget of 10.0
[length] format.app.page.h23: 10.4 width units, over the button budget of 10.0
[length] format.app.page.kept: 82.6 width units, over the body budget of 68.7
[length] format.app.zone.none: 55.8 width units, over the body budget of 52.1
[glossary] format.app.zone.note: English "booking", lacks "ukubhuka"
[length] format.app.zone.title: 12.6 width units, over the header budget of 12.0
[length] format.cldr.relative.day.past.one: 19.3 width units, over the row budget of 18.0
[length] format.cldr.relative.day.past.other: 19.3 width units, over the row budget of 18.0
[length] format.cldr.relative.hour.past.other: 18.6 width units, over the row budget of 18.0
[length] format.cldr.relative.minute.past.other: 19.3 width units, over the row budget of 18.0
[length] language.picker.continue: 11.2 width units, over the button budget of 10.0
[length] language.picker.later: 41.7 width units, over the body budget of 39.6
[glossary] language.picker.later: English "Settings", lacks "Iinlungiselelo"
```

## 6. For the conductor

Nothing outside the package is needed. The two points for the glossary are in section 4 (words to settle) and `i-app` /
`i-database` for its `same` list.
