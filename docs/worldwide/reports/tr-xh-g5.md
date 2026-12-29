# tr-xh-g5. isiXhosa (`xh`), group g5: report

- **Package.** tr-xh-g5 (PLAN.md "Trains 5 to 8", step 2 row; Train 5, wave A).
- **Branch.** `worldwide-tr-xh-g5`, from e29db85.
- **Handover commit.** `3cb65d34b460a13ca29e5af302404330e7c61dc9`.
- **Files.** The thirteen files of g5 under `i18n/tr/xh/`, all new, every entry `by: "mt"`. Nothing else is changed.

## 1. What changed

Every message of the group is translated. The three marked `translate: false` (`format.app.time.midnight`,
`language.offer.english`, `language.start.failed`) have no entry. The translation is machine work: no speaker, dictionary or
corpus was consulted.

`format/cldr.json` has all 102 entries. Only the 13 in the pack's `gaps` are used (the word for "or" and the twelve relative
times, `{0}` kept); the others repeat the pack's own CLDR names, so they change nothing on screen.

## 2. Checks

| Command | Result |
|---|---|
| `node i18n/tools/check.mjs --locale xh --group 5` | pass, 0 errors, 258 warnings, 4 s, 29 December 2026 05:26 UTC, on the handover commit's files |

Beside the row's check, the messages of the client, `format.app` and `errors` files that take arguments were rendered with
sample values through the real compiler, renderer and isiXhosa format pack, from a scratch client build outside the
repository, and read. That found the lower-case first letters and one ambiguous refusal, both fixed in the second commit.
Up to twelve sampled combinations a message, so not every branch was read rendered. No screen was looked at (step 5).

## 3. Hard choices

- **The week above a trainer's days** (`client.trainers.week.range`). English shows "12–18 Oct" from `{firstDay}` and `{last}`.
  isiXhosa dates put the month first, so the same order would read "12–Okt 18". It says "12 ukuya ku-Okt 18" (12 to Oct 18),
  and "Okt 28 ukuya ku-Nov 3" across two months. See section 5.
- **Any day** (`days.any`, `plan.week.anyDay`) is "Nanini na" (any time): "Nangaluphi na usuku" does not fit the chip or the
  two short lines.
- **Theme "Auto"** is "Owefowuni" (the phone's own); "Okuzenzekelayo" is too long for the three choices. **Automatic** in Units
  and formats is "Ngokwefowuni" (as the phone has it).
- **Undo done today** is "Susa itiki" (remove the tick), which says what happens. **Discard** is "Lahla".
- **Distance**: "Kude nge-12 km", "Kude ngaphantsi kwe-1 km".
- **No working hours on Monday** is "Akasebenzi ngoMvulo" (does not work on Monday), as the note explains it.
- **Dates** follow the style guide: "ngo-" only before `dayMonth` and `dayMonthShort`; `medium`, `long` and `weekdayDayMonth` stand
  after a colon or a comma. The two places with "ends {medium}" became "iphela: …".
- **Counts** put the noun first ("Imithambo eyi-5"), with a capital where the count starts its line. The `format.app.duration`
  forms stay in lower case because they can follow other words.
- **"Voltrix" with a prefix**: "kwi-Voltrix", "I-Voltrix 1.4.0". File names keep "Voltrix - …" without one.
- **New words, not in the glossary**: iphaswedi (password), ilinki (link), isikrini (screen), ibhrawuza (browser), i-app,
  isixhobo (device), inqaku (note), indawo yexesha (time zone), ibhayometriki (biometrics), ncamathisela (paste), khuphela
  (download), tshixa (lock). Colours: Bhlowu (blue), Luhlaza okwengca (green), Bhlowu-luhlaza (teal), Msobo (purple), Pinki,
  Bomvu, Mthubi (yellow).

For the reviewer and the native check to read first: the colours, "Nanini na", "Owefowuni", "indawo yexesha", "Mshiye ukuba
akuyifuni loo nto" (`client.trainers.settings.archived`), and the consent texts `client.trainers.ask.shares` and `invite.shares`,
where every item of the English is kept.

## 4. Warnings left (258)

- **`glossary`, 197.** Nearly all are the chosen word in a form the stem match does not see: the first vowel drops after "lo", "le",
  "esi", "oko" and after a negative ("lo mqeqeshi", "le klayenti", "esi simemo", "akukho mithambo"), or a possessive or locative
  changes it ("somqeqeshi", "zeeseshoni"). Terms shown through a reference (Home, Settings, Notifications, Community Rules)
  warn because group g1 and others are not on this branch. Some are false matches ("the rest of today", "sets of hours", "in
  progress", "leave it out"). In a few the term was left out on purpose: "share" (`client.social.media.tooBig`), "account"
  (`client.settings.profileRetry.message`), "accept" the Terms ("vuma", as the glossary's note asks).
- **`length`, 55** (width units / budget): `client.social.reel.checkInternet` 37.9/37.5; `client.social.reels.loadFailed` 24.6/20.8; `client.social.stories.likes` 10.4/10.0; `client.social.stories.loadFailed` 25.3/22.9; `client.social.stories.next` 13.4/11.9; `client.start.signIn.title` 14.9/13.4; `client.trainers.invite.acceptFailed` 56.5/55.2; `client.trainers.list.cardSpoken` 75.1/72.9; `client.trainers.list.failed` 26.8/24.0; `client.trainers.list.sortTitle` 14.9/14.5; `client.trainers.settings.leaveFailed` 56.5/54.2; `client.trainers.week.blockSpoken` 24.6/18.7; `client.trainers.week.failed` 35.7/35.4; `client.trainers.week.next` 11.9/10.7; `client.trainers.week.pageFailed` 49.1/49.0; `client.workouts.card.addSet` 10.4/10.0; `client.workouts.card.info` 14.1/11.9; `client.workouts.card.newBest` 11.2/10.0; `client.workouts.equipment.band` 11.2/10.0; `client.workouts.history.best.done` 26.0/25.4; `client.workouts.history.loadFailed` 68.4/67.7; `client.workouts.history.log.newBests` 11.9/11.2; `client.workouts.history.moreFailed` 69.2/68.7; `client.workouts.live.checkConnection` 37.9/37.5; `client.workouts.live.failed.message` 37.9/37.5; `client.workouts.log.failed.message` 37.9/37.5; `client.workouts.plan.loadFailed` 67.0/63.5; `client.workouts.plan.partFailed` 65.5/64.6; `client.workouts.plan.week.done` 10.4/10.0; `client.workouts.rest.addSpoken` 17.1/14.3; `client.workouts.rest.skipSpoken` 11.2/10.7; `client.workouts.rest.sound` 12.6/11.9; `errors.app.tryAgain` 62.5/60.4; `errors.server.generic` 35.0/33.3; `errors.server.markUpTime` 25.3/22.9; `errors.server.packSessionsBookedOr` 64.7/56.2; `errors.server.pickDaysFromMonday` 35.0/33.3; `errors.server.pickEndDateFrom` 52.8/44.8; `errors.server.pickHowPaid` 24.6/21.9; `errors.server.pickLastDayAfter` 59.5/58.3; `errors.server.pickLastDayWithin` 48.4/44.8; `errors.server.pickUpYearSessions` 35.7/31.2; `errors.server.sessionMarkedPaidMark` 78.1/75.0; `errors.server.showDaysTime` 29.8/26.0; `errors.server.skipUpWeeks` 20.8/18.7; `errors.server.tooLateCancelIn` 57.3/55.2; `format.app.check.title` 14.9/14.5; `format.app.duration.days` 11.2/10.0; `format.app.hours.tooMany` 29.8/24.0; `format.app.page.regionNone` 23.8/21.9; `format.app.zone.none` 57.3/52.1; `format.cldr.relative.day.past.other` 22.3/18.0; `format.cldr.relative.hour.past.other` 20.8/18.0; `format.cldr.relative.minute.past.other` 18.6/18.0; `language.picker.none` 24.6/24.0.
  Many are the guide's fixed sentence "Khangela uqhagamshelwano lwakho uze uzame kwakhona." or the "Akukwazekanga ukulayisha…"
  pattern; `equipment.band` and `card.newBest` are the glossary's own terms; several others are only spoken by screen readers.
  The visible chips and buttons to look at on screen: `client.social.stories.likes`, `client.workouts.card.addSet`,
  `card.newBest`, `equipment.band`, `plan.week.done`, `history.log.newBests`, `format.app.duration.days`.
- **`same-as-english`, 4.** `client.social.ago.days` ("2d", as the pack's own "h" and "min"), `client.workouts.card.unit` (kg, lb),
  `format.app.duration.minutes` (min), `client.social.post.rules.title` (a reference).
- **`punctuation`, 2.** `client.settings.calendar.inCoach` and `client.trainers.page.isMe`: "›" is the path mark of the English, not a
  quotation mark.

## 5. For the conductor

1. `client.trainers.week.range` gives a translation no way to write the last day's number alone, so a month-first language
   cannot write "Okt 12–18". A `lastDay` number argument would allow it. It needs an English change entry and
   `apps/client/src/lib/trainer-week.ts:368`. isiZulu, siSwati and isiNdebele also write the month first.
2. CLDR's isiXhosa pack spells October two ways: "Okthobha" inside a date and "Okthoba" alone (a calendar heading). It is not a
   gap, so a translation cannot correct it.
3. Glossary: forms without the first vowel ("mqeqeshi", "klayenti", "seshoni", "simemo", "phakheji", "sicelo", "nkqubo",
   "mithambo") would clear most of the 197 warnings. The words of section 3 could be added so that the groups agree.
4. The style guide does not say whether "i-app" is allowed; this group uses it.
5. The translator's file has no no-break space in the two "Ngena" links (`client.start.signUp.*.link`): one word needs none.

## 6. Left

Nothing of the package. No English was changed.
