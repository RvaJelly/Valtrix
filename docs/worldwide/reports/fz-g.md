# FZ-g. The English glossary: report

- **Package.** FZ-g (PLAN.md "#### FZ-g. The English glossary", Train 4, wave 4.0; TRAINS.md at 215aca9).
- **Branch.** `worldwide-fz-g`, from 215aca9.
- **Handover commit.** `059a1c892376d1c6191290873c67eb0a72476fb8`.
- **Files.** `i18n/glossary/en.json`, new; nothing else.

## 1. What changed

`i18n/glossary/en.json`: 164 terms (DESIGN 13.2 says about 150) and 27 names. Each term has the word every catalogue
uses, its other English forms, a definition and keys where it shows. Definitions name the other meanings of a word (a
"pack" of sessions and a product's pack, "Back" the muscle and the button), because the translators read them.

- **Names.** The inventory's list (`coach-texts.md` "Names that stay as they are"), and Health Connect, Google, Android,
  iPhone and Windows, which the catalogues also use. findahelpline.com reaches the screen as an argument, so no
  catalogue holds it.
- **Names or words (the inventory left five open).** "Reels", "Stories", "Ghost mode" and "Verified" are words, with
  terms: a language may still keep "Reels" through its `same` list. "Owner centre" is a name, as that part of the app
  stays in English (decision 19).
- **Template names.** Foundations, Strength Base and Glutes and Legs are terms that name the workout keys repeating
  them (TRAINS.md, Train 1's follow-up for FZ-g).
- **Left out on purpose.** Words that mostly show in another sense, such as "Free" as a price and "Back" as a pose: the
  checker matches words, so each would warn wrongly in every language. Their notes tell the meanings apart.
- **Broad words kept.** "session", "book", "set", "done", "cancel" and "leave" also match other senses, so
  `--locale <code>` will give some false `glossary` warnings. A reviewer records a reason for them.

## 2. For wave 4.1: where the catalogues differ

28 terms have `differs`. The wording on the right is a suggestion; the reviewer writes the English and its
`english-changes` entry.

| Term | Keys that differ | Suggested English |
|---|---|---|
| `trainer` | `coach.start.plan.headline.back`; `client.settings.trainers.title` | "Welcome back" without a name; "Your trainers" |
| `specialty` | `client.trainers.page.specialises` | "Specialties" |
| `yearsOfExperience` | `client.trainers.page.facts` | "5 years of experience" (DECISIONS) |
| `city` | `client.trainers.list.townTitle`, `.townSpoken`, `.allTownsSpoken`, `.allTowns`, `.empty` | "city" for "town", as the trainer's profile field and the search field say |
| `connected` | `client.trainers.settings.goneMessage`, `client.trainers.invite.declineBody`, `client.health.consent.seen`, `coach.records.invite.declinedBody` | "connected" for "linked" |
| `approve` | `store.listing.client.play.fullDescription`, `store.listing.coach.play.fullDescription` | the booking line only: "sent to your trainer to approve", "sent to you to approve"; "accept their invite" stays |
| `decline` | `coach.records.invite.declined` | "{first} declined your invite" |
| `markAsActive` | `coach.records.booking.paused` | "Unpause {first}" names no button: quote `{@coach.records.more.active}` |
| `restore` | `client.trainers.settings.archived` | "if they restore you" for "if they make you active" |
| `done` | `client.workouts.plan.past.emptyMessage` | "Done" for "Finished", if it reads well: "Past sessions show up here." also does |
| `clash` | `coach.calendar.form.time.taken`, `coach.calendar.form.overlap` | "clashes with" for "overlaps" |
| `notPaid` | `errors.server.sessionMarkedPaidMark` | generated, stays (below) |
| `paidInCash`, `paidByCard`, `bankTransfer` | `coach.money.pay.paidLine`, `.methodSpoken`, `.toastPaid`, `coach.money.client.packLine` | "Paid in cash", "Paid by card", "Paid by bank transfer" written out per branch: the `{@...method}` references give "Paid by Cash" |
| `bankTransfer` | `coach.money.method.eft`, `coach.calendar.session.payment.paidOn` | "Bank transfer" |
| `subscription` | `coach.settings.subscription.spokenNone`, `coach.settings.plan.none`; `errors.server.planEndedSubscribeAgain`, `.voltrixCoachPlanIsnt` | "No active subscription"; the two server texts are generated and stay |
| `voltrixTemplate` | `coach.records.plan.saveTemplate` | "Save to your programs": it saves there, not to the templates |
| `workoutHistory` | `coach.records.log.title` | "Workout history" |
| `finalWeek` | `client.workouts.plan.program.line`, `.spoken`, `coach.records.plan.programLine` | "Final week" (DECISIONS) |
| `food` | `client.home.tab.nutrition` | "Food" (DECISIONS) |
| `chat` | `coach.frame.tab.chat` | "Chats", as the client's tab |
| `communityRules` | `client.social.post.rules.title`, `coach.social.post.rules.title`, `shared.notices.report.kept` | "Community Rules" |
| `account` | `client.start.signUp.existing`, `client.start.welcome.trainer.link` | "Voltrix Coach account" for "Voltrix Coach login" and "Coach login" |
| `phoneSettings` | `shared.food.scan.blocked.phone`, `shared.food.scan.openSettings` | "your phone settings", "Open phone settings": "Settings" with a capital is Voltrix's page |
| `privacy` | `client.home.frame.title.privacy` | "Privacy" (DESIGN 14, short titles) |
| `unitsAndFormats` | `coach.frame.title.units`, `client.home.frame.title.units` | "Units and formats": the row that opens the page says so |
| `connection` | 20 keys with "Check your internet" or "Check your internet connection" | "Check your connection and try again.", as 55 other keys |
| `character` | `shared.social.comments.lettersLeft` | "{count} characters left" (DECISIONS) |

- **Generated texts.** `errors/server.json` has no reviewer. Its three keys stay; the definitions tell translators which
  word to use for them.
- **Different on purpose, not in `differs`.** The client reads "Missed" where the trainer reads "No-show" (the note of
  `client.booking.status.noShow` says so); "free days" in store builds for "free trial"; "weekly sessions" to the client
  for a "repeat booking"; "can't take you on right now" for a declined request.
- **Style, not terms.** "Could not" (48 messages) stands beside "Couldn't" (149). The reviewers may settle on one.
- **"Pack" in the food pages.** `coach.nutrition.check.scanHint`, `client.food.add.scanDetail` and
  `shared.food.scan.intro.body` mean a product's packaging. Their notes should say so.

## 3. The freeze questions TRAINS.md left to FZ-g

These are decisions; the code is the conductor's.

1. **"midnight" inside messages: yes.** DECISIONS names "midnight" on 12-hour clocks without an exception. On an English
   12-hour clock the message time argument should write 00:00 as `format.app.time.midnight`, as `time24()` does. M4a's
   range argument needs the same, as `timeRange()` does in both apps' `lib/format.ts`. After M4a merges, before FZ-lock.
2. **A date with its year when it is another year (`dayMonthShortOrYear`): yes.** The eight `series.*` and `sessions.*`
   messages of `server.push` lose the year that `push_day()` wrote, and a date in another year is then unclear. TRAINS.md
   Train 1 has the steps.
3. **A full date without the weekday (`yMMMMd`): yes, in the same change.** `x2.json` and `x5.json` list the weekday as
   changed English ("Version Tuesday 13 October 2026" for "Version 13 October 2026"). One more style brings today's
   English back in `legal/chrome.json` and `shared/notices.json`, and the date data is regenerated only once.
4. **`time24()` and timer values passed as text: no contract change.** They show in figures, which do not inflect. With
   item 1 the hold and quiet-hours times could become time arguments, but nothing on screen needs it.

## 4. Checks

UTC, 23 December 2026, on the handover commit's file.

| Check | Command | Result | Time |
|---|---|---|---|
| The file parses; every term names a key | a `node -e` that parses it and tests `shows` | pass: 164 terms, 27 names | 22:05 |
| Catalogues and glossary (shape, ids, every key exists) | `node i18n/tools/check.mjs` | pass: 4,477 messages, 0 errors, 0 warnings | 22:05, 4 s |
| Glossary mode | `node i18n/tools/check.mjs --glossary af` | exits 1 with one error, "this language has no glossary", as expected before step 1 of the translation waves; none on `en.json` | 22:05 |
| English | `node i18n/tools/check.mjs --locale en` | 0 errors, 15 `digits` warnings, none from this file | 22:05 |
| The checker's own tests | `node --test tests/check.test.mjs` in `i18n/` | 18 of 18 | 22:05, 3 s |

A scratch script (not committed) also compared each term with its keys: the word shows in every `shows` key, except
where the key shows the short form "Member" or the wording to be replaced, and in "Sign in" and "Sign out" written with a
no-break space (section 5). It flagged two more, `client.home.answer.time` and `client.workouts.plan.request.status`,
only because it reads nested selects roughly; both hold their word.

Not run, as the conductor's task says: the strict gate and `english --base`. No catalogue or code changed.

## 5. For the conductor

1. The decisions of section 3, items 1 to 3.
2. `hasWord()` in `i18n/tools/lib/glossary.mjs` does not match a term across a no-break space, so "Sign in" written with
   one gets no `glossary` check. Folding U+00A0 to a space in both texts
   fixes it. 54 English messages hold a no-break space, most of them beside a unit.
3. TRAINS.md's Train 4 table: handover 059a1c8.

## 6. Left

Nothing of the spec. English changes: none.
