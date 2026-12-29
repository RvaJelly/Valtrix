# tr-nr-g6: group 6 in isiNdebele

Handover: b04c24568dd80266b0157534d171c35dfb43bf03 on `worldwide-tr-nr-g6`, from e29db85. The work took two
sessions: the first translated the group, the second read it all again and corrected wording in 12 messages.

## What changed

The fourteen files of group g6 under `i18n/tr/nr/` (server, content, legal, native, site, store): 467 messages,
all `by: "mt"`. The four `translate: false` texts have no entry. No English change; nothing else touched.
PLAN.md rule 12 says translation packages write no report; the package brief asked for this one.

## Checks

| Command | Result | When |
|---|---|---|
| `node i18n/tools/check.mjs --locale nr --group 6` | pass: 467 translated, 0 missing, 0 stale, 0 broken; 0 errors, 125 warnings | 2026-12-29 08:50 UTC, 4 s |

No speaker, dictionary or corpus was consulted. The words below come from the translator's own knowledge.

## Warnings left (125)

- 90 glossary, 32 length and 3 same-as-English.
- Glossary, inflected or split terms. The term is there with another prefix or with a possessive inside it:
  "ubhuke" (booked), "iforomo lakhe lezepilo", "umbiko wakhe weveke", "yesimemo", "Wobumfihlo", "neenthombe",
  "nombanduli", "ukuzithabulula", "uvimbe". More forms in the glossary would clear most of them.
- Glossary, another word on purpose: "accept" of the Terms is "vuma" (the glossary note says so); "leave" in "leave
  two reps in the tank" and "free to leave" is not leaving a trainer; "pause at the top" is not a paused client; "plan
  their program" is a verb; "post" as a verb is "faka".
- References: "invite code" and "Home" in `site.invite.openNote` and `iosNote` come from `{@...}` labels.
- Same as English: "s", "min" and "m" in `content.templates.reps.*` (units stay).
- Length, 22 in `server.push`: the noun "iseshini" is needed because no prefix may stand before a date that starts
  with a weekday. Notifications wrap.
- Length, 10 in `legal`: `doc.privacy` is the glossary's fixed name; `accept.important3` and rules 1, 3, 4 and 6
  keep the whole legal meaning; `gate.ticked`, `gate.acceptLabelQuoting`, `version` and `account.notYours` are
  a few letters over.

## Hard choices, for the reviewer and the native reader

- Words not in the glossary: "thinta" (tap), "kopa" (copy), "dawuniloda" (download), "vuselela" (update), "inguqulo"
  (version), "skena" (scan), "khiya" (lock), "isiluleko" (advice), "yelelisa" (warn), "isibopho" (responsibility),
  "itjhorensi" (insurance), "ukungatjheji" (carelessness), "ukukhwabanisa" (fraud), "isirhunyezo" (summary),
  "isitjhijilo" (challenge), "isekhethi" (circuit), "ispamu". Least sure: "kopa", "ukukghodlhelela" (endurance),
  "umtjhini wokugwedla" (rowing machine), "isiyezi" (dizziness), "istrowuku" (stroke), "isazisi esinekhowudi" (coded id).
- Health questions start with "Kghani". Check first: "umfutho weengazi ophakemeko" (high blood pressure),
  "wehluleka ukujama uqine" (lost your balance), "waquleka" (fainted), "imitjhoga oyitlolelweko" (prescribed medicine).
- Legal texts to read first: `accept.important2` to `important5` (limits and claims) and `whatsChanged.point2`.
- `contactSoon`, `business.contactSoon`, `business.allSoon`: "isahlolwa ngasese" for private testing.
- "Update" stays English in `update.playNote` and `downloadNote`: Google Play and Android are taken to have no
  isiNdebele, so the button reads "Update". Not checked on a phone.
- Specialties: "Ngemva kokulimala" (after injury) for injury rehab, "Ukukhulelwa nokubeletha" (pregnancy and birth) for
  pre and postnatal, "Ezokudla" for nutrition, to fit the chip.
- `reportReasons.dangerous` says "isidakamizwa" (drug) for "substance"; a supplement is not clearly covered.
- Exercise names stay in English, except Treadmill Run, Rowing Machine, Stationary Bike and Jump Rope; Chest Press
  Machine is "Umtjhini we-Chest Press"; Farmer’s Carry takes the curly apostrophe its note asks for.
- Store headings are in capitals, as the English note asks; the style guide says never to write a word in capitals.

## For the conductor

- Glossary: add "tap", "copy", "download", "update" and "version", and the forms above. Compared with the other five
  isiNdebele branches as pushed on 2026-12-29 08:50 UTC: all six now say "vuselela" for update; "thinta" (tap: g1 to
  g4, g6), "skena" (scan: g1, g3, g4, g6) and "kopa" (copy: g1, g6) agree wherever a search found them. "Version" differs: "inguqulo" in g5 and g6, "ivetjhini" in
  `shared/hold.json` (g1), "uhlobo" in `coach/settings.json` `rows.help.subtitle` (g4).
- "Session updated" is "itjhugululiwe" in `coach/calendar.json` `session.updated` (g2). Here `title.sessionUpdated` is
  "ivuselelwe", because `title.sessionMoved` is "itjhugululwe" and the two notifications must not read the same.
- Style guide: say that store headings are the exception to the capitals rule, and which number concord a count of 18
  takes ("iminyaka emi-18" here, after the guide's "emi-#").
- `i18n/groups.json` says 434 messages for g6; the English files hold 471, of which 467 are translated.
