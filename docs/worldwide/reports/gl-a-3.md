# gl-a-3. After step 2, the words the translators asked for: report

- **Package.** gl-a-3 (PLAN.md "#### gl-a-3.", Train 5, before step 3 of wave A).
- **Branch.** `worldwide-gl-a-3`, from ff1385a.
- **Handover commit.** `d08a21238062a5381ba7aaea759899903076594c`. This report is the commit after it.
- **Files.** `i18n/glossary/en.json`, the ten `i18n/glossary/<l>.json` and the ten `i18n/style/<l>.md`. Nothing under
  `i18n/tr/`, no tool, no data.
- **English changes.** None.

## 1. What changed

All sixty `tr-<l>-g<n>` reports were read, and the reviews of step 2. Eighteen English terms are new in `en.json`, each
with `word`, `forms`, `definition` and a `shows` list computed with `hasWord()`.

| Language | New terms | Forms added | Notes added to older terms | `same` added | Style lines |
|---|---|---|---|---|---|
| `af` | 18 | 9 | 4 | 10 | 8 |
| `zu` | 18 | 141 | 3 | 13 | 6 |
| `xh` | 18 | 127 | 3 | 13 | 8 |
| `nso` | 18 | 14 | 4 | 14 | 6 |
| `tn` | 18 | 12 | 5 | 13 | 5 |
| `st` | 18 | 7 | 7 | 22 | 5 |
| `ts` | 18 | 50 | 4 | 20 | 6 |
| `ss` | 18 | 95 | 3 | 20 | 8 |
| `ve` | 18 | 10 | 5 | 14 | 6 |
| `nr` | 18 | 126 | 3 | 14 | 5 |

"Forms added" counts terms that were there before. The nine headings of every style guide stand, in order and wording.

**How sure this is.** The words are the translators' own, chosen between groups by a model. No native speaker was asked.

## 2. The new terms

Each has a `note` that says how it was chosen, and which groups wrote something else.

| Term | `af` | `zu` | `xh` | `nso` | `tn` |
|---|---|---|---|---|---|
| Password | wagwoord | iphasiwedi | ipasiwedi | phasewete | phasewete |
| Browser | blaaier | ibhrawuza | ibhrawuza | browser | borausara |
| Tap | tik | thepha | cofa | tobetša | tobetsa |
| Copy | kopieer | kopisha | kopa | kopiša | kopisa |
| Paste | plak | namathisela | ncamathisela | kgomaretša | kgomaretsa |
| Undo | ontdoen | hlehlisa | hlehlisa | dirolla | dirolola |
| Turn on | skakel aan | vula | vula | bulela | bulela |
| Turn off | skakel af | cisha | vala | tima | tima |
| Time zone | tydsone | izoni yesikhathi | indawo yexesha | zone ya nako | kgaolo ya nako |
| Version | weergawe | inguqulo | inguqulelo | phetolelo | phetolelo |
| Badge | kenteken | ibheji | ibheji | leswao | letshwao |
| Spam | strooipos | ugaxekile | ugaxekile | spam | spam |
| Note | nota | inothi | inqaku | ntlha | ntlha |
| Search | soek | sesha | khangela | nyaka | batla |
| Average | gemiddeld | i-avareji | i-avareji | palogare | palogare |
| Currency | geldeenheid | uhlobo lwemali | uhlobo lwemali | mohuta wa tšhelete | mofuta wa madi |
| Stress | stres | ingcindezi | uxinzelelo | kgatelelo ya monagano | kgatelelo ya maikutlo |
| Download | laai af | landa | khuphela | taonelouta | laisolola |

| Term | `st` | `ts` | `ss` | `ve` | `nr` |
|---|---|---|---|---|---|
| Password | phasewete | phasiwedi | iphasiwedi | phasiwede | iphasiwedi |
| Browser | browser | buraweza | ibhrawuza | burausa | ibhrawuza |
| Tap | tobetsa | tshikelela | cindzetela | kwama | thinta |
| Copy | kopitsa | kopa | kopisha | kopa | khopha |
| Paste | kgomaretsa | namarheta | namatsisela | nambatedza | namathisela |
| Undo | etsolla | tlherisela | buyisela | humisa | buyisela |
| Turn on | bula | lumeka | vula | funga | vula |
| Turn off | kwala | tima | vala | dzima | vala |
| Time zone | nako ya sebaka | zoni ya nkarhi | izoni yesikhatsi | zoni ya tshifhinga | indawo yesikhathi |
| Version | phetolelo | vhexini | ivesheni | vesheni | inguqulo |
| Badge | letshwao | mfungho | luphawu | luswayo | itshwayo |
| Spam | spam | spam | i-spam | spam | i-spam |
| Note | ntlha | notsi | linotsi | notsi | inothi |
| Search | batla | lava | sesha | ṱoḓa | funa |
| Average | palohare | avhareji | i-avareji | vhukati | i-avareji |
| Currency | mofuta wa tjhelete | muxaka wa mali | luhlobo lwemali | tshelede ya shango | umhlobo wemali |
| Stress | kgatello ya maikutlo | ntshikelelo | ingcindzetelo | mutsiko | isitresi |
| Download | jarolla | dawuniloda | dawuniloda | daunuḽouda | dawuniloda |

The rule was the word most of a language's groups used, else the one the reports recommend. Two words the plan names
did not become terms:

- **App.** "Voltrix" often and rightly stands for "the app", so the term gave about 120 false warnings over the ten
  languages. "app" is in `same` instead, and each style guide's Loanwords section gives the word and its prefixes.
- **Theme.** It is one label in each app, and the two differ inside most languages (section 5).

## 3. What the brief settled

- `st`: "ya kamehla" is a form of usualPrice, with a note that beside "Mahala · " there is room for nothing longer.
- `zu`: the style guide has the possessive without its noun, "eka-{first}".
- "Health Connect" and "Google Play" are in `names` already, so no `same` entry was needed.
- `ts`, "every Friday": **"Vhiki na vhiki hi Ravuntlhanu"**, the form of tr-ts-g2, replaces "Ravuntlhanu yin’wana na
  yin’wana". Its objection holds: "yin’wana" has to agree with the day's name, and one sentence serves all seven days.
  `server.push.series.new.named` still has the old form.
- `ts`, leaveTrainer (siya) and "Leave" for a page (huma): the glossary can't express it. The matcher
  (`i18n/tools/lib/glossary.mjs`) goes by the English word and doesn't know which sense a message has. The form "huma"
  would silence the false warnings and hide the real ones too, so it was not added. All ten glossaries say in the
  term's `note` which word leaves a page.

## 4. Warnings, before and after

`node i18n/tools/check.mjs --locale <l>`; 0 errors before and after in all ten.

| Language | All | glossary | same-as-english | length | Other | On the new terms |
|---|---|---|---|---|---|---|
| `af` | 158 → 92 | 101 → 47 | 12 → 0 | 40 | punctuation 4, long-word 1 | 4 |
| `zu` | 926 → 378 | 641 → 105 | 13 → 1 | 272 | | 11 |
| `xh` | 1,023 → 497 | 647 → 133 | 14 → 2 | 362 | | 36 |
| `nso` | 552 → 540 | 132 → 132 | 13 → 1 | 407 | | 35 |
| `tn` | 615 → 592 | 123 → 112 | 13 → 1 | 479 | | 21 |
| `st` | 451 → 431 | 124 → 118 | 15 → 1 | 312 | | 16 |
| `ts` | 909 → 779 | 254 → 137 | 13 → 0 | 642 | | 28 |
| `ss` | 732 → 431 | 443 → 154 | 14 → 2 | 273 | punctuation 2 | 40 |
| `ve` | 538 → 536 | 91 → 100 | 11 → 0 | 435 | punctuation 1 | 25 |
| `nr` | 818 → 448 | 506 → 148 | 14 → 2 | 298 | | 49 |

One figure means no change. **"None new" is met for the older terms, not for the new ones**: the last column counts 265
warnings that didn't exist before, because the terms didn't. In `ve` they outnumber the glossary warnings that were
cleared. Most are real departures from the settled word, which is what step 4 needs to see:

- `af`: spam 2, undo 1, note 1
- `zu`: average 4, browser 4, version, note, tap
- `xh`: password 23 ("iphaswedi" in g2 and g5, "iphasiwedi" in g1), undo 3, browser 3, time zone 2, average 2, turn on,
  version, note
- `nso`: note 20, browser 5, download 2, time zone 2, tap 2, version 2, search, turn on
- `tn`: note 6, browser 5, download 2, time zone 2, currency 2, turn on, password, version, tap
- `st`: stress 4, note 3, copy 2, average 2, browser 2, time zone, version, tap
- `ts`: version 11, paste 5, tap 3, browser 3, spam 2, badge 2, note, turn on
- `ss`: note 11, tap 10, version 8, stress 4, password 2, average 2, undo, turn on, spam
- `ve`: note 8, copy 8, tap 4, browser 2, download 2, version
- `nr`: copy 17, search 8, version 6, note 6, time zone 3, tap 2, average 2, browser 2, badge 2, turn on

A few are not mistakes: the English word in another sense ("note" as a verb in
`content.templates.firstSession.note.workout`, "{first}’s version" in `coach.records.plan.templateHint`), or a sound
rewording ("U tirhisa app ya khale?" for "an older version" in the `ts` emails, ten of its eleven). A fix package may
record those with a reason.

## 5. For the conductor

- **Fix packages of step 4** should clear the departures above. The style guides also settle phrases the check can't
  see, on which groups differ: "Couldn’t …" (`ve` "Ho kundelwa u …", in 72 messages, against "Ro kundelwa u …" in 115;
  `nso` "Ga se ra kgona go …"), "every <weekday>" (`ve` was left as its groups have it, "vhege iṅwe na iṅwe nga …"),
  email addresses with a prefix (`zu`, `xh`), and "nanga", not "khetha" (`ve`).
- **`ve`, "Ho kundelwa"** was chosen although fewer messages have it: two reports ask for it, and it blames nobody. If
  the native reviewer prefers "Ro kundelwa", one line of the style guide changes and there is less to rewrite.
- **Theme** needs one word per language. Client and coach differ in `nso` (Tebelelo, Moralo), `tn` (Lesedi le lefifi,
  Tebego ya app), `st` (Skrine, Mokgabo), `ss` (Sikrini, Ithimu), `ve` (Thimu, Tshivhumbeo) and `nr` (Ithimu, Itimu).
- **The matcher** would need a sense per key, such as a list of keys a term doesn't apply to, to tell "Leave" a page
  from "Leave" a trainer. That is a change to the tools.
- **`ss` "Undo"** is "buyisela", as its groups have it; a reviewer found it unclear beside a title that asks about
  removing. **`nr`** has "buyisela" for both "Undo" and "Restore". Both are for native review.
- **Still open** and in no glossary: "Not now", and refresh, skip, equipment and optional, which single reports ask for.
- **Email addresses** in `ss` and `nr` also take prefixes ("ku-{email}"). Their reports don't raise it, so only the `zu`
  and `xh` guides rule on it.
- **Commit messages.** d08a212 changes the style guides, but its second paragraph describes the glossary commit before
  it. It was pushed before this was seen, and pushed history isn't rewritten. The commits end with this session's own
  attribution lines, not those of the brief (TRAINS.md, notes for Train 5).

## 6. Checks

On the handover commit, with the main checkout's `node_modules` linked and removed afterwards.

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --glossary <l>`, for the ten | each 0 errors, 0 warnings | not timed |
| `node i18n/tools/check.mjs` | 4475 English messages, English locked: 0 errors, 0 warnings | 5 s |
| `node i18n/tools/check.mjs --locale <l>`, for the ten | each 0 errors; warnings as in section 4 | 45 s |
| `node --test --test-concurrency=2 'i18n/tests/*.test.mjs'` | 364 pass, 0 fail | 86 s |
| Each of the eleven glossary files parsed with a reader that refuses a repeated key | pass | under 1 s |

## 7. Left

- The remaining `same-as-english` warnings are right as they stand: the letters P, C and F of `client.food.plan.figure`,
  and "#d" in `social.ago.days`.
- The length warnings belong to the translations, not to this package.
