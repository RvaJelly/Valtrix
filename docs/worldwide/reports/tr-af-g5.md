# tr-af-g5: Afrikaans, group g5

Handover: `8e072a4e260c8fca623dfda17bbe35716f68b070` on `worldwide-tr-af-g5` (base e29db85). This report is the only later commit.

## What changed

Thirteen new files under `i18n/tr/af/` (`client/{settings,social,start,trainers,workouts}`, `format/{app,cldr}`,
`language/{offer,picker,settings,start}`, `errors/{app,server}`): 971 keys, `by: "mt"`. Messages marked
`"translate": false` have no entry. No English change; no other file touched.

## Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale af --group 5` (2026-12-29 05:04 UTC) | pass: 869 translated, 0 missing, 0 stale, 0 broken, 0 errors, 73 warnings | 3.4 s |
| `node i18n/tools/check.mjs --locale af` | 0 errors, 78 warnings (the 73 and 5 on `site.invite`); 3,467 missing, in the other groups | not timed |

The check leaves `format.cldr.*` out for Afrikaans (102 keys, its CLDR pack has no gaps), so those are unchecked by
the tool. They were copied from `i18n/data/cldr/af.json`, `{0}` kept. No screen was looked at (step 5), and no
speaker, dictionary or corpus was consulted.

## Hard choices

- **Asked when** (`plan.request.line`, `.spoken`): alone, “Jy het nou net gevra”, because “nou net” and a relative time
  cannot start with a capital there; after a trainer's name, “nou net gevra”.
- **Bookings**: free is “oop”, booked “bespreek”, fully booked “Vol bespreek”. With a trainer: “Bespreek by {name}”,
  otherwise “Met {name}”. `money.free` is “Gratis”.
- **Consent texts** (`ask.shares`, `invite.shares`): every item kept; the name or “hierdie afrigter” is repeated instead
  of a pronoun. “Julle kan mekaar boodskappe stuur en bel” uses “julle” for the client and trainer together.
- **Distance**: “12 km weg”. **City**: “dorp of stad”; the narrow search field says “Naam of dorp”.
- **`week.title`** (“Their week”): “Afrigter se week”, since “hulle” is for several people.
- **Undo** a tick: button “Ontdoen”; the question is “Haal vandag se merk af?” instead of naming “done”.
- **Weight lifted**: “gelig” (“kg gelig”), since “opgetel” also means added up.
- **Reps column** (at most 8 characters): “Herh.”; “Herhalings” everywhere else.
- **Hyphen ranges** in `workout.line` and `card.target` take the en dash, as their notes ask.
- **Coach “plan”** in two errors is “subskripsie”: the glossary keeps “plan” away from the trainer's subscription.
- **`trainerSaidNoLast`**: “kon nie jou vorige versoek aanvaar nie”, softer than “said no”, as the style guide asks.
- **`alreadyTrainerChangeLeave`** has “Settings” as plain English text, so “Instellings” is typed there; it must follow
  `shared.notify.label.settings` if that changes.
- **Example address**: `jy@voorbeeld.co.za`. Unlike example.com, that domain is not reserved.

## Warnings left (73)

- Glossary: split verbs (“Vee … uit”, “Meld … aan”, “Teken … aan”, “Trek … terug”), which the style guide requires;
  labels filled in by a `{@key}` reference; and English words used in another sense (rest of today, in progress, leave
  it out, sets your baseline). “Oefengeskiedenis” and “subskripsie” are the glossary's own choices.
- Same as English: “In Voltrix Coach”, the Community Rules reference, “like/likes”, “kg/lb”.
- Punctuation: `›` between two page names; the abbreviation points of “d.”, “min.” (as CLDR) and “Herh.”.
- Length: the nine below. `messageCancel` is furthest over; each needs a look on screen.

```
[glossary] client.settings.calendar.inCoach: "Settings" without "Instellings"
[punctuation] client.settings.calendar.inCoach: quotation marks ›: this language quotes with “ … ”
[glossary] client.settings.delete.ask.confirm: "delete" without "vee uit"
[glossary] client.settings.delete.ask.message: "delete" without "vee uit"
[glossary] client.settings.delete.ask.title: "delete" without "vee uit"
[glossary] client.settings.delete.deleting: "delete" without "vee uit"
[glossary] client.settings.delete.row: "delete" without "vee uit"
[same-as-english] client.settings.rows.calendar.inCoach: identical to the English
[glossary] client.settings.rows.notifications: "notification" without "kennisgewing"
[glossary] client.settings.trainers.code.title: "join" without "sluit aan"
[glossary] client.settings.trainers.none.message: "Home" without "Tuis"
[punctuation] client.social.ago.days: the translation ends with "." and the English has no final mark
[glossary] client.social.chats.empty.invites: "Home" without "Tuis"
[length] client.social.join.button: 18.6 width units, over the button budget of 17.9 (1.6 times the English, at least 10)
[same-as-english] client.social.post.rules.title: identical to the English
[glossary] client.social.post.rules.title: "Community Rules" without "Gemeenskapsreëls"
[glossary] client.social.post.storyIntro: "Home" without "Tuis"
[same-as-english] client.social.stories.likes: identical to the English
[glossary] client.social.stories.likesSpokenUnknown: "likes" without "likes"
[glossary] client.social.stories.unlike: "story" without "storie"
[glossary] client.start.signIn.linkSent: "sign in" without "meld aan"
[glossary] client.start.signUp.checkEmail: "sign in" without "meld aan"
[glossary] client.start.signUp.codeNote: "Home" without "Tuis"
[glossary] client.start.signUp.existing: "sign in" without "meld aan"
[glossary] client.start.signUp.inviteIntro: "Home" without "Tuis"
[glossary] client.start.welcome.invite.text: "Home" without "Tuis"
[glossary] client.trainers.ask.shares: "Settings" without "Instellings"
[glossary] client.trainers.invite.shares: "Settings" without "Instellings"
[length] client.trainers.list.allTownsSpoken: 24.6 width units, over the row budget of 21.4 (1.8 times the English, at least 18)
[glossary] client.trainers.list.hasTrainer: "Settings" without "Instellings"
[glossary] client.trainers.list.openSettings: "Settings" without "Instellings"
[glossary] client.trainers.page.hasTrainer: "Settings" without "Instellings"
[glossary] client.trainers.page.isMe: "Settings" without "Instellings"
[punctuation] client.trainers.page.isMe: quotation marks ›: this language quotes with “ … ”
[glossary] client.trainers.page.waiting: "withdraw" without "trek terug"
[glossary] client.trainers.page.withdraw: "withdraw" without "trek terug"
[glossary] client.trainers.page.withdrawTitle: "withdraw" without "trek terug"
[glossary] client.trainers.week.daySpoken: "rest" without "rus"
[glossary] client.trainers.week.emptyToday: "rest" without "rus"
[glossary] client.workouts.card.column.reps: "reps" without "herhaling"
[punctuation] client.workouts.card.column.reps: the translation ends with "." and the English has no final mark
[glossary] client.workouts.card.firstTime: "sets" without "stel"
[length] client.workouts.card.logSet: 10.4 width units, over the button budget of 10.0 (1.6 times the English, at least 10)
[glossary] client.workouts.card.logSet: "log" without "teken aan"
[length] client.workouts.card.logSetSpoken: 14.9 width units, over the button budget of 14.3 (1.6 times the English, at least 10)
[glossary] client.workouts.card.logSetSpoken: "log" without "teken aan"
[same-as-english] client.workouts.card.unit: identical to the English
[glossary] client.workouts.history.best.done: "done" without "klaar"
[glossary] client.workouts.live.conflict.kicker: "progress" without "vordering"
[glossary] client.workouts.live.empty.title: "progress" without "vordering"
[glossary] client.workouts.live.keepLogging: "log" without "teken aan"
[glossary] client.workouts.log.delete: "delete" without "vee uit"
[glossary] client.workouts.log.deleteTitle: "delete" without "vee uit"
[glossary] client.workouts.plan.history: "workout" without "oefenroetine"
[glossary] client.workouts.workout.logSets: "log" without "teken aan"
[glossary] client.workouts.workout.undoTitle: "done" without "klaar"
[glossary] errors.app.auth.exists: "sign in" without "meld aan"
[glossary] errors.app.signedOut: "sign in" without "meld aan"
[glossary] errors.server.askedTrainerAlreadyWait: "withdraw" without "trek terug"
[length] errors.server.habitCantSaved: 28.3 width units, over the body budget of 27.1 (1.4 times the English, at least 0)
[length] errors.server.messageCancel: 29.8 width units, over the body budget of 19.8 (1.4 times the English, at least 0)
[length] errors.server.messageCancelNoName: 38.7 width units, over the body budget of 32.3 (1.4 times the English, at least 0)
[glossary] errors.server.phoneNumberCantUsedOn: "leave" without "verlaat"
[glossary] errors.server.planEndedSubscribeAgain: "plan" without "plan"
[glossary] errors.server.signInFirst: "sign in" without "meld aan"
[glossary] errors.server.voltrixCoachAccountDelete: "delete" without "vee uit"
[glossary] errors.server.voltrixCoachPlanIsnt: "plan" without "plan"
[length] errors.server.workoutCantSaved: 30.5 width units, over the body budget of 29.2 (1.4 times the English, at least 0)
[glossary] errors.server.workoutsSavedUpWeek: "done" without "klaar"
[punctuation] format.app.duration.minutes: the translation ends with "." and the English has no final mark
[glossary] format.app.hours.tooMany: "sets" without "stel"
[length] format.app.sleep.notLogged: 13.4 width units, over the chip budget of 11.2 (1.5 times the English, at least 10)
[glossary] language.picker.later: "Settings" without "Instellings"
```

## For the conductor

- Glossary check: letting separable verbs match when split (“meld … aan”) would clear most of these warnings here and
  in the other `af` groups.
- Glossary `same` could take “like”, “kg”, “lb” and “In Voltrix Coach”.
- The style guide could settle: “dorp of stad” in “All cities” (“Alle dorpe en stede”), “gelig” for lifted, “oefenwerk”
  for training, “Ontdoen” for undo, and whether “julle” may mean the client and trainer together.
- The brief asked for a co-author line naming a different model from the one that did this work. The commits name the
  model that wrote them (Claude Opus 5.6), with the session line as given.
- PLAN.md rule 12 says translation packages write no report; the brief asked for this one.
