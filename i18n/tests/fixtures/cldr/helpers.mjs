// Shared by the F1b tests (plural-*, format-*, cldr-*): the CLDR version guard, the data files and a small TextOps.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const I18N = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

// DESIGN 1.8 and 4.2: the tests compare with Node's Intl, which must carry the CLDR the data was made from.
export function requireCldr48() {
  if (process.versions.cldr !== '48.0') {
    throw new Error(
      `These tests compare with Node's Intl and need CLDR 48.0 (Node 22.23.4, ICU 78.3); this Node ${process.version} ` +
        `has CLDR ${process.versions.cldr} (ICU ${process.versions.icu}). Run them with Node 22.23.4.`,
    );
  }
}

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(I18N, rel), 'utf8'));

export const regions = readJson('data/regions.json');
export const zones = readJson('data/zones.json');
export const coverage = readJson('data/coverage.json');
export const gapEnglish = readJson('en/format/cldr.json');

const packs = new Map();
export function pack(lang) {
  if (!packs.has(lang)) packs.set(lang, readJson(`data/cldr/${lang}.json`));
  return packs.get(lang);
}

// The language list: i18n/locales.json (F1a) when it exists, else this package's fixture of DESIGN 3.
export function localeList() {
  const real = path.join(I18N, 'locales.json');
  const file = fs.existsSync(real) ? real : path.join(I18N, 'tests/fixtures/cldr/locales.json');
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
  return normalise(raw);
}

export function normalise(raw) {
  const list = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.languages)
      ? [...raw.languages, ...(raw.pseudo ?? [])]
      : Array.isArray(raw.locales)
        ? [...raw.locales, ...(raw.pseudo ?? [])]
        : Object.entries(raw).filter(([k]) => /^[a-z]{2,3}(-|$)/.test(k)).map(([code, v]) => ({ code, ...v }));
  return list.map((l) => (typeof l === 'string' ? { code: l } : l));
}

export const fixtureLocales = () => normalise(JSON.parse(fs.readFileSync(path.join(I18N, 'tests/fixtures/cldr/locales.json'), 'utf8')));

// The TextOps of the tests (PLAN F1b): ASCII stays, the Nd digits of every digit system a pack carries (Arabic-Indic,
// Persian, the Indic scripts, Thai, Myanmar, Khmer) and full-width digits become ASCII, and full-width punctuation
// becomes plain. F1a's TextOps.plain maps every Nd digit.
const RANGES = [
  0x0660, 0x06f0, 0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66, 0x0e50, 0x1040, 0x17e0, 0xff10,
];
export const textOps = {
  plain(text) {
    let out = '';
    for (const ch of text) {
      const c = ch.codePointAt(0);
      const base = RANGES.find((b) => c >= b && c <= b + 9);
      if (base !== undefined) out += String.fromCharCode(48 + c - base);
      else if (c >= 0xff01 && c <= 0xff5e) out += String.fromCharCode(c - 0xfee0);
      else if (c === 0x3000) out += ' ';
      else out += ch;
    }
    return out;
  },
};

// Today's look (DESIGN 4.1): English in region ZA.
export const ZA = Object.freeze({ locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Africa/Johannesburg' });

// The default numbering system of a pack for a region (its overlay chain, then the pack).
export function defaultDigits(p, region) {
  const seen = new Set();
  for (let r = region; r && !seen.has(r); ) {
    seen.add(r);
    const o = p.overlays?.[r];
    if (!o) break;
    if (o.digits) return o.digits;
    r = o['^'];
  }
  return p.digits ?? 'latn';
}

// The BCP 47 tag of a pack's language in a region: "pt-BR" in PT is "pt-PT", "es-419" in MX is "es-MX".
// The script stays when the region alone would mean another ("sr" in ME is "sr-Cyrl-ME", not Latin).
export function tagOf(lang, region) {
  const parts = lang.split('-').filter((p) => !/^([A-Z]{2}|\d{3})$/.test(p));
  const tag = [...parts, region].join('-');
  if (parts.some((p) => /^[A-Z][a-z]{3}$/.test(p))) return tag;
  const script = new Intl.Locale(parts.join('-')).maximize().script;
  return new Intl.Locale(tag).maximize().script === script ? tag : [...parts, script, region].join('-');
}

// Whether an Intl service has data for a tag's language (Node resolves some languages to en-US for some services).
export function supports(Service, tag) {
  return Service.supportedLocalesOf([tag]).length > 0;
}

// Spaces ICU and the packs may write differently (DESIGN 4.3).
export const spaces = (s) => s.replace(/[\u00a0\u202f]/g, ' ');
