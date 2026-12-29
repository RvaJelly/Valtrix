# tr-st-g5: Sesotho, group g5

Train 5, step 2. Base e29db85, branch `worldwide-tr-st-g5`. Handover commit:
c7d32270b43a0a5bdc237e714ee036c13006110d.

## 1. What changed

The thirteen files of group g5 under `i18n/tr/st/` (client settings, social, start, trainers, workouts; format app and
cldr; language offer, picker, settings, start; errors app and server), every message `by: "mt"`. The three `translate:
false` messages (`language.offer.english`, `language.start.failed`, `format.app.time.midnight`) have no entry. No
English, code, glossary, style guide, other language or other group changed. English changes: none.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale st --group 5` | exit 0: 895 translated, 0 missing, 0 stale, 0 broken; 0 errors, 115 warnings | 2026-12-29 05:58 UTC, 4 s |

Beside it, the client bundle was built to a scratch folder and the branches of 23 messages with nested selects and
plurals were written out, with argument names in place of values, and a sample was read. The format pack was not run
over them, and no screen was looked at. The translations are machine work: no Sesotho speaker, dictionary or corpus was
consulted. Words marked (check) are my choice and need a native reader.

## 3. Hard choices

- Wording follows tr-st-g1 and the part of tr-st-g2 that was pushed when I looked (both unmerged): “ha e a buleha”
  (couldn’t load), “tobetsa” (tap), “kgomaretsa” (paste), “browser”, “e butswe / e kwetswe” (on, off), “Etsolla” (undo),
  “Nako ya sebaka” (time zone), “Ponahalo” (appearance).
- `client.workouts.days.any` is “Neng le neng” (any time) (check): “letsatsi lefe kapa lefe” is too long for a chip. In
  the day column it breaks as “Neng” over “le neng”; the second line has 7 characters where the note gives room for
  about 5, so sr-st-client should look at it. “Every day” is “Matsatsi ohle”.
- `plan.request.status` declined is “Ha e kgonehe” (not possible), not “hana”: the style guide keeps that verb for the
  trainer’s button. `errors.server.trainerSaidNoLast` says the trainer did not accept the request.
- The theme heading is “Skrine” (screen) with “Lefifi”, “Kganya” and “Ka boyona” (check); Automatic is also “Ka boyona”.
- Colours (check): blue “Botala ba lehodimo”, green “Botala ba jwang”, teal “Botala ba lewatle” (of the sky, grass and
  sea), purple “Perese”, pink “Pinki”, orange “Lamunu ya Voltrix”.
- The unnamed kind of biometrics is “sefahleho kapa monwana” (face or finger).
- Clipboard: “khoutu eo o e kopitsitseng” (a code you copied), with no word for the clipboard itself.
- A note to or from a trainer is “molaetsana”; the notes a trainer keeps are “dintlha”.
- Personal bests: “Rekoto ya makgetlo” (most reps), “Rekoto ya 1RM (khakanyo)”, “Boima bo boholo” (heaviest).
  `history.e1rmNote` explains 1RM. “Done # times” is “in # workouts” (“maikwetlisong a #”), because “makgetlo” is reps.
- `workout.line` and `card.target`: the word for reps comes before the number (“4 × makgetlo a 8–12”), so {repsFrom}
  stands inside the plural on {repsTo}. A hyphen range is written with an en dash. `card.lastTime` also puts “makgetlo”
  first.
- `history.log.newBests` is “Direkoto tse #”, without “new”, to stay a chip.
- “Still to come” is “e eso fihle” (has not arrived): “e sa tlang” could be read as “not coming”.
- Pounds are “Diponto”, inches “Diintjhi”, download “jarolla”, region “lebatowa”, discard “lahla” (check).
- `client.social.ago.days` is “mats #” (one: “lets #”), short for “matsatsi”: `max` is 8. Minutes and hours beside it
  come from the format pack.
- `client.start.auth.email.placeholder` is “wena@example.com”, as in g1.
- `errors.server.alreadyTrainerChangeLeave` names the page “Ditlhophiso” in words, as its English has no reference.
- `format/cldr.json`: names of days and months repeat the pack’s own; one-letter days are the Sesotho initials (M, B, R,
  N, H, M, S). Relative times are “kamora matsatsi a {0}” and “matsatsi a {0} a fetileng”, `{0}` kept; AM and PM stay.

## 4. Warnings left, for the fixer (115)

- Glossary warnings on Settings, Home, Notifications, Community Rules and Profile come from references to labels of
  groups not merged here; they should go once those groups land. So should the `post.rules.title` one.
- The other glossary ones are other wordings on purpose: entering a call is “kena”; “rest of today” is not a break;
  “sets your baseline” and “sets of hours” are not sets; “in progress” is not “kgatelopele”; “kwetliswe ke yena” is
  “kwetliswa ke” in the subjunctive; a Voltrix Coach plan is “tefo ya kgwedi”, never “leano”; agreeing to the Terms is
  “dumela”.
- The two punctuation ones keep the English “›” of a menu path; `card.unit` is kg and lb.
- Many length ones are the style guide’s fixed sentence about the connection.

- `glossary`, 47: client.settings.calendar.inCoach (Settings), client.settings.profile.saved (profile),
  client.settings.rows.notifications (notification), client.settings.trainers.none.message (Home),
  client.social.chats.empty.invites (train with), client.social.chats.empty.invites (Home), client.social.join.button
  (join), client.social.join.spoken (join), client.social.post.rules.title (Community Rules),
  client.social.post.storyIntro (Home), client.start.signUp.codeNote (Home), client.start.signUp.intro (personal
  trainer), client.start.signUp.inviteIntro (Home), client.start.welcome.invite.text (Home), client.trainers.ask.sees
  (share), client.trainers.ask.shares (Settings), client.trainers.invite.shares (Settings),
  client.trainers.list.deniedWeb (share), client.trainers.list.empty (join), client.trainers.list.failed (trainer),
  client.trainers.list.hasTrainer (Settings), client.trainers.list.openSettings (Settings),
  client.trainers.page.failed (trainer), client.trainers.page.hasTrainer (Settings), client.trainers.page.isMe
  (profile), client.trainers.page.isMe (Settings), client.trainers.week.daySpoken (rest),
  client.trainers.week.emptyToday (rest), client.workouts.card.firstTime (sets), client.workouts.history.best.done
  (done), client.workouts.history.best.e1rm (reps), client.workouts.history.e1rmNote (reps),
  client.workouts.live.conflict.kicker (progress), client.workouts.live.empty.title (progress),
  client.workouts.plan.declined.title (booked), client.workouts.plan.request.spoken (decline),
  client.workouts.plan.request.status (decline), client.workouts.workout.continue (workout),
  client.workouts.workout.undoTitle (done), errors.server.clientCantBooked (booked),
  errors.server.planEndedSubscribeAgain (subscription), errors.server.planEndedSubscribeAgain (plan),
  errors.server.tickAllThreeBoxes (accept), errors.server.voltrixCoachPlanIsnt (plan),
  errors.server.workoutsSavedUpWeek (done), format.app.hours.tooMany (sets), language.picker.later (Settings).
- `punctuation`, 2: client.settings.calendar.inCoach, client.trainers.page.isMe.
- `length`, 64: client.settings.trainers.loadFailed (59.5 of 58.3), client.social.chats.empty.message (25.3 of 23.8),
  client.social.reel.checkInternet (41.7 of 37.5), client.start.signIn.title (14.1 of 13.4),
  client.trainers.invite.acceptFailed (58.0 of 55.2), client.trainers.invite.declineFailed (58.8 of 56.2),
  client.trainers.list.cardSpoken (84.1 of 72.9), client.trainers.list.notTaking (25.3 of 24.6),
  client.trainers.page.specialises (13.4 of 12.3), client.trainers.page.unavailableTitle (25.3 of 24.6),
  client.trainers.page.withdrawFailed (61.8 of 57.3), client.trainers.settings.failed (59.5 of 58.3),
  client.trainers.settings.leaveFailed (57.3 of 54.2), client.trainers.settings.pack (22.3 of 21.4),
  client.trainers.week.blockSpoken (31.2 of 18.7), client.trainers.week.noHours (75.9 of 69.8),
  client.trainers.week.zoneNote (79.6 of 76.0), client.workouts.card.newBest (10.4 of 10.0),
  client.workouts.history.best.done (31.2 of 25.4), client.workouts.live.checkConnection (41.7 of 37.5),
  client.workouts.live.failed.message (41.7 of 37.5), client.workouts.live.keepLogging (14.9 of 14.3),
  client.workouts.live.saved.title (17.9 of 14.5), client.workouts.log.failed.message (41.7 of 37.5),
  client.workouts.plan.messageTrainer (25.3 of 23.8), client.workouts.plan.messageTrainers (25.3 of 25.0),
  client.workouts.plan.past.empty (21.6 of 21.4), client.workouts.plan.past.emptyMessage (28.3 of 28.1),
  client.workouts.plan.request.status (11.9 of 10.0), client.workouts.plan.sessions.empty (17.9 of 15.6),
  client.workouts.rest.addSpoken (15.6 of 14.3), client.workouts.rest.sound (12.6 of 11.9),
  client.workouts.workout.undoTitle (18.6 of 17.9), errors.app.gate.update (28.3 of 28.1), errors.server.chooseOnOrOff
  (20.1 of 17.7), errors.server.clientCantGetPack (36.5 of 34.4), errors.server.enterPackPriceUp (42.4 of 37.5),
  errors.server.freeTrialEndedSubscribe (55.1 of 51.0), errors.server.markUpTime (23.1 of 22.9),
  errors.server.messageCancel (22.3 of 19.8), errors.server.messageCancelNoName (35.0 of 32.3),
  errors.server.packHoldsSessions (35.0 of 28.1), errors.server.packSessionsBookedOr (75.1 of 56.2),
  errors.server.pickDayInSame (57.3 of 55.2), errors.server.pickEndDateFrom (52.8 of 44.8),
  errors.server.pickFirstDayWithin (43.9 of 39.6), errors.server.pickLastDayAfter (63.2 of 58.3),
  errors.server.pickLastDayWithin (51.3 of 44.8), errors.server.pickSessionLengthsTrainer (59.5 of 54.2),
  errors.server.pickUpYearSessions (34.2 of 31.2), errors.server.planEndedSubscribeAgain (51.3 of 51.0),
  errors.server.skipUpWeeks (20.8 of 18.7), errors.server.thatsMoreSetsWorkout (46.1 of 44.8),
  errors.server.trainerPausedSessionsMessage (67.0 of 62.5), errors.server.typeFullNameSign (29.8 of 29.2),
  errors.server.voltrixCoachPlanIsnt (38.7 of 38.5), errors.server.workoutTooLongCopy (35.0 of 34.4),
  format.app.check.got (8.2 of 6.0), format.app.check.title (15.6 of 14.5), format.app.check.zones (12.6 of 12.0),
  format.app.hours.badTime (47.6 of 43.7), format.app.hours.overlap (27.5 of 19.8), format.app.money.tooMuch (14.1 of
  13.5), format.app.page.regionNone (22.3 of 21.9).
- `same-as-english`, 2: client.social.post.rules.title, client.workouts.card.unit.

## 5. For the conductor

- Glossary or style guide: the words marked (check) in section 3 can appear in other st groups; the reviewers should
  settle one word each. The guide gives no form for “N days ago” or “in N days”; `format/cldr.json` now sets one.
- Style guide: a line that “sa” before a verb can read as “not” or “still” would help (“e sa tlang”).
- g1 has “Mohala” on its Call buttons; here `client.trainers.page.call` is the verb “Letsetsa”. g1’s own story heading is
  “Setori sa ka” (`max` 12); here it is “Setori sa hao”.
- The st pack has no words for units and gives currency names in English, so “30 min” or “South African rand” shows in
  English inside Sesotho sentences. That is data, not this group’s messages.
- The two translation commits carry the brief’s co-author line, which names a model other than the one that did the work
  (Claude Opus 5.6). They were pushed, so they were not rewritten; this report’s commit names the right one.

## 6. Left

Nothing of the spec. The warnings of section 4 are for tf-st-g5.
