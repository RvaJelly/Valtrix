# Legal texts, website, store and app config: inventory of texts outside the apps' screens

Inventory of the user-visible texts that do not live in the apps' screens: the legal text generator
(`scripts/legal`) and what it writes into both apps, the acceptance gate around it, the website (`site/`) with the
invite page and its language files, the store listings and release notes (`store/`), the app names and phone
permission texts (`apps/*/app.json`), the empty language config (`apps/*/config/i18n.js`), and the web app shells.
For each, it says whether the text is legally binding (stays English in Release C) or must be translated, and what
in the code assumes English or South Africa. For Release C (docs/worldwide/DECISIONS.md, decisions 11, 12, 13, 18
and "English binding legal documents never change wording in this release"). Source: branch `worldwide`, commit
a372cae. Written 2 December 2026.

The apps' own screens are in `docs/worldwide/inventory/coach-texts.md` and `docs/worldwide/inventory/client-texts.md`
(the Terms gate's chrome strings are listed there line by line: coach-texts.md:682-708, client-texts.md:3270-3372);
server texts are in `docs/worldwide/inventory/server-texts.md`; dates, numbers and money are in
`docs/worldwide/inventory/formats.md`. This file does not repeat their rows; it points to them.

## How this was made

- Every file in scope was read in full: `scripts/legal` (README, `build.mjs`, the nine `content/*.mjs` files, the
  four `lib/*.mjs` files, the six files in `out/`, the seven files in `history/`, the three test files); the six
  files in `apps/*/src/components/legal/` (identical in both apps) and the files that use them
  (`lib/terms.tsx`, `components/privacy-policy.tsx`, `components/community-rules.tsx`,
  `components/subscribe-view.tsx`, `app/(app)/settings/legal/[doc].tsx`, `app/(app)/settings/help.tsx`);
  `supabase/migrations/20261011130000_terms.sql`; `site/` (README, `config.json`, `build.mjs`, `_headers`, the six
  files in `lib/`, `src/invite.js`, `src/site.css`, the four files in `src/i/l/`, the tests); `store/` (README,
  PIPELINE, `listings/en.json`, `whats-new/en.txt`, `claims.md`, `check.mjs`, `countries.md`, `declarations.md`,
  `data-safety.md`, `app-privacy.md`, `content-rating.md`, `review-notes.md`, `permissions-*.txt`);
  `scripts/play-publish.mjs`, `scripts/store-check.mjs` and their tests; `apps/*/app.json`, `apps/*/app.config.js`,
  `apps/*/config/*.js`; `apps/*/public/index.html`, `manifest.webmanifest`, `sw.js`.
- The legal counts come from a script in my scratchpad that imports `scripts/legal/lib/model.mjs` and walks the
  model. It also checked that `scripts/legal/out/legal-content.json` and the five `out/*.md` files match a fresh
  build, and that both apps' `legal-content.ts` hold the same values as the model. All three matched. The real
  check (`node scripts/legal/build.mjs --check`) was not run: it formats with prettier 3.8.1 through `npx`
  (`scripts/legal/lib/typescript.mjs:14`, `:148-187`), which needs the network.
- A "string" in the legal counts is one text value in the model, leaving out ids, `when`, `from` and the version.
  Words are split on spaces.
- The site was built into the scratchpad (`node site/build.mjs --out <scratchpad>/site-dist`): 7 pages plus the
  invite page, 33 files, 483 KB, 9 launch warnings. Site counts are text nodes and `content`, `aria-label`, `alt`
  and `title` attributes of the built HTML, outside the quoted legal blocks, counted once across pages.
- Nothing was installed and no network service was used. Store language lists and the expo-localization plugin's
  options are not in the repository, so what this file says about them is marked as unverified.

## Summary

1. **Binding English, about 17,100 words in 678 strings:** the Terms of Service, the Health and Safety Notice,
   the Community Rules and the Privacy Policy (`LEGAL_DOCS` and `PRIVACY` in
   `apps/*/src/components/legal/legal-content.ts:35`, `:1096`). They are written once in `scripts/legal/content/`
   and copied byte for byte into both apps and the site. Decision 11 and the "never change wording" rule keep them
   English. The Terms already promise: "These Terms are written in English. If we ever offer a translation and it
   differs, the version that is better for you applies." (`scripts/legal/content/terms.mjs:553`,
   `legal-content.ts:455`). Any translation the apps show of these, even marked as a summary, is "a translation we
   offer" under that sentence. This is the first question for the attorney.
2. **Short legal texts, 32 strings and 562 words, translated but held in English until a native speaker checks
   them** (decision 12): the acceptance screen (`ACCEPT_SCREEN`, 21 strings, 379 words, `legal-content.ts:1279`),
   What's changed (`WHATS_CHANGED`, 5 strings, 94 words, `:1332`) and the Coach subscription lines
   (`SUBSCRIPTION_LINES`, 6 strings, 89 words, `:1347`). The Community Rules' short version (8 points,
   `legal-content.ts:942`) is shown on its own when posting (`components/community-rules.tsx:10`) and belongs here
   too. Changing the acceptance screen's key points, Important box or ticks is a material change that needs a new
   `TERMS_VERSION` (`scripts/legal/README.md:90`).
3. **The acceptance record has no language.** `TermsPayload` is version, app, checks, platform and time
   (`apps/*/src/lib/terms.tsx:34-40`); `terms_acceptances` has no language column
   (`supabase/migrations/20261011130000_terms.sql:47-71`). Once the screen can be shown in another language, the
   record cannot show which text a person agreed to.
4. **Code finds legal sections by their English titles** (`legal-document.tsx:23-37`, `subscribe-view.tsx:28`,
   `community-rules.tsx:10`, `site/lib/pages.mjs:10-17`, `site/lib/legal.mjs:130-132`). This works while the
   documents stay English and breaks if a translated copy is ever fed to the same code.
5. **The website is English only except the invite page.** Every page is `<html lang="en" dir="ltr">`
   (`site/lib/html.mjs:167`, `site/lib/pages.mjs:514`, pinned by `site/tests/build.test.mjs:203`). The site's
   own texts (not the legal ones) are about 135 pieces and 1,000 words in `site/lib/pages.mjs` and
   `site/lib/html.mjs`. The support and delete-account pages name app buttons in English ("I have an invite code",
   Home, Settings, Delete account, Sign out: `pages.mjs:336-356`, `:414-420`, `:454`).
6. **The invite page picks a language in the browser:** `?l=` in the link wins and counts as a choice; else the
   first of `navigator.languages` that matches a language file; else English (`site/src/invite.js:55-63`,
   `:387-392`). Three languages exist: en, af, ar (`site/src/i/l/index.json:2-15`), 23 keys, 172 words in English.
   The trainer's WhatsApp link never adds `?l=` (`apps/coach/src/lib/whatsapp.ts:121-125`), and the language the
   client app saves from the link or the Play referrer is never read (`apps/client/src/lib/invite-link.ts:21-22`).
7. **The site's fonts cover Latin-1 only** (the `woff2` files under `apps/client/public/fonts`, copied by
   `site/build.mjs:24-31`): no š for Setswana and Sepedi, no ṱ ḓ ṅ ḽ for Tshivenḓa, no Arabic, Ethiopic or other
   scripts. The CSS uppercases and letter-spaces headings (`site/src/site.css:233-234`, `:245-246`, `:254-255`,
   `:454-455`) and has no right-to-left rules.
8. **Store text is English only** (`store/listings/en.json:2`, `store/whats-new/en.txt`): per app about 30
   distinct texts and 1,700 to 1,800 words, plus two release notes. `store/check.mjs` reads only `en.json`
   (`:19`) and its rules are English. The listings are pasted by hand (`store/README.md:22-40`); only Play release
   notes are uploaded by script, from `store/whats-new/<language>.txt` (`scripts/play-publish.mjs:233-256`).
9. **Phone permission texts: 6 per app, English only, in `app.json`** (`apps/coach/app.json:35-81`,
   `apps/client/app.json:35-81`). There is no `locales` key, `expo-localization` is not installed, and
   `config/i18n.js` is a pass-through (`apps/*/config/i18n.js:4`). Expo's own `locales` writers do not escape
   quotes (`@expo/config-plugins` 57.0.10, `build/ios/Locales.js:70`, `build/android/Locales.js:66-76`).
10. **The binding texts are written for South Africa** ("Voltrix is meant for people in South Africa",
    `terms.mjs:95`; South African law, regulators, emergency numbers and rand amounts). That is Release D's work
    (`store/countries.md:7-8`); Release C changes none of it, so a person reading Voltrix in Hausa or Arabic is
    still told the service is for South Africa.

## Which texts stay English and which are translated

Classes used below:

- **A. Binding, English only.** The agreement and the policy. No wording change in Release C. A professional legal
  translation later (decision 13: Afrikaans, isiZulu, isiXhosa first).
- **B. Short legal texts.** Translated (decision 12 puts them first for native checks). Until a native speaker has
  checked a language, they show in English with a translated note.
- **C. Translated.** Chrome and marketing: free to translate by the normal pipeline.
- **D. English, not for users.** Attorney copies, store forms, owner notes, build messages.

| Text | Where | Strings | Words | Class |
|---|---|---|---|---|
| Terms of Service | `legal-content.ts:36-785` from `scripts/legal/content/terms.mjs` | 409 | 11,093 | A |
| Health and Safety Notice | `legal-content.ts:786-931` from `content/health.mjs` | 78 | 1,325 | A |
| Community Rules | `legal-content.ts:932-1087` from `content/community.mjs` | 77 | 1,359 | A (short version: B) |
| Privacy Policy | `legal-content.ts:1096-1277` from `content/privacy.mjs` | 114 | 3,315 | A |
| Business details (names, number, address) | `legal-content.ts:1370-1386` from `content/business.mjs` | 7 values | | A (data, never translated) |
| Acceptance screen | `legal-content.ts:1279-1327` from `content/acceptance.mjs` | 21 | 379 | B |
| What's changed | `legal-content.ts:1332-1341` from `content/whats-changed.mjs` | 5 | 94 | B |
| Coach subscription lines | `legal-content.ts:1347-1364` from `content/subscription.mjs` | 6 | 89 | B |
| Community Rules short version (and the line copied beside it) | `legal-content.ts:942`, `components/community-rules.tsx:31-33` | 8 + 1 | ~85 | B |
| Version date (`TERMS_UPDATED`) | `content/version.mjs:6` | 1 | | C (format it per region, formats.md) |
| Gate, reader, document chrome, update screen | `apps/*/src/components/legal/*.tsx`, `components/privacy-policy.tsx` | in app inventories | | C |
| Site pages (home, support, delete account, 404, header, footer, legal-page notes) | `site/lib/pages.mjs`, `site/lib/html.mjs`, `site/lib/legal.mjs` | ~135 | ~1,000 | C (no decision yet, see Gaps) |
| Terms §28 and §29 quoted on the delete-account page | `site/lib/pages.mjs:464-472` | 2 sections | | A |
| Invite page | `site/src/i/l/en.json`, `site/lib/pages.mjs:503-583` | 23 + 3 in HTML | 172 | C (af, ar exist) |
| Store listings | `store/listings/en.json` | 29 client, 31 coach | 1,661 client, 1,831 coach | C |
| Play release notes | `store/whats-new/en.txt` | 2 | 91 | C |
| App names | `apps/*/app.json:3` | 2 | | brand, not translated |
| iOS permission texts | `apps/*/app.json:35-81` | 6 per app | ~20 each | C |
| Web shell: manifest, noscript, offline page | `apps/*/public/*` | 7 per app | ~60 per app | C |
| Attorney copies and records | `scripts/legal/out/*.md`, `scripts/legal/history/*` | | | D |
| Store forms, claims, review notes, pipeline | `store/*.md`, `store/permissions-*.txt` | | | D |
| Build warnings and errors | `site/lib/config.mjs:183-212`, `scripts/legal/lib/*.mjs`, `store/check.mjs` | | | D |

Roughly 290 strings in this inventory need translating that are not already counted in the app inventories
(32 short legal texts and 9 more for the Community short version, 26 invite page, about 135 site, 60 store, 2
release notes, 12 permission texts, about 14 web shell). The binding texts are 678 strings and about 17,100
words, not translated in Release C.

## 1. The legal text generator (`scripts/legal`)

### 1.1 What it makes

- Source: `scripts/legal/content/*.mjs` (nine files, 1,652 lines). `terms.mjs` (987 lines), `health.mjs` (169),
  `community.mjs` (185), `privacy.mjs` (208), `acceptance.mjs` (43), `whats-changed.mjs` (15), `subscription.mjs`
  (21), `business.mjs` (18), `version.mjs` (6).
- `lib/model.mjs` (470 lines) turns the source into one model: numbers the sections, resolves `{{ref:key}}` to
  "section N", turns `'` into `’` (`curly`, `model.mjs:74`), and checks it (below).
- `lib/typescript.mjs` (216 lines) writes the model as `legal-content.ts`; `lib/generate.mjs:13-17` (`APP_FILES`)
  writes the same bytes into `apps/coach/src/components/legal/legal-content.ts` and
  `apps/client/src/components/legal/legal-content.ts`. Each is 1,386 lines.
- `lib/markdown.mjs` (233 lines) writes the attorney's copies into `scripts/legal/out/`:
  `terms-of-service.md`, `health-and-safety.md`, `community-rules.md`, `privacy-policy.md`,
  `acceptance-screen.md`, plus `legal-content.json`. These carry the `basis` and `flag` notes for the attorney
  (for example `community.mjs:26`, `privacy.mjs:112`), which never reach the apps. Class D.
- The site reads the app's file, not the generator (`scripts/legal/README.md:14-15`, `site/README.md:21-24`).

### 1.2 Exports of `legal-content.ts`

| Export | Line | What | Class |
|---|---|---|---|
| `TERMS_VERSION` | 23 | `'2026-10-13'` (`content/version.mjs:5`) | id, not text |
| `TERMS_UPDATED` | 24 | `'13 October 2026'` (`content/version.mjs:6`) | English date, see 2.3 |
| `LEGAL_DOCS` | 35 | Terms (36), Health (786), Community (932): `id`, `title`, `intro`, `blocks` of `title`, `points`, `important`, `contact` | A |
| `PRIVACY` | 1096 | Privacy Policy: `responsible` lines with `{name}`-style blanks, sections | A |
| `ACCEPT_SCREEN` | 1279 | `title`, `lead`, 4 `keyPoints`, 6 `important`, 3 `checks` (ids `age`, `terms`, `health`), `button`, `declineNote` with `{app}` | B |
| `WHATS_CHANGED` | 1332 | `from: '2026-10-11'`, `title`, 4 `points` | B |
| `SUBSCRIPTION_LINES` | 1347 | 6 lines, each `{ text, when: 'start' \| 'always' }` | B |
| `SUBSCRIPTION_SUMMARY` | 1364 | the same texts without `when` | B |
| `BUSINESS` | 1370 | company name, registration, address, Information Officer; email, phone and website `null` | A (data) |

Document shapes worth knowing for the design:

- Terms: 70 blocks: an "In short" summary (`legal-content.ts:46`), three part headers ("Part A. For everyone" 58,
  "Part B. For trainers" 480, "Part C. For clients" 691) and 66 numbered sections. 16 Important boxes and 14
  contact lines.
- Health: 14 blocks, "The short version" (`legal-content.ts:795`), 3 Important boxes.
- Community: 17 blocks, "The short version" (`legal-content.ts:942`), 4 contact lines. Its intro sentence
  (`:938`) is copied by hand into `components/community-rules.tsx:31-33` (identical in both apps).
- Privacy: 9 sections plus "Who is responsible".
- `{app}` appears only in `ACCEPT_SCREEN.declineNote` ("You need to agree to use {app}. You’re free to leave at any
  time."); the apps fill it with `fillApp` (`lib/terms.tsx:518-521`), the site with `'Voltrix'`
  (`site/lib/legal.mjs:49`).

### 1.3 English-only machinery in the generator

- String rules applied to every text (`model.mjs:323-336`): no Markdown characters, no `{` placeholder but `{app}`
  (and the Privacy blanks), no straight `'` or `"`, no backslash, no `@` (except the regulator's address), no em
  dash. These are English house rules. Fed translated text, some would reject normal punctuation of other
  languages (the em dash, for example, or straight quotes where a language uses them), so translations of the
  short legal texts need their own checks.
- The subscription rule: a line is a `start` line if and only if it contains the word "trial"
  (`model.mjs:456-459`, test `scripts/legal/tests/content.test.mjs:187-188`). The app filters by `when`, not by the
  word (`apps/coach/src/components/subscribe-view.tsx:65`), so translations are safe as long as each keeps its
  `when`.
- The three ticks must be `age`, `terms`, `health` (`model.mjs:449`). Their labels name the documents and "the box
  above".
- English month names: `MONTHS` (`model.mjs:69`) and `versionDay` (`model.mjs:81-88`) produce `TERMS_UPDATED`;
  `markdown.mjs:113` writes "These changes take effect on" with it.
- The Markdown copy writes a placeholder when contact details are null (`markdown.mjs:7`, `CONTACT_NULL`) and lays
  out the acceptance screen (`markdown.mjs:73-87`). Attorney copy only.

### 1.4 What counts as a change (from `scripts/legal/README.md`)

- Material, needs a new `TERMS_VERSION` and everyone accepts again (`README.md:80-90`): anything that changes
  rights, payments, limits of responsibility, who the agreement is with, a new feature the Terms must describe, and
  "the acceptance screen's key points, Important box or ticks" (`:90`).
- Privacy changes that matter (`README.md:131-133`) include "collecting a new kind of information".
- These two rules bear on Release C: see Gaps 2 and 3.

### 1.5 South Africa in the binding text

Kept as is in Release C ("never change wording"), listed so the design does not contradict it:

- Eligibility: "Voltrix is meant for people in South Africa. If you use it from another country, you must follow
  that country’s laws ..." (`terms.mjs:95`, `legal-content.ts:100`); 18 or older (`legal-content.ts:97`).
- Business days (`terms.mjs:67`), emergency services (`terms.mjs:114`, `:279`), the R1,000 cap
  (`terms.mjs:382`, `legal-content.ts:323`; and in the Important box, `legal-content.ts:1311`), complaints and
  regulators (`terms.mjs:516-528`), South African law and courts (`terms.mjs:533-543`), the language clause
  (`terms.mjs:553`), app stores (`terms.mjs:558-581`).
- Health: 112 and 10177 (`health.mjs:19`), 10111 (`health.mjs:115`), the HPCSA (`health.mjs:29`).
- Community: SADAG 0800 567 567 (`community.mjs:111`), 10111 and 112 (`community.mjs:153`).
- Privacy: time zone (`privacy.mjs:29`), "Your settings: appearance, units and how long before a session you’re
  reminded" (`privacy.mjs:42`, no language), the install referrer "and the invite page’s language if one was
  picked" (`privacy.mjs:116-117`), the website (`privacy.mjs:121`), the Information Regulator
  (`privacy.mjs:201-206`).

### 1.6 Attorney records (class D)

`scripts/legal/history/`: `release-a-changes.json` (55 entries), `release-b-changes.json` (48),
`release-a-privacy-changes.json` (24), `release-b-privacy-changes.json` (22), `release-b1-privacy-changes.json` (8),
`release-a-decisions.md`, `release-a-privacy-policy.md`. English, for the attorney. Release C would add its own
record if any wording changes; under the current rule none does.

## 2. The legal module and the Terms gate in the apps

All six files in `apps/*/src/components/legal/` are identical in both apps, as are `lib/terms.tsx` (521 lines),
`components/privacy-policy.tsx` (125 lines, checked by `site/tests/legal.test.mjs:19-24`) and
`components/community-rules.tsx`. Their chrome strings are listed in the app inventories (coach-texts.md:682-708,
client-texts.md:3270-3372); this section lists what matters for the language design.

### 2.1 Chrome around binding text (class C)

- `terms-gate.tsx` (422 lines): the "Version" line (148), the What's changed card (162-172, "In effect from" 169),
  "Read this before you accept" (188), "Read in full" (192), the per-document accessibility label "Read the
  {title}" (200), "To continue" (209), the Health tick hint (218), the decline note (227-229, the text itself is
  `ACCEPT_SCREEN.declineNote`, class B), "Your account" with "Not your account? Sign out" and "To delete your
  account, use {other app}" (234-243, the other app's name at 241), "Not sent yet. Check your connection and try
  again." (250), the button's accessibility hint "{button}. Tick all {n} boxes first." (257), "{n} of {m} ticked"
  (263), and the overdue sentence that embeds the button's label: "...then tick the boxes and tap
  ${fill(ACCEPT_SCREEN.button)}." (88). The What's changed card shows only when the last accepted version is at or
  after `WHATS_CHANGED.from` (91-96).
- `legal-document.tsx` (443 lines): "Important" (64), the contact-null line (152), the "Business details" heading
  (206) and labels (191-199: "Name", "Registration number", "Address", "Email", "Phone", "Website", "Information
  Officer"), the private-testing lines (221-222), `VersionLine` (233), "Part {letter}" (304), "Part {letter} · sections {a} to
  {b}" (352) and "Go to Part {letter}, {name}" (356).
- `legal-reader.tsx` (105 lines): the title (14, the literal `'Privacy Policy'` for privacy, else the document's
  own English title), "Back to the {title}" (59), "Close" (69).
- `terms-notes.tsx` (56 lines): "You accepted the Terms, the version of {date}. Read them again" (27-34) and "You
  accepted the version of {date} on {date}." with two endings (48-53). `fullDate` (12-14) is English.
- `update-app.tsx` (95 lines): "Please update {name} to continue" (57), "Our Terms were updated on {date}. This
  version of {name} can’t show them ..." (58), the four button labels (63-69), the notice (92) and lines 81-89.
- `components/privacy-policy.tsx`: "Who is responsible" (16-33), the list of other documents with hard-coded
  English titles (37-41: "Terms of Service", "Health and Safety Notice", "Community Rules"), "Our other documents"
  (90), "Read the {title}" (98).
- Document titles are part of the binding content but also appear in chrome (lists, accessibility labels, the
  reader title). The chrome needs a translated name per document id; today it reads `legalDoc(doc).title` or a
  literal.

### 2.2 Code keyed on English text

| Where | What it matches | Effect if the text were translated |
|---|---|---|
| `legal-document.tsx:23` `PART` | `^Part ([A-Z])\.\s+(.+)$` | part headers stop being recognised |
| `legal-document.tsx:25` `NUMBERED` | `^(\d+)\.\s+(.+)$` | needs Western digits and a full stop |
| `legal-document.tsx:27` `SUMMARY` | `In short`, `The short version` | summary blocks lose their styling |
| `legal-document.tsx:31-37` `sectionNumber` | a section title without its number | returns `undefined` |
| `subscribe-view.tsx:28` | `'The Voltrix Coach subscription'` | no link to Terms section 47 |
| `community-rules.tsx:10` | `'The short version'` | the posting screen shows no rules |
| `site/lib/legal.mjs:130-132` | the same three patterns | site legal pages lose structure |
| `site/lib/pages.mjs:10-17` `termsSection` | `'Complaints'` (287), `'What happens when you delete your account'` (412), `'Our record of what you accepted'` (413) | the site build stops (by design) |

These are safe while the documents stay English. They become a problem only if a translated copy of a document is
rendered by the same code; the design should give sections stable ids before that.

### 2.3 Dates and app names

- Three separate English month lists make the same date: `lib/terms.tsx:81-94` with `versionDate` (100-105) in
  the apps, `site/lib/legal.mjs:24-45` on the site, `scripts/legal/lib/model.mjs:69` and `:81-88` in the
  generator. `TERMS_UPDATED` is a pre-made English string; the apps call `versionDate(version)` where they show a
  date (`update-app.tsx:58`, `terms-notes.tsx:27`, `:48`). formats.md covers the format itself.
- `APP_NAMES` (`lib/terms.tsx:27`): `{ coach: 'Voltrix Coach', client: 'Voltrix' }`. Brand names, not
  translated.

### 2.4 The record of acceptance

- What is saved: `TermsPayload` = `version`, `app`, `checks`, `platform`, `accepted_at`
  (`lib/terms.tsx:34-40`), sent to the server and kept in `terms_acceptances`
  (`supabase/migrations/20261011130000_terms.sql:47-71`). No language, no indication of which text was shown.
- The Terms call this record the evidence of what someone accepted (section 29, "Our record of what you
  accepted", quoted on the site at `site/lib/pages.mjs:413`, `:464-472`).

## 3. The website (`site/`)

### 3.1 How it is built

- `site/build.mjs` (206 lines) writes static files: fonts copied from `apps/client/public/fonts` (24-31), the
  invite language files (77-94), and a `site` object for the invite script with the language list and the
  right-to-left list (96-111).
- Pages: `site/lib/pages.mjs` (583 lines) and `site/lib/html.mjs` (202 lines). Legal pages: `site/lib/legal.mjs`
  (391 lines), which loads the app's `legal-content.ts` and runs the app's `privacy-policy.tsx` with stub modules.
- Words: "Everything else: `lib/pages.mjs`" (`site/README.md:25-26`).

### 3.2 Pages and their texts

| Page | Source | Words on the built page | Notes |
|---|---|---|---|
| Header and footer (every page) | `html.mjs:110-125`, `:128-160` | ~60 | `LEGAL_PAGES` titles (`html.mjs:103-108`), "This website uses no cookies and no trackers.", skip link (`html.mjs:193`) |
| Home `/` | `pages.mjs:86-236` | 407 | store badge texts "Get it on / Google Play", "Download on the / App Store", "Get it from / Microsoft Store" (`pages.mjs:25`, `:32`, `:39`), "{name} for iPhone is on its way." (`pages.mjs:57`) |
| Support `/support` | `pages.mjs:285-408` | 371 | FAQ (336-356) quotes app labels; plural-by-count English: `'aren’t' : 'isn’t'`, `'them' : 'it'` (316-317), `'are on their way' : 'is on its way'` (332); names joined with `' and '` (304) |
| Delete account `/delete-account` | `pages.mjs:410-483` | 778 | steps name app labels (414-420, 454); quotes Terms §28 and §29 "word for word" (464-472), class A |
| Terms, Privacy, Health, Community | `pages.mjs:261-283` with `legal.mjs` | 11,396 / 3,485 / 1,441 / 1,504 | class A; chrome in `legal.mjs`: contact line (165), Business details (171-199), version line (201), "Important" (222), "Part" (256, 270, 278) |
| Not found `/404` | `pages.mjs:485-499` | 84 | |
| Invite `/i/<code>` | `pages.mjs:503-583`, `src/invite.js` | 91 | see 3.4 |

`DOC_NOTE` on every legal page (`pages.mjs:258-259`): "The same text as in Voltrix and Voltrix Coach, in Settings
under Help. It is written in English, and the English text is the one that applies." This is stricter than the
Terms' own clause (`terms.mjs:553`: if a translation differs, "the version that is better for you applies"). Both
are true today because no translation exists; they disagree once one does.

Launch warnings (`site/lib/config.mjs:183-212`) and build errors are for the owner: class D.

### 3.3 Language and layout assumptions

- `<html lang="en" dir="ltr">` is written into every page (`html.mjs:167`) and the invite page (`pages.mjs:514`);
  `site/tests/build.test.mjs:203` asserts it.
- `slug()` (`html.mjs:41-49`) keeps only `a-z0-9`: a heading in a non-Latin script gives an empty id.
- CSS (`site/src/site.css`, 1,437 lines): some logical properties already (`inset-inline-start` 188,
  `padding-inline` 206, 406), but no `[dir=rtl]` rules; chevrons and arrows are not mirrored (894-898, 960-964,
  1181, 1285); uppercase with letter-spacing on `.eyebrow` (229-237), `.display` (242-249), `.title`
  (251-256), `.footer-title` (451-458) and at 649-652, which harms Arabic script (joined letters spread apart) and
  is meaningless in scripts without case; `.code` forces `direction: ltr` (1345), which is right for the invite
  code.
- Fonts (`site.css:6-40`, variables 71-72): three Inter and two Chakra Petch `woff2` subsets from
  `apps/client/public/fonts` (about 24 KB and 10 KB each). `fc-query` gives the same character set for all five:
  U+0020-007E, U+00A0-00FF (less one or two), U+0131, U+0152-0153, a few combining marks (U+0300-0301, 0303-0304,
  0308-0309, 0323) and punctuation. Of the decision languages, fontconfig reports full coverage for English,
  isiNdebele, siSwati, Sesotho, Xitsonga, isiXhosa, isiZulu, Kinyarwanda, Shona, Somali, Oromo and most Western
  European languages. Not covered: Afrikaans (only ŉ is missing, which is normally typed as ’n), Setswana and
  Sepedi (š), Tshivenḓa (ḓ ḽ ṅ ṋ ṱ), Hausa (ɓ ɗ ƙ), Yoruba (ẹ ọ ṣ), Igbo (ị ọ ụ), Maltese (ċ ġ ħ ż), Irish
  (fontconfig's set includes the old dotted letters), and every non-Latin script. The Arabic invite page today
  falls back to the browser's own fonts. The CSP allows fonts only from the site itself (`site/_headers:3`,
  `font-src 'self'`), so new fonts must be served from `assets/`.

### 3.4 How the invite page chooses a language (`site/src/invite.js`, 397 lines)

1. The page is built in English (`pages.mjs:503-583`) with a `<select id="lang">` of every language in
   `index.json`, each `<option lang="{code}">` (542-546). The invite code's element is `dir="ltr" translate="no"`
   (555). The `<noscript>` text (568-571, "Open Voltrix and tap “I have an invite code”. The code is the last part
   of this link.") and the Open Graph title and description (527-528, from `t('title')` and `t('lead')`
   in English) stay English; link previews in WhatsApp are always English.
2. On load, `pickLanguage(param, wanted, codes)` (55-63):
   - `?l=` in the link, if it matches a listed language, wins and is marked `explicit: true` (57);
   - else the first entry of `navigator.languages` (or `navigator.language`) that matches, in the person's order
     (59-60, 387-388), `explicit: false`;
   - else English (62).
   `matchLanguage` (43-51) matches the whole tag first, then the part before the first `-`, case-insensitively
   (`af-ZA` to `af`, `AR-eg` to `ar`, tests at `site/tests/invite-core.test.mjs:108-111`). A language file named
   with a script or region (`zh-Hant`, `pt-BR`) would match only that exact tag: `zh-Hant-TW` or `zh-TW` falls
   through to the next language.
3. `setLanguage(lang, explicit)` (314-339) fetches `/i/l/{code}.json`, sets `document.documentElement.lang` and
   `dir` (321-322, right-to-left if the code is in `index.json`'s `rtl` list, `isRtl` 65-67), and redraws every
   `data-t` element (211-217). If the fetch fails it falls back to English (335-336). The page is hidden for up to
   1,200 ms while this happens (101).
4. Choosing in the picker (380-386) sets `explicit: true`. Nothing is stored: no cookie, no local storage.
5. Only an explicit language is passed on: as `?l=` on the "Open the app" link (206-208) and as `l=` inside the
   Google Play `referrer` (`playLink`, 70-73; test `invite-core.test.mjs:147-149`). The Privacy Policy says so
   (`privacy.mjs:116-117`) and so does the Play data safety form (`store/data-safety.md:101`, `:110`).
6. The client app reads that language (`apps/client/src/lib/invite-link.ts:33-36` `languageOf`, `:88-100`
   `inviteFromReferrer`) and saves it with the pending invite (`app/i/[...code].tsx:22`,
   `app/+native-intent.ts:17`, `lib/pending-invite.ts:51`, `:56`), marked "for the language picker"
   (`invite-link.ts:21-22`). Nothing reads it yet.
7. The trainer's link never carries a language: `inviteLink` builds `{base}{code}` only
   (`apps/coach/src/lib/whatsapp.ts:121-125`), and `INVITE_BASE` is still `null` (`apps/coach/config/links.js:13`).
   The WhatsApp message itself is English (`whatsapp.ts:131-178`, quoting “I have an invite code” and Home).

### 3.5 The language files (`site/src/i/l/`)

- `index.json`: `languages` en "English", af "Afrikaans", ar "العربية"; `rtl` ["ar", "fa", "he", "ur"]. The
  right-to-left list lacks ps, ckb, sd, ug, dv and yi (Pashto and Kurdish are in decision 14).
- `en.json`: 23 keys, 172 words: `title`, `lead`, `codeLabel`, `copy`, `copied`, `getPlay`, `getAppStore`,
  `getApk`, `getWeb`, `getMs`, `open`, `openNote`, `noPlay`, `iosNote`, `apkNote`, `desktopNote`, `qrLabel`,
  `badTitle`, `bad`, `privacy`, `quiet`, `soon`, `language`.
- `af.json` and `ar.json` have every key (the build checks, `site/README.md:25-26`). Both quote the app's English
  button “I have an invite code” and the English tab name Home (`ar.json:13`, `:15`), because the app is English
  today. Once the app is translated, these must quote the translated labels in each language; the site cannot know
  which language the app is showing, so the safe wording names the label in the same language as the page.
- `soon` and `iosNote` describe the state of the iPhone app; `apkNote` says Voltrix is not on Google Play yet.
  They change with `config.json`, not with language.
- Caching: `/i/l/*` for one hour (`site/_headers`, `site/tests/build.test.mjs:326`).
- Tests pin the list: `invite-core.test.mjs:101-104` expects exactly `['en', 'af', 'ar']`;
  `build.test.mjs:35`, `:286`; `e2e.mjs:54-56`, `:434-488`.

## 4. Store (`store/`)

### 4.1 What users see (class C)

- `store/listings/en.json` (120 lines, `"locale": "en"` at 2, "in English" at 3). Per app: Play `title`,
  `shortDescription`, `fullDescription`; Apple `name`, `subtitle`, `promotionalText`, `description`, `keywords`;
  Microsoft `title`, `shortTitle`, `shortDescription`, `description`, `features` (17 client, 19 coach); and
  category names. Client at 15-65 (Play 28-32, Apple 33-39, Microsoft 40-64), coach at 66-118 (Play 79-83, Apple
  84-90, Microsoft 91-116). The three long descriptions per app are near copies, not identical (client 2,723,
  2,711 and 2,471 characters).
- Distinct texts: client 29 (1,661 words), coach 31 (1,831 words). Keywords are English search terms, "PT"
  included (`en.json:38`, `:89`); they need choosing per language, not translating.
- Store names: "Voltrix: Personal Training" (client, `en.json:29`, `:34`, `:41`) and "Voltrix Coach". The part
  after the colon is translatable; the app's own name on the phone stays "Voltrix" (`apps/client/app.json:3`).
- `store/whats-new/en.txt`: one block per app headed `[<Play title>]`. Play publishing finds the block by the
  English Play title (`scripts/play-publish.mjs:243`), so every language file must keep the English header even if
  the store title is translated.
- Contact (`en.json:4-13`): email and phone `null`, URLs to the English site pages.

### 4.2 Checks and claims

- `store/check.mjs` (526 lines) reads only `listings/en.json` (19) and `whats-new/en.txt` (306). Its text rules
  are English (56-89, 107-113, 140-152), its claim check matches English phrases to proofs in `claims.md`
  (346-382), and `COUNTS` (385-448) ties numbers in the listing, written as digits or English number words
  (385-387), to the code: for example "currencies" against `apps/coach/src/lib/money.ts` (409-410), and the age
  against the Terms' "You must be (\d+) or older" in `legal-content.ts` (444). The Play and Apple texts differ
  where the stores do ("fingerprint or face unlock" on Play, "Face ID or Touch ID" on Apple, `en.json:82`, `:88`).
- `store/claims.md` (94 lines) proves each claim by quoting English strings in the apps (for example 18, 31, 33,
  36, 42, 74-76, 80). When those strings move into catalogues, the quoted file and line proofs break.
- `scripts/tests/web-app.test.mjs:15-26` checks that the web manifests match the Microsoft listing fields.

### 4.3 Owner-facing store material (class D)

`store/README.md`, `PIPELINE.md` (primary language English, 118; listings in English, 153), `declarations.md`,
`data-safety.md` (time zone 34, 69; referrer language 101, 110; planned items 111), `app-privacy.md` (51, 79),
`content-rating.md`, `review-notes.md` (44, 83), `permissions-coach.txt`, `permissions-client.txt`. English
answers to store forms. If the apps start storing a language per account (DECISIONS: "the choice saved per
account"), `data-safety.md` and `app-privacy.md` need checking for a new data item; no wording is needed for users.

### 4.4 Store languages and the Play script

- `scripts/play-publish.mjs`: `PLAY_LANGUAGES` maps 22 codes to Play's names (36-59: de, es, fr, it, ja, ko, nl,
  pl, pt, ru, sv, tr, zh, he to iw-IL, da, fi, el, hu, cs, no, nb, hi); English follows the app's default
  (`playLanguage`, 258-261); any other code is passed through unchanged (260). Release notes are limited to 500
  characters (`NOTES_MAX`, 32). Tests at `scripts/tests/play-publish.test.mjs:361-362`, `:521-528`.
- Not checked (no network): which of the 99 languages each store accepts. From what I know but did not verify,
  App Store Connect has about 40 listing languages and none of the South African ones except English; Google Play
  has af and zu among others; Microsoft Partner Center has the widest list. A passed-through code Play does not
  know makes the upload fail.
- `scripts/store-check.mjs` (624 lines) checks binaries and permissions, not texts.

### 4.5 Countries

`store/countries.md:7-8`: list in South Africa only while the Terms say Voltrix is for South Africa; every other
country after Release D. EU "trader" details need a working phone and email first (`countries.md:29`). Release C
translations therefore reach store visitors only in South Africa, unless this changes.

## 5. App config: names, permission texts, language support

### 5.1 App names

`apps/coach/app.json:3` "Voltrix Coach", `apps/client/app.json:3` "Voltrix". Brand names, kept in every language.
The web manifests repeat them (5.5).

### 5.2 iOS permission texts (class C)

iOS shows these in the phone's language only if the app ships an `InfoPlist.strings` for that language. Today
there is none. Each plugin writes its text to the matching `NS...UsageDescription` key; where two plugins set the
same key, the texts are identical.

| Key (plugin) | Coach (`apps/coach/app.json`) | Client (`apps/client/app.json`) |
|---|---|---|
| Photos (`expo-image-picker`, `expo-media-library`) | 35, 80: "Allow Voltrix Coach to use your photos so you can share stories, reels, workout videos and chat photos and add a profile photo." | 49, 80: "Allow Voltrix to use your photos so you can share stories, reels and chat photos, add a profile photo and add progress photos." |
| Camera (`expo-image-picker`, `expo-camera`) | 36, 72: "... to scan food barcodes, film workout videos, and for video calls, chat photos, stories and reels." | 50, 72: "... to scan food barcodes, for video calls, chat photos, stories, reels and progress photos." |
| Microphone (`expo-image-picker`, `expo-audio`, `expo-camera`) | 37, 59, 73 | 51, 59, 73 (same sentence with the other name) |
| Face ID (`expo-local-authentication`) | 43 | 35 |
| Location when in use (`expo-location`) | 65: "... so clients near you can find you." | 65: "... to find trainers near you." |
| Save photos (`expo-media-library`) | 81 | 81 |

Six distinct texts per app, twelve in all, about 20 words each. `apps/*/config/stores.js:106-110` adds
`NSLocationDefaultAccuracyReduced` (no text).

### 5.3 Android permission rationale

Android shows its own system texts for permissions; there is no rationale text in the manifest. The apps' own
explanations before asking are screen texts, already in the app inventories: `components/barcode-scanner.tsx:180`,
`call.tsx:50-53`, `:814`, `lib/push.ts:220-236`, `lib/notify.ts:39`, `lib/chat-photo.ts:34`, `lib/media.ts:66`,
`lib/location.ts:18`, coach `lib/workout-videos.ts:81`, client `lib/save-video.ts:7`, client `lib/progress.ts:301`.
Android notification channel names are in coach-texts.md:716-732.

### 5.4 `config/i18n.js` and expo-localization

- `apps/*/config/i18n.js` (identical, 4 lines) is `module.exports = (config) => config;`, with the note that WP0b
  fills it "with the expo-localization plugin and the locales the phone's own per-app language list offers". It is
  the first part applied in `apps/*/app.config.js:6`, `:12`.
- `expo-localization` is not installed in either app. The SDK's expected version is `~57.0.2`
  (`apps/coach/node_modules/expo/bundledNativeModules.json:61`).
- Expo's app config already supports a `locales` key ("per-locale values for System Dialog prompts such as
  Permissions Boxes", `apps/coach/node_modules/@expo/config-types/build/ExpoConfig.d.ts:176-183`).
  `apps/coach/node_modules/@expo/config-plugins` (57.0.10) writes iOS `{lang}.lproj/InfoPlist.strings` lines as
  `${key} = "${value}";` (`build/ios/Locales.js:63-70`) and Android `values-b+{lang}/strings.xml` with each value
  wrapped as `"${v}"` (`build/android/Locales.js:66-76`). Neither
  escapes a `"` inside a value: a translation with an ASCII double quote breaks the build or the string, so the
  generator for these files must escape or refuse it.
- For the phone's per-app language lists (iOS Settings, Android 13+), the app must declare its languages: on iOS
  `CFBundleLocalizations` and on Android a `localeConfig`. From Expo's documentation (not verifiable here, the
  package is absent), the expo-localization config plugin writes both from a `supportedLocales` option and can set
  right-to-left support. That list should come from the same language list as the catalogues, so a hidden
  language (DECISIONS: "a language that fails a check is hidden") is also left out of the phone's list.

### 5.5 Web app shells (class C)

- `apps/*/public/index.html`: `<html lang="%LANG_ISO_CODE%">` (2), filled at build time from `expo.web.lang`,
  default `'en'` (`expo/node_modules/@expo/cli/build/src/start/server/webTemplate.js:53`, `:81`); neither
  `app.json` sets it. `<title>%WEB_TITLE%</title>` (7). `<noscript>` "You need to enable JavaScript to run this
  app." (118-120). One HTML file per build, so the language here is fixed at build time; the running app must set
  `document.documentElement.lang` and `dir` itself.
- `apps/*/public/manifest.webmanifest`: `name`, `short_name`, `description` (3-5), `"lang": "en"`, `"dir": "ltr"`.
  Client name "Voltrix: Personal Training", short name "Voltrix"; coach "Voltrix Coach". One manifest per site, so
  one language for the install prompt.
- `apps/*/public/sw.js` offline page: `<html lang="en">` (coach 26, client 27), "No connection" (coach 64, client
  65), "{name} couldn’t reach the internet. Check your Wi-Fi or mobile data, then try again." (65 / 66), "Try
  again" (66 / 67). Written in the service worker, so it cannot read the app's catalogue unless the app passes
  the language to it.

## Gaps and questions

### For the attorney

1. **Translations and the language clause.** Terms §34: "If we ever offer a translation and it differs, the
   version that is better for you applies." (`terms.mjs:553`). Decision 11 shows translations "marked as
   summaries". Is a machine translation of the acceptance screen, or of a whole document labelled as a summary,
   "a translation we offer"? If yes, every difference between it and the English is read in the person's favour.
2. **Is translating the acceptance screen a material change?** The README makes the key points, Important box and
   ticks material (`scripts/legal/README.md:90`). The English stays; the question is whether showing them in
   another language needs a new `TERMS_VERSION` and acceptance per language.
3. **Plain language and notice in the person's language.** The Important box exists to draw attention to risk and
   limitation clauses (Consumer Protection Act s49, plain language s22). Is an English Important box enough for a
   South African who chose isiZulu, until the native-checked translation is shown? Decision 12 already orders these
   texts first.
4. **The record of acceptance has no language** (`lib/terms.tsx:34-40`, `terms.sql:47-71`). For evidence (ECTA
   s15), the record should show which language and which text was shown. Adding a field is a schema and Privacy
   question (5).
5. **Privacy Policy and a saved language.** DECISIONS saves the language "per account". The Privacy Policy lists
   settings as "appearance, units and how long before a session you’re reminded" (`privacy.mjs:42`) and a
   "Matters" change includes "collecting a new kind of information" (`README.md:131-133`). This conflicts with "never
   change wording in this release" unless the attorney says a language setting needs no new wording.
6. **Two different statements about which text applies:** the site's `DOC_NOTE` ("the English text is the one that
   applies", `site/lib/pages.mjs:258-259`) and Terms §34 ("the version that is better for you"). The site note is
   not binding text and can be changed; it should match whatever the attorney decides.
7. **South Africa in the binding text** (1.5). Translated apps and listings will reach people the Terms tell
   "Voltrix is meant for people in South Africa". Release D, but the language picker makes it visible sooner.

### For the design

8. **Short legal texts need their own home.** They are generated into `legal-content.ts`, which must stay
   import-free for the site (`site/lib/legal.mjs:87-93`). Translations of `ACCEPT_SCREEN`, `WHATS_CHANGED`,
   `SUBSCRIPTION_LINES` and the Community short version need a catalogue keyed by stable ids, the English
   fallback with a translated note (decision 12), and a link to the English text each translates (so a change to
   the English invalidates the translation). `community-rules.tsx:31-33` copies the Community intro by hand; it
   should read from the same source.
9. **Sentences built from pieces in the gate:** the overdue sentence embeds the button label
   (`terms-gate.tsx:88`) and so does the button's accessibility hint (257); "To delete your account, use {other
   app}" (241); "{n} of {m} ticked" (263) needs a plural; "Part {letter} · sections {a} to {b}"
   (`legal-document.tsx:352`).
10. **Document names in chrome:** a translated name per document id, for lists and labels
    (`privacy-policy.tsx:37-41`, `legal-reader.tsx:14`, `terms-gate.tsx:200`, `html.mjs:103-108`), while the
    document body stays English. The reader should say the document is in English, in the person's language.
11. **Three English month lists** for the same date (`lib/terms.tsx:81-105`, `site/lib/legal.mjs:24-45`,
    `model.mjs:69-88`). The apps should format the version date with the region formats; the site and the attorney
    copy can stay English.
12. **The site.** No decision covers the site's own pages. Options: keep them English (they sit next to the
    binding English documents), or translate home, support and delete-account like the invite page. If they stay
    English, the support and delete-account steps that name app buttons (`pages.mjs:336-356`, `:414-420`,
    `:454`) are wrong for anyone using the app in another language; they could describe places instead of labels.
    The support page's count-based English (`pages.mjs:304`, `:316-317`, `:332`) must become whole sentences if
    translated.
13. **The invite page:** add the languages from the app's list (each needs every key); extend `rtl` to the
    decision-14 right-to-left languages (ps, ckb); make the trainer's link carry the trainer's or the client's
    language as `?l=` if wanted (`whatsapp.ts:121-125`); have the client app use `PendingInvite.lang` to preselect
    its language picker (`invite-link.ts:21-22`); translate the WhatsApp invite message with it (coach-texts.md
    area 3); quote app labels in the page's language (3.5); name language files so `matchLanguage` finds them
    (`invite.js:43-51`: a `zh-Hant` or `pt-BR` file matches only that exact tag). Open Graph text and `<noscript>`
    stay English (`pages.mjs:527-528`, `:568-571`) unless the page is built per language.
14. **Site fonts and right-to-left:** the Latin-1 subsets miss letters of Setswana, Sepedi and Tshivenḓa, of
    Hausa, Yoruba, Igbo and Maltese, and every non-Latin script (3.3); Arabic needs a font (decision 16 allows one
    under 1 MB for the apps; the site needs its own copy under `font-src 'self'`); the CSS needs `[dir=rtl]` rules, mirrored chevrons and no
    uppercase or letter-spacing for scripts without case or with joined letters.
15. **Store listings:** decide which languages get listings, per store (store language lists unverified here),
    while the apps are listed in South Africa only (`countries.md:7`). `check.mjs` and `claims.md` assume one
    English file; per-language files need their own length checks and no claims check, or claims keyed by id.
    `whats-new/<code>.txt` blocks must keep the English Play title as header (`play-publish.mjs:243`), and Play
    language codes outside the 22 mapped ones are passed through unchecked (`play-publish.mjs:260`).
16. **Permission texts and per-app language lists:** fill `config/i18n.js` with the expo-localization plugin and
    `locales` from the same catalogue as the app; escape `"` for both writers (5.4); keep hidden languages out of
    `supportedLocales`.
17. **Web shells:** `index.html` and the manifest have one language per build; the offline page in `sw.js` is
    English. The running app must set `lang` and `dir` on the page itself; the offline page needs the chosen language passed in or a
    small built-in set of translations.
