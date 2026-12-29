# tr-ve-g1: Tshivenḓa (`ve`), group 1

Base e29db85. Handover commit: 8c8e1bb7a8e7afe17149beda87f00b92672f58b7.

## 1. What changed

The ten files `i18n/tr/ve/shared/{account,blocks,calendarLink,chat,food,hold,notices,notify,offline,social}.json`: 608
keys (561 distinct English texts), all `by: "mt"`. The five `translate: false` keys of `hold.json` (three email
subjects, two preview labels) are left out. No English, code, glossary or style guide change.

No speaker, dictionary or corpus was consulted: like the glossary, this is a machine draft that a Tshivenḓa speaker must
read before it counts as checked.

## 2. Check

- `node i18n/tools/check.mjs --locale ve --group 1`, 2026-12-29T06:26Z: 608 translated, 0 missing, 0 stale, 0 broken;
  **0 errors**, 49 warnings (93 on the first draft).

## 3. Hard choices (for the reviewer and the native check)

Least sure first.

- **On and off**: `funga` and `dzima` (to light, to put out), passive `fungwa` and `dzimiwa`, for notifications,
  reminders, camera, sound, torch and the calendar link. `vula`/`vala` stay for open and close. Mute is "Dzima ipfi".
- **Meals**: "Matsheloni", "Masiari", "Madekwana" (morning, midday, evening), because `client.food` puts them after
  "Add to"; snacks "Zwiḽiwana" (small foods).
- **Loading**: "Lindelani" (wait) where it stands alone; "… i khou vulea" (is opening) with a noun; "couldn’t load" is
  "a … ngo vulea" (did not open).
- **Say hi**: "Lumelisani" (greet). "Ndaa" and "aa" depend on the speaker’s gender, so neither is used.
- **Tap** "kwama"; **copy** "kopolola"; **paste** "nambatedza"; **options** and **choices** "khetho"; **update** (the
  app) "vusuludza"; **badge** "luswayo"; **note** "noutsu"; **warning** "tsevho"; **qualification** "ndalukano";
  **insurance** "ndindakhombo"; **browser** "burauza"; **scan** "sikena".
- **Call dropped** "lwo tumuwa" (was cut); **Flip camera** "Rembulusa khamera".
- **Safety texts** (`hold.reason.*`, `notices.reason.*`, `social.report.*`) deserve the first native read: "intimate
  image" is "tshinepe tsha tshiphiri tsha muvhili wa muthu" (a private picture of a person’s body), "nudity" is "u sa
  ambara" (being undressed), "sexual content" "zwa vhudzekani", "harass" "u dina muthu lu sa fheli", "bully" "u
  tambudza", "self-harm" "u ḓihuvhadza". SADAG’s Suicide Crisis Helpline is described ("luṱingo lwa SADAG lwa thuso kha
  vha humbulaho u ḓivhulaha"), not named in English.
- **Trainer and client** take class 1 concords ("u", "o", "ha"); **Muraḓo wa Voltrix** takes class 3 ("wo", "a u"), as
  the glossary says. "It" in removal reasons, where the thing removed is not known, is the general "zwo".
- **Notify me about** is "Nḓivhadzo dza" (notifications of), which leads into the switches under it.
- `stories.yours` (`max` 12) is "Tshaṋu" (yours): "Tshiṱori tshaṋu" is 15 letters.
- `notices.report.kept`: "it stays up" is "a ri nga zwi bvisi" (we will not remove it), which agrees with every kind of
  thing reported.
- `hold.reason.safety` says "imisa lwa tshifhinganyana" (pause), as the English does, although that is the word for a
  paused client.
- "Sign in" quoted in a sentence stands in quotation marks (“Dzhena”), since the bare verb would not read as a label.
- The same English in different words, on purpose: Read (`chat.list.read` a state, `notices.home.read` a button), Sent
  (a message "Wo", a reel "Yo"), Open phone settings (`call.control.openSettings` has `max` 20, so the short form its
  note allows).

## 4. Warnings left (49)

- **Glossary, 11, to be recorded as they stand.** `blocks.leave.title`, `blocks.leave.leave` (leaving a page is
  "bva", the glossary’s own note); `calendarLink.google`, `.elsewhere`, `.intro` (Google Calendar and Apple Calendar are
  names); `food.scan.intro.body` (a product’s packaging is "phakhethe", the glossary’s own note);
  `hold.title.signedOut`, `hold.signedOut.body` (signed out by Voltrix is "bviswa", the causative passive of "bva");
  `notices.trialEnded.titleStore` ("maḓuvha aṋu a mahala": the possessive splits the term); `stories.yours` (above);
  `notify.messageText.off` (goes once `server.push.chat.newMessage` is translated).
- **Punctuation, 1.** `notify.reminder.off`: the "›" between the two page names is the English’s own.
- **Length, 37.** Mostly within a few width units, in text that wraps. The ones with little room to look at in the
  screenshot review: `blocks.verified.label` (chip, only read aloud), `social.comments.posting` and `.notPosted` (chips
  beside a name), `notify.ask.coach.booking` and `.invite`, `notices.freeAccess.ends.title` (headers),
  `hold.noteFromVoltrix` and `notices.noteFromVoltrix` (rows, 0.3 over with the "(Tshiisimane)" the note asks for). The
  furthest over in body text are `notices.freeAccess.ended.body` and `.ends.body`, `notices.recordsStay`,
  `chat.call.end.elsewhere` and `chat.list.row` (only read aloud). The rest are fixed phrases of the glossary ("Sedzani
  vhuṱumani haṋu ha inthanethe ni lingedze hafhu") or short states ("Linki yo kopololwa").

The full list is the check’s own output.

## 5. For the conductor

- The other `ve` groups will meet the words the glossary does not fix: on/off, loading, tap, copy, paste, choices, update
  the app, note, browser. If their translators chose others, one choice per word belongs in `i18n/glossary/ve.json` or
  `i18n/style/ve.md` before step 3.
- `client.food` quotes `shared.food.meal.*` after "Add to": tr-ve’s group with `client/food.json` should read "Engedza
  kha Matsheloni".
- The style guide could say what "Muraḓo wa Voltrix" does as the subject: this group uses class 3 ("wo thivhelwa").
- KIT-A: put section 3’s on/off pair, the meal names and the safety texts beside the glossary’s (check) terms.
- PLAN.md rule 12 says translation packages write no report file; the package’s brief asked for this one.

No English change.
