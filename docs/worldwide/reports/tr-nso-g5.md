# tr-nso-g5: Sepedi (Northern Sotho), group g5

Handover commit: 4a04213b94b5a4a5c505da1f424f78068ed55a6a (base e29db85). Branch `worldwide-tr-nso-g5`.

## 1. What changed

The thirteen files of group g5 under `i18n/tr/nso/` (client settings, social, start, trainers, workouts; format app
and cldr; language offer, picker, settings, start; errors app and server), every message `by: "mt"`. The three
`translate: false` messages (`language.offer.english`, `language.start.failed`, `format.app.time.midnight`) are left
out. No English, code, glossary, style guide, other language or other group changed. English changes: none.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale nso --group 5` | exit 0: 885 translated, 0 missing, 0 stale, 0 broken; 0 errors, 164 warnings | 2026-12-29 05:44 UTC, 4 s |

Beside it, the client bundle was built to a scratch folder (`EXPO_PUBLIC_I18N_ALL=1 node i18n/tools/build.mjs --app
client --out <scratch>`) and about 55 messages with dates, times, plurals and nested selects were rendered with the
nso format pack and read. No screen was looked at. No speaker, dictionary or corpus was consulted: the words below
marked (check) are the translator’s choice and need a native reader.

## 3. Hard choices

- Loading failures say “Ga re kgone go laiša …” (we can’t load), other failed actions “Re paletšwe ke go …” (we failed
  to). The first is shorter.
- Imperatives with an object or reflexive prefix end in -e (“Ikopanye le”, “Ingwadiše”, “Mo romele”, “E bule”); the
  glossary lists the stems with -a.
- `client.workouts.days.any` is “Neng le neng” (any time) (check), because “letšatši lefe goba lefe” is far over a
  chip. In the day column it breaks as “Neng le” over “neng”: the first line has 7 characters where the note gives
  room for about 5, so sr-nso-client should look at it. “Every day” is “Tšatši le tšatši”.
- `request.status` declined is “Ga e kgonege” (not possible), not “Gannwe”: the style guide keeps “gana” for the
  trainer’s button. For the same reason `errors.server.trainerSaidNoLast` says the trainer did not accept the request.
- Trainer archived the person: “O go išitše polokelong nakwana”; the pill on the trainer’s page is “O polokelong” (you
  are in the archive).
- “Free” in a trainer’s week is “E bulegile”, never “mahala”.
- “Note” from or to a trainer is “molaetšana”; the notes a trainer keeps are “dintlha”.
- Themes: “Tebelelo” (theme) under “Ponagalo” (appearance), “Leswiswi”, “Seetša”; both Auto and Automatic are “Ka
  boyona”.
- Colours (check): blue “Talalegodimo”, green “Talamorogo”, teal “Tala ya lewatle” (sea green), purple “Phepholo”.
- The unnamed kind of biometrics is “sefahlego goba monwana” (face or finger). The app lock is “notlolla”; to open the
  app is “bula”.
- Clipboard: “khoutu ye o e kopišitšego” (a code you copied), with no word for the clipboard itself.
- Other words the glossary does not have (check): tap “tobetša”, paste “kgomaretša”, load “laiša”, download
  “daonelouta”, browser “sefetleki”, skip “tlola”, time zone “zone ya nako”, region “selete”, chest “sefega”.
- Weight lifted in all is “kg ka moka” on the chip and “O kukile … ka moka” when spoken.
- The language is “Sesotho sa Leboa” in `language.offer.*`, the name CLDR and the style guide use, not
  “Sepedi”. `language.offer.keep` names it too, as its note asks.
- `post.rules.intro` says “agree that it will always follow these rules:”, because the English “keep it:” does not run
  on into the list of rules.
- `workout.line` and `card.target`: the word for reps comes before the number (“4 × makga a 8–12”), so {repsFrom}
  stands inside the plural on {repsTo}. A hyphen range is written with an en dash.
- `history.log.line` keeps the no-break space of the English and adds one more, between “disete” and its concord; the
  two “Sign in” links are one word (“Tsena”) and need none.
- `format/cldr.json`: the names of days and months repeat the pack’s own. Relative times are “ka morago ga matšatši a
  {0}” and “matšatši a {0} a go feta” (check), `{0}` kept; now is “gabjale”; AM and PM stay.

## 4. Warnings left, for the fixer

- `glossary`, 44. Fifteen come from references to labels of groups not merged yet (Settings 8, Home 6, Notifications
  1), and Community Rules and Profile likewise; they should go once those groups land. “Mokatiši wa gago wa sebele”
  (2) has “wa gago” inside the term. “Rest of today” is not a break (2), “sets your baseline” and “set of hours” are
  not sets (2), “in progress” is not kgatelopele (2), and joining a call is “tsena”, as the glossary says (2).
- The remaining glossary ones are other wordings on purpose: “Ga e kgonege” for declined (2), “beeletšwa” and
  “dipeeletšo” for booked (3), “dirilwe” or “leswao” for done (3), “ipega” (report yourself), “tefo ya kgwedi” for a
  Voltrix Coach plan (2), “bo swaye”, “gore a go katiše” for train with, “Ba mengwaga ye mentši”, “bjo” for this
  workout, and “Se se latelago” and “Tloša like” on stories. All were read one by one.
- `punctuation`, 2: `client.settings.calendar.inCoach` and `client.trainers.page.isMe` keep the English “›” of a menu
  path.
- `same-as-english`, 4: `client.social.ago.days` (“2d”, as the pack’s own short day is “d”),
  `client.social.post.rules.title` (an unmerged reference), `client.workouts.card.unit` (kg, lb),
  `format.app.duration.minutes` (min).
- `length`, 114 (width, and the budget): client.settings.accent.note (53.6 of 53.1), client.settings.biometric.failed
  (56.5 of 45.8), client.settings.blocked.loadFailed (40.9 of 38.5), client.settings.blocked.unblockFailed (30.5 of
  29.2), client.settings.delete.photosFailed (84.1 of 81.2), client.settings.profile.photo.saved (14.1 of 12.3),
  client.settings.profile.saved (14.9 of 14.5), client.settings.profileRetry.message (66.2 of 65.6),
  client.settings.reminder.on (52.1 of 45.8), client.settings.theme.note (26.0 of 25.0),
  client.social.chats.empty.title (21.6 of 18.0), client.social.media.tooLong (48.4 of 44.8),
  client.social.post.rules.intro (101.9 of 95.8), client.social.post.storyIntro (72.2 of 66.7),
  client.social.reel.checkInternet (41.7 of 37.5), client.start.lock.use (34.2 of 33.3), client.trainers.ask.failed
  (72.9 of 66.7), client.trainers.invite.acceptFailed (61.8 of 55.2), client.trainers.invite.declineFailed (59.5 of
  56.2), client.trainers.list.cardSpoken (77.4 of 72.9), client.trainers.list.deniedWeb (78.1 of 72.9),
  client.trainers.list.emptyTitle (20.1 of 19.0), client.trainers.list.locating (30.5 of 27.1),
  client.trainers.list.sort.nearestDetail (25.3 of 24.1), client.trainers.page.failed (53.6 of 52.1),
  client.trainers.page.message (11.2 of 10.0), client.trainers.page.withdrawFailed (72.2 of 57.3),
  client.trainers.page.withdrawn (19.3 of 18.7), client.trainers.settings.leaveFailed (64.0 of 54.2),
  client.trainers.week.blockSpoken (31.2 of 18.7), client.trainers.week.emptyToday (40.9 of 38.5),
  client.trainers.week.next (11.2 of 10.7), client.trainers.week.noHours (75.1 of 69.8),
  client.trainers.week.pageFailed (50.6 of 49.0), client.trainers.week.summary (20.8 of 20.1),
  client.trainers.week.zoneNote (79.6 of 76.0), client.workouts.card.logSetSpoken (16.4 of 14.3),
  client.workouts.card.moreReps (25.3 of 25.0), client.workouts.card.newBest (11.2 of 10.0),
  client.workouts.days.every (11.9 of 10.0), client.workouts.history.best.done (26.8 of 25.4),
  client.workouts.history.empty.title (21.6 of 16.7), client.workouts.history.loadFailed (72.9 of 67.7),
  client.workouts.history.moreFailed (73.7 of 68.7), client.workouts.live.checkConnection (41.7 of 37.5),
  client.workouts.live.conflict.continue (14.9 of 13.1), client.workouts.live.empty.title (29.0 of 24.6),
  client.workouts.live.failed.message (41.7 of 37.5), client.workouts.live.keepLogging (14.9 of 14.3),
  client.workouts.live.noExercises.title (20.1 of 17.9), client.workouts.live.saved.title (18.6 of 14.5),
  client.workouts.log.deleteFailed (64.0 of 58.3), client.workouts.log.failed.message (41.7 of 37.5),
  client.workouts.log.missing.title (22.3 of 19.0), client.workouts.plan.ahead.restWeek (12.6 of 12.0),
  client.workouts.plan.empty.title (21.6 of 16.7), client.workouts.plan.loadFailed (68.4 of 63.5),
  client.workouts.plan.past.empty (24.6 of 21.4), client.workouts.plan.past.emptyMessage (29.8 of 28.1),
  client.workouts.plan.program.line (24.6 of 24.1), client.workouts.plan.request.status (11.9 of 10.0),
  client.workouts.plan.restDay.message (56.5 of 49.0), client.workouts.plan.sessions.emptyMessage (96.7 of 93.7),
  client.workouts.plan.when.past (11.2 of 10.0), client.workouts.rest.addSpoken (16.4 of 14.3),
  client.workouts.rest.skipSpoken (11.2 of 10.7), client.workouts.rest.sound (14.1 of 11.9),
  client.workouts.workout.continue (20.1 of 19.0), client.workouts.workout.loadFailed (28.3 of 28.1),
  client.workouts.workout.undoMessage (43.9 of 43.7), errors.app.auth.tooMany (46.1 of 45.8),
  errors.app.code.forbidden (29.8 of 28.1), errors.app.gate.update (28.3 of 28.1), errors.app.offline (67.0 of 62.5),
  errors.app.saveFailed (58.0 of 56.2), errors.server.chooseOnOrOff (18.6 of 17.7), errors.server.clientCantGetPack
  (35.0 of 34.4), errors.server.enterPackPriceUp (39.4 of 37.5), errors.server.markUpTime (24.6 of 22.9),
  errors.server.messageCancel (21.6 of 19.8), errors.server.messageCancelNoName (33.5 of 32.3),
  errors.server.nothingSave (19.3 of 16.7), errors.server.packHoldsSessions (40.2 of 28.1),
  errors.server.packSessionsBookedOr (75.1 of 56.2), errors.server.pickDayPaid (29.8 of 26.0),
  errors.server.pickDaysFromMonday (40.2 of 33.3), errors.server.pickEndDateFrom (46.1 of 44.8),
  errors.server.pickHowPaid (25.3 of 21.9), errors.server.pickLastDayWithin (46.9 of 44.8),
  errors.server.pickMondayFromWeek (49.1 of 46.9), errors.server.pickStartTimeLength (62.5 of 57.3),
  errors.server.planEndedSubscribeAgain (53.6 of 51.0), errors.server.seeUpWeeksAhead (34.2 of 32.3),
  errors.server.showDaysTime (37.2 of 26.0), errors.server.skipUpWeeks (22.3 of 18.7),
  errors.server.thatsMoreSetsWorkout (46.1 of 44.8), errors.server.tooManyTriesWait (49.1 of 46.9),
  errors.server.trainerPausedSessionsMessage (64.0 of 62.5), errors.server.typeFullNameSign (30.5 of 29.2),
  errors.server.workoutNeedsName (29.8 of 26.0), errors.server.workoutTooLongCopy (39.4 of 34.4),
  format.app.check.notRun (10.4 of 10.0), format.app.money.tooMuch (14.9 of 13.5), format.app.money.unclear (26.0 of
  25.0), format.app.page.kept (69.2 of 68.7), format.app.page.regionNone (26.8 of 21.9), format.app.page.weightsNote
  (45.4 of 43.7), format.app.sleep.notLogged (12.6 of 11.2), format.app.zone.none (55.1 of 52.1),
  format.cldr.relative.day.future.one (18.6 of 18.0), format.cldr.relative.minute.future.other (18.6 of 18.0),
  language.offer.keep (17.1 of 14.3), language.offer.question (30.5 of 30.2), language.picker.none (26.0 of 24.0).

## 5. For the conductor

- Glossary or style guide: the words in section 3 marked (check), “tobetša”, “laiša” and “kgomaretša” above all, are
  likely to appear in the other five nso groups too. They were chosen here without seeing those groups, so the
  reviewers should settle one word each.
- Style guide: a line on imperatives with “i-” or an object concord ending in -e would help; its “ingwadiša” and
  “itšhidulla” read as button texts.
- Style guide: it gives no form for “N days ago” or “in N days”; `format/cldr.json` now sets one.
- The nso pack has no words for units (“30 min”, “3 h”) and gives currency and region names in English, so these show
  in English inside Sepedi sentences. That is data, not this group’s messages.
- Medium dates render as “Mos, 19 Okt” and short days with a zero (“06 Sep”), from en-ZA’s patterns.

## 6. Left

Nothing of the spec. The warnings of section 4 are for tf-nso-g5.
