# tr-ts-g5. Xitsonga (`ts`), group g5: report

Base e29db85. Handover commit c4db684ea6890980ddbd62adfaad1cf3965f62c8 on `worldwide-tr-ts-g5`.

## 1. What changed

The thirteen files of the group under `i18n/tr/ts/`, all `by: "mt"`: every message of g5 that is translated (the check
counts 895 keys; the group's 617 counts a repeated English text once). The messages marked `translate: false`
(`format.app.time.midnight`, `language.offer.english`, `language.start.failed`) have no entry. Nothing else is touched;
no English change.

## 2. Checks

| Check | Result |
|---|---|
| `node i18n/tools/check.mjs --locale ts --group 5` | pass: 895 translated, 0 missing, 0 stale, 0 broken, 0 errors, 162 warnings; exit 0, 4 s, 2026-12-29 06:17 UTC |

No screen was looked at and no native speaker has read the texts.

## 3. Hard choices

For the reviewer and native review; no settled word was found for these, and I am least sure of the ones marked (?).

- **On and off** (switches, reminders, sound): "lumeka" and "tima", as for a lamp or a phone.
- **Unlock** is "pfula" (open), since "khiyulula" may not be known to all; Locked is "Yi khiyiwile" (?).
- **Biometrics** has no everyday word: "xikandza kumbe rintiho" (face or finger). Fingerprint is "rintiho".
- **Paste** "Nameka" (?), **copy** "khopiya", **download** "dawuniloda", **browser** "burawuza", **button** "butoni",
  **time zone** "zoni ya nkarhi", **note** "notsi", **search** "lavisisa", **password** "phasiwedi": loans or plain words
  the glossary does not have.
- **Clipboard** is not named: "Ku hava khodi leyi u yi khopiyeke" (there is no code that you copied).
- **App** has no glossary word, so the sentences say "Voltrix" or leave it out.
- **Region** is "Tiko" (country), because the list holds countries; "xifundza" would be read as a province.
- **Theme** is "Xikirini" (screen) with "Xa munyama", "Xo vonakala", "Otomatiki". Appearance is "Malangutekelo" (?).
- **Colours**: Teal "Rihlaza ra wasi", Purple "Phepula", Pink "Pinki", Orange "Xilamula", Yellow "Xitshopana" (?).
- **Undo done today** is "Susa thiki" (take the tick off), which is what happens.
- **Any day** is "Siku rihi na rihi"; in the narrow column of the Plan tab "Rihi / na rihi" (12 of 12 graphemes).
- **New best** on its small chip is "Rhekhodo" only; "Rhekhodo leyintshwa" does not fit.
- **One-rep max** is "1RM ya le henhla", explained by the note under it.
- **Range with a rep word** ("8–12 reps"): the noun comes first in Xitsonga, so {repsFrom} moved inside the plural of
  {repsTo}: "ti-rep ta 8–12". `errors.server.packHoldsSessions` and `showDaysTime` do the same with {min}. The hyphen
  form uses the en dash, as the style guide asks for ranges.
- **Reminder** (`client.settings.reminder.on`, `onWeb`): "sexini leyi bukhiweke", without "every", for length.
- **Community Rules heading** (`post.rules.intro`): "agree to follow these rules:", because the rules under it are orders.
- **d, min** stay as they are (`ago.days`, `duration.minutes`): CLDR's `ts` units are "d", "h" and "min".
- **Relative times**: "masiku ya {0} lama hundzeke", "endzhaku ka masiku ya {0}"; minutes "{0} min. leti hundzeke". Month and
  weekday names are CLDR's own.

## 4. Warnings left (162)

**Clear by themselves once the other groups are merged (18).** The message quotes a label of another group by reference,
which still falls back to English: `client.settings.calendar.inCoach` "Settings"; `client.settings.rows.notifications` "notification"; `client.settings.trainers.none.message` "Home"; `client.social.chats.empty.invites` "Home"; `client.social.post.rules.title`; `client.social.post.rules.title` "Community Rules"; `client.social.post.storyIntro` "Home"; `client.start.signUp.codeNote` "Home"; `client.start.signUp.inviteIntro` "Home"; `client.start.welcome.invite.text` "Home"; `client.trainers.ask.shares` "Settings"; `client.trainers.invite.shares` "Settings"; `client.trainers.list.hasTrainer` "Settings"; `client.trainers.list.openSettings` "Settings"; `client.trainers.page.hasTrainer` "Settings"; `client.trainers.page.isMe` "profile"; `client.trainers.page.isMe` "Settings"; `language.picker.later` "Settings".

**Length (88).** Width units over budget. "Ringeta nakambe" (Try again) and "A swi kotekanga ku …" (Couldn’t …) are fixed
wording of the glossary and style guide and make about half of them; the others are close to the budget or lose meaning
when cut. Chips and buttons to look at on screen: `client.workouts.days.any`, `client.workouts.plan.request.status`,
`client.workouts.plan.week.done`, `client.workouts.live.saved.title`, `client.trainers.list.notTaking`,
`client.settings.saved`. All, as width/budget:
`client.settings.blocked.tryAgain` 11.2/10.7, `client.settings.blocked.unblockFailed` 32.7/29.2, `client.settings.help.contactSoon` 98.2/90.6, `client.settings.password.short` 26.8/26.0, `client.settings.profileRetry.tryAgain` 11.2/10.7, `client.settings.reminder.off` 27.5/27.1, `client.settings.reminder.on` 47.6/45.8, `client.settings.saved` 11.2/10.0, `client.settings.wait.calendar` 40.9/39.6, `client.settings.wait.profile` 35.0/33.3, `client.settings.wait.tryAgain` 11.2/10.7, `client.social.post.shareFailed` 35.0/30.2, `client.social.reel.tryAgain` 11.2/10.7, `client.social.reels.loadFailed` 26.0/20.8, `client.social.reels.tryAgain` 11.2/10.7, `client.social.stories.loadFailed` 26.8/22.9, `client.start.auth.email.enter` 18.6/17.7, `client.start.auth.password.short` 26.8/26.0, `client.start.lock.use` 35.7/33.3, `client.start.signUp.inviteIntro` 80.4/80.2, `client.trainers.ask.sent` 32.0/30.2, `client.trainers.code.continue` 10.4/10.0, `client.trainers.invite.acceptFailed` 57.3/55.2, `client.trainers.list.failed` 26.8/24.0, `client.trainers.list.notTaking` 25.3/24.6, `client.trainers.page.failed` 53.6/52.1, `client.trainers.page.unavailableTitle` 25.3/24.6, `client.trainers.page.withdrawFailed` 62.5/57.3, `client.trainers.settings.leaveFailed` 61.8/54.2, `client.trainers.tryAgain` 11.2/10.7, `client.trainers.week.blockSpoken` 29.8/18.7, `client.trainers.week.failed` 39.4/35.4, `client.trainers.week.next` 11.2/10.7, `client.trainers.week.noHours` 69.9/69.8, `client.trainers.week.pageFailed` 51.3/49.0, `client.trainers.week.zoneNote` 80.4/76.0, `client.workouts.days.any` 12.6/10.0, `client.workouts.history.loadFailed` 69.2/67.7, `client.workouts.history.moreFailed` 69.9/68.7, `client.workouts.history.tryAgain` 11.2/10.7, `client.workouts.live.saved.lifted` 10.4/10.0, `client.workouts.live.saved.title` 16.4/14.5, `client.workouts.live.tryAgain` 11.2/10.7, `client.workouts.log.tryAgain` 11.2/10.7, `client.workouts.plan.ahead.carriesOn` 28.3/26.0, `client.workouts.plan.loadFailed` 68.4/63.5, `client.workouts.plan.partFailed` 64.7/64.6, `client.workouts.plan.past.empty` 22.3/21.4, `client.workouts.plan.past.emptyMessage` 29.8/28.1, `client.workouts.plan.request.status` 11.2/10.0, `client.workouts.plan.tryAgain` 11.2/10.7, `client.workouts.plan.week.done` 11.2/10.0, `client.workouts.plan.week.spoken` 34.2/30.8, `client.workouts.rest.addSpoken` 15.6/14.3, `client.workouts.rest.sound` 15.6/11.9, `client.workouts.workout.loadFailed` 29.8/28.1, `errors.app.auth.linkExpired` 43.9/42.7, `errors.app.auth.notConfirmed` 54.3/54.2, `errors.app.code.forbidden` 29.0/28.1, `errors.app.offline` 64.0/62.5, `errors.app.tryAgain` 61.8/60.4, `errors.server.accountIsntReadyYet` 54.3/54.2, `errors.server.chooseOnOrOff` 20.1/17.7, `errors.server.freeTrialEndedSubscribe` 54.3/51.0, `errors.server.generic` 37.2/33.3, `errors.server.markUpTime` 27.5/22.9, `errors.server.messageCancel` 20.1/19.8, `errors.server.onlyVoltrixCoachAccount` 50.6/47.9, `errors.server.packEndsBeforeSession` 37.2/36.5, `errors.server.packSessionsBookedOr` 69.2/56.2, `errors.server.pickDayInSame` 56.5/55.2, `errors.server.pickEndDateFrom` 49.1/44.8, `errors.server.pickLastDayWithin` 52.8/44.8, `errors.server.pickMondayFromWeek` 49.1/46.9, `errors.server.pickStartTimeLength` 58.0/57.3, `errors.server.programTooBigCopy` 34.2/33.3, `errors.server.showDaysTime` 27.5/26.0, `errors.server.skipUpWeeks` 22.3/18.7, `format.app.check.expected` 14.1/13.4, `format.app.check.got` 8.9/6.0, `format.app.check.notRun` 11.2/10.0, `format.app.hours.badTime` 51.3/43.7, `format.app.hours.tooMany` 26.8/24.0, `format.app.money.unclear` 25.3/25.0, `format.app.page.kept` 73.7/68.7, `format.app.sleep.notLogged` 11.9/11.2, `format.cldr.relative.hour.past.other` 18.6/18.0, `language.picker.continue` 10.4/10.0.

**Glossary (51).** The term is there in a form that the stem match misses ("suriwa" for "sula", "vikaka" for "vika",
"bukheriwi" for "bukha"), or the English word has another meaning there ("in progress", "set of hours", "the rest of today"):
`client.settings.delete.deleting` "delete"; `client.settings.delete.owner` "remove"; `client.settings.profile.photo.removed` "remove"; `client.settings.profile.saved` "profile"; `client.settings.reminder.blockedWeb` "block"; `client.social.join.button` "join"; `client.social.join.button` "video call"; `client.social.join.spoken` "join"; `client.social.post.uploading` "done"; `client.social.stories.likesSpokenUnknown` "likes"; `client.start.forgot.enter` "sign up"; `client.start.welcome.trainer.lead` "personal trainer"; `client.trainers.ask.shares` "log"; `client.trainers.invite.shares` "log"; `client.trainers.settings.archived` "leave"; `client.trainers.week.daySpoken` "rest"; `client.trainers.week.emptyDay` "booked"; `client.trainers.week.emptyToday` "booked"; `client.trainers.week.emptyToday` "rest"; `client.workouts.card.firstTime` "sets"; `client.workouts.finish.checkSets` "tick off"; `client.workouts.history.best.e1rm` "reps"; `client.workouts.history.e1rmNote` "reps"; `client.workouts.live.conflict.kicker` "progress"; `client.workouts.live.discard.message` "tick off"; `client.workouts.live.discard.messageNamed` "tick off"; `client.workouts.live.empty.title` "progress"; `client.workouts.log.deleteMessage` "remove"; `client.workouts.plan.declined.title` "booked"; `client.workouts.plan.restDay.message` "rest day"; `client.workouts.plan.sessions.empty` "booked"; `client.workouts.plan.sessions.emptyMessage` "booked"; `client.workouts.workout.undoTitle` "done"; `errors.app.signedOut` "sign out"; `errors.app.store.noMoreFreeDays` "free days"; `errors.server.bookedLotTodayTry` "booked"; `errors.server.cantReport` "report"; `errors.server.cantReportYourself` "report"; `errors.server.checkInNoLonger` "check-in"; `errors.server.clientCantBooked` "booked"; `errors.server.clientWithdrewRequest` "withdraw"; `errors.server.habitsLoggedLastMonth` "log"; `errors.server.packSessionsBookedOr` "done"; `errors.server.phoneNumberCantUsedOn` "leave"; `errors.server.pickHowPaid` "paid"; `errors.server.sentLotReportsToday` "report"; `errors.server.tickAllThreeBoxes` "accept"; `errors.server.timeTooSoonBook` "book"; `errors.server.voltrixCoachAccountDelete` "delete"; `format.app.hours.tooMany` "sets"; `format.app.sleep.notLogged` "log". Four are choices: `join.button` "Nghena eka vhidiyo" (the full term does not fit; the spoken label has
it), `welcome.trainer.lead` "muleteri" (as the glossary note says for the apps), `tickAllThreeBoxes` "pfumela" (the glossary note
on `accept`), `profile.saved` "Yi hlayisiwile" (chip).

**Punctuation (2)** `client.settings.calendar.inCoach`, `client.trainers.page.isMe`: the "›" of a menu path, as in the English.
**Same as English (3 besides the Community Rules reference)** `client.social.ago.days`, `client.workouts.card.unit`,
`format.app.duration.minutes`: units.

## 5. For the conductor

- Glossary `ts`: worth adding on/off (lumeka, tima), password, paste, copy, download, browser, button, search, time zone, note and
  app, so the six groups agree; `same` could take "min", "d", "kg" and "lb".
- Compare the other `ts` groups for these same words, since each translator had to choose alone.
- `errors.server.sessionMarkedDoneOr` and `sessionMarkedPaidMark` quote the labels “Endliwile”, “Ku nga ti”, “Hakeriwile” and
  “A yi si hakeriwa” from the glossary: check them against the coach's labels.
- `errors.server.alreadyTrainerChangeLeave` names Settings in plain words ("Malulamiselo"), as the English does.
- Commit trailers: these commits name Claude Opus 5.6, the model that ran, by the agent's own attribution instruction, not the
  Fable 5.1 line of the task text (TRAINS.md, "Notes for Train 5" allows it).
