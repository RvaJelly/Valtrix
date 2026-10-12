# Legal text

One source for the Terms of Service, the Health and Safety Notice, the Community Rules, the acceptance screen
("Before you start"), the What's changed lines and the Voltrix Coach subscription summary. The build turns it
into:

- `apps/coach/src/components/legal/legal-content.ts` and `apps/client/src/components/legal/legal-content.ts`,
  the module both apps show the text from. The two files are always the same bytes.
- `scripts/legal/out/`, the attorney's copy: one Markdown file per document, with the exact words the apps
  show plus the legal basis and build notes, and `legal-content.json`, the same text as data.

**Never edit `legal-content.ts` or anything in `out/` by hand.** Change the content, then build.

The Privacy Policy is not built here yet: see [The Privacy Policy](#the-privacy-policy).

## Build and check

Needs Node 22.18 or newer. The build formats the TypeScript with prettier 3.8.1 through `npx`, which downloads
it the first time and keeps it after that. Without internet, point `LEGAL_PRETTIER` at a prettier 3.8.1
binary instead. There is nothing to install.

```bash
node scripts/legal/build.mjs                 # write both apps' legal-content.ts and scripts/legal/out
node scripts/legal/build.mjs --check         # change nothing; exit 1 if any file differs from a fresh build
node --test scripts/legal/tests/*.test.mjs   # the rules below, and that the committed files are fresh
```

`--check` prints each file that differs, the first line and character that do, and the words around them in
the file and in a fresh build. The usual cause is a content change that was committed without running the
build: run the build and commit what it writes. If a generated file was changed on purpose instead (a hand
fix, or a merge that brought in another branch's change to `legal-content.ts`), make the same change in
`content/` first. The build writes whatever the content says, so building first would undo it.

`--root <folder>` runs either command on another copy of the repository.

## Changing a sentence

1. Find it in `content/`. Searching for a few of its words works. Apostrophes are straight (`'`) in the
   source; the build makes them curly (`’`) for the apps.

   | File                        | What it holds                                                       |
   | --------------------------- | ------------------------------------------------------------------- |
   | `content/terms.mjs`         | Terms of Service                                                    |
   | `content/health.mjs`        | Health and Safety Notice                                            |
   | `content/community.mjs`     | Community Rules                                                     |
   | `content/acceptance.mjs`    | The acceptance screen: key points, the Important box, ticks, button |
   | `content/whats-changed.mjs` | What's changed, shown to people accepting again                     |
   | `content/subscription.mjs`  | The short list on the Voltrix Coach Subscribe screen                |
   | `content/business.mjs`      | `BUSINESS`: the company's name, registration, address, contacts     |
   | `content/version.mjs`       | `TERMS_VERSION` and `TERMS_UPDATED`                                 |

2. Change it. The build refuses text that breaks these rules, and says where:
   - Plain words, no Markdown, no email addresses (contact details come only from `BUSINESS`), and no
     straight double quotes (write “ and ”).
   - No em dashes, in the app text or in the notes for the attorney.
   - `{app}` is the only placeholder. It shows as "Voltrix" or "Voltrix Coach".
   - Never type a section number. Write `{{ref:key}}`, where `key` is the Terms section's `key`; the build turns
     it into that section's number, so numbers stay right when a section is added or moved. It works in every
     document and note.
   - `important: true` puts a block in the highlighted Important box (CPA s49: limits on what Voltrix is
     responsible for, risks a person accepts, costs they cover, facts they confirm). `contact: true` ends a
     block with the contact line.
   - `basis` (the legal basis) and `flag` (what must be built or decided) appear only in the attorney's copy.
   - The Business details box and the acceptance screen's build spec in the attorney's copy are in
     `lib/markdown.mjs`.
3. Decide whether the change is material (next section). If it is, set the new version first.
4. Record it: add `{ "doc", "section", "before", "after", "why" }` to the change log for this version in
   `history/` (start a new file for a new version, for example `history/2026-12-01-changes.json`).
5. Run the build, read the change in `out/*.md` (that is what the attorney sees) and in `legal-content.ts`,
   run the tests, and commit the content, both apps' `legal-content.ts`, `out/` and `history/` together.

## When a change is material

A material change needs a new `TERMS_VERSION`, and everyone accepts again before they carry on. This is the
working rule; when in doubt, treat the change as material and ask the attorney.

**Material** (new version):

- anything that changes what someone may do, must do, or can claim;
- anything about what anyone pays, when, or how a subscription, refund or cancellation works;
- limits on what Voltrix is responsible for, risks a person accepts, indemnities, or facts a person confirms;
- who the agreement is with (as when Voltrix became a company in version 2026-10-13);
- a new feature the Terms must describe, or a promise taken out;
- the acceptance screen's key points, Important box or ticks.

**Not material** (same version, still build and commit): spelling and punctuation, clearer wording that keeps
the meaning, a fixed cross-reference, the attorney-only notes (`basis`, `flag`, `lib/markdown.mjs`), and
filling in `BUSINESS` email, phone or website once each one works (the apps were built to show them, and
every contact line fills in by itself). When filling one in, also update the Business details box notes in
`lib/markdown.mjs`, which say what is still empty, and the test that expects it to be empty
(`tests/content.test.mjs`). `BUSINESS.email` must be a Voltrix address, never a personal or free-mail one.

The build notices when the text the apps show changes and the version doesn't, and says so.

**A new version, step by step:**

1. The attorney approves the change.
2. In `content/version.mjs`, set `TERMS_VERSION` to the day it takes effect, `'YYYY-MM-DD'` (a letter after
   it for a second version on the same day), and `TERMS_UPDATED` to the same day in words. The build checks
   that they match.
3. In `content/whats-changed.mjs`, set `from` to the version people last accepted and write 1 to 4 plain
   lines about what changed.
4. Build, test and commit as above.
5. Publish it on the server, as `supabase/migrations/20261011130000_terms.sql` (section 3) describes: add the
   version to `private.terms_versions` when the builds that carry it ship, give the notice the Terms promise
   (20 business days for changes that affect people's rights or what they pay), then set `private.settings`
   `terms_version` on the day it takes effect. Everyone is then asked to accept again, and older builds ask
   to be updated.

Every version's text stays in git: `out/*.md` and `legal-content.ts` at the commit that made it.

## The Privacy Policy

The Privacy Policy is still kept by hand in `apps/coach/src/components/privacy-policy.tsx` and
`apps/client/src/components/privacy-policy.tsx` (the same bytes in both apps). It reads `BUSINESS` and the
version line from `legal-content.ts`, so the company details and the date stay in step. When you change it,
change both files the same way and log each sentence in `history/` as for the Terms. A later release moves it
into this build.

## For the attorney

- **The documents:** `out/terms-of-service.md`, `out/health-and-safety.md`, `out/community-rules.md` and
  `out/acceptance-screen.md` are the exact words the apps show. Blocks marked IMPORTANT are in a highlighted
  box in the apps. The _Legal basis_ lines and **Ryan / build** notes appear only in these files.
- **What changed and why:** `history/release-b-changes.json` (version 2026-10-13) and
  `history/release-a-changes.json` (version 2026-10-11) list every changed sentence with what it said before,
  what it says now and why. `history/*-privacy-changes.json` do the same for the Privacy Policy, and
  `history/release-a-decisions.md` records how each finding of the three reviews before Release A was dealt
  with. `history/release-a-privacy-policy.md` describes the Release A Privacy Policy. These two name some
  working notes from that time (the three reviews, `for-ryan.md`, the restore notes) that were never in the
  repository.
- **Corrections:** mark up the Markdown. A developer changes `content/` to match and builds, and the Markdown
  then shows the corrected text, so the attorney's copy and the apps can't drift apart.

## How the build works

- `content/*.mjs`: the text and the notes.
- `lib/model.mjs`: numbers the Terms sections, turns `{{ref:...}}` into numbers, makes apostrophes curly, and
  checks everything (the rules above, the agreed shape of each field, `BUSINESS`, the version date).
- `lib/markdown.mjs`: the attorney's copy.
- `lib/typescript.mjs`: `legal-content.ts`, formatted with prettier 3.8.1 (pinned: another version could lay
  the file out differently), then imported back to prove it holds exactly the model.
- `lib/generate.mjs`: every file the build writes; `build.mjs` writes or checks them.

The text came from the Release A and Release B drafting scripts, which edited the source sentence by sentence.
Their final text, with Release B's later fix to section 27, is now the source here, and the build lays out
every file byte for byte as those scripts did.
