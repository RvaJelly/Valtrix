# tr-st-g6. Sesotho (`st`), group g6: report

- **Package.** tr-st-g6 (PLAN.md "Trains 5 to 8", step 2; Train 5, wave A).
- **Branch.** `worldwide-tr-st-g6`, from e29db85.
- **Handover commit.** `f8892005c98a0192b13755d1af02e38fb7fed0c2`.
- **Files.** The 14 files of the group under `i18n/tr/st/`, all new, every key `by: "mt"`. No English change.
  467 keys translated (434 distinct texts); `translate: false` keys (`push.chat.text`, `invite.quote.*`,
  `coach.play.title`) have no entry.

## 1. Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale st --group 6` | pass: 467 translated, 0 missing, 0 stale, 0 broken; 0 errors, 88 warnings | 6 s, 2026-12-29 05:58 UTC |

**How sure this is.** Written from the model's own knowledge of Sesotho, with the glossary and the style guide. No native
speaker and no dictionary was consulted. The words marked **(check)** should go to a native checker first.

## 2. Hard choices

- **Health questions** (the signed answers rest on them; all eight need the native check):
  - "long-term condition": "lefu la nako e telele" (a long-lasting illness); epilepsy "sethwathwa" **(check)**.
  - "tightness" in the chest: "ho tlamahana" **(check)**; "fainted": "idibala", since "akgeha" is also a fit;
    "dizzy": "tsekela" **(check)**; "hips": "letheka", which also means the waist **(check)**.
  - "active": "ha o sebedisa mmele" (using the body), wider than exercise, as in English.
- **Legal short texts.** To agree to the Terms is "dumela" (glossary note of `accept`), so "You accepted the Terms" is
  "O dumetse Dipehelo"; only the box title "Read this before you accept" has "amohela" (the risks).
  - "Careless" is "bohlaswa"; gross negligence "bohlaswa bo feteletseng (ho se tsotelle ho hoholo)" **(check)**; a claim
    "tseko" **(check)**; heart attack "ho hlaselwa ke pelo"; stroke "seterouko".
  - "R1,000" is written "R1 000" with a no-break space, the group mark of the Sesotho format data. With the comma it
    could read as one rand.
  - "Banned substances" is "dithethefatsi le meriana e thibetsweng" (drugs and medicines): no plain word covers both
    **(check)**.
  - Important point 6 opens "Haeba o mokwetlisi:" (if you are a trainer), because the guide allows no plural "you".
- **Words the glossary does not have**, to be kept the same in g1 to g5: password "phasewete", download "jarolla"
  **(check)**, copy "kopitsa", paste "kgomaretsa" **(check)**, tap "tobetsa", scan "skena", update (an app, the Terms)
  "ntjhafatsa", updated (a session, a plan) "fetola", move (a session) "suthisa", device "sesebediswa", section of a
  document "karolwana", Information Officer "Mohlanka wa tlhahisoleseding", unlock "notlolla", lock "notlela".
- **Notifications.** "Every Monday" is "beke le beke ka Mantaha", so no weekday has to agree with "every". "Can't do" is
  "ha a fumanehe ka …" (is not available), as the guide asks for the client's side. "You're connected" is "O hokahane le
  yena" (with him or her). A client's "their" is "yona" (class 9), a named person's "hae".
- **Exercises.** English gym names as in `same`; translated or half translated: "Ho matha ho treadmill", "Motjhini wa
  rowing", "Motjhini wa chest press", "Baesekele ya boikwetliso", "Ho tlola kgati". "Farmer’s Carry" takes the curly
  apostrophe, as its note asks.
- **Templates.** Push and Pull are "Ho sututsa" and "Ho hula"; "Upper Lower" is "Hodimo le tlase", its workouts "Ka hodimo
  A", "Ka tlase A"; "Lean and Fit" is "Mmele o tiileng" (a firm body: "lean" is lost) **(check)**. Triceps, biceps, quads,
  hamstrings, calves, circuit, bench and gym stay English, as trainers say them.
- **Specialties.** Mobility "Tenyetseho" (suppleness) **(check)**, injury rehab "Pholo kamora kotsi", seniors
  "Batsofadi" **(check)**, boxing "Ditebele", scam (report reasons) "Bomenemene".
- **Reports.** "An intimate image" is "Senepe sa boinotshi sa mmele" (a private picture of the body) **(check)**; the
  English also covers sexual pictures.
- **Update.** The Google Play and Android button is left as "Update": the translator knows of no Sesotho version of either.
- **Store.** "Voltrix: Kwetliso ya hao" (your training) for "Personal Training": the full term does not fit 30 characters
  well. Lengths: 24 of 30, 75 and 78 of 80, 3,365 and 3,737 of 4,000, 318 and 299 of 500.

## 3. Warnings left for the fixer (88)

**Glossary (35).** The right word is there in another form, or the English word has another meaning:

- `content.exercises.gluteBridge`: kept in English on purpose (TRAINS, step 1 follow-ups).
- "exercise" as being active is "ho ikwetlisa" (glossary note): `content.health.joints`, `.supervised`;
  `legal.short.accept.check.health`, `.important1`, `.important2`.
- "home" as the place is "lapeng": `content.templates.homeStrength.name`, `.summary`, `.workout.a`, `.b`, `.c`.
- Ordinary verbs: "plan" (`firstSession.summary`), "leave" (`foundations.note.workouts`), "pause"
  (`glutesAndLegs.note.hipThrust`).
- "accepted" the Terms is "dumela": `legal.chrome.notes.accepted`, `.acceptedAtSignUp`, `.acceptedEarly`,
  `.acceptedWaiting`.
- "Kwetliswe ke", "kwetliso le": `server.push.invite.named`, `.noName`; `server.calendar.event.trainingWith`,
  `.trainingWithNoName`.
- "Mehala ya lentswe le ya vidio": `native.permissions.client.microphone`, `.coach.microphone`.
- `server.push.title.weeklySessionsMoved`: "Dikwetliso tsa beke", since "beke le beke" is too long for the row.
- `{@…}` references to labels not translated yet: `site.invite.iosNote` (2), `.openNote`, and "Needs you" in
  `store.listing.coach.play.fullDescription`. Expected to go when the other groups merge.
- "Personal trainer" is "mokwetlisi wa hao" where the client is spoken to: `store.listing.client.play.fullDescription`,
  `.shortDescription`, `store.whatsNew.client`. In the full description also "mefuta ya bona ya kwetliso" and "Kena" (join a
  call); in the coach's, "eo tlelaente e sa tlang ho yona" (no-show).

**Same as English (6).** `content.templates.leanAndFit.workout.circuitA`, `.circuitB`, `.circuitC`; `reps.seconds`, `.minutes`,
`.meters` (the signs s, min, m).

**Length (47).** Sesotho runs longer and these texts wrap; shorter wording would drop a fact or the plain verb.

- `server.push` (29): `booked`, `bookingApproved`, `cancelled`, `health.*`, `pack`, `series.*`, `session.moved`, `session.new`,
  `sessions.cancelled` (named and noName each), `call.missedVideo`, `call.missedVoice`, `chat.newMessage`,
  `chat.newMessages`, `chat.voice`.
- `legal.short` (9): `accept.check.age`, `accept.important2`, `community.rule1`, `.rule2`, `.rule4`, `.rule5`, `.rule6`,
  `subscription.cancel`, `whatsChanged.point4`. Meaning kept whole, as the notes ask.
- `legal.chrome` (5): `doc.health` (the glossary's name; look at it on a header), `gate.stuck` (the glossary's fixed
  sentence), `gate.ticked`, `reader.back.health`, `version`.
- `content.templates` (4): `firstSession.note.workout`, `foundations.note.workouts`, `leanAndFit.summary`,
  `strengthBase.note.heavy`.

## 4. For the conductor

- **Glossary, `same`.** Adding "Circuit A", "Circuit B", "Circuit C" and the unit signs "s", "min", "m" would clear the six
  same-as-English warnings; "gym", "bench", "quads", "hamstrings", "calves", "biceps", "triceps", "spam", "browser",
  "cookies" and "trackers" are kept in English too.
- **Glossary, terms.** Section 2's list of words with no entry (password, download, copy, paste, tap, update, move, device)
  is worth settling before step 3, so the six groups agree.
- **Commit trailer.** The commits name the model that wrote them (Claude Opus 5.6), as Notes for Train 5 allow, not the
  trailer in the brief.

## 5. Left

Nothing of the group is untranslated. The 88 warnings above go to tf-st-g6.
