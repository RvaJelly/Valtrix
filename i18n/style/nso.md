# Sesotho sa Leboa (`nso`): style guide

For translators and reviewers. Terms are in `i18n/glossary/nso.json`; this guide says how to put them into sentences.
Written Sesotho sa Leboa (Sepedi) as schools and government use it, words written separately. Always **š** (never “sh”
or a plain s): “katišo”, “tšhelete”. No circumflex on e and o.

## You

- **wena, o, gago** (singular, friendly, decision 15): “O na le katišo lehono”, “mokatiši wa gago”. Never the
  respectful plural “lena, le, lena” for one person, and don’t mix the two.
- The object “you” is “go” before the verb: “Re go romeletše khoutu.” The object concord is a separate word.
- “Yourself” is the prefix “i-”: “ingwadiša”, “itšhidulla”.
- Voltrix speaks of itself as “re”: “Re kopišitše khoutu ya gago.”

## Buttons and sentences without a gendered you

- The language has no grammatical gender: “o”, “mo” and “gagwe” are he or she, him or her, his or hers. Nothing has to
  be avoided.
- Buttons take the plain imperative singular: “Boloka”, “Phumola”, “Beeletša katišo”, “Romela kgopelo”. No “hle” and
  no “ka kgopelo”.
- A verb of one syllable takes “e-” in the imperative: “Etšwa” for “tšwa” alone in a sentence; on the button “Tšwa” is
  enough beside the account’s name.
- Negative command: “O se ke wa …” or “Se …”: “Se tswalele letlakala le.”
- What does agree is the **noun class**. Verbs, adjectives, numbers and possessives follow the noun: “katišo ye mpsha”,
  “dikatišo tše 3”, “boitšhidullo bjo boswa”, “lenaneo le leswa”. A status chip that stands alone follows the thing it
  describes: “E khansetšwe” (katišo), “Se feletšwe ke nako” (sephuthelo). Where one message serves several nouns, use
  the bare participle: “Khansetšwe”.
- In a plural, write both forms with their own concords: `one {katišo ye #} other {dikatišo tše #}`.
- With an object concord or the reflexive “i-” before it, the imperative ends in -e: “E kopiše” (copy it),
  “Itšhidulle”.
- “Couldn’t …” is “Ga se ra kgona go …”; where that is too long, the thing is the subject: “Ga se ya bolokwa”.

## A named person as the subject

- “{name} o beeleditše katišo.”: the class 1 concord “o” fits every person, so a name can be the subject of any verb.
- For the past use the perfect (“o amogetše”, “o go laleditše”) and in the negative “ga se a …”: “{name} ga se a tla.”
- After a name, “their” is “gagwe”: “{name} o fetotše foromo ya gagwe ya maphelo.” Never the plural “bona” for one
  person.
- “Modirelwa” and “mokatiši” take the same concord “o”, so the named and the unnamed branch keep one shape: “{name} o go
  laleditše”, “Mokatiši o go laleditše”.

## Names that need an affix, a case ending or a possessive

- Nothing is joined to a name. The possessive is a separate concord that follows the thing owned, with “ga” before a
  person’s name: “leano la ga {first}”, “katišo ya ga {first}”, “sephuthelo sa ga {first}”, “boitšhidullo bja ga
  {first}”, “dikatišo tša ga {first}”.
- Prepositions are separate too: “le {name}” (with), “go {name}” (to, from), “ke {name}” (by), “ka {name}” (about).
- No locative ending on a name: “go {name}”, never “-ng”. A place name takes “kua” or “ka”: “kua {place}”.
- A verb whose object is a name needs no object concord: “Laletša {name}”. With the name in front, add “mo”: “{name}, o
  mo thibetše.”

## Month and year in a sentence

- Months have one form: use `monthYear` inside a sentence too. “Client since {since, date, monthYear}”: “Modirelwa go
  tloga ka {since, date, monthYear}”.
- “ka” before a month or a day: “Ga go letseno ka {month, date, monthYear}”, “ka {day, date, dayMonth}”.
- The app writes the day first and then the month’s name (“9 Oktobore 2026”, “Oktobore 2026”, since M5e): never type a
  month’s name yourself.
- “ka Labohlano” for “on Friday”, “ka moso” or “gosasa” for tomorrow (one of them throughout: “gosasa”, as the app’s
  dates say), “maabane” for yesterday, “lehono” for today.
- “gabjale” for now (the glossary’s word): the language data lacks it, so it is the `format.cldr` message
  `relative.now`; write it there as in a sentence.
- AM and PM (`periods.am`, `periods.pm`) and the relative times (“in {0} min.”, “{0} days ago”, “in {0} hours”:
  `format.cldr.relative.*`) are `format.cldr` messages for this language too: keep “AM” and “PM” unless the native
  review gives words, and keep `{0}` exactly as it is in the relative times.
- “Every Monday”, and every other weekday: “beke le beke ka Mošupologo”. No weekday then has to agree with “every”.
- Relative times as `format/cldr.json` has them: “matšatši a 3 a go feta” (3 days ago), “ka morago ga matšatši a 3”
  (in 3 days).


## Capitals in titles and buttons

- Sentence case: “Katišo ye mpsha”, “Diyuniti le dibopego”. Only the first word and names take a capital.
- Days, months and languages take a capital: “Mošupologo”, “Oktobore”, “Sesotho sa Leboa”.
- Tabs and pages quoted in a sentence keep their capital: “go Gae”, “go Dipeakanyo”. The phone’s own “dipeakanyo” has a
  small letter.
- Titles of documents take one capital: “Dipeelano tša tirelo”, “Melao ya maloko”.

## Quotation marks and punctuation

- **“ ”** outside and **‘ ’** inside, as in English and as `quotes` in the glossary.
- A final mark where English has one, none where it has none. No space before “:”, “?” or “!”. The ellipsis is “…”.
- Questions: “Na o nyaka go phumola?” or “Phumola boitšhidullo bjo?” on a short
  title.
- An apostrophe is not needed in normal spelling; don’t write contractions such as “g’a”.
- Digits stay digits and take the noun’s concord before them: “matšatši a 14”, “beke ya bo 3”.
- A count of people takes the concord of the person: “modirelwa o 1”, “badirelwa ba 3”.

## Loanwords

- The Sepedi word where people use it: “kgopelo”, “tsebišo”, “kgatelopele”. A settled loan in Sepedi spelling next:
  “akhaonto”, “khoutu”, “bidio”, “imeile”, “inthanete”, “khalentara”.
- Gym and social-app words with no settled Sepedi form keep English spelling, the English plural and the concords of
  class 9/10: “dumbbell ye boima”, “dumbbells tše pedi”, “reels tša gago”, “likes tše #”.
- The names of lifts and machine exercises stay as gyms say them (“Goblet Squat”, “Lat Pulldown”): they are in `same`.
  Names made of everyday words are translated: “Go kitima mo treadmill”, “Go tshela kgati”.
- Don’t invent a word where an English one is what trainers say, and don’t explain a loan in brackets.
- Shared with Setswana and Sesotho where the three agree (“lenaneo”, “leano”, “kgatelopele”, “sephuthelo”); the `note`
  of a term says where they part.
- “app” and “apps” are the words for an app. English is “Seisimane”.
- Words that stand in few messages and have no glossary entry: another device “sedirišwa”, to bully “go tlaiša”, to
  harass “go hloriša”, self-harm “go ikgobatša”, the rest timer “sešupanako sa boikhutšo”. g1 wrote “nako ya
  boikhutšo” for the timer, which is the rest itself.

## Tone

- Plain, short and warm, as a trainer speaks. Everyday Sepedi rather than radio or legal language.
- Sentences run longer than English. Drop what the screen already shows, and prefer one verb to a noun with “dira”:
  “Beeletša”, not “Dira peeletšo”.
- Say what happened and what to do next: “Go bile le bothata. Lekola kgokagano ya gago ya inthanete gomme o leke gape.”
- No blame about money, missed sessions or weight. “Gana” is for the trainer’s button; a client reads that it cannot
  work now.
- Speak of the body with respect: “mešifa ya marago”, not “marago” alone, in a sentence.
