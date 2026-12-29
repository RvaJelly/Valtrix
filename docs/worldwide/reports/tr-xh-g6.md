# tr-xh-g6. Group 6 in isiXhosa: report

Base: e29db85. Handover commit: f3c23be0e88bb5134e92948bc1868f54250d6c95 on `worldwide-tr-xh-g6`.

## 1. What changed

The fourteen files of group 6 under `i18n/tr/xh/`, all new, `by: "mt"`. Nothing else is touched and no English changes.
The `translate: false` messages have no entry. No speaker, dictionary or corpus was consulted: this is machine
translation. For words the glossary does not have, the pushed `worldwide-tr-xh-g1` to `g4` branches were read so that the
groups agree: ipasiwedi, cofa, i-app, inguqulelo, uguqulelo, ibrawuza, kopa, ugaxekile, isixhobo.

## 2. Checks

| Check | Command | Result | Time |
|---|---|---|---|
| Group 6 | `node i18n/tools/check.mjs --locale xh --group 6` | pass: 467 translated, 0 missing, 0 stale, 0 errors, 133 warnings | 3.6 s (29 December 2026, 05:22 UTC) |

The tool counts 467 messages where `i18n/groups.json` says 434; none is missing.

## 3. Hard choices, for the reviewer and the native check

- **Health questions.** "Fainted" is "ukufa isiqaqa", dizzy "isiyezi", asthma "umbefu", epilepsy "isathuthwane", joints
  "amalungu omzimba" (also "body parts"). Prescribed medicine is "amayeza owabhalelwe ngugqirha", which names a doctor
  where the English does not: a nurse's prescription should count too. "Medical supervision" is "phantsi kweliso
  labezonyango".
- **Legal short texts.** "Agree to" and "accept" the Terms are both "vuma", as the glossary's `accept` note says. Gross negligence is
  "ukungananzi okukhulu", with the English's own explanation after it. "Exercise and diet changes" is read as exercise,
  and changes in diet. A Part of the Terms is "iCandelo", a section "isiqendu". "The English text is the agreement" is
  always "Isivumelwano yitekisi yesiNgesi."
- **"Show the summary"** is "Bonisa isiXhosa": "isishwankathelo" has 15 letters, over the 14 a button's word may have, and the link
  is the other half of "Bonisa isiNgesi".
- **"Update" in Google Play and Android** stays “Update”, quoted, on the assumption that these phones show that button in
  English. Not verified here.
- **Specialties, on narrow chips.** Injury rehab "Ukuchacha kwingozi" ("ingozi" is also an accident), Seniors "Abadala" (also "adults"),
  Weight loss "Ukuhla kobunzima", Mobility "Ukushukuma".
- **Templates.** Circuit is "umjikelo", Lean and Fit "Cutheka womelele", Upper Lower "Phezulu nasezantsi", Push and Pull
  "Tyhala" and "Tsala". Triceps, biceps, hamstrings and quads are described by their place, since the style guide allows no
  more loans. "Each side" is "ngecala".
- **Exercises.** 45 names stay in English (44 from `same`, and Deadlift). Translated: Chest Press Machine, Treadmill Run,
  Rowing Machine, Stationary Bike, Jump Rope.
- **Session dates in notifications** follow a colon (style guide): "U-{name} ubhukishe: {when…}, ngo-{when…}."
- **Store listing.** The headings are in capitals, as the message's note asks, although the style guide says never. “{@…}” labels are
  quoted where a sentence names them. The coach tagline is the one tr-xh-g4 uses.

## 4. Warnings left (133)

- **Length.** Mostly notifications, template notes and legal texts that wrap; shortened where the meaning allowed. A noun and
  its number take concords the English lacks ("iiseshoni eziyi-5").
- **Glossary.** Most are the term with a prefix or concord the stem match does not see ("yeeseshoni", "yakhe yezempilo", "yesimemo").
  By choice: "vuma" for accept (above), Glute Bridge in English, "uyicwangcisele" for the verb to plan, "yima" for a pause
  in a movement, "ukuyeka" for leaving the app, "ayifikanga" for a no-show, "imali" for earnings in the 80-character store text.
- **Same as English.** `s`, `min` and `m` are the unit signs.

By class:

- **glossary**: `content.exercises.gluteBridge` (glutes), `content.health.joints` (exercise),
  `content.health.supervised` (exercise), `content.specialties.weightLoss` (weight),
  `content.templates.firstSession.summary` (plan), `content.templates.foundations.summary` (full body),
  `content.templates.glutesAndLegs.note.hipThrust` (paused), `content.templates.leanAndFit.summary` (session),
  `legal.chrome.doc.privacy` (Privacy), `legal.chrome.doc.read.privacy` (Privacy), `legal.chrome.gate.importantTitle`
  (accept), `legal.chrome.notes.accepted` (accept), `legal.chrome.notes.acceptedAtSignUp` (accept),
  `legal.chrome.notes.acceptedEarly` (accept), `legal.chrome.notes.acceptedWaiting` (accept),
  `legal.chrome.reader.back.privacy` (Privacy), `legal.short.accept.declineNote` (leave),
  `legal.short.accept.important2` (trainer, session, exercise, food, post), `legal.short.accept.important6` (client),
  `legal.short.accept.lead` (Terms of Service), `legal.short.accept.point2.body` (session),
  `legal.short.accept.point4.body` (suspended), `legal.short.community.rule8` (block),
  `legal.short.subscription.agreePartB` (subscription), `legal.short.subscription.freeUntilPayments` (card),
  `legal.short.subscription.trialStart` (card), `legal.short.whatsChanged.point1` (Terms of Service),
  `legal.short.whatsChanged.point2` (block, suspended), `native.permissions.client.camera` (progress, progress photos,
  food), `native.permissions.client.microphone` (video call), `native.permissions.client.photos` (progress, profile),
  `native.permissions.coach.camera` (food), `native.permissions.coach.microphone` (video call),
  `native.permissions.coach.photos` (profile), `server.email.signUp.ignore` (sign up), `server.push.booked.named`
  (booked), `server.push.checkIn.named` (check-in), `server.push.checkIn.noName` (check-in),
  `server.push.health.changed.named` (health form), `server.push.health.changed.noName` (health form),
  `server.push.health.filled.named` (health form), `server.push.health.filled.noName` (health form),
  `server.push.health.removed.named` (health form), `server.push.health.removed.noName` (health form, remove),
  `server.push.pack.named` (session), `server.push.pack.noName` (session), `server.push.title.checkInReply` (check-in),
  `server.push.title.sessionMoved` (session), `site.invite.badTitle` (invite), `site.invite.codeLabel` (invite),
  `site.invite.iosNote` (invite, invite code, sign up, Home), `site.invite.openNote` (invite, invite code),
  `site.invite.qrLabel` (invite), `store.listing.client.play.fullDescription` (personal trainer, calendar, personal
  bests, target, measurements, remove), `store.listing.client.play.shortDescription` (progress),
  `store.listing.coach.play.fullDescription` (leave, Needs you, no-show, waiting, template, demo video, progress
  photos, meal, barcode, block), `store.listing.coach.play.shortDescription` (earnings), `store.whatsNew.client`
  (personal trainer, food)
- **length**: `content.health.medicine`, `content.templates.coreAndConditioning.summary`,
  `content.templates.foundations.note.romanianDeadlift`, `content.templates.foundations.note.workouts`,
  `content.templates.fullBodyExpress.summary`, `content.templates.homeStrength.note.benchDip`,
  `content.templates.homeStrength.note.bulgarianSplitSquat`, `content.templates.homeStrength.note.oneArmDumbbellRow`,
  `content.templates.legs.summary`, `content.templates.pull.summary`, `content.templates.push.summary`,
  `content.templates.strengthBase.note.pullUp`, `content.templates.strengthBase.summary`,
  `content.templates.upperLower.summary`, `legal.chrome.business.contactSoon`, `legal.chrome.contactSoon`,
  `legal.chrome.doc.privacy`, `legal.chrome.gate.acceptLabelQuoting`, `legal.chrome.gate.deleteInVoltrix`,
  `legal.chrome.gate.ticked`, `legal.short.accept.check.health`, `legal.short.accept.important1`,
  `legal.short.accept.important3`, `legal.short.community.rule1`, `legal.short.community.rule3`,
  `legal.short.community.rule4`, `legal.short.subscription.cancel`, `server.push.booked.named`,
  `server.push.call.missedVideo`, `server.push.call.missedVoice`, `server.push.chat.newMessages`,
  `server.push.checkIn.named`, `server.push.pack.named`, `server.push.series.moved.named`,
  `server.push.series.moved.noName`, `server.push.series.new.named`, `server.push.series.new.noName`,
  `server.push.session.moved.named`, `server.push.session.moved.noName`, `server.push.session.new.named`,
  `server.push.sessions.cancelled.named`, `server.push.sessions.cancelled.noName`,
  `server.push.sessions.changed.named`, `site.invite.quiet`
- **same-as-english**: `content.templates.reps.meters`, `content.templates.reps.minutes`,
  `content.templates.reps.seconds`

## 5. For the conductor

- Glossary, suggested forms: `noShow` "ayifikanga" (the subject iklayenti is class 9); `session` "yeseshoni", "yeeseshoni",
  "lweeseshoni", "leseshoni"; `invite` "yesimemo", "lesimemo"; `healthForm` "ifomu yakhe yezempilo", "ifomu yayo yezempilo";
  `checkIn` "ingxelo yakhe yeveki", "ingxelo yayo yeveki"; `same` "s", "min", "m". They would clear many of the warnings.
- Style guide: a line on capitals in the store listing's headings, and one on “Update”, the phone's own button.
- The privacy document's name ("Umgaqo-nkqubo Wabucala") is just over the header budget; it is the glossary's term.
- tr-xh-g2 writes "I-akhawunti nephaswedi" in `coach/frame.json` (`title.account`) where the other groups write "ipasiwedi".
- The commits carry the session's own model trailer (Claude Opus 5.6), not the one in the brief, which names another model.
