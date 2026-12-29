# tr-nso-g4: Sepedi (`nso`), translate group g4

Base e29db85. Handover commit: d0beb508d463784c5c2cf0cb5f220169473fbeab. Report written 2026-12-29.

## What changed

The eight files of g4 under `i18n/tr/nso/` (coach settings, social, start; client booking, food, health, home,
progress), all new, `by: "mt"`. 846 messages; the only one of the group's English keys left out is
`coach.start.plan.card.name` (`translate: false`). Nothing else changed; no English change.

## Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale nso --group 4` | pass: 846 translated, 0 missing, 0 stale, 0 broken, 0 errors, 153 warnings | 4 s, 05:42 UTC |
| `node i18n/tools/check.mjs --locale nso` (what CI runs) | pass: 0 errors; 3529 missing belong to the other groups | 4 s, 05:42 UTC |

No screen was looked at (that is step 5), and no native speaker has read this.

## Hard choices, for the reviewer

- "Couldn't load X" is "X ga se ya laišega" ("X did not load", concord by noun) where that is shorter, else "Ga se ra
  kgona go …" ("we could not …"). Both are blame-free.
- Words the glossary does not have, least certain first: `payometriki` (biometrics), `Moralo` (Theme), `Ponagalo`
  (Appearance), `Phepholo` (purple), `Talalerata ya botala` (teal), `laiša` (load), `Leina la khamphani` (food brand),
  `mpshafatša` (refresh, sync, update), `kgatelelo ya monagano` (stress), `Enetši` (food energy) beside `Maatla` (energy
  in the weekly report), `phasewete` (password), `kgatišo ya monwana` (fingerprint). "browser" and "Navy" stay English.
- On and off are "E a šoma" and "E timilwe"; the switches' verbs are "bulela" and "tima".
- `ago.days` is "letš. #" and "matš. #": "#m" would read as minutes.
- The body weight chart's "3 months" is "Dikgwedi 3", without "tše", because of its limit of 11 characters.
- "750 of 2 500" is "750 go tše 2 500". Units keep "h", "ml", "oz", "kcal"; fat is "M" (makhura) in `plan.figure`.
- "Coach more. / Admin less." is "Katiša kudu. / Ngwala gannyane." ("Train more. Write less.").
- Local examples: Polokwane (city), "Mmele o Maatla" (business), "Bogobe le nama" (dish). Weet-Bix and Woolworths stay.
- `nso`'s `one` also covers 0, so those branches show `#`.
- Month abbreviations in `row.month` are CLDR's (Mat, Apo, Mei, Sep, Dis), to agree with the dates.
- Health form: "It's not medical advice", the consent sheet and the doctor warning deserve the first native check.

## Warnings left (153), for the fixer

- **glossary**: most are not faults. "Health Connect" is matched as "connected"; `{@key}` labels (Settings, Privacy,
  Notifications, Units and formats) are not translated until g1, g5 and g6 land; "plan" is a verb in the health texts and
  Voltrix's own plan in `save.notActive`; "in progress" is not progress; "matšatši a gago a mahala" splits the term;
  leaving the Trainers list is "tšwa", as the glossary's note on `leaveTrainer` says; the food pack is "pakete".
  Worth a second look: `coach.social.stories.unlike` ("Tloša like"), `client.progress.weight.replaces` (drops "logged"),
  `client.booking.book.moreFailed` (says "other times", without "open"), `coach.settings.profile.bio.placeholder`
  ("kanegelo", a life story, on purpose).
- **punctuation**: the two "›" of a settings path, kept as in English.
- **same-as-english**: messages made only of arguments, units or references.
- **length**: the words are longer than English. Furthest over: `plan.freeDaysLeft`, `plan.card.trial`,
  `plan.pill.daysFree`, `trainers.paused`, `stories.next`, `habits.lastWeek`, `frame.title.newPost`. The screenshot
  review should look at these first.

By message:

- **length**: `client.booking.book.booked`, `client.booking.book.failed`, `client.booking.book.moreFailed`, `client.booking.book.noTimes`, `client.booking.book.pack`, `client.booking.book.pageFailed`, `client.booking.book.requested`, `client.booking.book.timesFailed`, `client.booking.sheet.cancelFailed`, `client.booking.sheet.toChange`, `client.booking.waiting.withdrawFailed`, `client.booking.waiting.withdrawn`, `client.food.custom.badBarcode`, `client.food.custom.saveFailed`, `client.food.diary.loadFailedHint`, `client.food.diary.refreshFailed`, `client.food.plan.title`, `client.food.search.noRecent`, `client.food.search.recent`, `client.food.search.recentTitle`, `client.health.card.labelFailed`, `client.health.card.labelFailedNever`, `client.health.card.labelNotSynced`, `client.health.card.labelPhone`, `client.health.card.labelSetByYou`, `client.health.consent.notNow`, `client.health.consent.read`, `client.health.page.problem.save`, `client.health.page.trainers`, `client.home.frame.title.healthForm`, `client.home.frame.title.newPost`, `client.home.health.later`, `client.home.loadFailed`, `client.home.none.title`, `client.home.tab.chats`, `client.home.today.kcalSpoken`, `client.home.today.saved`, `client.home.today.tooOld.text`, `client.home.today.tooOld.title`, `client.home.today.unsaved.save`, `client.home.today.water.failed`, `client.home.trainers.paused`, `client.home.withdraw.done`, `client.home.withdraw.failed`, `client.progress.checkIn.sleep.great`, `client.progress.checkIn.strugglesPlaceholder`, `client.progress.habits.lastWeek`, `client.progress.habits.loadFailed`, `client.progress.habits.sleepTitle`, `client.progress.habits.weekNone`, `client.progress.habits.weekSteps`, `client.progress.health.saveFailed`, `client.progress.loadFailed`, `client.progress.measure.chart`, `client.progress.photos.add`, `client.progress.photos.addAnother`, `client.progress.photos.empty`, `client.progress.photos.full`, `client.progress.photos.loadFailed`, `client.progress.photos.none`, `client.progress.photos.older`, `client.progress.photos.olderFailed`, `client.progress.photos.sheetTitle`, `client.progress.weight.recent`, `coach.settings.accent.orange`, `coach.settings.blocked.title`, `coach.settings.privacy.clientsSee`, `coach.settings.profile.newClients.title`, `coach.settings.profile.photo.saved`, `coach.settings.profile.saved`, `coach.settings.profile.years.wrong`, `coach.settings.reminder.on`, `coach.settings.theme.note`, `coach.settings.visibility.ghost.note`, `coach.settings.visibility.ghost.off`, `coach.settings.visibility.ghost.on`, `coach.settings.visibility.week.off`, `coach.settings.visibility.week.on`, `coach.settings.visibility.week.title`, `coach.social.media.tooLong`, `coach.social.reel.checkInternet`, `coach.social.stories.next`, `coach.start.auth.step`, `coach.start.plan.card.trial`, `coach.start.plan.ends.text`, `coach.start.plan.footnote`, `coach.start.plan.freeDaysLeft`, `coach.start.plan.headline.trial`, `coach.start.plan.pill.daysFree`, `coach.start.plan.pill.freeUntil`, `coach.start.setup.next`, `coach.start.updatePending.notYet`, `coach.start.updatePending.title`.
- **glossary**: `client.booking.book.missing`, `client.booking.book.moreFailed`, `client.booking.reminder.title`, `client.booking.waiting.title`, `client.food.add.scanDetail`, `client.food.search.credit`, `client.health.card.connectNote`, `client.health.card.getHealthConnect`, `client.health.card.getHealthConnectNote`, `client.health.card.refused`, `client.health.consent.read`, `client.health.consent.stop`, `client.health.page.healthConnect`, `client.health.page.missing`, `client.health.page.open`, `client.health.page.privacy`, `client.health.page.privacy`, `client.health.page.problem.missing`, `client.health.page.problem.permission`, `client.health.page.problem.read`, `client.health.page.statusOffNote`, `client.health.page.trainers`, `client.health.stop.message`, `client.home.frame.title.notifications`, `client.home.frame.title.privacy`, `client.home.frame.title.settings`, `client.home.frame.title.units`, `client.home.health.text`, `client.home.settings`, `client.home.today.going.label`, `client.home.today.inProgress`, `client.progress.health.intro`, `client.progress.health.intro`, `client.progress.weight.replaces`, `coach.settings.profile.bio.placeholder`, `coach.settings.rows.notifications`, `coach.settings.rows.units.title`, `coach.settings.visibility.ghost.spoken`, `coach.settings.visibility.ghost.subtitle`, `coach.social.post.storyIntro`, `coach.social.stories.unlike`, `coach.start.auth.step`, `coach.start.plan.ends.text`, `coach.start.plan.intro.ended`, `coach.start.plan.intro.trial`, `coach.start.save.notActive`, `coach.start.save.notActive`.
- **same-as-english**: `client.food.custom.energyUnit`, `client.health.page.privacy`, `client.home.frame.title.units`, `client.home.today.water.add`, `client.home.today.water.goal`, `client.progress.habits.sleepChip`, `client.progress.habits.waterChange`, `client.progress.habits.waterValue`, `client.progress.measure.change`, `coach.settings.rows.units.subtitle`, `coach.settings.rows.units.title`.
- **punctuation**: `client.health.card.refused`, `client.health.consent.stop`.

## For the glossary or the style guide

- Add the words listed under "Hard choices" once the review settles them, so all six groups use one word: other groups
  need password, load, browser, refresh, on and off, theme and appearance too.
- Say how "couldn't load" and "couldn't save" are written.
- `connected` should not match the name "Health Connect".

## For the conductor

- The brief and `i18n/groups.json` give g4 618 messages; its eight files hold 847 keys, 846 of them translatable. All
  846 are done.
- The first commit of this branch carries the "Claude Fable 5.1" trailer the brief asked for; the later ones carry
  "Claude Opus 5.6", the model that did the work, as this session's own attribution rule asks. Pushed history was
  not rewritten.
