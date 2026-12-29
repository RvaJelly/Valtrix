# tr-nso-g6: Sepedi (`nso`), group 6

Handover: 9f4ca27548aa9f80abb88a3453fbeab7f07b2990 on `worldwide-tr-nso-g6`, from e29db85.

## What changed

Fourteen new files under `i18n/tr/nso/` (server, content, legal, native, site, store), 467 entries, all `by: "mt"`.
The four messages marked `translate: false` have no entry. Nothing else changed; no English change is needed.
No speaker, dictionary or corpus was consulted.

## Checks

| Command | Result |
|---|---|
| `node i18n/tools/check.mjs --locale nso --group 6` | pass: 467 translated, 0 missing, 0 stale, 0 errors, 60 warnings (4 s, 2026-12-29 05:40 UTC) |

## Hard choices, for the reviewer and the native check

- Health questions: chest is "kgara"; "tightness" "go tiišega"; "dizzy" is written out as "hlogo ya gago e be e
  dikologa" (your head was spinning); "balance" "tekatekano"; epilepsy "bolwetši bja go wa"; joints "makopano a
  marapo"; "limit how active you are" "lekanyetše go šomiša mmele". These need a speaker most.
- Legal: "accept" is "amogela", "agree" is "dumela" or "dumelelana le"; carelessness "bošaedi"; the limits "mellwane";
  stroke "seterouku"; suspended "fegilwe". `R1,000` keeps the English form.
- "Private testing" is "tekong ya praebete" and "version" "phetolelo", which also means "translation"
  (`legal.chrome.short.shownInEnglish` uses it in that sense).
- "Update" (Google Play's and Android's button) stays in English: neither is known to show it in Sepedi.
- Weekly push lines say "beke le beke ka Mošupologo", so the weekdays need no concord of their own. Sunday is
  "Lamorena" and English "Seisimane", as the app's CLDR data write them.
- A circuit is "modikologo" (a round); trainers may prefer "circuit". "Lean and Fit" is "Mmele wo o tiilego" (a firm
  body), which leaves "lean" out. "Each side" and "each leg" are "ka lehlakore" and "ka leoto", for the 30-character
  field.
- Specialties: mobility "Tšhikinyego" (movement), boxing "Matswele", pre and postnatal "Boimana le pelego" (pregnancy
  and birth), seniors "Batšofadi" (check that it reads as respectful).
- `content.reportReasons.intimateImage` says "senepe sa sephiri" (a private picture); check that it is clear enough.
- "Download" is "taonelouta", "paste" "kgomaretša", "password" "phasewete".

## For the conductor

- The glossary has no entry for password, download, paste, tap, phone, browser, update or version, nor for chest. The
  words here are phasewete, taonelouta, kgomaretša, tobetša, founo, browser, mpshafatša and phetolelo, and kgara; groups
  1 to 5 should agree with them after the merge.
- The style guide could name "Seisimane" (the CLDR form) or "Seisemane" for English.
- `s`, `min` and `m` could join the glossary's `same`, which would clear three warnings.
- PLAN.md rule 12 says translation packages write no report file; this one follows the package's own task text.

## Warnings left (60)

- Glossary, expected: "exercise" in health and legal texts is "go itšhidulla", as the glossary's note says; Glute Bridge
  is in `same`; `iosNote`, `openNote` and "Needs you" quote labels by reference; "mokatiši wa gago wa sebele" is the
  glossary's own example; a calendar event is "Katišo le {name}"; "pause", "leave", "join" and "plan" have another sense
  in their sentences.
- `same-as-english`: the units `s`, `min` and `m`.
- Length: the rest. The push lines are measured without their names and dates, and most add "katišo" for clarity. The
  legal and health texts keep the whole meaning instead of a shorter wording.

```
glossary content.exercises.gluteBridge
length content.health.dizzy
glossary content.health.joints
glossary content.health.supervised
length content.templates.coreAndConditioning.note.rowingMachine
length content.templates.firstSession.note.workout
glossary content.templates.firstSession.summary
length content.templates.foundations.note.workouts
glossary content.templates.foundations.note.workouts
glossary content.templates.glutesAndLegs.note.hipThrust
length content.templates.leanAndFit.note.circuits
same-as-english content.templates.reps.meters
same-as-english content.templates.reps.minutes
same-as-english content.templates.reps.seconds
length content.templates.strengthBase.note.heavy
length legal.chrome.gate.stuck
length legal.chrome.gate.ticked
length legal.chrome.version
glossary legal.short.accept.check.health
glossary legal.short.accept.important1
length legal.short.accept.important2
glossary legal.short.accept.important2
length legal.short.accept.important3
length legal.short.community.rule1
length legal.short.community.rule4
length legal.short.community.rule5
length legal.short.whatsChanged.point4
glossary server.calendar.event.trainingWith
glossary server.calendar.event.trainingWithNoName
length server.push.booked.named
length server.push.booked.noName
length server.push.bookingApproved.named
length server.push.bookingApproved.noName
length server.push.bookingDeclined.named
length server.push.bookingDeclined.noName
length server.push.call.missedVideo
length server.push.call.missedVoice
length server.push.cancelled.named
length server.push.cancelled.noName
length server.push.chat.newMessage
length server.push.chat.newMessages
length server.push.checkIn.named
length server.push.checkIn.noName
length server.push.health.changed.named
length server.push.health.removed.named
length server.push.pack.named
length server.push.pack.noName
length server.push.series.moved.named
length server.push.series.moved.noName
length server.push.series.new.named
length server.push.series.new.noName
length server.push.sessions.cancelled.named
length server.push.sessions.cancelled.noName
glossary site.invite.iosNote
glossary site.invite.iosNote
glossary site.invite.openNote
glossary store.listing.client.play.fullDescription
glossary store.listing.client.play.fullDescription
glossary store.listing.coach.play.fullDescription
glossary store.whatsNew.client
```
