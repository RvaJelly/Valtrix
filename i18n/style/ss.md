# siSwati (`ss`): style guide

For the translators, reviewers and fixers of `i18n/tr/ss/`. The words are in `i18n/glossary/ss.json`; this file says how
to build sentences with them. Examples in braces are message arguments.

## You

- One person, friendly: singular “wena”, concord **u-**, object **-ku-**, possessive **-kho**: “Ungabhukha”, “Sitakwatisa”,
  “emaseshini akho”.
- Never the respectful plural (“nine”, “ni-”, “-nu”) for one reader, even in legal and health texts. “Ni-” is right only
  for two or more people: “Nichumene” (you and your trainer).
- “Wena” itself is seldom needed; the concord carries it. Keep it for contrast: “Wena na-{name}”.
- Voltrix speaks as “tsine” (si-): “Sikutfumelele ikhodi”.

## Buttons and sentences without a gendered you

- siSwati has no grammatical gender: “u-”, “-khe”, “yena” are he, she and they. Nothing has to be avoided in the verb.
- Do not bring gender in with a word: no “mnumzane”, “nkhosikati”, “bhuti”, “sisi”, “make”, “babe”.
- Buttons are the singular imperative, without “uyacelwa” or “ngicela”:

| English | siSwati |
|---|---|
| Save | Londvolota |
| Add client | Yengeta likilayenti |
| Edit | Hlela |
| Send request | Tfumela sicelo |
| Choose | Khetsa |
| Close | Vala |
| Back | Emuva |
| Try again | Tama futsi |
| Delete, Remove | Sula, Susa |

- Titles are nouns or infinitives (“Emaseshini”, “Kubhukha ku-inthanethi”), not orders.
- Status chips agree with the noun they stand for: sicelo **si-** (“Semukelwe”, “Sigunyatiwe”), iseshini **i-**
  (“Ibhukhiwe”), likilayenti **li-** (“Liphumule”), a trainer **u-** (“Uhloliwe”); **ku-** where no noun is meant (“Kwentiwe”).
- A question that asks the person to confirm starts “Ufuna ku-…?”: “Ufuna kukhansela leseshini?”

## A named person as the subject

- The verb shows no gender, so the name can be the plain subject. siSwati puts **no prefix** on a name that is the subject or
  the object (isiZulu’s “u-” is wrong here): “{name} ubhukhe iseshini.”, “{name} wemukele sicelo sakho.”, “Mema {name}”.
- “Your trainer” is “umceceshi wakho”; the verb keeps u-: “Umceceshi wakho ukhansele iseshini.”
- “They”, “their”, “them” for one person are singular: “yakhe”, “-m-”: “Nangabe {name} avuma, utawubona…”.
- Speaking to the person: “Sawubona, {name}”.
- In the past tense “you” and “he or she” are spelled the same (“utfumele”). Where a text gives no other sign, as in
  what a screen reader says of a chat bubble, begin with “Wena” or “Yena”: “Wena utfumele sitfombe”.

## Names that need an affix, a case ending or a possessive

Only these forms put something before the name, always with a hyphen, whatever letter or script it starts with (“na-Anna”,
“ku-Sipho”).

| Use | Form | Example |
|---|---|---|
| subject, object | {name} | Mema {name} |
| with | na-{name} | Uchumene na-{name} |
| to, from | ku-{name} | Umlayeto lovela ku-{name} |
| by | ngu-{name} | Uceceshwa ngu-{name} |
| about | nga-{name} | Umbuto nga-{name} |
| of, ’s | the class concord | below |

Possessive: the concord of the thing owned, straight before the name, without isiZulu’s “-ka-”: **wa-** classes 1 and
3; **ba-** 2 and 14; **ya-** 4 and 9; **la-** 5; **a-** 6; **sa-** 7; **ta-** 8 and 10; **lwa-** 11; **kwa-** 15 (the
infinitive nouns “kujima” and “kubhukha”).

- {first}’s pack: “liphakheji la-{first}”; plan: “lipulani la-{first}”; price: “intsengo ya-{first}”
- sessions: “emaseshini a-{first}”; program: “luhlelo lwa-{first}”; photos: “titfombe ta-{first}”
- request: “sicelo sa-{first}”; clients: “emakilayenti a-{first}”
- workouts: “kujima kwa-{first}”; booking: “kubhukha kwa-{first}”; trainers: “baceceshi ba-{first}”

The name of a thing (a program, a workout, an exercise, a pack) takes the kind of thing before it, or quotes: “luhlelo
“{program}””, “Susa “{name}””. Brand names take class 9 with a hyphen: “i-Voltrix”, “ku-Voltrix”, “ye-WhatsApp”.

## Month and year in a sentence

- Use `monthYear`, never `monthYearGenitive`: the month has no other form. But siSwati month names have different prefixes
  (Bhimbidvwane, iNdlovana, iNkhwekhweti, Lweti), so “nga-” and “nge-” cannot be chosen beforehand: write a label with a colon,
  “Likilayenti kusukela: {since, date, monthYear}”.
- The same for every date style: “{name} ubhukhe iseshini: {when, date, medium}, nga-{when, time, short}.”, “Iphela: {ends,
  date, dayMonth}”. Never a prefix before a date argument.
- Times: “nga-{when, time, short}”.
- The month and weekday names are translated in `format/cldr.json`: Bhimbidvwane, iNdlovana, iNdlovulenkhulu, Mabasa,
  iNkhwekhweti, iNhlaba, Kholwane, iNgci, iNyoni, iMphala, Lweti, iNgongoni; uMsombuluko, Lesibili, Lesitsatfu, Lesine,
  Lesihlanu, uMgcibelo, Lisontfo.
- Weekdays chosen by `select`: ngeMsombuluko, ngaLesibili, ngaLesitsatfu, ngaLesine, ngaLesihlanu, ngeMgcibelo, ngeLisontfo.
  “Every Friday”: “njalo ngaLesihlanu”.
- The short names in the same file: Bhi, Van, Vul, Mab, Nkh, Nhl, Kho, Ngc, Nyo, Mph, Lwe, Ngo; from Monday Mso, Bil,
  Tsa, Ne, Hla, Mgc, Lis; one letter M, B, T, N, H, M, L.
- The relative times (“emalangeni langu-{0} laphelile”) are adverbs that stand in the sentence as they are: no colon
  and no prefix before them.

## Capitals in titles and buttons

- Sentence case: only the first letter is a capital: “Umlandvo wekujima”, “Yengeta likilayenti”. It goes on the prefix, not the
  stem: “Emaseshini”, not “EmaSeshini”.
- The four document titles have capitals on each main word: “Imibandzela Yensita”, “Inchubomgomo Yebumfihlo”, “Imitsetfo
  Yemmango”, “Satiso Setemphilo Nekuphepha”. With a prefix the stem keeps its capital: “kuMibandzela Yensita”.
- Inside a sentence: “ngaLesihlanu”, “iNyoni” (the stem has the capital); languages “siSwati”, “siNgisi”.
- Never write a word in capitals; the app does that where its design asks for it.
- The exception is a store listing (`store.listing.*`): its section headings keep their capitals, as the message’s
  note asks.

## Quotation marks and punctuation

- Quotes “ ” (the glossary’s `quotes`), inside them ‘ ’. Never straight marks.
- The final mark follows the English: a full stop where it has one, none on titles, buttons and chips. The colon before a date is
  the exception this guide allows inside a sentence.
- No space before : ; ? or !. One space after. Keep “·”, “…” and the no-break spaces of the English.
- A hyphen joins a prefix to a name, a number, an abbreviation or a word in English spelling: “ku-{name}”, “nga-18:00”, “i-1RM”,
  “ema-reel”. A dash (–) is for ranges only.
- Two vowels do not meet: “na” + “i-” is “ne-”: “nemilente”; “na” + “ema-” is “nema-”: “nemafomethi”.

## Loanwords

1. The everyday siSwati word first: umceceshi, simemo, sisindvo.
2. Then the loan people say, in siSwati spelling and with no hyphen: iseshini, liphakheji, likhalenda, bhukha, joyina.
3. Gym and social-app words that are heard in English keep the English spelling, small letters, with a hyphen after the prefix:
   i-squat, ema-reel, i-cardio. They are in the glossary’s `same`; add no others.
4. No isiZulu in disguise. Check each word: **t** for z (tikhatsi), **ts** for th before a, e and i
   (tsatsa), **tf** before o and u (titfombe, tfumela), **dz** and **dv** for d in the same places (tindzaba, umlandvo), **c** for every click (cecesha, chuma, tingcoco), **-ako** and **l-** on relatives
   (lokutako, letivulekile), **ema-**, **ti-**, **si-** without isiZulu’s first vowel.

- Exercise names (`content.exercises`) that gyms say in English stay whole and unchanged, without a prefix: “Barbell Bench
  Press”. Those that describe plainly are translated: Treadmill Run “Kugijima ku-treadmill”, Jump Rope “Kweca intsambo”.
- Units stay kg, g, ml, cm, km, kcal.
- “Kujima” is this app’s word for a workout, “umvivinyo” for one exercise in it: do not mix them.
- “App” is one of the words of rule 3: “i-app”, “ema-app”, “ku-app”. “I-Voltrix” may stand for “the app”.
- Words that stand in few messages and have no glossary entry: another device “idivayisi”, to bully “kuhlupha”, to
  harass “kuhlukumeta”, self-harm “kutilimata”, the rest timer “sikhatsi sekuphumula”. Every group that met these
  words chose them.

## Tone

- Plain, short, warm: a good trainer talking, not an office. “Awukabi nawo emakilayenti kwanyalo.”
- Say what to do next. Do not blame: “Akukakhoneki kulayisha emaseshini.” (impersonal), not “Wehlulekile”.
- No slang, no exclamation mark the English does not have.
- Money and health stay neutral: “ukweleta R300”.
- Words are long: on a button drop what the screen already says (“Tfumela”, not “Tfumela umlayeto wakho nyalo”).
- Counts: the noun first, then the number with its concord: “emaseshini langu-#”, “ticelo letingu-#”, “imilayeto lengu-#”; one:
  “iseshini le-#”, “lilanga leli-#”, “umlayeto lo-#”.
- Always the same words: “Kukhona lokungakahambi kahle.” (Something went wrong.), “Hlola luchumano lwakho uphindze utame.”
  (Check your connection and try again.), “Loku akubuyiseleki emuva.” (This can’t be undone.)
- “X of Y” takes ku- before the second number: “kusele 3 ku-10”, “Liviki 2 ku-8”.
- “Kute” is both “there is none” and “so that”. Where it opens a sentence as “there is none”, do not use it for “so
  that” in the same text.
