# tr-ts-g2: Xitsonga (`ts`), group g2

Base e29db85, branch `worldwide-tr-ts-g2`, handover commit bace8fb4268ac06624ddc8ec19b5f4c3a4e93250. The six files under `i18n/tr/ts/coach/`:
`booking.json` (67 messages), `calendar.json` (233), `clients.json` (103), `exercises.json` (61), `frame.json` (45) and
`home.json` (151), every one `by: "mt"`. That is 660 entries; the brief says 561. The files and the check both give 660.
Nothing else changed and no English change is asked for.

This is a machine translation. No Xitsonga speaker has read it.

## Check

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale ts --group 2` on the handover commit | pass: 660 translated, 0 missing, 0 stale, 0 broken, 0 errors, 182 warnings | 06:15:37 UTC, 2026-12-29, 5 s |

Nothing was looked at on a screen (step 5 does that).

## Choices to look at first

- "Every Tuesday" is "Vhiki na vhiki hi Ravumbirhi" (every week on Tuesday). The style guide's "Ravuntlhanu yin'wana na
  yin'wana" needs a concord that may change with the day, and the same sentence has to serve all seven days. In the chip
  beside "Yi vuyelela" (`calendar.session.repeatsEvery`) it is only "Hi Ravumbirhi".
- `frame.title.bookSession` is "Bukha sexini", an imperative, although the guide wants titles as nouns or infinitives: the
  same text is a Home shortcut and a checklist step beside other imperatives.
- "App" stays "app"; "phone" is "foni", "gym" "jimi", "note" "notsi" (tinotsi), "time zone" "zoni ya nkarhi", "class"
  "tlilasi", "tap" "tshikelela", "search" "lavisisa", "undo" "tlherisela" (the same word as Restore). None is in the glossary.
- "Workout" has no plural, so "Workouts" and "your workouts" are "Ku jima" and "ku jima ka wena".
- Greetings: "Avuxeni", "Inhlikanhi" (afternoon), "Riperile" (evening). The afternoon one is the least certain.
- "Instant" (`booking.mode.auto`) is "Hi ku hatlisa" (quickly): 16 letters leave no room for "straight into the calendar".
- `booking.notice.*` and `horizon.*`: the values are bare lengths ("Tiawara ta 12"), "ahead" being carried by the titles
  "Bukha ka ha sele" and "Bukha ku fika eka". "No notice" is "Nkarhi hinkwawo" (any time).
- `calendar.form.currentClient` is "Khasimende ra sexini leyi" (this session's client): "ra sweswi" means an active client
  in the glossary, and this text stands for one who is paused or archived.
- "Not on Voltrix" is "A ri na Voltrix" (does not have Voltrix).
- Statuses quoted after "marked" keep their own form after a colon ("Yi funghiwile: endliwile").
- "More details" and "Install anyway" stay English in the download invite: Android has no Xitsonga, as far as I know.
- A client is "ri" where "khasimende" is the subject and "u, wa yena, n'wi" after a name or where no noun stands.
- `person.someone` is "Un'wana"; for an unnamed person inside a sentence, "Munhu loyi" (this person).

## Warnings left for the fixer

### Length (117): width units / budget

Most are body sentences. The repeated ones come from the style guide's fixed phrases: "A swi kotekanga ku ... Ringeta
nakambe." and the button "Ringeta nakambe". The tabs "Makhasimende" and "Minongonoko" and the titles from the glossary
("Mali leyi u yi tirheleke", "Ku tirhisa ka ha ri na nkarhi") are the ones to see on a screen.

- body: `booking.horizon.note` 51.3/47.9, `booking.lengths.keepOne` 28.3/26.0, `booking.loadFailed` 44.6/42.7, `booking.modeNote.off` 33.5/29.2, `booking.place.note` 75.1/74.0, `booking.preview.empty` 68.4/56.2, `booking.saveFailed` 32.7/26.0, `calendar.book.repeatBooked` 63.2/57.3, `calendar.book.repeatBookedOwn` 37.9/29.2, `calendar.client.moreFailed` 39.4/31.2, `calendar.form.clash.failed` 64.0/59.4, `calendar.form.clash.none` 37.9/31.2, `calendar.form.client.loadFailed` 35.7/33.3, `calendar.form.dayFailed` 66.2/65.6, `calendar.form.error.time` 19.3/18.7, `calendar.form.pack.failed` 96.0/91.7, `calendar.form.pack.split` 78.1/61.5, `calendar.form.pack.uses` 107.9/101.0, `calendar.form.repeat.from` 93.7/80.2, `calendar.form.repeat.zone` 34.2/24.0, `calendar.form.until.explain` 78.1/74.0, `calendar.repeat.endFailed` 34.2/31.2, `calendar.repeat.removeAsk.body` 87.8/82.3, `calendar.repeat.until.explain` 96.0/92.7, `calendar.scope.clashCheckFailed` 51.3/47.9, `calendar.session.markedNote` 26.0/22.9, `calendar.session.moveFailed` 40.2/31.2, `calendar.session.noShowAgain` 61.8/52.1, `calendar.session.paidCancelled` 96.0/82.3, `calendar.session.price.changeFailed` 34.2/31.2, `calendar.session.price.earnings` 72.9/60.4, `calendar.session.price.saveFailed` 32.7/26.0, `calendar.session.stopAsk.body` 101.2/93.7, `calendar.session.stopFailed` 35.0/29.2, `calendar.tab.empty.message` 14.9/11.5, `calendar.toMark.explain` 66.2/64.6, `calendar.toMark.saveFailed` 32.7/26.0, `calendar.toMark.undoFailed` 35.0/26.0, `clients.form.emailNewInvite` 43.9/41.7, `clients.form.phoneOff` 100.4/100.0, `clients.invite.askWho` 40.9/37.5, `clients.invite.numberNotSaved` 29.8/26.0, `clients.invite.sendFailed` 39.4/37.5, `clients.person.answerFailed` 32.7/28.1, `clients.person.askAgain` 41.7/33.3, `clients.tab.noMatch` 27.5/20.8, `clients.tab.noneActive` 75.1/61.5, `exercises.library.empty.group` 27.5/27.1, `exercises.library.empty.search` 29.0/24.0, `exercises.usage.failed` 38.7/32.3, `home.money.loadFailed` 34.2/33.3, `home.needsYou.refreshFailed` 27.5/27.1, `home.news.end` 30.5/29.2, `home.request.booked` 17.9/17.7, `home.sheet.answerFailed` 32.7/28.1, `home.toast.booked` 27.5/20.8, `home.toast.cancelled` 29.8/29.2, `home.toast.requested` 27.5/25.0, `home.today.empty.message` 29.0/28.1, `home.today.loadFailed` 29.8/29.2, `home.today.refreshFailed` 29.8/27.1, `home.updates.clearFailed` 40.9/39.6.
- button: `booking.addFirst.confirm` 11.9/10.7, `booking.hold.less` 39.4/38.1, `booking.hold.more` 40.2/38.1, `booking.hours.add` 11.9/10.7, `booking.tryAgain` 11.2/10.7, `calendar.client.showMore` 11.9/10.7, `calendar.dayPick.nextMonth` 12.6/11.9, `calendar.form.day.next` 10.4/10.0, `calendar.tab.nextWeek` 11.2/10.7, `calendar.tryAgain` 11.2/10.7, `clients.add.same.confirm` 17.1/11.9, `clients.form.add` 14.1/11.9, `clients.invite.tryAgain` 11.2/10.7, `clients.tab.add` 14.1/11.9, `exercises.library.tryAgain` 11.2/10.7, `exercises.usage.tryAgain` 11.2/10.7, `frame.backSpoken` 12.6/10.0, `home.chats.empty.clients` 15.6/15.5, `home.join.button` 22.3/17.9, `home.join.spoken` 25.3/25.0, `home.needRow.markPaidSpoken` 19.3/11.9, `home.needRow.message` 13.4/10.0, `home.requests.seeAllSpoken` 22.3/20.2, `home.sheet.bookAnyway` 14.9/13.1, `home.sheet.message` 13.4/10.0, `home.shortcut.clientSpoken` 15.6/11.9, `home.shortcut.workoutSpoken` 13.4/13.1, `home.tryAgain` 11.2/10.7.
- chip: `booking.notice.none` 11.2/10.0, `booking.place.none` 10.4/10.0, `booking.saved` 11.2/10.0, `calendar.session.saved` 11.2/10.0, `home.stats.activeClients` 16.4/15.6.
- header: `exercises.form.newTitle` 14.1/13.4, `exercises.usage.title` 17.9/16.7, `frame.title.booking` 16.4/15.6, `frame.title.earnings` 17.9/12.0, `frame.title.needsYou` 12.6/12.0, `frame.title.newClient` 15.6/12.0, `frame.title.newExercise` 14.1/13.4, `frame.title.newProgram` 14.9/12.3, `frame.title.newWorkout` 13.4/12.3, `frame.title.subscription` 21.6/13.4.
- row: `booking.preview.title` 23.8/21.4, `calendar.repeat.every` 26.0/25.4, `calendar.repeat.span` 26.0/25.4, `calendar.session.bookAgainSpoken` 36.5/34.8, `calendar.session.moved` 26.8/21.4, `exercises.library.empty.title` 25.3/24.1, `home.need.inviteSent` 35.0/28.1, `home.need.pack` 23.8/22.8, `home.needs.kind.missedCheckIn` 23.8/21.4, `home.updates.more` 19.3/18.0.
- tab: `frame.tab.clients` 8.9/8.0, `frame.tab.programs` 8.2/8.0.

### Glossary (61)

Three causes: a reference to a message of another group, which reads as English until that group merges (Settings, Units
and formats, muscle names, Home and the invite code of the client app); the right word in a form the glossary does not list
("leti bukhiweke", "bukheriwile", "susiwa", "suriwa", "arile", "hakeriwa"); and an English word used in another sense: "block time" is
"pfala nkarhi" and not "sivela", "share of the pack" is "xiavelo", "a free day" is not one without cost, and joining a call
is "nghena" (all four as the glossary's own notes say). `calendar.client.empty.title`, `clients.invite.message.link`,
`home.stats.earnedSpoken` and `home.news.olderFailed` reword the term.

`booking.hold.note` (booked), `booking.hours.closed` (book), `booking.modeNote.auto` (booking), `calendar.client.empty.title` (done), `calendar.form.clash.doubleBooked` (booked), `calendar.form.clash.failed` (booked), `calendar.form.client.none` (block), `calendar.form.client.noneActive` (block), `calendar.form.client.spoken` (block), `calendar.form.error.client` (block), `calendar.form.until.explain` (booking), `calendar.repeat.removeAsk.body` (booked), `calendar.repeat.removeAsk.body` (remove), `calendar.repeat.until.explain` (booking), `calendar.session.deleteAsk.body` (remove), `calendar.session.deleting` (delete), `calendar.session.payment.notPaid` (paid), `calendar.session.price.packShare` (share), `calendar.session.stopAsk.body` (remove), `calendar.tab.empty.message` (free days), `calendar.tab.empty.title` (booked), `calendar.toMark.explain` (done), `clients.appStatus.declined` (decline), `clients.invite.home` (Home), `clients.invite.message.accept` (invite code), `clients.invite.message.accept` (Home), `clients.invite.message.download` (invite code), `clients.invite.message.download` (Home), `clients.invite.message.link` (invite), `clients.invite.message.link` (invite code), `clients.invite.message.link` (Home), `clients.invite.sentHome` (Home), `clients.tab.rowSpoken` (decline), `exercises.equipment.band` (band), `exercises.equipment.none` (bodyweight), `exercises.form.deleteBody` (remove), `exercises.library.line` (glutes), `exercises.library.line` (full body), `exercises.library.line` (bodyweight), `exercises.library.line` (band), `exercises.muscle.fullBody` (full body), `exercises.muscle.glutes` (glutes), `frame.title.notifications` (notification), `frame.title.privacy` (Privacy), `frame.title.settings` (Settings), `frame.title.units` (Units and formats), `home.account.trial.title` (free days), `home.join.button` (join), `home.join.spoken` (join), `home.needs.empty.message` (owes), `home.needs.kind.missedCheckIn` (missed), `home.news.empty.message` (health form), `home.news.olderFailed` (updates), `home.request.booked` (booked), `home.requests.empty.message` (train with), `home.settings` (Settings), `home.stats.earnedSpoken` (earnings), `home.toast.booked` (booked), `home.today.empty.title` (booked), `home.update.booked` (booked), `home.update.health` (health form).

### Same as English (4)

References only; they clear when the other groups merge: `exercises.library.line`, `exercises.muscle.fullBody`, `frame.title.units`, `home.sheet.busy`.

## For the conductor

- PLAN.md rule 12 says translation packages write no report; the brief asks for this one, so it is here.
- Commits carry the trailer of the model that did the work, not the one named in the brief.
- Words the glossary could fix for all six groups: app, time zone, gym, note, tap, search, undo, equipment
  ("switirhisiwa"), phone.
- Forms the glossary could list: "leti bukhiweke", "bukheriwile", "susiwa", "suriwa", "ri arile".
- Style guide: say which concord "every" takes for each weekday, or adopt "Vhiki na vhiki hi ...".
- For native review: the choices above, "xiviko xa vhiki", "Ku languteka" (Appearance) and "Tumbuluxa ku jima" (Build a
  workout).
