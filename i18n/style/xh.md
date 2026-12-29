# isiXhosa (`xh`): style guide

For the translators, reviewers and fixers of `i18n/tr/xh/`. The words are in `i18n/glossary/xh.json`; this file says how
to build sentences with them. Examples in braces are message arguments.

## You

- One person, friendly: singular “wena”, concord **u-**, object **-ku-**, possessive **-kho**: “Ungabhukisha”, “Siza kukwazisa”,
  “iiseshoni zakho”.
- Never the respectful plural (“nina”, “ni-”, “-nu”) for one reader, even in legal and health texts. “Ni-” is right only
  for two or more people: “Niqhagamshelene” (you and your trainer).
- “Wena” itself is seldom needed; the concord carries it. Keep it for contrast: “Wena no-{name}”.
- Voltrix speaks as “thina” (si-): “Sikuthumelele ikhowudi”.

## Buttons and sentences without a gendered you

- isiXhosa has no grammatical gender: “u-”, “-khe”, “yena” are he, she and they. Nothing has to be avoided in the verb.
- Do not bring gender in with a word: no “mnumzana”, “nkosikazi”, “bhuti”, “sisi”, “mama”, “tata”.
- Buttons are the singular imperative, without “nceda” or “uyacelwa”:

| English | isiXhosa |
|---|---|
| Save | Gcina |
| Add client | Yongeza iklayenti |
| Edit | Hlela |
| Send request | Thumela isicelo |
| Choose | Khetha |
| Close | Vala |
| Back | Emva |
| Try again | Zama kwakhona |
| Delete, Remove | Cima, Susa |

- Titles are nouns or infinitives (“Iiseshoni”, “Ukubhukisha kwi-intanethi”), not orders.
- Status chips agree with the noun they stand for: isicelo **si-** (“Samkelwe”, “Siphunyeziwe”), iseshoni **i-**
  (“Ibhukishwe”), iklayenti **i-** (“Inqumamile”), a trainer **u-** (“Uhloliwe”); **ku-** where no noun is meant (“Kwenziwe”).

## A named person as the subject

- The verb shows no gender, so the name can be the plain subject, with **u-** and a hyphen before it: “U-{name} ubhukishe
  iseshoni.”, “U-{name} wamkele isicelo sakho.” Capital U first in a sentence, small u inside it.
- “Your trainer” is “umqeqeshi wakho”; the verb keeps u-: “Umqeqeshi wakho ukhansele iseshoni.”
- “They”, “their”, “them” for one person are singular: “yakhe”, “-m-”: “Ukuba u-{name} uyamkela, uza kubona…”.
- A screen that has only the name, or a name before a colon, takes no prefix: “{name}”, “{name}: Inqumamile”.
- Speaking to the person, no prefix: “Molo, {name}”.
- In the past tense “you” and “he or she” are spelled the same (“uthumele”). Where a text gives no other sign, as in
  what a screen reader says of a chat bubble, begin with “Wena” or “Yena”: “Wena uthumele ifoto”.

## Names that need an affix, a case ending or a possessive

The prefix never touches the name: always a hyphen, whatever letter or script the name starts with (“u-Anna”, “u-Sipho”).

| Use | Form | Example |
|---|---|---|
| subject, object | u-{name} | Mema u-{name} |
| with | no-{name} | Uqhagamshelene no-{name} |
| to, from | ku-{name} | Umyalezo ovela ku-{name} |
| by | ngu-{name} | Uqeqeshwa ngu-{name} |
| about | ngo-{name} | Umbuzo ngo-{name} |
| of, ’s | ka-{name} | below |

Possessive, by the class of the thing owned: **ka-** after classes 1, 3, 4, 6 and 9; **baka-** 2; **lika-** 5;
**sika-** 7; **zika-** 8 and 10; **luka-** 11; **buka-** 14; **kuka-** 15 (the infinitive nouns “ukujima” and
“ukubhukisha”).

- {first}’s pack: “iphakheji ka-{first}”; plan: “iplani ka-{first}”; price: “ixabiso lika-{first}”
- sessions: “iiseshoni zika-{first}”; program: “inkqubo ka-{first}”; photos: “iifoto zika-{first}”
- request: “isicelo sika-{first}”; clients: “iiklayenti zika-{first}”
- workouts: “ukujima kuka-{first}”; booking: “ukubhukisha kuka-{first}”; trainers: “abaqeqeshi baka-{first}”

The name of a thing (a program, a workout, an exercise, a pack) is not a person: no u- and no ka-. Put the kind of thing
before it, or quote it: “inkqubo “{program}””, “Susa “{name}””. Brand names take class 9 with a hyphen: “i-Voltrix”,
“kwi-Voltrix”, “ye-WhatsApp”.

- An email address takes no prefix, since “nge-{email}” could be copied as part of it. Put a noun before the address:
  “kule imeyile: {email}”.

## Month and year in a sentence

- Use `monthYear`, never `monthYearGenitive`: isiXhosa needs no other form of the month. It comes without a prefix
  (“Okthobha 2026”), and every month takes **ngo-**: “Uyiklayenti ukususela ngo-{since, date, monthYear}”.
- `dayMonth`, `dayMonthShort` and `dayMonthYear` start with the month too: “ngo-{ends, date, dayMonth}” (“ngo-Okthobha 9”).
- `medium` starts with a month when the year is this one and with a weekday when it is not; `weekdayDayMonth` always
  starts with the month (“Okt 9, Hla”), unlike isiZulu’s; `long`, `full` and `weekday` hold a weekday without its
  prefix (“Lwesihlanu”): never put a prefix before any of them. Use a colon, a comma or a dot: “U-{name} ubhukishe
  iseshoni: {when, date, medium}, ngo-{when, time, short}.”
- Times: “ngo-{when, time, short}”.
- Weekdays chosen by `select`: ngoMvulo, ngoLwesibini, ngoLwesithathu, ngoLwesine, ngoLwesihlanu, ngoMgqibelo, ngeCawa.
  “Every Friday”: “rhoqo ngoLwesihlanu”.

## Capitals in titles and buttons

- Sentence case: only the first letter is a capital: “Imbali yokujima”, “Yongeza iklayenti”. It goes on the prefix, not the
  stem: “Iiseshoni”, not “IiSeshoni”.
- The four document titles have capitals on each main word: “Imiqathango Yenkonzo”, “Umgaqo-nkqubo Wabucala”, “Imigaqo
  Yoluntu”, “Isaziso Sezempilo Nokhuseleko”. With a prefix the stem keeps its capital: “kwiMiqathango Yenkonzo”.
- Inside a sentence: weekdays after a prefix “ngoLwesihlanu”; languages “isiXhosa”, “isiNgesi”.
- Never write a word in capitals; the app does that where its design asks for it.
- The exception is a store listing (`store.listing.*`): its section headings keep their capitals, as the message’s
  note asks.

## Quotation marks and punctuation

- Quotes “ ” (the glossary’s `quotes`), inside them ‘ ’. Never straight marks.
- The final mark follows the English: a full stop where it has one, none on titles, buttons and chips.
- No space before : ; ? or !. One space after. Keep “·”, “…” and the no-break spaces of the English.
- A hyphen joins a prefix to a name, a number, an abbreviation or a word in English spelling: “u-{name}”, “ngo-18:00”, “i-1RM”,
  “ii-reel”. A dash (–) is for ranges only.
- Two vowels do not meet: “na” + “ii-” is “nee-”: “iiyunithi neefomathi”; “na” + “i-” is “ne-”: “nemilenze”.
- Classes 8, 9 and 10 keep their double vowel: “iiseshoni”, “iifoto”, “iiyure”.
- A label quoted after a prefix keeps its own spelling inside the marks: ku-“{@key}”.

## Loanwords

1. The everyday isiXhosa word first, also where isiZulu has another: umthambo, amava, umnxeba, ixabiso, cima.
2. Then the loan people say, in isiXhosa spelling and with no hyphen: iseshoni, iphakheji, ikhowudi, bhukisha, joyina.
3. Gym and social-app words that are heard in English keep the English spelling, small letters, with a hyphen after the prefix:
   i-squat, ii-reel, i-cardio. They are in the glossary’s `same`; add no others.
4. No academic coinage where people would stop to think, and no isiZulu word taken over by accident (“isisindo”, “intengo”,
   “okwamanje”).

- Exercise names (`content.exercises`) that gyms say in English stay whole and unchanged, without a prefix: “Barbell Bench
  Press”. Those that describe plainly are translated: Treadmill Run “Ukubaleka kwi-treadmill”, Jump Rope “Ukutsiba intambo”.
- Units stay kg, g, ml, cm, km, kcal.
- “Ukujima” is this app’s word for a workout, “umthambo” for one exercise in it: do not mix them.
- “App” is one of the words of rule 3: “i-app”, “ii-app”, “kwi-app”. “I-Voltrix” may stand for “the app”.
- “Update” in quotation marks stays English where it is the phone’s or the store’s own button: Cofa “Update”.
- The names of currencies and countries come from the language data with their own prefix: never put another before
  them. Use a colon, or a noun of your own.
- Words that stand in few messages and have no glossary entry: another device “isixhobo”, to bully
  “ukungcungcuthekisa”, to harass “ukukhathaza”, self-harm “ukuzenzakalisa”, the rest timer “isibali-xesha
  sokuphumla”. g1 wrote “ukuxhaphaza” for bullying, which is also to exploit, and for the timer “ixesha lokuphumla”,
  which is the rest itself.

## Tone

- Plain, short, warm: a good trainer talking, not an office. “Awukabi nazo iiklayenti okwangoku.”
- Say what to do next. Do not blame: “Akukwazekanga ukulayisha iiseshoni.” (impersonal), not “Usilele”.
- No slang (“grand”, “ntwana”), no exclamation mark the English does not have.
- Money and health stay neutral: “utyala u-R300”, never the noun “ityala”, which is also a court case.
- Words are long: on a button drop what the screen already says (“Thumela”, not “Thumela umyalezo wakho ngoku”).
- Counts: the noun first, then the number with its concord: “iiseshoni eziyi-#”, “iintsuku eziyi-#”, “imiyalezo eyi-#”; one:
  “iseshoni e-#”, “usuku olu-#”, “umyalezo o-#”.
- Always the same words: “Kukho into engahambanga kakuhle.” (Something went wrong.), “Khangela uqhagamshelwano lwakho uze
  uzame kwakhona.” (Check your connection and try again.), “Oku akunakubuyiselwa umva.” (This can’t be undone.)
- “X of Y” takes kwi- before the second number: “3 kwi-8”. Not every noun takes “eziyi-”: “amanyathelo ayi-#”.
