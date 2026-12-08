# Store pack

Everything the Google Play, Apple App Store and Microsoft Store forms ask for, in English, for both apps: **Voltrix** (for clients) and **Voltrix Coach** (for trainers). Every promise in the text is something the apps really do today, and `claims.md` shows where.

## What each file is

| File                                           | What it is                                                                                                                                                                                           |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `listings/en.json`                             | All the store text: names, short and long descriptions, Apple keywords and promotional text, and the Microsoft feature list. Also the website links and the contact details (empty until they work). |
| `claims.md`                                    | Every promise in the store text, with the file in the app that proves it.                                                                                                                            |
| `whats-new/en.txt`                             | The first release notes. Google Play asks for them; Apple doesn't on a first version; leave Microsoft's blank.                                                                                       |
| `listings/<code>.json`, `whats-new/<code>.txt` | Google Play's listing and release notes in each other language, made from the translations (see "Other languages" below). Never edit these by hand.                                                  |
| `data-safety.md`                               | The answers for Google Play's Data safety form.                                                                                                                                                      |
| `app-privacy.md`                               | The answers for Apple's App Privacy form.                                                                                                                                                            |
| `content-rating.md`                            | The age rating answers (Google and Microsoft use the same form; Apple has its own).                                                                                                                  |
| `declarations.md`                              | Everything else the stores ask: ads, target age, health, encryption, categories and more.                                                                                                            |
| `review-notes.md`                              | Notes for the people who review the apps, with the demo accounts and where to find each feature.                                                                                                     |
| `countries.md`                                 | Where to list the apps, now and later.                                                                                                                                                               |
| `check.mjs`                                    | Checks every length limit and store rule, that each proof in `claims.md` still holds, and that the numbers match the apps. Run `node store/check.mjs` after any change to the text or the apps.      |
| `PIPELINE.md`                                  | How the store builds are made and sent, and the steps to set them up, click by click.                                                                                                                |
| `permissions-*.txt`                            | The Android permissions each app may ask for. A store build that asks for anything else stops.                                                                                                       |

## What to paste where

To print any one field ready to copy, run for example `node store/check.mjs --print client play fullDescription` (use `client` or `coach`, then `play`, `apple` or `microsoft`, then the field name below).

**Google Play Console**, Main store listing:

| Box                              | Field in `listings/en.json`              |
| -------------------------------- | ---------------------------------------- |
| App name                         | `play.title`                             |
| Short description                | `play.shortDescription`                  |
| Full description                 | `play.fullDescription`                   |
| Release notes (when you release) | the matching block in `whats-new/en.txt` |

**App Store Connect**, App Information and the version page:

| Box                                   | Field                                                        |
| ------------------------------------- | ------------------------------------------------------------ |
| Name                                  | `apple.name`                                                 |
| Subtitle                              | `apple.subtitle`                                             |
| Promotional Text                      | `apple.promotionalText`                                      |
| Description                           | `apple.description`                                          |
| Keywords                              | `apple.keywords`                                             |
| Support URL, Marketing URL, Copyright | `contact.supportUrl`, `contact.website`, `contact.copyright` |
| App Review Information, Notes         | the Apple block in `review-notes.md`                         |

**Microsoft Partner Center**, Store listing:

| Box               | Field                             |
| ----------------- | --------------------------------- |
| Product name      | `microsoft.title`                 |
| Short title       | `microsoft.shortTitle`            |
| Short description | `microsoft.shortDescription`      |
| Description       | `microsoft.description`           |
| Product features  | `microsoft.features`, one per box |

## Other languages

Google Play shows the listing and the release notes in the language of the phone. Only the English is written here by
hand. For every other language that the website shows and Google Play takes, `node i18n/tools/build.mjs --store` makes
`listings/<code>.json` (each app's Play title and both descriptions) and `whats-new/<code>.txt` (laid out like
`en.txt`, with the English Play titles in the brackets) from the translations in `i18n/tr/<code>/store/`. To change one,
change the translation and run the build again; `--store --check` fails when the files here differ from what it makes.

- **English is in two places that must say the same:** `listings/en.json` and `whats-new/en.txt` here, and
  `i18n/en/store/listing.json` and `i18n/en/store/whatsNew.json`, which the translators work from. Change both
  together; the build stops while they differ.
- **Sending them:** each Android store build sends every other language's listing and release notes to Google Play in
  the same change as the release (`scripts/play-publish.mjs upload` finds `listings/` beside `--notes store/whats-new`).
  The listing in the app's default language in Play Console (English) is still typed in by hand from `listings/en.json`.
- **Apple and Microsoft** get English only for now.
- `node store/check.mjs` checks them too: Google Play's limits, that each file holds the Play fields and nothing else,
  that every listing has its release notes, Voltrix spelt right, no emoji and no Gmail address. Punctuation and spacing
  follow each language's own rules, so the English wording rules apply to English only.

## What you need to decide or do

1. **Public email and phone.** Every store needs a public email, and the EU also needs a phone number. Once `hello@getvoltrix.app` works and you have a business number, put them in `contact` in `listings/en.json` and in the apps' business details.
2. **The client app's store name.** Another app is already called "Voltrix" on the App Store, so the client app is listed as **Voltrix: Personal Training** everywhere. On the phone the icon still says "Voltrix". Say if you'd like a different name.
3. **Developer accounts as a company.** So the stores show "Voltrix (Pty) Ltd" instead of your own name, sign up to Google Play and Apple as an organisation. Both ask for the company's D-U-N-S number (a business ID from Dun & Bradstreet).
4. **Demo accounts for the reviewers.** Make one demo trainer and one demo client, as described at the top of `review-notes.md`, and fill in the details there.
5. **Countries.** South Africa first, then worldwide after the worldwide release, as in `countries.md`.
6. **Before you submit,** these must be done by other packages: the website pages for privacy, support and account deletion are live (R2); the coach app shows no price or trial in store builds (R11, done; with Early access on in Owner centre, Controls, new trainers go straight in); and store builds no longer send people to the Android download on GitHub from the trainer's invite (R3, R11), because Google Play only allows updates through Play. The update screen already sends store builds to Google Play, and the iPhone privacy manifest, the web app manifest and the app settings the stores need are in place (R1).
7. **After launch,** look at reports at least once a day. Apple expects reports about posts to be dealt with quickly (usually within 24 hours).
8. **Screenshots** and Google Play's feature graphic are made separately; they aren't in this pack.

If the apps change, update the text, update `claims.md`, and run `node store/check.mjs` again. It fails when a file named in `claims.md` no longer has the words or names its note quotes, or when a number in the text (50 built-in exercises, 12 currencies, eight accent colours, 12 weeks ahead, 18 or older) no longer matches the apps.
