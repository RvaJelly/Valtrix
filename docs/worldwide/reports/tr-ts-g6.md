# tr-ts-g6: group g6 in Xitsonga (`ts`)

Handover: 390a2114a256a5ce465fe5dbe2e95504828f98fa. Branch `worldwide-tr-ts-g6`, base e29db85.

## 1. What changed

The fourteen files of g6 under `i18n/tr/ts/`, every entry `by: "mt"`: 467 messages by the check's count (the plan and
the brief say 434). The `translate: false` messages have no entry. No English, code, glossary, style guide or other
language was touched. No English change is needed.

## 2. Checks

| Command | Result |
|---|---|
| `node i18n/tools/check.mjs --locale ts --group 6` | pass, about a second: 467 translated, 0 missing, 0 stale, 0 broken, 0 errors, 133 warnings |
| `node store/check.mjs` (extra) | pass, but it reads the English `store/` files, not these translations |

No Xitsonga speaker has read these texts. The health questions, legal texts and report reasons matter most.

## 3. Hard choices

- **app**: "app", "ti-app". The glossary's `same` does not list it and the style guide says to add no others, but
  "apilikexini" also means an application form.
- **tap**: "tshikelela" (press). **paste**: "peyista". **copy**: "kopa". **download**: "dawuniloda". **install**:
  "nghenisa". **update**: "pfuxeta", noun "mpfuxeto". None is in the glossary.
- **move a session**: "rhurhisa"; **update a session**: "lulamisa", so the two push titles stay apart.
- **accept the Terms**: "pfumela", as the glossary note on `accept` says; "amukela" stays for requests and invites.
- **advice**: "ndzayo", because "xitsundzuxo" is a reminder. **insurance**: "ndzindzakhombo". **limits** (legal):
  "mindzilakano", because "swipimelo" is the Terms. **claim**: "xikoxo".
- **heart attack, stroke**: "ku hlaseriwa hi mbilu", "setiroko". **high blood pressure**: "ntshikelelo wa ngati wa le
  henhla". **epilepsy**: "vuvabyi byo wa". For native review.
- **joints** in `content.health.joints`: "mahlanganelo ya marhambu", beside "marhambu" for bones. For native review.
- **hamstrings**: a client's note says "misiha ya le ndzhaku ka milenge" (muscles at the back of the legs), as no
  word for the thigh seemed safe. Texts for trainers use triceps, biceps, ti-quad, ti-hamstring, ti-calf.
- **exercise names**: English as in `same`, except "Chest Press hi muchini", "Rowing hi muchini", "Xikanyakanya xo
  jima", "Ku tsutsuma eka treadmill", "Ku tlula ngoti". "Farmer’s Carry" has the curly apostrophe.
- **circuit**: "sekete". **Lean and Fit**: "Ku vevuka na ku tiya" (being light and strong).
- **specialties**: Mobility is "Ku olola miri" (stretching the body), nutrition "Madyelo", pre and postnatal "Ku tika
  na ku veleka" (pregnancy and birth). All three are near, not exact.
- **copyright**: "mfanelo yo kopa". **spam**: "mahungu ya thyaka". No settled word was found for either.
- **Update** on Google Play's and Android's own button stays English, on the assumption that they have no Xitsonga.
- The store headings are in capitals, as the English note asks, although the style guide says never to write capitals.
- R1,000 is written R1 000 with a no-break space.

## 4. Warnings left (133)

- `length` (91): most are body texts over 1.4 times the English; Xitsonga writes its concords as separate words. The
  largest worth a look on screen are the legal and push texts. "Tisexini ta vhiki na vhiki ti rhurhile" and
  "Swipimelo swa Vukorhokeri" are just over a row and a header.
- `same-as-english` (3): the units s, min and m.
- `glossary` (39): the term is there in another form ("bukherile", "hupiweke", "arile", "susile"), the English word has
  another sense ("leave two reps", "pause", "we pay"), the glossary's note asks for the other word ("pfumela",
  "nghena"), or the word comes from a `{@key}` reference.

### glossary

- `content.exercises.gluteBridge`: "glutes" without "marhaku"
- `content.health.supervised`: "exercise" without "ntiololo"
- `content.templates.firstSession.summary`: "plan" without "pulani"
- `content.templates.foundations.note.workouts`: "leave" without "siya"
- `content.templates.glutesAndLegs.note.hipThrust`: "paused" without "wisisa"
- `legal.chrome.gate.importantTitle`: "accept" without "amukela"
- `legal.chrome.notes.accepted`: "accept" without "amukela"
- `legal.chrome.notes.acceptedAtSignUp`: "accept" without "amukela"
- `legal.chrome.notes.acceptedEarly`: "accept" without "amukela"
- `legal.chrome.notes.acceptedWaiting`: "accept" without "amukela"
- `legal.short.accept.declineNote`: "leave" without "siya"
- `legal.short.accept.important3`: "paid" without "Hakeriwile"
- `legal.short.accept.important5`: "post" without "post"
- `native.permissions.client.microphone`: "video call" without "riqingho ra vhidiyo"
- `native.permissions.coach.microphone`: "video call" without "riqingho ra vhidiyo"
- `server.email.signUp.ignore`: "sign up" without "pfula akhawunti"
- `server.push.booked.named`: "booked" without "Bukhiwile"
- `server.push.booked.noName`: "booked" without "Bukhiwile"
- `server.push.call.missedVideo`: "missed" without "U yi hupile"
- `server.push.call.missedVoice`: "missed" without "U yi hupile"
- `server.push.declined.noName`: "decline" without "ala"
- `server.push.health.removed.noName`: "remove" without "susa"
- `server.push.series.new.named`: "booked" without "Bukhiwile"
- `server.push.series.new.noName`: "booked" without "Bukhiwile"
- `server.push.session.new.named`: "booked" without "Bukhiwile"
- `server.push.session.new.noName`: "booked" without "Bukhiwile"
- `server.push.sessions.new.named`: "booked" without "Bukhiwile"
- `server.push.sessions.new.noName`: "booked" without "Bukhiwile"
- `site.invite.iosNote`: "invite" without "xirhambo"
- `site.invite.iosNote`: "invite code" without "khodi ya xirhambo"
- `site.invite.iosNote`: "Home" without "Kaya"
- `site.invite.openNote`: "invite" without "xirhambo"
- `site.invite.openNote`: "invite code" without "khodi ya xirhambo"
- `store.listing.client.play.fullDescription`: "join" without "joyina"
- `store.listing.coach.play.fullDescription`: "personal trainer" without "muleteri wa munhu hi xiyexe"
- `store.listing.coach.play.fullDescription`: "leave" without "siya"
- `store.listing.coach.play.fullDescription`: "Needs you" without "Lava va ku lavaka"
- `store.listing.coach.play.fullDescription`: "paid" without "Hakeriwile"
- `store.listing.coach.play.shortDescription`: "earnings" without "mali leyi u yi tirheleke"

### length

- `content.exercises.treadmillRun`: 18.6 width units, over the row budget of 18.0
- `content.health.dizzy`: 98.2 width units, over the body budget of 86.5
- `content.health.joints`: 132.4 width units, over the body budget of 131.2
- `content.health.supervised`: 117.6 width units, over the body budget of 100.0
- `content.templates.coreAndConditioning.summary`: 69.9 width units, over the body budget of 61.5
- `content.templates.firstSession.note.workout`: 75.9 width units, over the body budget of 60.4
- `content.templates.firstSession.summary`: 96.7 width units, over the body budget of 86.5
- `content.templates.foundations.note.gobletSquat`: 40.9 width units, over the body budget of 39.6
- `content.templates.foundations.note.romanianDeadlift`: 62.5 width units, over the body budget of 53.1
- `content.templates.foundations.note.workouts`: 68.4 width units, over the body budget of 51.0
- `content.templates.fullBodyExpress.summary`: 55.8 width units, over the body budget of 49.0
- `content.templates.glutesAndLegs.summary`: 91.5 width units, over the body budget of 85.4
- `content.templates.homeStrength.note.benchDip`: 20.1 width units, over the body budget of 19.8
- `content.templates.homeStrength.note.bulgarianSplitSquat`: 34.2 width units, over the body budget of 31.2
- `content.templates.homeStrength.note.seatedDumbbellShoulderPress`: 22.3 width units, over the body budget of 20.8
- `content.templates.leanAndFit.note.circuits`: 87.0 width units, over the body budget of 70.8
- `content.templates.leanAndFit.summary`: 82.6 width units, over the body budget of 81.2
- `content.templates.reps.maxGoodForm`: 16.4 width units, over the chip budget of 15.6
- `content.templates.strengthBase.note.heavy`: 59.5 width units, over the body budget of 47.9
- `content.templates.strengthBase.summary`: 116.8 width units, over the body budget of 93.7
- `content.templates.upperLower.summary`: 113.8 width units, over the body budget of 95.8
- `legal.chrome.business.allSoon`: 127.2 width units, over the body budget of 108.3
- `legal.chrome.business.contactSoon`: 117.6 width units, over the body budget of 94.8
- `legal.chrome.contactSoon`: 110.9 width units, over the body budget of 90.6
- `legal.chrome.doc.terms`: 18.6 width units, over the header budget of 17.9
- `legal.chrome.gate.acceptLabel`: 45.4 width units, over the body budget of 43.7
- `legal.chrome.gate.acceptLabelQuoting`: 29.0 width units, over the body budget of 25.0
- `legal.chrome.gate.changedFrom`: 22.3 width units, over the body budget of 19.8
- `legal.chrome.gate.ticked`: 13.4 width units, over the body budget of 11.5
- `legal.chrome.part.go`: 16.4 width units, over the body budget of 13.5
- `legal.chrome.short.shownInEnglish`: 89.3 width units, over the body budget of 70.8
- `legal.chrome.update.intro`: 145.1 width units, over the body budget of 141.7
- `legal.chrome.version`: 12.6 width units, over the body budget of 11.5
- `legal.short.accept.check.age`: 69.9 width units, over the body budget of 67.7
- `legal.short.accept.check.health`: 174.8 width units, over the body budget of 163.5
- `legal.short.accept.declineNote`: 63.2 width units, over the body budget of 62.5
- `legal.short.accept.important1`: 187.5 width units, over the body budget of 182.3
- `legal.short.accept.important2`: 196.4 width units, over the body budget of 178.1
- `legal.short.accept.important3`: 225.4 width units, over the body budget of 176.0
- `legal.short.accept.important4`: 160.0 width units, over the body budget of 147.9
- `legal.short.accept.important5`: 136.9 width units, over the body budget of 132.3
- `legal.short.accept.point4.body`: 168.9 width units, over the body budget of 167.7
- `legal.short.community.rule1`: 99.0 width units, over the body budget of 75.0
- `legal.short.community.rule2`: 35.0 width units, over the body budget of 29.2
- `legal.short.community.rule3`: 64.0 width units, over the body budget of 53.1
- `legal.short.community.rule4`: 62.5 width units, over the body budget of 45.8
- `legal.short.community.rule5`: 55.1 width units, over the body budget of 46.9
- `legal.short.community.rule6`: 88.5 width units, over the body budget of 82.3
- `legal.short.community.rule7`: 66.2 width units, over the body budget of 56.2
- `legal.short.community.rule8`: 83.3 width units, over the body budget of 79.2
- `legal.short.subscription.agreePartB`: 110.9 width units, over the body budget of 101.0
- `legal.short.subscription.noCommission`: 62.5 width units, over the body budget of 61.5
- `legal.short.subscription.trialStart`: 84.8 width units, over the body budget of 77.1
- `legal.short.whatsChanged.point2`: 247.0 width units, over the body budget of 225.0
- `native.permissions.client.camera`: 130.9 width units, over the body budget of 126.0
- `native.permissions.client.location`: 69.9 width units, over the body budget of 63.5
- `native.permissions.client.microphone`: 100.4 width units, over the body budget of 96.9
- `native.permissions.client.photos`: 132.4 width units, over the body budget of 131.2
- `native.permissions.coach.location`: 91.5 width units, over the body budget of 77.1
- `native.permissions.coach.microphone`: 104.9 width units, over the body budget of 103.1
- `server.email.invite.linkIntro`: 48.4 width units, over the body budget of 47.9
- `server.push.booked.named`: 20.1 width units, over the body budget of 13.5
- `server.push.booked.noName`: 28.3 width units, over the body budget of 21.9
- `server.push.bookingApproved.named`: 23.1 width units, over the body budget of 15.6
- `server.push.bookingApproved.noName`: 35.0 width units, over the body budget of 28.1
- `server.push.bookingDeclined.named`: 37.2 width units, over the body budget of 35.4
- `server.push.bookingDeclined.noName`: 49.1 width units, over the body budget of 47.9
- `server.push.call.answeredElsewhere`: 29.0 width units, over the body budget of 27.1
- `server.push.call.incomingVideo`: 24.6 width units, over the body budget of 19.8
- `server.push.call.incomingVoice`: 22.3 width units, over the body budget of 19.8
- `server.push.call.missedVideo`: 24.6 width units, over the body budget of 17.7
- `server.push.call.missedVoice`: 22.3 width units, over the body budget of 17.7
- `server.push.cancelled.named`: 24.6 width units, over the body budget of 16.7
- `server.push.cancelled.noName`: 32.7 width units, over the body budget of 25.0
- `server.push.chat.newMessage`: 11.9 width units, over the body budget of 11.5
- `server.push.chat.newMessages`: 16.4 width units, over the body budget of 13.5
- `server.push.checkIn.named`: 27.5 width units, over the body budget of 21.9
- `server.push.checkIn.noName`: 35.7 width units, over the body budget of 30.2
- `server.push.checkInReply.named`: 27.5 width units, over the body budget of 27.1
- `server.push.pack.named`: 28.3 width units, over the body budget of 28.1
- `server.push.series.moved.named`: 66.2 width units, over the body budget of 54.2
- `server.push.series.moved.noName`: 78.1 width units, over the body budget of 66.7
- `server.push.series.new.named`: 61.8 width units, over the body budget of 43.7
- `server.push.series.new.noName`: 73.7 width units, over the body budget of 56.2
- `server.push.sessions.cancelled.named`: 33.5 width units, over the body budget of 29.2
- `server.push.sessions.cancelled.noName`: 45.4 width units, over the body budget of 41.7
- `server.push.title.weeklySessionsMoved`: 28.3 width units, over the row budget of 28.1
- `server.push.trainingRequest.noName`: 34.2 width units, over the body budget of 33.3
- `site.invite.apkNote`: 81.8 width units, over the body budget of 81.2
- `site.invite.desktopNote`: 60.3 width units, over the body budget of 57.3
- `site.invite.quiet`: 45.4 width units, over the body budget of 43.7

### same-as-english

- `content.templates.reps.meters`: identical to the English
- `content.templates.reps.minutes`: identical to the English
- `content.templates.reps.seconds`: identical to the English

## 5. For the conductor

- Glossary `ts`: add `app`, tap, paste, copy, download, install and update, so the six groups agree; add "bukherile"
  and "hupiweke" to the forms of `booked` and `missedSession`; add s, min, m, triceps, biceps, quad, hamstring and
  calf to `same`, or choose Xitsonga words.
- Style guide `ts`: say that store listing headings keep their capitals.
- This package's commits carry the co-author line the session gave (PLAN.md rule 11), not the one in the brief,
  which names a different model.
- PLAN.md rule 12 says translation packages write no report; the brief asked for this one.
