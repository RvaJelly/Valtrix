# gl-a-3. After step 2, the words the translators asked for: report

- **Package.** gl-a-3 (PLAN.md "#### gl-a-3.", Train 5, before step 3 of wave A).
- **Branch.** `worldwide-gl-a-3`, from ff1385a.
- **Handover commit.** `51d89aac97cda4267ab024f9bb441e59f1c23d76`. This report is the commit after it.
- **Second version.** The first (handover d08a212) came back with seven findings; section 0 has what was done.
- **Files.** `i18n/glossary/en.json`, the ten `i18n/glossary/<l>.json` and the ten `i18n/style/<l>.md`. Nothing under
  `i18n/tr/`, no tool, no data.
- **English changes.** None.

## 0. The review's findings

All seven were checked against the files and are right.

1. **`update`** is a term, in all ten glossaries. `af` is "opdateer", since every group's noun is "opdatering"; `ve` is
   "vusuludza". One departure from the proposed fix: the English forms are "being updated" and "updated our", not
   "updated" and "updates". Those two would also match "Session updated" and the heading "Updates" (news), which most
   languages rightly say with another word. Each note gives the word for both of those senses.
2. **`load`, `refresh` and `minute`** are terms too. Section 2 now has an outcome for every word the plan names. The
   words that stand in a few messages only (another device, bullying, harassment, self-harm, the rest timer) are one
   line in each style guide. `ve.md` also rules on "Loading" alone, minute and refresh.
3. **"kkal."** has its point in `af.md` and in the `calories` note. Step 4 has ten messages to change. Six of g4 lack
   the point: `client.food.diary.kcal`, `.diary.rowSpoken`, `.plan.figure`, `.custom.energyUnit`,
   `client.home.today.kcal` and `.today.kcalSpoken` (in `client.food.custom.kjIs` the sentence's own point serves). Four
   of g3, which the review didn't mention, say "kcal": `coach.nutrition.plan.kcalField`, `.plan.macroSum`,
   `.diary.daySpoken` and `.diary.foodSpoken`.
4. `ve` `undo`: "humisea" is gone.
5. `turnOn` in `xh`, `nr` and `ss` says "Most groups" and names the group that wrote another word.
6. Notes that said one thing twice say it once, in all ten languages (also `join`, `exercise` and `blockPerson`).
7. `st` "kwetliswe" and `ss` "ceceshe" are gone from `trainWith`. Seven warnings are back in `st` and four in `ss`, for
   step 4. In `ss` the older form "umceceshe" still shortens to a stem that matches "umceceshi"; it was there before
   this package and was left.

## 1. What changed

All sixty `tr-<l>-g<n>` reports were read, and the reviews of step 2. Twenty-two English terms are new in `en.json`, each
with `word`, `forms`, `definition` and a `shows` list computed with `hasWord()`.

| Language | New terms | Forms added | Notes added to older terms | `same` added | Style lines |
|---|---|---|---|---|---|
| `af` | 22 | 9 | 5 | 10 | 9 |
| `zu` | 22 | 141 | 3 | 13 | 7 |
| `xh` | 22 | 127 | 3 | 13 | 9 |
| `nso` | 22 | 14 | 4 | 14 | 7 |
| `tn` | 22 | 12 | 5 | 13 | 6 |
| `st` | 22 | 6 | 7 | 22 | 6 |
| `ts` | 22 | 50 | 4 | 20 | 7 |
| `ss` | 22 | 94 | 3 | 20 | 9 |
| `ve` | 22 | 10 | 5 | 14 | 8 |
| `nr` | 22 | 126 | 3 | 14 | 6 |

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
| Update (the app) | opdateer | buyekeza | hlaziya | mpshafatša | ntšhwafatsa |
| Load | laai | layisha | layisha | laiša | laisa |
| "Loading", alone | Laai tans | Iyalayisha | Iyalayisha | E a laiša | E a laisa |
| Refresh | verfris | vuselela | hlaziya | mpshafatša | ntšhwafatsa |
| Minute | minuut | iminithi | umzuzu | motsotso | motsotso |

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
| Update (the app) | ntjhafatsa | pfuxeta | buyeketa | vusuludza | vuselela |
| Load | buleha | layicha | layisha | vula | layisha |
| "Loading", alone | E a bulwa | Swa layicha | Kuyalayisha | I khou vulea | Kuyalayishwa |
| Refresh | ntjhafatsa | pfuxeta | vuselela | vusuludza | vuselela |
| Minute | motsotso | minete | umzuzu | muthethe | umzuzu |

The rule was the word most of a language's groups used, else the one the reports recommend. Update and refresh share a
word in seven languages; `af`, `zu` and `ss` keep them apart.

**Every word the plan names, and its outcome:**

| Word | Outcome |
|---|---|
| password, time zone, undo, tap, turn on and off, badge (also the Verified badge), browser, version, spam | a term |
| minutes, loading | terms of the second version: `minute` and `load` |
| app | no term. "Voltrix" often and rightly stands for "the app", so the term gave about 120 false warnings over the ten languages. "app" is in `same`, and each style guide's Loanwords section gives the word and its prefixes |
| kcal | no term. The unit follows the app's formats: "kcal" in nine languages, "kkal." in `af` (style guide and `calories` note) |
| device, bully, self-harm, the rest timer | no term: at most a few messages each. One line in each style guide's Loanwords section gives the words, with harassment beside bullying, and names the groups that differ |

Words the plan doesn't name but the reports ask for: update and refresh are terms; theme is not (section 5).

Where the groups differed on the style-guide words, the choice is thin: one group against another, in one to three
messages. **These are safety texts, so they should go to a native reader first:** bullying in `af`, `xh`, `tn`, `st`,
`ve` and `nr`; harassment in `st`, `ve` and `nr`, where one group's word for harassment is another's for bullying; and
self-harm in `tn` and `st`.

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
| `af` | 158 → 102 | 101 → 57 | 12 → 0 | 40 | punctuation 4, long-word 1 | 14 |
| `zu` | 926 → 381 | 641 → 108 | 13 → 1 | 272 | | 14 |
| `xh` | 1,023 → 499 | 647 → 135 | 14 → 2 | 362 | | 38 |
| `nso` | 552 → 543 | 132 → 135 | 13 → 1 | 407 | | 38 |
| `tn` | 615 → 596 | 123 → 116 | 13 → 1 | 479 | | 25 |
| `st` | 451 → 443 | 124 → 130 | 15 → 1 | 312 | | 21 |
| `ts` | 909 → 785 | 254 → 143 | 13 → 0 | 642 | | 34 |
| `ss` | 732 → 451 | 443 → 174 | 14 → 2 | 273 | punctuation 2 | 56 |
| `ve` | 538 → 559 | 91 → 123 | 11 → 0 | 435 | punctuation 1 | 48 |
| `nr` | 818 → 452 | 506 → 152 | 14 → 2 | 298 | | 53 |

One figure means no change. **"None new" is met for the older terms, not for the new ones**: the last column counts 341
warnings that didn't exist before, because the terms didn't; 76 of them are on the four terms of the second version.
**In `ve` the total is higher than before (538 → 559)**, so the spec's "fewer warnings" isn't met there: its groups
differ most on update and minute. In `nso`, `st` and `ve` the glossary warnings alone went up. Most of the 341 are real
departures from the settled word, which is what step 4 needs to see:

- `af`: spam 2, undo 1, note 1; update 10 (9 of them "werk … by")
- `zu`: average 4, browser 4, version, note, tap; update, load, minute
- `xh`: password 23 ("iphaswedi" in g2 and g5, "iphasiwedi" in g1), undo 3, browser 3, time zone 2, average 2, turn on,
  version, note; update 2
- `nso`: note 20, browser 5, download 2, time zone 2, tap 2, version 2, search, turn on; update 3
- `tn`: note 6, browser 5, download 2, time zone 2, currency 2, turn on, password, version, tap; update 4
- `st`: stress 4, note 3, copy 2, average 2, browser 2, time zone, version, tap; update 3, load 2
- `ts`: version 11, paste 5, tap 3, browser 3, spam 2, badge 2, note, turn on; update 3, load 2, minute
- `ss`: note 11, tap 10, version 8, stress 4, password 2, average 2, undo, turn on, spam; update 14, load 2
- `ve`: note 8, copy 8, tap 4, browser 2, download 2, version; update 11, minute 7, load 3, refresh 2
- `nr`: copy 17, search 8, version 6, note 6, time zone 3, tap 2, average 2, browser 2, badge 2, turn on; update 3, load

Not mistakes, on `update`: `coach.home.updates.more` in all ten languages ("more updates" there is news, but its English
has the singular too), and the quoted "Update" button of Google Play and Android in `legal.chrome.update.playNote` and
`.downloadNote`, which most languages keep in English. "Load more" said as "See more" (`st`, `ts`, `ss`, `nr`) is sound
too.

A few others are not mistakes: the English word in another sense ("note" as a verb in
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
- **Still open** and in no glossary, though two or more languages' reports ask for each: "Not now" (`xh`, `tn`, `nr`), skip
  (`nso`, `ss`, `ve`, `nr`), equipment (`nso`, `st`, `ts`, `ss`), optional (`xh`, `nso`, `nr`), and page, photo, any day,
  install, move, edit, region, fingerprint, unlock and discard. With twenty-two terms the plan's "about ten to twenty" is
  already passed, so they were left; the step 3 reviewers should not read their absence as agreement between groups.
- **Email addresses** in `ss` and `nr` also take prefixes ("ku-{email}"). Their reports don't raise it, so only the `zu`
  and `xh` guides rule on it.
- **The site test.** `npm test --prefix site` fails on one test of `site/tests/languages.test.mjs` ("today’s Afrikaans and
  Arabic files are what their seeded translations give"), and fails the same way on the train base ff1385a. The
  invite page quotes two of the app's labels by reference, "I have an invite code" and "Home". Step 2 translated those
  labels, and the kept `site/src/i/l/af.json` still has them in English. It isn't this package's file, and the strict
  gate stops there until it is settled.
- **The language suite.** `node e2e/run.mjs suite language` fails for the client in `en`, `en-XA` and `ar-XB` on "language
  invite /i/K7QM2XJ9?l=af: html lang went back to af, not <locale>". The same three fail on ff1385a, run on this machine.
- **Commit messages.** d08a212 changes the style guides, but its second paragraph describes the glossary commit before
  it. It was pushed before this was seen, and pushed history isn't rewritten. The commits end with this session's own
  attribution lines, not those of the brief (TRAINS.md, notes for Train 5).

## 6. Checks

On the handover commit, with real installs in both apps, `site`, `i18n` and `e2e`, removed afterwards.

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --glossary <l>`, for the ten | each 0 errors, 0 warnings | 6 s |
| `node i18n/tools/check.mjs` | 4475 English messages, English locked: 0 errors, 0 warnings | 5 s |
| `node i18n/tools/check.mjs --locale <l>`, for the ten | each 0 errors; warnings as in section 4 | 86 s |
| `node --test --test-concurrency=2 'i18n/tests/*.test.mjs'` | 364 pass, 0 fail, 0 skipped | 133 s |
| Each of the eleven glossary files parsed with a reader that refuses a repeated key | pass | under 1 s |
| `node scripts/worldwide-gate.mjs --strict --workers 2` | **failed at `npm test --prefix site`**, 124 of 125 tests; the 23 checks before it pass. The base fails the same test (section 5) | 5 min 30 s |
| The gate's 16 checks after it, with `--only` | 15 pass; **`suite language` fails**, 3 failures. The base fails the same three (section 5) | 20 min |

So the strict gate doesn't pass on this branch, and can't on its base: both failures come with step 2's translations. No
app, build or harness file reads the glossaries or style guides.

## 7. Left

- The remaining `same-as-english` warnings are right as they stand: the letters P, C and F of `client.food.plan.figure`,
  and "#d" in `social.ago.days`.
- The length warnings belong to the translations, not to this package.
