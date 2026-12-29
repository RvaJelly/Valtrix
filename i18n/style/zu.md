# isiZulu (`zu`): style guide

For the translators, reviewers and fixers of `i18n/tr/zu/`. The words are in `i18n/glossary/zu.json`; this file says how
to build sentences with them. Examples in braces are message arguments.

## You

- One person, friendly: singular “wena”, concord **u-**, object **-ku-**, possessive **-kho**: “Ungabhukha”, “Sizokwazisa”,
  “amaseshini akho”.
- Never the respectful plural (“nina”, “ni-”, “-nu”) for one reader, even in legal and health texts. “Ni-” is right only
  for two or more people: “Nixhunyiwe” (you and your trainer).
- “Wena” itself is seldom needed; the concord carries it. Keep it for contrast: “Wena no-{name}”.
- Voltrix speaks as “thina” (si-): “Sikuthumelele ikhodi”.

## Buttons and sentences without a gendered you

- isiZulu has no grammatical gender: “u-”, “-khe”, “yena” are he, she and they. Nothing has to be avoided in the verb.
- Do not bring gender in with a word: no “umnumzane”, “nkosikazi”, “ndoda”, “sisi”, “bhuti”, “mama”, “baba”.
- Buttons are the singular imperative, without “uyacelwa” or “ngicela”:

| English | isiZulu |
|---|---|
| Save | Londoloza |
| Add client | Engeza iklayenti |
| Edit | Hlela |
| Send request | Thumela isicelo |
| Choose | Khetha |
| Close | Vala |
| Back | Emuva |
| Try again | Zama futhi |
| Delete, Remove | Sula, Susa |

- Titles are nouns or infinitives (“Amaseshini”, “Ukubhukha ku-inthanethi”), not orders.
- Status chips agree with the noun they stand for: isicelo **si-** (“Samukelwe”, “Sigunyaziwe”), iseshini **i-**
  (“Ibhukhiwe”), iklayenti **li-** (“Liphumule”), a trainer **u-** (“Uhloliwe”); **ku-** where no noun is meant (“Kwenziwe”).

## A named person as the subject

- The verb shows no gender, so the name can be the plain subject, with **u-** and a hyphen before it: “U-{name} ubhukhe
  iseshini.”, “U-{name} wamukele isicelo sakho.” Capital U first in a sentence, small u inside it.
- “Your trainer” is “umqeqeshi wakho”; the verb keeps u-: “Umqeqeshi wakho ukhansele iseshini.”
- “They”, “their”, “them” for one person are singular: “yakhe”, “-m-”: “Uma u-{name} eyamukela, uzobona…”.
- A screen that has only the name, or a name before a colon, takes no prefix: “{name}”, “{name}: Liphumule”.
- Speaking to the person, no prefix: “Sawubona, {name}”.
- In the past tense “you” and “he or she” are spelled the same (“uthumele”). Where a text gives no other sign, as in
  what a screen reader says of a chat bubble, begin with “Wena” or “Yena”: “Wena uthumele isithombe”.

## Names that need an affix, a case ending or a possessive

The prefix never touches the name: always a hyphen, whatever letter or script the name starts with (“u-Anna”, “u-Thabo”).

| Use | Form | Example |
|---|---|---|
| subject, object | u-{name} | Mema u-{name} |
| with | no-{name} | Uxhumene no-{name} |
| to, from | ku-{name} | Umlayezo ovela ku-{name} |
| by | ngu-{name} | Uqeqeshwa ngu-{name} |
| about | ngo-{name} | Umbuzo ngo-{name} |
| of, ’s | ka-{name} | below |

Possessive, by the class of the thing owned: **ka-** after classes 1, 3, 4, 6 and 9; **baka-** 2; **lika-** 5;
**sika-** 7; **zika-** 8 and 10; **luka-** 11; **buka-** 14; **kuka-** 15 (the infinitive nouns “ukujima” and
“ukubhukha”).

- {first}’s pack: “iphakheji ka-{first}”; plan: “ipulani ka-{first}”; price: “intengo ka-{first}”
- sessions: “amaseshini ka-{first}”; program: “uhlelo luka-{first}”; photos: “izithombe zika-{first}”
- request: “isicelo sika-{first}”; clients: “amaklayenti ka-{first}”
- workouts: “ukujima kuka-{first}”; booking: “ukubhukha kuka-{first}”; trainers: “abaqeqeshi baka-{first}”

The name of a thing (a program, a workout, an exercise, a pack) is not a person: no u- and no ka-. Put the kind of thing
before it, or quote it: “uhlelo “{program}””, “Susa “{name}””. Brand names take class 9 with a hyphen: “i-Voltrix”,
“ku-Voltrix”, “ye-WhatsApp”.

- Where the thing owned is left out, the possessive stands alone with a vowel before it. For a class 9 noun such as
  intengo it is **eka-{first}** (“{first}’s one”): “{amount} · eka-{first}”.
- An email address takes no prefix, since “nge-{email}” could be copied as part of it. Put a noun before the address:
  “kule imeyili: {email}”.

## Month and year in a sentence

- Use `monthYear`, never `monthYearGenitive`: the month has no other form. It comes without a prefix (“Okthoba 2026”), and
  every month takes **ngo-**: “Uyiklayenti kusukela ngo-{since, date, monthYear}”.
- `dayMonth`, `dayMonthShort` and `dayMonthYear` start with the month too: “ngo-{ends, date, dayMonth}” (“ngo-Okthoba 9”).
- `medium`, `long`, `full`, `weekday` and `weekdayDayMonth` start with a weekday that already has its prefix or is cut short
  (“ULwesihlanu”, “Hla”): never put a prefix before them. Use a colon, a comma or a dot: “U-{name} ubhukhe iseshini: {when,
  date, medium}, ngo-{when, time, short}.”
- Times: “ngo-{when, time, short}”.
- Weekdays chosen by `select`: ngoMsombuluko, ngoLwesibili, ngoLwesithathu, ngoLwesine, ngoLwesihlanu, ngoMgqibelo, ngeSonto.
  “Every Friday”: “njalo ngoLwesihlanu”.

## Capitals in titles and buttons

- Sentence case: only the first letter is a capital: “Umlando wokujima”, “Engeza iklayenti”. It goes on the prefix, not the
  stem: “Amaseshini”, not “AmaSeshini”.
- The four document titles have capitals on each main word: “Imigomo Yesevisi”, “Inqubomgomo Yobumfihlo”, “Imithetho
  Yomphakathi”, “Isaziso Sezempilo Nokuphepha”. With a prefix the stem keeps its capital: “kuMigomo Yesevisi”.
- Inside a sentence: weekdays after a prefix “ngoLwesihlanu”; languages “isiZulu”, “isiNgisi”.
- Never write a word in capitals; the app does that where its design asks for it.
- The exception is a store listing (`store.listing.*`): its section headings keep their capitals, as the message’s
  note asks.

## Quotation marks and punctuation

- Quotes “ ” (the glossary’s `quotes`), inside them ‘ ’. Never straight marks.
- The final mark follows the English: a full stop where it has one, none on titles, buttons and chips.
- No space before : ; ? or !. One space after. Keep “·”, “…” and the no-break spaces of the English.
- A hyphen joins a prefix to a name, a number, an abbreviation or a word in English spelling: “u-{name}”, “ngo-18:00”, “i-1RM”,
  “ama-reel”. A dash (–) is for ranges only.
- Two vowels do not meet: “na” + “i-” is “ne-”: “amayunithi namafomethi”, “nemilenze”.
- A label quoted after a prefix keeps its own spelling inside the marks: ku-“Izilungiselelo”, ku-“{@key}”. The “›” in
  a path of pages is an arrow, not a quotation mark: keep it as it is.

## Loanwords

1. The everyday isiZulu word first: umqeqeshi, isimemo, isisindo.
2. Then the loan people say, in isiZulu spelling and with no hyphen: iseshini, iphakheji, ikhalenda, bhukha, joyina.
3. Gym and social-app words that are heard in English keep the English spelling, small letters, with a hyphen after the prefix:
   i-squat, ama-reel, i-cardio. They are in the glossary’s `same`; add no others.
4. No academic coinage where people would stop to think, and no word only the news uses.

- Exercise names (`content.exercises`) that gyms say in English stay whole and unchanged, without a prefix: “Barbell Bench
  Press”. Those that describe plainly are translated: Treadmill Run “Ukugijima ku-treadmill”, Jump Rope “Ukweqa intambo”.
- Units stay kg, g, ml, cm, km, kcal.
- “Ukujima” is this app’s word for a workout, “umvivinyo” for one exercise in it: do not mix them.
- “App” is one of the words of rule 3: “i-app”, “ama-app”, “ku-app”, not “uhlelo lokusebenza”. “I-Voltrix” may stand
  for “the app”.
- Words that stand in few messages and have no glossary entry: another device “idivayisi”, bullying “ubuqhwaga”,
  harassment “ukuhlukumeza”, self-harm “ukuzilimaza”, the rest timer “ithayima yokuphumula”. g6 wrote “isibali-sikhathi
  sokuphumula” for the timer.

## Tone

- Plain, short, warm: a good trainer talking, not an office. “Okwamanje awukabi namaklayenti.” rather than “Akukho maklayenti
  atholakele ohlelweni.”
- Say what to do next. Do not blame: “Akukwazekanga ukulayisha amaseshini.” (impersonal), not “Wehlulekile”.
- No slang (“sharp”, “eita”), no exclamation mark the English does not have.
- Money and health stay neutral: “ukweleta u-R300”, never “isikweletu esibi”.
- Words are long: on a button drop what the screen already says (“Thumela”, not “Thumela umlayezo wakho manje”).
- Counts: the noun first, then the number with its concord: “amaseshini angu-#”, “izinsuku ezingu-#”, “imilayezo engu-#”; one:
  “iseshini e-#”, “usuku olu-#”, “umlayezo o-#”. In isiZulu the category `one` also covers 0, so its branch must show #.
- Always the same words: “Kukhona okungahambanga kahle.” (Something went wrong.), “Hlola uxhumano lwakho uphinde uzame.” (Check
  your connection and try again.), “Lokhu akubuyiseleki emuva.” (This can’t be undone.)
