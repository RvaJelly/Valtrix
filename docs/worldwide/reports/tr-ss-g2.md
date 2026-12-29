# tr-ss-g2: siSwati, group 2

Handover: 78ca223001917e55fecc91c538b6017aaac72e2b (branch `worldwide-tr-ss-g2`, base e29db85).

## 1. What changed

Six new files, `i18n/tr/ss/coach/{booking,calendar,clients,exercises,frame,home}.json`: every message of the group,
`by: "mt"`. Nothing else is touched; no English change is asked for.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale ss --group 2` | pass: 660 translated, 0 missing, 0 stale, 0 broken; 0 errors, 145 warnings | about 4 s |

The machine check says nothing about the quality of the siSwati: no native speaker has read these texts.

## 3. Choices the reviewer should look at

- "A client" (likilayenti, li-) and a named client (u-) need different verbs, so the sentences with a `who` or
  `person` select are written whole in each branch.
- Dates stand after a colon, as the style guide asks: "{first} ubhukhe: Mon 12 Oct, nga-07:00".
- Relative times ("Ucele {when, relative}") have no colon: they need the adverbial form from g5's `format.cldr.relative`.
- Greeting: "Sawubona" at every time of day; siSwati has no everyday "good afternoon".
- "The app" is "ku-Voltrix" wherever that is what is meant; "i-app" is kept in the invite texts, which speak of installing it.
- Android has no siSwati, so "More details" and "Install anyway" are quoted in English, as the phone shows them.
- Repeat bookings: "Yekela kuphindza" (stop repeating), "Ayisaphindzi", "Iphela" (Until); "misa" stays for a suspended account.
- "Book at least" is "Bhukha kusasele" with "Ema-awa langu-12" beside it; the word "ahead" is left out of the chips.
- After a no-show the note says only "Kumakwe." before the count, which already says the client did not come.
- Words with no settled form, first for a native reader: "izoni yesikhatsi" (time zone), "gudluta" (move a session), "linotsi" and
  "emanotsi" (notes), "yeca" (skip), "sikhala" (gap), "Simo" (status), "tisetjentiswa" (equipment), "Lite i-Voltrix" (not on
  Voltrix, 16 characters at most), "iphasiwedi".

## 4. For the glossary or the style guide

- Terms worth adding: app, time zone, notes, time gap, skip, move, equipment, payment, status, search, undo.
- A rule for relative times in a sentence, and for "not marked yet" forms of an iseshini ("naseyicalile").
- "Emakilayenti" is 12 letters: over the tab budget by a little ("coach.frame.tab.clients"); see it at 360 px in step 5.

## 5. Warnings left

The `glossary` ones are inflected or contracted forms ("leseshini", "neseshini", "atawususwa", "wemukele"), `{@key}` references the check
reads as English, or English words in another sense ("block" a time is "vala", a "share" of a pack is "incenye", "a free day"
is an open day). The `same-as-english` ones are messages made only of references. The `length` ones are mostly the
fixed "Akukakhoneki …" sentences and long nouns. In full:

```text
warning [glossary] coach.booking.gap.note: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [glossary] coach.booking.hours.closed: the English uses the glossary term "client" and the translation lacks "likilayenti"
warning [glossary] coach.booking.modeNote.off: the English uses the glossary term "message" and the translation lacks "umlayeto"
warning [length] coach.booking.preview.empty: 58.8 width units, over the body budget of 56.2 (1.4 times the English, at least 0)
warning [length] coach.booking.saved: 10.4 width units, over the chip budget of 10.0 (1.5 times the English, at least 10)
warning [length] coach.booking.saveFailed: 28.3 width units, over the body budget of 26.0 (1.4 times the English, at least 0)
warning [glossary] coach.calendar.book.repeatBooked: the English uses the glossary term "booked" and the translation lacks "Ibhukhiwe"
warning [glossary] coach.calendar.book.repeatBookedOwn: the English uses the glossary term "booked" and the translation lacks "Ibhukhiwe"
warning [glossary] coach.calendar.book.repeatFromGone: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [length] coach.calendar.client.empty.message: 20.1 width units, over the body budget of 19.8 (1.4 times the English, at least 0)
warning [glossary] coach.calendar.client.empty.title: the English uses the glossary term "done" and the translation lacks "Kwentiwe"
warning [glossary] coach.calendar.client.empty.title: the English uses the glossary term "no-show" and the translation lacks "Akafikanga"
warning [length] coach.calendar.client.moreFailed: 32.0 width units, over the body budget of 31.2 (1.4 times the English, at least 0)
warning [glossary] coach.calendar.client.show.completed: the English uses the glossary term "done" and the translation lacks "Kwentiwe"
warning [glossary] coach.calendar.client.show.noShow: the English uses the glossary term "no-show" and the translation lacks "Akafikanga"
warning [glossary] coach.calendar.client.summary: the English uses the glossary term "done" and the translation lacks "Kwentiwe"
warning [glossary] coach.calendar.client.summary: the English uses the glossary term "no-show" and the translation lacks "Akafikanga"
warning [length] coach.calendar.dayPick.nextMonth: 14.9 width units, over the button budget of 11.9 (1.6 times the English, at least 10)
warning [length] coach.calendar.form.book.count: 17.9 width units, over the button budget of 16.7 (1.6 times the English, at least 10)
warning [glossary] coach.calendar.form.clash.doubleBooked: the English uses the glossary term "booked" and the translation lacks "Ibhukhiwe"
warning [glossary] coach.calendar.form.clash.failed: the English uses the glossary term "booked" and the translation lacks "Ibhukhiwe"
warning [length] coach.calendar.form.clash.none: 34.2 width units, over the body budget of 31.2 (1.4 times the English, at least 0)
warning [glossary] coach.calendar.form.client.none: the English uses the glossary term "block" and the translation lacks "vimba"
warning [glossary] coach.calendar.form.client.noneActive: the English uses the glossary term "block" and the translation lacks "vimba"
warning [glossary] coach.calendar.form.client.spoken: the English uses the glossary term "block" and the translation lacks "vimba"
warning [length] coach.calendar.form.day.next: 16.4 width units, over the button budget of 10.0 (1.6 times the English, at least 10)
warning [length] coach.calendar.form.day.previous: 15.6 width units, over the button budget of 14.3 (1.6 times the English, at least 10)
warning [glossary] coach.calendar.form.error.client: the English uses the glossary term "block" and the translation lacks "vimba"
warning [glossary] coach.calendar.form.inRepeat: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [glossary] coach.calendar.form.notes.placeholder: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [glossary] coach.calendar.form.overlap: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [length] coach.calendar.form.pack.split: 77.4 width units, over the body budget of 61.5 (1.4 times the English, at least 0)
warning [glossary] coach.calendar.form.pack.uses: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [length] coach.calendar.form.picker.noMatch: 25.3 width units, over the body budget of 20.8 (1.4 times the English, at least 0)
warning [length] coach.calendar.form.repeat.from: 81.1 width units, over the body budget of 80.2 (1.4 times the English, at least 0)
warning [length] coach.calendar.form.until.explain: 76.6 width units, over the body budget of 74.0 (1.4 times the English, at least 0)
warning [glossary] coach.calendar.form.until.explain: the English uses the glossary term "booking" and the translation lacks "kubhukha"
warning [glossary] coach.calendar.repeat.ended: the English uses the glossary term "remove" and the translation lacks "susa"
warning [length] coach.calendar.repeat.lastDay: 12.6 width units, over the header budget of 12.0 (1.5 times the English, at least 12)
warning [length] coach.calendar.repeat.removeAsk.body: 94.5 width units, over the body budget of 82.3 (1.4 times the English, at least 0)
warning [glossary] coach.calendar.repeat.removeAsk.body: the English uses the glossary term "remove" and the translation lacks "susa"
warning [length] coach.calendar.repeat.span: 26.0 width units, over the row budget of 25.4 (1.8 times the English, at least 18)
warning [length] coach.calendar.repeat.until.explain: 93.0 width units, over the body budget of 92.7 (1.4 times the English, at least 0)
warning [glossary] coach.calendar.repeat.until.explain: the English uses the glossary term "booking" and the translation lacks "kubhukha"
warning [glossary] coach.calendar.session.bookedBy.title: the English uses the glossary term "booked" and the translation lacks "Ibhukhiwe"
warning [glossary] coach.calendar.session.deleteAsk.body: the English uses the glossary term "remove" and the translation lacks "susa"
warning [glossary] coach.calendar.session.deleting: the English uses the glossary term "delete" and the translation lacks "sula"
warning [length] coach.calendar.session.editSheet.submit: 14.9 width units, over the button budget of 14.3 (1.6 times the English, at least 10)
warning [length] coach.calendar.session.markedNote: 23.8 width units, over the body budget of 22.9 (1.4 times the English, at least 0)
warning [length] coach.calendar.session.moved: 21.6 width units, over the row budget of 21.4 (1.8 times the English, at least 18)
warning [glossary] coach.calendar.session.notFound: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [glossary] coach.calendar.session.payment.notPaid: the English uses the glossary term "paid" and the translation lacks "Ikhokhiwe"
warning [glossary] coach.calendar.session.price.packShare: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [glossary] coach.calendar.session.price.packShare: the English uses the glossary term "share" and the translation lacks "yabelana"
warning [length] coach.calendar.session.price.saveFailed: 28.3 width units, over the body budget of 26.0 (1.4 times the English, at least 0)
warning [length] coach.calendar.session.price.usePack: 25.3 width units, over the button budget of 25.0 (1.6 times the English, at least 10)
warning [glossary] coach.calendar.session.priceSheet: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [length] coach.calendar.session.saved: 10.4 width units, over the chip budget of 10.0 (1.5 times the English, at least 10)
warning [glossary] coach.calendar.session.stopAsk.body: the English uses the glossary term "remove" and the translation lacks "susa"
warning [glossary] coach.calendar.session.stopped: the English uses the glossary term "remove" and the translation lacks "susa"
warning [length] coach.calendar.tab.empty.message: 15.6 width units, over the body budget of 11.5 (1.4 times the English, at least 0)
warning [glossary] coach.calendar.tab.empty.message: the English uses the glossary term "free days" and the translation lacks "emalanga amahhala"
warning [length] coach.calendar.tab.nextWeek: 15.6 width units, over the button budget of 10.7 (1.6 times the English, at least 10)
warning [glossary] coach.calendar.tab.summary: the English uses the glossary term "done" and the translation lacks "Kwentiwe"
warning [glossary] coach.calendar.tab.summary: the English uses the glossary term "no-show" and the translation lacks "Akafikanga"
warning [glossary] coach.calendar.toMark.explain: the English uses the glossary term "done" and the translation lacks "Kwentiwe"
warning [length] coach.calendar.toMark.saveFailed: 28.3 width units, over the body budget of 26.0 (1.4 times the English, at least 0)
warning [length] coach.calendar.toMark.undoFailed: 26.8 width units, over the body budget of 26.0 (1.4 times the English, at least 0)
warning [glossary] coach.clients.add.archived.message: the English uses the glossary term "workout history" and the translation lacks "umlandvo wekujima"
warning [length] coach.clients.add.same.confirm: 14.9 width units, over the button budget of 11.9 (1.6 times the English, at least 10)
warning [length] coach.clients.form.add: 14.1 width units, over the button budget of 11.9 (1.6 times the English, at least 10)
warning [glossary] coach.clients.form.contact: the English uses the glossary term "goal" and the translation lacks "umgomo"
warning [glossary] coach.clients.form.emailInvite: the English uses the glossary term "accept" and the translation lacks "yemukela"
warning [glossary] coach.clients.form.phoneHint: the English uses the glossary term "invite" and the translation lacks "simemo"
warning [glossary] coach.clients.invite.home: the English uses the glossary term "Home" and the translation lacks "Likhaya"
warning [glossary] coach.clients.invite.language.label: the English uses the glossary term "message" and the translation lacks "umlayeto"
warning [glossary] coach.clients.invite.message.accept: the English uses the glossary term "invite code" and the translation lacks "ikhodi yesimemo"
warning [glossary] coach.clients.invite.message.accept: the English uses the glossary term "Home" and the translation lacks "Likhaya"
warning [glossary] coach.clients.invite.message.download: the English uses the glossary term "invite code" and the translation lacks "ikhodi yesimemo"
warning [glossary] coach.clients.invite.message.download: the English uses the glossary term "Home" and the translation lacks "Likhaya"
warning [glossary] coach.clients.invite.message.link: the English uses the glossary term "invite" and the translation lacks "simemo"
warning [glossary] coach.clients.invite.message.link: the English uses the glossary term "invite code" and the translation lacks "ikhodi yesimemo"
warning [glossary] coach.clients.invite.message.link: the English uses the glossary term "Home" and the translation lacks "Likhaya"
warning [length] coach.clients.invite.numberNotSaved: 29.8 width units, over the body budget of 26.0 (1.4 times the English, at least 0)
warning [length] coach.clients.invite.sending: 10.4 width units, over the button budget of 10.0 (1.6 times the English, at least 10)
warning [glossary] coach.clients.invite.sentHome: the English uses the glossary term "Home" and the translation lacks "Likhaya"
warning [glossary] coach.clients.person.accepting: the English uses the glossary term "health form" and the translation lacks "lifomu letemphilo"
warning [length] coach.clients.person.askAgain: 40.9 width units, over the body budget of 33.3 (1.4 times the English, at least 0)
warning [glossary] coach.clients.person.block: the English uses the glossary term "block" and the translation lacks "vimba"
warning [length] coach.clients.tab.add: 14.1 width units, over the button budget of 11.9 (1.6 times the English, at least 10)
warning [glossary] coach.clients.tab.empty.message: the English uses the glossary term "plan" and the translation lacks "lipulani"
warning [length] coach.clients.tab.noMatch: 23.8 width units, over the body budget of 20.8 (1.4 times the English, at least 0)
warning [glossary] coach.exercises.equipment.band: the English uses the glossary term "band" and the translation lacks "libhande lerabha"
warning [glossary] coach.exercises.equipment.none: the English uses the glossary term "bodyweight" and the translation lacks "Ngemtimba wakho"
warning [glossary] coach.exercises.form.deleteBody: the English uses the glossary term "remove" and the translation lacks "susa"
warning [glossary] coach.exercises.form.notFound: the English uses the glossary term "exercise" and the translation lacks "umvivinyo"
warning [length] coach.exercises.form.saveChanges: 14.9 width units, over the button budget of 14.3 (1.6 times the English, at least 10)
warning [same-as-english] coach.exercises.library.line: identical to the English; if it stays so on purpose, add its words to "same" in the glossary
warning [glossary] coach.exercises.library.line: the English uses the glossary term "full body" and the translation lacks "umtimba wonkhe"
warning [glossary] coach.exercises.library.line: the English uses the glossary term "bodyweight" and the translation lacks "Ngemtimba wakho"
warning [glossary] coach.exercises.library.line: the English uses the glossary term "band" and the translation lacks "libhande lerabha"
warning [glossary] coach.exercises.library.title: the English uses the glossary term "exercise" and the translation lacks "umvivinyo"
warning [same-as-english] coach.exercises.muscle.fullBody: identical to the English; if it stays so on purpose, add its words to "same" in the glossary
warning [glossary] coach.exercises.muscle.fullBody: the English uses the glossary term "full body" and the translation lacks "umtimba wonkhe"
warning [length] coach.exercises.usage.failed: 34.2 width units, over the body budget of 32.3 (1.4 times the English, at least 0)
warning [length] coach.frame.tab.clients: 8.9 width units, over the tab budget of 8.0 (1.3 times the English, at least 8)
warning [length] coach.frame.title.booking: 16.4 width units, over the header budget of 15.6 (1.5 times the English, at least 12)
warning [glossary] coach.frame.title.exercises: the English uses the glossary term "exercise" and the translation lacks "umvivinyo"
warning [length] coach.frame.title.healthForm: 12.6 width units, over the header budget of 12.3 (1.5 times the English, at least 12)
warning [length] coach.frame.title.newClient: 14.1 width units, over the header budget of 12.0 (1.5 times the English, at least 12)
warning [glossary] coach.frame.title.notifications: the English uses the glossary term "notification" and the translation lacks "satiso"
warning [glossary] coach.frame.title.privacy: the English uses the glossary term "Privacy" and the translation lacks "Bumfihlo"
warning [glossary] coach.frame.title.settings: the English uses the glossary term "Settings" and the translation lacks "Tilungiselelo"
warning [length] coach.frame.title.subscription: 19.3 width units, over the header budget of 13.4 (1.5 times the English, at least 12)
warning [same-as-english] coach.frame.title.units: identical to the English; if it stays so on purpose, add its words to "same" in the glossary
warning [glossary] coach.frame.title.units: the English uses the glossary term "Units and formats" and the translation lacks "Emayunithi nemafomethi"
warning [glossary] coach.home.account.price.title: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [glossary] coach.home.account.profile.subtitle: the English uses the glossary term "specialty" and the translation lacks "umkhakha"
warning [glossary] coach.home.account.trial.title: the English uses the glossary term "free days" and the translation lacks "emalanga amahhala"
warning [glossary] coach.home.chats.empty.message: the English uses the glossary term "accept" and the translation lacks "yemukela"
warning [glossary] coach.home.join.notOnApp: the English uses the glossary term "accept" and the translation lacks "yemukela"
warning [length] coach.home.need.pack: 26.0 width units, over the row budget of 22.8 (1.8 times the English, at least 18)
warning [length] coach.home.need.waitedDays: 11.2 width units, over the chip budget of 10.0 (1.5 times the English, at least 10)
warning [length] coach.home.needRow.markPaidSpoken: 15.6 width units, over the button budget of 11.9 (1.6 times the English, at least 10)
warning [glossary] coach.home.needRow.markPaidSpoken: the English uses the glossary term "paid" and the translation lacks "Ikhokhiwe"
warning [length] coach.home.needRow.sellSpoken: 16.4 width units, over the button budget of 14.3 (1.6 times the English, at least 10)
warning [length] coach.home.needs.empty.message: 104.9 width units, over the body budget of 95.8 (1.4 times the English, at least 0)
warning [length] coach.home.needs.kind.missedCheckIn: 21.6 width units, over the row budget of 21.4 (1.8 times the English, at least 18)
warning [glossary] coach.home.needs.kind.missedCheckIn: the English uses the glossary term "missed" and the translation lacks "Uphutselwe"
warning [glossary] coach.home.news.empty.message: the English uses the glossary term "health form" and the translation lacks "lifomu letemphilo"
warning [glossary] coach.home.news.olderFailed: the English uses the glossary term "updates" and the translation lacks "Lokusha"
warning [glossary] coach.home.request.booked: the English uses the glossary term "booked" and the translation lacks "Ibhukhiwe"
warning [glossary] coach.home.settings: the English uses the glossary term "Settings" and the translation lacks "Tilungiselelo"
warning [length] coach.home.sheet.bookAnyway: 14.1 width units, over the button budget of 13.1 (1.6 times the English, at least 10)
warning [same-as-english] coach.home.sheet.busy: identical to the English; if it stays so on purpose, add its words to "same" in the glossary
warning [glossary] coach.home.sheet.clash: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [length] coach.home.shortcut.clientSpoken: 14.1 width units, over the button budget of 11.9 (1.6 times the English, at least 10)
warning [glossary] coach.home.shortcut.librarySpoken: the English uses the glossary term "exercise" and the translation lacks "umvivinyo"
warning [glossary] coach.home.start.setPrice: the English uses the glossary term "session" and the translation lacks "iseshini"
warning [length] coach.home.toast.booked: 21.6 width units, over the body budget of 20.8 (1.4 times the English, at least 0)
warning [glossary] coach.home.toast.booked: the English uses the glossary term "booked" and the translation lacks "Ibhukhiwe"
warning [length] coach.home.toast.requested: 26.0 width units, over the body budget of 25.0 (1.4 times the English, at least 0)
warning [length] coach.home.today.refreshFailed: 28.3 width units, over the body budget of 27.1 (1.4 times the English, at least 0)
warning [glossary] coach.home.update.booked: the English uses the glossary term "booked" and the translation lacks "Ibhukhiwe"
warning [glossary] coach.home.update.health: the English uses the glossary term "health form" and the translation lacks "lifomu letemphilo"
ss g2: 660 translated, 0 missing, 0 stale, 0 broken; 0 errors, 145 warnings
```

## 6. For the conductor

Nothing outside the Owns list is needed.
