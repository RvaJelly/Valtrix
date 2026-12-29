# Tshivenḓa (`ve`): style guide

For translators and reviewers. Terms are in `i18n/glossary/ve.json`; this guide says how to put them into sentences.
Always write the marked letters **ḓ, ḽ, ṋ, ṱ** and **ṅ**: they are different sounds and can change a word. Never a plain
d, l, n or t in their place, and never another mark.

## You

- **inwi, ni, -ṋu** (“waṋu”, “yaṋu”, “dzaṋu”, “tshaṋu”), to clients and trainers alike. This is the everyday form to any
  adult, and the friendly one of decision 15.
- Not “iwe, u, wau”: to an adult one does not know it is disrespectful. Not “vha, vhone, wavho”: it is the honorific of
  official letters and makes the app distant. Don’t mix the three.
- The object “you” is “ni” before the verb: “Ro ni rumela khoudu.”
- “Yourself” is the prefix “ḓi-”: “ḓiṅwalisa”.
- Voltrix speaks of itself as “ri/ro”: “Ri ḓo ni rumela khoudu.”

## Buttons and sentences without a gendered you

- The language has no grammatical gender: “u/o”, “mu” and “wawe” are he or she, him or her, his or hers. Nothing has to
  be avoided.
- **Buttons** take the bare verb, a command to the app: “Vhulunga”, “Phumula”, “Bhuka mutangano”, “Rumela khumbelo”.
- **Sentences** that ask the person to do something take the ending **-ni**: “Sedzani vhuṱumani haṋu”, “Lingedzani
  hafhu”, “Dzhenisani khoudu”. A bare verb there would sound like an order to a child.
- Negative command: “Ni songo …”: “Ni songo vala siaṱari iḽi.”
- What does agree is the **noun class**. Verbs, adjectives, numbers and possessives follow the noun: “mutangano muswa”,
  “mitangano ya 3”, “nyonyoloso ntswa”, “tshiputelo tshiswa”. A status chip that stands alone follows the thing it
  describes: “Wo khantselwa” (mutangano), “Tsho fhelelwa nga tshifhinga” (tshiputelo). Where one message serves several
  nouns, use the bare form: “Khantselwa”.
- In a plural, write both forms with their own concords: `one {mutangano wa #} other {mitangano ya #}`.
- “Couldn’t …” is “Ho kundelwa u …”, which blames nobody, not “Ro kundelwa u …”.
- “Choose” and “pick” are “nanga”, “nangani”, not “khetha”.
- “Paid” agrees with tshelede (“yo badelwa”) where one text serves a session, a pack and an amount.

## A named person as the subject

- “{name} o bhuka mutangano.”: “u” in the present and “o” in the past fit every person, so a name can be the subject of
  any verb.
- The past is “o” with the plain verb: “{name} o ṱanganedza khumbelo yaṋu.” The negative is “ha ngo …”: “{name} ha ngo
  ḓa.”
- “Khasiṱama” and “mupfumbudzi” are class 1 and take the same concords as a name (“u”, “o”, “ha”, “wa”, “wawe”), so the
  named and the unnamed branch keep one shape: “{name} o badela” and “Khasiṱama o badela”, “{name} ha ngo ḓa” and
  “Mupfumbudzi waṋu ha ngo ḓa”. Never “khasiṱama i” or “khasiṱama ya”. The plurals “vhakhasiṱama” and “vhapfumbudzi”
  take “vha”: “vhakhasiṱama vha khou lindela”, “vhakhasiṱama vhaṋu”.
- Don’t use the honorific plural “vho” for a named client or trainer: “{name} o ni ramba”, not “{name} vho ni ramba”.
  It is respectful, but it reads as several people beside a first name.
- After a name, “their” is “wawe, yawe, tshawe …”: “{name} o shandukisa fomo yawe ya mutakalo.”
- “Muraḓo wa Voltrix” (Voltrix member) is class 3 and takes “wo” and “a u”: “Muraḓo wa Voltrix a u tsha thivhelwa”.

## Names that need an affix, a case ending or a possessive

- Nothing is joined to a name. The possessive is a separate concord that follows the thing owned: “pulane ya {first}”,
  “mutangano wa {first}”, “mitangano ya {first}”, “tshiputelo tsha {first}”, “zwinepe zwa {first}”.
- Prepositions are separate too: “na {name}” (with), “kha {name}” (to, on), “nga {name}” (by), “nga ha {name}” (about),
  “u bva kha {name}” (from).
- No locative ending on a name: “kha {name}”, never “-ni”. A place name takes “ngei”: “ngei {place}”.
- A verb whose object is a name needs no object concord: “Ramba {name}”. With the name in front, add “mu”: “{name}, no mu
  thivhela.”

## Month and year in a sentence

- Months have one form: use `monthYear` inside a sentence too. “Client since {since, date, monthYear}”: “Khasiṱama u bva
  nga {since, date, monthYear}”.
- “nga” before a month or a day: “A hu na mbuelo nga {month, date, monthYear}”, “nga {day, date, dayMonth}”.
- The language data has no Tshivenḓa names, so the `format.cldr` messages give them. Use these everywhere:
  - months: Phando, Luhuhi, Ṱhafamuhwe, Lambamai, Shundunthule, Fulwi, Fulwana, Ṱhangule, Khubvumedzi, Tshimedzi, Ḽara,
    Nyendavhusiku; short: Pha, Luh, Ṱhf, Lam, Shu, Lwi, Lwa, Ṱha, Khu, Tsh, Ḽar, Nye;
  - days from Monday: Musumbuluwo, Ḽavhuvhili, Ḽavhuraru, Ḽavhuṋa, Ḽavhuṱanu, Mugivhela, Swondaha; short: Mus, Vhi,
    Rar, Ṋa, Ṱan, Mug, Swo; one letter (`days.standalone.narrow`, from the short names): M, V, R, Ṋ, Ṱ, M, S;
  - `periods.am` and `periods.pm` stay “AM” and “PM”, as in the other South African languages’ data;
  - “ṋamusi” today, “matshelo” tomorrow, “mulovha” yesterday, “zwino” now, “kana” or.

## Capitals in titles and buttons

- Sentence case: “Mutangano muswa”, “Dziyuniti na dzifomethe”. Only the first word and names take a capital.
- Days, months and languages take a capital: “Musumbuluwo”, “Tshimedzi”, “Tshivenḓa”. The marks stay on capitals: “Ḓ”,
  “Ḽ”, “Ṋ”, “Ṱ”, “Ṅ”.
- Tabs and pages quoted in a sentence keep their capital: “kha Hayani”, “kha Nzudzanyo”. The phone’s own “nzudzanyo” has
  a small letter.
- Titles of documents take one capital: “Nyimele dza tshumelo”, “Milayo ya miraḓo”.

## Quotation marks and punctuation

- **“ ”** outside and **‘ ’** inside, as in English and as `quotes` in the glossary.
- A final mark where English has one, none where it has none. No space before “:”, “?” or “!”. The ellipsis is “…”.
- Questions: “Ni ṱoḓa u phumula?” or “Phumula nyonyoloso iyi?” on a short title.
- No apostrophe in Tshivenḓa words: the sound is written ṅ (“ṅwana”, “ṅwaha”), never n’. An English name keeps its own
  (“Farmer's Carry”).
- Digits stay digits and take the noun’s concord before them: “maḓuvha a 14”.

## Loanwords

- The Tshivenḓa word where people use it: “khumbelo”, “nḓivhadzo”, “mvelaphanḓa”, “mulaedza”. A settled loan in
  Tshivenḓa spelling next: “akhaunthu”, “khoudu”, “vidio”, “imeiḽi”, “inthanethe”, “khalenda”, “bhuka”.
- Gym and social-app words with no settled Tshivenḓa form keep English spelling, the English plural and the concords of
  class 9/10: “dumbbell i lemelaho”, “dumbbells mbili”, “reels dzaṋu”, “likes dza #”.
- The names of lifts and machine exercises stay as gyms say them (“Goblet Squat”, “Lat Pulldown”): they are in `same`.
  Names made of everyday words are translated: “U gidima kha treadmill”.
- Don’t invent a word where an English one is what trainers say, and don’t explain a loan in brackets.
- “app” and “apps” are the words for an app.
- Words that stand in few messages and have no glossary entry: another device “tshishumiswa”, to bully “u shengedza”,
  to harass “u tambudza”, self-harm “u ḓihuvhadza”, the rest timer “tshifhinga tsha u awela”. g1 wrote “u tambudza”
  for bullying and “u dina muthu lu sa fheli” for harassment, and “founu kana khomphiyutha” for the other device.
- “Loading” alone on the screen is “I khou vulea”, not “Lindelani”; a minute is “muthethe”, “mithethe”, not “mineti”;
  to refresh, and to update the app, is “vusuludza”, not “vusulusa” or “khwinisa”.

## Tone

- Plain, short and warm, as a trainer speaks to an adult client: respectful through “ni” and “-ni”, never stiff.
- Sentences run longer than English. Drop what the screen already shows, and prefer one verb to a noun with “ita”:
  “Bhuka”, not “Itani mubhuko”.
- Say what happened and what to do next: “Ho vha na thaidzo. Sedzani vhuṱumani haṋu ha inthanethe ni lingedze hafhu.”
- No blame about money, missed sessions or weight. “Hana” is for the trainer’s button; a client reads that it cannot
  work now.
- Speak of the body with respect: “misipha ya marago”, not “marago” alone, in a sentence.
- A greeting that suits everyone is “Ndi a ni lumelisa”: “Ndaa” and “Aa” show whether the speaker is a man or a woman.
