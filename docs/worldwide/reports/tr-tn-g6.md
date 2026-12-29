# tr-tn-g6. Setswana, group 6: report

- **Package.** tr-tn-g6 (PLAN.md "Trains 5 to 8", step 2; Train 5).
- **Branch.** `worldwide-tr-tn-g6`, from e29db85.
- **Handover commit.** `247d7016b051195dbcb72d1275a1f4880b7c9d51`.
- **Files.** The 14 files of the group under `i18n/tr/tn/`, all new. No English, code, glossary or style change.
- **Messages.** 467 translated, all `by: "mt"`. The group's English files hold 471 keys; four are `translate: false`
  (`server.push.chat.text`, `site.invite.quote.*`, `store.listing.coach.play.title`). `groups.json` says 434.

**How sure this is.** A model's own Setswana. No native speaker and no dictionary was consulted. The health questions and
`legal.short` need the native check first.

## 1. Check

| Check | Command | Result | Time |
|---|---|---|---|
| Group | `node i18n/tools/check.mjs --locale tn --group 6` | pass: 467 translated, 0 missing, 0 errors, 111 warnings | 29 Dec 2026, 05:49 UTC |

Not run: the gate (the conductor's after the merge); `store/check.mjs`, which reads the built listings, and `tn` is not
visible yet.

## 2. Hard choices, for the reviewer

- **Password** is "phasewete". The glossary has no term; `tr-tn-g1` has "phasewete", `tr-tn-g2` "khunololamoraba".
- **Download** is "laisolola", **reload** "laisa gape", **paste** "kgomaretsa" (as g1), **tap** "tobetsa" (as g1).
- **Accept the Terms** is "dumela", as the glossary's note on "accept" says.
- **Session moved** is "sutisitse", then a second sentence with the new time.
- **An older version of the app**: the question is a condition, "Fa o dirisa phetolelo ya kgale ya app, …", which carries
  "instead".
- **Private testing** is "tested by chosen people" ("e lekwa ke ba ba tlhophilweng").
- **Coded id** (`whatsChanged.point2`) is "nomoro ya khoutu e e supang founo", a code number that identifies the phone.
- **Gross negligence** is "botlhokatlhokomelo jo bogolo", **careless** "botlhaswa".
- **R1,000** keeps the comma of the binding English.
- **Health questions**: high blood pressure "kgatelelo e e kwa godimo ya madi", dizzy "sedidi", epilepsy "mototwane",
  long-term "jwa lobaka lo loleele", active "go tshikinya mmele" (wider than exercising), given birth "belegile ngwana".
- **Intimate image** is "a private picture of the body"; the word for a sexual picture alone would be too narrow.
- **Banned substances** is "melemo le diokobatsi tse di iletsweng" (medicines and drugs); **dangerous substance** "selo se
  se kotsi mmeleng", so that supplements count.
- **Circuit** is "modikologo", also used for the round. **Lean and Fit** is "Mmele o o tiileng" (a firm body).
- **Mobility, Bodybuilding, HIIT, Spam** stay English. **Exercises**: the 44 names of `same` stay; six are in words.
- **"Update"** in the update notes is the button of Google Play and Android, which have no Setswana as far as known.

## 3. Warnings left, 111

- **same-as-english, 3**: `content.templates.reps.seconds`, `.minutes`, `.meters`. "s", "min" and "m" are what the
  language's format data shows.
- **glossary, 26**: the English word has another sense or the form differs.
  - "glutes" in `exercises.gluteBridge`: a kept name.
  - "exercise" in `health.joints`, `health.supervised`, `short.accept.important1`, `.important2`, `.check.health`: being
    active is "go itshidila", as the glossary's note says.
  - "accept" in `chrome.gate.importantTitle` and the four `chrome.notes.accepted*`: "dumela".
  - "plan", "leave", "paused" in `templates.firstSession.summary`, `foundations.note.workouts`,
    `glutesAndLegs.note.hipThrust`, and "leave", "join" in the two store descriptions: everyday verbs.
  - "video call" in both `microphone` texts: the plural "megala … ya bidio" is split by "ya lentswe le".
  - "train with" in the two calendar events: "Katiso le", a noun on an event.
  - "personal trainer" in the client's store texts: "mokatisi wa gago wa sebele", the note's own form.
  - "invite", "Home", "Needs you" in `site.invite` and the coach's store text: they come from `{@…}` references, and should
    go once the other groups' labels are merged.
- **length, 82**: all of class `body`, which wraps. Setswana writes its concords as separate words, and short
  English sentences give small budgets. Shorter wording would drop meaning or, in the pushes, the word "katiso". The
  furthest over are the short pushes, `gate.ticked` and `community.rule1`. The keys:

  `content.health.medicine`, `content.health.supervised`, `content.templates.coreAndConditioning.note.rowingMachine`,
  `content.templates.coreAndConditioning.summary`, `content.templates.firstSession.note.workout`,
  `content.templates.firstSession.summary`, `content.templates.foundations.note.romanianDeadlift`,
  `content.templates.foundations.note.workouts`, `content.templates.foundations.summary`,
  `content.templates.fullBodyExpress.summary`, `content.templates.glutesAndLegs.note.hipThrust`,
  `content.templates.glutesAndLegs.summary`, `content.templates.homeStrength.note.benchDip`,
  `content.templates.homeStrength.note.bulgarianSplitSquat`,
  `content.templates.homeStrength.note.seatedDumbbellShoulderPress`, `content.templates.leanAndFit.note.cardio`,
  `content.templates.leanAndFit.note.circuits`, `content.templates.leanAndFit.note.pushUp`,
  `content.templates.leanAndFit.summary`, `content.templates.strengthBase.note.heavy`,
  `content.templates.strengthBase.summary`, `content.templates.upperLower.summary`,
  `legal.chrome.gate.acceptLabelQuoting`, `legal.chrome.gate.stuck`, `legal.chrome.gate.ticked`,
  `legal.chrome.short.shownInEnglish`, `legal.chrome.version`, `legal.short.accept.check.age`,
  `legal.short.accept.check.health`, `legal.short.accept.declineNote`, `legal.short.accept.important1`,
  `legal.short.accept.important2`, `legal.short.accept.important3`, `legal.short.accept.important4`,
  `legal.short.accept.important5`, `legal.short.community.rule1`, `legal.short.community.rule2`,
  `legal.short.community.rule3`, `legal.short.community.rule4`, `legal.short.community.rule5`,
  `legal.short.community.rule6`, `legal.short.community.rule8`, `legal.short.subscription.cancel`,
  `legal.short.whatsChanged.point2`, `legal.short.whatsChanged.point4`, `server.email.signIn.codeIntro`,
  `server.push.booked.named`, `server.push.booked.noName`, `server.push.bookingApproved.named`,
  `server.push.bookingApproved.noName`, `server.push.bookingDeclined.named`, `server.push.bookingDeclined.noName`,
  `server.push.call.incomingVoice`, `server.push.call.missedVideo`, `server.push.call.missedVoice`,
  `server.push.cancelled.named`, `server.push.cancelled.noName`, `server.push.chat.newMessage`,
  `server.push.chat.newMessages`, `server.push.chat.voice`, `server.push.checkIn.named`,
  `server.push.checkIn.noName`, `server.push.health.changed.named`, `server.push.health.changed.noName`,
  `server.push.health.filled.named`, `server.push.health.filled.noName`, `server.push.health.removed.named`,
  `server.push.health.removed.noName`, `server.push.pack.named`, `server.push.pack.noName`, `server.push.plan.named`,
  `server.push.series.moved.named`, `server.push.series.moved.noName`, `server.push.series.new.named`,
  `server.push.series.new.noName`, `server.push.session.moved.named`, `server.push.session.moved.noName`,
  `server.push.sessions.cancelled.named`, `server.push.sessions.cancelled.noName`,
  `server.push.sessions.changed.named`, `server.push.sessions.changed.noName`, `site.invite.quiet`

## 4. For the conductor

1. **Glossary.** Add "password" (choose "phasewete" or "khunololamoraba"; g1 and g2 differ), "download", "tap", "paste",
   "version" and "browser" for `tn`, and "s", "min", "m" to `same`.
2. **Report file.** Rule 12 says translation packages write no report; the launcher's brief asked for this one.
3. **`groups.json`** says 434 messages for g6; its files hold 471 keys.
