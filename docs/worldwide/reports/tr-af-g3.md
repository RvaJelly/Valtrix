# tr-af-g3. Afrikaans (`af`), group g3: report

- **Package.** tr-af-g3 (PLAN.md "Trains 5 to 8", step 2; Train 5, wave A).
- **Branch.** `worldwide-tr-af-g3`, from e29db85.
- **Handover commit.** `d43c792156bf61c0bb548d2d87ef094284496b79`
- **Files.** Four new files, nothing else: `i18n/tr/af/coach/money.json` (187 messages), `nutrition.json` (60),
  `programs.json` (300) and `records.json` (362), all `by: "mt"`. No English change, no other file.

909 messages are translated. `i18n/groups.json` gives the group 737; the four files hold 910 keys, and the one left out
is `coach.records.voltrix`, `translate: false`.

No native speaker, dictionary or corpus was consulted: the translation is by model alone, from the glossary, the style
guide and the notes. No screen was looked at (step 5 does that).

## 1. Checks

| Check | Command | Result | Time (UTC, 29 December 2026) |
|---|---|---|---|
| The group | `node i18n/tools/check.mjs --locale af --group 3` | pass: 909 translated, 0 missing, 0 stale, 0 broken; 0 errors, 21 warnings (section 3) | 05:06, about 4 s |

The first full draft had 46 warnings; 25 were cleared by rewording.

## 2. Hard choices

- **Pack of sessions.** A session goes "op" a pack ("Sit op {first} se pakket"), the same picture as the English.
  "Trek van die pakket af" (deduct) is also natural; the reviewer may prefer it.
- **Done sessions.** "Klaar" cannot stand before a noun, so "done sessions" is "sessies wat klaar is" or, where space is
  short, "afgehandelde sessies" (a form in the glossary).
- **No-show counts** are "# afwesig" in short lines and "# afwesigheid / afwesighede" where screen readers say them.
- **On {n} clients** (a program) is only "{n} kliënte" beside the days a week: "op 2 kliënte" does not work.
- **"Last check-in"** under a number is "Terugblik" alone: "Laaste terugblik" is 16 characters and the limit is 14. The
  value above it ("Gister", "3 dae") says when.
- **"No flags"** on the health form is "Geen rooi vlae". "Geen vlae" means nothing to most readers, and "alles in orde"
  would promise more than the form says.
- **"Check a food"** is "Soek kos op" (look up food), which is what the screen does.
- **"{first} left"** is "{first} het weggegaan" and, with a day, "{first} is sedert {day} weg". The glossary's "verlaat"
  without an object reads as a break-up.
- **"They" for one client** is "jou kliënt", "die kliënt" or the first name again, by the style guide.
- **Number ranges** take the en dash also in the `hyphen` branch ("6–8"), the mark Afrikaans writes between numbers.
- **Photo poses** are "Voorkant", "Sykant" and "Rugkant"; "agterkant" also means the buttocks.
- **"Undo"** is the button "Ontdoen"; sentences say "ongedaan maak".
- **Quotation marks** were added around four quoted labels in the middle of a sentence ("Verdien", "Ontvang", "Wie skuld
  jou", "Geargiveer"), which read as verbs without them. English has none there.
- **Nutrition field** "Carbs (g)" is "Koolhidrate (g)": it passes the length check, but three fields share a row, so the
  screenshot review should look at it.

## 3. Warnings left (21)

- **False alarms of the term check, a separable verb or a `{@key}` reference (12).** "Vee … uit" split around its object:
  `programs.program.delete.title`, `program.deleteProgram`, `tab.deleteWorkout.title`, `workout.delete.title`,
  `workout.deleteWorkout`. The term comes from a referenced label not translated yet: `money.earnings.setPrice.body`,
  `money.prices.fillFailed`, `nutrition.check.credit`, `records.archive.message`, `records.invite.sentAccount`. The English
  words are not the term: `money.client.noPacks` ("paid up front"), `money.prices.footnote` ("sets the code").
- **The glossary's own choice (2).** `programs.tab.filter.home` ("By die huis") and `records.log.title`
  ("Oefengeskiedenis").
- **Meaning (2).** `records.log.best.done` and `log.bestSpoken`: "3 keer gedoen"; "klaar" does not fit.
- **Length (5).** `money.pack.notPaid` ("Nie betaal nie", the glossary's term), `records.invite.sent` ("Uitnodiging
  gestuur"), `records.healthForm.emptyTitle`, `records.plan.empty.title` and `records.pausedNoBooking`: the full
  negative or the glossary's word needs the room; each is over by 0.3 to 1.8 width units.

## 4. For the conductor

1. **Glossary.** Useful additions, used here throughout: currency "geldeenheid", undo "ontdoen / ongedaan maak", edit
   "wysig", refresh "verfris", duplicate "dupliseer", page "bladsy", level names "Beginner / Intermediêr / Gevorderd".
2. **The check-in's answers** (`coach.records.checkIn.*`) must read the same in the client's form (another group):
   Moeilik, Nie goed nie, Oukei, Goed, Uitstekend; Baie laag, Laag, Oukei, Hoog, Baie hoog; Baie sleg, Sleg, Oukei,
   Goed, Uitstekend; Baie laag, Laag, Matig, Hoog, Baie hoog. `build.mjs --memory` fills missing messages only, so the
   step 3 reviewers should compare the two.
3. **A button quoted in plain words.** `coach.money.prices.ownHint` names the button More without a reference: "onder
   Meer". The group that holds that button should call it "Meer".
4. **Commit trailers.** The first two commits carry the co-author line the brief gave (Claude Fable 5.1). The session
   ran on Claude Opus 5.6, so the later commits name that model; pushed history was not rewritten.
