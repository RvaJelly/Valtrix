# tr-ve-g6. Translate group g6 into Tshivenḓa: report

- **Package.** tr-ve-g6 (PLAN.md "Trains 5 to 8", step 2 row; Train 5, wave A).
- **Branch.** `worldwide-tr-ve-g6`, from e29db85.
- **Handover commit.** `d379148aa8d213e44ddd9a14f587deced069d12f`.
- **Files.** Fourteen new files, the group's paths under `i18n/tr/ve/`. Nothing else changed. No English change.

## 1. What changed

467 messages translated, all `by: "mt"`: every message of the group's fourteen English files but the four marked
`translate: false`. (`i18n/groups.json` says 434 for g6; the files hold 471 keys. The check counts 467 too, none
missing.)

**How sure this is.** The words come from the translator model's own knowledge. No native speaker, dictionary or corpus
was consulted. Tshivenḓa is a less sure language here (gl-a-2 says the same), so the health questions, the short legal
texts and the words in section 3 need the native check before anyone relies on them.

## 2. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale ve --group 6` | pass: 467 translated, 0 missing, 0 stale, 0 broken; 0 errors, 71 warnings | 3.5 s |

The first draft had 1 error and 120 warnings. The gate was not run (Notes for Train 5: the conductor runs it).

## 3. Hard choices, for the reviewer and the native checker

- **Health questions.** Tightness in the chest is "u kokodzana" (pulling together); fainted "dzidzivhala"; dizzy "u
  farwa nga dzungu"; high blood pressure "mutsiko wa malofha wa nṱha"; epilepsy "epilepsy (vhulwadze ha u wa)", the one
  loan explained in brackets, against the style guide, because the meaning must be exact and I was not sure of one
  settled word; medical supervision "ni tshi khou lavheleswa nga vha zwa mutakalo".
- **Legal words.** Heart attack "u ṱhaselwa ha mbilu"; stroke "siṱirouku"; carelessness "u sa londa", gross negligence
  "u sa londa huhulwane"; claim "mbilo"; insurance "ndindakhombo"; fraud and scam "vhufhura"; warn "ṋea tsevho";
  banned substances "mishonga yo iledzwaho" (literally banned medicines or drugs); a coded id "ID yo khoudiwaho".
  "Agree" is "tenda" as the glossary says; "accept" is "ṱanganedza".
- **Private testing** is "i kha ḓi lingwa nga tshiphiri"; public launch "vulelwa tshitshavha".
- **Update** as a button of Google Play and Android stays in English: I believe neither is offered in Tshivenḓa.
- **Tap** is "kwama", **version** "vesheni", **password** "phasiwede", **download** "daunuḽouda", **install**
  "inisitaḽa", **update** (verb) "vusuludza", **device** "tshishumiswa". None is in the glossary.
- **Push.** Titles already say "booking" or "session", so the lines drop the noun: "{name} o bhuka Fri 9 Oct nga
  07:00". In `series.new` each weekday branch carries its own "every" (muṅwe na muṅwe, ḽiṅwe na ḽiṅwe, iṅwe na iṅwe),
  because the days are in different noun classes. `sessions.changed` says "your 3 sessions", not "3 of your sessions".
- **Invite.** "Thambo" is also a rope: used only where the invite is the object ("o ṱanganedza thambo yaṋu") and in the
  title "Thambo yo haniwa". "Invite to train" is the verb, "No rambwa u pfumbudzwa".
- **Busy** in the trainer's calendar is "Ndo farakanea" (I am busy).
- **Template names.** Upper Lower "Nṱha na fhasi"; Lean and Fit "Muvhili wo khwaṱhaho" (a firm, strong body: "lean" is
  not said); Push "U sukumedza"; Pull "U kokodza"; circuit "sekithi". Triceps, biceps, quads, hamstrings, calves and
  bench stay in English.
- **Exercises.** The 45 names in `same` stay in English. Translated: Chest Press Machine, Treadmill Run, Rowing Machine,
  Stationary Bike, Jump Rope. "Plank" stays too; it is not in `same`.
- **Specialties.** Mobility is "U sudzuluwa" (moving about), a loose fit; Bodybuilding and Boxing stay in English.
- **Self-harm** is "u ḓihuvhadza", **suicide** "u ḓivhulaha", **hate** "vengo", **harassment** "u tambudza".

## 4. Warnings left (71), for the fixer

- **Length, 50.** The Tshivenḓa sentence is longer and a cut would lose meaning or a glossary term.
  - `content.health`: condition, dizzy, medicine, supervised.
  - `content.specialties`: onlineCoaching, weightLoss (chips: look at them in the screenshot review).
  - `content.templates`: coreAndConditioning.summary, homeStrength.note.benchDip, .oneArmDumbbellRow,
    .seatedDumbbellShoulderPress, leanAndFit.summary, strengthBase.note.heavy, strengthBase.summary, upperLower.summary.
  - `legal.chrome`: business.contactSoon, contactSoon, gate.acceptLabel, gate.acceptLabelQuoting, gate.healthHint,
    part.go, short.shownInEnglish.
  - `legal.short`: accept.important1, accept.important5, accept.point1.body, community.rule1 to rule4,
    subscription.cancel, subscription.freeUntilPayments, whatsChanged.point4.
  - `native.permissions`: client.photos, client.savePhotos, coach.photos.
  - `server.email`: currentAddress.older, currentAddress.olderText.
  - `server.push`: bookingDeclined (both), call.answeredElsewhere, call.incomingVideo, call.incomingVoice,
    call.missedVideo, call.missedVoice, pack (both), series.moved (both), title.weeklySessions,
    title.weeklySessionsMoved.
  - `site.invite`: quiet.
- **Glossary, 18.**
  - "exercise" as an activity is "nyonyoloso", as the glossary's own note says: health.joints, health.supervised,
    short.accept.check.health, .important1, .important2.
  - The word has another sense here: hipThrust "pause", firstSession.summary "plan" (a verb), coach listing "leave" the
    list ("bva", as the glossary says for a page).
  - Forms the match does not see: "Pfumbudzwani nga" (client short description), "tshaka dzavho/dzaṋu dza vhupfumbudzi"
    (both full descriptions).
  - "Personal trainer" said to a client is "mupfumbudzi waṋu" (client listing, both texts; whatsNew.client): the full
    term is long and "your" says it.
  - Glute Bridge stays in English (expected, TRAINS.md).
  - site.invite.iosNote (2) and openNote come from references to g4's labels; they should go when g4 lands.
- **Same as English, 3.** reps.seconds, reps.minutes, reps.meters: the short units s, min and m.

## 5. For the conductor

- `i18n/groups.json` gives g6 434 messages; its files hold 471 keys, 467 of them to translate. Nothing is missing.
- Worth adding to the glossary, so all six groups agree: tap (kwama), version (vesheni), password (phasiwede), update
  (vusuludza), download (daunuḽouda), install (inisitaḽa), details (zwidodombedzwa), business (bindu), advice
  (ngeletshedzo), document (ḽiṅwalo). "s", "min", "m" and "Plank" could go in `same`.
- This package's commits carry the running model's own trailer (Claude Opus 5.6) instead of the brief's Fable line,
  because the session's attribution instruction sets it and the brief's line would name another model.
