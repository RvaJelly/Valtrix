#!/usr/bin/env node
// Talks to Google Play for the store workflow (.github/workflows/store-android.yml), with no npm packages: Node's own
// fetch and crypto. It signs in as the Play service account whose JSON key is in PLAY_SERVICE_ACCOUNT_JSON (a GitHub
// secret), and never prints the key or the access token.
//
//   node scripts/play-publish.mjs next-version --package com.voltrix.client [--floor 1042] [--json yes]
//     Prints the next free version code: one more than the highest Google Play has on any track or in any upload,
//     and never below --floor. With --json, prints {"versionCode", "onPlay"} instead, and an app Google Play doesn't
//     have yet is no error: it gets the floor and "onPlay": false, because Google Play takes an app's very first
//     bundle only by hand, in Play Console (store/PIPELINE.md, step 5).
//   node scripts/play-publish.mjs upload --package com.voltrix.client --aab app-release.aab --track internal
//       --notes store/whats-new --title "Voltrix: Personal Training" [--listings store/listings] [--version-code 1042]
//       [--release-name 1.0.0]
//     Uploads the bundle to the track and commits it, with the release notes from store/whats-new/<language>.txt
//     (the block headed [<title>]) and, in the same edit, the store listing in each other language from
//     store/listings/<language>.json (--listings, else the listings folder beside --notes). While the app has never
//     been published, Play takes only draft releases, so a release Play refuses for that reason is sent again as a
//     draft. Prints {"versionCode", "track", "status"}.
//   node scripts/play-publish.mjs universal-apk --package com.voltrix.client --version-code 1042 --out voltrix.apk
//     Waits for Play to make the universal APK of that version (signed with Play's app signing key) and saves it.
//     Prints {"file", "certificateSha256"}.
//
// Exit code 0 when it worked, 1 with a plain message when it didn't. scripts/tests/play-publish.test.mjs runs every
// command against a fake Play API.
import { createSign } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const SCOPE = 'https://www.googleapis.com/auth/androidpublisher';
// The tests point this at the fake Play API; everyone else uses Google's.
const ROOT = (process.env.PLAY_API_ROOT || 'https://androidpublisher.googleapis.com').replace(/\/$/, '');
const RETRY_MS = Number(process.env.PLAY_RETRY_MS || 2000);
const POLL_MS = Number(process.env.PLAY_POLL_MS || 30000);
const NOTES_MAX = 500;
// Play's limits for a listing, in characters.
export const LISTING_MAX = { title: 30, shortDescription: 80, fullDescription: 4000 };

// Google Play's listing language for each Voltrix language Play takes, by its code in i18n/locales.json (from Play
// Console's list of listing languages; not checked against the API here). A language missing from this list gets no
// listing or release notes on Play, and build.mjs --store writes none for it. English follows the app's default
// language on Play (en-US or en-GB, whichever Ryan picked when creating the app).
export const PLAY_LANGUAGES = {
  af: 'af',
  am: 'am',
  ar: 'ar',
  az: 'az-AZ',
  bg: 'bg',
  bn: 'bn-BD',
  ca: 'ca',
  cs: 'cs-CZ',
  da: 'da-DK',
  de: 'de-DE',
  el: 'el-GR',
  es: 'es-ES',
  'es-419': 'es-419',
  et: 'et',
  eu: 'eu-ES',
  fa: 'fa',
  fi: 'fi-FI',
  fil: 'fil',
  fr: 'fr-FR',
  gl: 'gl-ES',
  gu: 'gu',
  he: 'iw-IL',
  hi: 'hi-IN',
  hr: 'hr',
  hu: 'hu-HU',
  hy: 'hy-AM',
  id: 'id',
  is: 'is-IS',
  it: 'it-IT',
  ja: 'ja-JP',
  ka: 'ka-GE',
  kk: 'kk',
  km: 'km-KH',
  kn: 'kn-IN',
  ko: 'ko-KR',
  lt: 'lt',
  lv: 'lv',
  mk: 'mk-MK',
  ml: 'ml-IN',
  mn: 'mn-MN',
  mr: 'mr-IN',
  ms: 'ms',
  my: 'my-MM',
  nb: 'no-NO',
  ne: 'ne-NP',
  nl: 'nl-NL',
  pa: 'pa',
  pl: 'pl-PL',
  'pt-BR': 'pt-BR',
  'pt-PT': 'pt-PT',
  ro: 'ro',
  ru: 'ru-RU',
  si: 'si-LK',
  sk: 'sk',
  sl: 'sl',
  sq: 'sq',
  sr: 'sr',
  sv: 'sv-SE',
  sw: 'sw',
  ta: 'ta-IN',
  te: 'te-IN',
  th: 'th',
  tr: 'tr-TR',
  uk: 'uk',
  ur: 'ur',
  vi: 'vi',
  'zh-Hans': 'zh-CN',
  'zh-Hant': 'zh-TW',
  zu: 'zu',
};

export class PlayError extends Error {
  constructor(message, { status = 0, reason = '' } = {}) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

const log = (line) => process.stderr.write(line + '\n');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const base64url = (data) => Buffer.from(data).toString('base64url');

// ---------- Signing in ----------

export function readServiceAccount(text = process.env.PLAY_SERVICE_ACCOUNT_JSON) {
  if (!text)
    throw new PlayError('PLAY_SERVICE_ACCOUNT_JSON is empty. Add the Play service account key as that secret.');
  let account;
  try {
    account = JSON.parse(text);
  } catch {
    throw new PlayError('PLAY_SERVICE_ACCOUNT_JSON is not valid JSON. Paste the whole key file again, from { to }.');
  }
  for (const key of ['client_email', 'private_key', 'token_uri']) {
    if (typeof account[key] !== 'string' || !account[key])
      throw new PlayError(`PLAY_SERVICE_ACCOUNT_JSON has no ${key}. It should be a service account key file (JSON).`);
  }
  const uri = new URL(account.token_uri);
  const local = uri.hostname === '127.0.0.1' || uri.hostname === 'localhost';
  if (uri.protocol !== 'https:' && !(uri.protocol === 'http:' && local))
    throw new PlayError('The service account key has an unexpected token_uri.');
  return account;
}

// A signed request for an access token (RS256), as Google's OAuth server expects from a service account.
export function makeAssertion(account, now = Math.floor(Date.now() / 1000)) {
  const header = { alg: 'RS256', typ: 'JWT', ...(account.private_key_id ? { kid: account.private_key_id } : {}) };
  const claims = { iss: account.client_email, scope: SCOPE, aud: account.token_uri, iat: now, exp: now + 3600 };
  const input = `${base64url(JSON.stringify(header))}.${base64url(JSON.stringify(claims))}`;
  const signature = createSign('RSA-SHA256').update(input).sign(account.private_key);
  return `${input}.${base64url(signature)}`;
}

export async function accessToken(account) {
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion: makeAssertion(account),
  });
  const response = await fetch(account.token_uri, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body,
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok || typeof json.access_token !== 'string')
    throw new PlayError(
      `Google didn't accept the Play service account key (${response.status} ${json.error || ''}). Make a new key and save it as PLAY_SERVICE_ACCOUNT_JSON.`,
      { status: response.status },
    );
  return json.access_token;
}

// ---------- The API ----------

export function playClient(token, pkg) {
  const appPath = `/androidpublisher/v3/applications/${encodeURIComponent(pkg)}`;

  async function call(method, path, { body, query, upload, download, retry = true } = {}) {
    const url = new URL(`${ROOT}${upload ? '/upload' : ''}${appPath}${path}`);
    for (const [key, value] of Object.entries(query ?? {})) url.searchParams.set(key, String(value));
    const headers = { authorization: `Bearer ${token}` };
    let payload;
    if (upload) {
      headers['content-type'] = 'application/octet-stream';
      payload = upload;
    } else if (body !== undefined) {
      headers['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    }
    for (let attempt = 0; ; attempt++) {
      const response = await fetch(url, {
        method,
        headers,
        body: payload,
        signal: AbortSignal.timeout(upload || download ? 30 * 60 * 1000 : 120 * 1000),
      });
      if (response.ok) {
        if (download) return Buffer.from(await response.arrayBuffer());
        const text = await response.text();
        return text ? JSON.parse(text) : {};
      }
      const json = await response.json().catch(() => ({}));
      const transient = response.status === 429 || response.status >= 500;
      if (transient && retry && !upload && attempt < 3) {
        log(`Google Play answered ${response.status}; trying again.`);
        await sleep(RETRY_MS * 2 ** attempt);
        continue;
      }
      throw new PlayError(explain(pkg, response.status, json.error?.message ?? ''), {
        status: response.status,
        reason: json.error?.message ?? '',
      });
    }
  }

  return {
    insertEdit: () => call('POST', '/edits', { body: {} }),
    deleteEdit: (edit) => call('DELETE', `/edits/${edit}`, { retry: false }),
    details: (edit) => call('GET', `/edits/${edit}/details`),
    tracks: (edit) => call('GET', `/edits/${edit}/tracks`),
    bundles: (edit) => call('GET', `/edits/${edit}/bundles`),
    apks: (edit) => call('GET', `/edits/${edit}/apks`),
    uploadBundle: (edit, bytes) =>
      call('POST', `/edits/${edit}/bundles`, { upload: bytes, query: { uploadType: 'media' } }),
    updateTrack: (edit, track, body) => call('PUT', `/edits/${edit}/tracks/${track}`, { body }),
    listings: (edit) => call('GET', `/edits/${edit}/listings`),
    // A listing Play has: PATCH changes only the fields sent, so a promo video set in Play Console stays.
    patchListing: (edit, language, body) =>
      call('PATCH', `/edits/${edit}/listings/${encodeURIComponent(language)}`, { body }),
    // A language Play has no listing for yet: Google documents only update (PUT) as creating a listing.
    putListing: (edit, language, body) =>
      call('PUT', `/edits/${edit}/listings/${encodeURIComponent(language)}`, { body }),
    commit: (edit, notForReview) =>
      call('POST', `/edits/${edit}:commit`, notForReview ? { query: { changesNotSentForReview: true } } : {}),
    generatedApks: (versionCode) => call('GET', `/generatedApks/${versionCode}`),
    downloadApk: (versionCode, id) =>
      call('GET', `/generatedApks/${versionCode}/downloads/${encodeURIComponent(id)}:download`, {
        query: { alt: 'media' },
        download: true,
      }),
  };
}

// Google's own message, with what to do about the two that need Ryan.
function explain(pkg, status, message) {
  const said = message ? `Google Play said: ${message}` : `Google Play answered ${status}.`;
  if (status === 404 && /package not found/i.test(message))
    return `${said} Google Play doesn't have ${pkg} yet. An app's very first bundle goes in by hand, in Play Console (store/PIPELINE.md, step 5).`;
  if (status === 401 || status === 403)
    return `${said} The service account can't reach ${pkg}. In Play Console, Users and permissions, give it access to the app (store/PIPELINE.md).`;
  return said;
}

const isMissingApp = (error) =>
  error instanceof PlayError && error.status === 404 && /package not found/i.test(error.reason);
const isDraftRule = (error) => error instanceof PlayError && /draft app/i.test(error.reason);
const needsNotForReview = (error) => error instanceof PlayError && /changesNotSentForReview/.test(error.reason);

// ---------- next-version ----------

export async function nextVersion(play, floor = 1) {
  const { id } = await play.insertEdit();
  try {
    const codes = [];
    for (const track of (await play.tracks(id)).tracks ?? [])
      for (const release of track.releases ?? []) codes.push(...(release.versionCodes ?? []));
    for (const bundle of (await play.bundles(id)).bundles ?? []) codes.push(bundle.versionCode);
    for (const apk of (await play.apks(id)).apks ?? []) codes.push(apk.versionCode);
    const highest = Math.max(0, ...codes.map(Number).filter(Number.isFinite));
    return Math.max(highest + 1, floor);
  } finally {
    await play.deleteEdit(id).catch(() => {});
  }
}

// For the workflow: the next code, and whether Google Play has the app at all. Until its first bundle is uploaded by
// hand in Play Console, the API answers "Package not found" for it, so the run builds it with the floor and keeps the
// bundle for that upload.
export async function nextVersionOrFirst(play, floor = 1) {
  try {
    return { versionCode: await nextVersion(play, floor), onPlay: true };
  } catch (error) {
    if (!isMissingApp(error)) throw error;
    return { versionCode: floor, onPlay: false };
  }
}

// ---------- Release notes ----------

// store/whats-new/<language>.txt holds one block per app, headed [<the app's Play title>].
export function readNotes(dir, title, defaultLanguage) {
  if (!dir) return [];
  const notes = [];
  for (const file of readdirSync(dir)
    .filter((name) => name.endsWith('.txt'))
    .sort()) {
    const code = basename(file, '.txt');
    const text = readFileSync(join(dir, file), 'utf8').replace(/\r\n/g, '\n');
    const blocks = [...text.matchAll(/^\[([^\]]+)\]\n([\s\S]*?)(?=\n\[|\s*(?![\s\S]))/gm)];
    const block = blocks.find(([, name]) => name === title);
    if (!block) {
      if (code === 'en') throw new PlayError(`${dir}/${file} has no block headed [${title}].`);
      continue;
    }
    const body = block[2].trim();
    if (Array.from(body).length > NOTES_MAX)
      throw new PlayError(
        `The release notes in ${dir}/${file} for ${title} are longer than Play allows (${NOTES_MAX}).`,
      );
    notes.push({ language: playLanguageOf(dir, file, code, defaultLanguage), text: body });
  }
  return notes;
}

// Play's language for a Voltrix language code, or null when Play has no listing language for it.
export function playLanguage(code, defaultLanguage = 'en-US') {
  if (code === 'en') return /^en-/.test(defaultLanguage) ? defaultLanguage : 'en-US';
  return Object.hasOwn(PLAY_LANGUAGES, code) ? PLAY_LANGUAGES[code] : null;
}

function playLanguageOf(dir, file, code, defaultLanguage) {
  const language = playLanguage(code, defaultLanguage);
  if (!language)
    throw new PlayError(`${dir}/${file}: Google Play has no listing language for "${code}" (PLAY_LANGUAGES).`);
  return language;
}

// ---------- Listings ----------

// store/listings/<language>.json (build.mjs --store writes one for each visible language Play takes) holds each
// app's Play title and descriptions in that language. The app is the one whose Play title in listings/en.json is
// --title. The English listing itself is typed into Play Console from en.json (store/PIPELINE.md) and is not sent.
export function readListings(dir, title) {
  if (!dir || !existsSync(dir)) return [];
  const read = (file) => {
    try {
      return JSON.parse(readFileSync(join(dir, file), 'utf8'));
    } catch (error) {
      throw new PlayError(`${dir}/${file} is not valid JSON: ${error.message}`);
    }
  };
  if (!existsSync(join(dir, 'en.json'))) throw new PlayError(`${dir}/en.json is missing.`);
  const en = read('en.json');
  const app = Object.keys(en.apps ?? {}).find((name) => en.apps[name]?.play?.title === title);
  if (!app) throw new PlayError(`${dir}/en.json has no app whose Play title is ${title}.`);
  const listings = [];
  for (const file of readdirSync(dir)
    .filter((name) => name.endsWith('.json') && name !== 'en.json')
    .sort()) {
    const code = basename(file, '.json');
    const play = read(file).apps?.[app]?.play;
    if (!play) throw new PlayError(`${dir}/${file} has no Play listing for ${title}.`);
    const listing = { language: playLanguageOf(dir, file, code) };
    for (const [field, max] of Object.entries(LISTING_MAX)) {
      const text = play[field];
      if (typeof text !== 'string' || !text.trim()) throw new PlayError(`${dir}/${file}: ${app} has no ${field}.`);
      if (Array.from(text).length > max)
        throw new PlayError(`${dir}/${file}: the ${field} of ${title} is longer than Play allows (${max}).`);
      listing[field] = text;
    }
    listings.push(listing);
  }
  return listings;
}

// ---------- upload ----------

// The listings folder: --listings, else the `listings` folder beside the release notes' (store/listings beside
// store/whats-new), when there is one.
export function listingsFolder(listingsDir, notesDir) {
  if (listingsDir) return listingsDir;
  if (!notesDir) return null;
  const beside = join(dirname(notesDir.replace(/[\\/]+$/, '')), 'listings');
  return existsSync(beside) ? beside : null;
}

export async function upload(play, { aab, track = 'internal', notesDir, listingsDir, title, versionCode, releaseName }) {
  const bytes = readFileSync(aab);
  const listings = readListings(listingsFolder(listingsDir, notesDir), title);
  const { id } = await play.insertEdit();
  let committed = false;
  try {
    const { defaultLanguage } = await play.details(id);
    const releaseNotes = readNotes(notesDir, title, defaultLanguage);
    log(`Uploading ${basename(aab)} (${(bytes.length / 1048576).toFixed(1)} MB)...`);
    const bundle = await play.uploadBundle(id, bytes);
    if (versionCode && Number(bundle.versionCode) !== Number(versionCode))
      throw new PlayError(`The bundle has version code ${bundle.versionCode}, not ${versionCode}.`);
    const release = (status) => ({
      track,
      releases: [
        {
          versionCodes: [String(bundle.versionCode)],
          status,
          ...(releaseName ? { name: releaseName } : {}),
          ...(releaseNotes.length ? { releaseNotes } : {}),
        },
      ],
    });
    // The store listing in each other language goes in the same edit, so it changes with the release.
    // The default language's listing is the one typed into Play Console, so it is never sent. A language Play
    // already has a listing for is patched; one it has none for yet is created.
    const sent = [];
    const toSend = listings.filter(({ language }) => language !== defaultLanguage);
    if (toSend.length) {
      const has = new Set(((await play.listings(id)).listings ?? []).map((l) => String(l.language).toLowerCase()));
      for (const { language, ...text } of toSend) {
        const body = { language, ...text };
        if (has.has(language.toLowerCase())) await play.patchListing(id, language, body);
        else await play.putListing(id, language, body);
        sent.push(language);
      }
    }
    if (sent.length) log(`Store listings: ${sent.join(', ')}.`);
    let status = 'completed';
    try {
      await play.updateTrack(id, track, release(status));
    } catch (error) {
      if (!isDraftRule(error)) throw error;
      status = 'draft';
      log('The app has never been published, so Play takes this release as a draft.');
      await play.updateTrack(id, track, release(status));
    }
    try {
      await commit(play, id);
    } catch (error) {
      if (!isDraftRule(error) || status === 'draft') throw error;
      status = 'draft';
      log('The app has never been published, so Play takes this release as a draft.');
      await play.updateTrack(id, track, release(status));
      await commit(play, id);
    }
    committed = true;
    return { versionCode: Number(bundle.versionCode), track, status };
  } finally {
    if (!committed) await play.deleteEdit(id).catch(() => {});
  }
}

async function commit(play, id) {
  try {
    await play.commit(id, false);
  } catch (error) {
    if (!needsNotForReview(error)) throw error;
    // Play asks for this when the app's changes are sent for review by hand (managed publishing).
    await play.commit(id, true);
  }
}

// ---------- universal-apk ----------

// Play reports the signing certificate's SHA-256 in hex or base64; this gives AA:BB:... like keytool and apksigner.
export function fingerprint(value) {
  const text = String(value ?? '').trim();
  let hex = text.replace(/[:\s]/g, '');
  if (!/^[0-9a-f]{64}$/i.test(hex)) {
    const bytes = Buffer.from(text.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    if (bytes.length !== 32) throw new PlayError(`Can't read the certificate hash "${text}".`);
    hex = bytes.toString('hex');
  }
  return hex.toUpperCase().match(/../g).join(':');
}

export async function universalApk(play, { versionCode, out, waitMinutes = 30 }) {
  const until = Date.now() + waitMinutes * 60 * 1000;
  for (;;) {
    let found;
    try {
      const { generatedApks = [] } = await play.generatedApks(versionCode);
      found = generatedApks.find((apk) => apk.generatedUniversalApk?.downloadId);
    } catch (error) {
      if (!(error instanceof PlayError && error.status === 404)) throw error;
    }
    if (found) {
      const bytes = await play.downloadApk(versionCode, found.generatedUniversalApk.downloadId);
      writeFileSync(out, bytes);
      return { file: out, certificateSha256: fingerprint(found.certificateSha256Hash) };
    }
    if (Date.now() >= until)
      throw new PlayError(
        `Google Play hasn't made the universal APK of version ${versionCode} after ${waitMinutes} minutes. Run the workflow again later.`,
      );
    log('Google Play is still making the universal APK; waiting...');
    await sleep(POLL_MS);
  }
}

// ---------- Command line ----------

function options(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) throw new PlayError(`Unexpected argument ${argv[i]}.`);
    out[argv[i].slice(2)] = argv[i + 1];
    i++;
  }
  return out;
}

function need(opts, ...keys) {
  for (const key of keys) if (!opts[key]) throw new PlayError(`--${key} is needed.`);
}

export async function main(argv = process.argv.slice(2)) {
  const [command, ...rest] = argv;
  const opts = options(rest);
  if (!['next-version', 'upload', 'universal-apk'].includes(command))
    throw new PlayError('Usage: play-publish.mjs next-version|upload|universal-apk --package <id> ...');
  need(opts, 'package');
  if (command === 'upload') {
    need(opts, 'aab', 'title');
    if (!existsSync(opts.aab) || !statSync(opts.aab).isFile()) throw new PlayError(`No bundle at ${opts.aab}.`);
  }
  if (command === 'universal-apk') need(opts, 'version-code', 'out');
  const account = readServiceAccount();
  const play = playClient(await accessToken(account), opts.package);
  if (command === 'next-version')
    return opts.json === 'yes'
      ? JSON.stringify(await nextVersionOrFirst(play, Number(opts.floor || 1)))
      : String(await nextVersion(play, Number(opts.floor || 1)));
  if (command === 'upload')
    return JSON.stringify(
      await upload(play, {
        aab: opts.aab,
        track: opts.track || 'internal',
        notesDir: opts.notes,
        listingsDir: opts.listings,
        title: opts.title,
        versionCode: opts['version-code'],
        releaseName: opts['release-name'],
      }),
    );
  return JSON.stringify(
    await universalApk(play, {
      versionCode: opts['version-code'],
      out: opts.out,
      waitMinutes: Number(opts['wait-minutes'] || 30),
    }),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().then(
    (output) => process.stdout.write(output + '\n'),
    (error) => {
      log(error instanceof PlayError ? error.message : `Something went wrong talking to Google Play: ${error.message}`);
      process.exit(1);
    },
  );
}
