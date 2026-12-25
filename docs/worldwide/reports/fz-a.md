# FZ-a. English review of the shared, server and store catalogues: report

- **Package.** FZ-a (PLAN.md "#### FZ-a, FZ-b, FZ-c. English review", Train 4, wave 4.1; TRAINS.md at 617f8d6).
- **Branch.** `worldwide-fz-a`, from 617f8d6.
- **Handover commit.** `2bcaecf25611d6b38d4754c0ca0e85b83e45fad4` (after the review; the reviewed handover was `b9ab9ee`).
- **Files.** `i18n/en/{shared,content,format,language,server,store}/**` (11 files) and
  `docs/worldwide/english-changes/fz-a.json`. No code, no test, no snapshot, nothing in `e2e/known.json`.

**Not all of the review is in.** Three messages keep today's English because a test outside this package's files states
it, and the store's "to approve" waits for a file outside it too. All of it is one tested script, ready for the merge
(section 4, item 1). One of the three is the "characters left" default of DECISIONS.md.

## 0. Fix round after the review

- **Blocking finding, `shared/social.json`: right, fixed in part.** `stories.story` now has the curly apostrophe
  (no test states it), with its two entries in `fz-a.json` (`social-stories`, both apps). `comments.lettersLeft`,
  `share.sendFailed` and `stories.storyNew` are **not changed**: `social-keys.test.ts` states their old English. The
  finding offers a loan of that file or a change at the merge; no loan is recorded in TRAINS.md, and the main
  conversation had not answered my request by this handover. Until the merge, a seen story reads with ’ and an unseen one with '.
- **Minor, store "to accept": right, not changed.** It needs `store/listings/en.json`, which is not FZ-a's. It is in the
  same script.
- **Minor, `english-base.test.mjs`: nothing for FZ-a.** It passed in this round's gate; a follow-up for the harness.

## 1. What changed

All 30 files (1,247 messages at the base) were read. Every message already had a note and a fit class.
`errors/app.json`, `native`, `site`, `server/email.json`, `server/calendar.json`, `store/whatsNew.json`,
`legal/chrome.json` and most of `content` needed nothing.

- **English on screen** (`fz-a.json`, 168 entries; 7 messages have `screen` "", as no harness state shows them, so only the unit tests and the checks saw those):
  - "Check your connection and try again." for "Check your internet" and "Check your internet connection" (glossary).
  - "Couldn't" for "Could not", 13 messages. FZ-g left the choice open; "Couldn't" stood in 149 messages, "Could not" in 48.
  - "phone settings" for the phone's own settings: the call screen's and the barcode scanner's button now both read
    "Open phone settings" (19 graphemes; the call label's `max` is 20).
  - Curly apostrophes in `shared.social`: `seeProfile`, `comments.options`, `share.chatsFailed`, `stories.story`.
- **References where a sentence quotes a label, English the same:** Settings (`social.block.*`, `language.picker.later`),
  Automatic (`format.app.page.kept`), the Verified badge (`notices.verified.body`, `unverified.*`), and "Needs you" and
  "Requests" in the coach's store description.
- **TRAINS' items for FZ-a:** `notify.messageText.off` quotes `{@server.push.chat.newMessage}` and
  `messageText.placeholder` is gone; the notes that called Settings a tab are right, and `label.settings` is a `header`
  (`label.notifications` too: it is also a page title). `legal.chrome.part.sections` keeps its `ltr` numbers.
- **Argument kinds:** `money.spoken` `{currency}`, `page.automaticRegion` `{region}` and `zone.usePhone` `{city}` were
  declared `name`, so translators were told "A person's name. Their gender is unknown". They are `text`.
- **Notes:** the template workouts say to write the template's name as its own key does; food notes say "packaging"
  where "pack" could read as a pack of sessions; `farmersCarry` explains its straight apostrophe.

## 2. Checks

UTC, 25 December 2026, on the handover commit.

| Check | Command | Result | Time |
|---|---|---|---|
| Catalogues | `node i18n/tools/check.mjs` | pass: 4,476 messages, 0 errors, 0 warnings | seconds |
| English | `node i18n/tools/check.mjs --locale en` | 0 errors; 15 `digits` warnings, the same as at the base, 11 in the coach's and client's files and 4 in `legal/short.json` (binding) | seconds |
| Glossary | `node i18n/tools/check.mjs --glossary en` | 0 errors, 0 warnings | seconds |
| Gate | `node scripts/worldwide-gate.mjs --strict --workers 2` | pass (exit 0) | 23 min 31 s, to 07:41 |
| English diff, client | `node e2e/run.mjs english --base 617f8d6 --id fz-a --app client --shard 1/2 --workers 2`, then `2/2` | pass: 980 and 979 screens, none flaky | 07:41 to 08:27, 08:27 to 09:15 |
| English diff, coach | the same, `--app coach` | pass: 1,190 and 1,189 screens, none flaky | 09:15 to 10:15, 10:15 to 11:14 |
| Held changes (section 4), not committed | the script below, then `check.mjs`, `--twins`, `build.mjs --store --check`, `store/check.mjs`, `npm test` in both apps (client 355, coach 410) | pass | minutes |
| Held changes, English diff | the same command with `--screens` naming the 43 client and 11 coach screens with these messages | pass: 162 screens | to 07:17 |
| Extra: pseudo-locales, on `b9ab9ee` only | `node e2e/run.mjs sweep --app <app> --screens 'chat-call*'`, `'notify*'` and `'settings*'`, `--locale en-XA --locale ar-XB` | pass: 1,416 screens | 04:46 to 05:21 |

The diff's run passes when the listed changes explain every difference; the entries were made from the words in
`e2e/snapshots/en`, so each entry with a screen (27 screen names) names words that screen showed at the base.

## 3. Readings

- **`shared.notices.report.kept` keeps "Community rules"**, against the glossary. `lib/news.ts` `noticeWords()` shows the
  key only when its English equals the sentence the database stored (`20261015090000_owner_centre.sql`). With a capital R,
  every reader in another language would have got the stored English. This is the "stored value" rule of the spec; the
  note tells translators to use the document's name.
- `shared.chat.call.media.other` keeps "your settings": it shows on phones and in browsers.
- "Connect to the internet" (`legal.chrome.gate.overdue`) and "couldn't reach the internet" (`shared.offline.body`) stay:
  they mean the internet itself.
- `format.app.hours.overlap` keeps "overlaps": two ranges of opening hours, not a clash in the calendar.
- M4c's keys were not touched. In `shared/notices.json` and `server/push.json` only other keys' own lines changed;
  `legal/chrome.json` did not change.

## 4. For the conductor

1. **Three messages held back.** Run the script in section 6 from the repository root. It changes, together:

   | Key in `i18n/en/shared/social.json` | New text | Test lines (both copies of `social-keys.test.ts`) |
   |---|---|---|
   | `comments.lettersLeft` | `{count, plural, one {# character left} other {# characters left}}` | `:171-173` |
   | `share.sendFailed` | `Couldn’t send it. Check your connection and try again.` | `:96` |
   | `stories.storyNew` | `{who, select, named {{name}’s story, new} other {Voltrix member’s story, new}}` | `:193` |

   It also adds their entries to `fz-a.json`, by screen, from `e2e/snapshots/en`. It stops if a text is not there
   exactly as often as expected, so another package's change to these lines shows. Run it before `english --write`.
2. **Store descriptions: "to approve" for "to accept"** (glossary `approve`): in the same script, for the Play
   `fullDescription` messages of `store/listing.json` and the Play, Apple and Microsoft texts of `store/listings/en.json`.
3. **Glossary `differs`.** Done, can be removed: `phoneSettings` (all three), and the `shared.*` keys of `connection`
   except `shared.social.share.sendFailed`. `communityRules` / `shared.notices.report.kept` stands on purpose (section 3).
4. **"Couldn't" or "Could not".** FZ-b and FZ-c own the rest of the 48; the three should agree at the merge. The generated
   `errors/server.json` stays as it is.
5. `coach.frame.title.needsYou` and `.requests` are now quoted by the store text: if FZ-b changes either, the store build
   stops until `store/listings/en.json` says the same.
6. Nothing to add to `e2e/known.json`.
7. The commits carry this session's own trailer (Claude Opus 5.6), as "Notes for Train 4" allows, except `2bcaecf`,
   which carries the Fable 5.1 one by mistake; it was pushed before I saw it, so it stays.

## 5. Left

Items 1 and 2 of section 4. Nothing else of the spec.

## 6. The script for items 1 and 2

```python
# The part FZ-a may not commit: run from the repository root.
import json,glob,os
def sub(p,*prs):
    s=open(p).read()
    for a,b,n in prs:
        assert s.count(a)==n,(p,a,s.count(a)); s=s.replace(a,b)
    open(p,'w').write(s)
sub('i18n/en/shared/social.json',
 ('one {# letter left} other {# letters left}','one {# character left} other {# characters left}',1),
 ('Couldn’t send it. Check your internet and try again.','Couldn’t send it. Check your connection and try again.',1),
 ("{who, select, named {{name}'s story, new} other {Voltrix member's story, new}}","{who, select, named {{name}’s story, new} other {Voltrix member’s story, new}}",1))
for a in('client','coach'):
    sub(f'apps/{a}/tests/social-keys.test.ts',
     ("'1 letter left'","'1 character left'",1),("'0 letters left'","'0 characters left'",1),("'50 letters left'","'50 characters left'",1),
     ('Couldn’t send it. Check your internet and try again.','Couldn’t send it. Check your connection and try again.',1),
     ('"Layla Haddad\'s story, new"',"'Layla Haddad’s story, new'",1))
for p,k in(('i18n/en/store/listing.json',1),('store/listings/en.json',3)):
    sub(p,('sent to your trainer to accept','sent to your trainer to approve',k),('sent to you to accept','sent to you to approve',k))
p='docs/worldwide/english-changes/fz-a.json'; j=json.load(open(p))
C='The glossary’s word (term `character`; DECISIONS.md:60-62).'
def add(app,scr,key,b,a,why): j.append(dict(app=app,screen=scr,key=key,before=b,after=a,why=why,kind='change'))
for a in('client','coach'):
    add(a,'social-comments-counter','shared.social.comments.lettersLeft','letters left','characters left',C)
    add(a,'social-comments-counter-one','shared.social.comments.lettersLeft','letter left','character left',C)
    add(a,'social-share-failed','shared.social.share.sendFailed','Couldn’t send it. Check your internet and try again.','Couldn’t send it. Check your connection and try again.','The glossary’s word: “Check your connection and try again.”, in the same words everywhere (term `connection`).')
    for f in sorted(glob.glob(f'e2e/snapshots/en/{a}/*.json')):
        if "'s story, new" in open(f).read():
            add(a,os.path.basename(f)[:-5],'shared.social.stories.storyNew',"'s story, new",'’s story, new','Curly apostrophe (DECISIONS.md:60-62).')
def store(app,b,a): add(app,'','store.listing.%s.play.fullDescription'%app,b,a,'The glossary’s word for a requested time (term `approve`). Only the store shows it.')
store('client','sent to your trainer to accept','sent to your trainer to approve'); store('coach','sent to you to accept','sent to you to approve')
open(p,'w').write(json.dumps(j,ensure_ascii=False,indent=2)+'\n')
```
