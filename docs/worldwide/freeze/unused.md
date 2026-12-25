# Catalogue keys that no screen showed

FZ-s, on `worldwide` at 617f8d6. Every state of both apps (793 in Voltrix Coach, 653 in Voltrix) was opened with each
message drawn as its number, at 360, and 179 and 159 of them again at 1280. A key counts as shown when it is on the page
at the moment the sweep records it, with no request out: in the text, a dialog, a spoken label or a field's example.

- **4,477 keys** in the English catalogue.
- **3,185** showed on a screen, **78** more inside a message that quotes them.
- **26** more showed in `en-XA`, where a numbered page can't tell: listed below.
- **1,176** are in no recording and are **used off screen**: each is below with its place. 39 of them were drawn for a
  moment while a state opened.
- **12** are **unused**: only code that nothing calls refers to them.

"Used off screen" means that code which runs refers to the key. For the first two sections under it and for "In a state
that no harness state opens" it also means that nobody has seen that text in a pseudo-locale yet, so its layout is
unproven. Lines are those of 617f8d6; a place without a path before it is in `apps/<app>/src/`.

## Unused (12)

No other message quotes these, and nothing in either app calls the function named. Delete the key and the function
together, with the function's tests where it has some.

| Key | Only used by, at the line of its `t()` |
|---|---|
| `coach.money.owed.items` | `itemCount`, `apps/coach/src/lib/paid.ts:150` |
| `coach.money.owed.since` | `owedWords`, `apps/coach/src/lib/paid.ts:140` |
| `coach.programs.weeks` | `weeksLabel`, `apps/coach/src/lib/programs.ts:107` |
| `coach.programs.daysPerWeek` | `daysLabelShort`, `apps/coach/src/lib/programs.ts:112` |
| `coach.records.plan.everyDay` | `daysLabel`, `apps/coach/src/lib/plans.ts:49` |
| `coach.records.plan.dayList.separator` | `daysLabel`, `apps/coach/src/lib/plans.ts:53` |
| `coach.start.plan.trialLeft` | `trialLeft`, `apps/coach/src/lib/access.ts:64` |
| `format.app.weight.written` | `weightLabel`, `apps/client/src/lib/units.ts:179` |
| `format.app.weight.about` | `weightLabel`, `apps/client/src/lib/units.ts:189` |
| `format.app.weight.aboutRange` | `weightLabel`, `apps/client/src/lib/units.ts:188` |
| `format.app.hours.closedEveryDay` | `hoursSummary`, `apps/coach/src/lib/hours.ts:123` |
| `shared.food.servings` | `formatAmount`, `apps/coach/src/lib/food.ts:247` and `apps/client/src/lib/food.ts:247` |

## Shown, where a numbered page can't tell (26)

| Key | How | Seen in |
|---|---|---|
| `client.start.welcome.trainer.lead` | an argument of another message | client `blocks-link-expired` |
| `client.start.welcome.trainer.link` | an argument of another message | client `blocks-link-expired` |
| `client.start.paste.lead` | an argument of another message | client `announcements-home-arabic` |
| `client.start.signIn.newHere.lead` | an argument of another message | client `sign-in` |
| `client.start.signIn.newHere.link` | an argument of another message | client `sign-in` |
| `client.start.signUp.haveAccount.lead` | an argument of another message | client `blocks-sign-up-refused` |
| `client.start.signUp.haveAccount.link` | an argument of another message | client `blocks-sign-up-refused` |
| `client.start.signUp.confirmed.lead` | an argument of another message | client `start-sign-up-check-email` |
| `client.start.signUp.confirmed.link` | an argument of another message | client `start-sign-up-check-email` |
| `coach.start.signIn.newHere.lead` | an argument of another message | coach `sign-in` |
| `coach.start.signIn.newHere.link` | an argument of another message | coach `sign-in` |
| `coach.start.signUp.haveAccount.lead` | an argument of another message | coach `blocks-sign-up-refused` |
| `coach.start.signUp.haveAccount.link` | an argument of another message | coach `blocks-sign-up-refused` |
| `coach.start.signUp.checkEmail.confirmed.lead` | an argument of another message | coach `start-sign-up-check-email` |
| `coach.start.signUp.checkEmail.confirmed.link` | an argument of another message | coach `start-sign-up-check-email` |
| `legal.chrome.account.notYours` | an argument of another message | coach and client `legal-gate-all` |
| `legal.chrome.account.signOut` | an argument of another message | coach and client `legal-gate-all` |
| `errors.server.bookOwnTrainerOnly` | a refusal | client `booking-book-not-mine` |
| `errors.server.sentRequestsTodayTry` | a refusal | coach and client `social-report-refused` |
| `errors.server.packSessionsBookedOr` | a refusal | coach `money-pack-taken` |
| `errors.app.cantMakeAccount` | a refusal | coach and client `blocks-sign-up-refused` |
| `shared.social.share.refused` | a refusal | coach and client `social-share-refused` |
| `shared.social.share.sendFailed` | a failure | coach and client `social-share-failed` |
| `legal.chrome.inEnglish` | only when the language is not English | coach and client `legal-reader-community` |
| `legal.chrome.short.shownInEnglish` | only when the language is not English | coach and client `legal-gate-all` |
| `format.app.sleep.notLogged` | an argument of another message | client `habits-empty-day` |

# Used off screen (1,176)

## Only while a request is out (30)

A sweep records a page once no request is out, so none of these is in a recording: a busy button, a line that says what
is being done, or what stands in for an answer that has not come. The keys named “loading” are spoken labels of an empty
placeholder.

| Key | Place |
|---|---|
| `client.health.row.off` | client `lib/health/settings-row.ts:17` |
| `client.settings.delete.deleting` | client `components/delete-account.tsx:71` |
| `client.trainers.list.locating` | client `app/(app)/trainers/index.tsx:303` |
| `client.workouts.video.downloading` | client `components/plan-video.tsx:90` |
| `coach.calendar.form.clash.checking` | coach `components/session-form.tsx:566` |
| `coach.calendar.form.until.day` | coach `components/session-form.tsx:433` |
| `coach.clients.invite.loading` | coach `components/invite-sheet.tsx:307` |
| `coach.clients.invite.sending` | coach `components/invite-sheet.tsx:364` |
| `coach.home.loading` | coach `app/(app)/(tabs)/index.tsx:809` |
| `coach.money.earnings.loading` | coach `app/(app)/earnings.tsx:286` |
| `coach.programs.give.addingToPrograms` | coach `components/give-program-sheet.tsx:223` |
| `coach.programs.give.loading` | coach `components/give-program-sheet.tsx:544` |
| `coach.records.loading` | coach `app/(app)/clients/[id]/index.tsx:728` |
| `coach.records.stat.week` | coach `components/client-overview.tsx:869` |
| `coach.records.stat.weekSpoken` | coach `components/client-overview.tsx:870` |
| `coach.settings.rows.booking.subtitle` | coach `lib/settings-rows.ts:147` |
| `coach.settings.rows.calendar.subtitle` | coach `lib/settings-rows.ts:164` |
| `shared.account.code.sending` | both apps `components/email-code.tsx:302` |
| `shared.account.signOutOthers.busy` | both apps `components/sign-out-others.tsx:43` |
| `shared.blocks.loading` | coach `app/(app)/sessions/[id].tsx:1072`, coach `app/(app)/settings/privacy.tsx:32`, 15 more |
| `shared.chat.bubble.mine.reelPlain` | both apps `app/(app)/chat/[id].tsx:786` |
| `shared.chat.bubble.theirs.reelPlain` | both apps `app/(app)/chat/[id].tsx:787` |
| `shared.chat.call.status.calling` | both apps `app/(app)/call.tsx:736` |
| `shared.chat.call.status.connecting` | both apps `app/(app)/call.tsx:742` |
| `shared.chat.chat.loading` | both apps `app/(app)/chat/[id].tsx:680` |
| `shared.chat.line.spoken` | both apps `app/(app)/chat/[id].tsx:816` |
| `shared.chat.person.chat` | both apps `lib/chat.ts:203` |
| `shared.social.comments.loading` | both apps `components/comments-sheet.tsx:390` |
| `shared.social.comments.posting` | both apps `components/comments-sheet.tsx:643` |
| `shared.social.share.opening` | both apps `components/share-sheet.tsx:22` |

## Drawn for a moment, and gone before the recording (9)

| Key | Place | Why no recording has it |
|---|---|---|
| `client.home.email.copied` | client `app/(app)/(tabs)/index.tsx:1137` | in place of “Copy”, for some seconds after a press |
| `client.home.email.copiedSpoken` | client `app/(app)/(tabs)/index.tsx:1141` | spoken, for some seconds after a press |
| `client.workouts.video.fileName` | client `lib/workout-videos.ts:30` | never on the page: the name of the downloaded file |
| `coach.clients.invite.title` | coach `components/invite-sheet.tsx:73` | the sheet’s title, in states that go on to close it |
| `coach.frame.title.allTrainers` | coach `app/(app)/_layout.tsx:120` | the page sends the person on at once |
| `coach.records.booking.paused` | coach `components/client-overview.tsx:689` | until the client is unpaused, which the state does |
| `coach.settings.saved` | coach `components/settings-parts.tsx:156` | a short message |
| `shared.account.code.resend` | both apps `components/email-code.tsx:313` | after the countdown; the state presses it |
| `shared.food.scan.title` | both apps `components/barcode-scanner.tsx:118` | before the number is typed, which the states do |

## The answer to an action: an error, a refusal or a short message (119)

Shown after a button is pressed or a page loads, and the request fails or finishes. Many states of the harness do get
such an answer; none gets these.

| Key | Place |
|---|---|
| `client.booking.book.failed` | client `app/(app)/book.tsx:269` |
| `client.booking.sheet.cancelFailed` | client `components/session-sheet.tsx:130` |
| `client.booking.waiting.withdrawn` | client `components/waiting-sheet.tsx:66` |
| `client.booking.waiting.withdrawFailed` | client `components/waiting-sheet.tsx:72` |
| `client.food.search.failed` | client `app/(app)/nutrition/search.tsx:82` |
| `client.food.search.openFailed` | client `app/(app)/nutrition/search.tsx:107` |
| `client.food.scan.failed` | client `app/(app)/nutrition/scan.tsx:50` |
| `client.home.withdraw.failed` | client `app/(app)/(tabs)/index.tsx:612` |
| `client.home.today.saved` | client `components/today-card.tsx:295` |
| `client.progress.health.removed` | client `app/(app)/health.tsx:220` |
| `client.progress.health.removeFailed` | client `app/(app)/health.tsx:224` |
| `client.progress.photos.camera` | client `lib/progress.ts:346` |
| `client.progress.photos.unreadable` | client `lib/progress.ts:360` |
| `client.progress.photos.full` | client `lib/progress.ts:379` |
| `client.progress.photos.uploadFailed` | client `lib/progress.ts:381` |
| `client.progress.photos.saveFailed` | client `lib/progress.ts:403` |
| `client.progress.photos.profileUnreadable` | client `lib/photo.ts:39` |
| `client.progress.photos.olderFailed` | client `app/(app)/progress/photos.tsx:139` |
| `client.progress.photos.addFailed` | client `app/(app)/progress/photos.tsx:174` |
| `client.progress.photos.deleteFailed` | client `app/(app)/progress/photos.tsx:208` |
| `client.settings.biometric.reason` | client `components/settings-parts.tsx:374` |
| `client.settings.biometric.failed` | client `components/settings-parts.tsx:375` |
| `client.settings.profile.photo.saved` | client `components/settings-parts.tsx:203` |
| `client.social.media.camera` | client `lib/media.ts:72` |
| `client.social.media.photoUnreadable` | client `lib/media.ts:92` |
| `client.social.media.tooLong` | client `lib/media.ts:110` |
| `client.trainers.ask.failed` | client `components/ask-sheet.tsx:75` |
| `client.trainers.invite.declineFailed` | client `components/invite-card.tsx:170` |
| `client.trainers.settings.leaveFailed` | client `app/(app)/settings/trainer/[id].tsx:111` |
| `client.trainers.list.failed` | client `app/(app)/trainers/index.tsx:106` |
| `client.trainers.page.emailCopied` | client `app/(app)/trainers/[id].tsx:271` |
| `client.trainers.page.withdrawFailed` | client `app/(app)/trainers/[id].tsx:503` |
| `client.workouts.workout.loadFailed` | client `app/(app)/workouts/[id].tsx:106` |
| `client.workouts.video.saveFailed` | client `components/plan-video.tsx:45` |
| `client.workouts.live.checkConnection` | client `app/(app)/workouts/live.tsx:386` |
| `client.workouts.history.moreFailed` | client `app/(app)/workouts/history.tsx:112` |
| `client.workouts.log.deleteFailed` | client `app/(app)/workouts/log/[id].tsx:94` |
| `coach.booking.saveFailed` | coach `app/(app)/settings/booking.tsx:205` |
| `coach.booking.zoneUnknown` | coach `app/(app)/settings/booking.tsx:204` |
| `coach.booking.tooLong` | coach `app/(app)/settings/booking.tsx:219` |
| `coach.calendar.toMark.saveFailed` | coach `components/to-mark-sheet.tsx:81` |
| `coach.calendar.repeat.endFailed` | coach `components/repeat-sheet.tsx:137` |
| `coach.calendar.repeat.endedLeft` | coach `components/repeat-sheet.tsx:146` |
| `coach.calendar.session.markedToast` | coach `app/(app)/sessions/[id].tsx:237` |
| `coach.calendar.session.moveFailed` | coach `app/(app)/sessions/[id].tsx:378` |
| `coach.calendar.session.stopFailed` | coach `app/(app)/sessions/[id].tsx:442` |
| `coach.calendar.session.price.saveFailed` | coach `app/(app)/sessions/[id].tsx:1029` |
| `coach.calendar.session.price.changeFailed` | coach `app/(app)/sessions/[id].tsx:1042` |
| `coach.calendar.form.error.title` | coach `components/session-form.tsx:348` |
| `coach.calendar.form.error.time` | coach `components/session-form.tsx:349` |
| `coach.calendar.form.error.lastDay` | coach `components/session-form.tsx:351` |
| `coach.calendar.form.error.checking` | coach `components/session-form.tsx:352` |
| `coach.calendar.form.error.allClash` | coach `components/session-form.tsx:353` |
| `coach.clients.invite.notReady` | coach `components/invite-sheet.tsx:129` |
| `coach.clients.invite.failed` | coach `components/invite-sheet.tsx:136` |
| `coach.clients.invite.sendFailed` | coach `components/invite-sheet.tsx:236` |
| `coach.clients.person.answerFailed` | coach `components/person-sheet.tsx:133` |
| `coach.money.saveFailed` | coach `app/(app)/settings/prices.tsx:144`, coach `components/mark-paid-sheet.tsx:133`, 3 more |
| `coach.money.undoFailed` | coach `components/mark-paid-sheet.tsx:145`, coach `components/pay-sheet.tsx:106` |
| `coach.money.ends.missing` | coach `components/pack-sheet.tsx:136`, coach `components/sell-pack-sheet.tsx:181` |
| `coach.money.pack.removeFailed` | coach `components/pack-sheet.tsx:169` |
| `coach.money.earnings.fillFailed` | coach `app/(app)/earnings.tsx:218` |
| `coach.money.prices.fillFailed` | coach `app/(app)/settings/prices.tsx:185` |
| `coach.nutrition.plan.wholeNumbers` | coach `components/client-nutrition.tsx:140` |
| `coach.nutrition.plan.saveFailed` | coach `components/client-nutrition.tsx:169` |
| `coach.nutrition.plan.removeFailed` | coach `components/client-nutrition.tsx:187`, coach `lib/nutrition.ts:56` |
| `coach.nutrition.check.searchFailed` | coach `app/(app)/nutrition/check.tsx:28` |
| `coach.nutrition.check.openFailed` | coach `app/(app)/nutrition/check.tsx:41` |
| `coach.nutrition.scan.failed` | coach `app/(app)/nutrition/scan.tsx:29` |
| `coach.programs.video.addFailed` | coach `components/workout-video.tsx:84` |
| `coach.programs.video.error.camera` | coach `lib/workout-videos.ts:88` |
| `coach.programs.video.error.photo` | coach `lib/workout-videos.ts:97` |
| `coach.programs.video.error.tooLong` | coach `lib/workout-videos.ts:105` |
| `coach.programs.video.error.type` | coach `lib/workout-videos.ts:109` |
| `coach.programs.video.error.upload` | coach `lib/workout-videos.ts:132` |
| `coach.records.photo.unreadable` | coach `lib/photo.ts:38` |
| `coach.settings.visibility.saveFailed` | coach `components/visibility.tsx:32` |
| `coach.settings.biometric.reason` | coach `components/settings-parts.tsx:389` |
| `coach.settings.biometric.failed` | coach `components/settings-parts.tsx:390` |
| `coach.settings.profile.photo.saved` | coach `components/profile-editor.tsx:62` |
| `coach.social.media.camera` | coach `lib/media.ts:72` |
| `coach.social.media.photoUnreadable` | coach `lib/media.ts:92` |
| `coach.social.media.tooLong` | coach `lib/media.ts:110` |
| `coach.start.signUp.email.enter` | coach `app/(auth)/sign-up.tsx:51` |
| `coach.start.save.tooLong` | coach `lib/save-error.ts:18` |
| `errors.app.timeout` | both apps `lib/error-lookup.ts:39` |
| `errors.app.signedOut` | both apps `lib/error-lookup.ts:40` |
| `errors.app.suspended` | coach `lib/access.ts:72`, both apps `lib/error-lookup.ts:41`, 2 more |
| `errors.app.gate.maintenance` | both apps `lib/error-lookup.ts:43` |
| `errors.app.gate.update` | both apps `lib/error-lookup.ts:44` |
| `errors.app.auth.exists` | both apps `lib/error-lookup.ts:64` |
| `errors.app.auth.passwordShort` | both apps `lib/error-lookup.ts:45` |
| `errors.app.auth.samePassword` | both apps `lib/error-lookup.ts:66` |
| `errors.app.auth.weakPassword` | both apps `lib/error-lookup.ts:67` |
| `errors.app.auth.signupsOff` | both apps `lib/error-lookup.ts:69` |
| `errors.app.auth.tooMany` | both apps `lib/error-lookup.ts:70` |
| `errors.app.auth.linkExpired` | both apps `lib/error-lookup.ts:71` |
| `errors.app.code.duplicate` | both apps `lib/error-lookup.ts:84` |
| `errors.app.code.inUse` | both apps `lib/error-lookup.ts:85` |
| `errors.app.code.notAllowed` | both apps `lib/error-lookup.ts:86` |
| `errors.app.code.tooLong` | both apps `lib/error-lookup.ts:87` |
| `errors.app.code.badInput` | both apps `lib/error-lookup.ts:88` |
| `errors.app.code.forbidden` | both apps `lib/error-lookup.ts:89` |
| `errors.app.code.slow` | both apps `lib/error-lookup.ts:90` |
| `errors.app.code.notFound` | both apps `lib/error-lookup.ts:91` |
| `errors.app.store.noMoreFreeDays` | coach `lib/access.ts:80`, both apps `lib/error-lookup.ts:46`, 1 more |
| `errors.app.store.onlyCoach` | both apps `lib/error-lookup.ts:48` |
| `errors.app.checkNumbers` | client `lib/errors.ts:80` |
| `shared.account.code.openMail` | both apps `components/email-code.tsx:324` |
| `shared.calendarLink.toast.copyFailed` | both apps `components/calendar-link-page.tsx:122` |
| `shared.calendarLink.toast.addElsewhere` | both apps `components/calendar-link-page.tsx:128` |
| `shared.chat.photo.allowCamera` | both apps `lib/chat-photo.ts:38` |
| `shared.chat.photo.unreadable` | both apps `lib/chat-photo.ts:52` |
| `shared.food.sheet.removeFailed` | both apps `components/food-sheet.tsx:143` |
| `shared.food.sheet.noCalories` | both apps `components/food-sheet.tsx:262`, client `lib/nutrition.ts:34` |
| `shared.notify.settings.saveFailed` | both apps `components/notification-settings.tsx:62`, both apps `lib/push-choices.ts:19` |
| `shared.social.actionFailed` | both apps `components/comments-sheet.tsx:286`, both apps `components/post-menu.tsx:84` |
| `shared.social.report.sendFailed` | both apps `components/report-sheet.tsx:129` |
| `shared.social.report.commentGone` | both apps `lib/social.ts:115` |

## Questions with buttons (44)

Buttons and texts of a system question (`Alert.alert`). The harness browser answers the question itself, so its button
labels are never drawn.

| Key | Place |
|---|---|
| `client.booking.waiting.withdrawConfirm` | client `components/waiting-sheet.tsx:59` |
| `client.home.withdraw.confirm` | client `app/(app)/(tabs)/index.tsx:603` |
| `client.progress.health.removeAction` | client `app/(app)/health.tsx:213` |
| `client.progress.weight.removeAction` | client `app/(app)/progress/index.tsx:243` |
| `client.settings.delete.ask.confirm` | client `components/delete-account.tsx:30` |
| `client.trainers.settings.leaveConfirm` | client `app/(app)/settings/trainer/[id].tsx:98` |
| `client.trainers.page.withdrawConfirm` | client `app/(app)/trainers/[id].tsx:489` |
| `client.workouts.log.deleteConfirm` | client `app/(app)/workouts/log/[id].tsx:85` |
| `coach.booking.addFirst.title` | coach `app/(app)/settings/booking.tsx:190` |
| `coach.booking.addFirst.body` | coach `app/(app)/settings/booking.tsx:191` |
| `coach.booking.addFirst.confirm` | coach `app/(app)/settings/booking.tsx:192` |
| `coach.calendar.repeat.removeAsk.title` | coach `components/repeat-sheet.tsx:123` |
| `coach.calendar.repeat.removeAsk.body` | coach `components/repeat-sheet.tsx:124` |
| `coach.calendar.repeat.removeAsk.confirm` | coach `components/repeat-sheet.tsx:125` |
| `coach.calendar.session.deleteAsk.confirm` | coach `app/(app)/sessions/[id].tsx:270` |
| `coach.calendar.session.stopAsk.confirm` | coach `app/(app)/sessions/[id].tsx:419` |
| `coach.clients.add.same.confirm` | coach `app/(app)/clients/new.tsx:31` |
| `coach.clients.add.archived.confirm` | coach `app/(app)/clients/new.tsx:44` |
| `coach.exercises.form.deleteConfirm` | coach `app/(app)/exercises/new.tsx:130` |
| `coach.money.earnings.fill.confirm` | coach `app/(app)/earnings.tsx:208` |
| `coach.money.prices.change.confirm` | coach `app/(app)/settings/prices.tsx:117` |
| `coach.money.prices.fill.confirm` | coach `app/(app)/settings/prices.tsx:179` |
| `coach.nutrition.plan.removeConfirm` | coach `components/client-nutrition.tsx:179` |
| `coach.programs.program.removeSlot.confirm` | coach `app/(app)/programs/[id].tsx:234` |
| `coach.programs.workout.removeItem.confirm` | coach `app/(app)/workouts/[id].tsx:202` |
| `coach.programs.video.cancel` | coach `components/workout-video.tsx:44` |
| `coach.programs.video.remove.title` | coach `components/workout-video.tsx:92` |
| `coach.programs.video.remove.message` | coach `components/workout-video.tsx:93` |
| `coach.programs.video.remove.confirm` | coach `components/workout-video.tsx:94` |
| `coach.records.same.confirm` | coach `app/(app)/clients/[id]/index.tsx:529` |
| `coach.records.archive.confirm` | coach `app/(app)/clients/[id]/index.tsx:268` |
| `coach.records.plan.takeOff.confirm` | coach `components/client-plan.tsx:233` |
| `coach.records.plan.remove.confirm` | coach `components/client-plan.tsx:260` |
| `coach.settings.delete.ask.confirm` | coach `components/delete-account.tsx:30` |
| `shared.account.signOutOthers.confirm` | both apps `components/sign-out-others.tsx:23` |
| `shared.account.links.switch.confirm` | both apps `lib/auth-links.ts:82` |
| `shared.blocks.leave.leave` | both apps `lib/leave-guard.ts:16` |
| `shared.calendarLink.confirmNew.button` | both apps `components/calendar-link-page.tsx:102` |
| `shared.chat.chat.cancel` | both apps `app/(app)/chat/[id].tsx:435` |
| `shared.chat.chat.delete.action` | both apps `app/(app)/chat/[id].tsx:410` |
| `shared.chat.call.leave.declineTitle` | both apps `app/(app)/call.tsx:629` |
| `shared.chat.call.leave.endTitle` | both apps `app/(app)/call.tsx:629` |
| `shared.social.block.confirm` | both apps `components/comments-sheet.tsx:331`, both apps `components/post-menu.tsx:108`, 1 more |
| `shared.social.deleteAsk.confirm` | both apps `components/comments-sheet.tsx:300`, both apps `components/post-menu.tsx:94` |

## Names of pages behind the header (16)

The title or back button name that a phone's header uses while a page opens; the page then sets its own title or none.

| Key | Place |
|---|---|
| `client.home.frame.back` | client `app/(app)/_layout.tsx:65` |
| `client.home.frame.title.trainer` | client `app/(app)/_layout.tsx:82` |
| `client.home.frame.title.units` | client `app/(app)/_layout.tsx:86` |
| `client.home.frame.title.workout` | client `app/(app)/_layout.tsx:97` |
| `client.home.frame.title.newPost` | client `app/(app)/_layout.tsx:119` |
| `coach.frame.back` | coach `app/(app)/_layout.tsx:61` |
| `coach.frame.title.client` | coach `app/(app)/_layout.tsx:86` |
| `coach.frame.title.sessions` | coach `app/(app)/_layout.tsx:97` |
| `coach.frame.title.money` | coach `app/(app)/_layout.tsx:98` |
| `coach.frame.title.healthForm` | coach `app/(app)/_layout.tsx:99` |
| `coach.frame.title.units` | coach `app/(app)/_layout.tsx:108` |
| `coach.frame.title.owed` | coach `app/(app)/_layout.tsx:123` |
| `coach.frame.title.workout` | coach `app/(app)/_layout.tsx:137` |
| `coach.frame.title.program` | coach `app/(app)/_layout.tsx:142` |
| `coach.frame.title.template` | coach `app/(app)/_layout.tsx:145` |
| `coach.frame.title.newPost` | coach `app/(app)/_layout.tsx:165` |

## For the screen reader: hints (12)

`accessibilityHint`, which the browser build does not put in the page. VoiceOver and TalkBack read them.

| Key | Place |
|---|---|
| `client.booking.row.opens` | client `components/session-row.tsx:129` |
| `client.food.diary.rowHint` | client `app/(app)/(tabs)/nutrition.tsx:424` |
| `client.food.plan.hint` | client `app/(app)/(tabs)/nutrition.tsx:500` |
| `client.home.waiting.hint` | client `app/(app)/(tabs)/index.tsx:875` |
| `client.home.next.hint` | client `app/(app)/(tabs)/index.tsx:1047` |
| `client.trainers.week.bookHint` | client `components/trainer-week.tsx:444` |
| `client.workouts.plan.request.hint` | client `app/(app)/(tabs)/plan.tsx:945` |
| `coach.home.upNext.hint` | coach `app/(app)/(tabs)/index.tsx:1012` |
| `coach.home.request.hint` | coach `components/request-rows.tsx:90` |
| `coach.settings.visibility.ghost.noteHint` | coach `components/visibility.tsx:103` |
| `shared.account.email.hint` | both apps `components/change-email.tsx:58` |
| `shared.blocks.verified.hint` | both apps `components/verified-badge.tsx:110` |

## For the screen reader (22)

Accessibility labels of parts that no state shows, or that the browser gives no element.

| Key | Place |
|---|---|
| `client.settings.biometric.title` | client `components/settings-parts.tsx:355` |
| `client.social.stories.profile` | client `app/(app)/stories/[author].tsx:290` |
| `client.trainers.circle.spoken` | client `components/trainer-circle.tsx:53` |
| `client.trainers.page.reel` | client `app/(app)/trainers/[id].tsx:419` |
| `client.workouts.plan.pack.spoken` | client `app/(app)/(tabs)/plan.tsx:991` |
| `coach.exercises.form.videoPlay` | coach `app/(app)/exercises/new.tsx:211` |
| `coach.programs.stepper.value` | coach `components/stepper.tsx:56` |
| `coach.programs.video.useAnotherSpoken` | coach `components/workout-video.tsx:155` |
| `coach.records.emailLabel` | coach `components/client-overview.tsx:623` |
| `coach.records.booking.loading` | coach `components/client-overview.tsx:680` |
| `coach.records.log.recordSpoken` | coach `components/client-training-log.tsx:146` |
| `coach.records.log.newBest` | coach `components/client-training-log.tsx:274` |
| `coach.settings.subscription.spokenNone` | coach `app/(app)/settings/index.tsx:145` |
| `coach.settings.biometric.title` | coach `components/settings-parts.tsx:370` |
| `format.app.money.spoken` | coach `lib/money.ts:110` |
| `shared.blocks.password.hide` | both apps `components/ui.tsx:532` |
| `shared.blocks.photo.none` | both apps `components/avatar.tsx:39` |
| `shared.calendarLink.loading` | both apps `components/calendar-link-page.tsx:134` |
| `shared.social.seeProfile` | both apps `components/comments-sheet.tsx:653`, both apps `components/reel-view.tsx:135` |
| `shared.social.reel.soundOff` | both apps `components/reel-view.tsx:104` |
| `shared.social.share.sentTo` | both apps `components/share-sheet.tsx:235` |
| `shared.social.video.player` | both apps `components/video-viewer.tsx:93` |

## Reminders on the phone (4)

Notifications that the app schedules itself.

| Key | Place |
|---|---|
| `client.booking.reminder.title` | client `lib/reminders.ts:57` |
| `client.booking.reminder.body` | client `lib/reminders.ts:62` |
| `coach.calendar.reminder.title` | coach `lib/reminders.ts:58` |
| `coach.calendar.reminder.body` | coach `lib/reminders.ts:59` |

## Notifications on the phone: channels, questions and the rest timer (18)

Shown in the phone's settings, in a notification, or in the question before the phone's own. The browser build has none
of them.

| Key | Place |
|---|---|
| `shared.notify.channel.messages` | both apps `lib/push-app.ts:12` |
| `shared.notify.channel.calls` | both apps `lib/push-app.ts:13` |
| `shared.notify.channel.missed` | both apps `lib/push-app.ts:14` |
| `shared.notify.channel.bookings` | coach `lib/push-app.ts:15` |
| `shared.notify.channel.sessions` | client `lib/push-app.ts:15` |
| `shared.notify.channel.updates` | both apps `lib/push-app.ts:16` |
| `shared.notify.channel.quiet` | both apps `lib/push-app.ts:17` |
| `shared.notify.channel.reminders` | both apps `lib/notify.ts:19` |
| `shared.notify.channel.rest` | client `lib/notify.ts:91` |
| `shared.notify.rest.title` | client `lib/notify.ts:97` |
| `shared.notify.rest.body` | client `lib/notify.ts:97` |
| `shared.notify.ask.coach.invite` | coach `lib/push-app.ts:35` |
| `shared.notify.ask.coach.booking` | coach `lib/push-app.ts:36` |
| `shared.notify.ask.coach.answered` | coach `lib/push-app.ts:37` |
| `shared.notify.ask.client.joined` | client `lib/push-app.ts:35` |
| `shared.notify.ask.client.requested` | client `lib/push-app.ts:36` |
| `shared.notify.ask.client.booked` | client `lib/push-app.ts:37` |
| `shared.notify.ask.client.asked` | client `lib/push-app.ts:38` |

## The app lock (4)

The words around Face ID, a fingerprint or the phone's code.

| Key | Place |
|---|---|
| `client.start.lock.useAny` | client `components/app-lock.tsx:68` |
| `client.start.lock.unlockSpokenAny` | client `components/app-lock.tsx:76` |
| `client.start.lock.reason` | client `components/app-lock.tsx:49` |
| `coach.start.lock.reason` | coach `components/app-lock.tsx:46` |

## In a state that no harness state opens (403)

On a screen, but the condition for them (an empty or changed answer, an older record, a phone feature, a rare choice) is
in none of the 1,446 states. The place is where the code shows them.

| Key | Place |
|---|---|
| `client.booking.book.moreFailed` | client `app/(app)/book.tsx:488` |
| `client.booking.sheet.notMarked` | client `components/session-sheet.tsx:60` |
| `client.booking.sheet.cancelled` | client `components/session-sheet.tsx:124` |
| `client.booking.sheet.cancelledAlready` | client `components/session-sheet.tsx:124` |
| `client.booking.waiting.settled` | client `components/waiting-sheet.tsx:105` |
| `client.health.card.notSynced` | client `app/(app)/habits.tsx:540` |
| `client.health.card.failedNever` | client `app/(app)/habits.tsx:549` |
| `client.health.card.labelNotSynced` | client `app/(app)/habits.tsx:540` |
| `client.health.card.labelFailedNever` | client `app/(app)/habits.tsx:550` |
| `client.health.page.neverSynced` | client `app/(app)/settings/health.tsx:109` |
| `client.health.page.problem.read` | client `app/(app)/settings/health.tsx:17` |
| `client.health.page.problem.permission` | client `app/(app)/settings/health.tsx:18` |
| `client.health.page.problem.save` | client `app/(app)/settings/health.tsx:20` |
| `client.home.profileFailed` | client `app/(app)/(tabs)/index.tsx:675` |
| `client.home.sessionsFailed` | client `app/(app)/(tabs)/index.tsx:762` |
| `client.home.withdraw.done` | client `app/(app)/(tabs)/index.tsx:608` |
| `client.home.none.later` | client `app/(app)/(tabs)/index.tsx:781` |
| `client.home.today.water.failed` | client `components/today-card.tsx:93` |
| `client.progress.health.inEnglish` | client `app/(app)/health.tsx:246` |
| `client.progress.health.saved` | client `app/(app)/health.tsx:198` |
| `client.progress.measure.chartNone` | client `app/(app)/progress/index.tsx:493` |
| `client.progress.photos.addAnother` | client `app/(app)/progress/photos.tsx:349` |
| `client.progress.photos.takePhoto` | client `app/(app)/progress/photos.tsx:406` |
| `client.settings.profileRetry.message` | client `app/(app)/settings/index.tsx:246` |
| `client.settings.profileRetry.tryAgain` | client `app/(app)/settings/index.tsx:245` |
| `client.settings.rows.account.subtitle` | client `lib/settings-rows.ts:215` |
| `client.settings.wait.profile` | client `app/(app)/settings/profile.tsx:12` |
| `client.settings.wait.calendar` | client `app/(app)/settings/calendar.tsx:18` |
| `client.settings.wait.tryAgain` | client `components/settings-parts.tsx:110` |
| `client.settings.reminder.on` | client `components/settings-parts.tsx:424` |
| `client.settings.reminder.blocked` | client `components/settings-parts.tsx:428` |
| `client.settings.biometric.subtitle` | client `components/settings-parts.tsx:385` |
| `client.social.reels.soundOff` | client `app/(app)/(tabs)/reels.tsx:290` |
| `client.social.post.camera` | client `app/(app)/posts/new.tsx:130` |
| `client.social.post.uploading` | client `app/(app)/posts/new.tsx:176` |
| `client.social.media.tooBig` | client `lib/media.ts:132` |
| `client.social.ago.now` | client `lib/posts.ts:65` |
| `client.start.auth.openMail` | client `components/auth-page.tsx:74` |
| `client.trainers.distance` | client `lib/trainers.ts:71` |
| `client.trainers.years` | client `lib/trainers.ts:88` |
| `client.trainers.week.emptyDay` | client `lib/trainer-week.ts:360` |
| `client.trainers.invite.goneTitle` | client `components/invite-card.tsx:104` |
| `client.trainers.invite.goneBody` | client `components/invite-card.tsx:104` |
| `client.trainers.invite.codeGoneTitle` | client `components/invite-card.tsx:143` |
| `client.trainers.invite.codeGoneBody` | client `components/invite-card.tsx:143` |
| `client.trainers.code.fromInvite` | client `components/invite-code-sheet.tsx:164` |
| `client.trainers.code.oldDatabase` | client `components/invite-code-sheet.tsx:30` |
| `client.trainers.code.emptyClipboard` | client `components/invite-code-sheet.tsx:31` |
| `client.trainers.week.pageFailed` | client `components/trainer-week.tsx:328` |
| `client.trainers.settings.failed` | client `app/(app)/settings/trainer/[id].tsx:65` |
| `client.trainers.settings.packNoEnd` | client `app/(app)/settings/trainer/[id].tsx:188` |
| `client.trainers.settings.leaving` | client `app/(app)/settings/trainer/[id].tsx:205` |
| `client.trainers.list.noLocations` | client `app/(app)/trainers/index.tsx:304` |
| `client.trainers.list.denied` | client `app/(app)/trainers/index.tsx:58` |
| `client.trainers.page.addsYou` | client `app/(app)/trainers/[id].tsx:363` |
| `client.trainers.page.shareEmail` | client `app/(app)/trainers/[id].tsx:263` |
| `client.trainers.page.sendEmail` | client `app/(app)/trainers/[id].tsx:272` |
| `client.trainers.page.isMe` | client `app/(app)/trainers/[id].tsx:385` |
| `client.trainers.page.askFailed` | client `app/(app)/trainers/[id].tsx:479` |
| `client.trainers.page.withdrawn` | client `app/(app)/trainers/[id].tsx:497` |
| `client.trainers.page.answeredAlready` | client `app/(app)/trainers/[id].tsx:498` |
| `client.trainers.page.limit` | client `app/(app)/trainers/[id].tsx:568` |
| `client.trainers.page.hasTrainer` | client `app/(app)/trainers/[id].tsx:572` |
| `client.workouts.trainer.unnamed` | client `lib/plan.ts:157` |
| `client.workouts.workout.continue` | client `app/(app)/workouts/[id].tsx:289` |
| `client.workouts.video.save` | client `components/plan-video.tsx:72` |
| `client.workouts.video.saveButton` | client `components/plan-video.tsx:91` |
| `client.workouts.video.saving` | client `components/plan-video.tsx:90` |
| `client.workouts.video.savedPhone` | client `components/plan-video.tsx:40` |
| `client.workouts.video.denied` | client `components/plan-video.tsx:36` |
| `client.workouts.finish.checkSets` | client `lib/active-workout.ts:423` |
| `client.workouts.card.lastUnknown` | client `components/exercise-card.tsx:154` |
| `coach.booking.checkHours` | coach `app/(app)/settings/booking.tsx:221` |
| `coach.booking.copied` | coach `app/(app)/settings/booking.tsx:175` |
| `coach.booking.lengths.keepOne` | coach `components/lengths-sheet.tsx:54` |
| `coach.booking.place.none` | coach `app/(app)/settings/booking.tsx:401` |
| `coach.booking.preview.failed` | coach `components/booking-preview-sheet.tsx:89` |
| `coach.booking.preview.empty` | coach `components/booking-preview-sheet.tsx:121` |
| `coach.calendar.tab.asked.lineClash` | coach `app/(app)/(tabs)/calendar.tsx:396` |
| `coach.calendar.toMark.whenRange` | coach `components/to-mark-sheet.tsx:127` |
| `coach.calendar.toMark.markedNoShow` | coach `components/to-mark-sheet.tsx:85` |
| `coach.calendar.toMark.undoFailed` | coach `components/to-mark-sheet.tsx:91` |
| `coach.calendar.names.andMore` | coach `lib/sessions.ts:120` |
| `coach.calendar.names.oneAndMore` | coach `lib/sessions.ts:122` |
| `coach.calendar.names.untitled` | coach `lib/sessions.ts:123` |
| `coach.calendar.client.refreshFailed` | coach `app/(app)/clients/[id]/sessions.tsx:178` |
| `coach.calendar.client.moreFailed` | coach `app/(app)/clients/[id]/sessions.tsx:124` |
| `coach.calendar.client.showMore` | coach `app/(app)/clients/[id]/sessions.tsx:233` |
| `coach.calendar.repeat.stopUnfinished` | coach `lib/repeats.ts:118` |
| `coach.calendar.book.repeatBookedOwn` | coach `app/(app)/sessions/new.tsx:94` |
| `coach.calendar.scope.clashCheckFailed` | coach `components/scope-sheet.tsx:64` |
| `coach.calendar.repeat.ended` | coach `components/repeat-sheet.tsx:143` |
| `coach.calendar.session.updated` | coach `app/(app)/sessions/[id].tsx:342` |
| `coach.calendar.session.moved` | coach `app/(app)/sessions/[id].tsx:374` |
| `coach.calendar.session.price.backOnPack` | coach `app/(app)/sessions/[id].tsx:709` |
| `coach.calendar.session.price.notCharged` | coach `app/(app)/sessions/[id].tsx:714` |
| `coach.calendar.session.price.none` | coach `app/(app)/sessions/[id].tsx:730` |
| `coach.calendar.session.notes` | coach `app/(app)/sessions/[id].tsx:854` |
| `coach.calendar.session.deleting` | coach `app/(app)/sessions/[id].tsx:865` |
| `coach.calendar.session.saved` | coach `app/(app)/sessions/[id].tsx:899` |
| `coach.calendar.session.packOn` | coach `app/(app)/sessions/[id].tsx:908` |
| `coach.calendar.session.packOff` | coach `app/(app)/sessions/[id].tsx:909` |
| `coach.calendar.session.editSheet.later` | coach `app/(app)/sessions/[id].tsx:966` |
| `coach.calendar.session.editSheet.submitLater` | coach `app/(app)/sessions/[id].tsx:974` |
| `coach.calendar.session.price.usePack` | coach `app/(app)/sessions/[id].tsx:1098` |
| `coach.calendar.form.price.noneSet` | coach `components/session-form.tsx:333` |
| `coach.calendar.form.price.setUsual` | coach `components/session-form.tsx:774` |
| `coach.calendar.form.pack.split` | coach `components/session-form.tsx:410` |
| `coach.calendar.form.pack.failed` | coach `components/session-form.tsx:768` |
| `coach.calendar.form.repeat.pickTimeWeeks` | coach `components/session-form.tsx:494` |
| `coach.calendar.form.client.loadFailed` | coach `components/session-form.tsx:634` |
| `coach.calendar.form.client.noneActive` | coach `components/session-form.tsx:638` |
| `coach.calendar.form.dayFailed` | coach `components/session-form.tsx:721` |
| `coach.calendar.form.where.placeholderOnline` | coach `components/session-form.tsx:805` |
| `coach.calendar.form.currentClient` | coach `components/session-form.tsx:303`, and the `current` branch of `coach.calendar.form.client.spoken` at `:587` |
| `coach.clients.status.active` | coach `lib/clients.ts:63` |
| `coach.clients.invite.share` | coach `components/invite-sheet.tsx:354` |
| `coach.clients.invite.numberNotSaved` | coach `components/invite-sheet.tsx:201` |
| `coach.clients.invite.opened` | coach `components/invite-sheet.tsx:206` |
| `coach.clients.invite.copied` | coach `components/invite-sheet.tsx:214` |
| `coach.clients.invite.message.accept` | coach `lib/whatsapp.ts:153` |
| `coach.clients.invite.message.link` | coach `lib/whatsapp.ts:164` |
| `coach.clients.invite.message.download` | coach `lib/whatsapp.ts:176` |
| `coach.clients.person.call` | coach `components/person-sheet.tsx:222` |
| `coach.clients.person.gone` | coach `components/person-sheet.tsx:241` |
| `coach.clients.person.declined` | coach `components/person-sheet.tsx:137` |
| `coach.clients.person.acceptedBack` | coach `components/person-sheet.tsx:118` |
| `coach.exercises.usage.workout` | coach `components/exercise-usage-sheet.tsx:115` |
| `coach.exercises.usage.program` | coach `components/exercise-usage-sheet.tsx:76` |
| `coach.frame.notYet` | coach `lib/rpc.ts:22` |
| `coach.home.today.refreshFailed` | coach `app/(app)/(tabs)/index.tsx:707` |
| `coach.home.money.refreshFailed` | coach `app/(app)/(tabs)/index.tsx:920` |
| `coach.home.update.other` | coach `lib/update-words.ts:38` |
| `coach.home.news.refreshFailed` | coach `app/(app)/news.tsx:186` |
| `coach.home.requests.refreshFailed` | coach `app/(app)/requests.tsx:176` |
| `coach.home.sheet.answerFailed` | coach `components/request-sheet.tsx:114` |
| `coach.home.needsYou.refreshFailed` | coach `app/(app)/needs-you.tsx:74` |
| `coach.home.need.waitedDays` | coach `lib/needs-you.ts:80` |
| `coach.home.need.quietJoined` | coach `lib/needs-you.ts:158` |
| `coach.money.client.putOnFailed` | coach `app/(app)/clients/[id]/money.tsx:210` |
| `coach.money.priceSheet.title` | coach `components/price-sheet.tsx:31` |
| `coach.money.priceSheet.none` | coach `components/price-sheet.tsx:86` |
| `coach.money.priceSheet.usual` | coach `components/price-sheet.tsx:87` |
| `coach.money.priceSheet.own` | coach `components/price-sheet.tsx:89` |
| `coach.money.priceSheet.field` | coach `components/price-sheet.tsx:96` |
| `coach.money.priceSheet.note` | coach `components/price-sheet.tsx:105` |
| `coach.money.earnings.moreFailed` | coach `app/(app)/earnings.tsx:198` |
| `coach.money.prices.loadFailed` | coach `app/(app)/settings/prices.tsx:50` |
| `coach.money.prices.priced` | coach `app/(app)/settings/prices.tsx:183` |
| `coach.programs.week` | coach `lib/programs.ts:135` |
| `coach.programs.deleted` | coach `app/(app)/(tabs)/programs.tsx:240`, coach `app/(app)/programs/[id].tsx:296` |
| `coach.programs.deleteFailed` | coach `app/(app)/(tabs)/programs.tsx:237` |
| `coach.programs.stepper.less` | coach `components/stepper.tsx:46` |
| `coach.programs.stepper.more` | coach `components/stepper.tsx:64` |
| `coach.programs.tab.refreshFailed` | coach `app/(app)/(tabs)/programs.tsx:276` |
| `coach.programs.tab.noTemplates.title` | coach `app/(app)/(tabs)/programs.tsx:422` |
| `coach.programs.tab.noTemplates.message` | coach `app/(app)/(tabs)/programs.tsx:423` |
| `coach.programs.program.headerTitle` | coach `app/(app)/programs/[id].tsx:314` |
| `coach.programs.program.refreshFailed` | coach `app/(app)/programs/[id].tsx:493` |
| `coach.programs.program.slot.untitled` | coach `app/(app)/programs/[id].tsx:357` |
| `coach.programs.dayList.separator` | coach `lib/programs.ts:123` |
| `coach.programs.program.slot.sheetTitle` | coach `app/(app)/programs/[id].tsx:569` |
| `coach.programs.template.headerTitle` | coach `app/(app)/templates/[slug].tsx:177` |
| `coach.programs.template.showExercises` | coach `app/(app)/templates/[slug].tsx:261` |
| `coach.programs.template.hideExercises` | coach `app/(app)/templates/[slug].tsx:261` |
| `coach.programs.level.advanced` | the `advanced` branch of `coach.programs.templateLine.workout` and `.program`: `levelCode`, `apps/coach/src/lib/templates.ts:47` |
| `coach.programs.template.addedWorkout` | coach `app/(app)/templates/[slug].tsx:109` |
| `coach.programs.template.addedProgramShort` | coach `app/(app)/templates/[slug].tsx:147` |
| `coach.programs.workout.checkFailed.title` | coach `app/(app)/workouts/[id].tsx:217` |
| `coach.programs.workout.checkFailed.message` | coach `app/(app)/workouts/[id].tsx:217` |
| `coach.programs.workout.fromExercise` | coach `app/(app)/workouts/[id].tsx:634` |
| `coach.programs.video.record` | coach `components/workout-video.tsx:42` |
| `coach.programs.video.choose` | coach `components/workout-video.tsx:43` |
| `coach.programs.video.preparing` | coach `components/workout-video.tsx:114` |
| `coach.programs.video.uploading` | coach `components/workout-video.tsx:114` |
| `coach.programs.video.keepOpen` | coach `components/workout-video.tsx:117` |
| `coach.programs.video.useAnother` | coach `components/workout-video.tsx:154` |
| `coach.programs.video.error.tooBig` | coach `lib/workout-videos.ts:61` |
| `coach.programs.days.remove` | coach `components/days-form.tsx:124` |
| `coach.programs.addToPlan.chooseClient` | coach `components/add-to-plan-sheet.tsx:112` |
| `coach.programs.pick.workoutsFailed` | coach `components/add-to-plan-sheet.tsx:301` |
| `coach.programs.pick.noWorkouts.title` | coach `components/add-to-plan-sheet.tsx:314` |
| `coach.programs.pick.noWorkouts.message` | coach `components/add-to-plan-sheet.tsx:315` |
| `coach.programs.pick.noWorkouts.build` | coach `components/add-to-plan-sheet.tsx:316` |
| `coach.programs.pick.addingToProgram` | coach `components/add-to-plan-sheet.tsx:327` |
| `coach.programs.pick.addingToWorkouts` | coach `components/add-to-plan-sheet.tsx:350` |
| `coach.programs.give.programsFailed` | coach `components/give-program-sheet.tsx:184` |
| `coach.programs.give.noPrograms` | coach `components/give-program-sheet.tsx:213` |
| `coach.programs.give.clientsFailed` | coach `components/give-program-sheet.tsx:307` |
| `coach.programs.give.noClients.title` | coach `components/give-program-sheet.tsx:318` |
| `coach.programs.give.noClients.message` | coach `components/give-program-sheet.tsx:319` |
| `coach.programs.give.noClients.add` | coach `components/give-program-sheet.tsx:322` |
| `coach.records.price.notSet` | coach `app/(app)/clients/[id]/index.tsx:562`, coach `components/client-overview.tsx:633` |
| `coach.records.pack.noEnd` | coach `components/client-overview.tsx:369` |
| `coach.records.health.clear` | coach `components/client-overview.tsx:411` |
| `coach.records.phone.copied` | coach `components/client-overview.tsx:818` |
| `coach.records.invite.left` | coach `components/client-overview.tsx:974` |
| `coach.records.plan.end.failed` | coach `components/client-plan.tsx:223` |
| `coach.records.plan.takeOff.failed` | coach `components/client-plan.tsx:239` |
| `coach.records.plan.takeOff.done` | coach `components/client-plan.tsx:241` |
| `coach.records.plan.renameFailed` | coach `components/client-plan.tsx:188` |
| `coach.records.plan.moveFailed` | coach `components/client-plan.tsx:293` |
| `coach.records.plan.remove.failed` | coach `components/client-plan.tsx:266` |
| `coach.records.plan.workout` | coach `components/client-plan.tsx:647` |
| `coach.records.plan.sheetTitle` | coach `components/client-plan.tsx:649` |
| `coach.records.checkIn.rating.label` | coach `lib/progress.ts:117` |
| `coach.records.checkIn.energy.label` | coach `lib/progress.ts:129` |
| `coach.records.checkIn.sleep.label` | coach `lib/progress.ts:141` |
| `coach.records.checkIn.stress.label` | coach `lib/progress.ts:153` |
| `coach.records.log.newBests` | coach `components/client-training-log.tsx:140` |
| `coach.records.log.recordLine` | coach `components/client-training-log.tsx:154` |
| `coach.records.log.newBestsCount` | coach `components/client-training-log.tsx:257` |
| `coach.records.healthForm.inEnglish` | coach `app/(app)/clients/[id]/health.tsx:204` |
| `coach.settings.subscription.earlyAccess` | coach `app/(app)/settings/index.tsx:99` |
| `coach.settings.plan.none` | coach `components/settings-parts.tsx:91` |
| `coach.settings.rows.prices.free` | coach `lib/settings-rows.ts:132` |
| `coach.settings.rows.prices.none` | coach `lib/settings-rows.ts:130` |
| `coach.settings.rows.account.subtitle` | coach `lib/settings-rows.ts:222` |
| `coach.settings.delete.deleting` | coach `components/delete-account.tsx:63` |
| `coach.settings.reminder.on` | coach `components/settings-parts.tsx:186` |
| `coach.settings.reminder.off` | coach `components/settings-parts.tsx:183` |
| `coach.settings.reminder.blockedWeb` | coach `components/settings-parts.tsx:190` |
| `coach.settings.reminder.blocked` | coach `components/settings-parts.tsx:190` |
| `coach.settings.biometric.subtitle` | coach `components/settings-parts.tsx:401` |
| `coach.settings.profile.location.saved` | coach `components/profile-editor.tsx:107` |
| `coach.settings.profile.location.denied` | coach `components/profile-editor.tsx:95` |
| `coach.social.reels.soundOff` | coach `app/(app)/(tabs)/reels.tsx:277` |
| `coach.social.post.camera` | coach `app/(app)/posts/new.tsx:130` |
| `coach.social.post.uploading` | coach `app/(app)/posts/new.tsx:176` |
| `coach.social.media.tooBig` | coach `lib/media.ts:132` |
| `coach.social.ago.now` | coach `lib/posts.ts:66` |
| `coach.start.welcome.createFree` | coach `app/(auth)/index.tsx:61` |
| `coach.start.signUp.checkEmail.openMail` | coach `app/(auth)/sign-up.tsx:181` |
| `coach.start.signUp.checkEmail.sentAgain` | coach `app/(auth)/sign-up.tsx:187` |
| `coach.start.plan.freeDaysLeft` | coach `lib/access.ts:18` |
| `coach.start.plan.earlyAccess` | coach `components/subscribe-view.tsx:206` |
| `coach.start.plan.pill.earlyAccess` | coach `components/subscribe-view.tsx:141` |
| `coach.start.plan.card.free` | coach `components/subscribe-view.tsx:167` |
| `coach.start.plan.card.duringEarlyAccess` | coach `components/subscribe-view.tsx:170` |
| `coach.start.plan.notice.earlyAccessTrial` | coach `components/subscribe-view.tsx:205` |
| `errors.app.store.coachNotActive` | the `store` branch of `coach.start.save.notActive`: coach `lib/save-error.ts:11`, in a store build |
| `format.app.time.midnight` | both apps `lib/format.ts:51` |
| `format.app.ago.onDay` | both apps `lib/format.ts:134` |
| `format.app.money.tooMuch` | coach `lib/money.ts:136` |
| `format.app.money.unclear` | coach `lib/money.ts:137` |
| `format.app.hours.tooMany` | coach `lib/hours.ts:52` |
| `format.app.hours.noDay` | coach `lib/hours.ts:54` |
| `format.app.hours.badTime` | coach `lib/hours.ts:55` |
| `format.app.hours.endFirst` | coach `lib/hours.ts:56` |
| `format.app.hours.overlap` | coach `lib/hours.ts:63` |
| `format.app.duration.minutes` | coach `lib/hours.ts:132` |
| `format.app.page.digits` | both apps `app/(app)/settings/units.tsx:137` |
| `format.app.zone.usePhone` | coach `components/time-zone-sheet.tsx:72` |
| `format.app.zone.none` | coach `components/time-zone-sheet.tsx:86` |
| `format.app.check.skipped` | both apps `app/i18n-check.tsx:162` |
| `format.app.check.fail` | both apps `app/i18n-check.tsx:49` |
| `format.app.check.notRun` | both apps `app/i18n-check.tsx:50` |
| `format.app.check.expected` | both apps `app/i18n-check.tsx:244` |
| `format.app.check.got` | both apps `app/i18n-check.tsx:247` |
| `language.offer.question` | both apps `components/language-offer.tsx:26` |
| `language.offer.english` | both apps `components/language-offer.tsx:53` |
| `language.offer.switch` | both apps `components/language-offer.tsx:26` |
| `language.offer.keep` | both apps `components/language-offer.tsx:68` |
| `language.settings.machine` | both apps `app/(app)/settings/language.tsx:20` |
| `language.start.failed` | both apps `i18n/provider.tsx:438` |
| `language.start.restart` | both apps `i18n/restart.tsx:10` |
| `language.start.restartSaved` | both apps `i18n/restart.tsx:10` |
| `legal.chrome.reader.back.terms` | both apps `components/legal/legal-reader.tsx:24` |
| `legal.chrome.reader.back.health` | both apps `components/legal/legal-reader.tsx:25` |
| `legal.chrome.reader.back.community` | both apps `components/legal/legal-reader.tsx:26` |
| `legal.chrome.business.email` | both apps `components/legal/legal-document.tsx:277` |
| `legal.chrome.business.phone` | both apps `components/legal/legal-document.tsx:278` |
| `legal.chrome.business.website` | both apps `components/legal/legal-document.tsx:279` |
| `legal.chrome.business.allSoon` | both apps `components/legal/legal-document.tsx:317` |
| `legal.chrome.gate.overdueQuoting` | both apps `components/legal/terms-gate.tsx:148` |
| `legal.chrome.gate.acceptLabelQuoting` | both apps `components/legal/terms-gate.tsx:338` |
| `legal.chrome.short.summary` | both apps `components/legal/legal-document.tsx:91` |
| `legal.chrome.short.englishShown` | both apps `components/legal/legal-document.tsx:91` |
| `legal.chrome.short.showEnglish` | both apps `components/legal/legal-document.tsx:87` |
| `legal.chrome.short.showSummary` | both apps `components/legal/legal-document.tsx:87` |
| `legal.chrome.update.checkAgain` | both apps `components/legal/update-app.tsx:67` |
| `legal.chrome.update.openPlay` | both apps `components/legal/update-app.tsx:69` |
| `legal.chrome.update.download` | both apps `components/legal/update-app.tsx:70` |
| `legal.chrome.update.playNote` | both apps `components/legal/update-app.tsx:88` |
| `legal.chrome.update.downloadNote` | both apps `components/legal/update-app.tsx:92` |
| `legal.chrome.update.iosNote` | both apps `components/legal/update-app.tsx:96` |
| `legal.chrome.update.stillOld` | both apps `components/legal/update-app.tsx:99` |
| `shared.account.code.wrongAfterNew` | both apps `components/email-code.tsx:25` |
| `shared.account.code.wait` | both apps `components/change-email.tsx:245`, both apps `components/email-code.tsx:28` |
| `shared.account.code.emptyClipboard` | both apps `components/email-code.tsx:29` |
| `shared.account.code.linkNote` | both apps `components/email-code.tsx:329` |
| `shared.account.links.expired.title` | both apps `lib/auth-links.ts:55` |
| `shared.account.links.expired.message` | both apps `lib/auth-links.ts:55` |
| `shared.calendarLink.newBusy` | both apps `components/calendar-link-page.tsx:206` |
| `shared.calendarLink.offBusy` | both apps `components/calendar-link-page.tsx:216` |
| `shared.calendarLink.toast.off` | both apps `components/calendar-link-page.tsx:85` |
| `shared.calendarLink.toast.new` | both apps `components/calendar-link-page.tsx:88` |
| `shared.calendarLink.toast.copied` | both apps `components/calendar-link-page.tsx:120` |
| `shared.chat.person.client` | both apps `lib/stand-ins.ts:38` |
| `shared.chat.line.call` | both apps `lib/chat.ts:241` |
| `shared.chat.line.calling` | both apps `lib/chat.ts:242` |
| `shared.chat.line.incoming` | both apps `lib/chat.ts:242` |
| `shared.chat.chat.empty.private` | both apps `app/(app)/chat/[id].tsx:546` |
| `shared.chat.chat.takePhoto` | both apps `app/(app)/chat/[id].tsx:433` |
| `shared.chat.chat.choosePhoto` | both apps `app/(app)/chat/[id].tsx:434` |
| `shared.chat.bubble.mine.photo` | both apps `app/(app)/chat/[id].tsx:795` |
| `shared.chat.call.allow.microphone` | both apps `app/(app)/call.tsx:54` |
| `shared.chat.call.allow.camera` | both apps `app/(app)/call.tsx:57` |
| `shared.chat.call.media.blockedPhone` | both apps `app/(app)/call.tsx:68` |
| `shared.chat.call.leave.stay` | both apps `app/(app)/call.tsx:630` |
| `shared.chat.call.leave.decline` | both apps `app/(app)/call.tsx:632` |
| `shared.chat.call.leave.end` | both apps `app/(app)/call.tsx:632` |
| `shared.chat.call.control.openSettings` | both apps `app/(app)/call.tsx:815` |
| `shared.chat.call.control.flip` | both apps `app/(app)/call.tsx:848` |
| `shared.food.error.slow` | both apps `lib/food.ts:343` |
| `shared.food.error.trouble` | both apps `lib/food.ts:345` |
| `shared.food.sheet.factsServing` | both apps `lib/food.ts:273` |
| `shared.food.sheet.workOut` | both apps `components/food-sheet.tsx:184` |
| `shared.food.sheet.save` | both apps `components/food-sheet.tsx:270` |
| `shared.food.sheet.add` | both apps `components/food-sheet.tsx:270` |
| `shared.food.sheet.done` | both apps `components/food-sheet.tsx:288` |
| `shared.food.scan.lineUp` | both apps `components/barcode-scanner.tsx:111` |
| `shared.food.scan.lightOff` | both apps `components/barcode-scanner.tsx:123` |
| `shared.food.scan.lightOn` | both apps `components/barcode-scanner.tsx:123` |
| `shared.food.scan.lookingUp` | both apps `components/barcode-scanner.tsx:135` |
| `shared.food.scan.type` | both apps `components/barcode-scanner.tsx:145` |
| `shared.food.scan.failed.title` | both apps `components/barcode-scanner.tsx:171` |
| `shared.food.scan.failed.body` | both apps `components/barcode-scanner.tsx:172` |
| `shared.food.scan.tryAgain` | both apps `components/barcode-scanner.tsx:173` |
| `shared.food.scan.blocked.title` | both apps `components/barcode-scanner.tsx:181` |
| `shared.food.scan.blocked.web` | both apps `components/barcode-scanner.tsx:184` |
| `shared.food.scan.blocked.phone` | both apps `components/barcode-scanner.tsx:185` |
| `shared.food.scan.openSettings` | both apps `components/barcode-scanner.tsx:188` |
| `shared.food.scan.intro.title` | both apps `components/barcode-scanner.tsx:201` |
| `shared.food.scan.intro.body` | both apps `components/barcode-scanner.tsx:202` |
| `shared.food.scan.turnOn` | both apps `components/barcode-scanner.tsx:203` |
| `shared.food.scan.hint` | both apps `components/barcode-scanner.tsx:297` |
| `shared.food.scan.useCamera` | both apps `components/barcode-scanner.tsx:312` |
| `shared.hold.deviceBlocked.body` | both apps `components/hold-screen.tsx:133` |
| `shared.hold.emailBlocked.bodyContact` | both apps `components/hold-screen.tsx:136` |
| `shared.hold.reason.nudity` | both apps `components/hold-screen.tsx:44` |
| `shared.hold.reason.sexual` | both apps `components/hold-screen.tsx:45` |
| `shared.hold.reason.violence` | both apps `components/hold-screen.tsx:46` |
| `shared.hold.reason.hate` | both apps `components/hold-screen.tsx:47` |
| `shared.hold.reason.bullying` | both apps `components/hold-screen.tsx:48` |
| `shared.hold.reason.impersonation` | both apps `components/hold-screen.tsx:51` |
| `shared.hold.reason.underage` | both apps `components/hold-screen.tsx:52` |
| `shared.hold.reason.childSafety` | both apps `components/hold-screen.tsx:53` |
| `shared.hold.reason.privacy` | both apps `components/hold-screen.tsx:54` |
| `shared.hold.reason.copyright` | both apps `components/hold-screen.tsx:55` |
| `shared.hold.reason.safety` | both apps `components/hold-screen.tsx:56` |
| `shared.hold.reason.terms` | both apps `components/hold-screen.tsx:57` |
| `shared.hold.reason.legal` | both apps `components/hold-screen.tsx:58` |
| `shared.hold.reason.other` | both apps `components/hold-screen.tsx:59` |
| `shared.hold.subject.suspended` | both apps `components/hold-screen.tsx:224` |
| `shared.hold.subject.blocked` | both apps `components/hold-screen.tsx:224` |
| `shared.hold.subject.information` | both apps `components/hold-screen.tsx:290` |
| `shared.hold.preview.title` | both apps `components/hold-screen.tsx:322` |
| `shared.hold.preview.done` | both apps `components/hold-screen.tsx:325` |
| `shared.notices.reason.nudity` | both apps `lib/news.ts:120` |
| `shared.notices.reason.sexual` | both apps `lib/news.ts:121` |
| `shared.notices.reason.violence` | both apps `lib/news.ts:122` |
| `shared.notices.reason.hate` | both apps `lib/news.ts:123` |
| `shared.notices.reason.harassment` | both apps `lib/news.ts:125` |
| `shared.notices.reason.scam` | both apps `lib/news.ts:126` |
| `shared.notices.reason.underage` | both apps `lib/news.ts:128` |
| `shared.notices.reason.childSafety` | both apps `lib/news.ts:129` |
| `shared.notices.reason.copyright` | both apps `lib/news.ts:131` |
| `shared.notices.reason.safety` | both apps `lib/news.ts:132` |
| `shared.notices.reason.terms` | both apps `lib/news.ts:133` |
| `shared.notices.reason.legal` | both apps `lib/news.ts:134` |
| `shared.notices.trialEnded.titleStore` | both apps `lib/news.ts:259` |
| `shared.notices.recordsStay` | both apps `lib/news.ts:262` |
| `shared.notify.on` | both apps `components/notification-settings.tsx:151`, both apps `components/push-ask.tsx:49` |
| `shared.notify.view` | both apps `components/push-ask.tsx:102` |
| `shared.notify.settings.saved` | both apps `components/notification-settings.tsx:56` |
| `shared.notify.settings.sound.title` | both apps `components/notification-settings.tsx:97` |
| `shared.notify.settings.sound.where` | both apps `components/notification-settings.tsx:98` |
| `shared.notify.status.unavailable.ios` | both apps `components/notification-settings.tsx:196` |
| `shared.notify.status.expoGo` | both apps `components/notification-settings.tsx:204` |
| `shared.notify.status.later.ios` | both apps `components/notification-settings.tsx:208` |
| `shared.notify.reminder.phone` | both apps `components/reminder-offer.tsx:52` |
| `shared.notify.reminder.on` | both apps `components/reminder-offer.tsx:27` |
| `shared.notify.reminder.off` | both apps `components/reminder-offer.tsx:30` |
| `shared.notify.row.offPhone` | both apps `lib/push-rules.ts:152` |
| `shared.notify.row.offSettings` | both apps `lib/push-rules.ts:153` |
| `shared.notify.row.onLead` | both apps `lib/push-rules.ts:154` |
| `shared.notify.row.on` | both apps `lib/push-rules.ts:154` |
| `shared.notify.row.remindersOff` | both apps `lib/push-rules.ts:155` |
| `shared.offline.title` | both apps `i18n/offline.web.ts:22` |
| `shared.offline.body` | both apps `i18n/offline.web.ts:23` |
| `shared.offline.button` | both apps `i18n/offline.web.ts:24` |
| `shared.social.block.done` | both apps `components/report-sheet.tsx:160` |
| `shared.social.menu.deleting` | both apps `components/post-menu.tsx:154` |
| `shared.social.person.client` | both apps `components/report-sheet.tsx:356`, both apps `components/share-sheet.tsx:214` |
| `shared.social.share.sent` | both apps `components/share-sheet.tsx:227` |
| `shared.social.share.toApps` | both apps `components/share-sheet.tsx:119` |
| `shared.social.share.appsHint` | both apps `components/share-sheet.tsx:155` |
| `shared.social.share.preparing` | both apps `components/share-sheet.tsx:23` |
| `shared.social.share.shareFailed` | both apps `components/share-sheet.tsx:26` |
| `shared.social.share.outTitle` | both apps `lib/share-reel.ts:73` |
| `shared.social.share.outText` | both apps `lib/share-reel.ts:74` |
| `shared.social.video.title` | both apps `components/video-viewer.tsx:69` |

## Refusals from the database (123)

Shown when a request is refused, through `i18n/data/error-map.json` and `apps/*/src/lib/error-lookup.ts`, or by the hint
the database sends (`language.invalid`). The harness recordings refuse only a few requests. The place is the database
function that raises it.

| Key | Place |
|---|---|
| `errors.server.accountIsntReadyYet` | `accept_terms` |
| `errors.server.addWorkoutProgramsWeeks` | `assign_program` |
| `errors.server.agreeSeeFirst` | `ask_trainer` |
| `errors.server.agreeSeeFirstNoName` | `ask_trainer` |
| `errors.server.alreadyTrainerChangeLeave` | `ask_trainer` |
| `errors.server.answerEveryQuestionYes` | `save_health_form` |
| `errors.server.answeredRequestAlready` | `answer_booking`, `answer_request` |
| `errors.server.appSentSomethingUnexpected` | `register_device`, `set_push_device_formats`, `sync_health_steps`, `use_voltrix_template_v2` |
| `errors.server.askedTrainerAlreadyWait` | `ask_trainer` |
| `errors.server.bookedLotTodayTry` | `book_slot` |
| `errors.server.cantCallYourself` | `start_call` |
| `errors.server.cantReport` | `report_content` |
| `errors.server.cantReportYourself` | `report_person` |
| `errors.server.chooseOnOrOff` | `save_notification_settings` |
| `errors.server.chooseReason` | `report_content`, `report_person` |
| `errors.server.chooseReport` | `report_content` |
| `errors.server.clientAlreadyConnected` | `invite_code` |
| `errors.server.clientArchivedRestoreFirst` | `answer_booking` |
| `errors.server.clientCantBooked` | `book_series` |
| `errors.server.clientCantGetPack` | `sell_pack` |
| `errors.server.clientCantGetPlan` | `assign_program`, `assign_workout` |
| `errors.server.clientCantInvited` | `invite_code` |
| `errors.server.confirmEmailFirstEnter` | `invite_code_client` |
| `errors.server.confirmEmailFirstSend` | `ask_trainer` |
| `errors.server.dayTooFarAhead` | `book_slot` |
| `errors.server.emailAddressCantUsed` | `owner_check_user_change` |
| `errors.server.enterPackPriceUp` | `sell_pack` |
| `errors.server.enterPriceUp` | `book_series` |
| `errors.server.enterPriceWholePack` | `sell_pack` |
| `errors.server.freeTrialEndedSubscribe` | `profiles_owner_trial_check` |
| `errors.server.generic` | `accept_terms`, `accept_trainer_invite`, `answer_booking`, `answer_request` |
| `errors.server.giveTimeNameLike` | `book_series` |
| `errors.server.habitCantSaved` | `log_habit` |
| `errors.server.habitsLoggedLastMonth` | `log_habit`, `sync_health_steps` |
| `errors.server.inviteNoLongerAvailable` | `accept_trainer_invite` |
| `errors.server.language.invalid` | `save_health_form_v2`, `set_my_language` |
| `errors.server.markUpTime` | `set_paid` |
| `errors.server.messageCancel` | `cancel_my_session` |
| `errors.server.messageCancelNoName` | `cancel_my_session` |
| `errors.server.nameBusinessFirst` | `start_my_trial` |
| `errors.server.nothingSave` | `save_notification_settings` |
| `errors.server.onlyTrainerChange` | `set_trainer_visibility` |
| `errors.server.onlyVoltrixCoachAccount` | `start_my_trial` |
| `errors.server.ownProfile` | `ask_trainer` |
| `errors.server.packAnotherClient` | `sessions_before_write` |
| `errors.server.packEndsBeforeSession` | `sessions_before_write` |
| `errors.server.packHoldsSessions` | `sell_pack` |
| `errors.server.packNoSessionsLeft` | `sessions_before_write` |
| `errors.server.personIsntOnVoltrix` | `report_person` |
| `errors.server.personJoinedAnotherTrainer` | `answer_request` |
| `errors.server.personJoinedClientDeleted` | `invite_code` |
| `errors.server.personsVoltrixAccountNo` | `answer_request` |
| `errors.server.phoneNumberCantUsed` | `owner_check_user_change` |
| `errors.server.phoneNumberCantUsedOn` | `training_requests_owner_check` |
| `errors.server.phonesNotificationAddressIsnt` | `register_push_device` |
| `errors.server.pickDayPaid` | `session_packs_before_write`, `sessions_before_write` |
| `errors.server.pickDaysFromMonday` | `assign_workout` |
| `errors.server.pickEndDateFrom` | `sell_pack` |
| `errors.server.pickFirstDayWithin` | `book_series` |
| `errors.server.pickHowPaid` | `sell_pack`, `set_paid` |
| `errors.server.pickLastDayAfter` | `book_series` |
| `errors.server.pickLastDayWithin` | `set_series_end` |
| `errors.server.pickMondayFromWeek` | `assign_program` |
| `errors.server.pickSessionLengthsTrainer` | `book_slot` |
| `errors.server.pickStartTimeLength` | `book_series`, `change_series` |
| `errors.server.pickTime` | `book_slot` |
| `errors.server.pickTimeOnQuarter` | `save_notification_settings` |
| `errors.server.pickTimeStillCome` | `change_series` |
| `errors.server.pickUpYearSessions` | `fill_session_prices` |
| `errors.server.programNoLongerAvailable` | `assign_program`, `copy_program`, `copy_workout`, `use_voltrix_template` |
| `errors.server.programNoLongerOn` | `save_assignment_as_program` |
| `errors.server.programTooBigCopy` | `copy_program`, `save_assignment_as_program` |
| `errors.server.programTooBigGive` | `assign_program` |
| `errors.server.programsRemoveNoLonger` | `copy_program`, `save_assignment_as_program`, `use_voltrix_template` |
| `errors.server.quietHoursNeedStart` | `save_notification_settings` |
| `errors.server.reelCantShared` | `messages_check_shared_reel` |
| `errors.server.repeatBookingNoLonger` | `set_series_end` |
| `errors.server.repeatBookingsStopNo` | `book_series` |
| `errors.server.requestExpiredTimePassed` | `answer_booking` |
| `errors.server.requestNoLongerAvailable` | `answer_booking`, `answer_request` |
| `errors.server.seeUpWeeksAhead` | `trainer_week` |
| `errors.server.sessionDoesntRepeat` | `change_series` |
| `errors.server.sessionMarkedAlready` | `cancel_my_session` |
| `errors.server.sessionMarkedDoneOr` | `sessions_before_write` |
| `errors.server.sessionMarkedPaidMark` | `sessions_before_write` |
| `errors.server.sessionNoLongerAvailable` | `cancel_my_session` |
| `errors.server.sessionPaidPackMark` | `sessions_before_write` |
| `errors.server.sessionsOnPackRun` | `session_packs_before_write` |
| `errors.server.showDaysTime` | `trainer_week` |
| `errors.server.signInFirst` | `my_inbox_since` |
| `errors.server.skipUpWeeks` | `book_series` |
| `errors.server.startProgramOnMonday` | `assign_program` |
| `errors.server.startRepeatBookingTime` | `book_series` |
| `errors.server.templateNoLongerAvailable` | `use_voltrix_template` |
| `errors.server.thatsLotWorkoutsDay` | `finish_workout` |
| `errors.server.thatsMoreSetsWorkout` | `finish_workout` |
| `errors.server.tickAllThreeBoxes` | `accept_terms` |
| `errors.server.tickOffLeastSet` | `finish_workout` |
| `errors.server.timeIsntOpenBooking` | `book_slot` |
| `errors.server.timeTooSoonBook` | `book_slot` |
| `errors.server.timeZoneIsntKnown` | `profiles_check_time_zone` |
| `errors.server.tooLateCancelIn` | `cancel_my_session` |
| `errors.server.tooLateCancelInNoName` | `cancel_my_session` |
| `errors.server.tooManyTriesWait` | `invite_code_client` |
| `errors.server.trainerCantTakeBookings` | `self_booker` |
| `errors.server.trainerDoesntTakeBookings` | `self_booker` |
| `errors.server.trainerIsntTakingNew` | `ask_trainer` |
| `errors.server.trainerIsntTakingRequests` | `ask_trainer`, `training_requests_owner_check` |
| `errors.server.trainerPausedSessionsMessage` | `self_booker` |
| `errors.server.trainerSaidNoLast` | `ask_trainer` |
| `errors.server.typeFullNameSign` | `save_health_form` |
| `errors.server.versionTermsIsntPublished` | `accept_terms` |
| `errors.server.voltrixCantMakeAccount` | `owner_check_new_user` |
| `errors.server.voltrixCoachAccountDelete` | `delete_my_client_account` |
| `errors.server.voltrixCoachNotificationsTrainers` | `register_push_device` |
| `errors.server.workoutCantSaved` | `finish_workout` |
| `errors.server.workoutIsntOnPlan` | `plan_completions_on_plan_day` |
| `errors.server.workoutNeedsName` | `finish_workout` |
| `errors.server.workoutNoLongerAvailable` | `assign_workout`, `copy_workout` |
| `errors.server.workoutTooLongCopy` | `assign_workout`, `copy_workout` |
| `errors.server.workoutsSavedUpWeek` | `finish_workout` |
| `errors.server.workoutsStartTimeDoesnt` | `finish_workout` |
| `errors.server.writeReplyUpCharacters` | `reply_to_check_in` |

## Phone notifications, sent by the server (96)

Written by the database into each notification and worded by `supabase/functions/send-push/localize.ts` or by the phone
itself.

| Key | Place |
|---|---|
| `server.push.title.client` | `20261203110000_release_c_push_calendar.sql:260` |
| `server.push.title.trainer` | `20261203110000_release_c_push_calendar.sql:263` |
| `server.push.title.newBooking` | `20261203110000_release_c_push_calendar.sql:420` |
| `server.push.title.timeRequested` | `20261203110000_release_c_push_calendar.sql:426` |
| `server.push.title.sessionCancelled` | `20261203110000_release_c_push_calendar.sql:432` |
| `server.push.title.requestToTrain` | `20261203110000_release_c_push_calendar.sql:438` |
| `server.push.title.healthForm` | `20261203110000_release_c_push_calendar.sql:447` |
| `server.push.title.bookingApproved` | `20261203110000_release_c_push_calendar.sql:455` |
| `server.push.title.timeNotAvailable` | `20261203110000_release_c_push_calendar.sql:461` |
| `server.push.title.requestAccepted` | `20261203110000_release_c_push_calendar.sql:470` |
| `server.push.title.requestNotAccepted` | `20261203110000_release_c_push_calendar.sql:476` |
| `server.push.title.newSession` | `20261203110000_release_c_push_calendar.sql:505` |
| `server.push.title.sessionMoved` | `20261203110000_release_c_push_calendar.sql:510` |
| `server.push.title.sessionUpdated` | `20261203110000_release_c_push_calendar.sql:515` |
| `server.push.title.weeklySessions` | `20261203110000_release_c_push_calendar.sql:543` |
| `server.push.title.weeklySessionsMoved` | `20261203110000_release_c_push_calendar.sql:550` |
| `server.push.title.newSessions` | `20261203110000_release_c_push_calendar.sql:557` |
| `server.push.title.sessionsCancelled` | `20261203110000_release_c_push_calendar.sql:565` |
| `server.push.title.sessionsUpdated` | `20261203110000_release_c_push_calendar.sql:572` |
| `server.push.title.newPack` | `20261203110000_release_c_push_calendar.sql:591` |
| `server.push.title.yourPlan` | `20261203110000_release_c_push_calendar.sql:604` |
| `server.push.title.weeklyCheckIn` | `20261203110000_release_c_push_calendar.sql:622` |
| `server.push.title.checkInReply` | `20261203110000_release_c_push_calendar.sql:643` |
| `server.push.title.newClient` | `20261203110000_release_c_push_calendar.sql:665` |
| `server.push.title.inviteDeclined` | `20261203110000_release_c_push_calendar.sql:665` |
| `server.push.title.clientLeft` | `20261203110000_release_c_push_calendar.sql:666` |
| `server.push.title.inviteToTrain` | `20261203110000_release_c_push_calendar.sql:683` |
| `server.push.chat.text` | `20261203110000_release_c_push_calendar.sql:294` |
| `server.push.chat.photo` | `20261203110000_release_c_push_calendar.sql:285` |
| `server.push.chat.photoCaption` | `20261203110000_release_c_push_calendar.sql:287` |
| `server.push.chat.voice` | `20261203110000_release_c_push_calendar.sql:290` |
| `server.push.chat.reel` | `20261203110000_release_c_push_calendar.sql:292` |
| `server.push.chat.newMessage` | `20261203110000_release_c_push_calendar.sql:273` |
| `server.push.chat.newMessages` | `20261203110000_release_c_push_calendar.sql:270` |
| `server.push.call.incomingVideo` | `20261203110000_release_c_push_calendar.sql:350` |
| `server.push.call.incomingVoice` | `20261203110000_release_c_push_calendar.sql:350` |
| `server.push.call.missedVideo` | `20261203110000_release_c_push_calendar.sql:363` |
| `server.push.call.missedVoice` | `20261203110000_release_c_push_calendar.sql:363` |
| `server.push.call.declinedElsewhere` | `20261203110000_release_c_push_calendar.sql:371` |
| `server.push.call.answeredElsewhere` | `20261203110000_release_c_push_calendar.sql:371` |
| `server.push.booked.named` | `20261203110000_release_c_push_calendar.sql:421` |
| `server.push.booked.noName` | `20261203110000_release_c_push_calendar.sql:421` |
| `server.push.requested.named` | `20261203110000_release_c_push_calendar.sql:427` |
| `server.push.requested.noName` | `20261203110000_release_c_push_calendar.sql:427` |
| `server.push.cancelled.named` | `20261203110000_release_c_push_calendar.sql:433` |
| `server.push.cancelled.noName` | `20261203110000_release_c_push_calendar.sql:433` |
| `server.push.trainingRequest.named` | `20261203110000_release_c_push_calendar.sql:439` |
| `server.push.trainingRequest.noName` | `20261203110000_release_c_push_calendar.sql:439` |
| `server.push.health.filled.named` | `20261203110000_release_c_push_calendar.sql:449` |
| `server.push.health.filled.noName` | `20261203110000_release_c_push_calendar.sql:449` |
| `server.push.health.changed.named` | `20261203110000_release_c_push_calendar.sql:448` |
| `server.push.health.changed.noName` | `20261203110000_release_c_push_calendar.sql:448` |
| `server.push.health.removed.named` | `20261203110000_release_c_push_calendar.sql:448` |
| `server.push.health.removed.noName` | `20261203110000_release_c_push_calendar.sql:448` |
| `server.push.bookingApproved.named` | `20261203110000_release_c_push_calendar.sql:456` |
| `server.push.bookingApproved.noName` | `20261203110000_release_c_push_calendar.sql:456` |
| `server.push.bookingDeclined.named` | `20261203110000_release_c_push_calendar.sql:462` |
| `server.push.bookingDeclined.noName` | `20261203110000_release_c_push_calendar.sql:462` |
| `server.push.requestAccepted.named` | `20261203110000_release_c_push_calendar.sql:471` |
| `server.push.requestAccepted.noName` | `20261203110000_release_c_push_calendar.sql:471` |
| `server.push.requestDeclined.named` | `20261203110000_release_c_push_calendar.sql:477` |
| `server.push.requestDeclined.noName` | `20261203110000_release_c_push_calendar.sql:477` |
| `server.push.session.new.named` | `20261203110000_release_c_push_calendar.sql:506` |
| `server.push.session.new.noName` | `20261203110000_release_c_push_calendar.sql:506` |
| `server.push.session.moved.named` | `20261203110000_release_c_push_calendar.sql:511` |
| `server.push.session.moved.noName` | `20261203110000_release_c_push_calendar.sql:511` |
| `server.push.session.changed.named` | `20261203110000_release_c_push_calendar.sql:516` |
| `server.push.session.changed.noName` | `20261203110000_release_c_push_calendar.sql:516` |
| `server.push.session.cancelled.named` | `20261203110000_release_c_push_calendar.sql:526` |
| `server.push.session.cancelled.noName` | `20261203110000_release_c_push_calendar.sql:526` |
| `server.push.series.new.named` | `20261203110000_release_c_push_calendar.sql:544` |
| `server.push.series.new.noName` | `20261203110000_release_c_push_calendar.sql:544` |
| `server.push.series.moved.named` | `20261203110000_release_c_push_calendar.sql:551` |
| `server.push.series.moved.noName` | `20261203110000_release_c_push_calendar.sql:551` |
| `server.push.sessions.new.named` | `20261203110000_release_c_push_calendar.sql:558` |
| `server.push.sessions.new.noName` | `20261203110000_release_c_push_calendar.sql:558` |
| `server.push.sessions.cancelled.named` | `20261203110000_release_c_push_calendar.sql:566` |
| `server.push.sessions.cancelled.noName` | `20261203110000_release_c_push_calendar.sql:566` |
| `server.push.sessions.changed.named` | `20261203110000_release_c_push_calendar.sql:573` |
| `server.push.sessions.changed.noName` | `20261203110000_release_c_push_calendar.sql:573` |
| `server.push.pack.named` | `20261203110000_release_c_push_calendar.sql:592` |
| `server.push.pack.noName` | `20261203110000_release_c_push_calendar.sql:592` |
| `server.push.plan.named` | `20261203110000_release_c_push_calendar.sql:605` |
| `server.push.plan.noName` | `20261203110000_release_c_push_calendar.sql:605` |
| `server.push.checkIn.named` | `20261203110000_release_c_push_calendar.sql:623` |
| `server.push.checkIn.noName` | `20261203110000_release_c_push_calendar.sql:623` |
| `server.push.checkInReply.named` | `20261203110000_release_c_push_calendar.sql:644` |
| `server.push.checkInReply.noName` | `20261203110000_release_c_push_calendar.sql:644` |
| `server.push.joined.named` | `20261203110000_release_c_push_calendar.sql:615` |
| `server.push.joined.noName` | `20261203110000_release_c_push_calendar.sql:615` |
| `server.push.declined.named` | `20261203110000_release_c_push_calendar.sql:370` |
| `server.push.declined.noName` | `20261203110000_release_c_push_calendar.sql:370` |
| `server.push.left.named` | `20261203110000_release_c_push_calendar.sql:647` |
| `server.push.left.noName` | `20261203110000_release_c_push_calendar.sql:647` |
| `server.push.invite.named` | `20261203110000_release_c_push_calendar.sql:684` |
| `server.push.invite.noName` | `20261203110000_release_c_push_calendar.sql:684` |

## Emails (54)

`supabase/functions/send-email/handler.ts` picks the message by the kind of email.

| Key | Place |
|---|---|
| `server.email.code.subject` | `send-email/handler.ts:494` |
| `server.email.code.heading` | `send-email/handler.ts:494` |
| `server.email.code.worksFor` | `send-email/handler.ts:494` |
| `server.email.link.worksOnce` | `send-email/handler.ts:494` |
| `server.email.link.line` | `send-email/handler.ts:494` |
| `server.email.signUp.codeIntro` | `send-email/handler.ts:494` |
| `server.email.signUp.older` | `send-email/handler.ts:494` |
| `server.email.signUp.olderText` | `send-email/handler.ts:494` |
| `server.email.signUp.subject` | `send-email/handler.ts:494` |
| `server.email.signUp.heading` | `send-email/handler.ts:494` |
| `server.email.signUp.linkIntro` | `send-email/handler.ts:494` |
| `server.email.signUp.button` | `send-email/handler.ts:494` |
| `server.email.signUp.ignore` | `send-email/handler.ts:494` |
| `server.email.newPassword.codeIntro` | `send-email/handler.ts:494` |
| `server.email.newPassword.older` | `send-email/handler.ts:494` |
| `server.email.newPassword.olderText` | `send-email/handler.ts:494` |
| `server.email.newPassword.subject` | `send-email/handler.ts:494` |
| `server.email.newPassword.heading` | `send-email/handler.ts:494` |
| `server.email.newPassword.linkIntro` | `send-email/handler.ts:494` |
| `server.email.newPassword.button` | `send-email/handler.ts:494` |
| `server.email.newPassword.ignore` | `send-email/handler.ts:494` |
| `server.email.signIn.codeIntro` | `send-email/handler.ts:494` |
| `server.email.signIn.older` | `send-email/handler.ts:494` |
| `server.email.signIn.olderText` | `send-email/handler.ts:494` |
| `server.email.signIn.subject` | `send-email/handler.ts:494` |
| `server.email.signIn.heading` | `send-email/handler.ts:494` |
| `server.email.signIn.linkIntro` | `send-email/handler.ts:494` |
| `server.email.signIn.button` | `send-email/handler.ts:494` |
| `server.email.signIn.ignore` | `send-email/handler.ts:494` |
| `server.email.confirmIt.codeIntro` | `send-email/handler.ts:494` |
| `server.email.confirmIt.ignore` | `send-email/handler.ts:494` |
| `server.email.invite.subject` | `send-email/handler.ts:494` |
| `server.email.invite.heading` | `send-email/handler.ts:494` |
| `server.email.invite.linkIntro` | `send-email/handler.ts:494` |
| `server.email.invite.button` | `send-email/handler.ts:494` |
| `server.email.invite.ignore` | `send-email/handler.ts:494` |
| `server.email.anyCode.codeIntro` | `send-email/handler.ts:494` |
| `server.email.anyCode.ignore` | `send-email/handler.ts:494` |
| `server.email.newAddress.codeIntro` | `send-email/handler.ts:494` |
| `server.email.newAddress.older` | `send-email/handler.ts:494` |
| `server.email.newAddress.olderText` | `send-email/handler.ts:494` |
| `server.email.newAddress.subject` | `send-email/handler.ts:494` |
| `server.email.newAddress.heading` | `send-email/handler.ts:494` |
| `server.email.newAddress.linkIntro` | `send-email/handler.ts:494` |
| `server.email.newAddress.button` | `send-email/handler.ts:494` |
| `server.email.newAddress.ignore` | `send-email/handler.ts:494` |
| `server.email.currentAddress.codeIntro` | `send-email/handler.ts:494` |
| `server.email.currentAddress.older` | `send-email/handler.ts:494` |
| `server.email.currentAddress.olderText` | `send-email/handler.ts:494` |
| `server.email.currentAddress.subject` | `send-email/handler.ts:494` |
| `server.email.currentAddress.heading` | `send-email/handler.ts:494` |
| `server.email.currentAddress.linkIntro` | `send-email/handler.ts:494` |
| `server.email.currentAddress.button` | `send-email/handler.ts:494` |
| `server.email.currentAddress.ignore` | `send-email/handler.ts:494` |

## The calendar link's events (6)

`supabase/functions/calendar-feed/feed.ts:140`: names in the calendar app that a person adds the link to.

| Key | Place |
|---|---|
| `server.calendar.name` | `calendar-feed/feed.ts` |
| `server.calendar.event.client` | `calendar-feed/feed.ts` |
| `server.calendar.event.busy` | `calendar-feed/feed.ts` |
| `server.calendar.event.trainingWith` | `calendar-feed/feed.ts` |
| `server.calendar.event.trainingWithNoName` | `calendar-feed/feed.ts` |
| `server.calendar.event.online` | `calendar-feed/feed.ts` |

## The website's invite page (24)

`i18n/tools/lib/targets/site.mjs` writes them to `site/src/i/l/<code>.json`; the page `site/src/invite.js` reads them.
`quote.*` are quoted by the others.

| Key | Place |
|---|---|
| `site.invite.title` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.lead` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.codeLabel` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.copy` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.copied` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.getPlay` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.getAppStore` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.getApk` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.getWeb` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.getMs` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.open` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.openNote` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.noPlay` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.iosNote` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.apkNote` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.desktopNote` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.qrLabel` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.badTitle` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.bad` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.privacy` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.quiet` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.soon` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.language` | `site/lib/pages.mjs`, `site/src/invite.js` |
| `site.invite.quote.inviteCode` | quoted by other site messages |

## The phone's own permission questions (12)

`i18n/tools/lib/targets/native.mjs` writes them into the phone builds.

| Key | Place |
|---|---|
| `native.permissions.client.photos` | the iPhone system question |
| `native.permissions.client.camera` | the iPhone system question |
| `native.permissions.client.microphone` | the iPhone system question |
| `native.permissions.client.faceId` | the iPhone system question |
| `native.permissions.client.location` | the iPhone system question |
| `native.permissions.client.savePhotos` | the iPhone system question |
| `native.permissions.coach.photos` | the iPhone system question |
| `native.permissions.coach.camera` | the iPhone system question |
| `native.permissions.coach.microphone` | the iPhone system question |
| `native.permissions.coach.faceId` | the iPhone system question |
| `native.permissions.coach.location` | the iPhone system question |
| `native.permissions.coach.savePhotos` | the iPhone system question |

## Store listings (8)

`i18n/tools/lib/targets/store.mjs` writes them for Google Play and the App Store.

| Key | Place |
|---|---|
| `store.listing.client.play.title` | the store page |
| `store.listing.client.play.shortDescription` | the store page |
| `store.listing.client.play.fullDescription` | the store page |
| `store.listing.coach.play.title` | the store page |
| `store.listing.coach.play.shortDescription` | the store page |
| `store.listing.coach.play.fullDescription` | the store page |
| `store.whatsNew.client` | the store page |
| `store.whatsNew.coach` | the store page |

## Date words for languages that the standard data lacks (90)

`i18n/tools/lib/sources.mjs:81` puts them in the formats of a language whose pack lists a gap. English, `en-XA` and
`ar-XB` have none, so no sweep can show them.

| Key | Place |
|---|---|
| `format.cldr.days.format.abbr.fri` | inside dates of such a language |
| `format.cldr.days.format.abbr.mon` | inside dates of such a language |
| `format.cldr.days.format.abbr.sat` | inside dates of such a language |
| `format.cldr.days.format.abbr.sun` | inside dates of such a language |
| `format.cldr.days.format.abbr.thu` | inside dates of such a language |
| `format.cldr.days.format.abbr.tue` | inside dates of such a language |
| `format.cldr.days.format.abbr.wed` | inside dates of such a language |
| `format.cldr.days.format.wide.fri` | inside dates of such a language |
| `format.cldr.days.format.wide.mon` | inside dates of such a language |
| `format.cldr.days.format.wide.sat` | inside dates of such a language |
| `format.cldr.days.format.wide.sun` | inside dates of such a language |
| `format.cldr.days.format.wide.thu` | inside dates of such a language |
| `format.cldr.days.format.wide.tue` | inside dates of such a language |
| `format.cldr.days.format.wide.wed` | inside dates of such a language |
| `format.cldr.days.standalone.abbr.fri` | inside dates of such a language |
| `format.cldr.days.standalone.abbr.mon` | inside dates of such a language |
| `format.cldr.days.standalone.abbr.sat` | inside dates of such a language |
| `format.cldr.days.standalone.abbr.sun` | inside dates of such a language |
| `format.cldr.days.standalone.abbr.thu` | inside dates of such a language |
| `format.cldr.days.standalone.abbr.tue` | inside dates of such a language |
| `format.cldr.days.standalone.abbr.wed` | inside dates of such a language |
| `format.cldr.days.standalone.narrow.fri` | inside dates of such a language |
| `format.cldr.days.standalone.narrow.mon` | inside dates of such a language |
| `format.cldr.days.standalone.narrow.sat` | inside dates of such a language |
| `format.cldr.days.standalone.narrow.sun` | inside dates of such a language |
| `format.cldr.days.standalone.narrow.thu` | inside dates of such a language |
| `format.cldr.days.standalone.narrow.tue` | inside dates of such a language |
| `format.cldr.days.standalone.narrow.wed` | inside dates of such a language |
| `format.cldr.days.standalone.wide.fri` | inside dates of such a language |
| `format.cldr.days.standalone.wide.mon` | inside dates of such a language |
| `format.cldr.days.standalone.wide.sat` | inside dates of such a language |
| `format.cldr.days.standalone.wide.sun` | inside dates of such a language |
| `format.cldr.days.standalone.wide.thu` | inside dates of such a language |
| `format.cldr.days.standalone.wide.tue` | inside dates of such a language |
| `format.cldr.days.standalone.wide.wed` | inside dates of such a language |
| `format.cldr.lists.orWord` | inside dates of such a language |
| `format.cldr.months.format.abbr.m1` | inside dates of such a language |
| `format.cldr.months.format.abbr.m10` | inside dates of such a language |
| `format.cldr.months.format.abbr.m11` | inside dates of such a language |
| `format.cldr.months.format.abbr.m12` | inside dates of such a language |
| `format.cldr.months.format.abbr.m2` | inside dates of such a language |
| `format.cldr.months.format.abbr.m3` | inside dates of such a language |
| `format.cldr.months.format.abbr.m4` | inside dates of such a language |
| `format.cldr.months.format.abbr.m5` | inside dates of such a language |
| `format.cldr.months.format.abbr.m6` | inside dates of such a language |
| `format.cldr.months.format.abbr.m7` | inside dates of such a language |
| `format.cldr.months.format.abbr.m8` | inside dates of such a language |
| `format.cldr.months.format.abbr.m9` | inside dates of such a language |
| `format.cldr.months.format.wide.m1` | inside dates of such a language |
| `format.cldr.months.format.wide.m10` | inside dates of such a language |
| `format.cldr.months.format.wide.m11` | inside dates of such a language |
| `format.cldr.months.format.wide.m12` | inside dates of such a language |
| `format.cldr.months.format.wide.m2` | inside dates of such a language |
| `format.cldr.months.format.wide.m3` | inside dates of such a language |
| `format.cldr.months.format.wide.m4` | inside dates of such a language |
| `format.cldr.months.format.wide.m5` | inside dates of such a language |
| `format.cldr.months.format.wide.m6` | inside dates of such a language |
| `format.cldr.months.format.wide.m7` | inside dates of such a language |
| `format.cldr.months.format.wide.m8` | inside dates of such a language |
| `format.cldr.months.format.wide.m9` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m1` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m10` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m11` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m12` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m2` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m3` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m4` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m5` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m6` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m7` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m8` | inside dates of such a language |
| `format.cldr.months.standalone.abbr.m9` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m1` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m10` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m11` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m12` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m2` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m3` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m4` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m5` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m6` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m7` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m8` | inside dates of such a language |
| `format.cldr.months.standalone.wide.m9` | inside dates of such a language |
| `format.cldr.periods.am` | inside dates of such a language |
| `format.cldr.periods.pm` | inside dates of such a language |
| `format.cldr.relative.day.next` | inside dates of such a language |
| `format.cldr.relative.day.prev` | inside dates of such a language |
| `format.cldr.relative.day.this` | inside dates of such a language |
| `format.cldr.relative.now` | inside dates of such a language |

## Exercises and templates of the library (82)

`apps/*/src/lib/content.ts`: the names and notes of built-in exercises and templates. They show on the library and
template pages; no harness state holds these ones.

| Key | Place |
|---|---|
| `content.exercises.inclineDumbbellPress` | both apps `lib/content.ts` |
| `content.exercises.dumbbellFly` | both apps `lib/content.ts` |
| `content.exercises.cableCrossover` | both apps `lib/content.ts` |
| `content.exercises.pullUp` | both apps `lib/content.ts` |
| `content.exercises.oneArmDumbbellRow` | both apps `lib/content.ts` |
| `content.exercises.seatedCableRow` | both apps `lib/content.ts` |
| `content.exercises.deadlift` | both apps `lib/content.ts` |
| `content.exercises.overheadPress` | both apps `lib/content.ts` |
| `content.exercises.seatedDumbbellShoulderPress` | both apps `lib/content.ts` |
| `content.exercises.lateralRaise` | both apps `lib/content.ts` |
| `content.exercises.rearDeltFly` | both apps `lib/content.ts` |
| `content.exercises.barbellCurl` | both apps `lib/content.ts` |
| `content.exercises.dumbbellHammerCurl` | both apps `lib/content.ts` |
| `content.exercises.tricepPushdown` | both apps `lib/content.ts` |
| `content.exercises.overheadTricepExtension` | both apps `lib/content.ts` |
| `content.exercises.benchDip` | both apps `lib/content.ts` |
| `content.exercises.frontSquat` | both apps `lib/content.ts` |
| `content.exercises.legPress` | both apps `lib/content.ts` |
| `content.exercises.walkingLunge` | both apps `lib/content.ts` |
| `content.exercises.bulgarianSplitSquat` | both apps `lib/content.ts` |
| `content.exercises.legExtension` | both apps `lib/content.ts` |
| `content.exercises.lyingLegCurl` | both apps `lib/content.ts` |
| `content.exercises.standingCalfRaise` | both apps `lib/content.ts` |
| `content.exercises.romanianDeadlift` | both apps `lib/content.ts` |
| `content.exercises.hipThrust` | both apps `lib/content.ts` |
| `content.exercises.cableKickback` | both apps `lib/content.ts` |
| `content.exercises.sidePlank` | both apps `lib/content.ts` |
| `content.exercises.hangingLegRaise` | both apps `lib/content.ts` |
| `content.exercises.russianTwist` | both apps `lib/content.ts` |
| `content.exercises.burpee` | both apps `lib/content.ts` |
| `content.exercises.thruster` | both apps `lib/content.ts` |
| `content.exercises.farmersCarry` | both apps `lib/content.ts` |
| `content.exercises.rowingMachine` | both apps `lib/content.ts` |
| `content.exercises.stationaryBike` | both apps `lib/content.ts` |
| `content.exercises.jumpRope` | both apps `lib/content.ts` |
| `content.exercises.mountainClimber` | both apps `lib/content.ts` |
| `content.templates.foundations.note.romanianDeadlift` | both apps `lib/content.ts` |
| `content.templates.strengthBase.note.pullUp` | both apps `lib/content.ts` |
| `content.templates.upperLower.name` | both apps `lib/content.ts` |
| `content.templates.upperLower.summary` | both apps `lib/content.ts` |
| `content.templates.upperLower.workout.upperA` | both apps `lib/content.ts` |
| `content.templates.upperLower.workout.lowerA` | both apps `lib/content.ts` |
| `content.templates.upperLower.workout.upperB` | both apps `lib/content.ts` |
| `content.templates.upperLower.workout.lowerB` | both apps `lib/content.ts` |
| `content.templates.leanAndFit.name` | both apps `lib/content.ts` |
| `content.templates.leanAndFit.summary` | both apps `lib/content.ts` |
| `content.templates.leanAndFit.workout.circuitA` | both apps `lib/content.ts` |
| `content.templates.leanAndFit.workout.circuitB` | both apps `lib/content.ts` |
| `content.templates.leanAndFit.workout.circuitC` | both apps `lib/content.ts` |
| `content.templates.leanAndFit.workout.easyCardio` | both apps `lib/content.ts` |
| `content.templates.leanAndFit.note.circuits` | both apps `lib/content.ts` |
| `content.templates.leanAndFit.note.cardio` | both apps `lib/content.ts` |
| `content.templates.leanAndFit.note.pushUp` | both apps `lib/content.ts` |
| `content.templates.glutesAndLegs.name` | both apps `lib/content.ts` |
| `content.templates.glutesAndLegs.summary` | both apps `lib/content.ts` |
| `content.templates.glutesAndLegs.workout.legs` | both apps `lib/content.ts` |
| `content.templates.glutesAndLegs.workout.upper` | both apps `lib/content.ts` |
| `content.templates.glutesAndLegs.note.hipThrust` | both apps `lib/content.ts` |
| `content.templates.homeStrength.note.oneArmDumbbellRow` | both apps `lib/content.ts` |
| `content.templates.homeStrength.note.seatedDumbbellShoulderPress` | both apps `lib/content.ts` |
| `content.templates.homeStrength.note.romanianDeadlift` | both apps `lib/content.ts` |
| `content.templates.homeStrength.note.bulgarianSplitSquat` | both apps `lib/content.ts` |
| `content.templates.homeStrength.note.benchDip` | both apps `lib/content.ts` |
| `content.templates.firstSession.note.workout` | both apps `lib/content.ts` |
| `content.templates.fullBodyExpress.name` | both apps `lib/content.ts` |
| `content.templates.fullBodyExpress.summary` | both apps `lib/content.ts` |
| `content.templates.push.name` | both apps `lib/content.ts` |
| `content.templates.push.summary` | both apps `lib/content.ts` |
| `content.templates.pull.name` | both apps `lib/content.ts` |
| `content.templates.pull.summary` | both apps `lib/content.ts` |
| `content.templates.legs.name` | both apps `lib/content.ts` |
| `content.templates.legs.summary` | both apps `lib/content.ts` |
| `content.templates.coreAndConditioning.name` | both apps `lib/content.ts` |
| `content.templates.coreAndConditioning.summary` | both apps `lib/content.ts` |
| `content.templates.coreAndConditioning.note.rowingMachine` | both apps `lib/content.ts` |
| `content.templates.reps.seconds` | both apps `lib/content.ts` |
| `content.templates.reps.minutes` | both apps `lib/content.ts` |
| `content.templates.reps.meters` | both apps `lib/content.ts` |
| `content.templates.reps.eachSide` | both apps `lib/content.ts` |
| `content.templates.reps.eachLeg` | both apps `lib/content.ts` |
| `content.templates.reps.secondsEachSide` | both apps `lib/content.ts` |
| `content.templates.reps.maxGoodForm` | both apps `lib/content.ts` |
