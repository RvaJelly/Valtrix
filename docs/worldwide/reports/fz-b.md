# FZ-b. English review, coach namespace: report

- **Package.** FZ-b, Release C Train 4, wave 4.1 (docs/worldwide/PLAN.md, "FZ-a, FZ-b, FZ-c. English review").
- **Branch.** `worldwide-fz-b`, from `617f8d6`. Commits: `dbe2b45` (the English), `ecaf401` (notes, the list of
  English changes), `e1e1a01` (one entry of the list), `4223ab2` (the first report). The fix round: `5aa58fa`
  (three labels by reference) and `7235016` (the two tests). This report is committed alone after them.
- **Handover commit.** `7235016d7ef978772229046c1cde2c72bfa03429` (the first handover was `e1e1a01`). The strict gate passes
  on it by itself.
- **Files.** The 13 catalogues of `i18n/en/coach/` and `docs/worldwide/english-changes/fz-b.json`. No app code.
- **Outside Owns.** `apps/coach/tests/money-words.test.ts` and `apps/coach/tests/settings-keys.test.ts`, only the
  assertions that pinned the old English, under the loan in TRAINS.md, "Loans (wave 4.1)" (`b5028fc` on
  `worldwide-merge-4`).

## The review's findings (fix round, 25 December)

1. **Blocking: four coach tests pinned the old English.** Fixed in `7235016` with the patch this report used to carry,
   unchanged. The conductor has nothing left to apply.
2. **Minor: `coach.programs.give.alongside` wrote "Plan" as plain words.** Fixed: `{@coach.records.tab.plan}`.
3. **Minor: "Ghost mode" and "Voltrix member" as plain words.** Fixed in the five messages named, with
   `{@coach.settings.visibility.ghost.title}` and `{@coach.settings.blocked.member}`. `coach.settings.blocked.unblocked`,
   which the review did not name, had the same words and is changed too. `coach.social` still has "Voltrix member" once
   as plain words, at the top of the stories viewer: there it stands alone as the name and quotes nothing.

The seven messages read the same in English; each has an `assembled` entry, and its note says the label is quoted by
reference.

## 1. What changed

**Glossary's words.** "Chats" (tab and page title), "Units and formats" (page title, a reference to
`format.app.page.title`), "Bank transfer" for EFT, "Workout history" for "Workout log", "Save to your programs" for
"Save as template", "Final week", "No active subscription", "Community Rules", "Mark as active" quoted in place of
"Unpause", "clashes with" for "overlaps", "declined your invite", "You're not connected", "To train clients".

**Sentences by kind.** "Paid in cash", "Paid by bank transfer", "Paid by card", "Paid another way" in the paid line,
the toast, the pack line and the spoken names of the buttons (which start with the button's word: "Other: paid another
way"). "Free sessions" in place of "Free a session" on Settings. The clash lines have a sentence of their own when the
other booking has no name. The app lock's failure starts with a capital for each kind of unlock.

**Other wording.** "Couldn't" for "could not" throughout coach, "Check your connection" for "Check your internet
(connection)", curly apostrophes, "Remove workout", numbers in words in two nutrition examples, "Welcome back" when the
name is unknown.

**Same English, better messages.** Real plurals in 5 messages; `{@key}` references where a sentence quotes a label
(booking, calendar, clients, home, money, nutrition, programs, records, settings, social). The notes that described the
old words were updated. Every coach message has a `fit`, and every one with arguments or up to three words has a `note`.

**English changes.** `fz-b.json` holds 483 entries: 428 on 225 coach screens, 27 of wording no harness screen shows
(`"screen": ""`), and 28 `assembled` ones (reference or plural only; the English reads the same). No client screen.

## 2. Checks

At `7235016`, 25 December 2026, UTC. The machine was shared (load about 7).

| Check | Result | When |
|---|---|---|
| `node i18n/tools/check.mjs` | pass: 4,477 messages, 0 errors, 0 warnings | 07:39 |
| `node i18n/tools/check.mjs --locale en` | pass: 0 errors, 13 digits warnings (2 coach, "MP4") | 07:39 |
| `node i18n/tools/check.mjs --twins`, `--glossary en` | pass: 153 listed, 0 differ; 0 errors, 0 warnings | 07:39 |
| `node i18n/tools/provenance.mjs --base 617f8d6 --files <the 13> --changes docs/worldwide/english-changes/fz-b.json` | pass: 104 texts, 0 neither | 07:39 |
| `npm test` in `apps/coach` | pass: 410 of 410 | 07:39 |
| `node scripts/worldwide-gate.mjs --strict --workers 2` (with both apps' type checks, lint and tests) | pass: every check, 25 min 16 s | 07:39 to 08:04 |
| `node e2e/run.mjs english --base 617f8d6 --id fz-b --app coach --shard 1/2 --workers 2` | pass: 1,190 the same | 08:05 to 09:08 |
| the same, `--app coach --shard 2/2` | pass: 1,189 the same | 09:08 to 10:07 |
| the same, `--app client`, both shards | **not run again**; passed before the fix round, 980 and 979 the same | 02:23 to 04:27 |
| `node e2e/run.mjs sweep --app coach --locale en,en-XA,ar-XB --width 360` for `money-*`, `records-plan*`, `calendar-*` | **not run again**; passed before the fix round | 24 December, 22:25 to about 23:02 |

The client diff was not run again because nothing in the client app changed: its 29 generated i18n files are byte for byte
the same from the catalogues of `ecaf401` and of `7235016`, and no client file differs between the two. The fix round
touched no message of the swept screens.

## 3. Left

- The two coach digits warnings ("MP4"): the allow-list is in `i18n/tools/lib/checks.mjs`.

## 4. For the conductor

1. The two test files are in the branch (the loan above): do not apply the old patch again at the merge.
2. `DIGIT_ALLOW` needs "MP4" for `coach.programs.video.error.type` and `coach.social.media.format` (and
   `client.social.media.format`).
3. `client.settings.calendar.inCoach` should take `{@coach.settings.rows.calendar.title}` for the coach app's row,
   "Calendar link", which keeps its ordinary space (FZ-c's file).
4. Coach now says "couldn't" and "Check your connection". FZ-a and FZ-c should settle alike: "could not" stood in 13
   shared and 37 client messages at the base, "Community rules" in shared and client texts, "Check your internet" in shared,
   and the client app's unlock failure starts in lower case for the same reason as the coach's did.
5. A code change, not made: `coach.money.prices.ownSpoken` says "Free a session" when a client's own price is free,
   because the page passes "Free" as the price (`prices.tsx`, about line 293). It needs a code argument (FX-b).
6. A comment in the coach client-money page (`clients/[id]/money.tsx`, line 85) still quotes "paid by Cash".
7. `e2e/snapshots/en` needs `english --write` after the merge: 225 coach screens read differently.
