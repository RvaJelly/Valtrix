# Xitsonga (`ts`): style guide

For the translators, reviewers and fixers of `i18n/tr/ts/`. The words are in `i18n/glossary/ts.json`; this file says how
to build sentences with them. Examples in braces are message arguments.

## You

- One person, friendly: singular “wena”, concord **u**, object **ku**, possessive **wa wena, ya wena, ta wena**: “U nga bukha”, “Hi ta
  ku tivisa”, “tisexini ta wena”.
- Xitsonga often says “n’wina” and “mi” to one person out of respect. Voltrix does not: friendly singular everywhere, legal and
  health texts too. “Mi” is right only for two or more people: “Mi hlangene” (you and your trainer).
- “Wena” as a subject is seldom needed; “u” carries it. Keep it for contrast: “Wena na {name}”.
- Voltrix speaks as “hina” (hi): “Hi ku rhumerile khodi”.

## Buttons and sentences without a gendered you

- Xitsonga has no grammatical gender: “u”, “yena”, “wa yena” are he, she and they. Nothing has to be avoided in the verb.
- Do not bring gender in with a word: no “nkulukumba”, “manana”, “tatana”, “buti”, “sesi”.
- Buttons are the singular imperative, without “ndzi kombela” or the plural “-ani” (“Rhumelani”):

| English | Xitsonga |
|---|---|
| Save | Hlayisa |
| Add client | Engetela khasimende |
| Edit | Lulamisa |
| Send request | Rhumela xikombelo |
| Choose | Hlawula |
| Close | Pfala |
| Back | Endzhaku |
| Try again | Ringeta nakambe |
| Delete, Remove | Sula, Susa |

- Titles are nouns or infinitives (“Tisexini”, “Ku bukha eka inthanete”), not orders.
- Status texts agree with the noun they stand for: xikombelo **xi** (“Xi amukeriwile”), sexini and phakeji **yi** (“Yi
  bukhiwile”), khasimende **ri** (“Ri wisile”), a trainer **u** (“U kamberiwile”); **swi** where no noun is meant (“Swi hakeriwile”). A chip
  of ten letters may leave the concord out, as the glossary shows (“Bukhiwile”, “Khanseriwe”).

## A named person as the subject

- The verb shows no gender and a name takes no prefix, so the name is the plain subject, followed by **u** as a word of its own:
  “{name} u bukhile sexini.”, “{name} u amukerile xikombelo xa wena.”
- “Your trainer” is “muleteri wa wena”: “Muleteri wa wena u khanserile sexini.”
- “They”, “their”, “them” for one person are singular: “wa yena”, “n’wi”: “Loko {name} a pfumela, u ta vona…”. Not the respectful
  plural “va”.
- Speaking to the person: “Avuxeni, {name}” in the morning; “Xewani, {name}” at any time.

## Names that need an affix, a case ending or a possessive

None does: Xitsonga writes these words apart, so a name always stands alone with a space on both sides. Never a hyphen and
never the locative “-eni” on a name.

| Use | Form | Example |
|---|---|---|
| subject, object | {name} | Rhamba {name} |
| with, and | na {name} | U hlangene na {name} |
| to, from | eka {name} | Hungu leri humaka eka {name} |
| by, about | hi {name} | U leteriwa hi {name} |
| of, ’s | the class concord | below |

Possessive, by the class of the thing owned: **wa** classes 1 and 3; **va** 2; **ya** 4, 6 and 9; **ra** 5; **xa** 7;
**swa** 8; **ta** 10; **bya** 14; **ka** 15 (the infinitive nouns “ku jima” and “ku bukha”).

- {first}’s pack: “phakeji ya {first}”; plan: “pulani ya {first}”; price: “nxavo wa {first}”
- sessions: “tisexini ta {first}”; program: “nongonoko wa {first}”; photos: “swifaniso swa {first}”
- request: “xikombelo xa {first}”; clients: “makhasimende ya {first}”
- workouts: “ku jima ka {first}”; booking: “ku bukha ka {first}”; trainers: “valeteri va {first}”

The name of a thing (a program, a workout, an exercise, a pack) reads better after its kind, or in quotes: “nongonoko
“{program}””, “Susa “{name}””. Brand names take no prefix: “Voltrix”, “eka Voltrix”, “ya WhatsApp”.

## Month and year in a sentence

- Use `monthYear`, never `monthYearGenitive`: the month has no other form. Before it stands **hi**, a word of its own:
  “Khasimende ku sukela hi {since, date, monthYear}” (“hi Nhlangula 2026”).
- `dayMonth`, `dayMonthShort` and `dayMonthYear` start with the day: “hi ti {ends, date, dayMonth}” (“hi ti 9 Nhlangula”).
- `medium`, `long`, `full`, `weekday` and `weekdayDayMonth` start with a weekday and take “hi”: “{name} u bukhile sexini hi {when,
  date, medium}, hi {when, time, short}.”
- Times: “hi {when, time, short}”.
- Weekdays chosen by `select`: hi Musumbhunuku, hi Ravumbirhi, hi Ravunharhu, hi Ravumune, hi Ravuntlhanu, hi Mugqivela, hi
  Sonta. “Every Friday”: “Vhiki na vhiki hi Ravuntlhanu” (every week on Friday). One sentence serves all
  seven days this way; “yin’wana na yin’wana” would have to agree with each day’s name.

## Capitals in titles and buttons

- Sentence case: only the first letter is a capital: “Matimu ya ku jima”, “Engetela khasimende”.
- The four document titles have capitals on each main word and small letters on the linking words: “Swipimelo swa Vukorhokeri”,
  “Pholisi ya Xihundla”, “Milawu ya Vaaki”, “Xitiviso xa Rihanyo na Vuhlayiseki”.
- Months, weekdays and languages have a capital: “Nhlangula”, “Ravuntlhanu”, “Xitsonga”, “Xinghezi”.
- Never write a word in capitals; the app does that where its design asks for it.
- The exception is a store listing (`store.listing.*`): its section headings keep their capitals, as the message’s
  note asks.

## Quotation marks and punctuation

- Quotes “ ” (the glossary’s `quotes`), inside them ‘ ’. Never straight marks.
- The apostrophe of **n’w** and **kan’we** is the curly ’: “n’wina”, “n’wi”, “N’wendzamhala”.
- The final mark follows the English: a full stop where it has one, none on titles, buttons and chips.
- No space before : ; ? or !. One space after. Keep “·”, “…” and the no-break spaces of the English.
- Concords and linking words are written apart: “ya ku jima”, “u bukhile”, “ku hlangana”. A hyphen only joins “ti-” to a word in
  English spelling: “ti-reel”. A dash (–) is for ranges only.
- The “›” in a path of pages is an arrow, not a quotation mark: keep it as it is.

## Loanwords

1. The everyday Xitsonga word first: muleteri, xirhambo, ntiko, matimu.
2. Then the loan people say, in Xitsonga spelling: sexini (x is the English sh), phakeji, khalendara, bukha, joyina.
3. Gym and social-app words that are heard in English keep the English spelling, small letters, with no prefix in the singular and
   “ti-” in the plural: squat, reel, ti-reel, cardio. They are in the glossary’s `same`; add no others.
4. No academic coinage where people would stop to think. Letters as in Xitsonga of South Africa: “rh”, “hl”, “nh”, “tlh”, “dy”; not the
   Changana spelling of Mozambique.

- Exercise names (`content.exercises`) that gyms say in English stay whole and unchanged: “Barbell Bench Press”. Those that
  describe plainly are translated: Treadmill Run “Ku tsutsuma eka treadmill”, Jump Rope “Ku tlula ngoti”.
- Units stay kg, g, ml, cm, km, kcal.
- “Ku jima” is this app’s word for a workout, “ntiololo” for one exercise in it: do not mix them.
- “App” is one of the words of rule 3: “app”, “ti-app”, “eka app”. “Voltrix” may stand for “the app”.
- Words that stand in few messages and have no glossary entry: another device “xitirhisiwa”, to bully “ku xanisa”, to
  harass “ku karhata”, self-harm “ku tivavisa”, the rest timer “xikhomankarhi xo wisa”. g5 wrote “foni” for the other
  device; g1 “nkarhi wo wisa” for the timer, which is the rest itself.

## Tone

- Plain, short, warm: a good trainer talking, not an office. “A wu si va na makhasimende.”
- Say what to do next. Do not blame: “A swi kotekanga ku layicha tisexini.” (impersonal), not “U tsandzekile”.
- No slang, no exclamation mark the English does not have.
- Money and health stay neutral: “u kolota R300”.
- Sentences grow, because the small words stand apart: on a button drop what the screen already says (“Rhumela”, not “Rhumela
  hungu ra wena sweswi”).
- Counts: the noun first, then its concord and the number: “tisexini ta #”, “masiku ya #”, “swikombelo swa #”; one: “sexini ya #”,
  “siku ra #”, “xikombelo xa #”.
- Always the same words: “Ku na leswi nga fambangiki kahle.” (Something went wrong.), “Kambela vuhlanganisi bya wena u tlhela u
  ringeta.” (Check your connection and try again.), “Leswi swi nge tlheriseriwi endzhaku.” (This can’t be undone.)
- A count used as a label puts the word first, so nothing has to agree: “Endliwile: 6”.
- Where “A swi kotekanga ku layicha …” is too long, let the thing be the subject: “Tisexini a ti layichekangi.”
