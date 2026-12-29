# tr-tn-g5: group g5 in Setswana

Base e29db85, branch `worldwide-tr-tn-g5`, handover commit 1e7ed521e88b2f83e64b9185fa85155ec82ac964.

## What changed

The thirteen files of g5 under `i18n/tr/tn/` are new: 892 messages (617 distinct English texts), all `by: "mt"`.
The three `translate: false` messages (`language.offer.english`, `language.start.failed`, `format.app.time.midnight`) are left out.
No English, code, glossary or style guide was changed.

## Check

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale tn --group 5` | 892 translated, 0 missing, 0 stale, 0 broken; 0 errors, 167 warnings | 5 s |

Nobody who speaks Setswana has read these texts; the choices below come from the translator's own knowledge.

## Hard choices

- **Words the glossary does not have**, for which other groups may have chosen otherwise: password "phasewete", unlock
  "notlolola", fingerprint "kgatiso ya monwana", biometrics "matshwao a mmele", paste "kgomaretsa", download "jarolola",
  load "laisa" ("ga e a laisega"), browser "sebatli", time zone "kgaolo ya nako", region "kgaolo", button "konopo",
  undo "dirolola", discard "latlha", automatic "ka boyone", on and off "butswe" and "tswetswe".
- **Theme** is "Lesedi le lefifi" (light and dark); "Appearance" is "Tebego". Blue is "Pududu", green "Tala", teal "Tala
  e e pududu", as "tala" alone covers both blue and green.
- **Any day** is "Letsatsi lefe fela"; the narrow two-line column takes its last two words, "Lefe" and "fela".
- **Declined** to the client reads "Ga e kgonege" (it cannot be done), as the style guide asks; the client's own button
  on an invite is "Gana".
- **Subscription** texts ("Your plan has ended", "Subscribe") use "tuelo ya kgwedi", never "leano", as the glossary asks.
- **Lo** (you, plural) stands in the two consent texts, only in "Lo ka romelelana melaetsa le go leletsana": it means
  the client and the trainer together.
- **Consent texts** (`trainers.ask.shares`, `trainers.invite.shares`): every item of the English is kept, and the
  name is repeated before "o tla kgona go bona", as "o" alone could be read as "you".
- **One-letter weekdays** (M B R N T M T from Monday) take the letter that tells the days apart, as four of them start
  with L. Saturday and Monday are both M, Friday and Sunday both T.
- **"Yet"** is dropped in the titles of empty pages ("Ga go na maitshidilo") to fit; the line under them carries it.
- `history.log.newBests` says "direkoto di le #" without "new", for the chip's width.
- `social.ago.days` keeps the unit "d", as the language data does for days, with a no-break space as in its "h".

## For the reviewer and the glossary

- The glossary and style guide could settle the words listed first above, "password" before all.
- Doubtful, for a native check: "phasewete", "jarolola", "kgatiso ya monwana", "Pududu", "Tala e e pududu", "Ga e
  kgonege" and the one-letter weekdays.
- The glossary's "Romela molaetsa" for the button "Message" is one unit over a button's budget.

## Warnings left (167)

- **glossary (44)**: 17 are references to labels of other groups (Settings, Home, notifications, Profile, Community Rules)
  that are still English here and should clear at the merge. The others are the English word in another sense
  ("rest of today", "in progress", "sets your baseline", "sets of hours", "join" a call), another form of the term
  ("personal trainer" with "wa gago" inside it, "O ntshitswe", "ipega", "dipeeletso"), or a choice given above.
- **punctuation (2)**: the "›" of a path in Settings, as in English.
- **same-as-english (4)**: "# d", "# min", "kg" and "lb", and a message that is only a reference.
- **length (117)**: Setswana needs more words. Most are a few units over; the widest, against their budgets, are the ones
  for the screenshot review to look at first: the chips `plan.request.status`, `days.any`, `plan.week.done` and
  `trainers.settings.status`, the headers `undoTitle` and `live.saved.title`, and the button names only a screen reader says.

The whole list, as the check prints it:

```
[length] client.settings.biometric.failed: 47.6 width units, over the body budget of 45.8
[glossary] client.settings.calendar.inCoach: English "Settings", lacks "Dithulaganyo"
[punctuation] client.settings.calendar.inCoach: quotation marks ›: this language quotes with “ … ”
[length] client.settings.profile.photo.saved: 14.1 width units, over the chip budget of 12.3
[length] client.settings.profile.saved: 15.6 width units, over the chip budget of 14.5
[glossary] client.settings.rows.notifications: English "notification", lacks "kitsiso"
[length] client.settings.trainers.loadFailed: 58.8 width units, over the body budget of 58.3
[glossary] client.settings.trainers.none.message: English "Home", lacks "Gae"
[same-as-english] client.social.ago.days: identical to the English
[glossary] client.social.chats.empty.invites: English "Home", lacks "Gae"
[glossary] client.social.join.button: English "join", lacks "ikopanya le"
[glossary] client.social.join.spoken: English "join", lacks "ikopanya le"
[same-as-english] client.social.post.rules.title: identical to the English
[glossary] client.social.post.rules.title: English "Community Rules", lacks "Melao ya maloko"
[glossary] client.social.post.storyIntro: English "Home", lacks "Gae"
[glossary] client.social.post.uploading: English "done", lacks "feditswe"
[length] client.social.reel.checkInternet: 40.2 width units, over the body budget of 37.5
[length] client.social.stories.next: 15.6 width units, over the button budget of 11.9
[length] client.social.stories.unlike: 16.4 width units, over the button budget of 14.3
[glossary] client.start.signUp.codeNote: English "Home", lacks "Gae"
[glossary] client.start.signUp.intro: English "personal trainer", lacks "mokatisi wa sebele"
[glossary] client.start.signUp.inviteIntro: English "Home", lacks "Gae"
[glossary] client.start.welcome.invite.text: English "Home", lacks "Gae"
[glossary] client.start.welcome.kicker: English "personal trainer", lacks "mokatisi wa sebele"
[length] client.start.welcome.tagline: 77.4 width units, over the body budget of 72.9
[glossary] client.trainers.ask.shares: English "Settings", lacks "Dithulaganyo"
[length] client.trainers.circle.spoken: 28.3 width units, over the row budget of 26.8
[length] client.trainers.distance: 20.8 width units, over the row budget of 18.0
[length] client.trainers.invite.acceptFailed: 57.3 width units, over the body budget of 55.2
[length] client.trainers.invite.notNow: 10.4 width units, over the button budget of 10.0
[glossary] client.trainers.invite.shares: English "Settings", lacks "Dithulaganyo"
[length] client.trainers.invite.spoken: 50.6 width units, over the body budget of 49.0
[length] client.trainers.list.cardFacts: 34.2 width units, over the row budget of 26.8
[length] client.trainers.list.cardSpoken: 87.8 width units, over the long budget of 72.9
[glossary] client.trainers.list.hasTrainer: English "Settings", lacks "Dithulaganyo"
[length] client.trainers.list.locating: 28.3 width units, over the body budget of 27.1
[glossary] client.trainers.list.openSettings: English "Settings", lacks "Dithulaganyo"
[length] client.trainers.page.failed: 58.8 width units, over the body budget of 52.1
[glossary] client.trainers.page.hasTrainer: English "Settings", lacks "Dithulaganyo"
[glossary] client.trainers.page.isMe: English "profile", lacks "porofaele"
[glossary] client.trainers.page.isMe: English "Settings", lacks "Dithulaganyo"
[punctuation] client.trainers.page.isMe: quotation marks ›: this language quotes with “ … ”
[length] client.trainers.page.message: 11.2 width units, over the button budget of 10.0
[length] client.trainers.page.withdrawFailed: 61.0 width units, over the body budget of 57.3
[length] client.trainers.settings.failed: 58.8 width units, over the body budget of 58.3
[length] client.trainers.settings.leaveFailed: 57.3 width units, over the body budget of 54.2
[length] client.trainers.settings.pack: 21.6 width units, over the row budget of 21.4
[length] client.trainers.settings.packNoEnd: 18.6 width units, over the row budget of 18.0
[length] client.trainers.settings.status: 16.4 width units, over the chip budget of 13.4
[length] client.trainers.week.blockSpoken: 26.8 width units, over the body budget of 18.7
[glossary] client.trainers.week.daySpoken: English "rest", lacks "boikhutso"
[glossary] client.trainers.week.emptyDay: English "booked", lacks "beeleditswe"
[glossary] client.trainers.week.emptyToday: English "booked", lacks "beeleditswe"
[glossary] client.trainers.week.emptyToday: English "rest", lacks "boikhutso"
[length] client.trainers.week.next: 12.6 width units, over the button budget of 10.7
[length] client.trainers.week.noHours: 70.7 width units, over the body budget of 69.8
[length] client.trainers.week.summary: 20.8 width units, over the row budget of 20.1
[length] client.trainers.week.zoneNote: 80.4 width units, over the body budget of 76.0
[length] client.workouts.card.fewerReps: 32.0 width units, over the button budget of 26.2
[glossary] client.workouts.card.firstTime: English "sets", lacks "sete"
[length] client.workouts.card.lastTime: 29.0 width units, over the row budget of 25.4
[length] client.workouts.card.moreReps: 31.2 width units, over the button budget of 25.0
[length] client.workouts.card.newBest: 11.2 width units, over the chip budget of 10.0
[same-as-english] client.workouts.card.unit: identical to the English
[length] client.workouts.days.any: 13.4 width units, over the chip budget of 10.0
[length] client.workouts.history.best.done: 28.3 width units, over the row budget of 25.4
[glossary] client.workouts.history.best.done: English "done", lacks "feditswe"
[length] client.workouts.history.best.e1rm: 40.9 width units, over the row budget of 38.8
[length] client.workouts.history.e1rmNote: 84.1 width units, over the body budget of 81.2
[length] client.workouts.live.checkConnection: 40.2 width units, over the body budget of 37.5
[glossary] client.workouts.live.conflict.kicker: English "progress", lacks "kgatelopele"
[length] client.workouts.live.discard.message: 37.2 width units, over the body budget of 36.5
[length] client.workouts.live.discard.messageNamed: 42.4 width units, over the body budget of 40.6
[length] client.workouts.live.empty.title: 27.5 width units, over the header budget of 24.6
[glossary] client.workouts.live.empty.title: English "progress", lacks "kgatelopele"
[length] client.workouts.live.failed.message: 40.2 width units, over the body budget of 37.5
[length] client.workouts.live.finishSummary: 26.0 width units, over the row budget of 25.4
[length] client.workouts.live.noteFrom: 31.2 width units, over the row budget of 29.5
[length] client.workouts.live.saved.title: 17.9 width units, over the header budget of 14.5
[length] client.workouts.log.failed.message: 40.2 width units, over the body budget of 37.5
[length] client.workouts.plan.ahead.restWeek: 12.6 width units, over the header budget of 12.0
[glossary] client.workouts.plan.declined.title: English "booked", lacks "beeleditswe"
[length] client.workouts.plan.partFailed: 69.2 width units, over the body budget of 64.6
[length] client.workouts.plan.past.empty: 24.6 width units, over the row budget of 21.4
[length] client.workouts.plan.past.emptyMessage: 29.8 width units, over the body budget of 28.1
[length] client.workouts.plan.program.line: 26.0 width units, over the row budget of 24.1
[glossary] client.workouts.plan.request.spoken: English "decline", lacks "gana"
[length] client.workouts.plan.request.status: 13.4 width units, over the chip budget of 10.0
[glossary] client.workouts.plan.request.status: English "decline", lacks "gana"
[glossary] client.workouts.plan.sessions.empty: English "booked", lacks "beeleditswe"
[length] client.workouts.plan.sessions.emptyMessage: 94.5 width units, over the body budget of 93.7
[length] client.workouts.plan.week.done: 13.4 width units, over the chip budget of 10.0
[length] client.workouts.plan.week.spoken: 35.7 width units, over the row budget of 30.8
[length] client.workouts.plan.when.past: 11.2 width units, over the chip budget of 10.0
[length] client.workouts.record.line: 52.8 width units, over the row budget of 49.6
[length] client.workouts.rest.addSpoken: 17.9 width units, over the button budget of 14.3
[length] client.workouts.rest.skipSpoken: 11.2 width units, over the button budget of 10.7
[length] client.workouts.rest.sound: 14.1 width units, over the button budget of 11.9
[length] client.workouts.video.play: 23.1 width units, over the button budget of 21.4
[length] client.workouts.workout.logSets: 15.6 width units, over the button budget of 15.5
[length] client.workouts.workout.undoTitle: 22.3 width units, over the header budget of 17.9
[glossary] client.workouts.workout.undoTitle: English "done", lacks "feditswe"
[length] errors.app.code.forbidden: 29.0 width units, over the body budget of 28.1
[length] errors.app.code.notAllowed: 67.7 width units, over the body budget of 66.7
[length] errors.app.code.tooLong: 53.6 width units, over the body budget of 53.1
[glossary] errors.app.signedOut: English "sign out", lacks "tswa"
[length] errors.app.store.noMoreFreeDays: 54.3 width units, over the body budget of 54.2
[glossary] errors.app.store.noMoreFreeDays: English "free days", lacks "malatsi a mahala"
[length] errors.app.store.onlyCoach: 51.3 width units, over the body budget of 51.0
[glossary] errors.server.cantReportYourself: English "report", lacks "bega"
[length] errors.server.chooseOnOrOff: 24.6 width units, over the body budget of 17.7
[glossary] errors.server.clientCantBooked: English "booked", lacks "beeleditswe"
[length] errors.server.clientCantGetPack: 36.5 width units, over the body budget of 34.4
[length] errors.server.enterPackPriceUp: 41.7 width units, over the body budget of 37.5
[length] errors.server.enterPriceUp: 23.8 width units, over the body budget of 21.9
[length] errors.server.freeTrialEndedSubscribe: 57.3 width units, over the body budget of 51.0
[length] errors.server.markUpTime: 29.0 width units, over the body budget of 22.9
[length] errors.server.messageCancel: 21.6 width units, over the body budget of 19.8
[length] errors.server.messageCancelNoName: 33.5 width units, over the body budget of 32.3
[length] errors.server.nothingSave: 18.6 width units, over the body budget of 16.7
[length] errors.server.packHoldsSessions: 37.9 width units, over the body budget of 28.1
[length] errors.server.packNoSessionsLeft: 34.2 width units, over the body budget of 32.3
[length] errors.server.packSessionsBookedOr: 81.8 width units, over the body budget of 56.2
[length] errors.server.pickDayPaid: 29.8 width units, over the body budget of 26.0
[length] errors.server.pickDaysFromMonday: 35.7 width units, over the body budget of 33.3
[length] errors.server.pickEndDateFrom: 50.6 width units, over the body budget of 44.8
[length] errors.server.pickLastDayAfter: 67.7 width units, over the body budget of 58.3
[length] errors.server.pickLastDayWithin: 46.9 width units, over the body budget of 44.8
[length] errors.server.pickStartTimeLength: 68.4 width units, over the body budget of 57.3
[length] errors.server.planEndedSubscribeAgain: 61.8 width units, over the body budget of 51.0
[glossary] errors.server.planEndedSubscribeAgain: English "plan", lacks "leano"
[length] errors.server.repeatBookingsStopNo: 69.9 width units, over the body budget of 63.5
[length] errors.server.showDaysTime: 40.9 width units, over the body budget of 26.0
[length] errors.server.skipUpWeeks: 24.6 width units, over the body budget of 18.7
[length] errors.server.thatsMoreSetsWorkout: 49.8 width units, over the body budget of 44.8
[glossary] errors.server.tickAllThreeBoxes: English "accept", lacks "amogela"
[length] errors.server.trainerPausedSessionsMessage: 67.7 width units, over the body budget of 62.5
[length] errors.server.typeFullNameSign: 29.8 width units, over the body budget of 29.2
[glossary] errors.server.voltrixCoachPlanIsnt: English "plan", lacks "leano"
[glossary] errors.server.workoutsSavedUpWeek: English "done", lacks "feditswe"
[length] errors.server.workoutsStartTimeDoesnt: 46.1 width units, over the body budget of 45.8
[length] errors.server.workoutTooLongCopy: 35.7 width units, over the body budget of 34.4
[length] format.app.check.expected: 14.9 width units, over the body budget of 13.4
[length] format.app.check.got: 6.7 width units, over the body budget of 6.0
[length] format.app.check.title: 18.6 width units, over the header budget of 14.5
[length] format.app.check.zones: 12.6 width units, over the header budget of 12.0
[length] format.app.duration.days: 11.2 width units, over the chip budget of 10.0
[same-as-english] format.app.duration.minutes: identical to the English
[length] format.app.hours.badTime: 58.8 width units, over the body budget of 43.7
[length] format.app.hours.endFirst: 33.5 width units, over the body budget of 20.8
[length] format.app.hours.overlap: 32.0 width units, over the body budget of 19.8
[length] format.app.hours.tooMany: 29.0 width units, over the body budget of 24.0
[glossary] format.app.hours.tooMany: English "sets", lacks "sete"
[length] format.app.money.tooMuch: 15.6 width units, over the body budget of 13.5
[length] format.app.money.unclear: 27.5 width units, over the body budget of 25.0
[length] format.app.page.h12: 10.4 width units, over the button budget of 10.0
[length] format.app.page.h23: 10.4 width units, over the button budget of 10.0
[length] format.app.page.kept: 74.4 width units, over the body budget of 68.7
[length] format.app.page.regionNone: 26.8 width units, over the body budget of 21.9
[length] format.app.zone.none: 53.6 width units, over the body budget of 52.1
[length] format.cldr.relative.day.past.one: 22.3 width units, over the row budget of 18.0
[length] format.cldr.relative.day.past.other: 19.3 width units, over the row budget of 18.0
[length] format.cldr.relative.hour.past.other: 20.8 width units, over the row budget of 18.0
[length] format.cldr.relative.minute.past.one: 20.1 width units, over the row budget of 18.0
[length] format.cldr.relative.minute.past.other: 20.1 width units, over the row budget of 18.0
[glossary] language.picker.later: English "Settings", lacks "Dithulaganyo"
[length] language.picker.none: 24.6 width units, over the body budget of 24.0
```

## For the conductor

- The first commit of the branch (the draft) ends with the co-author line of the task's brief; the later ones name the
  model that did the work, as the session's own rules ask. Pushed history was not rewritten.
- No English change is needed.
