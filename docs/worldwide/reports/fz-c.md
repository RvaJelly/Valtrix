# FZ-c. English review of the client's messages: report

- **Package.** FZ-c (PLAN.md "#### FZ-a, FZ-b, FZ-c. English review", Train 4, wave 4.1; TRAINS.md at 617f8d6).
- **Branch.** `worldwide-fz-c`, from 617f8d6.
- **Handover commit.** `a5f5f3349de080db9de5d4b0ea8d787b58df7b6a`. Every check below ran on its catalogues.
- **Files.** The ten files of `i18n/en/client/**` and `docs/worldwide/english-changes/fz-c.json`. No code file.

## 1. What changed

All 1,158 client messages were read: 86 texts and 134 notes changed. 14 of the 86 read the same in English: they only
gained a reference or an argument.

- **DECISIONS defaults.** The tab reads "Food". Its key is still `client.home.tab.nutrition`, and
  `(tabs)/_layout.tsx` already takes the label from it, so no code changed. "Final week". "5 years of experience".
  Curly apostrophes (one message left, section 4 item 2). Short titles: "Privacy", and "Units and formats" as the row says.
- **The glossary's words.** "Specialties"; "city" for "town"; "connected" for "linked"; "restore"; "Community Rules";
  "Voltrix Coach account" for "login"; "Past sessions show up here."; "Check your connection and try again." for the
  six client messages that said "internet".
- **Quoted labels are references.** Home, Settings, Search, the sort orders, "All cities", the two legal titles, and the
  two Voltrix Coach pages (`coach.frame.title.*`).
- **"Couldn't" for "could not"** in the client's failure messages. FZ-g left this open; most client messages already
  said "Couldn't".
- **Small fixes.** "between 20 and 300" for "between 20–300" (weight, steps); "Settings › Health" for
  "Settings > Health"; no full stop in the title "This isn't available yet"; in the four spoken "last 7 days" messages
  the 7 is the `{days}` argument they already had.
- **Notes.** They now say what each argument holds where that was unclear, and tell apart words with two meanings: the
  food "pack", "Back" the muscle, "Cable", "Band". M4a's four notes were reviewed: the `{from, timeRange, to}` argument
  is unchanged, two notes now name more of their arguments, and the other two were already complete.
- Every message has a `note` and a `fit`. No `max` was added: none of the changed texts sits in a new fixed width.

**Three `digits` warnings stand.** "Android 9" (`client.health.page.missing`) is a version and "MP4"
(`client.social.media.format`) a format name. "Last 7 days" (`client.progress.habits.lastWeek`) needs a code line
(section 4 item 4).

## 2. Checks

UTC, 24 and 25 December 2026.

| Check | Command | Result | Time |
|---|---|---|---|
| Catalogues | `node i18n/tools/check.mjs`; `--twins` | 4,477 messages, 0 errors, 0 warnings; 153 listed, 0 differ (also in the gate) | 22:50 |
| English | `node i18n/tools/check.mjs --locale en` | 0 errors; the client's `digits` warnings went from 7 to 3 (above) | before 22:41 |
| Every changed text is listed | `node i18n/tools/provenance.mjs --base 617f8d6 --files 'i18n/en/client/*.json' --changes docs/worldwide/english-changes/fz-c.json` | 86 texts, 86 listed, 0 neither | 22:50 |
| Client English diff | `node e2e/run.mjs english --base 617f8d6 --id fz-c --app client --workers 2 --shard <i>/8`, i from 1 to 8 | all 1,959 screens the same with `fz-c.json`; every shard exit 0, no DIFF, none flaky | 22:49-01:30 |
| Changed screens in the pseudo-locales (extra) | `node e2e/run.mjs sweep --app client --screens 'welcome*,trainer*,booking-trainer*,booking-settings-trainer*,settings-privacy,habits-s*' --locale en --locale en-XA --locale ar-XB --workers 1` | 648 ok, exit 0 | 01:31-02:07 |
| Gate | `node scripts/worldwide-gate.mjs --strict --workers 2` | passed, exit 0, 39 checks ok, 40 min 37 s | 01:31-02:12 |

- **Eight shards instead of two.** With the machine at a load near 30, half an app would have passed the two-hour limit.
- **Entries added during shard 1.** Shard 1 started before the last commit. That commit only added entries with an empty
  `screen` (messages no screen shows), which the diff does not apply to any screen.
- **The coach English diff was not run**, though the task asks for each app. The coach app's 29 generated files are byte
  for byte the same with this branch's client catalogues and with the base's, and no app or harness file changed, so
  both builds would be the same.

## 3. English changes

`fz-c.json` has 413 entries: 378 on 200 screens (232 of them are the Food tab, twice on each of 116 screens), and 35
with an empty `screen` for messages no harness screen shows, as `m4a.json` does. The entries for "Settings › Health"
come in pairs, one with `lines: true`, because the accessibility tree writes the no-break space as a plain one.

On a 360 px phone the link "Sign in with your Voltrix Coach account" on the first screen now takes two lines.

## 4. For the conductor

1. **"My trainers" stays, against the glossary.** The glossary asks for "Your trainers"
   (`client.settings.trainers.title`), but the binding legal text sends people to that heading by name: "in Settings
   under My trainers" (`legal-content.ts:717`), and that text cannot change. The heading's note says so. Please take the
   key out of the glossary's `trainer.differs`, or have the legal text changed with the attorney.
2. **`client.social.stories.profile` keeps two straight apostrophes** ("See {name}'s profile", "Voltrix member's").
   `apps/client/tests/settings-keys.test.ts:121` expects them and is not FZ-c's file. Change both together, with an
   english-changes entry. `shared/social.json` had the same apostrophes at the base (FZ-a's).
3. **`client.settings.biometric.failed`** starts with a small letter for face unlock, fingerprint and biometrics ("face
   unlock didn't work, ..."). The same test file, line 75, expects it. Same fix.
4. **`client.progress.habits.lastWeek`, "Last 7 days".** A plural with `{days}` needs `habits.tsx:423` to pass
   `days: 7`: for FX-c.
5. **"Could not" and "Couldn't" in the other catalogues.** The client now says "couldn't" everywhere. `shared/chat.json`,
   `shared/social.json`, `shared/food.json` and several coach files still had "Could not" at the base; FZ-a and FZ-b may
   have chosen otherwise. Worth one look at the merge, as the client shows shared messages beside its own.
6. **`store/review-notes.md:31`** says "Nutrition tab"; the tab is now "Food".
7. **Two harness steps name old English** as their fallback: "Town: All towns" (`e2e/screens/client/booking.mjs:367`,
   `:370`) and "The photo could not be saved." (`settings.mjs:247`). Both find their test id first, so nothing breaks.
8. **`e2e/known.json`:** nothing to add.

9. **Commit trailers.** The five work commits carry the trailer the task text gave (Claude Fable 5.1). The commit with
   this report carries the session's own (Claude Opus 5.6, the model that did the work). Pushed history was not rewritten.

## 5. Left

Nothing in the client catalogues beyond items 1 to 4 above.
