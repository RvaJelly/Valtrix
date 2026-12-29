# tr-af-g6: Afrikaans, group g6

Branch `worldwide-tr-af-g6`, base e29db85. Handover commit: 6298764ec8b33638275bdf2fd7d799f62335d544.

## What changed

- 13 new files under `i18n/tr/af/` (`server/{calendar,email,push}`, `content/{exercises,health,reportReasons,specialties,templates}`,
  `legal/{chrome,short}`, `native/permissions`, `store/{listing,whatsNew}`), 444 messages, all `by: "mt"`.
- `site/invite.json` (23 messages, `by: "review"` from Train 1) was reread against the English, glossary and style
  guide and left as it is.
- The four `translate: false` messages of the group have no translation, as the check expects.
- No English change; nothing outside the package's files.

## Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale af --group 6` | pass: 467 translated, 0 missing, 0 stale, 0 broken, 0 errors, 33 warnings | 4 s |

## Hard choices

- Health questions: "long-term" is "chroniese" (what South African clinics and pharmacies say); "tightness" in the chest
  is "beklemming", because "styfheid" is what a muscle has; "bone" is "beendere", because "been" is also a leg.
- Legal: "careless" is "onversigtig", so that "nalatig" stands only in "growwe nalatigheid", the legal term the
  English also sets apart. "R1,000" is written "R1 000" with a no-break space. "Abusive users" is "gebruikers
  wat ander mishandel"; "zero tolerance" is "ons duld geen".
- Exercises: Afrikaans where the parts have words (Opstoot, Optrek, Beendruk, Boudbrug); English kept as the core for
  fly, crossover, crunch, face pull, lunge, split squat, dead bug, thruster and burpee. "Farmer's Carry" is described,
  "Stap met handgewigte", because no settled name was known to the translator. "Lat-aftrek", "Trisepsafstoot",
  "Sywaartse armlig" and "Staande kuitlig" need a trainer's eye.
- "Client left" is "Kliënt het opgehou": "verlaat" reads as being abandoned.
- "Updated" is "opgedateer" throughout, and the Update button of Google Play and Android is quoted as "Dateer op", from
  memory; it could not be compared with a phone here.
- "with a pair of dumbbells" is "met twee handgewigte": "'n paar" also means "a few".
- Push lines to a client about a new session keep "vir jou 'n sessie … bespreek": the shorter "het jou bespreek" reads
  as booking the person.

## Warnings left (33) for the fixer

- Glossary, a reference or quoted label hides the term (7): `site.invite.iosNote` (3) and `openNote` (2);
  `store.listing.coach.play.fullDescription` for "Requests" and "Needs you".
- Glossary, the English word has another sense (8): `foundations.note.workouts` ("leave" reps), `hipThrust` ("pause"),
  `homeStrength.name`, `.summary` and `.workout.a` to `.c` (training at home is "by die huis"),
  `legal.short.accept.declineNote` ("leave" the app).
- Glossary, the separable verb is split, as the style guide asks (3): `server.email.signIn.older`, `.olderText`
  ("Meld dan hier aan"), `store.listing.client.play.fullDescription` ("teken jou gewig … aan").
- Glossary, the style guide's own wording (2): `server.push.invite.named` and `.noName` ("genooi om kliënt te word").
- Length (9): `coreAndConditioning.summary`; `legal.chrome.doc.health`, `doc.read.health`, `reader.back.health` (the
  glossary's name of the Notice); `gate.healthHint`; `server.push.booked.named`, `cancelled.named`, `session.new.named`
  and `.noName`. All but `doc.health` are wrapping body text.
- Long word (1): `legal.chrome.doc.health`, "veiligheidskennisgewing". It is a header: look at it on the screenshots.
- Same as English (3): `reps.seconds`, `reps.minutes`, `reps.meters` (s, min and m are the Afrikaans symbols too).

## For the conductor

- Glossary: "Health and Safety Notice" is too long for a header in Afrikaans ("Gesondheids- en veiligheidskennisgewing");
  a shorter name would have to change everywhere at once. `same` could take "s", "min" and "m".
- Glossary: no entry for the rest timer (here "rustydhouer"), "Update"/"updated" (here "opdateer") or the Verified badge
  (here "“Geverifieer”-kenteken"); the other Afrikaans groups should use one word for each.
- PLAN.md rule 12 says translation packages write no report; this one exists because the launcher's brief asks for it.
- The brief counts 434 messages in g6; the check counts 467 (444 new and the 23 of the invite page).
