# gl-a-2. Glossary and style guide, `nso`, `tn`, `st`, `af`, `ve`: report

- **Package.** gl-a-2 (PLAN.md "#### gl-a-2.", Train 5, step 1 of wave A).
- **Branch.** `worldwide-gl-a-2`, from 6f57f41.
- **Handover commit.** `126bcfd9cdb168c7080aeaba4a850143b9aecb64`, after the review (section 6). The first handover was
  `079c0700026c22c1dfdf4f61e753c0862724cc15`.
- **Files.** Ten new files, nothing else: `i18n/glossary/<l>.json` and `i18n/style/<l>.md` for the five languages. No
  English change.

## 1. What changed

| Language | Terms | With `forms` | With a `note` | `same` | `quotes` |
|---|---|---|---|---|---|
| `nso` | 164 | 160 | 113 | 64 | “ ” |
| `tn` | 164 | 161 | 117 | 64 | “ ” |
| `st` | 164 | 161 | 119 | 64 | “ ” |
| `af` | 164 | 156 | 105 | 14 | “ ” |
| `ve` | 164 | 160 | 116 | 64 | “ ” |

Each style guide has the nine headings of M5b, in that order and wording.

**How sure this is.** The terms come from the author's own knowledge of the languages, by model. No native speaker and
no dictionary or term bank was consulted (the sandbox reaches only npm and GitHub). Afrikaans is the surest; Tshivenḓa is
the least sure. Section 2 marks with **(check)** the terms a native checker should see first.

## 2. Hard choices

### The three Sotho-Tswana languages

- **Session, workout, exercise.** The everyday words overlap, so three were set apart, with the same pattern in each:

  | | `nso` | `tn` | `st` |
  |---|---|---|---|
  | session (a training with the trainer) | katišo | katiso | kwetliso |
  | workout (also exercise in general) | boitšhidullo | boitshidilo | boikwetliso |
  | exercise (one movement in the list) | tlwaetšo | tlwaetso | tlwaetso |

  "Tlwaetšo/tlwaetso" is the exercise of a school book. It is natural in `nso` and less usual for the body in `tn` and
  `st`, but the usual words there ("ikatiso", "boikwetliso") are too close to the session or are the workout. **(check)**
- **Train with** is "to be trained by" ("katišwa ke", "katisiwa ke", "kwetliswa ke"): "with" would mean exercising side by
  side.
- **Check-in** has no word: "pego ya beke" (`nso`, `tn`), "tlaleho ya beke" (`st`), a weekly report. The verb for
  reporting a person has the same root, so the notes avoid that noun for it. **(check)**
- **Subscription** has no settled word, and the natural one is taken by bookings: "tefo/tuelo ya kgwedi", the monthly
  payment. It holds as long as the price is by the month. **(check)**
- **Active client** is "current client": the word for active means sporty or working.
- **Community Rules** is "members' rules": "setšhaba" reads as the nation.
- **Ghost mode** is "hidden mode", as its definition allows: a ghost is not playful here.
- **Rep** is "times" ("makga", "makgetlo"): short, everyday, and apart from repeat bookings.
- **Carbs** stays English: the everyday word is starch, which leaves out sugar. **(check)**
- **Glutes** is the plain body word on a chip and "the muscles of …" in a sentence. **(check)** for tone, above all `st`
  "marao".
- **Accepted and received (money)** are one verb, as in speech; the place on screen tells them apart.
- **Food and meal** are both "dijo"; `forms` holds "times of eating" for the heading.

Where the three differ on purpose (each is in a `note`):

| Term | `nso` | `tn` | `st` | Why |
|---|---|---|---|---|
| client | modirelwa | modirelwa | tlelaente | `st` has a loan in everyday use; it is class 9, so its concords differ |
| Voltrix member | leloko | leloko | setho | "leloko" is family in Sesotho |
| invite | taletšo | taletso | memo | each language's own verb |
| price | theko | tlhwatlhwa | theko | "theko" is buying in Setswana |
| paid | lefilwe | duetswe | lefilwe | each language's own verb |
| updates | ditaba | dikgang | ditaba | the word for news |
| notification | tsebišo | kitsiso | tsebiso | from each verb "to know" |
| template | mohlala | sekao | mohlala | the word for a model |
| suspended | fegilwe | kgaotswe | fanyehilwe | no one word is official in all three; `tn` **(check)** |
| rest | boikhutšo | boikhutso | phomolo | "kgutso" is silence in Sesotho |
| target | thagete | thagete | sepheo | `st` has a word that does not clash with "goal" |
| privacy | bosephiri | bosephiri | lekunutu | "sephiri" is a secret in Sesotho |

### `af`

- **Workout**: "oefenroetine", "roetine" on tabs and buttons. "Oefensessie" would mix with "sessie", "oefening" is one
  exercise, "oefenprogram" is a program.
- **Check-in**: "weeklikse terugblik" (a look back). "Inklok" and "aanmeld" mean arriving and signing in. **(check)**
- **Sign in, log, sign up**: "meld aan", "teken aan", "registreer", so that no two share a verb; so "subscription" is
  "subskripsie", not "intekening", and "report" is "rapporteer", not "aanmeld".
- **No-show**: "nie opgedaag nie" in sentences, "Afwesig" on a chip, for room.
- **Block time**: "blok tyd uit", kept from "blokkeer" (a person). **Paused**: "gepouseer", kept from "opgeskort".
- **Specialty**: "spesialisgebied", since "spesialiteit" is also a dish.
- **Squat, deadlift, kettlebell** stay as gyms say them; the other equipment has Afrikaans words.
- The site's seed (`i18n/tr/af/site/invite.json`) already used "afrigter", "uitnodigingskode", "koppel" and "registreer";
  the glossary keeps them.

### `ve`

- **You** is "inwi/ni", between the familiar "iwe" (rude to an unknown adult) and the honorific "vha" of official letters.
  This is the reading of decision 15 for Tshivenḓa. **(check)**
- **Trainer**: "mupfumbudzi"; "mugudisi" is a teacher. **Client**: "khasiṱama", a customer in general,
  in class 1/2 with the concords of a person. **(check)**
- **Session**: "mutangano" (a meeting), because "vhupfumbudzi" (training) has no plural.
- **Workout and exercise**: "nyonyoloso" and "ndowendowe", the same split as in the Sotho-Tswana languages. **(check)**
- **Booking**: "mubhuko", made from the loan verb "bhuka". **(check)**
- **Invite**: "thambo", from "ramba", is spelled like the word for a rope, so sentences prefer the verb and the code is
  "khoudu ya u ramba". **(check)**
- **Bank transfer** has no settled noun: the verb "u rumela nga bannga".
- **Suspended**: "iledzwa" (barred). **(check)** **Ghost mode**: "tshiimo tsha u dzumbama", a state of hiding.
- **Decline**, **ghost mode**, **community rules**, **carbs**, **subscription**: as in the Sotho-Tswana languages.

## 3. The `same` lists

`nso`, `tn`, `st` and `ve` have one list of 64:

- "OK", "app": used as they are in all four languages.
- "barbell(s)", "dumbbell(s)", "kettlebell(s)", "cable", "squat(s)", "deadlift(s)", "cardio": gym words with no settled
  form; trainers say them in English.
- "carbs", "barcode": no settled short word; labels, shops and phones use English.
- "reel(s)", "likes": what social apps show, which are not translated into these languages.
- "1RM": the abbreviation lifters use.
- 44 names from `content.exercises` ("Goblet Squat", "Lat Pulldown"): gyms name these exercises in English, and the
  catalogue's note asks for the name trainers use. Six are left out because everyday words exist: Chest Press Machine,
  Plank, Rowing Machine, Stationary Bike, Jump Rope, Treadmill Run.

`af` has 14: "OK" (in "dokter se OK"), "app", "kettlebell(s)", "squat(s)", "deadlift(s)", "reel(s)", "likes", "1RM" for the
same reasons, and "Goblet Squat" and "Hip Thrust", which have no Afrikaans name.

## 4. Checks

UTC, 28 December 2026, on the files of the handover commit (its message alone was completed after the checks).

| Check | Command | Result | Time |
|---|---|---|---|
| Each glossary | `node i18n/tools/check.mjs --glossary <l>` for `nso`, `tn`, `st`, `af`, `ve` | pass: 0 errors, 0 warnings each (it also refuses a key that appears twice) | 13:15 |
| The same with M5b's tools | the same command in a scratch copy of `origin/worldwide-m5b` at e58c772, not merged yet | pass: 0 errors, 0 warnings each | 13:15 |
| Style guides | a scratch script (not committed): the nine `##` headings, in order, each with text | pass for the five | 13:15 |
| Catalogues, locked | `node i18n/tools/check.mjs` | pass: 4,463 messages, 0 errors, 0 warnings | 13:15 |
| Afrikaans seed | `node i18n/tools/check.mjs --locale af` | pass: 0 errors, the 5 warnings of section 5, item 4 | 13:15 |
| English untouched | `node i18n/tools/provenance.mjs --base 6f57f41 --files "i18n/en/*/*.json"` | pass: 0 added or changed texts | 13:15 |
| Gate, step 1 only | `node scripts/worldwide-gate.mjs --only 1 --strict --workers 2` | pass: 10 checks | 13:16, 3 min 01 s |

The gate ran with the main checkout's `node_modules` linked in. Not run: steps 2 to 5 of the gate. The "Trains 5 to 8"
rules have a package run its row's checks and the conductor the whole gate after the merge; no code, catalogue or
screen changed here.

## 5. For the conductor

1. **Native check.** The terms marked **(check)** should go to a checker before step 2 if one can be found, or at the top
   of KIT-A's kits: they stand in many messages.
2. **CLDR data of `nso`, `tn`, `st`** (`i18n/data/cldr/`), which translations cannot mend, as `gaps` does not list it:
   lists with "or" show the English word ("{0} or {1}"); relative times read "+5 min" and "-3 h"; a month and year put the
   year first ("2026 Oktobore"); `tn` and `st` narrow weekdays are the English letters. The style guides ask for sentences
   that read well in either order. Adding these paths to `gaps`, or patterns of our own, would mend them.
3. **Warnings to expect.** An exercise name kept in English that holds "Glute" (Glute Bridge) gives a `glossary` warning; the
   fixer records the reason. So do the broad words FZ-g named ("set", "book", "cancel").
4. **`af` site seed.** `check.mjs --locale af` now gives five `glossary` warnings on `site.invite.iosNote` and `openNote`,
   0 errors: the words come from `{@…}` references to labels not translated yet, and should go once group files land.
5. **Long tab.** `nso` "Dipoledišano" (Chats) is 12 letters, over the tab's 10: a `long-word` warning for the reviewer.

## 6. Review fixes

All four findings held and are fixed. They were judged from the author's own knowledge of the languages, like the terms.

1. **Blocking, `ve` client.** "Khasiṱama" is class 1/2. The `client` note states the singular, the plural and the subject
   and possessive concords; "mukhasiṱama" is dropped; `activeClient` has "khasiṱama wa zwino" and "wa zwino". The style
   guide has a bullet on "khasiṱama" and "mupfumbudzi" in the unnamed branch.
2. **`ve` apostrophe.** The guide now says ṅ ("ṅwana"), never n’; an English name keeps its own apostrophe.
3. **`ve` no-show heading.** The note gives "Vha songo ḓaho", a form the entry already lists, so the check accepts it.
4. **One word per term.** `ve` `comment` is "vhupfiwa" for one and many, without "mahumbulwa". `af` `goal` is
   "doelwit/doelwitte", without "doel". Each has a note.
