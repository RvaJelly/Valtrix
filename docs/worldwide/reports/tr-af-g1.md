# tr-af-g1: group g1 in Afrikaans

Handover commit: 13f38474950ca4ffc63e81f4aac570b4fd87063e (branch `worldwide-tr-af-g1`, from e29db85).

PLAN.md rule 12 says translation packages write no report file; the package's brief asked for this one.

## What changed

Ten new files, `i18n/tr/af/shared/{account,blocks,calendarLink,chat,food,hold,notices,notify,offline,social}.json`:
608 entries (the group's 561 messages, a repeated English text counted once), all `by: "mt"`. The five
`translate: false` messages of `hold.json` have no entry. No English, code, glossary or style guide changed.

## Checks

| Command | Result | Time |
|---|---|---|
| `node i18n/tools/check.mjs --locale af --group 1` | pass: 608 translated, 0 missing, 0 stale, 0 broken; 0 errors, 25 warnings | about 3 s |

The step 2 row lists no other check; the gate was not run (the conductor runs it after the merge).

## Warnings left for the fixer (25)

Glossary (12), all wrong alarms of the stem match:

- `blocks.leave.title`, `blocks.leave.leave`: leaving a page is “gaan weg”, as the glossary's own note says; “verlaat”
  is for leaving a trainer.
- `calendarLink.intro`, `.google`, `.elsewhere`: “Calendar” is only in the product names.
- `chat.chat.delete.title`, `social.comments.delete`, `social.deleteAsk.title`, `social.menu.deleting`,
  `hold.signedOut.body`: a separable verb split by its object (“Vee opmerking uit”, “Meld weer aan”), as the guide asks.
- `notify.messageText.off`: “message” is in the `{@server.push.chat.newMessage}` reference, which g6 translates.
- `food.scan.intro.title`: “Skandeer strepieskodes” leaves “food” out for room; the text under it speaks of the
  packaging and its calories.

Punctuation (1): `notify.reminder.off`: the › is the English's own path sign, not a quotation mark.

Length (12), by a few characters, where a shorter text would lose meaning or the second “nie”:

- `calendarLink.toast.copied`, `social.share.copied` (“Skakel gekopieer”), `chat.bubble.notSent`,
  `notices.reason.spam`, `hold.maintenance.back` (“Weer oop teen …”; “Terug teen …” is over too).
- `chat.bubble.mine.text`, `.photo`, `.photoCaption`: heard by screen readers, never drawn.
- `social.comments.empty.title`, `social.likers.empty.title`, `social.share.empty.title` (“Nog geen … nie”).
- `social.likers.title`: “Mense wat daarvan hou” is the glossary's wording; “Wie daarvan hou” is shorter if the
  screenshot review finds the header cut.

## Hard choices

- **kcal is “kkal.”**: the glossary says the unit is written as the app's formats write it, and the Afrikaans CLDR pack
  has “kkal.” with its full stop. Groups with calories (`coach/nutrition`, `client/food`, `client/home`) must match.
- **The calorie ring** (12 characters): “oor” can mean both “left” and “over”, so left is “kkal. oor” and over is
  “kkal. ekstra”. The spoken line has room for “bo die teiken”.
- **“They” for one person**: messages from the other person are “Foto ontvang”, “Ontvang: …”, “’n Reel … is met jou
  gedeel”; blocking repeats the name or noun. “julle” only for the two people of a chat.
- **Work in progress** is “tans”: “Laai tans”, “Bel tans…”, “Vee tans uit…”.
- **Spam** is “strooipos”, **to bully** “boelie”, **mute / unmute** “Demp” / “Ontdemp”, **badge** “kenteken”.
- **A quoted button** stands in “ ” (“Gaan na “Meld aan””) though English has no marks: the bare verb would read as part
  of the sentence. Page names stay without marks.
- **Unlike** is “Verwyder like” (screen readers only), beside “Hou hiervan” for Like.
- **“Owner centre”** stays English in `social.owner.open`: the page is English only.
- **The example address** is jy@example.com: a “voorbeeld” domain could belong to someone.
- **“Note from Voltrix”** says “(in Engels)”, as its note asks.

## For the conductor

- Glossary or style guide could add: “kkal.”; “strooipos”; “tans” for work in progress; “kenteken” (the Verified badge);
  the split verbs, so reviewers skip those glossary warnings.
- g6's `content/reportReasons.json` should use the same words for spam, bullying and self-harm (“strooipos”, “boelie”,
  “selfbesering”), and `legal/chrome.json` “Gemeenskapsreëls”.
- Commits carry the trailer this session's settings give (Claude Opus 5.6), not the model name in the brief.
- English changes: none.
