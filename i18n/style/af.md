# Afrikaans (`af`): style guide

For translators and reviewers. Terms are in `i18n/glossary/af.json`; this guide says how to put them into sentences.
Spelling follows the *Afrikaanse Woordelys en Spelreëls*.

## You

- **jy, jou** (friendly, decision 15), to clients and trainers alike. Never “u”. The plural “julle” only when two or
  more people are spoken to at once.
- “jy” is the subject, “jou” the object and the possessive: “Jy kan jou sessies hier sien”, “jou afrigter”. “Yours” is
  “joune”.
- Voltrix speaks of itself as “ons”: “Ons het vir jou ’n kode gestuur.”
- A person whose name isn’t known is described, not given a pronoun: “jou afrigter”, “hierdie kliënt”.
- “julle” is right for a client and the trainer together, even where the text speaks to one of them: “voordat julle
  hard oefen”.

## Buttons and sentences without a gendered you

- “jy” and “jou” show no gender, so nothing has to be avoided in the second person. Never “hy/sy” and never slashes.
- Buttons take the plain verb form, without “asseblief”: “Stoor”, “Vee uit”, “Kanselleer”, “Bespreek ’n sessie”.
- Separable verbs split on a button and in a command: “Merk af”, “Teken gewig aan”, “Meld aan”, “Keur goed”. They
  join after another verb: “Jy kan nou aanmeld”, “om jou gewig aan te teken”, “Jy het afgemeld”.
- “They” for one person of unknown gender: repeat the noun (“Jou kliënt sien dit nie”), or leave the person out
  (“Dit kom van die plan af”). “Hulle” only for several people.
- Every negative sentence ends in the second “nie”: “Hierdie kode werk nie meer nie.” “Moenie” for a warning.
- More verbs that split: “Vee … uit”, “Teken … aan”, “Trek … terug”, “Voeg … by”. What is saved, removed or signed
  goes between the two parts: “Trek daardie versoek terug”
- Work in progress takes “tans”: “Vee tans uit…”, “Stoor tans…”. “Couldn’t …” is “Kon nie … nie”.

## A named person as the subject

- Afrikaans verbs and adjectives do not agree with gender: “{name} het ’n sessie bespreek.”, “{name} is gereed.” The
  name can stand as the subject of any verb.
- Don’t follow a name with “hy”, “sy”, “hom” or “haar”. Repeat the name, or turn the sentence: “{name} invited
  you to train with them.” is “{name} het jou genooi om kliënt te word.”
- “their” after a name is “die” or nothing: “{name} changed their health form” is “{name} het die gesondheidsvorm
  verander.”
- The past is “het” with the participle: “{name} het jou versoek aanvaar.” Mind the word order after an opening phrase:
  “Vandag het {name} drie stelle gedoen.”

## Names that need an affix, a case ending or a possessive

- The possessive is the separate word **se**: “{first}’s plan” is “{first} se plan”, whatever letter the name ends in.
  Never ’s and nothing joined to the name.
- With two possessives in a row, use “van”: “die prys van {first} se pakket”.
- Prepositions stand alone: “by {name}”, “aan {name}”, “vir {name}”, “met {name}”. “Vir” may mark a person as the
  object: “Nooi vir {name}”; leave it out where there is little room.
- No name needs an ending, so no apposition is needed.

## Month and year in a sentence

- Months have one form: use `monthYear` for “Oktober 2026” inside a sentence too. “Client since {since, date,
  monthYear}”: “Kliënt sedert {since, date, monthYear}”.
- “in” before a month: “Niks verdien in {month, date, monthYear} nie”. “op” before a day: “op {day, date, dayMonth}”.
- “This week” is “hierdie week”, “last week” is “verlede week”; “laaste week” is the final week of a program.
- The short months and weekdays end in a point (“Okt.”, “Vr.”), so no sentence may end on `dayMonthShort`, `medium` or
  `weekdayDayMonth`: two points would meet. Put another word last, or use `dayMonth`.
- “in 5 days” is “oor 5 dae”. “5 days left” is not “oor”: write “nog 5 dae”.

## Capitals in titles and buttons

- Sentence case everywhere: “Nuwe sessie”, “Eenhede en formate”. Only the first word and names take a capital.
- Days, months and languages always take a capital: “Vrydag”, “Oktober”, “Afrikaans”.
- A sentence or title that begins with “’n” keeps it small, and the next word takes the capital: “’n Nuwe sessie”. On
  a title or button leave “’n” out: “Nuwe sessie”.
- Tabs and pages quoted in a sentence keep their capital: “op Tuis”, “in Instellings”. The phone’s own “instellings”
  has a small letter.
- Titles of documents: “Diensbepalings”, “Privaatheidsbeleid”, “Gemeenskapsreëls”.

## Quotation marks and punctuation

- **“ ”** outside and **‘ ’** inside, as in English and as `quotes` in the glossary. Not „ ”.
- “’n” is an apostrophe (’) and a separate n, never the single letter ŉ and never ‘n or 'n. The same apostrophe in
  plurals after a long vowel: “foto’s”, “video’s”, “demo’s”.
- Decimals take a comma and thousands a no-break space (“1 250,5”); the app’s formats write them, so never type a
  number into a text.
- A final mark where English has one, none where it has none. No space before “:”, “?” or “!”. The ellipsis is “…”.
- Commas separate two verbs of two clauses: “As jy klaar is, stoor die roetine.” Compounds are one word
  (“gesondheidsvorm”); a hyphen after a name or abbreviation (“Voltrix-lid”, “QR-kode”) and where vowels clash
  (“video-oproep”).

## Loanwords

- The Afrikaans word first, where people really say it: “afrigter”, “sessie”, “strepieskode”, “skakel”, “e-pos”.
- English stays where gyms and social apps say nothing else: “squat”, “deadlift”, “kettlebell”, “reel”, “likes”. They
  take Afrikaans grammar: “3 squats”, “jou reels”.
- Exercise names: Afrikaans where the parts have words (“Bankdruk met gewigstang”, “Kabelroei”, “Boudbrug”), with the
  kept lift name as the core of the name (“Goblet squat”, “Roemeense deadlift”).
- Don’t coin words and don’t put a translation in brackets after a loanword.
- “app” and “apps” are the words for an app. “Voltrix” may stand for “the app” where that reads better.
- Training as an activity is “oefenwerk”; weight lifted is “gelig”; kcal is written “kkal.”, with its
  point, as the formats write it.
- Words that stand in few messages and have no glossary entry: another device “toestel”, to bully “boelie”, to harass
  “teister”, self-harm “selfbesering”, the rest timer “rustydhouer”. g6 wrote “afknouery” for bullying.

## Tone

- Plain, short and warm, as a trainer talks to a client: “Jy’s klaar!” is too loose for a status, right for a
  celebration. Contractions such as “dis” and “jy’s” sparingly.
- Say what happened and what to do next: “Iets het verkeerd geloop. Gaan jou verbinding na en probeer weer.”
- No blame about money, missed sessions or weight: “Skuld {amount}”, “Gemis”. A client whose request was declined reads
  that it can’t work now, not that they were refused.
- Avoid Anglicisms of structure: “Dit werk nie”, not “Dit is nie werkend nie”; “ná die sessie”, not
  “na afloop van die sessie”.
- A city filter speaks of both sizes of place: “All cities” is “Alle dorpe en stede”.
