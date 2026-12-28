# gl-a-1. Glossary and style guide for `zu`, `xh`, `ss`, `nr`, `ts`: report

- **Package.** gl-a-1 (PLAN.md "#### gl-a-1.", Train 5, step 1 of wave A).
- **Branch.** `worldwide-gl-a-1`, from 6f57f41.
- **Handover commit.** `15045b7bacefefb9ec2729aadae32c892530ffc1`.
- **Files.** `i18n/glossary/<l>.json` and `i18n/style/<l>.md` for the five languages: ten new files, nothing else.

## 1. What changed

Each glossary has the 164 terms in the order of `en.json`, `forms` (plurals, concords, locatives, perfects), a `note` on
about 130 terms, 61 `same` entries and `quotes` “”. Each style guide has M5b's nine headings, in order, with a table of buttons,
a table of affixes on names, the possessive by noun class, the date styles that may follow a prefix, and three fixed sentences.

**How sure this is.** The terms are machine choices made from knowledge of the languages. No dictionary, corpus or speaker was
consulted: this sandbox reaches only npm and GitHub. isiZulu and isiXhosa are the surest; siSwati, isiNdebele and Xitsonga
less so. Section 3 lists what native review should read first.

## 2. Decisions that hold in all five languages

- **Workout** is "ukujima" (`ss` "kujima", `ts` "ku jima"), the loan from "gym". It has no plural: count with "ka-". The formal
  verbs (ukuzivocavoca, ukuzilolonga, kutivocavoca, ukuthabulula umzimba, ku tiolola) stay for health texts.
- **Check-in** is "the week's report" (umbiko weviki, ingxelo yeveki, umbiko weliviki, umbiko weveke, xiviko xa vhiki). To keep it
  apart, the noun for reporting a person is "complaint" (isikhalazo, sikhalo, isinghonghoyilo, xivilelo).
- **Paused and suspended** take two verbs, as `en.json` asks: a client "rests" (phumuza, `xh` nqumamisa, `ts` wisisa), an account
  is "stopped" (misa, `nr` jamisa, `ts` yimisa). The pause word shares its root with "rest" in four languages; the notes say so.
- **Plan and program**: ipulani or iplani, against uhlelo, inkqubo, luhlelo, ihlelo, nongonoko.
- **Pack** is iphakheji (`ts` phakeji); a product's packaging is iphakethe, `xh` ipakethe, `ts` phakete.
- **Subscribe** is "bhalisela" (`xh` rhuma, `ts` tsarisela), so making an account is "open an account".
- **Verified** is "checked" (Uhloliwe, U kamberiwile); an email address is "confirmed" with another verb.
- **Updates** is "What's new" (Okusha and so on), not the phones' word for app updates.
- **Active clients** is "current clients": the literal word says hard-working.
- **Earnings** is "money you worked for": the everyday wage words say it has been paid out.

## 3. Hard terms, per language

Nguni differences on purpose are in the notes of the terms.

**isiZulu (`zu`)**
- `exercise` "umvivinyo": the usual word for exercising is a verb; this noun can also be a test, one prefix from "isivivinyo" (trial).
- `habit` "umkhuba": can be a bad habit alone; the note says when to add "emihle".
- `goal` "inhloso" and `target` "ithagethi": "umgomo" is taken by the Terms ("Imigomo").
- `archive` "Faka kungobo yomlando": what phones say, long; chip "Kungobo".
- `earlyAccess`, `ghostMode`: no settled phrase in any of the five; plain descriptions.

**isiXhosa (`xh`)**
- `client` "iklayenti": "umxumi" is official, "umxhasi" also a sponsor.
- `cancelled` "khansela" and `withdraw` "rhoxisa": some phones use "rhoxisa" for Cancel.
- `owe` "utyala", without the noun "ityala" (court case); `paidUp` is "akatyali", as "akanatyala" also says "not guilty".
- `specialty` "ubungcali", `habit` "isiqhelo" and `privacy` "ubucala" differ from isiZulu.

**siSwati (`ss`)**
- `glutes`: the English loan, since the everyday words are blunt. Needs a native choice.
- `archive` "Gcina eceleni" (keep aside): no everyday word.
- `connected` "chumene", `chat` "tingcoco": c for isiZulu's x. `connection` "luchumano".
- `personalTrainer` "umceceshi wemuntfu ngamunye": a description.
- Names take no "u-" and a plain class concord as possessive ("lipulani la-{name}"): a grammar rule to confirm.

**isiNdebele (`nr`)**
- `exercise` "umthabululo": the verb is known, the noun for one exercise is not settled.
- `book` "bhuka": the spelling varies.
- `noShow` "Akakafiki" ("has not come"): the fuller "Akhange afike" is over the chip's 10 letters.
- `glutes`: the English loan, as in siSwati. `connection` "ithungelelwano" is "network".
- Possessives before a name ("laka-", "saka-", "zaka-"): confirm the class forms.

**Xitsonga (`ts`)**
- `exercise` "ntiololo": formed from "tiolola"; not settled.
- `noShow` "A nga tanga" has 11 characters; the 10-letter chip takes "Ku nga ti", in the note and the forms.
- `cancelled` "Khanseriwe" and `booked` "Bukhiwile": chips without their concord, to fit 10 letters.
- `withdraw` "koka", `settings` "malulamiselo", `connection` "vuhlanganisi", `meal` "nkarhi wa swakudya": no single settled word.
- `decline` "ala": three letters, so the stem check on it is loose.

## 4. The `same` list (alike in the five languages)

| Entries | Reason |
|---|---|
| OK, 1RM | used as they are |
| barbell, dumbbell, kettlebell, cable, squat, deadlift, core, cardio, rep | gym words, heard in English |
| reel, reels, story, post, like | social-app words, heard in English |
| carbs | the full word does not fit the chips |
| 44 whole exercise names ("Barbell Bench Press" to "Mountain Climber") | gyms and videos use the English name; listed whole, so that "press" or "back" elsewhere is still checked |

Six exercise names are left out: Treadmill Run, Rowing Machine, Stationary Bike, Jump Rope and Chest Press Machine, which are plain
descriptions to translate, and Deadlift, already in the list as a word.

## 5. Checks

UTC, 28 December 2026, 13:05, on the files of the handover commit.

| Check | Command | Result |
|---|---|---|
| Each glossary | `node i18n/tools/check.mjs --glossary <l>` for `zu`, `xh`, `ss`, `nr`, `ts` | pass: 0 errors, 0 warnings each |
| No key twice; 164 terms; nine headings in PLAN's wording and order, each with text | a scratch script over the ten files, with the tools' own `parseJsonStrict()` | pass, five of five |
| Catalogues, locked mode | `node i18n/tools/check.mjs` | pass: 4,463 messages, English locked, 0 errors, 0 warnings |
| English untouched | `node i18n/tools/provenance.mjs --base 6f57f41 --files "i18n/en/*/*.json"` | pass: 0 added or changed texts |

M5b's own heading check was not in this base: run `--glossary <l>` again after its merge. The strict gate was not run: the
package's checks do not ask for it and no code changed.

## 6. For the conductor

1. **Choice to confirm.** The glossaries keep 44 exercise names in English in all five languages. If the names should be
   translated, take them out of `same` and change the "Exercise names" line of the five guides; gl-a-2 should decide alike.
2. **`one` in isiZulu covers 0** (CLDR). The guide tells translators to show # in that branch.
3. **siSwati and isiNdebele months.** Both take their month names from `format/cldr.json`. The isiNdebele guide needs them without a
   prefix, so that "ngo-{date}" works; siSwati writes dates after a colon. The group that holds that file must follow this.
4. **Loose stem matches.** Short words ("ngena", "phuma", "ala", "sula", "susa") match inside others, so a missing term can pass
   the check. Forms that only made a stem shorter were left out of `forms`; reviewers should not rely on the check for these.
5. **Commit trailer.** The commits carry the model trailer this session was given (Claude Opus 5.6), not the task's.

## 7. Left

Nothing of the spec. English changes: none.
