// Reading the catalogues (DESIGN 1.2, 1.4): English sources in i18n/en/<namespace>/<area>.json and translations in
// i18n/tr/<locale>/<namespace>/<area>.json, with their shape checked as they load.

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { KEY_RE } from '../../core/message.ts';
import { isDir, listFiles, parseJsonStrict, posix } from './util.mjs';

export const NAMESPACES = [
  'shared', 'coach', 'client', 'format', 'language', 'errors', 'server', 'content', 'legal', 'native', 'site', 'store',
];
export const FITS = ['tab', 'button', 'chip', 'header', 'row', 'body', 'long'];
export const BY = ['mt', 'review', 'native', 'memory'];
export const KINDS = ['text', 'name', 'ltr', 'compact'];
const ENTRY_FIELDS = ['text', 'note', 'fit', 'max', 'args', 'stored', 'peek', 'translate', 'dynamic'];
const TR_FIELDS = ['t', 'h', 'by'];
const SEGMENT_RE = /^[a-z][a-zA-Z0-9]*$/;
const ARG_RE = /^(?:[A-Za-z_][A-Za-z0-9_]*|[0-9]+)$/;

export class Problems {
  constructor() {
    this.list = [];
  }
  error(file, key, message, extra = {}) {
    this.list.push({ level: 'error', file, key, message, ...extra });
  }
  warn(file, key, message, extra = {}) {
    this.list.push({ level: 'warning', file, key, message, ...extra });
  }
  get errors() {
    return this.list.filter((p) => p.level === 'error');
  }
  get warnings() {
    return this.list.filter((p) => p.level === 'warning');
  }
}

function relFile(i18nDir, p) {
  return 'i18n/' + posix(p.slice(i18nDir.length + 1));
}

function readCatalogFile(path, file, problems) {
  let parsed;
  try {
    parsed = parseJsonStrict(readFileSync(path, 'utf8'));
  } catch (e) {
    problems.error(file, null, `not valid JSON: ${e.message}`);
    return null;
  }
  for (const d of parsed.duplicates) problems.error(file, d.path.join(' › '), `key appears twice (line ${d.line})`);
  const v = parsed.value;
  if (!v || typeof v !== 'object' || Array.isArray(v)) {
    problems.error(file, null, 'a catalogue is a JSON object of messages');
    return null;
  }
  return v;
}

function checkArgs(args, file, key, problems) {
  if (!args || typeof args !== 'object' || Array.isArray(args)) {
    problems.error(file, key, '"args" must be an object of argument kinds');
    return undefined;
  }
  const out = {};
  for (const [name, kind] of Object.entries(args)) {
    if (!ARG_RE.test(name)) problems.error(file, key, `bad argument name "${name}" in "args"`);
    if (typeof kind === 'string') {
      if (!KINDS.includes(kind)) problems.error(file, key, `argument "${name}": unknown kind "${kind}" (${KINDS.join(', ')} or { "code": [...] })`);
      else out[name] = kind;
    } else if (kind && typeof kind === 'object' && !Array.isArray(kind)) {
      const extra = Object.keys(kind).filter((k) => k !== 'code');
      const codes = kind.code;
      if (extra.length || !Array.isArray(codes) || codes.length === 0 || !codes.every((c) => typeof c === 'string' && /^[A-Za-z0-9_][A-Za-z0-9_-]*$/.test(c))) {
        problems.error(file, key, `argument "${name}": a code kind is { "code": ["value", ...] } with plain values`);
      } else if (new Set(codes).size !== codes.length) {
        problems.error(file, key, `argument "${name}": a code is listed twice`);
      } else if (codes.includes('other')) {
        problems.error(file, key, `argument "${name}": "other" is the select fallback and cannot be a code`);
      } else out[name] = { code: codes.slice() };
    } else {
      problems.error(file, key, `argument "${name}": unknown kind`);
    }
  }
  return out;
}

// English: Map key -> entry { key, ns, area, rel, file, text, note, fit, max, args, stored, peek, translate, dynamic }.
export function loadEnglish(i18nDir, problems = new Problems()) {
  const en = new Map();
  const base = join(i18nDir, 'en');
  const files = listFiles(base);
  for (const path of files) {
    const file = relFile(i18nDir, path);
    const parts = posix(path.slice(base.length + 1)).split('/');
    if (parts.length !== 2 || !parts[1].endsWith('.json')) {
      problems.error(file, null, 'English catalogues are i18n/en/<namespace>/<area>.json');
      continue;
    }
    const ns = parts[0];
    const area = parts[1].slice(0, -5);
    if (!NAMESPACES.includes(ns)) {
      problems.error(file, null, `unknown namespace "${ns}" (${NAMESPACES.join(', ')})`);
      continue;
    }
    if (!SEGMENT_RE.test(area)) {
      problems.error(file, null, `bad area name "${area}": a key segment, [a-z][a-zA-Z0-9]*`);
      continue;
    }
    const data = readCatalogFile(path, file, problems);
    if (!data) continue;
    for (const [relKey, e] of Object.entries(data)) {
      const key = `${ns}.${area}.${relKey}`;
      if (!KEY_RE.test(relKey)) {
        problems.error(file, relKey, 'bad key: segments of [a-z][a-zA-Z0-9]* joined by dots');
        continue;
      }
      if (!e || typeof e !== 'object' || Array.isArray(e)) {
        problems.error(file, key, 'a message is an object with at least "text"');
        continue;
      }
      for (const f of Object.keys(e)) if (!ENTRY_FIELDS.includes(f)) problems.error(file, key, `unknown field "${f}"`);
      if (typeof e.text !== 'string' || e.text === '') {
        problems.error(file, key, '"text" must be a non-empty string');
        continue;
      }
      const entry = { key, ns, area, rel: relKey, file, text: e.text };
      if (e.note !== undefined) {
        if (typeof e.note !== 'string' || e.note.trim() === '') problems.error(file, key, '"note" must be a non-empty string');
        else entry.note = e.note;
      }
      if (e.fit !== undefined) {
        if (!FITS.includes(e.fit)) problems.error(file, key, `"fit" must be one of ${FITS.join(', ')}`);
        else entry.fit = e.fit;
      }
      if (e.max !== undefined) {
        if (!Number.isInteger(e.max) || e.max < 1) problems.error(file, key, '"max" must be a whole number of graphemes, 1 or more');
        else entry.max = e.max;
      }
      if (e.args !== undefined) entry.args = checkArgs(e.args, file, key, problems);
      if (e.stored !== undefined) {
        if (typeof e.stored !== 'string') problems.error(file, key, '"stored" must be a string');
        else entry.stored = e.stored;
      }
      if (e.peek !== undefined) {
        if (typeof e.peek !== 'boolean') problems.error(file, key, '"peek" must be true or false');
        else entry.peek = e.peek;
      }
      if (e.translate !== undefined) {
        if (typeof e.translate !== 'boolean') problems.error(file, key, '"translate" must be true or false');
        else entry.translate = e.translate;
      }
      if (e.dynamic !== undefined) {
        if (typeof e.dynamic !== 'string' || e.dynamic === '') problems.error(file, key, '"dynamic" must name the file that builds the key');
        else entry.dynamic = e.dynamic;
      }
      en.set(key, entry);
    }
  }
  return en;
}

// Translations: Map locale -> Map key -> { key, locale, file, t, h, by }.
export function loadTranslations(i18nDir, en, locales, problems = new Problems()) {
  const tr = new Map();
  const base = join(i18nDir, 'tr');
  if (!isDir(base)) return tr;
  const known = new Map(locales.map((l) => [l.code, l]));
  for (const locale of readdirSync(base).sort()) {
    const dir = join(base, locale);
    if (!isDir(dir)) {
      problems.error(relFile(i18nDir, dir), null, 'translations are i18n/tr/<locale>/<namespace>/<area>.json');
      continue;
    }
    const l = known.get(locale);
    if (!l || l.pseudo || locale === 'en') {
      problems.error(relFile(i18nDir, dir), null, `"${locale}" is not a language of i18n/locales.json that takes translations`);
      continue;
    }
    const map = new Map();
    tr.set(locale, map);
    for (const path of listFiles(dir)) {
      const file = relFile(i18nDir, path);
      const parts = posix(path.slice(dir.length + 1)).split('/');
      if (parts.length !== 2 || !parts[1].endsWith('.json') || !NAMESPACES.includes(parts[0])) {
        problems.error(file, null, 'translations are i18n/tr/<locale>/<namespace>/<area>.json');
        continue;
      }
      const ns = parts[0];
      const area = parts[1].slice(0, -5);
      const data = readCatalogFile(path, file, problems);
      if (!data) continue;
      for (const [relKey, e] of Object.entries(data)) {
        const key = `${ns}.${area}.${relKey}`;
        if (!e || typeof e !== 'object' || Array.isArray(e)) {
          problems.error(file, key, 'a translation is { "t": ..., "h": ..., "by": ... }');
          continue;
        }
        for (const f of Object.keys(e)) if (!TR_FIELDS.includes(f)) problems.error(file, key, `unknown field "${f}"`);
        if (typeof e.t !== 'string') {
          problems.error(file, key, '"t" must be a string');
          continue;
        }
        if (typeof e.h !== 'string' || !/^[0-9a-f]{8}$/.test(e.h)) problems.error(file, key, '"h" must be 8 lower-case hex digits');
        if (!BY.includes(e.by)) problems.error(file, key, `"by" must be one of ${BY.join(', ')}`);
        const src = en.get(key);
        if (!src) {
          problems.error(file, key, 'no English message has this key');
          continue;
        }
        if (src.translate === false) problems.error(file, key, 'the English is marked "translate": false and is never translated');
        map.set(key, { key, locale, file, t: e.t, h: e.h, by: e.by });
      }
    }
  }
  return tr;
}

export function loadLocales(i18nDir) {
  const path = join(i18nDir, 'locales.json');
  if (!existsSync(path)) throw new Error(`${path} is missing`);
  return JSON.parse(readFileSync(path, 'utf8'));
}

export function loadAll(i18nDir) {
  const problems = new Problems();
  const locales = loadLocales(i18nDir);
  const en = loadEnglish(i18nDir, problems);
  const tr = loadTranslations(i18nDir, en, locales, problems);
  return { locales, en, tr, problems };
}

// Keys of a namespace list, sorted. `format.cldr.*` fills format packs (DESIGN 3, F1b) and is never a message.
export function keysOf(en, namespaces, { exclude = ['format.cldr'] } = {}) {
  const out = [];
  for (const key of en.keys()) {
    const ns = key.split('.')[0];
    if (!namespaces.includes(ns)) continue;
    if (exclude.some((p) => key === p || key.startsWith(p + '.'))) continue;
    out.push(key);
  }
  return out.sort();
}

export const APP_NAMESPACES = {
  coach: ['shared', 'coach', 'format', 'language', 'errors', 'content', 'legal'],
  client: ['shared', 'client', 'format', 'language', 'errors', 'content', 'legal'],
};
export const SERVER_NAMESPACES = ['server'];

// The note added for every argument declared `name` (DESIGN 1.9, item 1).
export const NAME_NOTE = 'A person\'s name. Their gender is unknown: use a construction that does not show it.';

// What a translator reads beside a message: its note, then the automatic note for each `name` argument.
export function translatorNote(entry) {
  const names = Object.entries(entry.args || {}).filter(([, k]) => k === 'name').map(([n]) => n);
  const parts = [];
  if (entry.note) parts.push(entry.note);
  for (const n of names) parts.push(`{${n}}: ${NAME_NOTE}`);
  return parts.join(' ');
}
