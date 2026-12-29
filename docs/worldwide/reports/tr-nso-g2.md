# tr-nso-g2. Sepedi (`nso`), group g2: report

- **Package.** tr-nso-g2 (PLAN.md "Trains 5 to 8", step 2; Train 5, wave A), from e29db85.
- **Branch.** `worldwide-tr-nso-g2`.
- **Handover commit.** `c60f9b2d62dfba88718e1645b0a286092f37c244`.
- **Files.** Six new files, nothing else: `i18n/tr/nso/coach/{booking,calendar,clients,exercises,frame,home}.json`
  (67, 233, 103, 61, 45 and 151 messages: 660, all `by: "mt"`). `i18n/groups.json` says 561 for g2; the English files
  hold 660 and every one is translated.
- **English changes.** None.
- **How sure this is.** Written by a model from its own knowledge of the language, with no native speaker or dictionary.

## 1. Check

| Command | Result | When |
|---|---|---|
| `node i18n/tools/check.mjs --locale nso --group 2` | pass: 660 translated, 0 missing, 0 stale, 0 broken; 0 errors, 112 warnings (first run: 1 error, 132 warnings) | 2026-12-29, 05:40 UTC, on the handover commit |

## 2. Hard choices (for the reviewer)

- **Greeting** (`home.greeting`): "Dumela" at all three times of day. "Good morning / afternoon / evening" word for word
  is a calque; the usual greeting does not change with the hour. "Thobela" is the more respectful choice.
- **No-show.** "Ga se a tla" in sentences and on buttons. The status chip (`calendar.status.noShow`, at most 10
  characters) cannot hold it (11), so it is "Go se tle", from the glossary's forms. How often: "Ga se a tla ga 3".
- **Booked** as a status (at most 10): "Peeletšo" (a booking), as "Beeleditšwe" has 11 characters. "Khansetšwe" has
  exactly 10, bare as the style guide allows.
- **Every Monday**: "Beke le beke ka Mošupologo". One form fits all seven days, whose noun classes differ.
- **Current client** (`calendar.form.currentClient`): "Modirelwa wa katišo ye" (this session's client). The note says it
  is a paused or archived client, and "wa gabjale" is the glossary's word for an active one.
- **Prices in placeholders** (`form.price.theirs`, `.usual`): "{amount} · ya ga {first}" and "· ya ka mehla", without
  "theko" (the field's label). With "Mahala" for "Free", the full words would pass the hard limits of 18 and 24.
- **Instant** booking: "Ka boyona" (by itself). **Ask me first**: "Mpotšiše pele".
- **Add anyway / Book anyway**: "Oketša fela", "Beeletša fela" ("just add"). The longer "le ge go le bjalo" stays where
  there is room.
- **Message** on the session page's button (`calendar.session.message`): "Molaetša", shorter than the glossary's button
  form "Romela molaetša".
- **Asked just now**: "O sa tšwa go kgopela" (has just asked), instead of a time after the verb. Asked to train earlier:
  the label "Kgopelo ya go katišwa: {when}", so the time cannot be read as when the training was.
- **They** for one person of unknown name: singular ("gagwe", "motho yo"), never the plural.
- **More details, Install anyway** (`clients.invite.message.download`): left in English, on the belief that Android has
  no Sepedi interface and shows them in English. To be confirmed on a phone.
- **Placeholders.** "Polokwane Gym" replaces "Sea Point Gym"; "Sled Push" stays, as names of lifts do.

## 3. Words the glossary or style guide could fix

Used here throughout, with no entry in either; the other groups may differ until one is chosen:

| English | Used |
|---|---|
| Couldn’t … | Ga se ra kgona go …; short: Ga se ya bolokwa |
| Try again | Leka gape |
| load, refresh | laiša, mpshafatša |
| add (a client, an exercise); enter (hours, an email) | oketša; tsenya |
| edit, change | fetola |
| undo | dirolla |
| show, hide | bontšha, uta |
| skip (a week) | tlola |
| move (a session) | šuthiša |
| tap | tobetša |
| search | nyaka |
| notes; a client’s note | dintlha; molaetšana |
| equipment | didirišwa |
| time zone | selete sa nako |
| gap | sekgoba |
| optional | (ge o nyaka) |
| Off | E timilwe |

The glossary’s “feletšwe ke nako”, “gogela morago” and “emišitšwe nakwana” are long for a chip; a short chip form for
each would clear three warnings.

## 4. Warnings left

- **length (62).** Sentences run longer than English, as the style guide says. Most are wrapping body text. To look at
  on a small screen first: `clients.status.paused`, `home.requests.status.expired` and `.withdrawn`,
  `home.needRow.markPaid`, `calendar.session.payment.markPaid`, `frame.tab.chat` (the expected one of Train 5) and the
  headers `frame.title.subscription`, `.newWorkout`, `.booking`.
- **same-as-english (4).** `exercises.library.line`, `exercises.muscle.fullBody`, `frame.title.units`,
  `home.sheet.busy`: references only, which show the target's translation once that is merged.
- **glossary (46).** Reference-only messages, and messages that quote a label by reference (Home, the invite code
  button), clear when the quoted keys are translated. The rest are the check's stem match:
  - "block time" is matched to blocking a person; the glossary's "ipeeletša nako" is used.
  - "join" a call is "tsena", "free day" is a day with nothing booked, "share" of a pack is a part, "plan" is the verb,
    all as the glossary's own notes say or imply.
  - "theko ya gago ya ka mehla", "mmušetša", "beeletšwa" and "ga se ya lefelwa" are inflected forms of the terms.
  - "Nothing booked" is "Ga go peeletšo" (no booking).

Every warning, by key:

```
length
  booking.hours.closed
  booking.loadFailed
  booking.modeNote.off
  booking.notice.none
  booking.offExplain
  booking.preview.empty
  booking.preview.hidden
  calendar.book.repeatBooked
  calendar.book.repeatBookedOwn
  calendar.client.moreFailed
  calendar.client.showMore
  calendar.dayPick.nextMonth
  calendar.form.clash.anyway
  calendar.form.clash.none
  calendar.form.day.next
  calendar.form.day.previous
  calendar.form.pack.split
  calendar.form.pack.uses
  calendar.form.picker.noMatch
  calendar.form.repeat.from
  calendar.form.repeat.zone
  calendar.repeat.ended
  calendar.repeat.endedLeft
  calendar.repeat.lastDay
  calendar.repeat.stopUnfinished
  calendar.session.moved
  calendar.session.noShowAgain
  calendar.session.paidCancelled
  calendar.session.payment.markPaid
  calendar.tab.nextWeek
  calendar.toMark.undoFailed
  clients.invite.notNow
  clients.person.askAgain
  clients.status.paused
  clients.tab.noMatch
  frame.tab.chat
  frame.title.booking
  frame.title.healthForm
  frame.title.newClient
  frame.title.newPost
  frame.title.newWorkout
  frame.title.subscription
  home.chats.empty.title
  home.need.inviteSent
  home.need.pack
  home.needRow.markPaid
  home.needRow.markPaidSpoken
  home.needRow.message
  home.needRow.sellSpoken
  home.needs.empty.message
  home.needsYou.refreshFailed
  home.news.olderFailed
  home.news.refreshFailed
  home.request.approveSpoken
  home.requests.refreshFailed
  home.requests.status.expired
  home.requests.status.withdrawn
  home.sheet.message
  home.shortcut.clientSpoken
  home.shortcut.workoutSpoken
  home.today.loadFailed
  home.today.refreshFailed
glossary
  calendar.client.empty.title
  calendar.form.clash.doubleBooked
  calendar.form.clash.failed
  calendar.form.client.none
  calendar.form.client.noneActive
  calendar.form.client.spoken
  calendar.form.error.client
  calendar.form.price.setUsual
  calendar.form.price.usual
  calendar.form.until.explain
  calendar.repeat.until.explain
  calendar.session.payment.notPaid
  calendar.session.price.packShare
  calendar.session.price.use
  calendar.status.scheduled
  calendar.tab.empty.message
  calendar.tab.empty.title
  clients.add.archived.message
  clients.invite.home
  clients.invite.message.accept
  clients.invite.message.accept
  clients.invite.message.download
  clients.invite.message.download
  clients.invite.message.link
  clients.invite.message.link
  clients.invite.sentHome
  clients.tab.empty.message
  exercises.equipment.band
  exercises.equipment.none
  exercises.library.line
  exercises.library.line
  exercises.library.line
  exercises.library.line
  exercises.library.line
  exercises.muscle.core
  exercises.muscle.fullBody
  exercises.muscle.glutes
  frame.title.notifications
  frame.title.privacy
  frame.title.settings
  frame.title.units
  home.account.trial.title
  home.join.button
  home.join.spoken
  home.settings
  home.today.empty.title
same-as-english
  exercises.library.line
  exercises.muscle.fullBody
  frame.title.units
  home.sheet.busy
```

## 5. For the conductor

- `i18n/groups.json` counts 561 messages for g2; its six files hold 660.
- The handover commit carries only the brief's co-author trailer; the report commit also carries the trailer of the
  model that did the work.
