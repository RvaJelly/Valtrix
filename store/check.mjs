#!/usr/bin/env node
// Checks the store text against each store's length limits and rules, and that every claim's proof file exists.
//
//   node store/check.mjs                                  run every check (exit code 1 if anything fails)
//   node store/check.mjs --print client play fullDescription   print one field, ready to paste
//   node store/check.mjs --print coach microsoft features      (features print one per line)
//
// Lengths are counted the way the stores count them: characters (so "’" is one), and bytes for Apple keywords.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = (path) => readFileSync(join(here, path), 'utf8');

const listings = JSON.parse(read('listings/en.json'));
const APPS = { client: 'Voltrix', coach: 'Voltrix Coach' };

// ---------- Print mode ----------
const printAt = process.argv.indexOf('--print');
if (printAt !== -1) {
  const [app, store, field] = process.argv.slice(printAt + 1);
  const value = listings.apps?.[app]?.[store]?.[field];
  if (value === undefined) {
    console.error('Usage: node store/check.mjs --print <client|coach> <play|apple|microsoft> <field>');
    process.exit(2);
  }
  process.stdout.write((Array.isArray(value) ? value.join('\n') : String(value)) + '\n');
  process.exit(0);
}

// ---------- Helpers ----------
const errors = [];
const notes = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);
const chars = (text) => Array.from(text).length;
const bytes = (text) => Buffer.byteLength(text, 'utf8');

function text(where, value, { min = 1, max }) {
  if (typeof value !== 'string') return fail(where, 'missing');
  const n = chars(value);
  if (n < min) fail(where, `too short (${n}, at least ${min})`);
  if (max && n > max) fail(where, `${n} characters, the limit is ${max}`);
  if (value !== value.trim()) fail(where, 'starts or ends with a space or a blank line');
  if (/[ \t]+\n/.test(value)) fail(where, 'a line ends with a space');
  if (/ {2,}/.test(value)) fail(where, 'two spaces in a row');
  if (/\t/.test(value)) fail(where, 'contains a tab');
  if (/\n{3,}/.test(value)) fail(where, 'more than one blank line in a row');
  return n;
}

// Words and patterns that must never appear, with the reason shown when they do.
const EVERYWHERE = [
  [/[—–]/, 'em or en dash (use a comma, colon or full stop)'],
  [/\p{Extended_Pictographic}/u, 'emoji'],
  [/valtrix/i, 'misspelt brand (Voltrix)'],
  [/\bAI\b|artificial intelligence|machine learning|\bsmart coach/i, 'AI claim'],
  [/in-app purchase|subscription|subscribe|free trial|\btrial\b|per month|\/\s?month/i, 'payment or trial wording'],
  [/[$€£₦]\s?\d|\bR\s?\d|\d\s?(USD|ZAR|EUR|GBP|rand)\b/i, 'a price'],
  [/\b(cure|cures|treats?|diagnos\w*|guaranteed?|lose weight fast)\b/i, 'health or results claim'],
  [/\b(color|colors|favorite|center|organiz\w*|personaliz\w*|customiz\w*|analyz\w*|behavior)\b/i, 'American spelling'],
  [/\bprogramme/i, 'the apps say "program"'],
  [/@gmail\.|@googlemail\./i, 'a Gmail address'],
];

const PROMO_IN_TITLES = /\b(free|best|top|new|sale|discount|number one|no\.\s?1)\b|#\s?1/i;
const PROMO_IN_SHORT = /\b(free|best|top|number one|no\.\s?1)\b|#\s?1/i;
const NOT_ON_APPLE = /\b(android|google|play store|galaxy|samsung|windows|microsoft|face unlock|fingerprint)\b/i;
const NOT_ON_PLAY = /\b(iphone|ipad|ios|app store|apple|face id|touch id|macos|windows|microsoft)\b/i;
// The Microsoft listing is the web app: no phone-only features and no other stores.
const NOT_ON_MICROSOFT =
  /\b(iphone|ipad|android|google play|app store|face id|touch id|fingerprint|face unlock|your phone|reminders?|signal)\b/i;

function words(where, value, extra = []) {
  if (typeof value !== 'string') return;
  for (const [pattern, why] of [...EVERYWHERE, ...extra]) {
    const all = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
    const found = [...new Set([...value.matchAll(all)].map((m) => m[0]))];
    if (found.length) fail(where, `${why}: ${found.map((f) => `"${f}"`).join(', ')}`);
  }
}

const stem = (word) =>
  word
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/s$/, '');

// ---------- Listings ----------
const contact = listings.contact ?? {};
for (const key of ['website', 'privacyPolicyUrl', 'supportUrl', 'deleteAccountUrl']) {
  if (!/^https:\/\/getvoltrix\.app(\/[a-z-]*)?$/.test(contact[key] ?? ''))
    fail(`contact.${key}`, 'must be a getvoltrix.app https link');
}
if (contact.email !== null && !/^[a-z]+@getvoltrix\.app$/.test(contact.email ?? '')) {
  fail('contact.email', 'must be null until it works, then a getvoltrix.app address');
}
if (contact.phone !== null && !/^\+\d[\d ]{7,16}$/.test(contact.phone ?? '')) {
  fail('contact.phone', 'must be null until it works, then an international number like +27 ...');
}
if (contact.email === null)
  notes.push('contact.email is still empty: the stores need a public email before submitting.');
words('contact', JSON.stringify(contact));

const lengths = [];
for (const [app, appName] of Object.entries(APPS)) {
  const listing = listings.apps?.[app];
  if (!listing) {
    fail(app, 'missing from listings/en.json');
    continue;
  }
  const at = (path) => `${app}.${path}`;

  // The ids must match the apps themselves.
  const appJson = JSON.parse(readFileSync(join(root, 'apps', app, 'app.json'), 'utf8')).expo;
  if (listing.ids?.android !== appJson.android?.package)
    fail(at('ids.android'), `app.json says ${appJson.android?.package}`);
  if (listing.ids?.ios !== appJson.ios?.bundleIdentifier)
    fail(at('ids.ios'), `app.json says ${appJson.ios?.bundleIdentifier}`);
  if (!listing.play?.title?.startsWith(appName.split(' ')[0])) fail(at('play.title'), `should start with ${appName}`);

  // Google Play
  const play = listing.play ?? {};
  const playRow = {
    title: text(at('play.title'), play.title, { max: 30 }),
    short: text(at('play.shortDescription'), play.shortDescription, { max: 80 }),
    full: text(at('play.fullDescription'), play.fullDescription, { min: 200, max: 4000 }),
  };
  words(at('play.title'), play.title, [
    [PROMO_IN_TITLES, 'promotional word in a title'],
    [NOT_ON_PLAY, 'another platform'],
  ]);
  words(at('play.shortDescription'), play.shortDescription, [
    [PROMO_IN_SHORT, 'promotional word'],
    [NOT_ON_PLAY, 'another platform'],
  ]);
  words(at('play.fullDescription'), play.fullDescription, [[NOT_ON_PLAY, 'another platform']]);

  // Apple
  const apple = listing.apple ?? {};
  const appleRow = {
    name: text(at('apple.name'), apple.name, { min: 2, max: 30 }),
    subtitle: text(at('apple.subtitle'), apple.subtitle, { max: 30 }),
    promo: text(at('apple.promotionalText'), apple.promotionalText, { max: 170 }),
    full: text(at('apple.description'), apple.description, { min: 200, max: 4000 }),
    keywordBytes: typeof apple.keywords === 'string' ? bytes(apple.keywords) : 0,
  };
  words(at('apple.name'), apple.name, [
    [PROMO_IN_TITLES, 'promotional word in a title'],
    [NOT_ON_APPLE, 'another platform'],
  ]);
  for (const field of ['subtitle', 'promotionalText', 'keywords']) {
    words(at(`apple.${field}`), apple[field], [
      [PROMO_IN_SHORT, 'promotional word'],
      [NOT_ON_APPLE, 'another platform'],
    ]);
  }
  words(at('apple.description'), apple.description, [[NOT_ON_APPLE, 'another platform']]);

  // Apple keywords: 100 bytes, commas with no spaces around them, no repeats, nothing already in the name or subtitle.
  const keywords = apple.keywords ?? '';
  if (bytes(keywords) > 100) fail(at('apple.keywords'), `${bytes(keywords)} bytes, the limit is 100`);
  if (/\s,|,\s/.test(keywords)) fail(at('apple.keywords'), 'a space next to a comma');
  if (/^\s|\s$/.test(keywords)) fail(at('apple.keywords'), 'starts or ends with a space');
  const items = keywords.split(',');
  if (items.some((k) => !k.trim()))
    fail(at('apple.keywords'), 'an empty keyword (two commas in a row, or a comma at an end)');
  const seen = new Set();
  const nameWords = new Set(
    `${apple.name} ${apple.subtitle}`
      .split(/[\s,:]+/)
      .map(stem)
      .filter((w) => w && w !== 'and'),
  );
  for (const item of items) {
    const key = item.trim().toLowerCase();
    if (seen.has(key)) fail(at('apple.keywords'), `"${item}" is there twice`);
    seen.add(key);
    for (const word of item.split(/\s+/)) {
      if (nameWords.has(stem(word))) fail(at('apple.keywords'), `"${word}" is already in the name or subtitle`);
    }
    if (/\b(app|apps|voltrix|free|best|top)\b/i.test(item))
      fail(at('apple.keywords'), `"${item}" is a word Apple ignores or rejects`);
    if (/\b(myfitnesspal|trainerize|truecoach|everfit|mindbody|strava|fitbit|whatsapp)\b/i.test(item)) {
      fail(at('apple.keywords'), `"${item}" is another company's name`);
    }
  }

  // Microsoft (the web app)
  const ms = listing.microsoft ?? {};
  const msRow = {
    title: text(at('microsoft.title'), ms.title, { max: 256 }),
    shortTitle: text(at('microsoft.shortTitle'), ms.shortTitle, { max: 50 }),
    // The store allows 1,000 but shows the first 270 before "more", so the whole thing must fit in 270.
    short: text(at('microsoft.shortDescription'), ms.shortDescription, { max: 270 }),
    full: text(at('microsoft.description'), ms.description, { min: 200, max: 10000 }),
    features: Array.isArray(ms.features) ? ms.features.length : 0,
  };
  words(at('microsoft.title'), ms.title, [[PROMO_IN_TITLES, 'promotional word in a title']]);
  words(at('microsoft.shortTitle'), ms.shortTitle, [[PROMO_IN_TITLES, 'promotional word in a title']]);
  for (const field of ['shortDescription', 'description']) {
    words(at(`microsoft.${field}`), ms[field], [[NOT_ON_MICROSOFT, 'not true of the web app, or another platform']]);
  }
  if (!Array.isArray(ms.features) || !ms.features.length) fail(at('microsoft.features'), 'missing');
  else {
    if (ms.features.length > 20) fail(at('microsoft.features'), `${ms.features.length} features, the limit is 20`);
    const featureSeen = new Set();
    ms.features.forEach((feature, i) => {
      const where = at(`microsoft.features[${i}]`);
      text(where, feature, { max: 200 });
      if (/^[•\-*·]/.test(feature)) fail(where, 'starts with a bullet (the store adds its own)');
      if (/\n/.test(feature)) fail(where, 'has a line break');
      if (featureSeen.has(feature.toLowerCase())) fail(where, 'repeated');
      featureSeen.add(feature.toLowerCase());
      words(where, feature, [[NOT_ON_MICROSOFT, 'not true of the web app, or another platform']]);
    });
  }

  lengths.push({ app, play: playRow, apple: appleRow, microsoft: msRow });
}

// ---------- First release notes ----------
const whatsNew = read('whats-new/en.txt');
const blocks = [...whatsNew.matchAll(/^\[([^\]]+)\]\n([\s\S]*?)(?=\n\[|\s*(?![\s\S]))/gm)].map(([, name, body]) => ({
  name,
  body: body.trim(),
}));
const releaseLengths = {};
for (const app of Object.keys(APPS)) {
  const title = listings.apps?.[app]?.play?.title;
  const block = blocks.find((b) => b.name === title);
  if (!block) {
    fail('whats-new/en.txt', `no block headed [${title}]`);
    continue;
  }
  releaseLengths[app] = text(`whats-new/en.txt [${title}]`, block.body, { max: 500 });
  words(`whats-new/en.txt [${title}]`, block.body);
}
if (blocks.length !== Object.keys(APPS).length) fail('whats-new/en.txt', `expected 2 blocks, found ${blocks.length}`);

// ---------- Reviewer notes ----------
const reviewNotes = read('review-notes.md');
const pasteBlocks = [...reviewNotes.matchAll(/```text ([a-z-]+)\n([\s\S]*?)\n```/g)].map(([, id, body]) => ({
  id,
  body,
}));
const NOTE_LIMITS = { 'apple-notes': 4000, 'play-access': 500 };
const placeholders = new Set();
const noteLengths = {};
for (const id of ['apple-notes-client', 'apple-notes-coach', 'play-access-client', 'play-access-coach']) {
  const block = pasteBlocks.find((b) => b.id === id);
  if (!block) {
    fail('review-notes.md', `no paste block "${id}"`);
    continue;
  }
  const limit = NOTE_LIMITS[id.replace(/-(client|coach)$/, '')];
  noteLengths[id] = text(`review-notes.md ${id}`, block.body, { max: limit });
  words(`review-notes.md ${id}`, block.body);
  for (const [found] of block.body.matchAll(/\[[A-Z][A-Z ]+\]/g)) placeholders.add(found);
}
if (placeholders.size) notes.push(`review-notes.md: fill in ${[...placeholders].join(', ')} before pasting.`);

// ---------- Claims: every proof file must exist ----------
const claims = read('claims.md');
const proofPaths = new Set([...claims.matchAll(/`((?:apps|supabase)\/[^`]+)`/g)].map(([, path]) => path));
if (proofPaths.size < 50) fail('claims.md', `only ${proofPaths.size} proof files found; the table looks broken`);
for (const path of proofPaths) {
  if (!existsSync(join(root, path))) fail('claims.md', `proof file not found: ${path}`);
}

// ---------- House rules in every file in store/ ----------
const storeFiles = [];
(function walk(dir) {
  for (const entry of readdirSync(join(here, dir), { withFileTypes: true })) {
    const path = dir ? `${dir}/${entry.name}` : entry.name;
    if (entry.isDirectory()) walk(path);
    else if (path !== 'check.mjs') storeFiles.push(path);
  }
})('');
for (const path of storeFiles) {
  const body = read(path);
  for (const [pattern, why] of [
    [/[—–]/, 'em or en dash'],
    [/valtrix/i, 'misspelt brand (Voltrix)'],
    [/@gmail\.|@googlemail\./i, 'a Gmail address'],
  ]) {
    if (pattern.test(body)) fail(path, why);
  }
}

// ---------- Report ----------
const pad = (value, width) => String(value).padStart(width);
console.log('Lengths (characters; Apple keywords in bytes)\n');
console.log(
  '                     Play title/short/full   Apple name/sub/promo/full/keywords   Microsoft short/full/features',
);
for (const { app, play, apple, microsoft } of lengths) {
  console.log(
    `${app.padEnd(20)} ${pad(play.title, 3)}/30 ${pad(play.short, 3)}/80 ${pad(play.full, 4)}/4000` +
      `   ${pad(apple.name, 2)}/30 ${pad(apple.subtitle, 2)}/30 ${pad(apple.promo, 3)}/170 ${pad(apple.full, 4)}/4000 ${pad(apple.keywordBytes, 3)}/100` +
      `   ${pad(microsoft.short, 3)}/270 ${pad(microsoft.full, 4)}/10000 ${pad(microsoft.features, 2)}/20`,
  );
}
console.log(
  `\nRelease notes: ${Object.entries(releaseLengths)
    .map(([app, n]) => `${app} ${n}/500`)
    .join(', ')}`,
);
console.log(
  `Reviewer notes: ${Object.entries(noteLengths)
    .map(([id, n]) => `${id} ${n}/${NOTE_LIMITS[id.replace(/-(client|coach)$/, '')]}`)
    .join(', ')}`,
);
console.log(
  `Claims: ${proofPaths.size} proof files, all present` +
    (errors.some((e) => e.startsWith('claims.md')) ? ' (except below)' : ''),
);

if (notes.length) console.log(`\nTo do before submitting:\n${notes.map((n) => `- ${n}`).join('\n')}`);
if (errors.length) {
  console.log(
    `\n${errors.length} problem${errors.length === 1 ? '' : 's'}:\n${errors.map((e) => `- ${e}`).join('\n')}`,
  );
  process.exit(1);
}
console.log('\nAll store checks passed.');
