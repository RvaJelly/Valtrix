# tr-ve-g2: Tshivenda (`ve`), group g2

Handover commit: `0e590061d7970e6617b2a89166948b2caf9e3967` on `worldwide-tr-ve-g2`, from base e29db85.

## 1. What changed

The six files `i18n/tr/ve/coach/{booking,calendar,clients,exercises,frame,home}.json`, new: 660 messages, all
`by: "mt"`. The brief says 561; the check counts 660 in the group's six files, and all are translated. No English, code,
glossary or style guide change.

## 2. Checks (2026-12-29)

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale ve --group 2` | exit 0: ve g2: 660 translated, 0 missing, 0 stale, 0 broken; 0 errors, 108 warnings | a few seconds |

No Tshivenda speaker has read these texts. They are machine translation, and the constructions in section 3 most need
the reviewer's eye.

## 3. Hard choices

- **"Hi {first}" in the WhatsApp invites** is "Ndi a ni lumelisa {first}". The everyday greetings "Ndaa" and "Aa" show
  the speaker's gender, which Voltrix does not know.
- **"More details" and "Install anyway"** stay in English: Android has no Tshivenda, so the phone shows its warning in
  another language, usually English.
- **"Couldn't …"** is "Ho kundelwa u …" everywhere.
- **"No end date"** is "a hu na magumo" (no end); "Last day" of a repeat is "Ḓuvha ḽa magumo".
- **"Every {weekday}"** is "vhege iṅwe na iṅwe nga {weekday}", because the days belong to different noun classes. The
  chip beside "Repeats" is "Nga {weekday}".
- **"Book at least" / "Book up to"** are worded to read on into the value beside them: "U bhuka hu tshee na" · "Awara
  dza 12 phanḓa"; "U bhuka u swika kha" · "Vhege dza 4 phanḓa". "No notice" is "Lini na lini" (any time).
- **Counts of no-shows**: for one client "ha ngo ḓa lwa #" (did not come # times); for a week "# ha ngo ḓa" and "vha # a
  vho ngo ḓa".
- **`home.needRow.markPaid`** is "O badela" (they have paid): the note says there is very little room, and the glossary's
  "Swaya sa wo badelwaho" has 21 letters. `calendar.session.payment.markPaid` keeps the glossary's words.
- **`status.cancelled`** is the bare "Khantselwa" (at most 10 characters); the filter of sessions is "Yo khantselwa".
- **`form.price.theirs`, `form.price.usual`** (at most 18 and 24): the free branch quotes `format.app.money.free`, still
  English here. They fit while that word has at most 9 and 8 letters: "Mahala" does.
- **`hours.copy`** says "maḓuvha a mushumo" (working days) for "every weekday"; the note after it names Monday to Friday.
- The same English is translated differently where the noun class differs (Done, Off, All, New, See all, Declined).
- Example gym: "Thohoyandou Gym".

## 4. Warnings left, for the fixer

- **References to other groups' messages**, still English in this branch: `exercises.muscle.*`, `exercises.equipment.*`,
  `exercises.library.line`, `frame.title.settings|notifications|privacy|units`, `home.settings`, `home.sheet.busy`, and the
  "Home" and "invite code" warnings of `clients.invite.*`. The glossary ones should go when the other groups merge, if
  those use the glossary's words.
- **Another sense of the English word**: "block time" ("ḓivhetshela tshifhinga") trips "block" (a person); "share of the
  pack" ("tshipiḓa"); "keeps booking" (a verb); "A free day" (an open one); "Join video call" ("dzhena", as the
  glossary's note says); "your usual price" ("mutengo waṋu wa misi yoṱhe"); "missed check-ins"; "not paid yet".
- **Length**: Tshivenda needs longer sentences. The ones to look at on screen first: `clients.status.paused` (the glossary
  requires "lwa tshifhinganyana"), `calendar.session.payment.markPaid`, `home.requests.status.expired` and `withdrawn`,
  `home.join.button`, the tabs `clients`, `programs` and `chat`, and `title.exercises`.

The whole list:

```
[length] coach.booking.lengths.keepOne: 27.5 over body 26.0
[length] coach.booking.place.note: 74.4 over body 74.0
[length] coach.booking.preview.empty: 57.3 over body 56.2
[length] coach.booking.saveFailed: 30.5 over body 26.0
[length] coach.calendar.book.repeatBooked: 61.8 over body 57.3
[length] coach.calendar.book.repeatBookedOwn: 37.9 over body 29.2
[length] coach.calendar.client.moreFailed: 32.0 over body 31.2
[length] coach.calendar.form.clash.checking: 35.0 over body 26.0
[length] coach.calendar.form.client.none: 31.2 over row 29.5
[glossary] coach.calendar.form.client.none: term "block" without "thivhela"
[length] coach.calendar.form.client.noneActive: 81.8 over body 81.2
[glossary] coach.calendar.form.client.noneActive: term "block" without "thivhela"
[glossary] coach.calendar.form.client.spoken: term "block" without "thivhela"
[glossary] coach.calendar.form.error.client: term "block" without "thivhela"
[length] coach.calendar.form.error.time: 23.8 over body 18.7
[length] coach.calendar.form.pack.failed: 94.5 over body 91.7
[length] coach.calendar.form.pack.split: 82.6 over body 61.5
[length] coach.calendar.form.pack.uses: 113.1 over body 101.0
[glossary] coach.calendar.form.price.setUsual: term "usual price" without "mutengo wa misi yoṱhe"
[length] coach.calendar.form.repeat.from: 86.3 over body 80.2
[length] coach.calendar.form.repeat.pickTime: 23.1 over row 22.8
[length] coach.calendar.form.repeat.zone: 32.0 over body 24.0
[glossary] coach.calendar.form.until.explain: term "booking" without "mubhuko"
[length] coach.calendar.repeat.endFailed: 32.0 over body 31.2
[length] coach.calendar.repeat.every: 29.0 over row 25.4
[glossary] coach.calendar.repeat.until.explain: term "booking" without "mubhuko"
[length] coach.calendar.session.message: 11.2 over button 10.0
[length] coach.calendar.session.moveFailed: 32.7 over body 31.2
[length] coach.calendar.session.noShowAgain: 55.8 over body 52.1
[length] coach.calendar.session.paidCancelled: 84.8 over body 82.3
[length] coach.calendar.session.payment.markPaid: 15.6 over button 10.7
[glossary] coach.calendar.session.payment.pack: term "not paid" without "a wo ngo badelwa"
[length] coach.calendar.session.price.changeFailed: 32.0 over body 31.2
[glossary] coach.calendar.session.price.packShare: term "share" without "kovhekana"
[length] coach.calendar.session.price.saveFailed: 30.5 over body 26.0
[glossary] coach.calendar.session.price.use: term "usual price" without "mutengo wa misi yoṱhe"
[length] coach.calendar.session.priceSheet: 14.9 over header 14.5
[length] coach.calendar.session.repeatWeekly: 20.8 over button 20.2
[length] coach.calendar.session.stopFailed: 31.2 over body 29.2
[length] coach.calendar.tab.empty.message: 12.6 over body 11.5
[glossary] coach.calendar.tab.empty.message: term "free days" without "maḓuvha a mahala"
[length] coach.calendar.toMark.saveFailed: 30.5 over body 26.0
[length] coach.calendar.toMark.undoFailed: 29.0 over body 26.0
[length] coach.clients.form.add: 12.6 over button 11.9
[glossary] coach.clients.invite.home: term "Home" without "Hayani"
[glossary] coach.clients.invite.message.accept: term "invite code" without "khoudu ya u ramba"
[glossary] coach.clients.invite.message.accept: term "Home" without "Hayani"
[glossary] coach.clients.invite.message.download: term "invite code" without "khoudu ya u ramba"
[glossary] coach.clients.invite.message.download: term "Home" without "Hayani"
[glossary] coach.clients.invite.message.link: term "invite" without "thambo"
[glossary] coach.clients.invite.message.link: term "Home" without "Hayani"
[length] coach.clients.invite.numberNotSaved: 26.8 over body 26.0
[glossary] coach.clients.invite.sentHome: term "Home" without "Hayani"
[length] coach.clients.person.answerFailed: 30.5 over body 28.1
[length] coach.clients.person.askAgain: 36.5 over body 33.3
[length] coach.clients.status.paused: 20.8 over chip 10.0
[length] coach.clients.tab.add: 12.6 over button 11.9
[length] coach.clients.tab.archived.hideSpoken: 29.0 over row 28.1
[length] coach.clients.tab.archived.showSpoken: 34.2 over row 29.5
[length] coach.clients.tab.noneActive: 64.0 over body 61.5
[glossary] coach.exercises.equipment.band: term "band" without "rabara"
[glossary] coach.exercises.equipment.none: term "bodyweight" without "muvhili waṋu"
[length] coach.exercises.form.muscleMissing: 23.1 over body 20.8
[length] coach.exercises.form.videoLabel: 28.3 over row 28.1
[same-as-english] coach.exercises.library.line: identical to the English
[glossary] coach.exercises.library.line: term "glutes" without "marago"
[glossary] coach.exercises.library.line: term "core" without "misipha ya thumbu"
[glossary] coach.exercises.library.line: term "full body" without "muvhili woṱhe"
[glossary] coach.exercises.library.line: term "bodyweight" without "muvhili waṋu"
[glossary] coach.exercises.library.line: term "band" without "rabara"
[length] coach.exercises.library.title: 19.3 over header 17.9
[glossary] coach.exercises.muscle.core: term "core" without "misipha ya thumbu"
[same-as-english] coach.exercises.muscle.fullBody: identical to the English
[glossary] coach.exercises.muscle.fullBody: term "full body" without "muvhili woṱhe"
[glossary] coach.exercises.muscle.glutes: term "glutes" without "marago"
[length] coach.frame.tab.chat: 8.2 over tab 8.0
[length] coach.frame.tab.clients: 8.9 over tab 8.0
[length] coach.frame.tab.programs: 8.2 over tab 8.0
[length] coach.frame.title.allTrainers: 14.1 over header 13.4
[length] coach.frame.title.exercises: 19.3 over header 17.9
[length] coach.frame.title.newProgram: 12.6 over header 12.3
[glossary] coach.frame.title.notifications: term "notification" without "nḓivhadzo"
[length] coach.frame.title.owed: 14.1 over header 13.4
[glossary] coach.frame.title.privacy: term "Privacy" without "Tshiphiri"
[glossary] coach.frame.title.settings: term "Settings" without "Nzudzanyo"
[length] coach.frame.title.subscription: 15.6 over header 13.4
[same-as-english] coach.frame.title.units: identical to the English
[glossary] coach.frame.title.units: term "Units and formats" without "Dziyuniti na dzifomethe"
[length] coach.home.join.button: 20.8 over button 17.9
[glossary] coach.home.join.button: term "join" without "ṱanganela na"
[glossary] coach.home.join.spoken: term "join" without "ṱanganela na"
[length] coach.home.need.inviteSent: 28.3 over row 28.1
[length] coach.home.need.pack: 29.0 over row 22.8
[glossary] coach.home.needRow.markPaid: term "mark paid" without "swaya sa wo badelwaho"
[length] coach.home.needRow.markPaidSpoken: 14.1 over button 11.9
[length] coach.home.needRow.message: 11.9 over button 10.0
[length] coach.home.needRow.sellSpoken: 15.6 over button 14.3
[length] coach.home.needs.empty.message: 99.0 over body 95.8
[glossary] coach.home.needs.kind.missedCheckIn: term "missed" without "fhira"
[length] coach.home.requests.status.accepted: 10.4 over chip 10.0
[length] coach.home.requests.status.expired: 19.3 over chip 10.0
[length] coach.home.requests.status.withdrawn: 14.1 over chip 10.0
[glossary] coach.home.settings: term "Settings" without "Nzudzanyo"
[length] coach.home.sheet.answerFailed: 30.5 over body 28.1
[same-as-english] coach.home.sheet.busy: identical to the English
[length] coach.home.sheet.message: 11.9 over button 10.0
[length] coach.home.shortcut.librarySpoken: 19.3 over button 19.0
[length] coach.home.stats.activeClients: 16.4 over chip 15.6
```

## 5. For the conductor

- The glossary could give a short form for "Mark paid" (a button), "Paused" and "Expired" (chips).
- The style guide could settle: a gender-free greeting ("Ndi a ni lumelisa"), "Ho kundelwa u …" for "Couldn't …",
  "Undo" ("Humisa"), "Tap" ("Puṱedza") and "refresh" ("vusuludza"), so the six groups agree.
- For the native check: "thambo", "mubhuko", "O badela" and "Lini na lini".
- Commits carry the running agent's own model trailer (Notes for Train 5).
- English changes: none.
