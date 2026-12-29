# tr-ss-g1. Group g1 in siSwati (`ss`): report

- **Package.** tr-ss-g1 (PLAN.md "Trains 5 to 8", step 2; Train 5, wave A).
- **Branch.** `worldwide-tr-ss-g1`, from e29db85.
- **Handover commit.** `fa304f14c4551a1d700b88fa250c309dc0c43f43`.
- **Files.** Ten new files in `i18n/tr/ss/shared/`: account, blocks, calendarLink, chat, food, hold, notices, notify, offline,
  social. 608 messages, `by: "mt"`. The five `translate: false` messages of `hold.json` have no entry. No English changed.

## 1. Checks

| Command | Result |
|---|---|
| `node i18n/tools/check.mjs --locale ss --group 1 --all-warnings` | pass, 4 s: 608 translated, 0 missing, 0 stale, 0 broken; 0 errors, 76 warnings (section 3) |

No speaker, dictionary or corpus was consulted: these are machine translations from knowledge of the language, checked
by the tool for structure only. siSwati is one of the less sure languages of the wave.

## 2. Hard choices, for the reviewer and native review

- **Questions in dialogs** start "Ufuna ku-…?" (do you want to…?), because an imperative with a question mark reads oddly.
- **"You" and "they" in chat for screen readers.** "Utsite" is both "you said" and "they said" in writing, so these
  lines start with "Wena" and "Yena".
- **Couldn't…** is "Akukakhoneki ku-…", the style guide's impersonal form.
- **Or** is "nobe" everywhere; "noma" is also heard. **Before** is "ngembi kwe-".
- **Demonstratives** are joined to the noun: "lefoni", "lelikhasi", "lelinki", "lombono"; before a hyphenated word "le-reel".
- **App** is "i-app", which is not in the glossary's `same` (section 4). Browser is "ibhrawuza", microphone "imayikhrofoni",
  device "idivayisi", scan "skena", search "sesha", tap "cindzetela", update (the app) "buyeketa".
- **Digit** is "inombolo", minute "umzuzu, imizuzu" ("liminithi" is the other everyday word).
- **Qualification** is "ticu", ID "umatisi", helpline "lucingo lwelusito", self-harm "kutilimata".
- **Intimate image** is "sitfombe sangasese" (a private picture); **nudity** is "bungcunu" (check); **bullying** is "kuhlupha
  bantfu" and **harassment** "kuhlukumeta".
- **Spam** is "imilayeto lengafuneki"; in `notices.reason.spam`, where the thing may be a photo, "lokungafuneki (spam)".
- **Dates** never follow a prefix: "kufikela: {until}", "Itawubuya: {back}". `notices.sentOn` is the date alone, without "on".
  `hold.maintenance.back` says "will be back at", not "by".
- **Suspended for safety** (`hold.reason.safety`, English "paused") uses "misa", because the account is suspended; the
  glossary keeps "phumuta" for a paused client.
- **"It" after a select** (`notices.report.kept`, `social.report.anonymousContent`) uses ku-, which fits every noun class.
- **Meals** are "Sidlo sasekuseni, sasemini, sakusihlwa"; snacks "Kudla lokulula".
- `social.stories.yours` is "Story yakho" without "i-", to fit its `max` of 12.
- `chat.call.control.openSettings` is "Tilungiselelo tefoni" alone (its note allows it), exactly 20 characters.

## 3. Warnings left

**Length** (19). Texts that wrap or are heard, a little over budget; shortening would cost meaning. For the fixer:

- `account.code.label`: 20.1 of 18.0
- `calendarLink.toast.new`: 16.4 of 14.6
- `chat.bubble.mine.photo`: 29.8 of 29.2
- `chat.bubble.mine.text`: 22.3 of 21.9
- `chat.bubble.notSent`: 29.0 of 28.1
- `chat.call.end.ended`: 11.9 of 11.5
- `chat.call.end.missed`: 14.1 of 12.5
- `food.sheet.factsServing`: 45.4 of 44.8
- `hold.reason.underage`: 49.8 of 44.8
- `notices.reason.spam`: 18.6 of 12.5
- `notices.reason.underage`: 49.8 of 44.8
- `notify.rest.body`: 25.3 of 24.0
- `notify.settings.saved`: 10.4 of 7.4
- `notify.settings.saveFailed`: 28.3 of 26.0
- `social.block.title`: 24.6 of 23.4
- `social.likers.empty.title`: 12.6 of 12.5
- `social.share.empty.title`: 13.4 of 12.5
- `social.share.link`: 11.9 of 11.5
- `social.share.title`: 12.6 of 12.0

**Punctuation** (1). `notify.reminder.off`: the "›" is the English message's own separator, kept on purpose.

**Glossary** (56). Two kinds:

- The term is there with a prefix that merges with its first vowel, which the stem match misses: umlayeto ("lomlayeto",
  "wemlayeto"), umceceshi ("ngemceceshi", "lomceceshi"), umbono ("lombono", "nemibono"), iseshini ("kweseshini"), ibhakhodi
  ("yebhakhodi"), iphrofayili ("sephrofayili"), emakhalori ("akunamakhalori"), umbiko weliviki ("temibiko yemaviki"),
  and the inflected verbs susa ("itawususwa", "lususiwe"), sula ("iyasulwa", "isulwe"), bika ("lombikile"), ngena ("longene").
- Another word on purpose: `blocks.leave.*` ("phuma", leaving a page); `calendarLink.intro`, `google` and `elsewhere`
  (product names); `chat.call.media.notFound` ("ichunyiwe", a device); `food.scan.intro.body` ("liphakethe", packaging);
  `hold.reason.safety` (above) and `hold.reason.other` ("imise", active voice); `notices.reason.privacy` and `sexual` ("veta",
  to expose); `notify.ask.coach.answered` (a sentence, not the list's name); `social.likers.title` ("Labayitsandzile").

## 4. For the glossary and style guide (the conductor)

- Add "app" ("i-app, ema-app") to the glossary's `same`, or choose another word: every group will need it.
- Fix the words for or (nobe), before (ngembi kwe-), minute (umzuzu), browser, search, tap and update (the app), so the
  groups agree.
- Say that a confirmation question starts "Ufuna ku-…?".
- Say that "Kute" (there is none) should not also open a sentence as "so that".
