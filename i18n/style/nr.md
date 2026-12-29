# isiNdebele (`nr`): style guide

For the translators, reviewers and fixers of `i18n/tr/nr/`. This is isiNdebele of South Africa, not Zimbabwean Ndebele (`nd`).
The words are in `i18n/glossary/nr.json`; this file says how to build sentences with them. Examples in braces are message
arguments.

## You

- One person, friendly: singular “wena”, concord **u-**, object **-ku-**, possessive **-kho**: “Ungabhuka”, “Sizokwazisa”,
  “amaseshini wakho”.
- Never the respectful plural (“nina”, “ni-”, “-nu”) for one reader, even in legal and health texts. “Ni-” is right only
  for two or more people: “Nihlangene” (you and your trainer).
- “Wena” itself is seldom needed; the concord carries it. Keep it for contrast: “Wena no-{name}”.
- Voltrix speaks as “thina” (si-): “Sikuthumelele ikhowudi”.

## Buttons and sentences without a gendered you

- isiNdebele has no grammatical gender: “u-”, “-khe”, “yena” are he, she and they. Nothing has to be avoided in the verb.
- Do not bring gender in with a word: no “nom.”, “kosikazi”, “bhuti”, “sisi”, “mma”, “baba”.
- Buttons are the singular imperative, without “uyabawiwa” or “ngibawa”:

| English | isiNdebele |
|---|---|
| Save | Bulunga |
| Add client | Ngezelela iklayenti |
| Edit | Hlela |
| Send request | Thumela isibawo |
| Choose | Khetha |
| Close | Vala |
| Back | Emva |
| Try again | Linga godu |
| Delete, Remove | Sula, Susa |

- “Bulunga” alone is Save; the archive is always “Bulunga eqadi”.
- Titles are nouns or infinitives (“Amaseshini”, “Ukubhuka ku-inthanethi”), not orders.
- Status chips agree with the noun they stand for: isibawo **si-** (“Samukelwe”, “Sigunyaziwe”), iseshini **i-**
  (“Ibhukiwe”), iklayenti **li-** (“Liphumule”), a trainer **u-** (“Uhloliwe”); **ku-** where no noun is meant (“Kwenziwe”).

## A named person as the subject

- The verb shows no gender, so the name can be the plain subject, with **u-** and a hyphen before it: “U-{name} ubhuke
  iseshini.”, “U-{name} wamukele isibawo sakho.” Capital U first in a sentence, small u inside it.
- “Your trainer” is “umbanduli wakho”; the verb keeps u-: “Umbanduli wakho ukhansele iseshini.”
- “They”, “their”, “them” for one person are singular: “yakhe”, “-m-”: “Nangabe u-{name} uyavuma, uzokubona…”.
- A screen that has only the name, or a name before a colon, takes no prefix: “{name}”, “{name}: Liphumule”.
- Speaking to the person, no prefix: “Lotjha, {name}” (“lotjhani” greets several).
- In the past tense “you” and “he or she” are spelled the same (“uthumele”). Where a text gives no other sign, as in
  what a screen reader says of a chat bubble, begin with “Wena” or “Yena”: “Wena uthumele isithombe”.

## Names that need an affix, a case ending or a possessive

The prefix never touches the name: always a hyphen, whatever letter or script the name starts with (“u-Anna”, “u-Sipho”).

| Use | Form | Example |
|---|---|---|
| subject, object | u-{name} | Mema u-{name} |
| with | no-{name} | Uhlangene no-{name} |
| to, from | ku-{name} | Umlayezo ovela ku-{name} |
| by | ngu-{name} | Ubandulwa ngu-{name} |
| about | ngo-{name} | Umbuzo ngo-{name} |
| of, ’s | ka-{name} | below |

Possessive, by the class of the thing owned: **ka-** after classes 1, 3, 4, 6 and 9; **baka-** 2 and 14; **laka-** 5;
**saka-** 7; **zaka-** 8 and 10; **kwaka-** 15 (the infinitive nouns “ukujima” and “ukubhuka”). isiNdebele has “-a-”
where isiZulu has “-i-” (“zaka-”, not “zika-”). Native review checks these first; where a sentence would stack two of
them, use a label instead: “{first}: amaseshini”.

- {first}’s pack: “iphakheji ka-{first}”; plan: “iplani ka-{first}”; price: “intengo ka-{first}”
- sessions: “amaseshini ka-{first}”; program: “ihlelo laka-{first}”; photos: “iinthombe zaka-{first}”
- request: “isibawo saka-{first}”; clients: “amaklayenti ka-{first}”
- workouts: “ukujima kwaka-{first}”; booking: “ukubhuka kwaka-{first}”; trainers: “ababanduli baka-{first}”

The name of a thing (a program, a workout, an exercise, a pack) is not a person: no u- and no ka-. Put the kind of thing
before it, or quote it: “ihlelo “{program}””, “Susa “{name}””. Brand names take class 9 with a hyphen: “i-Voltrix”,
“ku-Voltrix”, “ye-WhatsApp”.

## Month and year in a sentence

- The month and weekday names are translated in `format/cldr.json`. Write the months there **without a prefix**: Janabari,
  Febherbari, Matjhi, Apreli, Meyi, Juni, Julayi, Arhostosi, Septemba, Oktoba, Nofemba, Disemba. Every one then takes **ngo-**.
- Use `monthYear`, never `monthYearGenitive`: “Uliklayenti kusukela ngo-{since, date, monthYear}” (“ngo-Oktoba 2026”).
- `dayMonth`, `dayMonthShort` and `dayMonthYear` start with the month too: “ngo-{ends, date, dayMonth}” (“ngo-Oktoba 9”).
- `medium`, `long`, `full`, `weekday` and `weekdayDayMonth` start with a weekday: never put a prefix before them. Use a colon, a
  comma or a dot: “U-{name} ubhuke iseshini: {when, date, medium}, ngo-{when, time, short}.”
- Times: “ngo-{when, time, short}”.
- Weekdays: uMvulo, uLesibili, uLesithathu, uLesine, uLesihlanu, uMgqibelo, uSondo. Chosen by `select`: ngoMvulo, ngoLesibili,
  ngoLesithathu, ngoLesine, ngoLesihlanu, ngoMgqibelo, ngoSondo. “Every Friday”: “qobe ngoLesihlanu”.

## Capitals in titles and buttons

- Sentence case: only the first letter is a capital: “Umlando wokujima”, “Ngezelela iklayenti”. It goes on the prefix, not the
  stem: “Amaseshini”, not “AmaSeshini”.
- The four document titles have capitals on each main word: “Imibandela Yesevisi”, “Umthethokambiso Wobumfihlo”, “Imithetho
  Yomphakathi”, “Isaziso Sezepilo Nokuphepha”. With a prefix the stem keeps its capital: “kuMibandela Yesevisi”.
- Inside a sentence: weekdays after a prefix “ngoLesihlanu”; languages “isiNdebele”, “isiNgisi”.
- Never write a word in capitals; the app does that where its design asks for it.
- The exception is a store listing (`store.listing.*`): its section headings keep their capitals, as the message’s
  note asks.

## Quotation marks and punctuation

- Quotes “ ” (the glossary’s `quotes`), inside them ‘ ’. Never straight marks.
- The final mark follows the English: a full stop where it has one, none on titles, buttons and chips.
- No space before : ; ? or !. One space after. Keep “·”, “…” and the no-break spaces of the English.
- A hyphen joins a prefix to a name, a number, an abbreviation or a word in English spelling: “u-{name}”, “ngo-18:00”, “i-1RM”,
  “ama-reel”. A dash (–) is for ranges only.
- Two vowels do not meet: “na” + “i-” is “ne-”: “nemilenze”; “na” + “ama-” is “nama-”: “namafomethi”.
- A label quoted after a prefix keeps its own spelling inside the marks: ku-“{@key}”.

## Loanwords

1. The everyday isiNdebele word first, also where isiZulu has another: umbanduli, isibawo, irhelo, ihlelo, bhadela, kolota, tlola.
2. Then the loan people say, in isiNdebele spelling and with no hyphen: iseshini, iphakheji, ikhowudi, iforomo, ikarada, bhuka.
3. Gym and social-app words that are heard in English keep the English spelling, small letters, with a hyphen after the prefix:
   i-squat, ama-reel, i-cardio. They are in the glossary’s `same`; add no others.
4. No isiZulu in disguise. Check each word: **tj** for sh and ch in many words (amatjha, tjhiya, tjengisa), **-ko** on relatives
   (ezivulekileko, okuzako), **iin-** for the plural of classes 7 and 9 (iinkhathi, iinthombe; but izaziso, izabelo before a vowel), **wa-** after class 6 (amaseshini
   wakho), **kh** in “khamba”, **godu** for again, **khulu** for very.

- Exercise names (`content.exercises`) that gyms say in English stay whole and unchanged, without a prefix: “Barbell Bench
  Press”. Those that describe plainly are translated: Treadmill Run “Ukugijima ku-treadmill”, Jump Rope “Ukweqa intambo”.
- Units stay kg, g, ml, cm, km, kcal.
- “Ukujima” is this app’s word for a workout, “umthabululo” for one exercise in it: do not mix them.
- “App” is one of the words of rule 3: “i-app”, “ama-app”, “ku-app”. “I-Voltrix” may stand for “the app”.
- Words that stand in few messages and have no glossary entry: another device “idivayisi”, to bully “ukutlhorisa”, to
  harass “ukutshwenya”, self-harm “ukuzilimaza”, the rest timer “iwatjhi yokuphumula”. g6 wrote “isisetjenziswa” for
  the device, “ukuhlukumeza” for bullying and “ukutlhorisa” for harassment; g5 “ifowuni” for the other device; g1
  “isikhathi sokuphumula” for the timer, which is the rest itself.

## Tone

- Plain, short, warm: a good trainer talking, not an office. “Awukabi namaklayenti okwanjesi.”
- Say what to do next. Do not blame: “Akukakghoneki ukulayisha amaseshini.” (impersonal), not “Wehlulekile”.
- No slang, no exclamation mark the English does not have.
- Money and health stay neutral: “ukolota u-R300”.
- Words are long: on a button drop what the screen already says (“Thumela”, not “Thumela umlayezo wakho nje”).
- Counts: the noun first, then the number with its concord: “amaseshini ama-#”, “amalanga ama-#”, “iimbawo ezi-#”, “imilayezo
  emi-#”; one: “iseshini e-#”, “ilanga eli-#”, “umlayezo o-#”.
- Always the same words: “Kunento engakakhambi kuhle.” (Something went wrong.), “Hlola ithungelelwano lakho ulinge godu.”
  (Check your connection and try again.), “Lokhu angekhe kubuyiselwe emva.” (This can’t be undone.)
- A number written in the text takes the same concord as a counted one: “iminyaka emi-18”, “amalanga ama-14”.
