# tr-zu-g2. isiZulu (`zu`), group g2: report

Base e29db85. Handover commit: 1f4ece4230a30ae204d4f288aee75355ce5e92f0 (the checks below ran on it).

## 1. What changed

- New: `i18n/tr/zu/coach/{booking,calendar,clients,exercises,frame,home}.json`, all 660 keys of the group (561 distinct English texts), `by: "mt"`.
- Nothing else is touched. No English change.

## 2. Checks (29 December 2026, 05:07 UTC)

| Command | Result |
|---|---|
| `node i18n/tools/check.mjs --locale zu --group 2` | pass: 660 translated, 0 errors, 134 warnings; a few seconds |

## 3. Hard choices

- **Week label** (`calendar.tab.week`): isiZulu dates put the month first ("Nov 22"), so "16–22 November" cannot be built from {firstDay} and {last}. It reads "16 kuya ku-Nov 22"; across two months "Nov 30 – Dis 6". See section 5.
- **Name or title:** where {name} may be a session's title ("Group class"), it takes no "u-": it stands after a colon ("Manje usunokunye ngo-10:00: {name}.").
- **"The app"** is always "i-Voltrix": the everyday word "i-app" is not in the glossary, and "uhlelo lokusebenza" collides with "uhlelo" (program).
- **Online booking modes:** Off "Kucishiwe", Ask me first "Ngibuze kuqala", Instant "Masinyane".
- **Book at least / 12 hours ahead:** "Bhukha kusele okungenani" / "Amahora angu-12": the title carries "ahead", so the value fits its chip.
- **Client labels** agree with iklayenti (li-): "Limenyiwe", "Linqabile", "Lishiyile". "Not on Voltrix" is "Alina-Voltrix" (16 at most).
- **No-shows counted:** "Akafikanga ka-2" (did not come twice). In summaries a label and number: "kwenziwe: 3 · abangafikanga: 1".
- **Greetings:** "Sawubona ekuseni / ntambama / kusihlwa".
- **Android's warning** in the invite: "Imininingwane eyengeziwe" and "Faka noma kunjalo", from memory of Android's isiZulu; not checked on a phone.
- **Placeholders:** "Isb. Umlazi Gym" for the gym; "Isb. Sled Push" stays English, as gyms say it.
- **Sessions to mark:** "Amaseshini okumakwa". **Time zone:** "Izoni yesikhathi".

## 4. Warnings left for the fixer

- **Glossary, 110** (keys below). Most are the term in an inflected form the stem match misses ("le seshini", "kweseshini", "leklayenti", "ayasuswa", "nenhloso"), or a `{@key}` whose catalogue is another group's and still English here. Not the term on purpose: "block time" is "vala" (the glossary's own blockTime, not blockPerson); "share" of a pack is "ingxenye"; sharing an invite code is "thumela"; "A free day" is a day with no bookings; `modeNote.off` "message you" is "akubhalela"; `missedCheckIn` "engathunyelwe" (not sent); `news.olderFailed` "okudala"; "plan their training" is the verb "hlela"; `need.inviteSent` uses the verb "umenywe".
- **Same as English, 4:** messages made only of references; they clear when groups 1, 3 and 5 merge.
- **Length, 20:** the shorter wordings lost meaning or a glossary term.

Length warnings:

- `coach.booking.preview.empty`: 63.2 over 56.2 (body)
- `coach.calendar.book.repeatBookedOwn`: 29.8 over 29.2 (body)
- `coach.calendar.form.book.count`: 17.1 over 16.7 (button)
- `coach.calendar.form.error.time`: 19.3 over 18.7 (body)
- `coach.calendar.form.pack.split`: 76.6 over 61.5 (body)
- `coach.calendar.form.until.dayCount`: 24.6 over 24.1 (row)
- `coach.calendar.session.noShowAgain`: 55.1 over 52.1 (body)
- `coach.clients.add.same.confirm`: 14.1 over 11.9 (button)
- `coach.clients.person.answerFailed`: 28.3 over 28.1 (body)
- `coach.clients.tab.archived.showSpoken`: 31.2 over 29.5 (row)
- `coach.frame.tab.clients`: 8.2 over 8.0 (tab)
- `coach.frame.title.booking`: 17.1 over 15.6 (header)
- `coach.frame.title.subscription`: 20.1 over 13.4 (header)
- `coach.home.need.waitedDays`: 11.9 over 10.0 (chip)
- `coach.home.needRow.markPaidSpoken`: 17.9 over 11.9 (button)
- `coach.home.needRow.sellSpoken`: 15.6 over 14.3 (button)
- `coach.home.sheet.answerFailed`: 28.3 over 28.1 (body)
- `coach.home.sheet.bookAnyway`: 14.1 over 13.1 (button)
- `coach.home.toast.requested`: 25.3 over 25.0 (body)
- `coach.home.today.refreshFailed`: 29.0 over 27.1 (body)

Glossary warnings:

- `coach.booking.gap.note`: session
- `coach.booking.loadFailed`: booking
- `coach.booking.modeNote.off`: message
- `coach.booking.notice.note`: client
- `coach.booking.notice.note`: session
- `coach.booking.onHome`: request
- `coach.booking.preview.hidden`: booked
- `coach.calendar.book.repeatBooked`: client
- `coach.calendar.book.repeatBooked`: booked
- `coach.calendar.book.repeatFromGone`: session
- `coach.calendar.client.empty.title`: done
- `coach.calendar.client.empty.title`: no-show
- `coach.calendar.client.show.completed`: done
- `coach.calendar.form.clash.doubleBooked`: booked
- `coach.calendar.form.clash.failed`: booked
- `coach.calendar.form.client.none`: block
- `coach.calendar.form.client.noneActive`: block
- `coach.calendar.form.client.spoken`: block
- `coach.calendar.form.error.client`: block
- `coach.calendar.form.inRepeat`: session
- `coach.calendar.form.notes.placeholder`: session
- `coach.calendar.form.overlap`: session
- `coach.calendar.form.pack.uses`: session
- `coach.calendar.form.until.explain`: booking
- `coach.calendar.repeat.ended`: remove
- `coach.calendar.repeat.removeAsk.body`: remove
- `coach.calendar.repeat.until.explain`: booking
- `coach.calendar.session.bookedBy.title`: booked
- `coach.calendar.session.clientNote.title`: client
- `coach.calendar.session.deleteAsk.body`: remove
- `coach.calendar.session.deleting`: delete
- `coach.calendar.session.notFound`: session
- `coach.calendar.session.packOn`: client
- `coach.calendar.session.payment.notPaid`: paid
- `coach.calendar.session.payment.pack`: paid
- `coach.calendar.session.price.backOnPack`: client
- `coach.calendar.session.price.fromPack`: client
- `coach.calendar.session.price.packShare`: session
- `coach.calendar.session.price.packShare`: share
- `coach.calendar.session.price.spoken`: client
- `coach.calendar.session.price.use`: client
- `coach.calendar.session.price.usePack`: client
- `coach.calendar.session.priceSheet`: session
- `coach.calendar.session.stopAsk.body`: remove
- `coach.calendar.session.stopped`: remove
- `coach.calendar.tab.empty.message`: free days
- `coach.calendar.toMark.explain`: done
- `coach.clients.add.archived.message`: workout history
- `coach.clients.appStatus.declined`: decline
- `coach.clients.form.contact`: goal
- `coach.clients.form.emailInvite`: invite
- `coach.clients.form.emailInvite`: accept
- `coach.clients.form.noName`: client
- `coach.clients.form.phoneHint`: invite
- `coach.clients.invite.code`: share
- `coach.clients.invite.home`: Home
- `coach.clients.invite.language.label`: message
- `coach.clients.invite.message.accept`: invite code
- `coach.clients.invite.message.accept`: Home
- `coach.clients.invite.message.download`: invite code
- `coach.clients.invite.message.download`: Home
- `coach.clients.invite.message.link`: invite
- `coach.clients.invite.message.link`: invite code
- `coach.clients.invite.message.link`: Home
- `coach.clients.invite.sentHome`: Home
- `coach.clients.person.acceptedBack`: client
- `coach.clients.person.accepting`: health form
- `coach.clients.person.accepting`: food
- `coach.clients.person.agreed`: accept
- `coach.clients.person.declineTitle`: request
- `coach.clients.person.gone`: request
- `coach.clients.tab.empty.message`: plan
- `coach.clients.tab.rowSpoken`: decline
- `coach.exercises.equipment.band`: band
- `coach.exercises.equipment.none`: bodyweight
- `coach.exercises.form.deleteBody`: remove
- `coach.exercises.form.notFound`: exercise
- `coach.exercises.library.line`: glutes
- `coach.exercises.library.line`: full body
- `coach.exercises.library.line`: bodyweight
- `coach.exercises.library.line`: band
- `coach.exercises.library.title`: exercise
- `coach.exercises.muscle.fullBody`: full body
- `coach.exercises.muscle.glutes`: glutes
- `coach.exercises.usage.clientPlan`: client
- `coach.frame.title.calendarLink`: calendar
- `coach.frame.title.exercises`: exercise
- `coach.frame.title.notifications`: notification
- `coach.frame.title.privacy`: Privacy
- `coach.frame.title.settings`: Settings
- `coach.frame.title.units`: Units and formats
- `coach.home.account.price.title`: session
- `coach.home.account.profile.subtitle`: specialty
- `coach.home.account.trial.title`: free trial
- `coach.home.account.trial.title`: free days
- `coach.home.need.healthYes`: health form
- `coach.home.need.inviteSent`: invite
- `coach.home.needRow.markPaidSpoken`: paid
- `coach.home.needs.empty.message`: invite
- `coach.home.needs.kind.missedCheckIn`: missed
- `coach.home.news.olderFailed`: updates
- `coach.home.request.booked`: booked
- `coach.home.settings`: Settings
- `coach.home.sheet.clash`: session
- `coach.home.sheet.gone`: request
- `coach.home.shortcut.librarySpoken`: exercise
- `coach.home.start.setPrice`: session
- `coach.home.toast.booked`: booked
- `coach.home.update.booked`: booked
- `coach.home.update.health`: health form

## 5. For the conductor

- `coach.calendar.tab.week` needs a `lastDay` argument (or the check to let a translation drop {firstDay}) for month-first languages to write "Novemba 16–22". English is locked, so it is only noted here.
- CLDR's isiZulu relative days end in a full stop ("ezinsukwini ezingu-3 ezedlule."), so a stray full stop shows in "Ucele …" lines and before the "·" lines. It is in `i18n/data/cldr/zu.json` (`relative.day.past.other`). Past hours and minutes are label forms ("5 amaminithi edlule"), rough inside a sentence.
- Glossary and style guide could add: "app" (is "i-app" allowed?), time zone, Undo ("Hlehlisa"), Off ("Cishiwe"), "clash" with its passive and noun forms, and more inflected forms of session, client and remove ("seshini", "klayenti", "suswa") to silence the stem match.
- For a native check: "Masinyane", "Alina-Voltrix", "Akabuze udokotela" (Check with a doctor), "Abathule" (Gone quiet), and Android's two phrases.
