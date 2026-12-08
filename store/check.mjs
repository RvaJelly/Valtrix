#!/usr/bin/env node
// Checks the store text against each store's length limits and rules (no rankings or hype, no keyword stuffing,
// proper punctuation), that every claim's proof file exists and still holds the words its note quotes, and that
// the numbers in the text (50 built-in exercises, 12 currencies...) match the apps.
//
//   node store/check.mjs                                  run every check (exit code 1 if anything fails)
//   node store/check.mjs --print client play fullDescription   print one field, ready to paste
//   node store/check.mjs --print coach microsoft features      (features print one per line)
//
// Lengths are counted the way the stores count them: characters (so "’" is one), and bytes for Apple keywords.
//
// Google Play's listing and release notes in other languages (listings/<code>.json and whats-new/<code>.txt, written
// by `node i18n/tools/build.mjs --store` from the translations) are checked for Play's limits, their shape and the
// rules that hold in every language; the English wording rules apply to English only.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { LISTING_MAX, playLanguage } from '../scripts/play-publish.mjs';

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
  [/[^\S \n]|\p{Cf}/u, 'an invisible character, an unusual space, a tab or a Windows line ending'],
];

// Text the public sees in a store: no rankings or hype, proper punctuation, a calm tone.
const PUBLIC = [
  [
    /\b(best|better than|leading|ultimate|perfect|award[- ]winning|unbeatable|unrivall?ed|world[- ]class|greatest|fastest|cheapest|easiest|most popular|revolutionary|amazing|incredible|number one|no\.\s?1|top[- ](?:rated|ranked|\d+))\b|#\s?1(?!\d)/i,
    'a ranking, superlative or hype word (the stores reject these)',
  ],
  [/\s--?\s|--/, 'a hyphen used as a dash (use a comma, colon or full stop)'],
  [/['"`]/, 'a straight quote or apostrophe (use ’ and “ ”)'],
  [/!/, 'an exclamation mark (keep the tone calm)'],
  [/([^\p{L}\p{N}\s])\1/u, 'the same punctuation twice in a row'],
  [/[★☆✓✔✗✘➜➔→⇒►▶◆◇■□●○✦✧♥❤]/, 'a decorative symbol'],
];

const PROMO_IN_TITLES = /\b(free|best|top|new|sale|discount|number one|no\.\s?1)\b|#\s?1/i;
const PROMO_IN_SHORT = /\b(free|best|top|number one|no\.\s?1)\b|#\s?1/i;
const NOT_ON_APPLE = /\b(android|google|play store|galaxy|samsung|windows|microsoft|face unlock|fingerprint)\b/i;
const NOT_ON_PLAY = /\b(iphone|ipad|ios|app store|apple|face id|touch id|macos|windows|microsoft)\b/i;
// The Microsoft listing is the web app: no phone-only features and no other stores.
const NOT_ON_MICROSOFT =
  /\b(iphone|ipad|android|google play|app store|face id|touch id|fingerprint|face unlock|your phone|reminders?|signal)\b/i;

// Shows what was found; characters you can't see are shown by their code (U+200B).
const show = (found) =>
  `"${found.replace(/[^\S \n]|\p{Cf}/gu, (c) => `[U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`)}"`;

function words(where, value, extra = []) {
  if (typeof value !== 'string') return;
  for (const [pattern, why] of [...EVERYWHERE, ...extra]) {
    const all = new RegExp(pattern.source, pattern.flags.includes('g') ? pattern.flags : `${pattern.flags}g`);
    const found = [...new Set([...value.matchAll(all)].map((m) => m[0]))];
    if (found.length) fail(where, `${why}: ${found.map(show).join(', ')}`);
  }
}

// Store text the public sees: the house rules plus PUBLIC, then its shape.
//   headings: true for descriptions, where a line in capitals is a section heading and every other line must
//   be a sentence (so a line of bare keywords fails).
const HEADING = /^[A-Z0-9][A-Z0-9 ,&’-]*$/;
const SHOUTED = /\b[A-Z]{3,}\b/g;
const SMALL_WORDS = new Set(
  'a an and are as at be but by can for from has have in into is it its of on or our so than that the their them they this to was we what when who will with you your'.split(
    ' ',
  ),
);
function publicText(where, value, extra = [], { headings = false } = {}) {
  words(where, value, [...PUBLIC, ...extra]);
  if (typeof value !== 'string') return;
  for (const line of value.split('\n')) {
    if (!line) continue;
    const heading = headings && HEADING.test(line) && /[A-Z]{3}/.test(line);
    if (!heading) {
      const shouted = [...new Set(line.match(SHOUTED) ?? [])];
      if (shouted.length) fail(where, `capitals for emphasis: ${shouted.map(show).join(', ')}`);
      if (headings && !/[.?:]$/.test(line))
        fail(where, `a line that is neither a sentence nor a heading (no keyword lists): ${show(line.slice(0, 60))}`);
    }
    // Keyword stuffing: the same word four times, or the same two words three times, in one sentence.
    for (const sentence of line.split(/(?<=[.?:;])\s+/)) {
      const all = sentence.toLowerCase().match(/[\p{L}\p{N}’-]+/gu) ?? [];
      const count = (list) => list.reduce((map, w) => map.set(w, (map.get(w) ?? 0) + 1), new Map());
      for (const [word, n] of count(all.filter((w) => w.length > 2 && !SMALL_WORDS.has(w)))) {
        if (n >= 4) fail(where, `"${word}" ${n} times in one sentence (keyword stuffing)`);
      }
      for (const [pair, n] of count(all.slice(1).map((w, i) => `${all[i]} ${w}`))) {
        if (n >= 3) fail(where, `"${pair}" ${n} times in one sentence (keyword stuffing)`);
      }
    }
  }
}

// True when two keywords are the same word, or one is the plural of the other (Apple matches both).
const bare = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const sameWord = (a, b) =>
  [
    [a, b],
    [b, a],
  ].some(
    ([one, many]) =>
      one === many ||
      `${one}s` === many ||
      `${one}es` === many ||
      (one.endsWith('y') && `${one.slice(0, -1)}ies` === many),
  );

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
  publicText(at('play.title'), play.title, [
    [PROMO_IN_TITLES, 'promotional word in a title'],
    [NOT_ON_PLAY, 'another platform'],
  ]);
  publicText(at('play.shortDescription'), play.shortDescription, [
    [PROMO_IN_SHORT, 'promotional word'],
    [NOT_ON_PLAY, 'another platform'],
  ]);
  publicText(at('play.fullDescription'), play.fullDescription, [[NOT_ON_PLAY, 'another platform']], {
    headings: true,
  });

  // Apple
  const apple = listing.apple ?? {};
  const appleRow = {
    name: text(at('apple.name'), apple.name, { min: 2, max: 30 }),
    subtitle: text(at('apple.subtitle'), apple.subtitle, { max: 30 }),
    promo: text(at('apple.promotionalText'), apple.promotionalText, { max: 170 }),
    full: text(at('apple.description'), apple.description, { min: 200, max: 4000 }),
    keywordBytes: typeof apple.keywords === 'string' ? bytes(apple.keywords) : 0,
  };
  publicText(at('apple.name'), apple.name, [
    [PROMO_IN_TITLES, 'promotional word in a title'],
    [NOT_ON_APPLE, 'another platform'],
  ]);
  for (const field of ['subtitle', 'promotionalText', 'keywords']) {
    publicText(at(`apple.${field}`), apple[field], [
      [PROMO_IN_SHORT, 'promotional word'],
      [NOT_ON_APPLE, 'another platform'],
    ]);
  }
  publicText(at('apple.description'), apple.description, [[NOT_ON_APPLE, 'another platform']], { headings: true });

  // Apple keywords: 100 bytes, commas with no spaces around them, no repeats, nothing already in the name or subtitle.
  const keywords = apple.keywords ?? '';
  if (bytes(keywords) > 100) fail(at('apple.keywords'), `${bytes(keywords)} bytes, the limit is 100`);
  if (/\s,|,\s/.test(keywords)) fail(at('apple.keywords'), 'a space next to a comma');
  if (/^\s|\s$/.test(keywords)) fail(at('apple.keywords'), 'starts or ends with a space');
  const items = keywords.split(',');
  if (items.some((k) => !k.trim()))
    fail(at('apple.keywords'), 'an empty keyword (two commas in a row, or a comma at an end)');
  // Apple matches each word on its own and its plural too, so a word may appear only once across the name,
  // the subtitle and the keywords ("habit" and "habits" waste bytes).
  const nameWords = `${apple.name} ${apple.subtitle}`
    .split(/[\s,:]+/)
    .map(bare)
    .filter((w) => w && w !== 'and');
  const keywordWords = [];
  const seen = new Set();
  for (const item of items) {
    const key = item.trim().toLowerCase();
    if (seen.has(key)) {
      fail(at('apple.keywords'), `"${item}" is there twice`);
      continue;
    }
    seen.add(key);
    for (const word of item.trim().split(/\s+/).filter(Boolean)) {
      const w = bare(word);
      if (nameWords.some((n) => sameWord(n, w)))
        fail(at('apple.keywords'), `"${word}" is already in the name or subtitle`);
      const twin = keywordWords.find((k) => sameWord(bare(k), w));
      if (twin) fail(at('apple.keywords'), `"${word}" repeats "${twin}" (Apple already matches both)`);
      keywordWords.push(word);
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
  publicText(at('microsoft.title'), ms.title, [[PROMO_IN_TITLES, 'promotional word in a title']]);
  publicText(at('microsoft.shortTitle'), ms.shortTitle, [[PROMO_IN_TITLES, 'promotional word in a title']]);
  for (const field of ['shortDescription', 'description']) {
    publicText(
      at(`microsoft.${field}`),
      ms[field],
      [[NOT_ON_MICROSOFT, 'not true of the web app, or another platform']],
      {
        headings: field === 'description',
      },
    );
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
      publicText(where, feature, [[NOT_ON_MICROSOFT, 'not true of the web app, or another platform']]);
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
  publicText(`whats-new/en.txt [${title}]`, block.body, [], { headings: true });
}
if (blocks.length !== Object.keys(APPS).length) fail('whats-new/en.txt', `expected 2 blocks, found ${blocks.length}`);

// ---------- Other languages (Google Play only) ----------
// What holds in every language: the brand's spelling, no emoji, no Gmail address. Punctuation and spacing follow
// each language's own rules (a French narrow space, a Persian zero-width non-joiner), which the translation checks
// in i18n/ cover.
const EVERY_LANGUAGE = [
  [/valtrix/i, 'misspelt brand (Voltrix)'],
  [/\p{Extended_Pictographic}/u, 'emoji'],
  [/@gmail\.|@googlemail\./i, 'a Gmail address'],
  [/\r|\t/, 'a tab or a Windows line ending'],
];
function everyLanguage(where, value) {
  if (typeof value !== 'string') return;
  for (const [pattern, why] of EVERY_LANGUAGE) {
    const found = [...new Set([...value.matchAll(new RegExp(pattern.source, `${pattern.flags}g`))].map((m) => m[0]))];
    if (found.length) fail(where, `${why}: ${found.map(show).join(', ')}`);
  }
}
const NOTES_MAX = 500;
const isTranslation = (path) => /^(listings\/(?!en\.json$)[^/]+\.json|whats-new\/(?!en\.txt$)[^/]+\.txt)$/.test(path);
const voltrixCodes = new Set(
  JSON.parse(readFileSync(join(root, 'i18n/locales.json'), 'utf8'))
    .filter((l) => !l.pseudo)
    .map((l) => l.code),
);
const playCode = (where, code) => {
  if (!voltrixCodes.has(code) || !playLanguage(code)) {
    fail(where, `"${code}" is not a Voltrix language that Google Play takes (i18n/locales.json, scripts/play-publish.mjs)`);
    return false;
  }
  return true;
};
const translated = { listings: [], notes: [] };
const fileCodes = (dir, ext) =>
  existsSync(join(here, dir))
    ? readdirSync(join(here, dir))
        .filter((f) => f.endsWith(ext) && f !== `en${ext}`)
        .map((f) => f.slice(0, -ext.length))
        .sort()
    : [];
for (const code of fileCodes('listings', '.json')) {
  const where = `listings/${code}.json`;
  if (!playCode(where, code)) continue;
  let data;
  try {
    data = JSON.parse(read(where));
  } catch (e) {
    fail(where, `not valid JSON: ${e.message}`);
    continue;
  }
  if (data.locale !== code) fail(where, `"locale" is ${JSON.stringify(data.locale)}, not "${code}"`);
  if (Object.keys(data).sort().join() !== 'apps,locale')
    fail(where, 'only "locale" and "apps" (the App Store, Microsoft and contact fields stay in en.json)');
  if (Object.keys(data.apps ?? {}).sort().join() !== Object.keys(APPS).sort().join())
    fail(where, `"apps" must be ${Object.keys(APPS).join(' and ')}`);
  for (const app of Object.keys(APPS)) {
    const play = data.apps?.[app]?.play;
    if (!play || Object.keys(data.apps[app]).join() !== 'play') {
      fail(where, `apps.${app} must hold "play" only`);
      continue;
    }
    if (Object.keys(play).sort().join() !== Object.keys(LISTING_MAX).sort().join())
      fail(where, `apps.${app}.play must hold ${Object.keys(LISTING_MAX).join(', ')}`);
    for (const [field, max] of Object.entries(LISTING_MAX)) {
      text(`${where} ${app}.play.${field}`, play[field], { max });
      everyLanguage(`${where} ${app}.play.${field}`, play[field]);
    }
    if (typeof play.title === 'string' && !play.title.includes('Voltrix'))
      fail(`${where} ${app}.play.title`, 'must name Voltrix');
  }
  translated.listings.push(code);
}
for (const code of fileCodes('whats-new', '.txt')) {
  const where = `whats-new/${code}.txt`;
  if (!playCode(where, code)) continue;
  const body = read(where);
  const found = [...body.matchAll(/^\[([^\]]+)\]\n([\s\S]*?)(?=\n\[|\s*(?![\s\S]))/gm)].map(([, name, note]) => ({
    name,
    note: note.trim(),
  }));
  // Headed by the English Play titles, as en.txt is: that is how scripts/play-publish.mjs finds each app's notes.
  const titles = Object.keys(APPS).map((app) => listings.apps?.[app]?.play?.title);
  if (found.map((b) => b.name).join('\n') !== titles.join('\n'))
    fail(where, `blocks must be headed ${titles.map((t) => `[${t}]`).join(' and ')}, in that order`);
  for (const b of found) {
    text(`${where} [${b.name}]`, b.note, { max: NOTES_MAX });
    everyLanguage(`${where} [${b.name}]`, b.note);
  }
  translated.notes.push(code);
}
for (const code of translated.listings)
  if (!translated.notes.includes(code)) fail(`listings/${code}.json`, `no whats-new/${code}.txt beside it`);
for (const code of translated.notes)
  if (!translated.listings.includes(code)) fail(`whats-new/${code}.txt`, `no listings/${code}.json beside it`);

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

// ---------- Claims: every proof file must exist, and hold what its note quotes ----------
// In a table row, a note in brackets after a proof file may quote the app's words ("Read", “Needs you”) or name
// a constant (MEALS), a database name (voltrix_templates) or a web address (world.openfoodfacts.org). Each must
// still be in that file, so the proof breaks loudly when the app changes.
const claims = read('claims.md');
const source = (path) => readFileSync(join(root, path), 'utf8');
const proofPaths = new Set([...claims.matchAll(/`((?:apps|supabase)\/[^`]+)`/g)].map(([, path]) => path));
if (proofPaths.size < 50) fail('claims.md', `only ${proofPaths.size} proof files found; the table looks broken`);
for (const path of proofPaths) {
  if (!existsSync(join(root, path))) fail('claims.md', `proof file not found: ${path}`);
}
let evidence = 0;
for (const row of claims.split('\n').filter((line) => /^\|.*\|$/.test(line) && !/^\|[\s|:-]+\|$/.test(line))) {
  const proof = row.split('|').at(-2);
  for (const [, path, note] of proof.matchAll(/`((?:apps|supabase)\/[^`]+)`(?:\s+\(([^()]*)\))?/g)) {
    if (!note || !existsSync(join(root, path))) continue;
    const body = source(path);
    const quoted = [...note.matchAll(/"([^"]+)"|“([^”]+)”/g)].map((m) => m[1] ?? m[2]);
    const rest = note.replace(/"[^"]*"|“[^”]*”/g, ' ');
    const names = [
      ...(rest.match(/\b[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+\b|\b[A-Z]{3,}\b/g) ?? []),
      ...(rest.match(/\b[a-z][a-z0-9]*(?:_[a-z0-9]+)+\b/g) ?? []),
      ...(rest.match(/\b(?:[a-z0-9-]+\.)+(?:org|com|net|io)\b/g) ?? []),
    ];
    for (const quote of quoted) {
      evidence++;
      if (!body.includes(quote)) fail('claims.md', `${path} no longer says "${quote}"`);
    }
    for (const name of names) {
      evidence++;
      const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (!new RegExp(`(?<![\\w-])${escaped}(?![\\w-])`).test(body)) fail('claims.md', `${path} no longer has ${name}`);
    }
  }
}
if (evidence < 20)
  fail('claims.md', `only ${evidence} quoted words or names found in the notes; the table looks broken`);

// ---------- Numbers in the store text must match the apps ----------
const NUMBER_WORDS = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
const NUMBER = `(\\d+|${NUMBER_WORDS.join('|')})`;
const toNumber = (word) => (/^\d+$/.test(word) ? Number(word) : NUMBER_WORDS.indexOf(word.toLowerCase()));
const migrations = readdirSync(join(root, 'supabase/migrations'))
  .filter((file) => file.endsWith('.sql'))
  .sort()
  .map((file) => source(`supabase/migrations/${file}`));
const slice = (body, start, end) => {
  const from = body.indexOf(start);
  return from === -1 ? '' : body.slice(from, body.indexOf(end, from) === -1 ? undefined : body.indexOf(end, from));
};
const same = (counts) => (counts.every((n) => n === counts[0]) ? counts[0] : NaN);
const COUNTS = [
  {
    phrase: 'built-in exercises',
    what: 'built-in exercises in the database (rows with no trainer in supabase/migrations)',
    count: () =>
      migrations.some((sql) => /delete\s+from\s+public\.exercises/i.test(sql))
        ? NaN
        : migrations
            .flatMap((sql) => sql.match(/insert into public\.exercises\b[\s\S]*?\);\s*$/gm) ?? [])
            .reduce((n, insert) => n + (insert.match(/^\s*\(null,\s*'/gm) ?? []).length, 0),
  },
  {
    phrase: 'currencies',
    what: 'currencies in apps/coach/src/lib/money.ts',
    count: () =>
      (slice(source('apps/coach/src/lib/money.ts'), 'export const CURRENCIES', '];').match(/\{ code: '/g) ?? []).length,
  },
  {
    phrase: 'accent colours',
    what: 'accent colours in apps/*/src/constants/theme.ts',
    count: () =>
      same(
        Object.keys(APPS).map(
          (app) =>
            (
              slice(source(`apps/${app}/src/constants/theme.ts`), 'export const ACCENTS', '} as const').match(
                /^\s+label: '/gm,
              ) ?? []
            ).length,
        ),
      ),
  },
  {
    phrase: 'weeks ahead',
    what: 'weeks of repeat sessions the database makes ahead (make_series_sessions)',
    count: () => {
      const body = migrations.findLast((sql) => sql.includes('function public.make_series_sessions')) ?? '';
      const days = slice(body, 'function public.make_series_sessions', '$$;').match(/last_day := today \+ (\d+);/);
      return days ? (Number(days[1]) + 1) / 7 : NaN;
    },
  },
  {
    phrase: 'or older',
    what: 'as the minimum age in the Terms (apps/*/src/components/legal/legal-content.ts)',
    count: () =>
      same(
        Object.keys(APPS).map((app) =>
          Number(source(`apps/${app}/src/components/legal/legal-content.ts`).match(/You must be (\d+) or older/)?.[1]),
        ),
      ),
  },
];
const strings = (value) =>
  typeof value === 'string'
    ? [value]
    : Object.values(value ?? {}).flatMap((v) => (typeof v === 'object' || typeof v === 'string' ? strings(v) : []));
const storeText = [...strings(listings.apps), whatsNew, ...pasteBlocks.map((b) => b.body)].join('\n');
const numbers = [];
for (const { phrase, what, count } of COUNTS) {
  const said = [...storeText.matchAll(new RegExp(`\\b${NUMBER}(?: [a-z-]+)? ${phrase}\\b`, 'gi'))];
  if (!said.length) continue;
  const actual = count();
  for (const [found, number] of new Map(said.map((m) => [m[0], m[1]]))) {
    if (toNumber(number) !== actual)
      fail(
        'store text',
        `says "${found}", but the apps have ${Number.isNaN(actual) ? 'no clear count of' : actual} ${what}`,
      );
    else numbers.push(found);
  }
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
  // Another language's punctuation and spacing are its own; its texts were checked above, field by field.
  if (isTranslation(path)) continue;
  for (const [pattern, why] of [
    [/[—–]/, 'em or en dash'],
    [/valtrix/i, 'misspelt brand (Voltrix)'],
    [/@gmail\.|@googlemail\./i, 'a Gmail address'],
    [/[^\S \n]|\p{Cf}/u, 'an invisible character, an unusual space, a tab or a Windows line ending'],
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
  `Claims: ${proofPaths.size} proof files and ${evidence} quoted words or names checked` +
    (errors.some((e) => e.startsWith('claims.md')) ? ', problems below' : ', all present'),
);
console.log(`Numbers checked against the apps: ${numbers.length ? numbers.map((n) => `"${n}"`).join(', ') : 'none'}`);
console.log(
  `Google Play in other languages: ${translated.listings.length ? `listings ${translated.listings.join(' ')}` : 'no listings yet'}, ` +
    `${translated.notes.length ? `release notes ${translated.notes.join(' ')}` : 'no release notes yet'}`,
);

if (notes.length) console.log(`\nTo do before submitting:\n${notes.map((n) => `- ${n}`).join('\n')}`);
if (errors.length) {
  console.log(
    `\n${errors.length} problem${errors.length === 1 ? '' : 's'}:\n${errors.map((e) => `- ${e}`).join('\n')}`,
  );
  process.exit(1);
}
console.log('\nAll store checks passed.');
