# tr-ts-g4: group g4 in Xitsonga

Branch `worldwide-tr-ts-g4`, base e29db85. Handover: 6d11d02438c9b444befc42149101267d6c6280b6.

## What changed

The eight files of group g4 under `i18n/tr/ts/` are new: 846 messages, `by: "mt"`. The eight English files hold 847
messages; `coach.start.plan.card.name` is `translate: false` and has no entry. The spec and `i18n/groups.json` say 618
for this group; the check counts 846. No English change, no other file.

## Checks

| Command | Result | When |
|---|---|---|
| `node i18n/tools/check.mjs --locale ts --group 4` | pass: 846 translated, 0 missing, 0 stale, 0 broken; 0 errors, 169 warnings | 2026-12-29 06:16 UTC, a few seconds |

The first pass had 240 warnings. No person who speaks Xitsonga has read these texts, and no screen was looked at.

## Hard choices

- **"app"** is written "app" ("eka app"): the everyday word. Neither the glossary nor the style guide settles it, so the
  other ts groups may differ.
- **Failures**: beside the guide's "A swi kotekanga ku layicha…" the shorter "… a yi layichekangi" (did not load) is used
  where the line was too long. Both are impersonal.
- **Questions before an action** are the button's verb with a question mark: "Khansela sexini leyi?", "Sula xifaniso lexi?".
- **Theme**: heading "Xikirini" (screen); Navy "Xinyami" (dark), Light "Rivoningo", Auto "Hi yoxe". "Navy" is therefore
  not named as a colour. Appearance is "Mavonekelo".
- **Unlock with biometrics**: "swikombiso swa miri" (signs of the body); face "xikandza"; fingerprint "rintiho".
- **Check-in scales**: "Ri tikile, A ri kahle, Ringene, Kahle, Kahlekahle"; "Ehansihansi, Ehansi, Ringene, Ehenhla,
  Henhlahenhla". The doubled word is "very", short enough for the chips. Middle of stress: "Xikarhi".
- **Measurements**: waist "xisuti", hips "tinyonga", thigh "xirhumbi". Worth a native check: "nyonga" covers hip and thigh
  for some speakers.
- **Welcome** is "Hoyo-hoyo"; greetings "Avuxeni", "Inhlikanhi", "Riperile".
- **Days ago** (at most 8 letters): "siku 1", "mas. 2" (mas. = masiku).
- **Fat** in the nutrition plan's short figures is M (mafurha); protein P and carbs C stay.
- **Brand** of a food is "Khamphani" (company); there is no short settled word for a brand.
- **Free trial**: "ku ringeta ka mahala" (a glossary form) in most lines, for length.
- **Examples**: Giyani (city), Matimba Gym (business), vuswa na nyama (dish), vito@example.com.
- **Relative times** (`{when, relative}`) stand at the end of a sentence or between commas, since g5 writes their words.

## For the conductor

- Glossary or style guide, for all ts groups: "app"; "phasiwedi" (password), "buraweza" (browser), "xikirini" (screen),
  "bathoni" (button), "avhareji" (average), "ndhawu" (location), "lumeka / tima" (turn on / off), and the shorter failure form.
- "Health Connect" sets off the glossary term "connected" in the checker; it is a product name (13 of the warnings).
- A message that is only a `{@key}` reference, or a number with its unit, is reported as "same as English" or as lacking its
  term; nothing in the translation can clear that.
- The task text asks for a Claude Fable trailer; the commits name Claude Opus 5.6, the model that wrote them ("Notes for
  Train 5" allows it).

## Warnings left

169: 92 length, 64 glossary, 11 same-as-english, 2 punctuation. Length: phrases the style guide fixes ("Ringeta nakambe", "Kambela
vuhlanganisi bya wena…") and sentences that lose meaning if cut. Glossary: references, "Health Connect", or another right
word or concord form ("suriwa" for deleted, "tsariwa" for logged, "huma" for leaving a list). Punctuation: the "›" of a
settings path, as in English.

```
[length] client.booking.book.booked: 39.4 width units, over the body budget of 32.3
[length] client.booking.book.moreFailed: 61.0 width units, over the body budget of 55.2
[length] client.booking.book.noTimes: 46.9 width units, over the body budget of 41.7
[length] client.booking.book.pageFailed: 46.1 width units, over the body budget of 41.7
[length] client.booking.book.requested: 53.6 width units, over the body budget of 45.8
[length] client.booking.book.timesFailed: 46.1 width units, over the body budget of 41.7
[length] client.booking.row.spoken: 72.2 width units, over the long budget of 70.8
[glossary] client.booking.sheet.status: term "booked" lacks "Bukhiwile"
[length] client.booking.sheet.toChange: 43.9 width units, over the body budget of 43.7
[length] client.booking.tryAgain: 11.2 width units, over the button budget of 10.7
[glossary] client.booking.waiting.title: term "booked" lacks "Bukhiwile"
[glossary] client.food.add.recentDetail: term "food" lacks "swakudya"
[glossary] client.food.custom.badBarcode: term "leave" lacks "siya"
[glossary] client.food.custom.badServing: term "leave" lacks "siya"
[same-as-english] client.food.custom.energyUnit: identical
[length] client.food.custom.saveFailed: 64.7 width units, over the body budget of 63.5
[glossary] client.food.search.credit: term "food" lacks "swakudya"
[length] client.food.search.mine: 12.6 width units, over the header budget of 12.0
[length] client.food.search.noRecent: 17.1 width units, over the header budget of 16.7
[glossary] client.food.search.noRecent: term "food" lacks "swakudya"
[length] client.food.search.noRecentHint: 69.9 width units, over the body budget of 64.6
[length] client.food.search.recent: 17.9 width units, over the header budget of 13.4
[length] client.food.search.recentFailed: 39.4 width units, over the body budget of 38.5
[length] client.food.search.recentTitle: 17.9 width units, over the header budget of 13.4
[length] client.food.tryAgain: 11.2 width units, over the button budget of 10.7
[glossary] client.health.card.connectNote: term "connected" lacks "mi hlangene"
[glossary] client.health.card.getHealthConnect: term "connected" lacks "mi hlangene"
[glossary] client.health.card.getHealthConnectNote: term "connected" lacks "mi hlangene"
[length] client.health.card.labelFailed: 68.4 width units, over the body budget of 61.5
[length] client.health.card.labelFailedNever: 40.2 width units, over the body budget of 38.5
[length] client.health.card.labelPhone: 48.4 width units, over the body budget of 47.9
[length] client.health.card.labelSetByYou: 24.6 width units, over the body budget of 24.0
[glossary] client.health.card.refused: term "Settings" lacks "Malulamiselo"
[punctuation] client.health.card.refused: quotation marks ›: this language quotes with “ … ”
[length] client.health.card.tryAgain: 11.2 width units, over the button budget of 10.7
[length] client.health.consent.notNow: 11.9 width units, over the button budget of 10.0
[glossary] client.health.consent.read: term "connected" lacks "mi hlangene"
[glossary] client.health.consent.stop: term "Settings" lacks "Malulamiselo"
[punctuation] client.health.consent.stop: quotation marks ›: this language quotes with “ … ”
[glossary] client.health.page.healthConnect: term "connected" lacks "mi hlangene"
[length] client.health.page.lastSync: 20.8 width units, over the row budget of 18.0
[glossary] client.health.page.missing: term "connected" lacks "mi hlangene"
[glossary] client.health.page.open: term "connected" lacks "mi hlangene"
[same-as-english] client.health.page.privacy: identical
[glossary] client.health.page.privacy: term "Privacy Policy" lacks "Pholisi ya Xihundla"
[glossary] client.health.page.privacy: term "Privacy" lacks "Xihundla"
[glossary] client.health.page.problem.missing: term "connected" lacks "mi hlangene"
[glossary] client.health.page.problem.permission: term "connected" lacks "mi hlangene"
[glossary] client.health.page.problem.read: term "connected" lacks "mi hlangene"
[length] client.health.page.problem.save: 67.7 width units, over the body budget of 63.5
[glossary] client.health.page.statusOffNote: term "connected" lacks "mi hlangene"
[glossary] client.health.page.trainers: term "connected" lacks "mi hlangene"
[glossary] client.health.stop.message: term "connected" lacks "mi hlangene"
[length] client.home.answer.time: 55.8 width units, over the body budget of 53.1
[length] client.home.frame.backSpoken: 12.6 width units, over the button budget of 10.0
[glossary] client.home.frame.title.notifications: term "notification" lacks "xitiviso"
[glossary] client.home.frame.title.privacy: term "Privacy" lacks "Xihundla"
[glossary] client.home.frame.title.settings: term "Settings" lacks "Malulamiselo"
[same-as-english] client.home.frame.title.units: identical
[glossary] client.home.frame.title.units: term "Units and formats" lacks "Tiyuniti na tifomati"
[length] client.home.health.later: 11.9 width units, over the button budget of 10.0
[length] client.home.next.spoken: 56.5 width units, over the body budget of 56.2
[length] client.home.seeAll: 10.4 width units, over the button budget of 10.0
[glossary] client.home.settings: term "Settings" lacks "Malulamiselo"
[glossary] client.home.today.discard.body: term "remove" lacks "susa"
[length] client.home.today.going.continue: 10.4 width units, over the button budget of 10.0
[glossary] client.home.today.going.label: term "progress" lacks "nhluvuko"
[glossary] client.home.today.inProgress: term "progress" lacks "nhluvuko"
[length] client.home.today.saved: 16.4 width units, over the body budget of 13.5
[length] client.home.today.tooOld.title: 21.6 width units, over the row budget of 20.1
[length] client.home.today.unsaved.save: 10.4 width units, over the button budget of 10.0
[same-as-english] client.home.today.water.add: identical
[same-as-english] client.home.today.water.goal: identical
[length] client.home.tryAgain: 11.2 width units, over the button budget of 10.7
[length] client.progress.checkIn.loadFailed: 71.4 width units, over the body budget of 68.7
[length] client.progress.checkIn.pastStruggles: 13.4 width units, over the body budget of 11.5
[length] client.progress.checkIn.pastWins: 15.6 width units, over the body budget of 8.9
[length] client.progress.checkIn.seenBy: 54.3 width units, over the body budget of 54.2
[length] client.progress.checkIn.sent: 23.1 width units, over the body budget of 17.7
[glossary] client.progress.checkIn.start: term "check-in" lacks "xiviko xa vhiki"
[length] client.progress.checkIn.title: 14.9 width units, over the header budget of 14.5
[length] client.progress.habits.lastWeek: 17.9 width units, over the header budget of 12.0
[same-as-english] client.progress.habits.sleepChip: identical
[length] client.progress.habits.sleepLabel: 46.9 width units, over the row budget of 44.2
[same-as-english] client.progress.habits.waterChange: identical
[same-as-english] client.progress.habits.waterValue: identical
[length] client.progress.habits.weekNone: 75.1 width units, over the row budget of 72.3
[length] client.progress.habits.weekSleep: 87.0 width units, over the row budget of 84.4
[glossary] client.progress.health.removeFailed: term "remove" lacks "susa"
[length] client.progress.health.saved: 35.7 width units, over the body budget of 33.3
[length] client.progress.health.savedFor: 35.0 width units, over the body budget of 32.3
[length] client.progress.loadFailed: 74.4 width units, over the body budget of 74.0
[same-as-english] client.progress.measure.change: identical
[length] client.progress.measure.chart: 28.3 width units, over the row budget of 28.1
[glossary] client.progress.measure.chartNone: term "log" lacks "tsala"
[glossary] client.progress.measure.replaces: term "log" lacks "tsala"
[length] client.progress.photos.add: 23.8 width units, over the row budget of 20.1
[length] client.progress.photos.addFirst: 23.1 width units, over the button budget of 22.6
[glossary] client.progress.photos.deleteBody: term "delete" lacks "sula"
[glossary] client.progress.photos.deleteFailed: term "delete" lacks "sula"
[length] client.progress.photos.empty: 69.2 width units, over the body budget of 68.7
[length] client.progress.photos.none: 25.3 width units, over the body budget of 20.8
[length] client.progress.photos.seeAll: 10.4 width units, over the button budget of 10.0
[length] client.progress.photos.sheetTitle: 14.1 width units, over the header budget of 12.3
[length] client.progress.tryAgain: 11.2 width units, over the button budget of 10.7
[glossary] client.progress.weight.chartNone: term "log" lacks "tsala"
[glossary] client.progress.weight.removeBody: term "remove" lacks "susa"
[glossary] client.progress.weight.removeFailed: term "remove" lacks "susa"
[length] client.progress.weight.replaces: 46.9 width units, over the body budget of 36.5
[length] coach.settings.biometric.failed: 52.8 width units, over the body budget of 45.8
[length] coach.settings.blocked.tryAgain: 11.2 width units, over the button budget of 10.7
[glossary] coach.settings.blocked.unblockFailed: term "block" lacks "sivela"
[glossary] coach.settings.delete.deleting: term "delete" lacks "sula"
[glossary] coach.settings.delete.owner: term "remove" lacks "susa"
[length] coach.settings.help.contactSoon: 90.8 width units, over the body budget of 90.6
[length] coach.settings.password.short: 26.8 width units, over the body budget of 26.0
[length] coach.settings.plan.trial: 29.8 width units, over the row budget of 29.5
[length] coach.settings.privacy.clientsSee: 14.9 width units, over the header budget of 12.3
[length] coach.settings.privacy.loadFailed: 38.7 width units, over the body budget of 37.5
[length] coach.settings.privacy.tryAgain: 11.2 width units, over the button budget of 10.7
[glossary] coach.settings.profile.bio.placeholder: term "story" lacks "story"
[glossary] coach.settings.profile.location.deniedWeb: term "share" lacks "avelana"
[length] coach.settings.profile.newClients.note: 81.8 width units, over the body budget of 78.1
[length] coach.settings.profile.newClients.title: 17.1 width units, over the header budget of 12.3
[glossary] coach.settings.profile.saved: term "profile" lacks "phurofayili"
[length] coach.settings.reminder.off: 27.5 width units, over the body budget of 27.1
[length] coach.settings.reminder.on: 46.1 width units, over the body budget of 45.8
[glossary] coach.settings.reminder.on: term "booked" lacks "Bukhiwile"
[glossary] coach.settings.reminder.onWeb: term "booked" lacks "Bukhiwile"
[glossary] coach.settings.rows.notifications: term "notification" lacks "xitiviso"
[same-as-english] coach.settings.rows.units.subtitle: identical
[same-as-english] coach.settings.rows.units.title: identical
[glossary] coach.settings.rows.units.title: term "Units and formats" lacks "Tiyuniti na tifomati"
[length] coach.settings.visibility.ghost.note: 50.6 width units, over the body budget of 49.0
[length] coach.settings.visibility.ghost.off: 22.3 width units, over the body budget of 15.6
[length] coach.settings.visibility.ghost.on: 50.6 width units, over the body budget of 49.0
[glossary] coach.settings.visibility.ghost.spoken: term "leave" lacks "siya"
[glossary] coach.settings.visibility.ghost.subtitle: term "leave" lacks "siya"
[length] coach.settings.visibility.week.off: 46.1 width units, over the body budget of 39.6
[length] coach.settings.visibility.week.on: 44.6 width units, over the body budget of 33.3
[length] coach.settings.visibility.week.title: 40.9 width units, over the row budget of 38.8
[length] coach.settings.wait.tryAgain: 11.2 width units, over the button budget of 10.7
[glossary] coach.social.post.storyIntro: term "Home" lacks "Kaya"
[glossary] coach.social.post.uploading: term "done" lacks "Endliwile"
[length] coach.social.reel.tryAgain: 11.2 width units, over the button budget of 10.7
[length] coach.social.reels.tryAgain: 11.2 width units, over the button budget of 10.7
[glossary] coach.social.stories.likesSpokenUnknown: term "likes" lacks "ti-like"
[glossary] coach.start.auth.email.enter: term "sign up" lacks "pfula akhawunti"
[length] coach.start.auth.password.short: 26.8 width units, over the body budget of 26.0
[length] coach.start.auth.tryAgain: 11.2 width units, over the button budget of 10.7
[length] coach.start.plan.card.trial: 23.8 width units, over the chip budget of 16.7
[length] coach.start.plan.ends.text: 85.6 width units, over the body budget of 81.2
[glossary] coach.start.plan.ends.text: term "free days" lacks "masiku ya mahala"
[length] coach.start.plan.footnote: 37.2 width units, over the body budget of 34.4
[length] coach.start.plan.freeDaysLeft: 20.8 width units, over the chip budget of 16.7
[glossary] coach.start.plan.freeDaysLeft: term "free days" lacks "masiku ya mahala"
[glossary] coach.start.plan.headline.trial: term "free trial" lacks "nkarhi wo ringeta wa mahala"
[length] coach.start.plan.intro.trial: 32.7 width units, over the body budget of 29.2
[glossary] coach.start.plan.intro.trial: term "free trial" lacks "nkarhi wo ringeta wa mahala"
[length] coach.start.plan.notice.ended: 78.1 width units, over the body budget of 69.8
[length] coach.start.plan.notice.trial: 116.1 width units, over the body budget of 113.5
[length] coach.start.plan.pill.daysFree: 14.9 width units, over the chip budget of 11.2
[length] coach.start.plan.pill.freeUntil: 15.6 width units, over the chip budget of 12.3
[glossary] coach.start.save.inUse: term "remove" lacks "susa"
[glossary] coach.start.save.notActive: term "plan" lacks "pulani"
[glossary] coach.start.save.notActive: term "account" lacks "akhawunti"
[length] coach.start.setup.continue: 10.4 width units, over the button budget of 10.0
[length] coach.start.welcome.clients.title: 21.6 width units, over the row budget of 21.4
[length] coach.start.welcome.startTrial: 31.2 width units, over the button budget of 31.0
```
