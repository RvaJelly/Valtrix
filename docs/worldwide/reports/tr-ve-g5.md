# tr-ve-g5. Tshivenḓa, translation group 5: report

Branch `worldwide-tr-ve-g5`, from e29db85. Handover SHA: d73950ad1692dc2add0d2e032906bfda2a33531e.

## 1. What changed

Thirteen new files under `i18n/tr/ve/`: `client/{settings,social,start,trainers,workouts}.json`,
`format/{app,cldr}.json`, `language/{offer,picker,settings,start}.json` and `errors/{app,server}.json`. They hold
all 971 messages the check asks for in this group, `by: "mt"`. The brief says 617; the thirteen files hold 974, and
three of those are `translate: false` (`format.app.time.midnight`, `language.offer.english`, `language.start.failed`)
and have no entry. No English, code, glossary, style guide or other language changed.

The translation is machine work by one agent. No dictionary, term bank or speaker was consulted.

## 2. Checks

| Check | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale ve --group 5` | pass: 971 translated, 0 missing, 0 errors, 131 warnings | 06:35, 5 s |

It is the only check in the row. No screen was looked at; that is step 5.

## 3. Hard choices, for the reviewer and the native check

- **"Any day"** is "Naho lini" (at any time). "Ḓuvha ḽiṅwe na ḽiṅwe" also means every day, so it could not serve both;
  "Every day" is "Misi yoṱhe". In the narrow column it is "Naho" over "lini".
- **Unlocking with a finger or the face** is "nga munwe" and "nga tshifhaṱuwo"; no settled word for "fingerprint" was
  sure enough. "Biometrics" stays English. "Locked" is "Yo hotelwa".
- **Colours:** "Yelo", "Pinki", "Phephulu" are loans; teal is "Mudala wa lutombo" (bluish green); Voltrix orange is
  "Orange ya Voltrix", since "swiri" is first the fruit.
- **"Theme"** is the loan "Thimu", as "Mbonalelo" is already "Appearance". "Auto" and "Automatic" are "Nga yoṱhe".
- **"Paste"** is "Nambatedza", "Discard" is "Laṱa", "Skip" is "Pfuka", "tap" is "kwama", "Download" is "Daunuloda".
- **"Declined"** on the client's request is "A zwi konei" (it is not possible), as the style guide asks.
- **"Couldn't load / save …"** is "Ho kundelwa u …", as in groups 2 and 3 (group 3 also writes "Ro kundelwa").
- **Greeting** in `page.shareEmail` is "Halo": "Ndaa" and "Aa" show the speaker's gender.
- **"Specialties", "your plan" (what a trainer pays)** follow the glossary: "Tshaka dza vhupfumbudzi", "Mbadelo yaṋu ya
  ṅwedzi".
- **`ago.days`** is "#ḓ" and the column title "Reps" is "Ndovho.", for want of room (8 characters).
- **`language.offer.keep`** names Tshivenḓa ("Dzula kha Tshivenḓa"), as its note asks.
- **Relative times** put the past after ("maḓuvha a {0} o fhiraho") and the future as "nga murahu ha maḓuvha a {0}";
  minutes use "min.", as English does.
- Some error texts say less than the English to stay short: `requestExpiredTimePassed` drops "its time has passed",
  `freeTrialEndedSubscribe` and `planEndedSubscribeAgain` drop "to carry on", `help.contactSoon` drops "private".
  `pickTimeOnQuarter` names the minutes (00, 15, 30, 45).

## 4. Warnings left for the fixer (131)

Length, 83. Most are a few units over; the full sentence was kept where a shorter one lost meaning or broke the
glossary's fixed wording for the connection. The ones most likely to show on screen are `settings.status`
("Yo imiswa lwa tshifhinganyana" in a chip), `blocked.unblock`, `join.button`, `page.specialises`,
`page.withdrawConfirm`, `plan.history`, `live.saved.title` and `stories.next`.

`client.settings.biometric.failed`, `client.settings.blocked.empty.message`, `client.settings.blocked.unblock`,
`client.settings.blocked.unblocked`, `client.settings.blocked.unblockFailed`, `client.settings.profileRetry.message`,
`client.settings.trainers.title`, `client.social.chats.empty.invites`, `client.social.join.button`,
`client.social.post.rules.intro`, `client.social.post.shareFailed`, `client.social.reel.checkInternet`,
`client.social.stories.like`, `client.social.stories.next`, `client.trainers.ask.failed`,
`client.trainers.invite.acceptFailed`, `client.trainers.list.cardSpoken`, `client.trainers.list.empty`,
`client.trainers.page.askFailed`, `client.trainers.page.failed`, `client.trainers.page.message`,
`client.trainers.page.specialises`, `client.trainers.page.withdrawConfirm`, `client.trainers.page.withdrawFailed`,
`client.trainers.page.withdrawn`, `client.trainers.settings.leaveFailed`, `client.trainers.settings.seesTitle`,
`client.trainers.settings.status`, `client.trainers.week.blockSpoken`, `client.trainers.week.noHours`,
`client.trainers.week.pageFailed`, `client.trainers.week.summary`, `client.trainers.week.zoneNote`,
`client.workouts.history.best.heaviest`, `client.workouts.history.loadFailed`, `client.workouts.history.moreFailed`,
`client.workouts.live.checkConnection`, `client.workouts.live.failed.message`, `client.workouts.live.saved.lifted`,
`client.workouts.live.saved.title`, `client.workouts.log.failed.message`, `client.workouts.plan.ahead.carriesOn`,
`client.workouts.plan.history`, `client.workouts.plan.loadFailed`, `client.workouts.plan.program.line`,
`client.workouts.plan.restDay.message`, `client.workouts.plan.week.done`, `client.workouts.rest.addSpoken`,
`client.workouts.rest.sound`, `client.workouts.workout.niceWork`, `client.workouts.workout.undoTitle`,
`errors.app.offline`, `errors.app.saveFailed`, `errors.server.chooseOnOrOff`, `errors.server.enterPackPriceUp`,
`errors.server.markUpTime`, `errors.server.messageCancel`, `errors.server.messageCancelNoName`,
`errors.server.nothingSave`, `errors.server.onlyTrainerChange`, `errors.server.packEndsBeforeSession`,
`errors.server.packHoldsSessions`, `errors.server.packSessionsBookedOr`, `errors.server.pickDaysFromMonday`,
`errors.server.pickStartTimeLength`, `errors.server.pickTime`, `errors.server.pickTimeOnQuarter`,
`errors.server.seeUpWeeksAhead`, `errors.server.showDaysTime`, `errors.server.signInFirst`,
`errors.server.skipUpWeeks`, `errors.server.tickAllThreeBoxes`, `errors.server.trainerPausedSessionsMessage`,
`errors.server.trainerSaidNoLast`, `errors.server.typeFullNameSign`, `format.app.check.got`, `format.app.check.zones`,
`format.app.hours.badTime`, `format.app.hours.tooMany`, `format.app.money.unclear`, `format.app.page.regionNone`,
`format.app.zone.title`, `language.offer.question`.

Glossary, 43. Settings, Home, notifications, profile and Community Rules come in through a `{@key}` reference, which
the check does not resolve. "Rest of today", "in progress", "leave it out", "sets your baseline" and "sets of hours" are
other senses of the English word. "Join" a call is "dzhena", as the glossary says. "Swaye" and "pfumbudzwe nga" are forms
of the term, and "wa muthu nga eṱhe" follows "waṋu". The real departures are `profile.saved` ("Yo vhulungwa"),
`stories.unlike`, `list.sortTitle`, `list.sort.experienceDetail` (the noun left out for room) and the two "declined".

`client.settings.calendar.inCoach` (Settings); `client.settings.profile.saved` (profile);
`client.settings.rows.notifications` (notification); `client.settings.trainers.none.message` (Home);
`client.social.chats.empty.invites` (train with); `client.social.chats.empty.invites` (Home);
`client.social.join.button` (join); `client.social.join.spoken` (join); `client.social.post.rules.title` (Community
Rules); `client.social.post.storyIntro` (Home); `client.social.stories.unlike` (story); `client.start.signUp.codeNote`
(Home); `client.start.signUp.intro` (personal trainer); `client.start.signUp.inviteIntro` (Home);
`client.start.signUp.tickAgain` (tick off); `client.start.welcome.invite.text` (Home); `client.start.welcome.kicker`
(personal trainer); `client.trainers.ask.shares` (Settings); `client.trainers.invite.shares` (Settings);
`client.trainers.list.hasTrainer` (Settings); `client.trainers.list.openSettings` (Settings);
`client.trainers.list.sort.experienceDetail` (trainer); `client.trainers.list.sortTitle` (trainer);
`client.trainers.page.hasTrainer` (Settings); `client.trainers.page.isMe` (profile); `client.trainers.page.isMe`
(Settings); `client.trainers.week.bookHint` (booking); `client.trainers.week.daySpoken` (rest);
`client.trainers.week.emptyToday` (rest); `client.workouts.card.column.reps` (reps); `client.workouts.card.firstTime`
(sets); `client.workouts.live.conflict.kicker` (progress); `client.workouts.live.empty.title` (progress);
`client.workouts.plan.request.spoken` (decline); `client.workouts.plan.request.status` (decline);
`client.workouts.workout.undoTitle` (done); `errors.app.signedOut` (sign out); `errors.server.phoneNumberCantUsedOn`
(leave); `errors.server.planEndedSubscribeAgain` (plan); `errors.server.timeIsntOpenBooking` (booking);
`errors.server.voltrixCoachPlanIsnt` (plan); `format.app.hours.tooMany` (sets); `language.picker.later` (Settings).

Punctuation, 3: the "›" of two paths, as in English (`client.settings.calendar.inCoach`, `client.trainers.page.isMe`),
and the abbreviation "Ndovho." (`client.workouts.card.column.reps`).

Same as English, 2: `client.social.post.rules.title` (a reference) and `client.workouts.card.unit` ("kg", "lb").

## 5. For the conductor

- The style guide could name "nanga" for "choose/pick": group 3 also uses "khetha", and `pickHowPaid` here follows it.
- The style guide could say "Ho kundelwa u …" for "Couldn't …", so that all six groups agree.
- The glossary could add: photo, password, copy, paste, skip, discard, download, unlock, fingerprint, any day.
- The check could resolve `{@key}` references before the glossary comparison: at least 16 warnings here come from that.
- The brief's count for g5 (617) does not match the files (974); `groups.json` may be worth a look.
- The two translation commits carry the task's trailer, which names another model than the one that did the work
  (Claude Opus 5.6). This report's commit names the right one; pushed history was not rewritten.

English changes: none.
