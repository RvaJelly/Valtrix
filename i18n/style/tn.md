# Setswana (`tn`): style guide

For translators and reviewers. Terms are in `i18n/glossary/tn.json`; this guide says how to put them into sentences.
Standard South African Setswana, words written separately, with **š** in “tšh”, “ntšh” and “-šwa”: “motšhine”, “-ntšhwa”.
No circumflex on e and o.

## You

- **wena, o, gago** (singular, friendly, decision 15): “O na le katiso gompieno”, “mokatisi wa gago”. Never the
  respectful plural “lona, lo” for one person, and don’t mix the two.
- The object “you” is “go” before the verb: “Re go rometse khoutu.” The object concord is a separate word.
- “Yourself” is the prefix “i-”: “ikwadisa”, “itshidila”.
- Voltrix speaks of itself as “re”: “Re kopisitse khoutu ya gago.”

## Buttons and sentences without a gendered you

- The language has no grammatical gender: “o”, “mo” and “gagwe” are he or she, him or her, his or hers. Nothing has to
  be avoided.
- Buttons take the plain imperative singular: “Boloka”, “Phimola”, “Beeletsa katiso”, “Romela kopo”. No “tsweetswee”.
- Negative command: “O se ka wa …” or “Se …”: “Se tswale tsebe e.”
- What does agree is the **noun class**. Verbs, adjectives, numbers and possessives follow the noun: “katiso e
  ntšhwa”, “boitshidilo jo bošwa”, “lenaneo le lešwa”. A status chip that stands alone follows the thing it describes:
  “E khansetswe” (katiso), “Se feletswe ke nako” (sephuthelo). Where one message serves several nouns, use the bare
  participle: “Khansetswe”.
- Numbers take “le” after the concord, unlike Sepedi and Sesotho: “dikatiso di le 3”, “malatsi a le 14”, “maitshidilo a
  le 5”. In a plural: `one {katiso e le #} other {dikatiso di le #}`.
- “Couldn’t …” is “Ga re a kgona go …”.

## A named person as the subject

- “{name} o beeleditse katiso.”: the class 1 concord “o” fits every person, so a name can be the subject of any verb.
- For the past use the perfect (“o amogetse”, “o go laleditse”) and in the negative “ga a a …”: “{name} ga a a tla.”
  Write both “a”: “ga a tle” is “does not come”.
- After a name, “their” is “gagwe”: “{name} o fetotse foromo ya gagwe ya boitekanelo.” Never the plural “bone” for one
  person.
- “Modirelwa” and “mokatisi” take the same concord “o”, so the named and the unnamed branch keep one shape: “{name} o go
  laleditse”, “Mokatisi o go laleditse”.
- A bare “o” is both “you” and “he or she”. Where the sentence does not show which, write “wena o …” or “ene o …”: “Le
  ene o tla bona diphetogo.”

## Names that need an affix, a case ending or a possessive

- Nothing is joined to a name. The possessive is a separate concord that follows the thing owned, with “ga” before a
  person’s name: “leano la ga {first}”, “katiso ya ga {first}”, “sephuthelo sa ga {first}”, “boitshidilo jwa ga
  {first}”, “dikatiso tsa ga {first}”.
- Prepositions are separate too: “le {name}” (with), “kwa go {name}” or “go {name}” (to, from), “ke {name}” (by), “ka
  {name}” (about).
- No locative ending on a name: “kwa go {name}”, never “-ng”. A place name takes “kwa”: “kwa {place}”.
- A verb whose object is a name needs no object concord: “Laletsa {name}”. With the name in front, add “mo”: “{name}, o
  mo thibetse.”

## Month and year in a sentence

- Months have one form: use `monthYear` inside a sentence too. “Client since {since, date, monthYear}”: “Modirelwa go
  simolola ka {since, date, monthYear}”.
- “ka” before a month or a day: “Ga go na lotseno ka {month, date, monthYear}”, “ka {day, date, dayMonth}”.
- The app writes the day first and then the month’s name (“9 Diphalane 2026”, “Diphalane 2026”, since M5e), with the
  Setswana months (“Ferikgong”, “Diphalane”): never type a month’s name yourself, and use no English month beside
  them.
- “ka Labotlhano” for “on Friday”; “gompieno” today, “kamoso” tomorrow, “maabane” yesterday, as the app’s dates say.
- “jaanong” for now, “gone jaanong” where the sentence stresses it (the glossary’s words): the language data lacks the
  word, so it is the `format.cldr` message `relative.now`; write it there as in a sentence.
- AM and PM (`periods.am`, `periods.pm`) and the relative times (“in {0} min.”, “{0} days ago”, “in {0} hours”:
  `format.cldr.relative.*`) are `format.cldr` messages for this language too: keep “AM” and “PM” unless the native
  review gives words, and keep `{0}` exactly as it is in the relative times.
- “Every Monday”, and every other weekday: “beke le beke ka {weekday}”. No weekday then has to agree with “every”.


## Capitals in titles and buttons

- Sentence case: “Katiso e ntšhwa”, “Diyuniti le dipopego”. Only the first word and names take a capital.
- Days, months and languages take a capital: “Mosupologo”, “Diphalane”, “Setswana”.
- Tabs and pages quoted in a sentence keep their capital: “mo Gae”, “mo Dithulaganyong”. The phone’s own “dithulaganyo”
  has a small letter.
- Titles of documents take one capital: “Dipeelo tsa tirelo”, “Melao ya maloko”.

## Quotation marks and punctuation

- **“ ”** outside and **‘ ’** inside, as in English and as `quotes` in the glossary.
- A final mark where English has one, none where it has none. No space before “:”, “?” or “!”. The ellipsis is “…”.
- Questions: “A o batla go phimola?” or “Phimola boitshidilo jo?” on a short title.
- Don’t write spoken contractions (“g’a”, “nna’ke”).
- Digits stay digits, with the concord and “le” before them: “malatsi a le 14”.
- A label with very little room may leave out the concord and “le” before a number: “Dikgwedi 3”.

## Loanwords

- The Setswana word where people use it: “kopo”, “kitsiso”, “kgatelopele”. A settled loan in Setswana spelling next:
  “akhaonto”, “khoutu”, “bidio”, “imeile”, “inthanete”, “khalentara”.
- Gym and social-app words with no settled Setswana form keep English spelling, the English plural and the concords of
  class 9/10: “dumbbell e e boima”, “dumbbells di le pedi”, “reels tsa gago”, “likes di le #”.
- The names of lifts and machine exercises stay as gyms say them (“Goblet Squat”, “Lat Pulldown”): they are in `same`.
  Names made of everyday words are translated: “Go taboga mo treadmill”, “Go tlola kgati”.
- Don’t invent a word where an English one is what trainers say, and don’t explain a loan in brackets.
- Shared with Sepedi and Sesotho where the three agree (“lenaneo”, “leano”, “kgatelopele”, “sephuthelo”); the `note` of a
  term says where they part (“tlhwatlhwa”, “kitsiso”, “dikgang”, “duela”).
- “app” and “apps” are the words for an app.
- Words that stand in few messages and have no glossary entry: another device “sedirisiwa”, to bully “go sotla”, to
  harass “go tshwenya”, self-harm “go ikgobatsa”, the rest timer “sesupanako sa boikhutso”. g6 wrote “kgokgontsho” for
  bullying; g1 “go ikutlwisa botlhoko” for self-harm, and for the timer “nako ya boikhutso”, which is the rest itself.

## Tone

- Plain, short and warm, as a trainer speaks. Everyday Setswana that reads naturally in South Africa and in Botswana.
- Sentences run longer than English. Drop what the screen already shows, and prefer one verb to a noun with “dira”:
  “Beeletsa”, not “Dira peeletso”.
- Say what happened and what to do next: “Go nnile le bothata. Tlhola kgolagano ya gago ya inthanete mme o leke gape.”
- No blame about money, missed sessions or weight. “Gana” is for the trainer’s button; a client reads that it cannot
  work now.
- Speak of the body with respect: “mesifa ya marago”, not “marago” alone, in a sentence.
