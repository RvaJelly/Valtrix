# tr-ss-g5: siSwati, group g5

Handover commit: e93492cfa7db60fcc089324d8198eb4f2943dcd9 (base e29db85). Branch `worldwide-tr-ss-g5`.

## 1. What changed

The thirteen files of group g5 under `i18n/tr/ss/` (client settings, social, start, trainers, workouts; format app and
cldr; language offer, picker, settings, start; errors app and server), 971 entries, `by: "mt"`. The three
`translate: false` messages are left out. No English, code, glossary or style guide changed; no English change is asked for.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale ss --group 5` | exit 0: 971 translated, 0 missing, 0 stale, 0 broken; 0 errors, 208 warnings | 2026-12-29 06:26 UTC, 4 s |

Beside it, the client bundle was built to a scratch folder and about 45 messages with dates, times, plurals and
selects were rendered with the siSwati format pack and read. No speaker, dictionary or corpus was consulted: the
siSwati comes from the model's own knowledge, and siSwati is one of the less sure languages of the wave.

Wording was matched to the pushed branches of tr-ss-g1 and tr-ss-g2 (search "sesha", tap "cindzetela", or "nobe",
"Ufuna ku-…?" for questions, "Akukakhoneki ku-…" for couldn't, "linotsi" for a trainer's or client's note).

## 3. Hard choices

- **Dates** always stand after a colon ("Lisayinwe: iMphala 3", "Sicelo sitfunyelwe: Mph 2"). The month and weekday names
  are the style guide's. The guide gives no short names; these are "Mso, Bil, Tsa, Ne, Hla, Mgc, Lis" and "Bhi, Van, Vul, Mab,
  Nkh, Nhl, Kho, Ngc, Nyo, Mph, Lwe, Ngo" (check), and the one-letter weekdays M, B, T, N, H, M, L.
- **Relative times** are adverbs, so they follow a verb without a colon ("Ucele emalangeni langu-3 laphelile", "itolo"), as
  tr-ss-g2 asked. Minutes are written out, so the English "min." loses its full stop (2 punctuation warnings).
- **`client.trainers.week.range`.** The siSwati pack writes the month first ("Mph 12 – Mph 18"), so "12–Mph 18" would be wrong.
  Both declared shapes show two dates; `firstDay`, which the check requires, stands in an `other` branch no value reaches.
- **Theme** is headed "Sikrini" (screen), with "Kumnyama", "Kukhanya" and "Ngekwaso" (by itself) under it. Automatic on Units
  and formats is "Ngekwako". The appearance page of the coach app (another group) should agree.
- **Colours.** siSwati has one word, "luhlata", for blue and green: blue "luhlata sasibhakabhaka" (sky), green "luhlata
  satjani" (grass), teal "luhlata salwandle" (sea). Purple "phephuli" and pink "phinki" are loans, yellow is "mtfubi" (check).
- **Face, fingerprint, biometrics:** "ngebuso", "ngemunwe" (with your finger), "ngetimphawu temtimba" (marks of the body, check).
- **Any day** is "Nobe nguliphi lilanga"; the narrow two-line column says "Nobe / nini" (any time) to fit.
- **Personal trainer** on the welcome screen is only "umceceshi", as the glossary says for the apps.
- **`client.workouts.*.line`, `card.target`.** The word goes before the number: "4 × ema-rep langu-8–12". The range typed with a
  hyphen is shown with the dash, as the style guide wants for ranges.
- **"{name}, set 2"** messages for screen readers put the exercise first ("{name}: bhala isethi 2"), so no prefix touches it.
- **Password hint** is "Tinhlamvu leti-8 nangetulu": "letingu-8" is one letter over the 28 allowed.
- **A subscription "plan"** in `errors.server.planEndedSubscribeAgain` names Voltrix Coach, so it is not read as a training plan.
- **`errors.server.giveTimeNameLike`** uses curly quotes where the English has straight ones.
- First for a native reader: "sifundza" (region), "iyunithi", "kudathabheyisi" (database), "ithikhi", "luhlobo" (version),
  "sekoteni ye-awa" (quarter hour), "Yeca" (skip), "Landzelanisa" (sort), "beyingu-" and "bekungu-" (was).

## 4. Warnings left, for the fixer

- `glossary`, 130. All were read. Most are the right word behind a prefix that takes its first vowel ("lomceceshi",
  "semceceshi", "kweseshini", "leseshini", "nemikhuba", "Lelo phakheji", "tentfutfuko"), or a reference to a label of a group not
  merged yet (Home, Settings, Notifications, Community Rules, Profile). Other words on purpose: "avuma" for a trainer who says
  yes (the style guide's own example), "kwabelana" and "uyibona" for "share", "akutsatse" and "yala" forms for a refusal,
  "sets" and "rest" in another sense (sets of hours, the rest of today), "leave it out" ("yisuse").
- `punctuation`, 4: `client.settings.calendar.inCoach` and `client.trainers.page.isMe` keep the English "›" of a menu path; the two
  future minute forms above.
- `same-as-english`, 4: `client.social.ago.days` ("2d", beside the pack's "5 m" and "3 h"), `post.rules.title` (a reference),
  `card.unit` (kg, lb), `duration.minutes` (min).
- `length`, 70 (width, and the budget). Look first at the chips and buttons at 360 px (`days.any`, `card.newBest`,
  `equipment.band`, `live.saved.lifted`, `page.h23`, `page.h12`); the rest wrap or are only spoken:

  - client.settings.delete.ask.title (23.1 of 22.3)
  - client.settings.saved (10.4 of 10.0)
  - client.social.reels.loadFailed (23.8 of 20.8)
  - client.social.stories.loadFailed (24.6 of 22.9)
  - client.social.stories.next (14.9 of 11.9)
  - client.trainers.list.failed (24.6 of 24.0)
  - client.trainers.list.sortSpoken (30.5 of 28.1)
  - client.trainers.settings.leaveTitle (22.3 of 21.2)
  - client.trainers.settings.seesTitle (20.1 of 19.0)
  - client.trainers.week.blockSpoken (26.0 of 18.7)
  - client.trainers.week.earlier (14.9 of 14.3)
  - client.trainers.week.next (15.6 of 10.7)
  - client.trainers.week.zoneNote (85.6 of 76.0)
  - client.workouts.card.addSet (10.4 of 10.0)
  - client.workouts.card.newBest (12.6 of 10.0)
  - client.workouts.days.any (15.6 of 10.0)
  - client.workouts.days.every (10.4 of 10.0)
  - client.workouts.equipment.band (11.9 of 10.0)
  - client.workouts.history.best.reps (20.8 of 18.0)
  - client.workouts.history.log.newBests (12.6 of 11.2)
  - client.workouts.live.saved.lifted (12.6 of 10.0)
  - client.workouts.live.saved.title (15.6 of 14.5)
  - client.workouts.muscle.fullBody (10.4 of 10.0)
  - client.workouts.plan.ahead.restWeek (13.4 of 12.0)
  - client.workouts.plan.week.spoken (33.5 of 30.8)
  - client.workouts.rest.addSpoken (18.6 of 14.3)
  - client.workouts.rest.sound (14.9 of 11.9)
  - client.workouts.video.saving (11.2 of 10.0)
  - client.workouts.workout.undoTitle (23.8 of 17.9)
  - errors.server.enterPackPriceUp (37.9 of 37.5)
  - errors.server.markUpTime (28.3 of 22.9)
  - errors.server.messageCancel (26.0 of 19.8)
  - errors.server.messageCancelNoName (37.2 of 32.3)
  - errors.server.nameBusinessFirst (27.5 of 26.0)
  - errors.server.nothingSave (18.6 of 16.7)
  - errors.server.packHoldsSessions (32.7 of 28.1)
  - errors.server.packSessionsBookedOr (59.5 of 56.2)
  - errors.server.pickDaysFromMonday (40.9 of 33.3)
  - errors.server.pickEndDateFrom (53.6 of 44.8)
  - errors.server.pickLastDayWithin (51.3 of 44.8)
  - errors.server.pickStartTimeLength (61.8 of 57.3)
  - errors.server.pickUpYearSessions (32.7 of 31.2)
  - errors.server.planEndedSubscribeAgain (54.3 of 51.0)
  - errors.server.programTooBigCopy (36.5 of 33.3)
  - errors.server.showDaysTime (38.7 of 26.0)
  - errors.server.skipUpWeeks (20.8 of 18.7)
  - errors.server.tickAllThreeBoxes (45.4 of 42.7)
  - errors.server.timeTooSoonBook (54.3 of 51.0)
  - format.app.check.got (9.7 of 6.0)
  - format.app.check.title (15.6 of 14.5)
  - format.app.check.zones (12.6 of 12.0)
  - format.app.duration.days (11.2 of 10.0)
  - format.app.duration.hours (10.4 of 10.0)
  - format.app.duration.weeks (10.4 of 10.0)
  - format.app.hours.badTime (46.9 of 43.7)
  - format.app.hours.endFirst (23.8 of 20.8)
  - format.app.hours.overlap (26.0 of 19.8)
  - format.app.hours.tooMany (26.8 of 24.0)
  - format.app.money.tooMuch (20.1 of 13.5)
  - format.app.page.h12 (11.9 of 10.0)
  - format.app.page.h23 (11.9 of 10.0)
  - format.app.page.kept (69.9 of 68.7)
  - format.app.page.regionNone (23.1 of 21.9)
  - format.app.zone.none (56.5 of 52.1)
  - format.cldr.relative.day.future.one (18.6 of 18.0)
  - format.cldr.relative.day.past.one (20.8 of 18.0)
  - format.cldr.relative.day.past.other (20.1 of 18.0)
  - format.cldr.relative.hour.past.one (20.1 of 18.0)
  - format.cldr.relative.hour.past.other (19.3 of 18.0)
  - format.cldr.relative.minute.past.other (20.1 of 18.0)

## 5. For the glossary and style guide

- Short month and weekday names, and the relative times, should be written down in the style guide.
- Terms every group needs: automatic, theme, the colours, region, sort, skip, download, fingerprint, version.
- A line on numbers after "ku-" for "of" ("kusele 3 ku-10", "Liviki 2 ku-8"), used here throughout.

## 6. For the conductor

- The first commit of this branch (the translation itself) ends with the trailer the task gave, naming Claude Fable 5.1. The
  work was done by Claude Opus 5.6, and the later commits say so; pushed history was not rewritten.
- `rows.appearance` and `theme` should be compared with the coach app's appearance page after the merge.

## 7. Left

Nothing of the spec.
