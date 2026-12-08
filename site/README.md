# getvoltrix.app

The Voltrix website: the company page, the invite page (`/i/<code>`), the legal pages, support and account
deletion. Plain HTML, CSS and a little JavaScript, built by one script. No framework, no cookies, no trackers,
nothing loaded from anywhere else.

## Build, look, test

```sh
npm ci --prefix site          # once: TypeScript, to read the apps' legal text
node site/build.mjs           # writes site/dist and lists what is still missing before launch
npm run preview --prefix site # builds, then serves site/dist at http://localhost:8788 the way Cloudflare Pages does
npm test --prefix site        # code reading, languages, build output, legal text equal to the apps'
```

`site/tests/e2e.mjs` checks every page in a real browser (phone and computer, light and dark, larger text) and
saves screenshots. It needs Playwright; see the top of the file.

## Where the words come from

- **Legal pages:** straight from the apps, never copied by hand. The Terms of Service, the Health and Safety
  Notice and the Community Rules come from `apps/client/src/components/legal/legal-content.ts`; the Privacy Policy
  is the app's own `privacy-policy.tsx`, run by the build, showing `PRIVACY` from the same file. That file is
  built by `scripts/legal` (change the text there), and the site follows.
- **Invite page:** English is in the HTML; the words are the catalogue `i18n/en/site/invite.json` and its
  translations (`i18n/tr/<code>/site/invite.json`). `node i18n/tools/build.mjs --site` writes `src/i/l/<code>.json`
  for English and every language visible on the web, and `src/i/l/index.json`: the languages (English first, then
  by their own names), the right-to-left ones, and `aliases`, the apps' language-matching rules as a table (so
  `zh-TW` finds `zh-Hant` and `es-AR` finds Latin American Spanish, never Spain's). These files are generated and
  committed: change the catalogue, never the files (`--site --check` and `tests/languages.test.mjs` fail if they
  differ). Today's hand-made `af.json` and `ar.json` stay as they are until Afrikaans and Arabic are visible; then
  the build writes them from their translations, which were seeded from them. The page picks `?l=` first, then
  the visitor's languages in order, by the apps' rules (`src/invite.js`, held to `i18n/core/locale.ts` by
  `tests/languages.test.mjs`). The alias table reaches the page only once `build.mjs` passes it on
  (`VOLTRIX_SITE.aliases`, not yet): until then the page matches exact codes and languages, which picks the same for
  every language listed today, and `tests/languages.test.mjs` fails as soon as a listed language needs the table
  (`zh-Hant` for `zh-TW`, `es-419` for `es-AR`). The messages quote the client app's labels through `{@key}`
  references, so a quote matches the app in that language.
- **Type per script:** `src/site.css` follows the page's language (`<html lang>`) the way the apps do
  (design-worldwide §6.2): Inter headings where Chakra Petch lacks the letters, Noto Kufi Arabic for Arabic-script
  headings, Noto Nastaliq Urdu for Urdu, the system's fonts for the other scripts, no uppercase or letter spacing
  where they would be wrong, and taller lines where a script needs them. The font files are the client app's
  (`apps/client/public/fonts`, listed in `build.mjs`), each subset with its `unicode-range`, so a browser downloads
  one only for the letters a page draws.
- **Support and account deletion:** the steps quote the apps' English labels, and say where each button or icon
  is, so they help in any language the app is in.
- **Everything else:** `lib/pages.mjs`.

## config.json

Who runs Voltrix, and every store link and app ID. Anything that doesn't exist yet stays `null` (or `[]`), and
the site hides what it has no value for. The build refuses a value that looks wrong.

| Key                                     | What to put there, once it exists                                                              |
| --------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `business.email`                        | The public address, `hello@getvoltrix.app` (only an `@getvoltrix.app` address is allowed)      |
| `business.phone`                        | A public phone number, if there will be one                                                    |
| `client.playUrl`, `coach.playUrl`       | `https://play.google.com/store/apps/details?id=<package>`                                      |
| `client.appStoreId`, `coach.appStoreId` | The App Store number only, like `6700000000`                                                   |
| `client.playSigningSha256` (and coach)  | Play Console, App integrity, App signing: the SHA-256 fingerprint(s). Writes `assetlinks.json` |
| `appleTeamId`                           | Apple's 10-character Team ID. Writes `apple-app-site-association`                              |
| `client.opensInviteLinks`               | `true` once a Voltrix version that opens `/i/` links is out                                    |

`node site/build.mjs --strict` fails while anything on the launch list is still missing.

### Invite links that open the app

Voltrix (from B+1 on) claims `https://getvoltrix.app/i/...` (`apps/*/config/links.js`). A phone only lets
it open those links once this site serves the matching `/.well-known` file, and these are the placeholders for
them (the build writes each file only once its value is filled in, and `tests/app-links.test.mjs` checks the IDs
against the apps' `app.json`):

Ryan sends the first two once the store accounts exist, and we fill them in here and publish the site. He never
edits this file.

1. **`client.playSigningSha256`: `[]` until it is filled in.** Play Console, Voltrix, Test and release, App
   integrity, App signing: the **SHA-256 certificate fingerprint** of the app signing key (and of the upload key,
   if Android testers install builds signed with it), like `AB:CD:...` (32 pairs).
2. **`appleTeamId`: `null` until it is filled in.** developer.apple.com, Account, Membership details: the
   10-character **Team ID**.
3. **`client.opensInviteLinks`: `false` until** a Voltrix version that opens `/i/` links (B+1 or later) is in
   people's hands. Then the invite page's "Open it" button opens the invite itself.

Until then a tapped invite link opens this page, which still works: it offers the app and shows the code.

## Publishing

`.github/workflows/site-deploy.yml` (Actions, **Website**) builds and tests the site on every pull request and
every change to `main` that touches it or the apps' legal text, and can be started by hand. A run on `main`
publishes it to the Cloudflare Pages project `voltrix-site` (production branch `main`) once the repository has the
`CLOUDFLARE_API_TOKEN` secret and the `CLOUDFLARE_ACCOUNT_ID` variable (a secret works too). Until then each run
keeps the built site as a download (`voltrix-site`) that can be dragged into Cloudflare Pages by hand.

The workflow doesn't make the Pages project or give it its address, so the first time, in this order:

1. **The domain.** If `getvoltrix.app` isn't bought yet: dash.cloudflare.com, **Domain Registration**, **Register
   Domains**, `getvoltrix.app`, **Purchase**.
2. **A first copy of the site.** GitHub, **Actions**, **Website**, **Run workflow**, branch `main`. When it is
   green, download `voltrix-site` from the bottom of the run's page and unzip it.
3. **The Pages project.** Cloudflare, **Workers & Pages**, **Create**, **Pages**, **Upload assets**: project name
   `voltrix-site` (exactly this name: the workflow publishes to it), drag the unzipped folder in, **Deploy**.
4. **Its address.** The `voltrix-site` project, **Custom domains**, **Set up a custom domain**: `getvoltrix.app`,
   **Activate**.
5. **Publishing from GitHub.** A Cloudflare API token with **Cloudflare Pages: Edit** as the repository secret
   `CLOUDFLARE_API_TOKEN`, and the account ID as the repository variable `CLOUDFLARE_ACCOUNT_ID`
   (`store/PIPELINE.md`, step 1, parts 1 to 3; the web apps use the same two).
6. **Run the Website workflow once more by hand.** This run publishes `main` to `voltrix-site`. From then on the
   site publishes by itself whenever it or the apps' legal text changes on `main`. Check `https://getvoltrix.app`
   and `https://getvoltrix.app/privacy`.

The publish uses Wrangler, Cloudflare's tool, pinned with its lockfile in `deploy/`. To move to a newer version:
`cd site/deploy && npm install --save-exact --ignore-scripts wrangler@<version>`, then commit both files.

`_headers` (security headers and caching) and `_redirects` (every `/i/<code>` serves the invite page) are
Cloudflare Pages' own files; `lib/serve.mjs` follows the same rules locally.
