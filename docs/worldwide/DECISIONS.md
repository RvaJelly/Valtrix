# Release C (worldwide languages): decisions and lessons

This file keeps what was decided for Release C so it survives on GitHub. The first build of Release C
(21 October to 4 November 2026) lived only in a cloud container and was lost when the container was
reclaimed. Everything below was recovered from Ryan's plan doc and the build thread's notes. Push this
branch after every step.

## What Ryan asked for

- 2026-10-12: "remember this app is world wide anyone anywhere can download it ... before they sign up let
  them pick any language in the world can also change it in the settings". Make it "the best app ever".
- 2026-10-20: "rather continue building the app". 2026-12-02: "finish what you were doing".
- 2026-11-04: when a release is done and tested, put it live and update his PC and phone without asking.

## Product decisions (plan doc "Voltrix worldwide: the plan and your choices", 2026-10-12)

The picks stand unless Ryan says otherwise.

| # | Choice | Pick |
|---|---|---|
| C | What Release C brings | Language picker (99 languages, all 11 South African languages, right-to-left ones such as Arabic), dates, numbers and prices in each person's style, emails and notifications in their language, WhatsApp reminders with Confirm and Can't make it |
| 11 | Which text is the agreement | English, until a professional legal translation exists; translations marked as summaries |
| 12 | Native checking, first | The short legal texts and health questions in the other 10 South African languages, then the whole app in isiZulu, Afrikaans and isiXhosa |
| 13 | Legal translations | Afrikaans, isiZulu and isiXhosa first; others when marketing in that country |
| 14 | 12 extra languages (Hausa, Yoruba, Igbo, Somali, Oromo, Tigrinya, Kinyarwanda, Shona, Pashto, Kurdish, Irish, Maltese) | Ship them, hidden if a check fails |
| 15 | Formal or friendly "you" | Friendly, except polite in Japanese, Korean and Hindi |
| 16 | Arabic heading font | Yes, if it adds under 1 MB |
| 17 | Urdu font | Yes |
| 18 | "Parts were made by machine" note in Settings | Yes |
| 19 | Owner centre | Stays in English |
| 20 | Owner announcements | English, with optional translations |
| 21 | Calendars | Gregorian for now |
| 22 | Nigerian naira | Two decimal places until marketing in Nigeria |
| 23 | WhatsApp reminder timing | The day before, plus 2 hours before only if the client hasn't answered; trainers can choose both always |
| 24 | Who pays for WhatsApp | Voltrix, included in the plan, with a US$5 per-trainer cap and a monthly budget (suggested US$100) |
| 25 | WhatsApp direct or through a provider | Direct to Meta |
| 26 | "Can't make it" | Never cancels by itself: tells the trainer, who decides |

Honest notes promised to Ryan: translations are machine-made first; until a native speaker checks a
language, its short legal texts stay in English with a translated note, and Settings says parts were made by
machine. A language that fails a check is hidden, not shipped broken. Right-to-left stays hidden on phones
until checked on a real phone.

## Engineering choices from the first build (keep unless the new design finds a reason)

- One English source catalogue per area of each app (for example `en/coach/settings`), built into per-language
  bundles; typed keys; a lint rule that refuses new user-visible literals in screens; a check script.
- Plurals with CLDR rules (make-plural), never `count === 1 ? ... : ...` in code. Whole sentences per key: no
  sentences built from pieces, no stand-in names inside sentences.
- Pseudo-locales for testing: `en-XA` (accented, longer) and `ar-XB` (right-to-left), used by screenshot sweeps.
- Device language preselected (expo-localization); the choice saved per account and on the phone; switching
  language at runtime without a restart where possible.
- Region formats (dates, times, numbers, money, units, phone numbers, time zones, first day of the week) from
  CLDR data shipped with the app, not from Hermes Intl, which is incomplete on Android. Phone numbers with
  libphonenumber-js.
- Server texts (push notifications, emails, calendar feed, database error sentences) rendered in each
  person's language: the server keeps a catalogue; database errors carry a stable code and hint the apps map
  to their own text.
- English binding legal documents never change wording in this release, except the Privacy Policy's step counter
  paragraph (Train H's merge step, flagged for the attorney).
- English wording defaults chosen for the freeze (Ryan may overrule): real plurals, curly apostrophes, "midnight" on
  12-hour clocks, "Bank transfer" instead of EFT, "Paid in cash" / "Paid by card", "Final week", client tab "Food",
  short header titles, "{{count}} characters left", "5 years of experience", "e.g." for the example in a narrow number
  field ("e.g. 250") and "For example" everywhere else (wave 4.2: FX-c's report 5.3, FX-b's 4.2), "couldn’t" (never
  "could not") and every other contraction with the curly apostrophe (’) in every message (wave 4.1: FZ-a, FZ-b and
  FZ-c).
- Translation pipeline per language: terminology list, translators by area, automatic checks (placeholders,
  plurals, length, script), a reviewer, a fixer, and a screenshot reviewer; failing languages stay hidden.
- Native review order: the South African languages first.
- Gym exercise names stay in English in nine of the ten wave-A languages, listed in each glossary’s `same` (44 names
  in the Nguni and Xitsonga glossaries; the Sotho-Tswana and Tshivenḓa ones also keep the equipment loanwords
  dumbbell, kettlebell and barbell); Afrikaans, which has its own words for most, keeps fourteen (deadlift, squat,
  kettlebell, Goblet Squat and Hip Thrust among them). The gym, the videos and the machines use the English names, so
  a translated name would not be found. Later waves decide per language; the default is to keep them (gl-a-1 and
  gl-a-2, 28 December 2026).

## Lessons

- Push the branch and these notes to GitHub after every step. A container can disappear.
- Keep the test harness (fakes, Playwright suites) in the repository this time, not in a scratch folder.
- Phone-only checks (right-to-left switching, Hermes Intl, remount speed) cannot run in the cloud sandbox.
