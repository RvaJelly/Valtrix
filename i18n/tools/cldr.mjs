#!/usr/bin/env node
// CLDR 48 data for Voltrix (DESIGN 1.8, 3 "Where CLDR is thin", 4.1, 4.2).
//
//   node i18n/tools/cldr.mjs            writes the generated data (after `npm ci --prefix i18n`)
//   node i18n/tools/cldr.mjs --check    makes it in memory and fails on any difference with the files
//   options: --out <dir> (write under another i18n folder, for tests), --locales <file> (the language list),
//   --corrections <file> (instead of data/cldr/corrections.json, for tests)
//
// Reads, besides CLDR and locales.json, data/cldr/corrections.json, which is written by hand: the plain faults of
// CLDR 48 that the packs do not repeat (DESIGN 4.2; the rules are at readCorrections below).
//
// Writes, under i18n/:
//   data/plurals.ts              one function per distinct CLDR cardinal rule set, and a table from locale to it
//   data/plural-categories.json  each app language's plural categories, for the catalogue checks
//   data/cldr/<lang>.json        one format pack per app language (the shape is described in core/format/pack.ts)
//   data/regions.json            per region: first day, hour cycle, measurement, calling code, currency
//   data/zones.json              canonical zones with their metazone and offsets, and the aliases phones report
//   data/coverage.json           per language, every field not taken from its own CLDR data, and from where; the
//                                corrected fields under "corrections"
//   en/format/cldr.json          the English of every gap path of any language (catalogue `format.cldr`)
//
// Only this tool and tools/fonts.mjs use packages (i18n/package.json). Node's Intl is used for two facts CLDR does
// not hold: each zone's UTC offset on two fixed days, and which IANA names a phone may report for a CLDR zone id.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const I18N = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const NM = path.join(I18N, 'node_modules');
const argv = process.argv.slice(2);
const CHECK = argv.includes('--check');
const option = (name) => {
  const i = argv.indexOf(name);
  return i >= 0 ? argv[i + 1] : undefined;
};
const OUT = path.resolve(option('--out') ?? I18N);

const CLDR_VERSION = '48.0.0';
const CLDR_PACKAGES = ['cldr-core', 'cldr-dates-full', 'cldr-numbers-full', 'cldr-localenames-full', 'cldr-units-full', 'cldr-misc-full'];
const PACK_BUDGET = 40 * 1024;

function fail(message) {
  console.error(`cldr: ${message}`);
  process.exit(1);
}

// ---------- Versions ----------

function checkVersions() {
  if (!fs.existsSync(NM)) fail('i18n/node_modules is missing. Run `npm ci --prefix i18n` first.');
  const pinned = JSON.parse(fs.readFileSync(path.join(I18N, 'package.json'), 'utf8')).devDependencies ?? {};
  for (const name of [...CLDR_PACKAGES, 'make-plural']) {
    const file = path.join(NM, name, 'package.json');
    if (!fs.existsSync(file)) fail(`${name} is not installed. Run \`npm ci --prefix i18n\`.`);
    const installed = JSON.parse(fs.readFileSync(file, 'utf8')).version;
    const want = CLDR_PACKAGES.includes(name) ? CLDR_VERSION : pinned[name];
    if (CLDR_PACKAGES.includes(name) && pinned[name] !== CLDR_VERSION) fail(`i18n/package.json pins ${name} at ${pinned[name]}, not ${CLDR_VERSION}.`);
    if (installed !== want) fail(`${name} ${installed} is installed; i18n/package.json pins ${want}. Run \`npm ci --prefix i18n\`.`);
  }
  if (process.versions.cldr !== '48.0') {
    fail(`this Node carries CLDR ${process.versions.cldr}, not 48.0 (zones.json takes zone offsets and aliases from it). Use Node 22.23.4 (.nvmrc).`);
  }
}

// ---------- Reading CLDR ----------

const jsonCache = new Map();
function readJson(file) {
  if (!jsonCache.has(file)) jsonCache.set(file, fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null);
  return jsonCache.get(file);
}
const core = (rel) => readJson(path.join(NM, 'cldr-core', rel));
const supplemental = (name) => core(`supplemental/${name}.json`).supplemental;
function mainOf(pkg, id, file) {
  const data = readJson(path.join(NM, pkg, 'main', id, file));
  return data ? data.main[id] : null;
}

let AVAILABLE;
let DEFAULT_CONTENT;
let LIKELY;
let PARENTS;
function loadIndexes() {
  AVAILABLE = new Set(core('availableLocales.json').availableLocales.full);
  DEFAULT_CONTENT = new Set(core('defaultContent.json').defaultContent);
  LIKELY = supplemental('likelySubtags').likelySubtags;
  PARENTS = supplemental('parentLocales').parentLocales.parentLocale;
}

const subtags = (id) => {
  const parts = id.split('-');
  const out = { lang: parts[0], script: null, region: null, variant: null };
  for (const p of parts.slice(1)) {
    if (/^[A-Z][a-z]{3}$/.test(p)) out.script = p;
    else if (/^([A-Z]{2}|[0-9]{3})$/.test(p)) out.region = p;
    else out.variant = p;
  }
  return out;
};

// The CLDR locale that holds an app language's data: the code itself, or the locale it is the default content of
// ("pt-BR" is CLDR "pt").
function cldrIdOf(code) {
  let id = code;
  while (!AVAILABLE.has(id) && DEFAULT_CONTENT.has(id) && id.includes('-')) id = id.slice(0, id.lastIndexOf('-'));
  return AVAILABLE.has(id) ? id : null;
}

// Whether a CLDR locale holds format data of its own. cldr-json lists some languages as stubs whose Gregorian month
// names are root's ("M01"): ss, ve, nr and ny in CLDR 48, which ICU leaves out (Intl resolves them to en-US, DESIGN 3).
// Such a language counts as having no CLDR data, so it needs a formatsFrom.
function hasOwnData(id) {
  const months = (x) => JSON.stringify(mainOf('cldr-dates-full', x, 'ca-gregorian.json')?.dates.calendars.gregorian.months ?? null);
  return months(id) !== months('und');
}

function likely(id) {
  const t = subtags(id);
  const tag = LIKELY[id] ?? (t.script ? LIKELY[`und-${t.script}`] : null) ?? LIKELY[t.lang] ?? LIKELY[`${t.lang}-${t.region}`];
  return tag ? subtags(tag) : t;
}
const scriptOf = (id) => subtags(id).script ?? likely(id).script;
// The region a pack's base data stands for, and the language's likely region for the device (DESIGN 4.1).
const regionOf = (code) => subtags(code).region ?? likely(code).region;

function parentOf(id) {
  if (PARENTS[id]) return PARENTS[id];
  if (id === 'root' || id === 'und') return null;
  return id.includes('-') ? id.slice(0, id.lastIndexOf('-')) : 'root';
}

// ---------- The language list ----------

function readLocales() {
  const given = option('--locales');
  const real = path.join(I18N, 'locales.json');
  const fixture = path.join(I18N, 'tests', 'fixtures', 'cldr', 'locales.json');
  const file = given ? path.resolve(given) : fs.existsSync(real) ? real : fixture;
  const json = JSON.parse(fs.readFileSync(file, 'utf8'));
  const raw = Array.isArray(json)
    ? json
    : Array.isArray(json.languages) || Array.isArray(json.locales)
      ? [...(json.languages ?? json.locales), ...(Array.isArray(json.pseudo) ? json.pseudo : [])]
      : Object.entries(json).filter(([, v]) => v && typeof v === 'object').map(([code, v]) => ({ code, ...v }));
  const list = raw.map((e) => ({
    code: e.code,
    formatsFrom: e.formatsFrom ?? null,
    pluralFrom: e.pluralFrom ?? null,
    pseudo: e.pseudo === true || e.code === 'en-XA' || e.code === 'ar-XB',
  }));
  if (!list.some((l) => l.code === 'en')) fail(`${path.relative(I18N, file)} has no English.`);
  return { file: path.relative(I18N, file), languages: list.filter((l) => !l.pseudo), pseudo: list.filter((l) => l.pseudo) };
}

// ---------- Corrections ----------

// The plain faults of CLDR's data that the packs do not repeat (DESIGN 4.2), by language and pack path:
//   { "<code>": { "<path>": { "value": "...", "was": "...", "why": "..." } } }
// `was` is what CLDR gives today. When CLDR gives something else the tool stops, with --check and without: the
// upgrade may have mended the fault, and somebody decides whether the correction goes. A `value` of null drops the
// field, so that it reads as its fallback (fallbackOf). One path is one field: a month wrong both inside a date and
// alone needs two entries. A field CLDR lacks for the language (a gap, or one borrowed or filled from elsewhere) is
// a translator's or `formatsFrom`'s, and cannot be corrected here.
const CORRECTIONS_NAME = 'corrections.json';
const CORRECTIONS_FILE = path.resolve(option('--corrections') ?? path.join(I18N, 'data', 'cldr', CORRECTIONS_NAME));

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const quoted = (v) => (v === undefined || v === null ? 'nothing' : JSON.stringify(v));

function readCorrections(locales) {
  if (!fs.existsSync(CORRECTIONS_FILE)) fail(`${CORRECTIONS_FILE} is missing.`);
  let all;
  try {
    all = JSON.parse(fs.readFileSync(CORRECTIONS_FILE, 'utf8'));
  } catch (error) {
    fail(`${CORRECTIONS_NAME} is not JSON: ${error.message}`);
  }
  if (!isObject(all)) fail(`${CORRECTIONS_NAME} is not an object of languages.`);
  const known = new Set(locales.languages.map((l) => l.code));
  const problems = [];
  for (const [code, fields] of Object.entries(all)) {
    // A language list given for a test may leave out a corrected language; the app's own may not.
    if (!known.has(code) && !option('--locales')) problems.push(`${code} is not a language of ${locales.file}`);
    if (code === 'en') problems.push('en: English follows CLDR and the house rules (ZA_HOUSE), and its texts are locked');
    if (!isObject(fields)) {
      problems.push(`${code} is not an object of pack paths`);
      continue;
    }
    for (const [p, c] of Object.entries(fields)) {
      const extra = isObject(c) ? Object.keys(c).filter((k) => !['value', 'was', 'why'].includes(k)) : [];
      if (!isObject(c) || extra.length) problems.push(`${code} ${p}: an entry has "value", "was" and "why", and nothing else`);
      else if (c.value !== null && (typeof c.value !== 'string' || !c.value.trim())) problems.push(`${code} ${p}: "value" is a text, or null to drop the field`);
      else if (typeof c.was !== 'string') problems.push(`${code} ${p}: "was" is CLDR's text`);
      else if (c.value === c.was) problems.push(`${code} ${p}: "value" and "was" are the same`);
      else if (typeof c.why !== 'string' || !c.why.trim()) problems.push(`${code} ${p}: "why" is missing`);
    }
  }
  if (problems.length) fail(`${CORRECTIONS_NAME}:\n  ${problems.join('\n  ')}`);
  return all;
}

// A record with the language's corrections in it, as a copy. A region's record holds CLDR's fault too, inherited from
// its language: it takes the correction wherever it reads the same as `was`, and keeps a value of its own.
function corrected(record, fields) {
  const out = { ...record };
  for (const [p, c] of Object.entries(fields)) {
    if (out[p] !== c.was) continue;
    if (c.value === null) delete out[p];
    else out[p] = c.value;
  }
  return out;
}

// What stops the corrections of one language from applying to its record, before any is applied.
function correctionProblems(code, fields, record, coverage) {
  const problems = [];
  const after = corrected(record, fields);
  for (const [p, c] of Object.entries(fields)) {
    const at = `${code} ${p}`;
    if (coverage[p]) problems.push(`${at}: not from the language's own CLDR data but from ${coverage[p]}, so there is no fault of CLDR's to correct`);
    else if (record[p] !== c.was) problems.push(`${at}: "was" is ${quoted(c.was)}, but CLDR ${CLDR_VERSION} gives ${quoted(record[p])}. If CLDR has mended the fault, remove the correction`);
    else if (c.value === null && readThrough((q) => after[q], p) === null) problems.push(`${at}: null drops the field, and no other field takes its place`);
  }
  return problems;
}

// ---------- Plurals ----------

const CATEGORY_ORDER = ['zero', 'one', 'two', 'few', 'many', 'other'];

// One CLDR plural condition ("n % 10 = 1 and n % 100 != 11 or v = 0") as a TypeScript expression over operands `o`.
// For n (the absolute value, which may have a fraction) a range or value matches only an integral n (TR35 5.1).
function compileCondition(cond) {
  const text = cond.trim();
  if (!text) return 'true';
  const ors = text.split(/\s+or\s+/).map((orPart) =>
    orPart.split(/\s+and\s+/).map((rel) => {
      const m = /^([nivwftce])\s*(?:%\s*(\d+))?\s*(!=|=)\s*([\d.,\s]+)$/.exec(rel.trim());
      if (!m) throw new Error(`plural relation not understood: ${rel}`);
      const [, operand, mod, op, list] = m;
      const name = operand === 'c' ? 'e' : operand;
      const expr = mod ? `o.${name} % ${mod}` : `o.${name}`;
      const integral = name === 'n';
      const parts = list.split(',').map((item) => {
        const [lo, hi] = item.trim().split('..');
        if (hi === undefined) return `${expr} === ${Number(lo)}`;
        return `${integral ? `isInt(${expr}) && ` : ''}${expr} >= ${Number(lo)} && ${expr} <= ${Number(hi)}`;
      });
      const any = parts.length === 1 ? parts[0] : parts.map((p) => `(${p})`).join(' || ');
      return op === '=' ? `(${any})` : `!(${any})`;
    }).join(' && '),
  );
  return ors.map((a) => (ors.length > 1 ? `(${a})` : a)).join(' || ');
}

function ruleSet(rules) {
  // rules: { 'pluralRule-count-one': 'i = 1 and v = 0 @integer 1', ... }
  const cats = {};
  for (const [key, value] of Object.entries(rules)) cats[key.replace('pluralRule-count-', '')] = value.split('@')[0].trim();
  const order = CATEGORY_ORDER.filter((c) => c in cats);
  const body = order
    .filter((c) => c !== 'other')
    .map((c) => `${compileCondition(cats[c])} ? '${c}'`)
    .concat(["'other'"])
    .join('\n    : ');
  return { categories: order, body, source: order.filter((c) => c !== 'other').map((c) => `${c}: ${cats[c]}`).join('; ') || 'other only' };
}

// Every sample CLDR gives with a rule ("@integer 0, 1, 2~16 @decimal 0.0~1.5, 1c6"), as operand strings.
function samples(ruleText) {
  const out = [];
  for (const m of ruleText.matchAll(/@(integer|decimal)([^@]*)/g)) {
    for (let item of m[2].split(',')) {
      item = item.trim();
      if (!item || item === '…') continue;
      const range = item.split('~');
      if (range.length === 1) out.push(item);
      else {
        const [a, b] = range;
        const digits = (a.split('.')[1] ?? '').length;
        const step = 10 ** -digits;
        for (let x = Number(a); x <= Number(b) + step / 2; x += step) out.push(x.toFixed(digits));
      }
    }
  }
  return out;
}

// Operands of TR35 5.1 for a number as shown ("1.0", "1.2c3", 5), the same way core/plural.ts makes them.
function operands(input) {
  let s = typeof input === 'number' ? String(Math.abs(input)) : String(input).trim().replace(/^[-+]/, '');
  let e = 0;
  const exp = /^([\d.]+)[ce](\d+)$/.exec(s);
  if (exp) {
    e = Number(exp[2]);
    const [int, frac = ''] = exp[1].split('.');
    const digits = int + frac;
    const point = int.length + e;
    s = point >= digits.length ? digits + '0'.repeat(point - digits.length) : `${digits.slice(0, point)}.${digits.slice(point)}`;
    s = s.replace(/^0+(?=\d)/, '');
  }
  const [int, frac = ''] = s.split('.');
  const trimmed = frac.replace(/0+$/, '');
  return { n: Number(s), i: Number(int), v: frac.length, w: trimmed.length, f: Number(frac || '0'), t: Number(trimmed || '0'), e };
}

function evaluate(body, input) {
  // eslint-disable-next-line no-new-func
  const fn = new Function('o', 'isInt', `return ${body};`);
  return fn(operands(input), (x) => x === Math.floor(x));
}

async function makePlurals(locales) {
  const cardinal = supplemental('plurals')['plurals-type-cardinal'];
  const sets = new Map(); // body -> { name, categories, source }
  const table = {};
  const samplesByLocale = {};
  for (const [loc, rules] of Object.entries(cardinal).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    const set = ruleSet(rules);
    if (!sets.has(set.body)) sets.set(set.body, { name: `r${sets.size}`, ...set });
    table[loc] = sets.get(set.body).name;
    samplesByLocale[loc] = rules;
  }
  // Every sample CLDR states must fall in its own category.
  for (const [loc, rules] of Object.entries(samplesByLocale)) {
    const body = [...sets.values()].find((s) => s.name === table[loc]).body;
    for (const [key, text] of Object.entries(rules)) {
      const want = key.replace('pluralRule-count-', '');
      for (const sample of samples(text)) {
        const got = evaluate(body, sample);
        if (got !== want) fail(`plural rule of ${loc}: ${sample} gives ${got}, CLDR says ${want}.`);
      }
    }
  }
  // make-plural, a second compilation of the same CLDR rules, must agree on integers, decimals and compact numbers.
  const mp = await import(pathToFileURL(path.join(NM, 'make-plural', 'cardinals.js')).href);
  const probes = [];
  for (let i = 0; i <= 1000; i++) probes.push(String(i));
  for (const x of [1e4, 1e5, 1e6, 2e6, 1e7, 1e9]) probes.push(String(x));
  for (let i = 0; i <= 300; i++) probes.push((i / 10).toFixed(1), (i / 100).toFixed(2));
  for (const c of ['1c3', '1.2c3', '1c6', '2c6', '1.5c6', '1c9', '5c6', '6c6']) probes.push(c);
  let compared = 0;
  for (const loc of Object.keys(table)) {
    const key = loc.replace(/-/g, '_');
    const fn = mp[key] ?? mp[loc];
    if (typeof fn !== 'function') continue;
    const body = [...sets.values()].find((s) => s.name === table[loc]).body;
    for (const p of probes) {
      const ops = operands(p);
      const isCompact = /c/.test(p);
      const theirs = fn.length > 1 && isCompact ? fn(String(ops.n), ops.e) : isCompact ? null : fn(p);
      if (theirs === null) continue;
      const ours = evaluate(body, p);
      if (theirs !== ours) fail(`make-plural and CLDR 48 disagree for ${loc} on ${p}: ${theirs} and ${ours}. Is make-plural built from CLDR 48?`);
    }
    compared++;
  }
  if (compared < 150) fail(`make-plural knew only ${compared} of the CLDR plural locales.`);

  // App languages: their own rules, a pluralFrom, or the pseudo-locales' sources.
  const appTable = {};
  const lookup = (code) => {
    let id = code;
    for (;;) {
      if (table[id]) return table[id];
      if (!id.includes('-')) return null;
      id = id.slice(0, id.lastIndexOf('-'));
    }
  };
  for (const l of locales.languages) {
    const own = lookup(l.code);
    if (own && l.pluralFrom) fail(`${l.code} has CLDR plural rules and a pluralFrom; drop the pluralFrom.`);
    const name = own ?? (l.pluralFrom ? lookup(l.pluralFrom) : null);
    if (!name) fail(`${l.code} has no CLDR plural rules and no pluralFrom.`);
    appTable[l.code] = name;
  }
  // A pseudo-locale's pluralFrom when the list gives one (F1a's does), else DESIGN 1.8's source. Its formatsFrom is
  // the pack F1a's build gives it; this tool writes no pack for a pseudo-locale.
  for (const p of locales.pseudo) {
    const source = p.pluralFrom ?? (p.code === 'en-XA' ? 'en' : p.code === 'ar-XB' ? 'ar' : p.code.split('-')[0]);
    const name = appTable[source] ?? lookup(source);
    if (!name) fail(`${p.code} takes its plural rules from ${source}, which has none.`);
    appTable[p.code] = name;
  }
  const all = { ...table };
  for (const [code, name] of Object.entries(appTable)) all[code] = name;

  const lines = [
    '// Generated by i18n/tools/cldr.mjs from CLDR 48 (cldr-core 48.0.0). Do not edit: run the tool.',
    '// One function per distinct CLDR cardinal rule set, over the operands of UTS #35 5.1 (core/plural.ts makes them),',
    "// and a table from locale to function: every CLDR locale with rules, the app's languages (with `pluralFrom`) and",
    '// the pseudo-locales (en-XA as en, ar-XB as ar).',
    '',
    "import type { Category } from '../core/types.ts';",
    '',
    'export type Operands = { n: number; i: number; v: number; w: number; f: number; t: number; e: number };',
    'export type Rule = (o: Operands) => Category;',
    '',
    'const isInt = (x: number): boolean => x === Math.floor(x);',
    '',
  ];
  for (const s of sets.values()) {
    lines.push(`// ${s.source}`);
    lines.push(`const ${s.name}: Rule = (${s.body.includes('o.') ? 'o' : '_o'}) =>`);
    lines.push(`  ${s.body};`);
  }
  lines.push('', '// Each rule set\'s categories, in CLDR order.');
  lines.push('export const CATEGORIES: ReadonlyMap<Rule, readonly Category[]> = new Map<Rule, readonly Category[]>([');
  for (const s of sets.values()) lines.push(`  [${s.name}, [${s.categories.map((c) => `'${c}'`).join(', ')}]],`);
  lines.push(']);', '', 'export const RULES: Readonly<Record<string, Rule>> = {');
  for (const [loc, name] of Object.entries(all).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    lines.push(`  ${/^[a-z]+$/.test(loc) ? loc : `'${loc}'`}: ${name},`);
  }
  lines.push('};', '');
  const usesIsInt = [...sets.values()].some((s) => s.body.includes('isInt('));
  const ts = lines.filter((l) => usesIsInt || !l.startsWith('const isInt')).join('\n');

  const categories = {};
  for (const l of [...locales.languages, ...locales.pseudo]) {
    categories[l.code] = [...sets.values()].find((s) => s.name === appTable[l.code]).categories;
  }
  return { ts, categories, sets, appTable };
}

// ---------- Date pattern matching (ICU's DateTimePatternGenerator, for the skeletons the apps use) ----------

const NUMERIC = 0x100;
const NARROW = -0x101;
const SHORTER = -0x102;
const SHORT = -0x103;
const LONG = -0x104;
const DELTA = 0x10;
const MISSING_FIELD = 0x1000;
const EXTRA_FIELD = 0x10000;
// [pattern letter, field, type, minimum length], in ICU's order (i18n/dtpg.cpp dtTypes).
const DT_TYPES = [
  ['G', 0, SHORT, 1], ['G', 0, LONG, 4], ['G', 0, NARROW, 5],
  ['y', 1, NUMERIC, 1], ['Y', 1, NUMERIC + DELTA, 1], ['u', 1, NUMERIC + 2 * DELTA, 1], ['r', 1, NUMERIC + 3 * DELTA, 1],
  ['U', 1, SHORT, 1], ['U', 1, LONG, 4], ['U', 1, NARROW, 5],
  ['Q', 2, NUMERIC, 1], ['Q', 2, SHORT, 3], ['Q', 2, LONG, 4], ['Q', 2, NARROW, 5],
  ['q', 2, NUMERIC + DELTA, 1], ['q', 2, SHORT - DELTA, 3], ['q', 2, LONG - DELTA, 4], ['q', 2, NARROW - DELTA, 5],
  ['M', 3, NUMERIC, 1], ['M', 3, SHORT, 3], ['M', 3, LONG, 4], ['M', 3, NARROW, 5],
  ['L', 3, NUMERIC + DELTA, 1], ['L', 3, SHORT - DELTA, 3], ['L', 3, LONG - DELTA, 4], ['L', 3, NARROW - DELTA, 5],
  ['l', 3, NUMERIC + DELTA, 1],
  ['w', 4, NUMERIC, 1], ['W', 5, NUMERIC, 1],
  ['E', 6, SHORT, 1], ['E', 6, LONG, 4], ['E', 6, NARROW, 5], ['E', 6, SHORTER, 6],
  ['c', 6, NUMERIC + 2 * DELTA, 1], ['c', 6, SHORT - 2 * DELTA, 3], ['c', 6, LONG - 2 * DELTA, 4],
  ['c', 6, NARROW - 2 * DELTA, 5], ['c', 6, SHORTER - 2 * DELTA, 6],
  ['e', 6, NUMERIC + DELTA, 1], ['e', 6, SHORT - DELTA, 3], ['e', 6, LONG - DELTA, 4], ['e', 6, NARROW - DELTA, 5],
  ['e', 6, SHORTER - DELTA, 6],
  ['D', 7, NUMERIC, 1], ['F', 8, NUMERIC, 1], ['d', 9, NUMERIC, 1], ['g', 9, NUMERIC + DELTA, 1],
  ['a', 10, SHORT, 1], ['a', 10, LONG, 4], ['a', 10, NARROW, 5],
  ['b', 10, SHORT - DELTA, 1], ['b', 10, LONG - DELTA, 4], ['b', 10, NARROW - DELTA, 5],
  ['B', 10, SHORT - 3 * DELTA, 1], ['B', 10, LONG - 3 * DELTA, 4], ['B', 10, NARROW - 3 * DELTA, 5],
  ['H', 11, NUMERIC + 10 * DELTA, 1], ['k', 11, NUMERIC + 11 * DELTA, 1], ['h', 11, NUMERIC, 1], ['K', 11, NUMERIC + DELTA, 1],
  ['m', 12, NUMERIC, 1], ['s', 13, NUMERIC, 1], ['A', 13, NUMERIC + DELTA, 1], ['S', 14, NUMERIC, 1],
  ['v', 15, SHORT - 2 * DELTA, 1], ['v', 15, LONG - 2 * DELTA, 4], ['z', 15, SHORT, 1], ['z', 15, LONG, 4],
  ['Z', 15, NARROW - DELTA, 1], ['Z', 15, LONG - DELTA, 4], ['Z', 15, SHORT - DELTA, 5],
  ['O', 15, SHORT - DELTA, 1], ['O', 15, LONG - DELTA, 4], ['V', 15, SHORT - DELTA, 1], ['V', 15, LONG - DELTA, 2],
  ['X', 15, NARROW - DELTA, 1], ['X', 15, SHORT - DELTA, 2], ['X', 15, LONG - DELTA, 4],
  ['x', 15, NARROW - DELTA, 1], ['x', 15, SHORT - DELTA, 2], ['x', 15, LONG - DELTA, 4],
];

function dtRow(ch, len) {
  let best = -1;
  for (let i = 0; i < DT_TYPES.length; i++) {
    if (DT_TYPES[i][0] !== ch) continue;
    best = i;
    if (DT_TYPES[i + 1]?.[0] === ch && DT_TYPES[i + 1][3] <= len) continue;
    return i;
  }
  return best;
}

// A pattern's items: { field: 'MMM' } or { text: '...' } (quoted text unquoted).
function patternItems(pattern) {
  const items = [];
  let i = 0;
  while (i < pattern.length) {
    const ch = pattern[i];
    if (ch === "'") {
      let text = '';
      i++;
      if (pattern[i] === "'") {
        items.push({ text: "'" });
        i++;
        continue;
      }
      while (i < pattern.length) {
        if (pattern[i] === "'") {
          if (pattern[i + 1] === "'") {
            text += "'";
            i += 2;
            continue;
          }
          i++;
          break;
        }
        text += pattern[i++];
      }
      items.push({ text, quoted: true });
    } else if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (pattern[j] === ch) j++;
      items.push({ field: pattern.slice(i, j) });
      i = j;
    } else {
      let j = i;
      while (j < pattern.length && pattern[j] !== "'" && !/[A-Za-z]/.test(pattern[j])) j++;
      items.push({ text: pattern.slice(i, j) });
      i = j;
    }
  }
  return items;
}

function quoteText(text) {
  if (!text) return '';
  if (/^[^A-Za-z']*$/.test(text)) return text;
  return `'${text.replace(/'/g, "''")}'`;
}

function skeletonOf(pattern) {
  const type = new Array(16).fill(0);
  const original = new Array(16).fill('');
  const base = new Array(16).fill('');
  for (const item of patternItems(pattern)) {
    if (!item.field) continue;
    const r = dtRow(item.field[0], item.field.length);
    if (r < 0) continue;
    const [ch, field, t, minLen] = DT_TYPES[r];
    if (original[field]) continue;
    original[field] = item.field;
    base[field] = ch.repeat(Math.max(1, minLen));
    type[field] = t > 0 ? t + item.field.length : t;
  }
  return { type, original: original.join(''), originalFields: original, base: base.join('') };
}

function distance(req, other) {
  let result = 0;
  let missing = 0;
  for (let i = 0; i < 16; i++) {
    const mine = req.type[i];
    const theirs = other.type[i];
    if (mine === theirs) continue;
    if (mine === 0) result += EXTRA_FIELD;
    else if (theirs === 0) {
      result += MISSING_FIELD;
      missing |= 1 << i;
    } else result += Math.abs(mine - theirs);
  }
  return { result, missing };
}

function makeGenerator(greg) {
  const map = new Map(); // boot letter -> [{ skeleton, pattern, specified }]
  const add = (pattern, key, override) => {
    const skeleton = skeletonOf(key ?? pattern);
    const boot = skeleton.base[0];
    if (!boot) return;
    if (!map.has(boot)) map.set(boot, []);
    const list = map.get(boot);
    const found = list.find((e) => e.skeleton.original === skeleton.original);
    if (found) {
      if (override) Object.assign(found, { pattern, specified: key ? skeleton : null });
      return;
    }
    list.push({ skeleton, pattern, specified: key ? skeleton : null });
  };
  for (const c of 'GyQMwWEDFdaHmsSv') add(c, null, false);
  for (const style of ['full', 'long', 'medium', 'short']) add(greg.dateFormats[style], null, false);
  for (const style of ['full', 'long', 'medium', 'short']) add(greg.timeFormats[style], null, false);
  const available = greg.dateTimeFormats.availableFormats;
  for (const key of Object.keys(available).filter((k) => !k.includes('-alt-')).sort()) add(available[key], key, true);
  const order = [...map.keys()].sort((a, b) => {
    const ua = a === a.toUpperCase();
    const ub = b === b.toUpperCase();
    if (ua !== ub) return ua ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  });
  return {
    best(request) {
      const req = skeletonOf(request);
      let best = null;
      let bestDistance = Infinity;
      let bestMissing = -1;
      for (const boot of order) {
        for (const entry of map.get(boot)) {
          const d = distance(req, entry.skeleton);
          if (d.result < bestDistance || (d.result === bestDistance && bestMissing < d.missing)) {
            best = entry;
            bestDistance = d.result;
            bestMissing = d.missing;
            if (d.result === 0) break;
          }
        }
        if (bestDistance === 0) break;
      }
      if (bestMissing !== 0 && bestMissing !== -1) throw new Error(`no whole pattern for ${request}`);
      return adjust(best.pattern, req, best.specified);
    },
  };
}

function adjust(pattern, req, specified) {
  let out = '';
  for (const item of patternItems(pattern)) {
    if (!item.field) {
      out += item.quoted ? `'${item.text.replace(/'/g, "''")}'` : item.text === "'" ? "''" : item.text;
      continue;
    }
    const r = dtRow(item.field[0], item.field.length);
    if (r < 0) {
      out += item.field;
      continue;
    }
    const [, field, rowType] = DT_TYPES[r];
    if (req.type[field] === 0) {
      out += item.field;
      continue;
    }
    const reqField = req.originalFields[field];
    const reqChar = reqField[0];
    let reqLen = reqField.length;
    if (reqChar === 'E' && reqLen < 3) reqLen = 3;
    let len = reqLen;
    if (field === 11 || field === 12 || field === 13) len = item.field.length;
    else if (specified && reqChar !== 'c' && reqChar !== 'e') {
      const skelLen = specified.originalFields[field].length;
      const patNumeric = rowType > 0;
      const skelNumeric = specified.type[field] > 0;
      if (skelLen === reqLen || patNumeric !== skelNumeric) len = item.field.length;
    }
    let ch = field !== 11 && field !== 3 && field !== 6 && (field !== 1 || reqChar === 'Y') ? reqChar : item.field[0];
    if (ch === 'E' && len < 3) ch = 'e';
    out += ch.repeat(len);
  }
  return out;
}

// The hour letters of an availableFormats pattern for one hour cycle: h12 takes h (and a for B or b), h23 takes H.
function forCycle(pattern, cycle) {
  return patternItems(pattern)
    .map((item) => {
      if (!item.field) return item.quoted ? `'${item.text.replace(/'/g, "''")}'` : item.text === "'" ? "''" : item.text;
      const c = item.field[0];
      if ('hHkK'.includes(c)) return (cycle === 'h12' ? 'h' : 'H').repeat(item.field.length);
      if ((c === 'B' || c === 'b') && cycle === 'h12') return 'a';
      return item.field;
    })
    .join('');
}

// ---------- Fields of one CLDR locale ----------

const CURRENCIES = ['ZAR', 'NAD', 'BWP', 'USD', 'GBP', 'EUR', 'AUD', 'NZD', 'CAD', 'KES', 'NGN', 'AED'];
const UNITS = {
  kilogram: 'mass-kilogram', pound: 'mass-pound', centimeter: 'length-centimeter', inch: 'length-inch',
  milliliter: 'volume-milliliter', 'fluid-ounce': 'volume-fluid-ounce', gram: 'mass-gram',
  kilocalorie: 'energy-kilocalorie', kilometer: 'length-kilometer', mile: 'length-mile', day: 'duration-day', hour: 'duration-hour',
  minute: 'duration-minute', second: 'duration-second', liter: 'volume-liter',
};
const WEEKDAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const LISTS = { and: 'standard', or: 'or', unit: 'unit', unitShort: 'unit-short', unitNarrow: 'unit-narrow' };
// The units relative() counts in (today's thresholds: minutes, hours, then days, never weeks, DESIGN 4.3).
const RELATIVE = { minute: 'minute-short', hour: 'hour', day: 'day' };
// Languages whose day periods ICU 78 takes from the wide set (checked against Node's Intl in format-intl.test.mjs).
const WIDE_PERIODS = new Set(['ko', 'ps']);
const NOT_REGIONS = new Set(['EU', 'EZ', 'UN', 'QO', 'ZZ', 'XA', 'XB']);

let REGION_CODES;
let ZONE_IDS;
let APP_CODES;

// Derived English city of a zone id, today's zoneCity (apps/*/src/lib/zones.ts:85-88).
const derivedCity = (zone) => (zone.split('/').pop() ?? zone).replace(/_/g, ' ');

const isLetter = (ch) => /\p{L}/u.test(ch);
// ICU's currencySpacing [[:^S:]&[:^Z:]]: a character that is neither a symbol nor a separator.
const spacingMatch = (ch) => !!ch && !/[\p{S}\p{Z}]/u.test(ch);
// How a symbol meets the number: 1 a letter touches the number when the symbol comes first (the
// "alphaNextToNumber" pattern applies), 2 the same when it comes after; 4 and 8 the same for CLDR's currencySpacing.
function symbolFlags(symbol) {
  const chars = [...symbol];
  const last = chars[chars.length - 1];
  const first = chars[0];
  return (isLetter(last) ? 1 : 0) | (isLetter(first) ? 2 : 0) | (spacingMatch(last) ? 4 : 0) | (spacingMatch(first) ? 8 : 0);
}

const extractCache = new Map();
function extract(id) {
  if (extractCache.has(id)) return extractCache.get(id);
  const g = mainOf('cldr-dates-full', id, 'ca-gregorian.json').dates.calendars.gregorian;
  const fields = mainOf('cldr-dates-full', id, 'dateFields.json').dates.fields;
  const tzn = mainOf('cldr-dates-full', id, 'timeZoneNames.json')?.dates.timeZoneNames ?? { zone: {} };
  const numbers = mainOf('cldr-numbers-full', id, 'numbers.json').numbers;
  const currencies = mainOf('cldr-numbers-full', id, 'currencies.json')?.numbers.currencies ?? {};
  const units = mainOf('cldr-units-full', id, 'units.json').units;
  const lists = mainOf('cldr-misc-full', id, 'listPatterns.json').listPatterns;
  const transforms = mainOf('cldr-misc-full', id, 'contextTransforms.json')?.contextTransforms ?? {};
  const names = mainOf('cldr-localenames-full', id, 'languages.json')?.localeDisplayNames.languages ?? {};
  const territories = mainOf('cldr-localenames-full', id, 'territories.json')?.localeDisplayNames.territories ?? {};
  const scripts = mainOf('cldr-localenames-full', id, 'scripts.json')?.localeDisplayNames.scripts ?? {};
  const display = mainOf('cldr-localenames-full', id, 'localeDisplayNames.json')?.localeDisplayNames ?? {};
  const r = {};

  for (const [ctx, cctx] of [['format', 'format'], ['standalone', 'stand-alone']]) {
    for (const [w, cw] of [['wide', 'wide'], ['abbr', 'abbreviated']]) {
      for (let m = 1; m <= 12; m++) r[`months.${ctx}.${w}.m${m}`] = g.months[cctx][cw][m];
    }
  }
  for (const [ctx, cctx, widths] of [['format', 'format', ['wide', 'abbr']], ['standalone', 'stand-alone', ['wide', 'abbr', 'narrow']]]) {
    for (const w of widths) {
      const cw = w === 'abbr' ? 'abbreviated' : w;
      for (const d of WEEKDAYS) r[`days.${ctx}.${w}.${d}`] = g.days[cctx][cw][d];
    }
  }
  // Day periods: the abbreviated ones, except where CLDR 48's XML gives a language none and ICU reads the wide ones in
  // their place; cldr-json resolves those to root's "AM" and "PM", which no Korean or Pashto clock shows.
  const periods = g.dayPeriods.format;
  const width = WIDE_PERIODS.has(subtags(id).lang) ? 'wide' : 'abbreviated';
  r['periods.am'] = periods[width].am;
  r['periods.pm'] = periods[width].pm;

  const gen = makeGenerator(g);
  const best = (s) => gen.best(s);
  r['dates.short'] = best('yMd');
  r['dates.medium'] = best('MMMEd');
  r['dates.mediumYear'] = best('yMMMEd');
  r['dates.long'] = best('MMMMEEEEd');
  r['dates.longYear'] = best('yMMMMEEEEd');
  r['dates.dayMonth'] = best('MMMMd');
  r['dates.dayMonthShort'] = best('MMMd');
  r['dates.dayMonthShortYear'] = best('yMMMd');
  r['dates.dayMonthYear'] = best('yMMMMd');
  r['dates.monthYear'] = best('yMMMM');
  r['dates.monthYearGenitive'] = patternItems(r['dates.monthYear'])
    .map((i) => (i.field ? i.field.replace(/^L+$/, (x) => 'M'.repeat(x.length)) : i.quoted ? `'${i.text.replace(/'/g, "''")}'` : i.text === "'" ? "''" : i.text))
    .join('');
  r['dates.weekday'] = best('EEEE');
  r['dates.weekdayShort'] = best('EEE');
  const available = g.dateTimeFormats.availableFormats;
  r['times.h23'] = forCycle(available.Hm, 'h23');
  r['times.h12'] = forCycle(available.hm, 'h12');
  const intervals = g.dateTimeFormats.intervalFormats;
  r['ranges.h23.h'] = forCycle(intervals.Hm.H, 'h23');
  r['ranges.h23.m'] = forCycle(intervals.Hm.m, 'h23');
  r['ranges.h12.a'] = forCycle(intervals.hm.a ?? intervals.hm.B ?? intervals.hm.h, 'h12');
  r['ranges.h12.h'] = forCycle(intervals.hm.h, 'h12');
  r['ranges.h12.m'] = forCycle(intervals.hm.m, 'h12');
  r['ranges.fallback'] = intervals.intervalFormatFallback;

  const systems = [...new Set(['latn', numbers.defaultNumberingSystem, numbers.otherNumberingSystems.native])];
  r.digits = numbers.defaultNumberingSystem;
  r.native = numbers.otherNumberingSystems.native;
  r['numbers.minGroup'] = Number(numbers.minimumGroupingDigits);
  for (const sys of systems) {
    const sym = numbers[`symbols-numberSystem-${sys}`] ?? numbers['symbols-numberSystem-latn'];
    const dec = numbers[`decimalFormats-numberSystem-${sys}`] ?? numbers['decimalFormats-numberSystem-latn'];
    const pct = numbers[`percentFormats-numberSystem-${sys}`] ?? numbers['percentFormats-numberSystem-latn'];
    const cur = numbers[`currencyFormats-numberSystem-${sys}`] ?? numbers['currencyFormats-numberSystem-latn'];
    const p = `numbers.${sys}`;
    r[`${p}.decimal`] = sym.decimal;
    r[`${p}.group`] = sym.group;
    r[`${p}.minus`] = sym.minusSign;
    r[`${p}.plus`] = sym.plusSign;
    r[`${p}.percent`] = sym.percentSign;
    r[`${p}.time`] = sym.timeSeparator;
    // Marks of amounts where they differ from a number's (de-AT groups amounts with ".", fr-CH writes "12.50 CHF").
    r[`${p}.moneyDecimal`] = sym.currencyDecimal ?? sym.decimal;
    r[`${p}.moneyGroup`] = sym.currencyGroup ?? sym.group;
    r[`${p}.pattern`] = dec.standard;
    r[`${p}.percentPattern`] = pct.standard;
    r[`${p}.money`] = cur.standard;
    r[`${p}.moneyAlpha`] = cur['standard-alphaNextToNumber'] ?? null;
    r[`${p}.moneySpace`] = cur.currencySpacing?.beforeCurrency?.insertBetween ?? '\u00a0';
    for (const [key, value] of Object.entries(dec.short.decimalFormat)) {
      const m = /^1(0*)-count-([a-z]+)$/.exec(key);
      if (m) r[`${p}.compact.${m[1].length}.${m[2]}`] = value;
    }
  }

  for (const code of CURRENCIES) {
    const c = currencies[code] ?? {};
    r[`currencies.${code}.symbol`] = c.symbol ?? code;
    r[`currencies.${code}.name`] = c.displayName ?? null;
    // A currency's own pattern and marks, where the locale has them (EUR in the en-150 family: "€1,250.50").
    if (c.pattern) r[`currencies.${code}.pattern`] = c.pattern;
    if (c.decimal) r[`currencies.${code}.decimal`] = c.decimal;
    if (c.group) r[`currencies.${code}.group`] = c.group;
    for (const cat of CATEGORY_ORDER) {
      if (c[`displayName-count-${cat}`]) r[`currencies.${code}.${cat}`] = c[`displayName-count-${cat}`];
    }
  }

  for (const [unit, key] of Object.entries(UNITS)) {
    for (const width of ['long', 'short', 'narrow']) {
      const u = units[width][key];
      for (const cat of CATEGORY_ORDER) {
        const pattern = u?.[`unitPattern-count-${cat}`];
        if (pattern) r[`units.${unit}.${width}.${cat}`] = pattern;
      }
    }
  }

  r['relative.now'] = fields.second['relative-type-0'];
  for (const [unit, key] of Object.entries(RELATIVE)) {
    const f = fields[key];
    for (const dir of ['future', 'past']) {
      for (const cat of CATEGORY_ORDER) {
        const pattern = f[`relativeTime-type-${dir}`]?.[`relativeTimePattern-count-${cat}`];
        if (pattern) r[`relative.${unit}.${dir}.${cat}`] = pattern;
      }
    }
    if (unit === 'day') {
      // yesterday, today (a calendar day that is today's date), tomorrow
      r[`relative.${unit}.prev`] = f['relative-type--1'];
      r[`relative.${unit}.this`] = f['relative-type-0'];
      r[`relative.${unit}.next`] = f['relative-type-1'];
    }
  }

  for (const [name, type] of Object.entries(LISTS)) {
    const l = lists[`listPattern-type-${type}`];
    r[`lists.${name}.two`] = l['2'];
    r[`lists.${name}.start`] = l.start;
    r[`lists.${name}.middle`] = l.middle;
    r[`lists.${name}.end`] = l.end;
  }

  if (transforms.relative?.['stand-alone'] === 'titlecase-firstword') r['transforms.relative'] = 1;

  for (const region of REGION_CODES) r[`regionNames.${region}`] = territories[region] ?? null;
  const pattern = display.localeDisplayPattern ?? { localePattern: '{0} ({1})' };
  for (const code of APP_CODES) {
    let name = names[code] ?? null;
    if (!name) {
      const t = subtags(code);
      const base = names[t.lang];
      const qualifier = t.script ? scripts[t.script] : t.region ? territories[t.region] : null;
      if (base && qualifier) name = pattern.localePattern.replace('{0}', base).replace('{1}', qualifier);
      else if (base && !t.script && !t.region) name = base;
    }
    r[`languageNames.${code}`] = name;
  }
  const zones = tzn.zone ?? {};
  for (const zone of ZONE_IDS) {
    const node = zone.split('/').reduce((o, k) => (o ? o[k] : undefined), zones);
    const city = node?.exemplarCity ?? null;
    r[`zoneCities.${zone}`] = city && city !== derivedCity(zone) ? city : null;
  }
  extractCache.set(id, r);
  return r;
}

// Which fields are words (names a translator writes: never borrowed, a gap when CLDR lacks them), word patterns
// (CLDR patterns made of words around a number: taken from root when CLDR lacks them, except the relative times, which
// become gaps, see addRelativeGaps), display names (English when CLDR lacks them, DESIGN 2.2), or formats (patterns and symbols:
// taken from formatsFrom when CLDR lacks them).
function kindOf(p) {
  if (/^(months|days|periods)\./.test(p)) return 'word';
  if (p === 'relative.now' || /^relative\.\w+\.(prev|this|next)$/.test(p)) return 'word';
  if (/^(relative|units|lists)\./.test(p)) return 'wordPattern';
  if (/^(regionNames|languageNames|zoneCities)\./.test(p) || /^currencies\.\w+\.(name|zero|one|two|few|many|other)$/.test(p)) return 'name';
  if (p === 'transforms.relative') return 'name';
  return 'format';
}

// ---------- Packs ----------

// The two patterns of a list with "or" that hold the word.
const OR_PATTERNS = ['lists.or.two', 'lists.or.end'];

// Narrow weekdays count as root's English only as a set, when all seven are root's "S M T W T F S": one equal letter
// proves nothing (zu's Sunday is an "S" of its own). A language that does write all seven so is asked too, and its
// translator gives the same letters.
const narrowDays = (p) => /^days\.\w+\.narrow\./.test(p);
const rootNarrowDays = (own, root) => WEEKDAYS.every((d) => own[`days.standalone.narrow.${d}`] === root[`days.standalone.narrow.${d}`]);

// The "or" of a list is a word inside a pattern: one argument-free gap, lists.orWord, makes each pattern that only
// root gives. A pattern of the language's own stays (ps has "{0}, یا {1}" for the end of a list and none for two).
// `patternOf` gives the pattern around the word: a language with CLDR data keeps root's, comma included, which is what
// Intl shows for it (the apps' format-locales tests compare zu); a formatsFrom language has one without the comma.
function addOrGap(record, coverage, gaps, patternOf) {
  const inherited = OR_PATTERNS.filter((p) => coverage[p] === 'root');
  if (!inherited.length) return;
  for (const p of inherited) record[p] = patternOf(p);
  record['lists.orWord'] = 'or';
  gaps.push('lists.orWord');
  coverage['lists.orWord'] = 'format.cldr';
}

// Relative times ("in {0} min.", "{0} days ago") that only root gives ("+{0} min", "-{0} d") are gaps, one for every
// plural category of the language: root has only "other", and a language may need another form for one. The message
// keeps the pattern's {0}, where relative() puts the number. A pattern of the language's own stays, and a category it
// leaves out reads as its own "other".
function addRelativeGaps(categories, own, record, coverage, gaps, english, root) {
  for (const unit of Object.keys(RELATIVE)) {
    for (const dir of ['future', 'past']) {
      const at = `relative.${unit}.${dir}`;
      for (const cat of categories) {
        const p = `${at}.${cat}`;
        const mine = own?.[p] ?? own?.[`${at}.other`];
        if (mine !== undefined && mine !== root[`${at}.other`]) continue;
        record[p] = gapText(p, english);
        gaps.push(p);
        coverage[p] = 'format.cldr';
      }
    }
  }
}

// The English of a gap: the English pack's own text, and for a plural form English lacks its "other".
const gapText = (p, english) => (p === 'lists.orWord' ? 'or' : english[p] ?? english[p.replace(/^(relative\.\w+\.(?:future|past))\.\w+$/, '$1.other')]);

// The fields of an app language: CLDR's own, then (for a language with formatsFrom) the fallbacks of DESIGN 3.
function languageRecord(lang, categories, english, root) {
  const id = cldrIdOf(lang.code);
  if (!lang.formatsFrom && (!id || !hasOwnData(id))) {
    const stub = id ? ': CLDR lists it, but only with root\'s month names ("M01")' : '';
    fail(`${lang.code} has no CLDR data and no formatsFrom (DESIGN 3)${stub}.`);
  }
  const own = id ? extract(id) : null;
  const record = {};
  const coverage = {};
  const gaps = [];
  if (!lang.formatsFrom) {
    Object.assign(record, own);
    const isEnglish = lang.code === 'en';
    const lettersFromRoot = !isEnglish && rootNarrowDays(own, root);
    for (const [p, v] of Object.entries(own)) {
      const kind = kindOf(p);
      if (v === null && kind === 'name' && english[p] !== null && !p.startsWith('zoneCities.')) {
        record[p] = english[p];
        coverage[p] = 'en';
      } else if (narrowDays(p) && lettersFromRoot) {
        record[p] = english[p];
        gaps.push(p);
        coverage[p] = 'format.cldr';
      } else if (OR_PATTERNS.includes(p) && v === root[p] && !isEnglish) {
        coverage[p] = 'root'; // "{0} or {1}": addOrGap below puts the language's word in it
      } else if (
        (kind === 'word' || kind === 'wordPattern') &&
        v === root[p] &&
        v !== null &&
        (kind === 'word' ? /[A-Za-z]{2}/ : /[A-Za-z]/).test(v) &&
        (english[p] !== v || (p.startsWith('relative.') && !isEnglish))
      ) {
        // English words that only root gives ("now", "next month"): a gap, translated like any other message. Names
        // of days and AM and PM that English shares with root stay: languages write them so ("Sat" in ig, "AM" in de),
        // and resolved data cannot tell those from inherited ones. A word pattern stays root's ("{0} h", one letter
        // counts), but for the relative times, which addRelativeGaps makes gaps below.
        if (kind === 'word') {
          record[p] = english[p];
          gaps.push(p);
          coverage[p] = 'format.cldr';
        } else coverage[p] = 'root';
      }
    }
    addOrGap(record, coverage, gaps, (p) => root[p].replace(' or ', ' {w} '));
    if (!isEnglish) addRelativeGaps(categories, own, record, coverage, gaps, english, root);
    return { id, record, coverage, gaps };
  }
  const fromId = cldrIdOf(lang.formatsFrom);
  if (!fromId || !hasOwnData(fromId)) fail(`${lang.code}: formatsFrom ${lang.formatsFrom} has no CLDR data.`);
  const from = extract(fromId);
  // A language with names of its own beside a formatsFrom (ts, nso, tn, st) keeps what names it has: narrow weekdays
  // are judged as a set here too (nso's Monday is an "M" of its own), and its cities keep their spelling.
  const hasNames = !!id && hasOwnData(id);
  const ownLetters = hasNames && !rootNarrowDays(own, root);
  for (const p of Object.keys(english)) {
    const mine = own?.[p] ?? null;
    const lacks = mine === null || (mine === root[p] && !(ownLetters && narrowDays(p)) && !(hasNames && p.startsWith('zoneCities.')));
    if (!lacks) {
      record[p] = mine;
      continue;
    }
    const kind = kindOf(p);
    // A field no source has (a plural form the root lacks) stays out: the reader takes "other".
    if (kind === 'format') {
      record[p] = from[p] !== undefined ? from[p] : root[p];
      if (record[p] !== undefined) coverage[p] = from[p] !== undefined ? lang.formatsFrom : 'root';
    } else if (kind === 'word') {
      record[p] = english[p];
      gaps.push(p);
      coverage[p] = 'format.cldr';
    } else if (kind === 'wordPattern') {
      record[p] = root[p];
      if (record[p] !== undefined) coverage[p] = 'root';
    } else if (p.startsWith('zoneCities.')) {
      record[p] = null;
    } else {
      record[p] = english[p];
      coverage[p] = 'en';
    }
  }
  addOrGap(record, coverage, gaps, () => '{0} {w} {1}');
  addRelativeGaps(categories, own, record, coverage, gaps, english, root);
  for (const key of Object.keys(record)) if (record[key] === undefined) delete record[key];
  return { id, record, coverage, gaps };
}

// South African house rules for English in region ZA (DESIGN 4.1): en-GB date patterns with today's no-break spaces,
// "." as the decimal mark, a no-break space between thousands, and today's units, money and relative words, so a
// person who used Voltrix before keeps today's look byte for byte (golden.json).
const NB = '\u00a0';
const ZA_HOUSE = {
  'dates.short': 'dd/MM/y',
  'dates.medium': `EEE d${NB}MMM`,
  'dates.mediumYear': `EEE d${NB}MMM${NB}y`,
  'dates.long': `EEEE d${NB}MMMM`,
  'dates.longYear': `EEEE d${NB}MMMM${NB}y`,
  'dates.dayMonth': `d${NB}MMMM`,
  'dates.dayMonthShort': `d${NB}MMM`,
  'dates.dayMonthShortYear': `d${NB}MMM${NB}y`,
  'dates.dayMonthYear': `d${NB}MMMM${NB}y`,
  'dates.monthYear': 'MMMM y',
  'dates.monthYearGenitive': 'MMMM y',
  'dates.weekday': 'cccc',
  'dates.weekdayShort': 'ccc',
  'times.h23': 'HH:mm',
  'ranges.h23.h': 'HH:mm–HH:mm',
  'ranges.h23.m': 'HH:mm–HH:mm',
  'months.format.abbr.m9': 'Sep',
  'months.standalone.abbr.m9': 'Sep',
  'numbers.latn.decimal': '.',
  'numbers.latn.group': NB,
  'numbers.latn.moneyDecimal': '.',
  'numbers.latn.moneyGroup': NB,
  'numbers.latn.minus': '-',
  'numbers.latn.money': '¤#,##0.00;¤−#,##0.00',
  'numbers.latn.moneyAlpha': `¤${NB}#,##0.00;¤${NB}−#,##0.00`, // "KSh 1 250", "AED 80" (lib/money.ts:18,20,64)
  'currencies.ZAR.symbol': 'R',
  'currencies.NAD.symbol': 'N$',
  'currencies.BWP.symbol': 'P',
  'currencies.USD.symbol': '$',
  'currencies.GBP.symbol': '£',
  'currencies.EUR.symbol': '€',
  'currencies.AUD.symbol': 'A$',
  'currencies.NZD.symbol': 'NZ$',
  'currencies.CAD.symbol': 'C$',
  'currencies.KES.symbol': 'KSh',
  'currencies.NGN.symbol': '₦',
  'currencies.AED.symbol': 'AED',
  // Today's symbols touch the number, except the two written with a space (lib/money.ts:18,20).
  'currencies.ZAR.space': 0, 'currencies.NAD.space': 0, 'currencies.BWP.space': 0, 'currencies.USD.space': 0,
  'currencies.GBP.space': 0, 'currencies.EUR.space': 0, 'currencies.AUD.space': 0, 'currencies.NZD.space': 0,
  'currencies.CAD.space': 0, 'currencies.KES.space': 3, 'currencies.NGN.space': 0, 'currencies.AED.space': 3,
  'units.kilogram.short.one': `{0}${NB}kg`, 'units.kilogram.short.other': `{0}${NB}kg`,
  'units.pound.short.one': `{0}${NB}lb`, 'units.pound.short.other': `{0}${NB}lb`,
  'units.centimeter.short.one': `{0}${NB}cm`, 'units.centimeter.short.other': `{0}${NB}cm`,
  'units.inch.short.one': `{0}${NB}in`, 'units.inch.short.other': `{0}${NB}in`,
  'units.milliliter.short.one': `{0}${NB}ml`, 'units.milliliter.short.other': `{0}${NB}ml`,
  'units.fluid-ounce.short.one': `{0}${NB}oz`, 'units.fluid-ounce.short.other': `{0}${NB}oz`,
  'units.gram.short.one': `{0}${NB}g`, 'units.gram.short.other': `{0}${NB}g`,
  'units.kilocalorie.short.one': `{0}${NB}kcal`, 'units.kilocalorie.short.other': `{0}${NB}kcal`,
  'units.kilometer.short.one': `{0}${NB}km`, 'units.kilometer.short.other': `{0}${NB}km`,
  'units.mile.short.one': `{0}${NB}mi`, 'units.mile.short.other': `{0}${NB}mi`,
  'units.hour.short.one': `{0}${NB}h`, 'units.hour.short.other': `{0}${NB}h`,
  'units.minute.short.one': `{0}${NB}min`, 'units.minute.short.other': `{0}${NB}min`,
  'units.second.short.one': `{0}${NB}s`, 'units.second.short.other': `{0}${NB}s`,
  'units.liter.short.one': `{0}${NB}L`, 'units.liter.short.other': `{0}${NB}L`, // "2.1 L" (lib/units.ts:100-103)
  'lists.unitShort.two': '{0} {1}',
  'lists.unitShort.start': '{0} {1}',
  'lists.unitShort.middle': '{0} {1}',
  'lists.unitShort.end': '{0} {1}',
  'relative.minute.future.one': 'in {0} min',
  'relative.minute.future.other': 'in {0} min',
  'relative.minute.past.one': '{0} min ago',
  'relative.minute.past.other': '{0} min ago',
  'relative.hour.future.one': 'in {0} h',
  'relative.hour.future.other': 'in {0} h',
};

function computeSpace(record) {
  for (const code of CURRENCIES) {
    const key = `currencies.${code}.space`;
    if (record[key] === undefined) record[key] = symbolFlags(record[`currencies.${code}.symbol`]);
  }
}

// A field a pack leaves out is read from another field (core/format/pack.ts has the same rule): a plural form from
// "other" (a currency's "one" from its name), a stand-alone month from the format month, a format weekday from the stand-alone one, a narrow unit from
// the short one, a numbering system's symbol from latn's, and so on. The generator leaves out every field that reads
// the same that way, and writes null where a field is empty but its fallback is not.
const fallbacks = new Map(); // the same few thousand paths are asked for in every region of every language
function fallbackOf(p) {
  if (!fallbacks.has(p)) fallbacks.set(p, findFallback(p));
  return fallbacks.get(p);
}
function findFallback(p) {
  let m;
  if ((m = /^currencies\.(\w+)\.one$/.exec(p))) return `currencies.${m[1]}.name`;
  if ((m = /^(units\.[\w-]+\.\w+|relative\.\w+\.\w+|currencies\.\w+|numbers\.\w+\.compact\.\d+)\.(zero|one|two|few|many)$/.exec(p))) return `${m[1]}.other`;
  if ((m = /^currencies\.(\w+)\.other$/.exec(p))) return `currencies.${m[1]}.name`;
  if ((m = /^units\.([\w-]+)\.narrow\.other$/.exec(p))) return `units.${m[1]}.short.other`;
  if ((m = /^months\.standalone\.(\w+)\.(m\d+)$/.exec(p))) return `months.format.${m[1]}.${m[2]}`;
  if ((m = /^days\.format\.(\w+)\.(\w+)$/.exec(p))) return `days.standalone.${m[1]}.${m[2]}`;
  if ((m = /^numbers\.(\w+)\.money(Decimal|Group)$/.exec(p))) return `numbers.${m[1]}.${m[2].toLowerCase()}`;
  if ((m = /^numbers\.(\w+)\.(.+)$/.exec(p)) && m[1] !== 'latn' && m[1] !== 'minGroup') return `numbers.latn.${m[2]}`;
  if ((m = /^lists\.(\w+)\.start$/.exec(p))) return `lists.${m[1]}.middle`;
  if ((m = /^lists\.unitNarrow\.(\w+)$/.exec(p))) return `lists.unitShort.${m[1]}`;
  if ((m = /^lists\.unitShort\.(\w+)$/.exec(p))) return `lists.unit.${m[1]}`;
  if ((m = /^ranges\.(h12|h23)\.m$/.exec(p))) return `ranges.${m[1]}.h`;
  if (p === 'dates.monthYearGenitive') return 'dates.monthYear';
  return null;
}

const depthOf = (p) => {
  let d = 0;
  for (let q = fallbackOf(p); q; q = fallbackOf(q)) d++;
  return d;
};

// The value a reader gets for p from a view (a function from path to value, undefined when absent).
function readThrough(get, p) {
  for (let q = p; q; q = fallbackOf(q)) {
    const v = get(q);
    if (v !== undefined) return v;
  }
  return null;
}

// The smallest flat record that reads like `full` over the given layers (nearest first): fields are decided in order
// of fallback depth, so a field's fallback is settled before the field.
function layerFor(full, layers) {
  const out = {};
  const get = (q) => {
    if (q in out) return out[q];
    for (const l of layers) if (q in l) return l[q];
    return undefined;
  };
  const paths = [...new Set([...Object.keys(full), ...layers.flatMap((l) => Object.keys(l))])];
  paths.sort((a, b) => depthOf(a) - depthOf(b) || (a < b ? -1 : a > b ? 1 : 0));
  // A field the full record leaves out reads as its fallback there ("one" as "other"): the layer must read the same,
  // not the nearer layer's own form of it.
  const own = (q) => (q in full ? full[q] : undefined);
  for (const p of paths) {
    const want = p in full ? full[p] ?? null : readThrough(own, p);
    if (readThrough(get, p) !== want) out[p] = want;
  }
  return out;
}

function unflatten(flat) {
  const out = {};
  for (const [p, v] of Object.entries(flat)) {
    if (v === undefined) continue;
    let node = out;
    const parts = splitPath(p);
    for (let i = 0; i < parts.length - 1; i++) node = node[parts[i]] ??= {};
    node[parts[parts.length - 1]] = v;
  }
  return out;
}

// Paths split on dots, except inside a name list: region and language codes are whole keys, and a zone id is keyed by
// its area, then the rest ("zoneCities.America/Argentina/Salta" is zoneCities → America → Argentina/Salta).
function splitPath(p) {
  for (const prefix of ['regionNames.', 'languageNames.']) {
    if (p.startsWith(prefix)) return [prefix.slice(0, -1), p.slice(prefix.length)];
  }
  if (p.startsWith('zoneCities.')) {
    const zone = p.slice('zoneCities.'.length);
    const i = zone.indexOf('/');
    return ['zoneCities', zone.slice(0, i), zone.slice(i + 1)];
  }
  return p.split('.');
}

// Every CLDR regional locale of the pack's language and script, keyed by region.
function regionalLocales(baseId) {
  const base = subtags(baseId);
  const script = scriptOf(baseId);
  const out = new Map();
  for (const id of AVAILABLE) {
    const t = subtags(id);
    if (t.lang !== base.lang || t.variant || id === baseId) continue;
    if (scriptOf(id) !== script) continue;
    let region = t.region;
    if (!region) {
      if (t.script) continue;
      region = likely(id).region; // the language's own default content, for a base like es-419 or pt-PT
    }
    if (!region) continue;
    if (!out.has(region) || t.region) out.set(region, id);
  }
  // The base's own region: its region subtag, or the region of the locale it is the default content of ("en" is
  // en-US, "ar" is ar-001, so ar-EG keeps an overlay).
  out.delete(subtags(baseId).region ?? defaultContentRegion(baseId));
  return out;
}

function defaultContentRegion(id) {
  for (const dc of DEFAULT_CONTENT) {
    if (!dc.startsWith(`${id}-`) || dc.split('-').length !== id.split('-').length + 1) continue;
    const t = subtags(dc);
    if (t.region) return t.region;
    if (t.script && !subtags(id).script) return defaultContentRegion(dc);
  }
  return null;
}

function makePack(lang, categories, english, root, corrections) {
  const { id, record: uncorrected, coverage, gaps } = languageRecord(lang, categories, english, root);
  const problems = correctionProblems(lang.code, corrections, uncorrected, coverage);
  if (problems.length) return { problems };
  const record = corrected(uncorrected, corrections);
  computeSpace(record);
  // Names follow the language, not the region: a region's record takes the pack's names (currency names aside).
  const withNames = (rec) => {
    const out = { ...rec };
    for (const p of Object.keys(record)) {
      if (kindOf(p) === 'name' && (!p.startsWith('currencies.') || out[p] === null || out[p] === undefined)) out[p] = record[p];
    }
    // A gap of the language is one in its regions too: a region that also has only root's English takes the base's
    // field, which the build fills, and no overlay puts the English back over the translation (tn in BW, st in LS).
    // With a formatsFrom the same holds for every field: what the region has only from root, the base has filled.
    const filled = lang.formatsFrom ? Object.keys(record) : gaps.includes('lists.orWord') ? [...gaps, ...OR_PATTERNS] : gaps;
    for (const p of filled) if (rec[p] === root[p]) out[p] = record[p];
    return out;
  };
  const fulls = new Map();
  if (id && hasOwnData(id)) {
    for (const [region, rid] of [...regionalLocales(id)].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const rec = corrected(extract(rid), corrections);
      computeSpace(rec);
      fulls.set(region, withNames(rec));
    }
  }
  if (lang.code === 'en') {
    // Region ZA: CLDR en-ZA, then the house rules (DESIGN 4.1).
    const za = { ...extract('en-ZA'), ...ZA_HOUSE };
    computeSpace(za);
    fulls.set('ZA', withNames(za));
    coverage['overlays.ZA'] = 'house rules (DESIGN 4.1): ' + Object.keys(ZA_HOUSE).join(', ');
  }
  const base = layerFor(record, []);
  // Each region's overlay is written against the base or an earlier region, whichever makes it smallest ("^" names
  // that region); a reader applies the chain from the base up.
  const layers = new Map();
  const chain = (region) => {
    const out = [];
    for (let r = region; r; r = layers.get(r).parent) out.push(layers.get(r).flat);
    return out;
  };
  for (const [region, full] of [...fulls].sort(([a], [b]) => (a < b ? -1 : 1))) {
    let best = { parent: null, flat: layerFor(full, [base]) };
    let bestSize = JSON.stringify(best.flat).length;
    for (const candidate of layers.keys()) {
      const flat = layerFor(full, [...chain(candidate), base]);
      const size = JSON.stringify(flat).length + candidate.length + 8;
      if (size < bestSize) {
        best = { parent: candidate, flat };
        bestSize = size;
      }
    }
    layers.set(region, best);
  }
  const pack = {
    v: 1,
    lang: lang.code,
    cldr: id ?? lang.formatsFrom,
    gaps: gaps.sort(),
    region: regionOf(lang.code),
    ...unflatten(base),
  };
  const systems = new Set([record.digits, record.native, ...Object.keys(record).filter((k) => k.startsWith('numbers.')).map((k) => k.split('.')[1])]);
  for (const full of fulls.values()) {
    systems.add(full.digits);
    systems.add(full.native);
  }
  const ns = supplemental('numberingSystems').numberingSystems;
  const digitChars = {};
  for (const s of [...systems].sort()) if (s && s !== 'latn' && ns[s]?._digits) digitChars[s] = ns[s]._digits;
  if (Object.keys(digitChars).length) pack.digitChars = digitChars;
  if (layers.size) {
    pack.overlays = {};
    const parents = new Set([...layers.values()].map((l) => l.parent));
    for (const [region, { parent, flat }] of layers) {
      // A region that reads like the base needs no overlay.
      if (!parent && !Object.keys(flat).length && !parents.has(region)) continue;
      pack.overlays[region] = { ...(parent ? { '^': parent } : {}), ...unflatten(flat) };
    }
  }
  return { pack: sortPack(pack), coverage, gaps, fields: Object.keys(uncorrected), problems };
}

function sortPack(pack) {
  const order = ['v', 'lang', 'cldr', 'gaps', 'region', 'digits', 'native', 'digitChars'];
  const out = {};
  for (const k of order) if (k in pack) out[k] = pack[k];
  for (const k of Object.keys(pack).sort()) if (!(k in out)) out[k] = pack[k];
  return out;
}

// ---------- Regions and zones ----------

// Country calling codes (ITU-T E.164), which CLDR 48 no longer carries; null where no code is assigned.
const CALLING = {
  AC: '247', AD: '376', AE: '971', AF: '93', AG: '1', AI: '1', AL: '355', AM: '374', AO: '244', AQ: null, AR: '54',
  AS: '1', AT: '43', AU: '61', AW: '297', AX: '358', AZ: '994', BA: '387', BB: '1', BD: '880', BE: '32', BF: '226',
  BG: '359', BH: '973', BI: '257', BJ: '229', BL: '590', BM: '1', BN: '673', BO: '591', BQ: '599', BR: '55', BS: '1',
  BT: '975', BV: null, BW: '267', BY: '375', BZ: '501', CA: '1', CC: '61', CD: '243', CF: '236', CG: '242', CH: '41',
  CI: '225', CK: '682', CL: '56', CM: '237', CN: '86', CO: '57', CP: null, CQ: null, CR: '506', CU: '53', CV: '238',
  CW: '599', CX: '61', CY: '357', CZ: '420', DE: '49', DG: '246', DJ: '253', DK: '45', DM: '1', DO: '1', DZ: '213',
  EA: '34', EC: '593', EE: '372', EG: '20', EH: '212', ER: '291', ES: '34', ET: '251', FI: '358', FJ: '679', FK: '500',
  FM: '691', FO: '298', FR: '33', GA: '241', GB: '44', GD: '1', GE: '995', GF: '594', GG: '44', GH: '233', GI: '350',
  GL: '299', GM: '220', GN: '224', GP: '590', GQ: '240', GR: '30', GS: '500', GT: '502', GU: '1', GW: '245', GY: '592',
  HK: '852', HM: null, HN: '504', HR: '385', HT: '509', HU: '36', IC: '34', ID: '62', IE: '353', IL: '972', IM: '44',
  IN: '91', IO: '246', IQ: '964', IR: '98', IS: '354', IT: '39', JE: '44', JM: '1', JO: '962', JP: '81', KE: '254',
  KG: '996', KH: '855', KI: '686', KM: '269', KN: '1', KP: '850', KR: '82', KW: '965', KY: '1', KZ: '7', LA: '856',
  LB: '961', LC: '1', LI: '423', LK: '94', LR: '231', LS: '266', LT: '370', LU: '352', LV: '371', LY: '218', MA: '212',
  MC: '377', MD: '373', ME: '382', MF: '590', MG: '261', MH: '692', MK: '389', ML: '223', MM: '95', MN: '976', MO: '853',
  MP: '1', MQ: '596', MR: '222', MS: '1', MT: '356', MU: '230', MV: '960', MW: '265', MX: '52', MY: '60', MZ: '258',
  NA: '264', NC: '687', NE: '227', NF: '672', NG: '234', NI: '505', NL: '31', NO: '47', NP: '977', NR: '674', NU: '683',
  NZ: '64', OM: '968', PA: '507', PE: '51', PF: '689', PG: '675', PH: '63', PK: '92', PL: '48', PM: '508', PN: null,
  PR: '1', PS: '970', PT: '351', PW: '680', PY: '595', QA: '974', RE: '262', RO: '40', RS: '381', RU: '7', RW: '250',
  SA: '966', SB: '677', SC: '248', SD: '249', SE: '46', SG: '65', SH: '290', SI: '386', SJ: '47', SK: '421', SL: '232',
  SM: '378', SN: '221', SO: '252', SR: '597', SS: '211', ST: '239', SV: '503', SX: '1', SY: '963', SZ: '268', TA: '290',
  TC: '1', TD: '235', TF: null, TG: '228', TH: '66', TJ: '992', TK: '690', TL: '670', TM: '993', TN: '216', TO: '676',
  TR: '90', TT: '1', TV: '688', TW: '886', TZ: '255', UA: '380', UG: '256', UM: null, US: '1', UY: '598', UZ: '998',
  VA: '39', VC: '1', VE: '58', VG: '1', VI: '1', VN: '84', VU: '678', WF: '681', WS: '685', XK: '383', YE: '967',
  YT: '262', ZA: '27', ZM: '260', ZW: '263',
};

const DAY_NUMBER = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 };

function makeRegions() {
  const week = supplemental('weekData').weekData;
  const time = supplemental('timeData').timeData;
  const measurement = supplemental('measurementData').measurementData.measurementSystem;
  const currency = supplemental('currencyData').currencyData;
  const regions = {};
  for (const code of REGION_CODES) {
    const t = time[code] ?? time['001'];
    const preferred = t._preferred;
    const entry = {
      firstDay: DAY_NUMBER[week.firstDay[code] ?? week.firstDay['001']],
      hourCycle: preferred === 'h' || preferred === 'K' ? 'h12' : 'h23',
    };
    const m = measurement[code];
    if (m && m !== 'metric') entry.measurement = m;
    if (/^[A-Z]{2}$/.test(code)) {
      if (!(code in CALLING)) fail(`no calling code entry for region ${code}; add it to CALLING (null when none is assigned).`);
      entry.calling = CALLING[code];
      const tender = (currency.region[code] ?? [])
        .map((x) => Object.entries(x)[0])
        .filter(([, v]) => !v._to && v._tender !== 'false')
        .sort((a, b) => (a[1]._from < b[1]._from ? 1 : -1));
      entry.currency = tender[0]?.[0] ?? null;
    } else entry.macro = true;
    regions[code] = entry;
  }
  // House rules: South Africa starts weeks on Monday and uses the 24-hour clock (DESIGN 4.1).
  regions.ZA.firstDay = 1;
  regions.ZA.hourCycle = 'h23';
  const digits = {};
  for (const [code, f] of Object.entries(currency.fractions)) if (code !== 'DEFAULT') digits[code] = Number(f._digits);
  for (const code of CURRENCIES) if (digits[code] !== undefined && digits[code] !== 2) fail(`${code} no longer has two digits in CLDR.`);
  return {
    v: 1,
    note: 'Generated by i18n/tools/cldr.mjs from CLDR 48. Per region: firstDay (ISO, 1 is Monday), hourCycle, measurement (when not metric), calling (E.164 country code), currency (current tender); macro regions only for lookups. ZA: Monday and 24-hour by house rule (DESIGN 4.1).',
    regions,
    currencyDigits: { DEFAULT: Number(currency.fractions.DEFAULT._digits), ...Object.fromEntries(Object.entries(digits).sort()) },
  };
}

// IANA names phones and browsers may report for a CLDR zone id (Node canonicalises each to the CLDR id). The aliases
// of zones.json are also core/format/zone-ids.ts, which zoneCity reads; tests/format-core.test.mjs fails when the two
// differ, so a change here updates that table too.
const IANA_NAMES = [
  'Africa/Asmara', 'America/Argentina/Buenos_Aires', 'America/Argentina/Catamarca', 'America/Argentina/Cordoba',
  'America/Argentina/Jujuy', 'America/Argentina/Mendoza', 'America/Atikokan', 'America/Indiana/Indianapolis',
  'America/Kentucky/Louisville', 'America/Nuuk', 'Asia/Ho_Chi_Minh', 'Asia/Kathmandu', 'Asia/Kolkata', 'Asia/Yangon',
  'Atlantic/Faroe', 'Europe/Kyiv', 'Pacific/Chuuk', 'Pacific/Kanton', 'Pacific/Pohnpei', 'Asia/Calcutta',
  'America/Buenos_Aires', 'Asia/Katmandu', 'Asia/Rangoon', 'Asia/Saigon', 'Europe/Kiev', 'Africa/Timbuktu', 'America/Montreal', 'Europe/Belfast', 'Asia/Chongqing', 'Asia/Harbin', 'Australia/ACT',
  'Australia/NSW', 'Australia/Canberra', 'Pacific/Truk', 'Pacific/Ponape', 'America/Godthab', 'Pacific/Enderbury',
];

// Node folds every UTC and GMT name into "UTC", which CLDR's metazone data does not list: these stay by hand.
const UTC_NAMES = {
  UTC: 'Etc/UTC', 'Etc/UCT': 'Etc/UTC', UCT: 'Etc/UTC', 'Etc/Universal': 'Etc/UTC', Universal: 'Etc/UTC',
  'Etc/Zulu': 'Etc/UTC', Zulu: 'Etc/UTC', GMT: 'Etc/GMT', 'Etc/GMT0': 'Etc/GMT', GMT0: 'Etc/GMT', 'Etc/Greenwich': 'Etc/GMT',
  Greenwich: 'Etc/GMT', 'Etc/GMT+0': 'Etc/GMT', 'Etc/GMT-0': 'Etc/GMT',
};

function makeZones() {
  const info = supplemental('metaZones').metaZones.metazoneInfo.timezone;
  const zones = {};
  const jan = Date.UTC(2026, 0, 15, 12);
  const jul = Date.UTC(2026, 6, 15, 12);
  const offset = (zone, at) => {
    const parts = new Intl.DateTimeFormat('en-GB', { timeZone: zone, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(at);
    const get = (t) => Number(parts.find((p) => p.type === t).value);
    return Math.round((Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute')) - at) / 60000);
  };
  for (const zone of ZONE_IDS) {
    const node = zone.split('/').reduce((o, k) => o[k], info);
    const current = node.find((x) => !x.usesMetazone._to)?.usesMetazone._mzone ?? null;
    zones[zone] = { metazone: current, offsets: [offset(zone, jan), offset(zone, jul)] };
  }
  zones['Etc/UTC'] = { metazone: null, offsets: [0, 0] };
  const aliases = {};
  const cldrAliases = supplemental('aliases').metadata.alias.zoneAlias;
  const walk = (o, prefix) => {
    for (const [k, v] of Object.entries(o)) {
      if (v._replacement) aliases[prefix + k] = v._replacement.split(' ')[0];
      else walk(v, `${prefix}${k}/`);
    }
  };
  walk(cldrAliases, '');
  for (const [name, id] of Object.entries(UTC_NAMES)) aliases[name] = id;
  for (const name of IANA_NAMES) {
    if (zones[name]) continue;
    let id;
    try {
      id = new Intl.DateTimeFormat('en', { timeZone: name }).resolvedOptions().timeZone;
    } catch {
      fail(`Node does not know the zone ${name}.`);
    }
    if (!zones[id]) fail(`Node maps ${name} to ${id}, which is not a CLDR zone.`);
    if (id !== name) aliases[name] = id;
  }
  for (const [name, id] of Object.entries(aliases)) {
    if (!zones[id]) {
      if (aliases[id] && zones[aliases[id]]) aliases[name] = aliases[id];
      else delete aliases[name];
    }
  }
  return {
    v: 1,
    note: 'Generated by i18n/tools/cldr.mjs from CLDR 48 metazones; offsets are minutes east of UTC on 2026-01-15T12:00Z and 2026-07-15T12:00Z, from the Node tz data the tool ran with. aliases: names a phone may report, to the CLDR id.',
    tz: process.versions.tz,
    zones: Object.fromEntries(Object.entries(zones).sort(([a], [b]) => (a < b ? -1 : 1))),
    aliases: Object.fromEntries(Object.entries(aliases).sort()),
  };
}

// ---------- Gap catalogue ----------

const GAP_NOTES = {
  months: (p) => `${p.includes('.abbr.') ? 'Short name' : 'Name'} of the month ${p.split('.m')[1]} of 12 (${p.includes('standalone') ? 'on its own, as in a calendar heading' : 'inside a date, as in “9 October”'}).`,
  days: (p) => `${p.includes('.narrow.') ? 'One-letter name' : p.includes('.abbr.') ? 'Short name' : 'Name'} of a weekday (${p.split('.').pop()}), ${p.includes('standalone') ? 'on its own, as in a week strip' : 'inside a date'}.`,
  periods: (p) => `Marks a time ${p.endsWith('am') ? 'before noon' : 'after noon'} on a 12-hour clock, as in “9:00 AM”.`,
  relative: (p) => relativeNote(p) ?? `A time relative to now, on its own: ${p === 'relative.now' ? 'this moment' : p.replace('relative.', '').replace('.', ' ')}.`,
  lists: () => 'The word between the last two choices of a list, as in “kg or lb”.',
};

// The note of a relative-time pattern, or undefined for "now", "today", "yesterday" and "tomorrow".
function relativeNote(p) {
  const m = /^relative\.(minute|hour|day)\.(future|past)\.(\w+)$/.exec(p);
  if (!m) return undefined;
  const [, unit, dir, cat] = m;
  const form = cat === 'other' ? 'The form for every number the language’s other plural forms do not take' : `The form for the numbers the language’s plural form “${cat}” takes`;
  return `A time ${dir === 'future' ? 'from now' : 'before now'} counted in ${unit}s, on its own or inside a sentence. {0} is the number: keep it exactly as {0}. ${form}.`;
}

function gapCatalogue(allGaps, english) {
  const out = {};
  for (const p of [...allGaps].sort()) {
    const text = gapText(p, english);
    if (typeof text !== 'string') fail(`no English for gap ${p}.`);
    const note = GAP_NOTES[p.split('.')[0]](p) + ` CLDR has no data for some languages; this is shown in their ${relativeNote(p) ? 'relative times' : 'dates'}.`;
    out[p] = { text, note, fit: 'row' };
  }
  return out;
}

// ---------- Coverage ----------

function compactCoverage(coverage, fields) {
  // A path's shortest prefix with more than three fields, all of one source, stands for them ("units.*": "root").
  const prefixes = (p) => {
    const parts = splitPath(p);
    return parts.slice(1).map((_, i) => parts.slice(0, i + 1).join('.'));
  };
  const total = new Map();
  for (const p of new Set([...fields, ...Object.keys(coverage)])) for (const x of prefixes(p)) total.set(x, (total.get(x) ?? 0) + 1);
  const fromSource = new Map();
  for (const [p, s] of Object.entries(coverage)) for (const x of prefixes(p)) fromSource.set(`${s} ${x}`, (fromSource.get(`${s} ${x}`) ?? 0) + 1);
  const out = {};
  for (const [p, s] of Object.entries(coverage)) {
    const whole = prefixes(p).find((x) => total.get(x) > 3 && fromSource.get(`${s} ${x}`) === total.get(x));
    (out[s] ??= new Set()).add(whole ? `${whole}.*` : p);
  }
  return Object.fromEntries(Object.entries(out).map(([s, list]) => [s, [...list].sort()]));
}

// ---------- Main ----------

// The English pack's language names are the list O1's translation form offers (en.format.languageNames, the owner
// centre's announcements): a pack without them, or without a name for an app language, would leave that list empty or
// short with no error. What is wrong with them, or null.
export function englishNamesProblem(pack, codes) {
  const names = pack?.languageNames;
  if (!names || typeof names !== 'object' || Array.isArray(names)) return 'the English pack has no languageNames (the owner centre lists languages by them).';
  const missing = codes.filter((code) => typeof names[code] !== 'string' || !names[code].trim());
  return missing.length ? `the English pack's languageNames has no name for ${missing.join(', ')}.` : null;
}

async function build() {
  checkVersions();
  loadIndexes();
  const locales = readLocales();
  APP_CODES = locales.languages.map((l) => l.code);
  const corrections = readCorrections(locales);
  const enTerritories = mainOf('cldr-localenames-full', 'en', 'territories.json').localeDisplayNames.territories;
  REGION_CODES = [
    ...Object.keys(enTerritories).filter((k) => /^[A-Z]{2}$/.test(k) && !NOT_REGIONS.has(k)).sort(),
    '001', '150', '419',
  ];
  const tzInfo = supplemental('metaZones').metaZones.metazoneInfo.timezone;
  ZONE_IDS = [];
  const walk = (o, prefix) => {
    for (const [k, v] of Object.entries(o)) {
      if (Array.isArray(v)) ZONE_IDS.push(prefix + k);
      else walk(v, `${prefix}${k}/`);
    }
  };
  walk(tzInfo, '');
  ZONE_IDS.sort();

  const files = new Map();
  const plurals = await makePlurals(locales);
  files.set('data/plurals.ts', plurals.ts);
  files.set('data/plural-categories.json', `${JSON.stringify(plurals.categories, null, 1)}\n`);

  const english = extract('en');
  const root = extract('und');
  const coverage = {};
  const allGaps = new Set();
  const problems = [];
  for (const lang of locales.languages) {
    const fixes = corrections[lang.code] ?? {};
    const { pack, coverage: cov, gaps, fields, problems: found } = makePack(lang, plurals.categories[lang.code], english, root, fixes);
    problems.push(...found);
    if (found.length) continue;
    if (lang.code === 'en') {
      const problem = englishNamesProblem(pack, APP_CODES);
      if (problem) fail(problem);
    }
    const text = `${JSON.stringify(pack)}\n`;
    const size = Buffer.byteLength(text);
    if (size > PACK_BUDGET) fail(`data/cldr/${lang.code}.json would be ${size} bytes, over the 40 KB budget.`);
    files.set(`data/cldr/${lang.code}.json`, text);
    gaps.forEach((g) => allGaps.add(g));
    const entry = { cldr: pack.cldr };
    if (lang.formatsFrom) entry.formatsFrom = lang.formatsFrom;
    if (lang.pluralFrom) entry.pluralFrom = lang.pluralFrom;
    entry.from = compactCoverage(cov, fields);
    if (Object.keys(fixes).length) entry.from.corrections = Object.keys(fixes).sort(); // each by name, never "months.*"
    coverage[lang.code] = entry;
  }
  if (problems.length) fail(`${problems.length} correction(s) of ${CORRECTIONS_NAME} do not apply:\n  ${problems.join('\n  ')}`);
  files.set('data/regions.json', `${JSON.stringify(makeRegions(), null, 1)}\n`);
  files.set('data/zones.json', `${JSON.stringify(makeZones(), null, 1)}\n`);
  files.set(
    'data/coverage.json',
    `${JSON.stringify({ v: 1, note: 'Generated by i18n/tools/cldr.mjs. Per language, every field not taken from its own CLDR 48 data and where it came from: another locale (formatsFrom), root, en (display names CLDR lacks, DESIGN 2.2), format.cldr (a gap, translated in the catalogue), corrections (a plain fault of CLDR put right in data/cldr/corrections.json, DESIGN 4.2), or house rules.', languages: coverage }, null, 1)}\n`,
  );
  files.set('en/format/cldr.json', `${JSON.stringify(gapCatalogue(allGaps, english), null, 2)}\n`);
  return { files, locales };
}

// Run as a tool; imported (tests), it only exports.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { files, locales } = await build();
  const stale = [];
  for (const [rel, text] of files) {
    const file = path.join(OUT, rel);
    const current = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
    if (current === text) continue;
    if (CHECK) stale.push(rel);
    else {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, text);
    }
  }
  const packDir = path.join(OUT, 'data', 'cldr');
  if (fs.existsSync(packDir)) {
    for (const name of fs.readdirSync(packDir)) {
      if (name === CORRECTIONS_NAME) continue; // written by hand, read above
      if (!files.has(`data/cldr/${name}`)) {
        if (CHECK) stale.push(`data/cldr/${name} (not a language of ${locales.file})`);
        else fs.rmSync(path.join(packDir, name));
      }
    }
  }
  if (CHECK) {
    if (stale.length) {
      console.error(`cldr: ${stale.length} generated file(s) differ from CLDR 48 and its corrections, regenerated in memory:\n  ${stale.join('\n  ')}`);
      console.error('Run `node i18n/tools/cldr.mjs` and commit, or find who edited them by hand.');
      process.exit(1);
    }
    console.log(`cldr: ${files.size} files match CLDR 48 and its corrections (${locales.languages.length} languages from ${locales.file}).`);
  } else {
    console.log(`cldr: wrote ${files.size} files for ${locales.languages.length} languages (from ${locales.file}).`);
  }
}
