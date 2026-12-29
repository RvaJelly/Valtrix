# Sesotho (`st`): style guide

For translators and reviewers. Terms are in `i18n/glossary/st.json`; this guide says how to put them into sentences.
**South African spelling**, not that of Lesotho: “kg”, “tj”, “di”, “w” and “y” (“kgopotso”, “ntjha”, “dikwetliso”,
“kwetliso”), never “kh’”, “ch”, “li”, “koetliso”.

## You

- **wena, o, hao** (singular, friendly, decision 15): “O na le kwetliso kajeno”, “mokwetlisi wa hao”. Never the
  respectful plural “lona, le” for one person, and don’t mix the two.
- The object “you” is “o” before the verb: “Re o rometse khoutu.” The object concord is a separate word.
- “Yourself” is the prefix “i-”: “ingodisa”, “ikwetlisa”.
- Voltrix speaks of itself as “re”: “Re tla o romella khoutu.”

## Buttons and sentences without a gendered you

- The language has no grammatical gender: “o”, “mo” and “hae” are he or she, him or her, his or hers. Nothing has to be
  avoided.
- Buttons take the plain imperative singular: “Boloka”, “Hlakola”, “Beheletsa kwetliso”, “Romela kopo”. No “hle” and no
  “ka kopo”.
- Negative command: “O se ke wa …” or “Se …”: “Se kwale leqephe lena.”
- What does agree is the **noun class**. Verbs, adjectives, numbers and possessives follow the noun: “kwetliso e
  ntjha”, “dikwetliso tse 3”, “boikwetliso bo botjha”, “lenaneo le letjha”. A status chip that stands alone follows the
  thing it describes: “E khansetswe” (kwetliso), “Se feletswe ke nako” (sephuthelo). Where one message serves several
  nouns, use the bare participle: “Khansetswe”.
- “Tlelaente” is class 9, so it takes “e” and “ya”, though it is a person: “Tlelaente e amohetse memo”, “tlelaente ya
  hao”. Its pronoun is “yona”, its plural “ditlelaente tse”.
- In a plural, write both forms with their own concords: `one {kwetliso e #} other {dikwetliso tse #}`.
- “Couldn’t …” is “Ha re a kgona ho …”. For something that didn’t load, the thing is the subject: “… ha e a buleha”.
- “sa” before a verb can read as “not” or as “still” (“e sa tlang”: that did not come, or that is still to come). Read
  the sentence both ways, and turn it where the screen does not settle it.

## A named person as the subject

- “{name} o beheleditse kwetliso.”: the class 1 concord “o” fits every person, so a name can be the subject of any verb.
- For the past use the perfect (“o amohetse”, “o o memile”) and in the negative “ha a a …”: “{name} ha a a tla.”
- A message with a named and an unnamed branch changes its concord with the subject: “{name} **o** lefile”, “Tlelaente
  **e** lefile”, “Mokwetlisi wa hao **o** o memile”. Write the whole sentence in each branch.
- After a name, “their” is “hae”: “{name} o fetotse foromo ya hae ya bophelo bo botle.” Never the plural “bona” for one
  person.

## Names that need an affix, a case ending or a possessive

- Nothing is joined to a name. The possessive is a separate concord that follows the thing owned: “leano la {first}”,
  “kwetliso ya {first}”, “sephuthelo sa {first}”, “boikwetliso ba {first}”, “dikwetliso tsa {first}”.
- Do not add “ha” as Sepedi and Setswana add “ga”: “ya ha {first}” means of {first}’s family or home.
- Prepositions are separate too: “le {name}” (with), “ho {name}” (to, from), “ke {name}” (by), “ka {name}” (about).
- No locative ending on a name: “ho {name}”, never “-ng”. A place name takes “ho” too: “ho {place}”.
- A verb whose object is a name needs no object concord: “Mema {name}”. With the name in front, add “mo”: “{name}, o mo
  thibetse.”

## Month and year in a sentence

- Months have one form: use `monthYear` inside a sentence too. “Client since {since, date, monthYear}”: “Tlelaente ho
  tloha ka {since, date, monthYear}”.
- “ka” before a month or a day: “Ha ho lekeno ka {month, date, monthYear}”, “ka {day, date, dayMonth}”.
- The app writes the day first and then the month’s name (“9 Mphalane 2026”, “Mphalane 2026”, since M5e), with the
  Sesotho months (“Pherekgong”, “Mphalane”): never type a month’s name yourself, and use no English month beside them.
- “ka Labohlano” for “on Friday”; “kajeno” today, “hosane” tomorrow, “maobane” yesterday, “hona jwale” now. These four
  are also the `format.cldr` messages the language data lacks: translate them with these words.
- AM and PM (`periods.am`, `periods.pm`) and the relative times (“in {0} min.”, “{0} days ago”, “in {0} hours”:
  `format.cldr.relative.*`) are `format.cldr` messages for this language too: keep “AM” and “PM” unless the native
  review gives words, and keep `{0}` exactly as it is in the relative times.
- “Every Monday”, and every other weekday: “beke le beke ka Mantaha”. No weekday then has to agree with “every”.
- Relative times as `format/cldr.json` has them: “matsatsi a 3 a fetileng” (3 days ago), “kamora matsatsi a 3” (in 3
  days).


## Capitals in titles and buttons

- Sentence case: “Kwetliso e ntjha”, “Diyuniti le dibopeho”. Only the first word and names take a capital.
- Days, months and languages take a capital: “Mantaha”, “Mphalane”, “Sesotho”.
- Tabs and pages quoted in a sentence keep their capital: “ho Lehae”, “ho Ditlhophiso”. The phone’s own “ditlhophiso”
  has a small letter.
- Titles of documents take one capital: “Dipehelo tsa tshebeletso”, “Melao ya ditho”.

## Quotation marks and punctuation

- **“ ”** outside and **‘ ’** inside, as in English and as `quotes` in the glossary.
- A final mark where English has one, none where it has none. No space before “:”, “?” or “!”. The ellipsis is “…”.
- Questions: “Na o batla ho hlakola?” or “Hlakola boikwetliso bona?” on a short title.
- The apostrophe of Lesotho spelling (“’me”, “’na”) is not used: “mme”, “nna”.
- Digits stay digits and take the noun’s concord before them: “matsatsi a 14”.

## Loanwords

- The Sesotho word where people use it: “kopo”, “tsebiso”, “kgatelopele”, “nalane”. A settled loan in Sesotho spelling
  next: “tlelaente”, “akhaonto”, “khoutu”, “vidio”, “imeile”, “inthanete”, “khalendara”.
- Gym and social-app words with no settled Sesotho form keep English spelling, the English plural and the concords of
  class 9/10: “dumbbell e boima”, “dumbbells tse pedi”, “reels tsa hao”, “likes tse #”.
- The names of lifts and machine exercises stay as gyms say them (“Goblet Squat”, “Lat Pulldown”): they are in `same`.
  Names made of everyday words are translated: “Ho matha ho treadmill”, “Ho tlola kgati”.
- Don’t invent a word where an English one is what trainers say, and don’t explain a loan in brackets.
- Shared with Sepedi and Setswana where the three agree (“lenaneo”, “leano”, “kgatelopele”, “sephuthelo”); the `note` of
  a term says where they part (“tlelaente”, “setho”, “memo”, “phomolo”, “tlaleho”).
- A word in English spelling takes the English plural, never “di-”: “apps”, “screenshots”.
- Words that stand in few messages and have no glossary entry: another device “sesebediswa”, to bully “ho sotla”, to
  harass “ho hlorisa”, self-harm “ho ikutlwisa bohloko”, the rest timer “sebali sa phomolo”. g6 wrote “ho hlorisa” for
  bullying and “tlhekefetso” for harassment; g1 “ho intsha kotsi” for self-harm, and for the timer “nako ya phomolo”,
  which is the rest itself.

## Tone

- Plain, short and warm, as a trainer speaks. Everyday Sesotho rather than radio or legal language.
- Sentences run longer than English. Drop what the screen already shows, and prefer one verb to a noun with “etsa”:
  “Beheletsa”, not “Etsa peheletso”.
- Say what happened and what to do next: “Ho bile le bothata. Hlahloba kgokahano ya hao ya inthanete o be o leke hape.”
- No blame about money, missed sessions or weight. “Hana” is for the trainer’s button; a client reads that it cannot
  work now.
- Speak of the body with respect: “mesifa ya marao”, not “marao” alone, in a sentence.
