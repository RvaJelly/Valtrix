# tr-tn-g2. Setswana (`tn`), translate group g2: report

- **Package.** tr-tn-g2 (PLAN.md "Trains 5 to 8", step 2 row; Train 5, "Steps 2 to 7 of wave A").
- **Branch.** `worldwide-tr-tn-g2`, from e29db85.
- **Handover commit.** `df334e94d1d10f095927d09a519c40e80ac86a69`.
- **Files.** Six new files, nothing else: `i18n/tr/tn/coach/booking.json` (67 keys), `calendar.json` (233),
  `clients.json` (103), `exercises.json` (61), `frame.json` (45), `home.json` (151). All `by: "mt"`. No English change.
- `check.mjs` counts 660 translations in the six files; `i18n/groups.json` says 561 messages. All 660 keys of the
  English files are translated.

**How sure this is.** The translation comes from the model's own knowledge of Setswana, with the glossary and style
guide. No native speaker, dictionary or corpus was consulted. The translator read each message with arguments once
rendered with sample values, not in every combination of its branches.

## 1. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale tn --group 2` | 660 translated, 0 missing, 0 stale, 0 broken; 0 errors, 124 warnings | 4 s |
| `node i18n/tools/check.mjs --locale tn` (what CI runs) | 0 errors, 124 warnings (the other groups' 3,722 messages missing, as expected) | 4 s |

No screen was looked at (step 5).

## 2. Hard choices, for the reviewer and the native check

- **"Couldn’t …"** is "Ga re a kgona go …" throughout ("we could not"); to load is "laisa", to refresh
  "ntšhwafatsa", undo "dirolola", edit "baakanya", change "fetola".
- **Session status "Booked"** (`calendar.status.scheduled`, at most 10 letters) is "Peeletso", the noun: the
  glossary's "beeleditswe" has 11.
- **"Every {weekday}"** is "beke le beke ka {weekday}" (every week on Monday): "every" agrees with the noun class of each
  day, and this form fits all seven. On the session page the row "Repeats" is "Beke le beke" and its value "Ka
  Mosupologo"; read together they say "every Monday".
- **"Sessions to mark"** is an instruction, "Tshwaya dikatiso (di le 3)", shorter than the relative clause.
- **"Instant"** (booking mode) is "Ka tlhamalalo" (directly), the same words as in its explanation. **"No notice"** is
  "Nako epe fela" (any time at all), because "kitsiso" is a notification in the glossary.
- **Greetings.** "Moso o o monate", "Thapama e e monate", "Maitseboa a a monate". Many people simply say "Dumela"
  at any hour; a native speaker should choose. **(check)**
- **The trainer’s list of clients** is "lethathamo", as in "Lethathamo la bakatisi"; "lenaneo" stays the program.
- **`calendar.form.currentClient`** ("Current client", a paused or archived one) is "Modirelwa wa katiso e" (this
  session’s client): "wa jaanong" is the glossary’s "active".
- **No-shows as a count** are "ga a a tla makgetlo a le 3" (did not come 3 times).
- **`clients.invite.message.download`** keeps "More details" and "Install anyway" in English, in quotation marks: the
  translator assumed that Android shows this warning in English on a phone set to Setswana, and could not check it.
- **The placeholder gym** is "Mahikeng Gym", in place of Sea Point.
- **`calendar.form.price.theirs` and `usual`** say "400 · ya ga Thabo" and "400 · ya ka metlha", leaving out
  "tlhwatlhwa": the field’s label is that word and `max` leaves no room.
- **`clients.tab.noGoal`** says "Ga go na maikaelelo" (no goal), without "yet", for length.

## 3. Warnings left (124), for the fixer

- **Reference, not a fault (expected to clear when the other tn groups merge):** `exercises.muscle.*`, `exercises.equipment.*` and
  `exercises.library.line`, `frame.title.settings`, `notifications`, `privacy` and `units`, `home.settings`,
  `home.sheet.busy`, and the "Home" and "invite code" warnings of `clients.invite.*`. All four `same-as-english`
  warnings are among them.
- **The English word is not the glossary’s sense:** "block time" (`calendar.form.client.*`, `form.error.client`) is
  "ipeeletsa nako", the glossary’s own `blockTime`, not "thibela"; "Join video call" (`home.join.*`) is "tsena", as the
  glossary’s `join` note says; "share of the pack" (`session.price.packShare`) is "karolo"; "A free day"
  (`calendar.tab.empty.message`) is an open day; "plan their training" (`clients.tab.empty.message`) is a verb.
- **An inflected form the stem match misses:** "ga go a beelediwa", "beelediwa gabedi", "e nna e beeletsa",
  "ga e a duelwa", "malatsi a le 3 a mahala", "a sa tlang".
- **The noun is left out because the screen shows it:** `booking.hours.closed`, `clients.tab.archived.showSpoken`.
- **Glossary terms longer than their place:** `clients.status.paused`, `home.requests.status.withdrawn`,
  `calendar.session.payment.markPaid`, `frame.title.healthForm`, `booking`, `newClient`, `newWorkout`, `newPost`. Look at
  these first in the screenshots.
- **Length, the rest:** Setswana writes its concords as separate words, so counts and sentences run longer.

All 75 length warnings, in width units (translation, then budget):

- `booking.cancel.until`: 22.3, 21.2
- `booking.horizon.ahead`: 17.9, 13.4
- `booking.horizon.note`: 53.6, 47.9
- `booking.notice.ahead`: 14.9, 13.4
- `booking.preview.empty`: 64.0, 56.2
- `booking.preview.hidden`: 107.9, 103.1
- `booking.step.title`: 23.8, 22.8
- `calendar.book.repeatBooked`: 58.8, 57.3
- `calendar.book.repeatBookedOwn`: 37.2, 29.2
- `calendar.client.empty.title`: 33.5, 28.1
- `calendar.client.moreFailed`: 33.5, 31.2
- `calendar.client.summary`: 50.6, 40.2
- `calendar.form.book.count`: 17.9, 16.7
- `calendar.form.clash.checking`: 27.5, 26.0
- `calendar.form.clash.none`: 37.9, 31.2
- `calendar.form.day.next`: 17.1, 10.0
- `calendar.form.day.previous`: 17.1, 14.3
- `calendar.form.error.time`: 20.8, 18.7
- `calendar.form.pack.failed`: 99.0, 91.7
- `calendar.form.pack.split`: 88.5, 61.5
- `calendar.form.pack.uses`: 108.6, 101.0
- `calendar.form.picker.noMatch`: 26.8, 20.8
- `calendar.form.repeat.from`: 84.1, 80.2
- `calendar.repeat.lastDay`: 13.4, 12.0
- `calendar.repeat.stopUnfinished`: 58.0, 54.2
- `calendar.session.bookAgainSpoken`: 35.7, 34.8
- `calendar.session.markedNote`: 25.3, 22.9
- `calendar.session.markLater.client`: 59.5, 59.4
- `calendar.session.noShowAgain`: 76.6, 52.1
- `calendar.session.payment.markPaid`: 12.6, 10.7
- `calendar.session.price.none`: 11.9, 10.0
- `calendar.session.price.spoken`: 49.8, 49.0
- `calendar.session.priceSheet`: 14.9, 14.5
- `calendar.tab.empty.message`: 15.6, 11.5
- `calendar.tab.summary`: 43.2, 38.8
- `calendar.toMark.undoFailed`: 27.5, 26.0
- `clients.invite.notNow`: 10.4, 10.0
- `clients.invite.numberNotSaved`: 29.0, 26.0
- `clients.person.askAgain`: 33.5, 33.3
- `clients.status.paused`: 14.9, 10.0
- `clients.tab.noMatch`: 23.8, 20.8
- `clients.tab.noneActive`: 66.2, 61.5
- `exercises.library.empty.group`: 29.8, 27.1
- `exercises.library.empty.search`: 26.0, 24.0
- `exercises.usage.failed`: 34.2, 32.3
- `frame.title.booking`: 19.3, 15.6
- `frame.title.healthForm`: 15.6, 12.3
- `frame.title.newClient`: 13.4, 12.0
- `frame.title.newPost`: 14.1, 12.0
- `frame.title.newWorkout`: 14.9, 12.3
- `frame.title.subscription`: 14.1, 13.4
- `home.chats.empty.title`: 19.3, 18.0
- `home.need.inviteSent`: 32.0, 28.1
- `home.need.noShows`: 46.1, 36.2
- `home.need.pack`: 29.0, 22.8
- `home.need.waitedDays`: 11.2, 10.0
- `home.needRow.markPaidSpoken`: 16.4, 11.9
- `home.needRow.message`: 11.9, 10.0
- `home.needRow.sellSpoken`: 15.6, 14.3
- `home.needs.empty.message`: 107.9, 95.8
- `home.needsYou.refreshFailed`: 29.8, 27.1
- `home.news.end`: 32.0, 29.2
- `home.news.olderFailed`: 29.8, 29.2
- `home.news.refreshFailed`: 34.2, 31.2
- `home.request.approveSpoken`: 20.8, 20.2
- `home.requests.refreshFailed`: 33.5, 32.3
- `home.requests.status.withdrawn`: 12.6, 10.0
- `home.sheet.message`: 11.9, 10.0
- `home.sheet.pack`: 32.7, 26.8
- `home.shortcut.clientSpoken`: 13.4, 11.9
- `home.shortcut.workoutSpoken`: 14.9, 13.1
- `home.toast.booked`: 22.3, 20.8
- `home.today.loadFailed`: 29.8, 29.2
- `home.today.refreshFailed`: 34.2, 27.1
- `home.updates.more`: 18.6, 18.0

## 4. For the glossary and style guide

- `paused`: a short form for chips ("Emisitswe") would clear the longest status chip; its note asks for "ka nakwana"
  always.
- `booked`: a form for the 10-letter status ("Peeletso", or a native speaker’s better word).
- `approve`, `accept`: "E dumeletswe" and "O amogetswe" stand alone on chips and follow kopo and modirelwa.
- The style guide could give "every {weekday}" ("beke le beke ka …"), "Couldn’t …" ("Ga re a kgona go …"), and the words
  for load, refresh, undo and edit, so that the other groups use the same ones.

## 5. For the conductor

- Groups g3 to g6 of `tn` may have chosen other words for "Couldn’t", load, refresh, undo and edit: section 2 lists this
  group’s, for the step 3 reviewers.
- `booking.modeNote.approve`, `onHome`, `frame.tab.homeWaiting` and the invite messages quote the coach and client "Home"
  tabs: both should be "Gae".
- Nothing outside the six files was changed or is needed.
