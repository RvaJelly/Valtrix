// What the build reads besides the catalogues: language status and visibility (DESIGN 13.6), format packs with
// their gaps filled (DESIGN 3, F1b), and the generated data files of i18n/data/.

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export function envFlag(name, env = process.env) {
  const v = String(env[name] ?? '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

export function readStatus(i18nDir, code) {
  const path = join(i18nDir, 'status', `${code}.json`);
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

// Whether a language has a translation of one of `keys` (a Set; any translation at all when null). An app build
// passes its bundle's keys, so a language translated only outside the app (the website's invite page) is not listed.
export function hasTranslations(tr, code, keys = null) {
  const m = tr.get(code);
  if (!m || m.size === 0) return false;
  if (!keys) return true;
  for (const key of m.keys()) if (keys.has(key)) return true;
  return false;
}

// The languages each loader lists, English left out (it is in the JavaScript bundle):
// web: `visible`; phones: `visibleOnPhones`; with EXPO_PUBLIC_I18N_ALL every language with a translation of one of
// `keys` (any translation when left out); with EXPO_PUBLIC_I18N_PSEUDO the two pseudo-locales. In locales.json order.
export function loaderLists({ locales, tr, i18nDir, all = false, pseudo = false, keys = null }) {
  const web = [];
  const phones = [];
  for (const l of locales) {
    if (l.code === 'en') continue;
    if (l.pseudo) {
      if (pseudo) {
        web.push(l.code);
        phones.push(l.code);
      }
      continue;
    }
    const s = readStatus(i18nDir, l.code);
    const any = all && hasTranslations(tr, l.code, keys);
    if ((s && s.visible === true) || any) web.push(l.code);
    if ((s && s.visibleOnPhones === true) || any) phones.push(l.code);
  }
  return { web, phones };
}

export function visibleLanguages({ locales, i18nDir }) {
  return locales.filter((l) => !l.pseudo && l.code !== 'en' && readStatus(i18nDir, l.code)?.visible === true).map((l) => l.code);
}

// The format pack for a language (F1b's i18n/data/cldr/<code>.json; a pseudo-locale uses its `formatsFrom`; a
// regional code falls back to its language's pack), or null when F1b's data is not there.
export function readPack(i18nDir, code, locales) {
  const l = locales.find((x) => x.code === code);
  const tries = [];
  if (l && l.pseudo && l.formatsFrom) tries.push(l.formatsFrom);
  tries.push(code, code.split('-')[0]);
  for (const c of tries) {
    const path = join(i18nDir, 'data', 'cldr', `${c}.json`);
    if (existsSync(path)) return { pack: JSON.parse(readFileSync(path, 'utf8')), file: `i18n/data/cldr/${c}.json` };
  }
  return null;
}

// Which keys a language needs translated: every key, except that of `format.cldr.*` only the paths its own pack lists
// in `gaps` (DESIGN 3). A language with full CLDR data needs none of them, and none is needed before F1b's data exists.
export function neededKeys(i18nDir, code, locales) {
  const p = readPack(i18nDir, code, locales);
  const gaps = new Set((p && Array.isArray(p.pack.gaps) ? p.pack.gaps : []).map((g) => `format.cldr.${g}`));
  return (key) => !key.startsWith('format.cldr.') || gaps.has(key);
}

// Replaces the value at each `gaps` path with the language's message `format.cldr.<path>`, English when it has no
// usable translation (DESIGN 3, PLAN wave 0.1 contract). A message with no arguments gives its compiled string;
// one with arguments (a CLDR pattern such as "in {0} days") gives its text as written.
export function fillGaps(pack, locale, compiler, problems = []) {
  const out = structuredClone(pack);
  const gaps = Array.isArray(pack.gaps) ? pack.gaps : [];
  for (const path of gaps) {
    const key = `format.cldr.${path}`;
    const e = compiler.en.get(key);
    if (!e) {
      problems.push(`${locale}: gap "${path}" has no English message ${key} in i18n/en/format/cldr.json`);
      continue;
    }
    const r = compiler.compiled(locale, key);
    let value;
    if (typeof r.compiled === 'string') value = r.compiled;
    else value = r.from === 'tr' ? compiler.tr.get(locale).get(key).t : e.text;
    const segs = path.split('.');
    let o = out;
    for (let i = 0; i < segs.length - 1; i++) {
      if (!o[segs[i]] || typeof o[segs[i]] !== 'object') o[segs[i]] = {};
      o = o[segs[i]];
    }
    o[segs[segs.length - 1]] = value;
  }
  return out;
}

// i18n/data files the apps and functions carry (copied when they exist).
export const DATA_FILES = ['regions.json', 'zones.json', 'plurals.ts', 'plural-categories.json', 'error-map.json'];

export function readData(i18nDir, name) {
  const path = join(i18nDir, 'data', name);
  return existsSync(path) ? readFileSync(path) : null;
}
