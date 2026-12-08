// Google Play's listings and release notes in other languages (DESIGN 9.3, Appendix C), written by
// `node i18n/tools/build.mjs --store`:
//
// - store/listings/<code>.json: { "locale", "apps": { "<app>": { "play": { title, shortDescription,
//   fullDescription } } } } from `store.listing.<app>.play.*`;
// - store/whats-new/<code>.txt in en.txt's layout: a block per app headed by its English Play title in brackets (how
//   scripts/play-publish.mjs finds the block), then `store.whatsNew.<app>`;
//
// for each language visible on the web that Google Play takes (scripts/play-publish.mjs's list). English is not
// written: store/listings/en.json (which also holds the App Store, Microsoft and contact fields) and
// store/whats-new/en.txt are edited by hand, and the build stops when the English catalogue differs from them
// (DESIGN 9.3, 12.4), with or without --check. Other files in the two folders are removed.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { playLanguage } from '../../../../scripts/play-publish.mjs';

export const APPS = ['client', 'coach'];
export const FIELDS = ['title', 'shortDescription', 'fullDescription'];
const LISTINGS = 'store/listings';
const NOTES = 'store/whats-new';

const json = (v) => `${JSON.stringify(v, null, 2)}\n`;

// The text of a message without arguments in a language; English where it has no usable translation.
function text(ctx, locale, key) {
  if (!ctx.catalog.en.has(key)) ctx.fail(`store: i18n/en/store has no ${key}`);
  const r = ctx.compiler.compiled(locale, key);
  if (r.error && r.from === 'en') ctx.fail(`store: ${key}: ${r.error.message}`);
  if (typeof r.compiled !== 'string') ctx.fail(`store: ${key} has arguments or tags; store texts take none`);
  return r.compiled;
}

export function listing(ctx, locale) {
  const apps = {};
  for (const app of APPS) {
    const play = {};
    for (const f of FIELDS) play[f] = text(ctx, locale, `store.listing.${app}.play.${f}`);
    apps[app] = { play };
  }
  return { locale, apps };
}

// en.txt's layout: "[<English Play title>]\n<note>\n", the blocks separated by a blank line.
export function notes(ctx, locale) {
  return APPS.map((app) => `[${text(ctx, 'en', `store.listing.${app}.play.title`)}]\n${text(ctx, locale, `store.whatsNew.${app}`)}\n`).join('\n');
}

export default async function store(ctx) {
  // English: the catalogue and the hand-kept files say the same.
  const enFile = join(ctx.root, LISTINGS, 'en.json');
  if (!existsSync(enFile)) ctx.fail(`store: ${LISTINGS}/en.json is missing`);
  const en = JSON.parse(readFileSync(enFile, 'utf8'));
  const mine = listing(ctx, 'en');
  for (const app of APPS)
    for (const f of FIELDS) {
      const want = en.apps?.[app]?.play?.[f];
      if (mine.apps[app].play[f] !== want)
        ctx.fail(`store: store.listing.${app}.play.${f} (i18n/en/store/listing.json) differs from ${LISTINGS}/en.json apps.${app}.play.${f}; change both together (DESIGN 9.3)`);
    }
  const enNotes = join(ctx.root, NOTES, 'en.txt');
  if (!existsSync(enNotes)) ctx.fail(`store: ${NOTES}/en.txt is missing`);
  if (readFileSync(enNotes, 'utf8') !== notes(ctx, 'en'))
    ctx.fail(`store: ${NOTES}/en.txt is not what i18n/en/store/whatsNew.json and the Play titles give, byte for byte; change both together (DESIGN 9.3)`);

  const codes = ctx.visible('web').filter((c) => c !== 'en' && playLanguage(c));
  for (const code of codes) {
    ctx.write(`${LISTINGS}/${code}.json`, json(listing(ctx, code)));
    ctx.write(`${NOTES}/${code}.txt`, notes(ctx, code));
  }
  for (const [dir, ext] of [
    [LISTINGS, '.json'],
    [NOTES, '.txt'],
  ]) {
    const keep = new Set(['en', ...codes].map((c) => c + ext));
    const path = ctx.path(dir);
    if (existsSync(path)) for (const name of readdirSync(path)) if (name.endsWith(ext) && !keep.has(name)) ctx.remove(`${dir}/${name}`);
  }
  ctx.log(`store: en${codes.length ? ' ' + codes.join(' ') : ''}`);
}
