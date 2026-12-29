# tr-zu-g5: isiZulu, group g5

Handover commit: 095800467e834dd952339bffcdd6bd07d2b93dd0 (base e29db85). Branch `worldwide-tr-zu-g5`.

## 1. What changed

The thirteen files of group g5 under `i18n/tr/zu/` (client settings, social, start, trainers, workouts; format app and
cldr; language offer, picker, settings, start; errors app and server), every message `by: "mt"`. The three
`translate: false` messages are left out. No English, code, glossary or style guide changed.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale zu --group 5` | exit 0: 870 translated, 0 missing, 0 stale, 0 broken; 0 errors, 250 warnings | 2026-12-29 05:15 UTC, 4 s |

Beside it, the client bundle was built to a scratch folder and about 35 messages with dates, times, plurals and
durations were rendered with the real isiZulu format pack and read. No speaker, dictionary or corpus was consulted.

## 3. Hard choices

- `client.trainers.week.range`: isiZulu writes the month first (“Okt 12 – Okt 18”), so “12–Okt 18” would be wrong.
  Both declared shapes (`month`, `months`) show two full dates; `firstDay`, which the check requires, stands only in
  an `other` branch that no declared value reaches.
- `client.trainers.week.rangeSpoken` uses `dayMonth` with “ngo-” and “ku-” in place of `long`, whose weekday already
  has a prefix. The weekday is not said.
- Email addresses never take a hyphenated prefix (“nge-{email}” could be copied as part of the address): “kule
  imeyili: {email}”.
- Cities and regions come from CLDR with their own “i-” (“i-London”), so the time zone note is “Izoni yesikhathi
  ka-{name}: {city}.”
- `client.settings.theme.system` (Auto) is “Yefoni” (the phone’s): “Okuzenzakalelayo” does not fit a chip. Automatic
  on Units and formats is “Kuzenzakalela”.
- Colours: blue “Owesibhakabhaka” (of the sky), teal “Owolwandle” (of the sea), green “Oluhlaza okotshani”; isiZulu
  has one word for blue and green.
- “Any day” is “Noma nini”, which also splits into the two short lines of the day column. “Every day” is “Nsuku
  zonke”.
- The unnamed kind of biometrics is “ubuso noma umunwe” (face or finger), not a loan of “biometrics”.
- `client.start.auth.password.placeholder` is “Izinhlamvu ezingu-8+”: “Okungenani izinhlamvu ezingu-8” is over the 28
  allowed. The error under the field says “okungenani” in full.
- `client.workouts.history.log.newBests` says “amarekhodi angu-#” without “new”, to fit its chip. The weight-lifted
  label is “kg zizonke” (kg in all).
- “App” is “i-app” (`rows.help.subtitle`, `biometric.subtitle`, five errors), because “uhlelo” is this glossary’s word
  for a program.
- `language.offer.keep` is “Gcina isiZulu”, as its note asks.
- `format/cldr.json`: only `lists.orWord` (“noma”) is a gap of the isiZulu pack and reaches a screen. The rest repeats
  the pack’s names; the unused `relative.*` forms are written out with `{0}` kept.

## 4. Warnings left, for the fixer

- `glossary`, 186. Those read are false alarms of the stem match: the right word is there with its first vowel dropped
  after a demonstrative or a prefix (“lo mqeqeshi”, “leli klayenti”, “le seshini”, “lesi sicelo”, “kweseshini”;
  trainer alone gives 43). Others come from references to labels of groups not merged yet (Home, Settings,
  Notifications, Calendar link, Profile, Community Rules), which still resolve to English here. They were grouped by
  term and scanned, not each settled one by one, so the reviewer should still read them.
- `punctuation`, 2: `client.settings.calendar.inCoach` and `client.trainers.page.isMe` keep the English “›” of a menu
  path.
- `same-as-english`, 3: `post.rules.title` (an unmerged reference), `card.unit` (kg, lb), `duration.minutes` (min).
- `length`, 59 (width, and the budget): client.settings.profile.name.save (11.2 of 10.7),
  client.settings.profile.photo.saved (17.1 of 12.3), client.settings.profile.saved (17.9 of 14.5),
  client.social.media.tooLong (46.9 of 44.8), client.social.stories.likes (10.4 of 10.0), client.social.stories.next
  (13.4 of 11.9), client.trainers.circle.spoken (29.0 of 26.8), client.trainers.distance (20.8 of 18.0),
  client.trainers.list.cardFacts (33.5 of 26.8), client.trainers.list.cardSpoken (78.1 of 72.9),
  client.trainers.list.failed (26.8 of 24.0), client.trainers.week.blockSpoken (26.0 of 18.7),
  client.trainers.week.failed (35.7 of 35.4), client.trainers.week.next (13.4 of 10.7), client.workouts.card.info
  (14.1 of 11.9), client.workouts.card.newBest (11.2 of 10.0), client.workouts.equipment.band (11.2 of 10.0),
  client.workouts.history.empty.title (17.9 of 16.7), client.workouts.history.log.newBests (11.9 of 11.2),
  client.workouts.live.saved.title (15.6 of 14.5), client.workouts.plan.ahead.restWeek (12.6 of 12.0),
  client.workouts.plan.ahead.starts (17.9 of 13.4), client.workouts.plan.empty.title (17.9 of 16.7),
  client.workouts.plan.week.done (13.4 of 10.0), client.workouts.rest.addSpoken (17.9 of 14.3),
  client.workouts.rest.skipSpoken (11.2 of 10.7), client.workouts.rest.sound (14.1 of 11.9),
  client.workouts.video.saving (10.4 of 10.0), errors.app.code.forbidden (30.5 of 28.1),
  errors.server.clientCantGetPack (35.7 of 34.4), errors.server.enterPackPriceUp (38.7 of 37.5),
  errors.server.markUpTime (34.2 of 22.9), errors.server.messageCancel (28.3 of 19.8),
  errors.server.messageCancelNoName (37.9 of 32.3), errors.server.nameBusinessFirst (28.3 of 26.0),
  errors.server.nothingSave (17.1 of 16.7), errors.server.packHoldsSessions (33.5 of 28.1),
  errors.server.packSessionsBookedOr (59.5 of 56.2), errors.server.pickDaysFromMonday (39.4 of 33.3),
  errors.server.pickEndDateFrom (52.8 of 44.8), errors.server.pickHowPaid (23.8 of 21.9),
  errors.server.pickLastDayAfter (58.8 of 58.3), errors.server.pickLastDayWithin (47.6 of 44.8),
  errors.server.pickStartTimeLength (59.5 of 57.3), errors.server.pickTime (12.6 of 12.5), errors.server.showDaysTime
  (43.2 of 26.0), errors.server.skipUpWeeks (20.1 of 18.7), errors.server.thatsMoreSetsWorkout (49.1 of 44.8),
  errors.server.timeTooSoonBook (58.0 of 51.0), errors.server.typeFullNameSign (31.2 of 29.2), format.app.check.got
  (6.7 of 6.0), format.app.duration.days (11.9 of 10.0), format.app.hours.endFirst (27.5 of 20.8),
  format.app.hours.overlap (26.0 of 19.8), format.app.money.tooMuch (17.1 of 13.5), format.app.page.h12 (11.2 of
  10.0), format.app.page.h23 (11.2 of 10.0), format.app.page.kept (72.2 of 68.7), format.app.page.regionNone (22.3 of
  21.9).

## 5. For the conductor

- The CLDR pack’s `relative.day.past.other` ends with a full stop (“ezinsukwini ezingu-{0} ezedlule.”), so “Isicelo
  sithunyelwe ezinsukwini ezingu-2 ezedlule.” shows a stray mark, also in the middle of a line. It is in
  `i18n/data/cldr/zu.json`, outside this package.
- The same pack writes short durations as “1 hora”, “2 hr”, “30 iminithi” (singular): a KIT-A question.
- Glossary or style guide could settle: “app” (i-app), password (iphasiwedi), time zone (izoni yesikhathi), sort
  (hlela), search (sesha), paste (namathisela), unlock (vula), minutes (iminithi, amaminithi, as in CLDR), and that an
  email address takes no prefix. Other groups may have chosen otherwise.
- Worth a native reader first: the colours, “Yefoni”, the consent texts (`ask.shares`, `invite.shares`,
  `settings.leaveBody`), “kwangu-” for “of” in counts, and “i-1RM ephezulu (elinganiselwe)”.

English changes: none. Nothing of the group is left untranslated.
