# tr-zu-g6. isiZulu (`zu`), group g6: report

Base e29db85. Branch `worldwide-tr-zu-g6`. Handover commit: 91ecec00af860276e9295b39a7b78733fdf642b2.

## 1. What changed

- New: the group's 14 files under `i18n/tr/zu/` (`server`, `content`, `legal`, `native`, `site`, `store`), 467 keys, `by: "mt"`.
- Four keys have no entry because their English is `translate: false`: `server.push.chat.text`, `site.invite.quote.inviteCode`,
  `site.invite.quote.home`, `store.listing.coach.play.title`.
- Nothing else is touched. English changes: none.

## 2. Checks (29 December 2026, 05:13 UTC)

| Command | Result |
|---|---|
| `node i18n/tools/check.mjs --locale zu --group 6` | pass: 467 translated, 0 missing, 0 errors, 126 warnings; 3.5 s |
| Messages with arguments in seven files, rendered with `i18n/core` and the `zu` format pack (a scratch script) | read by eye: dates, weekdays, counts of 1 and 8 |

Store lengths: client title 29 of 30, short 72 of 80, full 3,159 of 4,000 or less; coach short 78 of 80, full about 3,360 of 4,000.
`store/check.mjs` was not run on the isiZulu listing: the build writes visible languages only.

No speaker, dictionary or corpus was consulted.

## 3. Hard choices, for the reviewer

**Read first: the health questions.** The client signs them, so each needs a native check.
- Long-term condition: "isifo esingamahlalakhona", the clinics' term for a chronic illness.
- `medicine`: "prescribed" is "owubhalelwe ngudokotela" (written for you by a doctor). isiZulu needs the "by"; clinic nurses prescribe too.
- `supervised`: "limit how active you are" is "ungawunyakazisi kakhulu umzimba wakho" (do not move your body too much).
- `chestPain`: tightness is "ukuqina". `joints`: joints are "amajoyinti", since "amalunga" also means limbs and members.

**Legal**
- "Rarely" is "ngokungavamile"; a stroke is "isifo sohlangothi"; gross negligence is "ubudedengu obukhulu".
- Agreeing to the Terms is "vuma", as the glossary's note on `accept` says.
- "In the apps" (`accept.point3.body`) names both apps.
- "Trainers:" (`accept.important6`) is "Uma ungumqeqeshi:" (if you are a trainer), so that "you" stays singular.
- "Private testing" is "isahlolwa ngabantu abakhethiwe" (tested by chosen people): "ngasese" sounds secretive.
- `community.rule4`: "show" is "-veza", because "-bonisa umuntu" means to show something to a person.
- The accepted date stands after a label, so that two "ngo-" dates do not meet in one sentence.
- "Information Officer" is "Isikhulu Solwazi": to confirm against the regulator's isiZulu.

**Push and email**
- "Moved" is "ushintshe iseshini yakho. Manje: …": `medium` dates take no prefix. The title is "Iseshini ishintshiwe", as g1 says it.
- Email addresses take no "i-" ("ukuthi {email} yikheli lakho"): "i-a@b.co" could be read as the address itself.

**Content**
- Exercise names stay English except the five plain ones: Umshini we-Chest Press, Ukugijima ku-treadmill, Umshini wokugwedla,
  Ibhayisikili lokujima, Ukweqa intambo.
- Triceps, biceps, quads and hamstrings are described ("ingemuva lezingalo"): they are not in `same`. Calves are "izihluzu zemilenze".
- "Upper Lower" is "Phezulu naphansi"; "Lean and Fit" is "Umzimba osesimweni" (a body in shape); a circuit is "isekethi".
- Reps: "8 ngohlangothi", "10 ngomlenze". The short units stay s, min and m, so the saved field stays short.
- "Max, good form" is "Wonke ongawenza kahle" (all you can do well).
- Specialties: nutrition "Ukudla kahle", seniors "Asebekhulile" ("Abadala" also means adults), pre and postnatal "Okhulelwe nosebelethile".
- Scam is "umkhonyovu"; spam "ugaxekile" and bullying "ubuqhwaga", as in g1.

**Store and invite**
- "The app" is "i-Voltrix", as in g2. g1 writes "uhlelo lokusebenza" for other apps; this group never needs it.
- The listings' section headings are in capitals, as their notes ask; the style guide says never to write capitals.

## 4. Warnings left (126)

**Length (35).** Shorter wordings lost meaning or a glossary term. Width over budget:
- `content.specialties.injuryRehab`: 15.6 over 13.4
- `content.specialties.mobility`: 12.6 over 10.0
- `content.specialties.onlineCoaching`: 17.9 over 16.7
- `content.templates.coreAndConditioning.note.rowingMachine`: 14.1 over 13.5
- `content.templates.foundations.note.workouts`: 57.3 over 51.0
- `legal.chrome.account.notYours`: 19.3 over 17.7
- `legal.chrome.doc.privacy`: 16.4 over 15.6
- `legal.chrome.gate.acceptLabelQuoting`: 31.2 over 25.0
- `legal.chrome.gate.ticked`: 14.1 over 11.5
- `legal.chrome.short.shownInEnglish`: 74.4 over 70.8
- `legal.chrome.version`: 13.4 over 11.5
- `legal.short.accept.important1`: 197.2 over 182.3
- `legal.short.accept.important3`: 177.1 over 176.0
- `legal.short.community.rule1`: 80.4 over 75.0
- `legal.short.community.rule4`: 54.3 over 45.8
- `legal.short.community.rule6`: 90.0 over 82.3
- `server.push.booked.named`: 20.8 over 13.5
- `server.push.booked.noName`: 26.8 over 21.9
- `server.push.bookingApproved.named`: 21.6 over 15.6
- `server.push.bookingApproved.noName`: 31.2 over 28.1
- `server.push.bookingDeclined.named`: 38.7 over 35.4
- `server.push.bookingDeclined.noName`: 48.4 over 47.9
- `server.push.call.missedVideo`: 19.3 over 17.7
- `server.push.cancelled.named`: 22.3 over 16.7
- `server.push.cancelled.noName`: 28.3 over 25.0
- `server.push.chat.newMessages`: 16.4 over 13.5
- `server.push.checkIn.named`: 23.8 over 21.9
- `server.push.pack.named`: 29.0 over 28.1
- `server.push.series.moved.named`: 58.0 over 54.2
- `server.push.series.moved.noName`: 67.7 over 66.7
- `server.push.series.new.named`: 48.4 over 43.7
- `server.push.series.new.noName`: 58.0 over 56.2
- `server.push.session.moved.named`: 32.0 over 29.2
- `server.push.sessions.cancelled.named`: 33.5 over 29.2
- `server.push.sessions.cancelled.noName`: 43.2 over 41.7

**Same as English (3).** `content.templates.reps.seconds`, `.minutes`, `.meters`: the units stay on purpose.

**Glossary (88), by term.** Most are the chosen term with another prefix ("sesimemo", "yakhe yezempilo", "ukubhukhele"). Real departures:
`accept` of the Terms ("vuma"), `exercise` as an activity ("ukuzivocavoca"), `Terms of Service` where the English says "terms",
`leave` in "leave two reps" and "free to leave", `paused` in "pause at the top" ("yima"), `earnings` in the 80-character
description ("imali"), `plan` as a verb, `Glute Bridge` (in `same`), and `session` in `leanAndFit.summary`.

- Home: `site.invite.iosNote`
- Needs you: `store.listing.coach.play.fullDescription`
- Terms of Service: `legal.short.accept.lead`, `legal.short.whatsChanged.point1`
- accept: `legal.chrome.gate.importantTitle`, `legal.chrome.notes.accepted`, `legal.chrome.notes.acceptedAtSignUp`, `legal.chrome.notes.acceptedEarly`, `legal.chrome.notes.acceptedWaiting`, `legal.short.accept.check.health`, `server.push.joined.noName`
- barcode: `store.listing.coach.play.fullDescription`
- block: `legal.short.community.rule8`, `legal.short.whatsChanged.point2`, `store.listing.coach.play.fullDescription`
- booked: `server.push.booked.named`, `server.push.booked.noName`, `server.push.series.new.named`, `server.push.series.new.noName`, `server.push.session.new.named`, `server.push.session.new.noName`, `server.push.sessions.new.named`, `server.push.sessions.new.noName`
- card: `legal.short.subscription.trialStart`
- check-in: `server.push.checkIn.named`, `server.push.checkIn.noName`, `server.push.title.checkInReply`
- decline: `server.push.call.declinedElsewhere`, `server.push.declined.named`, `server.push.declined.noName`, `server.push.requested.named`, `server.push.requested.noName`
- demo video: `store.listing.coach.play.fullDescription`
- earnings: `store.listing.coach.play.shortDescription`
- exercise: `content.health.joints`, `content.health.supervised`, `legal.short.accept.important2`, `store.listing.client.play.fullDescription`, `store.listing.coach.play.fullDescription`
- food: `legal.short.accept.important2`, `native.permissions.client.camera`, `native.permissions.coach.camera`, `store.whatsNew.client`
- full body: `content.templates.foundations.summary`
- glutes: `content.exercises.gluteBridge`
- health form: `server.push.health.changed.named`, `server.push.health.changed.noName`, `server.push.health.filled.named`, `server.push.health.filled.noName`, `server.push.health.removed.named`, `server.push.health.removed.noName`
- invite code: `site.invite.iosNote`, `site.invite.openNote`
- invite: `site.invite.badTitle`, `site.invite.codeLabel`, `site.invite.iosNote`, `site.invite.openNote`, `site.invite.qrLabel`
- leave: `content.templates.foundations.note.workouts`, `legal.short.accept.declineNote`
- meal: `store.listing.coach.play.fullDescription`
- measurements: `store.listing.client.play.fullDescription`
- no-show: `store.listing.coach.play.fullDescription`
- paused: `content.templates.glutesAndLegs.note.hipThrust`
- personal trainer: `store.listing.client.play.fullDescription`, `store.whatsNew.client`
- plan: `content.templates.firstSession.summary`
- post: `legal.short.accept.important2`
- profile: `native.permissions.client.photos`, `native.permissions.coach.photos`
- progress photos: `native.permissions.client.camera`, `native.permissions.client.photos`, `store.listing.coach.play.fullDescription`
- progress: `native.permissions.client.camera`, `native.permissions.client.photos`, `store.listing.client.play.shortDescription`, `store.whatsNew.client`
- remove: `server.push.health.removed.noName`, `store.listing.client.play.fullDescription`
- session: `content.templates.leanAndFit.summary`
- sign up: `server.email.signUp.ignore`
- sleep: `store.listing.client.play.fullDescription`
- suspended: `legal.short.accept.point4.body`, `legal.short.whatsChanged.point2`
- template: `store.listing.coach.play.fullDescription`
- trainer: `legal.short.accept.important2`
- video call: `native.permissions.client.microphone`, `native.permissions.coach.microphone`

## 5. For the conductor

1. **Glossary entries to add**, so the groups agree: password "iphasiwedi", version "inguqulo", device "idivayisi", circuit "isekethi",
   upper and lower body "umzimba ongenhla / ongezansi", scam "umkhonyovu", spam "ugaxekile", long-term condition "isifo esingamahlalakhona".
2. **`same`** could take s, min and m.
3. **Style guide:** say that an email address takes no prefix, and that store headings keep their capitals.
4. **"App"** differs between g1 ("uhlelo lokusebenza") and g2 (always "i-Voltrix"): settle it at the merge.
5. **Commit trailer.** The commits carry the model trailer this session was given (Claude Opus 5.6), not the task's.

## 6. Left

Nothing of the spec.
