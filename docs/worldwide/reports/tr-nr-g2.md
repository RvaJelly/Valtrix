# tr-nr-g2: isiNdebele, group g2

Handover: 4007c42bb9af799d6bf3e4afb444308a070cfd1e, on `worldwide-tr-nr-g2` from e29db85.

## What changed

New: `i18n/tr/nr/coach/` `booking.json` (67 keys), `calendar.json` (233), `clients.json` (103), `exercises.json` (61),
`frame.json` (45) and `home.json` (151): 660 keys, all `by: "mt"`. The brief and `groups.json` say 561; the files hold
660 keys and the check reports none missing. No other file changed; no English change.

No speaker, dictionary or corpus was consulted: every text is a machine draft for step 3 and the native review.

## Check

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale nr --group 2` | pass: 660 translated, 0 missing, 0 errors, 142 warnings | 2026-12-29 06:36 UTC, 4 s |

The texts were not looked at on a screen (step 5 does that).

## Hard choices

- **Dates.** isiNdebele takes isiZulu's formats, which put the month first, so “16–22 November” cannot be built
  (`{firstDay}` must stay). `calendar.tab.week` is “16 ukuya ku-Nof 22”, the same shape as `tr-zu-g2`.
- **`session.stopAsk.body`** uses `dayMonthYear` instead of `long`, because `long` starts with a weekday and cannot take
  “ngo-”. The weekday is lost there.
- **After a date** is “ngemva kwaka-{last}” (`repeat.removeAsk.body`); the guide only has “ngo-”.
- **Greetings by time of day** (`home.greeting`): “Livukile”, “Lotjha”, “Litjhonile”. The least certain words of the
  group, on the biggest title of Home. If native review doubts them, use “Lotjha” for all three.
- **`booking.notice.*`, `horizon.*`:** the label carries the meaning (“Kubhukwa kusasele”, “Kubhukwa bekube”), so the
  value is only the length (“Ama-iri ama-12”). “At least” is only in the note.
- **Short chips:** `appStatus.short.notOnApp` “Alikajoyini” (has not joined yet) and `.invited` “Linesimemo” (has an
  invite) fit the 16 letters; the client's status agrees with iklayenti (li-), “Saliwe” with isimemo.
- **Undo** is “Buyisela”, the same word as Restore. **Off** is “Kucinyiwe”.
- **Earnings** as a title is “Oyisebenzeleko”, and Early access “Kusesenesikhathi”, both short glossary forms.
- **See all** is “Bona koke”, which agrees with no noun, so one text serves requests and clients.
- **Moving a session** is “tjhugulula” (change), as no sure word for moving an appointment was found.
- **“More details” and “Install anyway”** stay in English in the WhatsApp invite: Android has no isiNdebele.
- **Yes on the health form** is quoted as “iye” (`home.need.healthYes`); it must match the answer button that the
  health form's group writes.
- `booking.place.placeholder` names “KwaMhlanga Gym”.

## For the glossary, the style guide or native review

Words used often that neither file has: tjhugulula (change), funa (search), khopha (copy), layisha and vuselela
(load, refresh), lisa (stop a repeat), dosela (call), zalisa (fill in), akukateleleki (optional), izoni yesikhathi
(time zone), ubujamo (status), thinta (tap), Isib. (for example), wakwa-{business} (from a business).

## Warnings left (142)

- **same-as-english (4):** messages made only of references.
- **glossary (83):** nearly all are inflected or agreeing forms the stem match misses (“kwamaseshini”, “neembawo”,
  “ukhansele”, “Kubhukwe”), terms that arrive through a reference, or “vala isikhathi”, which the glossary itself asks
  for where the check wants “vimba”. By choice: “Umenywe” for “Invite sent” (`need.inviteSent`), “yingcenye” for a share
  of the pack, “ilanga elivulekileko” for a free day, “okwangaphambili” for older updates.
- **length (55):** the shortest wording found that keeps the glossary's words. The ones to look at on screen first are
  the visible buttons, headers and tab: `frame.tab.clients`, `clients.tab.add`, `clients.form.add`,
  `exercises.form.add`, `exercises.form.saveChanges`, `calendar.session.editSheet.submit`, `exercises.library.pickTitle`,
  `exercises.form.newTitle`, `frame.title.booking`, `frame.title.newClient`, `frame.title.newExercise`.

Every warning by key (`coach.` left out):

- same-as-english: `exercises.library.line`, `exercises.muscle.fullBody`, `frame.title.units`, `home.sheet.busy`.
- glossary: `booking.gap.note`, `booking.loadFailed`, `booking.onHome`, `booking.place.note`,
  `calendar.book.repeatBooked`, `calendar.book.repeatBookedOwn`, `calendar.client.empty.title`,
  `calendar.form.clash.doubleBooked`, `calendar.form.clash.failed`, `calendar.form.client.none`,
  `calendar.form.client.noneActive`, `calendar.form.client.spoken`, `calendar.form.error.client`,
  `calendar.form.overlap`, `calendar.form.picker.noMatch`, `calendar.form.until.explain`,
  `calendar.repeat.removeAsk.body`, `calendar.repeat.until.explain`, `calendar.session.bookedBy.title`,
  `calendar.session.deleteAsk.body`, `calendar.session.deleting`, `calendar.session.markLater.client`,
  `calendar.session.payment.pack`, `calendar.session.price.packShare`, `calendar.session.priceSheet`,
  `calendar.session.stopAsk.body`, `calendar.tab.empty.message`, `clients.add.archived.message`,
  `clients.form.contact`, `clients.form.emailInvite`, `clients.form.phoneHint`, `clients.invite.home`,
  `clients.invite.language.label`, `clients.invite.message.accept`, `clients.invite.message.download`,
  `clients.invite.message.link`, `clients.invite.sentHome`, `clients.person.accepting`, `clients.person.agreed`,
  `clients.tab.empty.message`, `clients.tab.noGoal`, `exercises.equipment.band`, `exercises.equipment.none`,
  `exercises.form.deleteBody`, `exercises.library.line`, `exercises.library.title`, `exercises.muscle.fullBody`,
  `frame.title.calendarLink`, `frame.title.exercises`, `frame.title.notifications`, `frame.title.privacy`,
  `frame.title.settings`, `frame.title.units`, `home.account.price.title`, `home.account.profile.subtitle`,
  `home.account.trial.title`, `home.chats.empty.message`, `home.chats.empty.title`, `home.join.notOnApp`,
  `home.need.inviteSent`, `home.need.missedCheckIn`, `home.need.quietDays`, `home.need.quietJoined`,
  `home.needRow.markPaidSpoken`, `home.needs.empty.message`, `home.news.olderFailed`, `home.request.booked`,
  `home.settings`, `home.sheet.clash`, `home.shortcut.librarySpoken`, `home.start.setPrice`, `home.stats.earnedSpoken`,
  `home.update.booked`, `home.update.health`.
- length: `booking.cancel.until`, `booking.modeNote.off`, `booking.preview.empty`, `booking.saveFailed`,
  `calendar.client.moreFailed`, `calendar.dayPick.nextMonth`, `calendar.form.clash.none`, `calendar.form.day.next`,
  `calendar.form.dayFailed`, `calendar.form.error.time`, `calendar.form.pack.split`, `calendar.form.picker.noMatch`,
  `calendar.form.repeat.zone`, `calendar.repeat.span`, `calendar.session.editSheet.submit`,
  `calendar.session.markedNote`, `calendar.session.moved`, `calendar.session.noShowAgain`,
  `calendar.session.paidCancelled`, `calendar.session.price.earnings`, `calendar.session.price.saveFailed`,
  `calendar.tab.empty.message`, `calendar.tab.nextWeek`, `calendar.toMark.markedDone`, `calendar.toMark.saveFailed`,
  `calendar.toMark.undoFailed`, `clients.form.add`, `clients.invite.number.bad`, `clients.invite.numberNotSaved`,
  `clients.invite.sending`, `clients.person.answerFailed`, `clients.tab.add`, `clients.tab.archived.showSpoken`,
  `clients.tab.noMatch`, `clients.tab.noneActive`, `exercises.form.add`, `exercises.form.newTitle`,
  `exercises.form.saveChanges`, `exercises.library.empty.group`, `exercises.library.empty.search`,
  `exercises.library.empty.title`, `exercises.library.pickTitle`, `frame.tab.clients`, `frame.title.booking`,
  `frame.title.newClient`, `frame.title.newExercise`, `home.need.pack`, `home.needRow.markPaidSpoken`,
  `home.needRow.sellSpoken`, `home.news.olderFailed`, `home.sheet.answerFailed`, `home.shortcut.clientSpoken`,
  `home.toast.booked`, `home.toast.requested`, `home.today.refreshFailed`.

## For the conductor

- `need.healthYes` and the health form's “Yes” (above) should be compared after the merge.
- The commits carry the session's own model trailer (Claude Opus 5.6) in place of the one in the brief.
