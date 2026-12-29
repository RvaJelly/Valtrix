# tr-ve-g4: Tshivenda, group g4

Handover commit: 83ce8b089694c11026efba23851bfa4e4f46322b (branch `worldwide-tr-ve-g4`, base e29db85).

## What changed

Eight new files, every message `by: "mt"`: `i18n/tr/ve/coach/{settings,social,start}.json` and
`i18n/tr/ve/client/{booking,food,health,home,progress}.json`. 846 messages are translated; the 847th,
`coach.start.plan.card.name`, is `translate: false`. `groups.json` and PLAN.md say 618 for the group; the English
files hold 847. No English, code, glossary or style file changed; there is no English change.

## Checks

| Command | Result | When |
|---|---|---|
| `node i18n/tools/check.mjs --locale ve --group 4` | pass: 846 translated, 0 missing, 0 stale, 0 broken, 0 errors, 138 warnings | 2026-12-29 06:27 UTC, 0m3.581s |

Also compared by a scratch script: line breaks and no-break spaces match the English, except in two links that are
one word in Tshivenda (`Dzhena`).

## Hard choices, for the reviewer

All of this is machine translation that no speaker has read. The words below are the ones I am least sure of.

- Body measurements: waist "khundu", hips "nyonga", thigh "tshirumbi", arm "tshanḓa" (also the hand). "Khundu" and
  "nyonga" need a speaker most.
- Colours: "tshitopi" (yellow), "tshiswiri" (orange), "phephulu" (purple), "mudala wa lutombo" (teal), "lutombo
  lutswu" (navy).
- "muthethe / mithethe" (minute), "sekonde" (second), "fulufulu" (energy in food) against "nungo" (a person's energy),
  "mutsiko" (stress), "phasiwede" (password), "tshigandiso tsha munwe" (fingerprint), "bayomethiriki" (biometrics),
  "burausa", "saithi", "Luisimane" (the English language).
- On and off are "funga" and "dzima" (to light, to put out), as for a lamp.
- "Couldn't load / save" is "Ro kundelwa u …" (we failed to), or a passive where shorter ("A yo ngo vhulungwa").
- "Sync" is "vusulusa" (refresh). "Appearance" is "mbonalo", "theme" "tshivhumbeo", "location" "vhupo".
- The food label is "phakhethe" (the packaging), so no loan for "label" is needed.
- "Message {name}" is "Rumela {name} mulaedza", with nothing joined to the name.
- "Welcome back" is "Ro takala no vhuya" (we are glad you came back); greetings are "Ndi matsheloni / masiari /
  madekwana". "Coach more. Admin less." became "Pfumbudzani zwinzhi. Ṅwalani zwiṱuku." (train much, write little).
- Placeholders made local: Thohoyandou, Tshidzimba (a dish), "Nungo Ntswa" (a business name). Weet-Bix and Woolworths
  stay.
- `client.progress.weight.chartRange` says "Miṅwedzi 3" without the concord "ya", to fit its `max` of 11.
- `coach.social.ago.days` is "2ḓ", made like the English "2d".
- "Recent foods" is "Zwiḽiwa zwo ḽiwaho" (foods eaten); the literal wording was over its budget.

## Warnings left

The length warnings left are mostly fixed glossary wording (the sentence about the internet connection, "humisela
murahu", "lwa tshifhinganyana") or short English words. The other kinds are false alarms unless a line says otherwise:
"Health Connect" read as "connected"; messages that are only a `{@key}` or units; the path sign "›"; "in progress";
"story" for a life story; "leave" for leaving a field empty; "pack" for packaging, as the glossary asks.
`client.progress.weight.replaces` and `measure.replaces` really do drop "logged" ("the weight of that day").

- **length** (83): `client.booking.book.booked` (39.4 of 32.3), `client.booking.book.noTimes` (52.1 of 41.7), `client.booking.book.pageFailed` (46.1 of 41.7), `client.booking.book.requested` (46.9 of 45.8), `client.booking.book.timesFailed` (46.1 of 41.7), `client.booking.row.spoken` (73.7 of 70.8), `client.booking.sheet.cancelFailed` (56.5 of 55.2), `client.booking.sheet.toChange` (49.1 of 43.7), `client.booking.waiting.withdrawConfirm` (11.2 of 10.0), `client.booking.waiting.withdrawFailed` (61.0 of 57.3), `client.booking.waiting.withdrawn` (21.6 of 18.7), `client.food.custom.badMacros` (56.5 of 56.2), `client.food.custom.save` (15.6 of 14.3), `client.food.custom.saveFailed` (67.0 of 63.5), `client.food.custom.unknownBarcode` (113.8 of 107.3), `client.food.diary.loadFailedHint` (40.9 of 37.5), `client.food.plan.title` (32.0 of 29.5), `client.food.search.noRecent` (19.3 of 16.7), `client.health.page.syncNow` (10.4 of 10.0), `client.home.answer.time` (55.1 of 53.1), `client.home.frame.title.photos` (17.1 of 16.7), `client.home.health.text` (84.1 of 79.2), `client.home.request.withdraw` (11.2 of 10.0), `client.home.tab.chats` (8.2 of 8.0), `client.home.today.saved` (17.1 of 13.5), `client.home.today.unsaved.save` (10.4 of 10.0), `client.home.trainers.paused` (21.6 of 10.0), `client.home.withdraw.confirm` (11.2 of 10.0), `client.home.withdraw.done` (21.6 of 18.7), `client.home.withdraw.failed` (61.0 of 57.3), `client.progress.checkIn.loadFailed` (72.2 of 68.7), `client.progress.checkIn.pastWins` (11.2 of 8.9), `client.progress.checkIn.start` (11.2 of 10.0), `client.progress.habits.lastWeek` (14.9 of 12.0), `client.progress.habits.loadFailed` (66.2 of 65.6), `client.progress.habits.weekNone` (76.6 of 72.3), `client.progress.habits.weekSleep` (86.3 of 84.4), `client.progress.health.intro` (187.5 of 181.2), `client.progress.health.saved` (35.0 of 33.3), `client.progress.health.saveFailed` (55.8 of 53.1), `client.progress.loadFailed` (74.4 of 74.0), `client.progress.photos.add` (20.8 of 20.1), `client.progress.photos.addFirst` (23.1 of 22.6), `client.progress.photos.compareLabel` (11.2 of 10.0), `client.progress.photos.empty` (71.4 of 68.7), `client.progress.photos.loadFailed` (66.2 of 65.6), `client.progress.photos.olderFailed` (68.4 of 66.7), `client.progress.photos.saveFailed` (57.3 of 56.2), `client.progress.weight.title` (15.6 of 12.3), `coach.settings.biometric.failed` (47.6 of 45.8), `coach.settings.blocked.unblock` (12.6 of 10.0), `coach.settings.blocked.unblocked` (26.0 of 25.0), `coach.settings.blocked.unblockFailed` (35.0 of 29.2), `coach.settings.privacy.clientsSee` (16.4 of 12.3), `coach.settings.profile.newClients.note` (80.4 of 78.1), `coach.settings.profile.newClients.title` (14.1 of 12.3), `coach.settings.profile.saved` (17.1 of 14.5), `coach.settings.profile.specialties.title` (23.1 of 20.1), `coach.settings.reminder.off` (28.3 of 27.1), `coach.settings.theme.dark` (10.4 of 10.0), `coach.settings.visibility.ghost.note` (58.0 of 49.0), `coach.settings.visibility.ghost.off` (27.5 of 15.6), `coach.settings.visibility.ghost.on` (58.0 of 49.0), `coach.settings.visibility.ghost.subtitle` (113.1 of 111.5), `coach.settings.visibility.saveFailed` (56.5 of 56.2), `coach.settings.visibility.week.on` (38.7 of 33.3), `coach.social.media.tooBig` (86.3 of 81.2), `coach.social.post.rules.intro` (123.5 of 119.8), `coach.social.reel.checkInternet` (40.9 of 37.5), `coach.social.stories.like` (12.6 of 11.9), `coach.social.stories.next` (17.1 of 11.9), `coach.social.stories.unlike` (19.3 of 14.3), `coach.start.auth.signOut` (12.6 of 10.0), `coach.start.plan.card.trial` (20.8 of 16.7), `coach.start.plan.ends.text` (84.1 of 81.2), `coach.start.plan.freeDaysLeft` (23.1 of 16.7), `coach.start.plan.pill.daysFree` (12.6 of 11.2), `coach.start.plan.pill.earlyAccess` (15.6 of 13.4), `coach.start.plan.subscriptionTerms` (21.6 of 21.4), `coach.start.setup.next` (40.9 of 39.6), `coach.start.setup.title` (14.9 of 12.0), `coach.start.updatePending.title` (14.1 of 13.4), `coach.start.welcome.headline` (27.5 of 25.7).
- **glossary** (42): `client.booking.book.missing`, `client.food.add.scanDetail`, `client.food.custom.badBarcode`, `client.food.custom.badServing`, `client.food.search.credit`, `client.health.card.connectNote`, `client.health.card.getHealthConnect`, `client.health.card.getHealthConnectNote`, `client.health.card.refused`, `client.health.consent.read`, `client.health.consent.stop`, `client.health.page.healthConnect`, `client.health.page.missing`, `client.health.page.open`, `client.health.page.privacy`, `client.health.page.privacy`, `client.health.page.problem.missing`, `client.health.page.problem.permission`, `client.health.page.problem.read`, `client.health.page.statusOffNote`, `client.health.page.trainers`, `client.health.stop.message`, `client.home.frame.title.notifications`, `client.home.frame.title.privacy`, `client.home.frame.title.settings`, `client.home.frame.title.units`, `client.home.settings`, `client.home.today.going.label`, `client.home.today.inProgress`, `client.progress.health.intro`, `client.progress.measure.replaces`, `client.progress.weight.replaces`, `coach.settings.profile.bio.placeholder`, `coach.settings.profile.location.deniedWeb`, `coach.settings.rows.notifications`, `coach.settings.rows.units.title`, `coach.settings.visibility.ghost.spoken`, `coach.settings.visibility.ghost.subtitle`, `coach.social.post.storyIntro`, `coach.start.save.notActive`, `coach.start.save.notActive`, `coach.start.signUp.tickAgain`.
- **same-as-english** (11): `client.food.custom.energyUnit`, `client.health.page.privacy`, `client.home.frame.title.units`, `client.home.today.water.add`, `client.home.today.water.goal`, `client.progress.habits.sleepChip`, `client.progress.habits.waterChange`, `client.progress.habits.waterValue`, `client.progress.measure.change`, `coach.settings.rows.units.subtitle`, `coach.settings.rows.units.title`.
- **punctuation** (2): `client.health.card.refused`, `client.health.consent.stop`.

## For the glossary, the style guide and the conductor

- Glossary `checkIn` gives the button as "Ḓadzani muvhigo", but the style guide says buttons take the bare verb. I kept
  the glossary's form; "Ḓadza muvhigo" would also fit the button.
- Glossary `paused` always wants "lwa tshifhinganyana", which is twice the chip's budget on
  `client.home.trainers.paused`. A short form for chips ("Yo imiswa") would solve it.
- Terms worth adding, so the groups agree: password, minute, second, on/off, browser, fingerprint, stress, the colours
  and the body parts above.
- `coach.settings.theme.system` ("Zwi ḓiitaho") should match `format.app.page.automatic` in group g5.
- "Health Connect" could go in the `same` list; the checker's "connected" warnings on it are noise in every language.
- The commits carry the trailer of the model that did the work, not the one in the task text.
