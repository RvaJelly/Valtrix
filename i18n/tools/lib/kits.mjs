// Native checking kits (DESIGN 13.5): per language an HTML page to read and a CSV to return, with the key, the
// English, the translation, the note and an empty column for corrections; and the import of a returned CSV, the
// only way a translation gets `by: "native"`.
//
//   kit 1, for the South African languages of wave A: the short legal texts (legal.short.*, DESIGN 8.2), the health
//          questions with their answer choices (content.health.*, 7.7) and every message with a `name` argument (1.9)
//   kit 2, for zu, af and xh: the rest of both apps and the server texts
//
// Written to i18n/kits/<locale>/kit-<n>.csv and kit-<n>.html; a returned CSV is committed as
// i18n/kits/<locale>/returned-<YYYY-MM-DD>.csv and applied with `kit.mjs --import <that file>`.

import { existsSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { parse } from '../../core/message.ts';
import { APP_NAMESPACES, SERVER_NAMESPACES, keysOf, translatorNote } from './catalog.mjs';
import { returnedText } from './checks.mjs';
import { readCsvObjects, writeCsv } from './csv.mjs';
import { structuralProblems } from './shape.mjs';
import { catalogText, textHash } from './util.mjs';

export const KIT2_LOCALES = ['zu', 'af', 'xh'];
export const HEADER = ['key', 'english', 'translation', 'note', 'correction'];

export function kitLocales(locales, kit) {
  if (kit === 1) return locales.filter((l) => l.wave === 'A' && !l.pseudo).map((l) => l.code);
  return KIT2_LOCALES.filter((c) => locales.some((l) => l.code === c));
}

function hasName(e) {
  return Object.values(e.args || {}).some((k) => k === 'name');
}

// The keys of a kit, in key order; only messages that are translated at all (not `translate: false`) and that the
// language needs (`needed`, from sources.mjs neededKeys: of format.cldr.*, only its pack's gaps).
export function kitKeys(en, kit, needed = () => true) {
  const translatable = (k) => en.get(k).translate !== false && needed(k);
  const all = keysOf(en, [...new Set([...APP_NAMESPACES.coach, ...APP_NAMESPACES.client, ...SERVER_NAMESPACES])], { exclude: [] }).filter(translatable);
  const one = all.filter((k) => k.startsWith('legal.short.') || k.startsWith('content.health.') || hasName(en.get(k)));
  if (kit === 1) return one;
  const set = new Set(one);
  return all.filter((k) => !set.has(k));
}

// Rows of a kit: the current translation when it is usable, empty otherwise.
export function kitRows(catalog, compiler, locale, kit, needed) {
  const { en } = catalog;
  return kitKeys(en, kit, needed).map((key) => {
    const e = en.get(key);
    const s = compiler.source(locale, key);
    return { key, english: e.text, translation: s.state === 'ok' ? s.entry.t : '', note: translatorNote(e), correction: '' };
  });
}

export function kitCsv(rows) {
  return writeCsv([HEADER, ...rows.map((r) => HEADER.map((h) => r[h]))]);
}

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function kitHtml(rows, { locale, own, english, dir, kit }) {
  const what = kit === 1
    ? 'the short legal texts, the health questions with their answer choices, and every message that names a person'
    : 'the rest of the Voltrix apps and the notifications and emails they send';
  const title = `Voltrix checking kit ${kit}: ${english} (${locale})`;
  const body = [];
  let area = null;
  for (const r of rows) {
    const a = r.key.split('.').slice(0, 2).join('.');
    if (a !== area) {
      area = a;
      body.push(`<tr class="area"><th colspan="5" scope="colgroup">${esc(a)}</th></tr>`);
    }
    body.push(
      `<tr><td class="key">${esc(r.key)}</td><td lang="en" dir="ltr">${esc(r.english)}</td>` +
        `<td lang="${esc(locale)}" dir="${esc(dir)}" class="tr">${r.translation ? esc(r.translation) : '<span class="none">not translated</span>'}</td>` +
        `<td class="note">${esc(r.note)}</td><td class="fix"></td></tr>`,
    );
  }
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
:root { color-scheme: light dark; --bg: #fff; --fg: #1a1a1a; --muted: #5c5c5c; --line: #d9d9d9; --band: #f2f2f2; }
@media (prefers-color-scheme: dark) { :root { --bg: #161616; --fg: #ececec; --muted: #a8a8a8; --line: #3a3a3a; --band: #222; } }
body { margin: 0; padding: 24px 16px; background: var(--bg); color: var(--fg); font: 16px/1.5 system-ui, sans-serif; }
main { max-width: 1200px; margin: 0 auto; }
h1 { font-size: 1.4rem; margin: 0 0 8px; }
p, li { max-width: 70ch; }
.muted { color: var(--muted); }
table { border-collapse: collapse; width: 100%; margin-top: 16px; }
th, td { border: 1px solid var(--line); padding: 8px; text-align: start; vertical-align: top; overflow-wrap: anywhere; }
thead th { background: var(--band); position: sticky; top: 0; }
tr.area th { background: var(--band); font-weight: 600; }
td.key { font: 12px/1.4 ui-monospace, monospace; color: var(--muted); width: 14%; }
td.tr { font-size: 1.05rem; }
td.note { color: var(--muted); font-size: 0.9rem; }
td.fix { min-width: 12rem; }
.none { color: var(--muted); font-style: italic; }
@media print { thead th { position: static; } }
</style>
</head>
<body>
<main>
<h1>${esc(title)}</h1>
<p>This kit holds ${esc(what)}, in ${esc(english)} (<span lang="${esc(locale)}" dir="${esc(dir)}">${esc(own)}</span>): ${rows.length} message${rows.length === 1 ? '' : 's'}.</p>
<ol>
<li>Read each English message and its note, then the translation beside it.</li>
<li>If the translation is right, leave its correction empty. If not, write the whole corrected text in the
<b>correction</b> column of the CSV file that came with this page (kit-${kit}.csv), on the same row.</li>
<li>Keep everything in curly braces as it is, such as <code>{name}</code> or <code>{count, plural, one {…} other {…}}</code>:
the app fills them in. Inside a plural, translate the words in each branch and keep <code>#</code>, which is the number.
Keep tags such as <code>&lt;link&gt;…&lt;/link&gt;</code> around the same words.</li>
<li>Where a message names a person, the person may be a woman or a man: use a wording that does not show it.</li>
<li>Send the CSV back. Only its correction column is read.</li>
</ol>
<table>
<thead><tr><th scope="col">Key</th><th scope="col">English</th><th scope="col">Translation</th><th scope="col">Note</th><th scope="col">Correction</th></tr></thead>
<tbody>
${body.join('\n')}
</tbody>
</table>
</main>
</body>
</html>
`;
}

export function kitPaths(locale, kit) {
  return { csv: `i18n/kits/${locale}/kit-${kit}.csv`, html: `i18n/kits/${locale}/kit-${kit}.html` };
}

// Applies a returned CSV (DESIGN 13.5). Returns { applied, problems, files } and writes through `write(path,
// content)`. Each row whose English still matches and whose text (the correction, or the translation the checker
// left as it was) keeps the English's arguments, tags and references becomes { t, h, by: "native" }.
export function importReturned({ i18nDir, catalog, csvPath, write }) {
  const abs = resolve(csvPath);
  const locale = basename(dirname(abs));
  const problems = [];
  const kitsDir = resolve(i18nDir, 'kits');
  if (dirname(dirname(abs)) !== kitsDir || !/^returned-\d{4}-\d{2}-\d{2}\.csv$/.test(basename(abs))) {
    return { applied: 0, problems: [`a returned kit is imported from i18n/kits/<locale>/returned-<YYYY-MM-DD>.csv, where the native-mark check finds it (DESIGN 13.5); got ${csvPath}`], files: [] };
  }
  const l = catalog.locales.find((x) => x.code === locale);
  if (!l || l.pseudo || locale === 'en') return { applied: 0, problems: [`"${locale}" is not a language that takes translations`], files: [] };
  if (!existsSync(abs)) return { applied: 0, problems: [`${csvPath} does not exist`], files: [] };
  let parsed;
  try {
    parsed = readCsvObjects(readFileSync(abs, 'utf8'));
  } catch (e) {
    return { applied: 0, problems: [`${csvPath}: ${e.message}`], files: [] };
  }
  for (const h of ['key', 'english', 'translation', 'correction']) {
    if (!parsed.header.includes(h)) return { applied: 0, problems: [`${csvPath} has no "${h}" column`], files: [] };
  }
  const { en } = catalog;
  const changes = new Map();
  let applied = 0;
  for (const row of parsed.rows) {
    const key = row.key.trim();
    if (!key) continue;
    const e = en.get(key);
    const at = `row ${row.line} (${key})`;
    if (!e) {
      problems.push(`${at}: no English message has this key`);
      continue;
    }
    if (e.translate === false) {
      problems.push(`${at}: the English is never translated`);
      continue;
    }
    if (row.english !== e.text) {
      problems.push(`${at}: the English changed since the kit was made; not applied`);
      continue;
    }
    const value = returnedText(row);
    if (value.trim() === '') {
      problems.push(`${at}: no translation and no correction`);
      continue;
    }
    let nodes;
    try {
      nodes = parse(value);
    } catch (err) {
      problems.push(`${at}: does not parse: ${err.message}`);
      continue;
    }
    let enNodes;
    try {
      enNodes = parse(e.text);
    } catch {
      problems.push(`${at}: the English does not parse`);
      continue;
    }
    const s = structuralProblems(enNodes, nodes, e.args || {});
    if (s.length) {
      problems.push(`${at}: ${s.map((p) => p.message).join('; ')}`);
      continue;
    }
    const file = `tr/${locale}/${e.ns}/${e.area}.json`;
    if (!changes.has(file)) changes.set(file, {});
    changes.get(file)[e.rel] = { t: value, h: textHash(e.text), by: 'native' };
    applied++;
  }
  const order = new Map();
  for (const e of en.values()) {
    const f = e.file.slice('i18n/en/'.length);
    if (!order.has(f)) order.set(f, []);
    order.get(f).push(e.rel);
  }
  const files = [];
  for (const [file, add] of changes) {
    const path = join(i18nDir, file);
    const current = existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
    const merged = { ...current, ...add };
    const sorted = {};
    for (const k of order.get(file.split('/').slice(2).join('/')) || []) if (k in merged) sorted[k] = merged[k];
    for (const k of Object.keys(merged)) if (!(k in sorted)) sorted[k] = merged[k];
    write(path, catalogText(sorted));
    files.push(`i18n/${file}`);
  }
  return { applied, problems, files, locale };
}
