# tr-ss-g6. siSwati (`ss`), group g6: report

- **Package.** tr-ss-g6 (PLAN.md "Trains 5 to 8", step 2; Train 5, wave A).
- **Branch.** `worldwide-tr-ss-g6`, from e29db85.
- **Handover commit.** `4c867f5aff2d8fcc4b2e55b0f063953ee6596635`.
- **Files.** The 14 files of g6 under `i18n/tr/ss/` (all new), nothing else. No English change.

## 1. What changed

All of g6's translatable messages, `by: "mt"`. The checker counts 467 keys (the group's 434 counts a repeated English
text once). The four `translate: false` keys (`server.push.chat.text`, `site.invite.quote.*`, `store.listing.coach.play.title`)
have no entry.

**How sure this is.** Machine work. No siSwati speaker, dictionary or corpus was consulted, and siSwati is one of the
languages gl-a-1 calls less sure. The health questions and `legal/short` must have their native check before use.

## 2. Checks

| Command | Result | When |
|---|---|---|
| `node i18n/tools/check.mjs --locale ss --group 6` | pass: 467 translated, 0 missing, 0 stale, 0 broken, 0 errors, 103 warnings (135 in the first draft) | 2026-12-29 06:23 UTC, 4 s |

## 3. Hard choices

- **Dates.** Always after a colon, as the guide asks: "ubhukhe iseshini: {when}, nga-{time}"; "kusukela: {first}";
  "Uvume ivesheni: {version}. Lilanga lovume ngalo: {day}".
- **Session moved** is "ibekwe kabusha" (placed anew); **session updated** says the details changed ("ushintje imininingwane
  yeseshini yakho"), so that the date after the colon is not read as a new time.
- **Accepting the Terms** is "vuma", accepting a person or an invite "yemukela" (the glossary's note).
- **"Update"** in `legal.chrome.update.playNote` and `downloadNote` stays English, in quotes: as far as I know, neither Google Play nor
  Android has siSwati, so the phone shows the English button. Not verified on a phone.
- **Exercise names.** The 45 names in the glossary's `same` stay; Treadmill Run, Rowing Machine, Stationary Bike, Jump Rope
  and Chest Press Machine ("Umshini we-chest press") are translated.
- **"8 each side", "10 each leg"** are "# ngelicala", "# ngemlente" (per side, per leg), short enough for the chip.
- **Upper, Lower** are "Ngetulu", "Ngentasi"; **circuit** is "lisekhethi".
- **Trainers' loans outside the glossary's list:** "ema-triceps", "ema-biceps", "ema-quads", "ema-hamstrings", "ema-calves",
  "treadmill", "chest press", and "i-app", "i-software", "i-spam", "ema-cookie".
- **Information Officer** is "Siphatsimandla Selwatiso"; the official siSwati POPIA text should decide.
- **Store texts.** "Umceceshi wakho" for "your personal trainer"; "baceceshi bemuntfu ngamunye" once, where the coach listing
  introduces the app. Section headings are in capitals, as the note asks.

For native review first:

- `content.health`: "siyeti" (dizziness), "wehluleka kuma ucinile" (lost your balance), "emalunga emtimba" (joints),
  "sifo sekuwa" (epilepsy), "ugadvwa basebenti betemphilo" (medical supervision).
- `legal.short`: "kufa luhlangotsi" (stroke), "budlabha lobukhulu (kunganaki lokwecile)" (gross negligence),
  "simangalo" (claim), "kukhwabanisa" (fraud), "singecwayisa" (we can warn), and important3's limit, "asikhokhi ngetulu
  kwa-R1,000 nobe kwemali losikhokhele yona …, nangabe inkhulu".
- `content.reportReasons`: "inzondvo", "bungcunu", "lokwemacansi", "kutenta lomunye umuntfu".
- `content.specialties`: "Kunyakata" (mobility: says only "movement"), "Labadzala" (seniors: also "adults"),
  "I-cardio nekubeketela" (endurance), "Kubuya ekulimaleni" (injury rehab).

## 4. Warnings left, for the fixer

**Glossary, 71.** I read each one. They fall into these kinds:

- the right term in an inflected or split form the stem match does not see: "lifomu lakhe letemphilo", "umbiko wakhe weliviki",
  "iseshini yinye", "ubhukhe", "sivimbe", "nentfutfuko", "kumakholi evidiyo", "yemtimba wonkhe";
- "accept" for the Terms, translated "vuma" on purpose; "Imibandzela" alone where the English says "terms";
- an English word in another sense: "leave" (go), "plan" (the verb), "pause" (hold a rep), "exercise" (being active),
  "post" (the verb, "faka");
- terms that arrive through a reference (`{@site.invite.quote.*}`, `{@coach.frame.title.needsYou}`);
- "training with {name}" as "Kujima na-{name}", and "personal trainer" as "umceceshi wakho".

**Same as English, 3.** `reps.seconds`, `reps.minutes`, `reps.meters`: the units s, min and m stay.

**Length, 29.** The push texts keep the word "iseshini" and the guide's own sentence shape; `doc.privacy` is the glossary's
fixed term; the rest go over by a few characters:

- `content.specialties.onlineCoaching`: 17.1 of 16.7 (chip)
- `content.templates.foundations.note.latPulldown`: 32.7 of 31.2 (body)
- `content.templates.foundations.summary`: 98.2 of 96.9 (body)
- `content.templates.upperLower.summary`: 99.0 of 95.8 (body)
- `legal.chrome.account.notYours`: 19.3 of 17.7 (body)
- `legal.chrome.doc.privacy`: 17.1 of 15.6 (header)
- `legal.chrome.gate.acceptLabelQuoting`: 29.8 of 25.0 (body)
- `legal.short.accept.important1`: 185.3 of 182.3 (body)
- `legal.short.community.rule1`: 80.4 of 75.0 (body)
- `legal.short.community.rule4`: 49.8 of 45.8 (body)
- `server.push.booked.named`: 19.3 of 13.5 (body)
- `server.push.booked.noName`: 28.3 of 21.9 (body)
- `server.push.bookingApproved.named`: 24.6 of 15.6 (body)
- `server.push.bookingApproved.noName`: 35.7 of 28.1 (body)
- `server.push.call.missedVideo`: 20.1 of 17.7 (body)
- `server.push.call.missedVoice`: 18.6 of 17.7 (body)
- `server.push.cancelled.named`: 20.8 of 16.7 (body)
- `server.push.cancelled.noName`: 29.8 of 25.0 (body)
- `server.push.chat.newMessage`: 11.9 of 11.5 (body)
- `server.push.chat.newMessages`: 17.9 of 13.5 (body)
- `server.push.checkIn.named`: 23.8 of 21.9 (body)
- `server.push.checkIn.noName`: 32.0 of 30.2 (body)
- `server.push.pack.named`: 29.0 of 28.1 (body)
- `server.push.series.moved.named`: 58.0 of 54.2 (body)
- `server.push.series.moved.noName`: 69.2 of 66.7 (body)
- `server.push.series.new.named`: 43.9 of 43.7 (body)
- `server.push.session.changed.named`: 35.7 of 31.2 (body)
- `server.push.session.changed.noName`: 46.9 of 43.7 (body)
- `server.push.sessions.cancelled.named`: 30.5 of 29.2 (body)

## 5. For the conductor

- Glossary `ss`, suggested additions: `same`: "s", "min", "m", "treadmill", "chest press", "triceps", "biceps", "quads",
  "hamstrings", "calves", "app", "software", "spam", "cookie"; forms: "lakhe letemphilo", "wakhe weliviki", "ubhukhe" under
  `booked`, "vuma" under `accept`.
- Style guide `ss`, words it does not fix and that g1 to g5 may have chosen otherwise: tap "thepha", app "i-app", password
  "iphasiwedi", version "ivesheni", update "buyeketa, sibuyeketo", download "dawuniloda", scan "skena", paste "namatsisela",
  document "lidokhumenti", insurance "umshwalense". One choice for the language should be made at step 3.
- `site.invite.iosNote` puts the Home tab's name in quotes, which the English does not, because the guide asks for it
  ("ku-“Likhaya”").
- Commit trailers: the first commit carries the task's two lines only; the later ones also carry the line of the model that did
  the work (Notes for Train 5 allow it).
