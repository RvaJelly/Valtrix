# tr-af-g2. Afrikaans (`af`), group g2: report

- **Package.** tr-af-g2 (PLAN.md "Trains 5 to 8", step 2; Train 5, wave A).
- **Branch.** `worldwide-tr-af-g2`, from e29db85.
- **Handover commit.** `a65306bb19016dc76fedd9d8b712ac6d6300fe42`.
- **Files.** Six new files, nothing else: `i18n/tr/af/coach/{booking,calendar,clients,exercises,frame,home}.json`.
- **English changes.** None.

## 1. What changed

All 660 keys of the six files are translated, `by: "mt"` (67 booking, 233 calendar, 103 clients, 61 exercises, 45
frame, 151 home). `groups.json` and the brief count 561 for this group; the check counts 660 keys, none missing.
Messages that are only a `{@key}` reference keep the reference.

The translations come from the author's own knowledge of Afrikaans, by model; no speaker or dictionary was consulted.

## 2. Checks

| Check | Command | Result | Time |
|---|---|---|---|
| The group | `node i18n/tools/check.mjs --locale af --group 2` | pass: 660 translated, 0 missing, 0 stale, 0 errors, 49 warnings | 2026-12-29 05:03 UTC, 3 s |

Also, by a scratch script that is not committed: the messages with arguments were rendered with the real `af` formats
(select branches, counts 0, 1 and 3, one weekday, at most 14 lines a message) and read through. The messages with the
most branches (`form.pack.split`, `form.pack.uses`, `session.bookedBy.line`, `row.spoken`, the download invite) were
therefore not read in every combination. No screen was looked at (step 5).

## 3. Hard choices

- **`coach.calendar.status.cancelled` is "Afgelas".** The limit is 10 characters and the glossary's "Gekanselleer" has
  12. "Kanselleer" fits but reads as a command. Everywhere else it is "gekanselleer", also on the filter chip of a
  client's sessions, so the two words stand for one status.
- **No-show** is "Afwesig" on chips, buttons and counts ("2 afwesig"), and "nie opgedaag nie" where there is room.
- **`appStatus.short.notOnApp` is "Sonder Voltrix".** "Nie op Voltrix nie" has 18 characters, over the limit of 16.
- **`appStatus.left` is "Vertrek".** The glossary's "verlaat" alone on a chip could mean "abandoned".
- **"No notice" is "Geen minimum"**, since it stands beside "Bespreek minstens".
- **"Clear" on Home's updates is "Ruim op"**: the updates are marked as seen, and "Vee uit" is kept for deleting.
- **"Sessions a client can hold" is "Sessies per kliënt op ’n slag".**
- **"they" for one person** is "die kliënt", "hierdie persoon", or left out.
- **"For example" in placeholders is "Bv."**, as the notes allow. Example names: Tygerberg Gym, Sleestoot (sled push).
- **`Exercise library`** is "Oefeningbiblioteek" as a title and "Biblioteek" on the Home shortcut.
- **Android's install warning** ("Meer besonderhede", "Installeer in elk geval") is from memory. Compare it with a phone
  set to Afrikaans.

## 4. Warnings left (49)

| Warnings | Keys | Why |
|---|---|---|
| 36 | `clients.invite.home`, `sentHome` and the three `invite.message.*` (9); `exercises.muscle.*`, `equipment.*`, `library.line` (20); `frame.title.settings`, `notifications`, `privacy`, `units` (5); `home.settings`, `home.sheet.busy` (2) | The words come from `{@…}` references to labels in other groups, not translated on this branch. Expected to go once those groups are merged; run the check again then. |
| 4 | `calendar.form.client.none`, `noneActive`, `spoken`, `form.error.client` | "block time" is matched as blocking a person; the glossary's "blok tyd uit" is used. |
| 4 | `calendar.session.delete`, `session.deleteAsk.title`, `exercises.form.delete`, `form.deleteTitle` | "Vee … uit" is split around its object, as the style guide asks. |
| 2 | `calendar.status.cancelled`, `calendar.row.spoken` (quotes it) | "Afgelas", above. |
| 1 | `calendar.tab.empty.message` | "A free day" is an open day, not the term "free days"; "’n Oop dag." |
| 1 | `calendar.form.pack.split` (length, 69.9 over 61.5) | Wrapping text; "die kliënt se pakket" for "their pack". |
| 1 | `home.join.button` (length, 18.6 over 17.9) | "Sluit aan by video-oproep"; look at it in the screenshot review. |

## 5. For the conductor

1. **Glossary, `cancelled`:** a short form "afgelas" for the 10-character status would clear two warnings and keep the
   other groups on the same word.
2. **Glossary, `delete`:** the check cannot see "Vee … uit" split around its object, in any group.
3. **Native check (KIT-A):** "Afgelas", "Vertrek", "Ruim op", "Sonder Voltrix" and Android's two button names.
4. **PLAN.md rule 12** says translation packages write no report file; the brief asked for this one.
