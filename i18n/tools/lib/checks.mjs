// The catalogue checks behind i18n/tools/check.mjs (DESIGN 1.2 to 1.4, 1.8, 1.9, 4.4, 10.3, 13.3, 14).
//
// Every problem has a code, so reviewers can record why a warning stands (i18n/review/<locale>/*.json) and tests can
// name what they expect. Errors:
//   shape             a catalogue, translation or list file is malformed (DESIGN 1.2)
//   locales           i18n/locales.json is malformed (DESIGN 3)
//   parse, empty      the message does not parse; the translation is empty
//   stale             the translation's hash is not the English text's (--locale)
//   missing           no translation (--locale with --group only: a group's translator leaves none)
//   max               over `max` graphemes
//   args, tags, refs  arguments, tags or references differ from English beyond DESIGN 1.9; a reference that is
//                     unknown, a cycle or names a message with arguments
//   code-bare         a `code` argument is shown as it is (DESIGN 1.7)
//   plural-categories a plural's categories are not exactly the locale's, plus optional =n (DESIGN 1.8)
//   count-dropped     a plural branch drops the count (DESIGN 1.8)
//   select-branch     a select lacks a branch English has (DESIGN 1.9)
//   native-unchecked  `by: "native"` without a returned checking CSV holding that text (DESIGN 13.5)
//   note              (--locale en, and once English is locked) a message with arguments or of three words or fewer
//                     has no note (DESIGN 14)
//   lock              (once English is locked) English changed without an i18n/en-changes.json entry (DESIGN 14)
//   unused            (once English is locked) a key no code uses, in the namespaces of DESIGN 10.3
//   groups, glossary  i18n/groups.json or a glossary is malformed
//   style             (--glossary) a language's style guide is missing, or lacks a heading or the text under one
//   english-changes   a docs/worldwide/english-changes file is not a list of entries in the shape of DESIGN 12.1
// Warnings (DESIGN 13.3; a reviewer clears each one or records why it stands):
//   length, long-word, script, same-as-english, glossary, name-touch, punctuation; on English: digits (an error
//   once English is locked), unused (before the lock), dynamic (a `dynamic` file that does not exist), args (a
//   declared argument the English does not use).

import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { argProblems, describe, literalText } from '../../core/message.ts';
import { APP_NAMESPACES, FITS, Problems, SERVER_NAMESPACES, keysOf, loadAll } from './catalog.mjs';
import { Compiler } from './compile.mjs';
import { readCsvObjects } from './csv.mjs';
import { DEFAULT_FIT, FIT, allLiteral, budget, graphemes, longestLiteral, longestWord, scriptClass, text as textOps, width } from './fit.mjs';
import { BRAND_NAMES, checkStyleGuide, hasWord, missingTerms, readEnglishGlossary, readGlossary } from './glossary.mjs';
import { groupKeys, groupProblems, readGroups } from './groups.mjs';
import { loadPlurals } from './plurals.mjs';
import { missingSelectCases, plurals, showsCount } from './shape.mjs';
import { neededKeys } from './sources.mjs';
import { isDir, listFiles, parseJsonStrict, posix, textHash } from './util.mjs';

// Namespaces whose keys the apps' code names directly (DESIGN 10.3); the others are read by key from data or by
// other programs.
export const USED_NAMESPACES = ['shared', 'coach', 'client', 'language', 'errors.app', 'format.app'];

// Digits allowed in English text (DESIGN 4.4: every other number is an argument).
export const DIGIT_ALLOW = [
  // Wave 4.2 (the conductor, before FZ-lock): fixed numbers of the Terms in the short legal texts, and a version name;
  // the locked check would otherwise stop on them (legal.short.accept.important3, .community.rule1,
  // .subscription.freeUntilPayments, .subscription.trialStart; client.health.page.missing).
  'Android 9',
  'under 18',
  '14-day free trial',
  'When 14 days end',
  'start 14 more',
  'R1,000',
  'past 12 months',
  '12-hour',
  '24-hour',
  '24/7',
  '2FA',
  'MP4', // the video format: coach.programs.video.error.type and the two social.media.format messages
  '0–9',
  '0-9',
  '1:1',
  // The invite page and the store descriptions (DESIGN Appendix C): texts with no arguments, whose numbers
  // store/check.mjs ties to the apps.
  '30 days',
  '18 or older',
  '50 built-in',
  '12 weeks',
  '12 currencies',
];

const SHOWN = new Set(['text', 'number', 'date', 'time', 'relative', 'pound']);
const LOCALE_FIELDS = ['code', 'english', 'own', 'script', 'dir', 'wave', 'polite', 'pseudo', 'formatsFrom', 'pluralFrom', 'fonts'];

export async function checkContext({ i18nDir, root }) {
  const catalog = loadAll(i18nDir);
  const compiler = new Compiler(catalog.en, catalog.tr);
  const plural = await loadPlurals(i18nDir, catalog.locales);
  const lockPath = join(i18nDir, 'en.lock.json');
  const ctx = {
    i18nDir,
    root,
    catalog,
    compiler,
    plural,
    lock: existsSync(lockPath) ? lockPath : null,
    groups: readGroups(i18nDir),
    native: new Map(),
    glossaries: new Map(),
    get tables() {
      return textOps().tables;
    },
  };
  return ctx;
}

// ---------- Small helpers ----------

function localeEntry(ctx, code) {
  return ctx.catalog.locales.find((l) => l.code === code);
}

function scriptRe(script) {
  const sets = { Hans: ['Han'], Hant: ['Han'], Jpan: ['Han', 'Hira', 'Kana'], Kore: ['Hang', 'Han'] };
  const list = sets[script] || [script];
  return new RegExp(`^[${list.map((s) => `\\p{scx=${s}}`).join('')}]$`, 'u');
}

function wordCount(s) {
  return s.trim().split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

function removeWords(text, words) {
  let s = text;
  for (const w of [...words].sort((a, b) => b.length - a.length)) {
    const esc = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    s = s.replace(new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${esc}(?![\\p{L}\\p{M}\\p{N}])`, 'giu'), ' ');
  }
  return s;
}

function englishGlossary(ctx, problems = new Problems()) {
  if (!ctx.glossaries.has('en')) ctx.glossaries.set('en', readEnglishGlossary(ctx.i18nDir, ctx.catalog.en, problems));
  return ctx.glossaries.get('en');
}

function glossaryOf(ctx, code) {
  if (!ctx.glossaries.has(code)) ctx.glossaries.set(code, readGlossary(ctx.i18nDir, code, englishGlossary(ctx), new Problems()));
  return ctx.glossaries.get(code);
}

// The text a returned checking CSV row stands for: the correction when there is one, otherwise the translation the
// checker accepted.
export function returnedText(row) {
  const c = (row.correction || '').trim();
  return c !== '' ? c : row.translation || '';
}

// key -> Set of texts a native speaker approved, from i18n/kits/<locale>/returned-*.csv.
export function nativeTexts(ctx, locale) {
  if (ctx.native.has(locale)) return ctx.native.get(locale);
  const out = new Map();
  const dir = join(ctx.i18nDir, 'kits', locale);
  if (isDir(dir)) {
    for (const name of readdirSync(dir).sort()) {
      if (!/^returned-.*\.csv$/.test(name)) continue;
      let parsed;
      try {
        parsed = readCsvObjects(readFileSync(join(dir, name), 'utf8'));
      } catch {
        continue;
      }
      for (const row of parsed.rows) {
        if (!row.key) continue;
        if (!out.has(row.key)) out.set(row.key, new Set());
        out.get(row.key).add(returnedText(row));
      }
    }
  }
  ctx.native.set(locale, out);
  return out;
}

// ---------- i18n/locales.json ----------

export function checkLocales(ctx, P) {
  const file = 'i18n/locales.json';
  const list = ctx.catalog.locales;
  if (!Array.isArray(list)) {
    P.error(file, null, 'the language list is an array of entries', { code: 'locales' });
    return;
  }
  const codes = new Set();
  for (const l of list) {
    const where = l && l.code ? l.code : null;
    if (!l || typeof l !== 'object') {
      P.error(file, null, 'an entry is an object', { code: 'locales' });
      continue;
    }
    for (const k of Object.keys(l)) if (!LOCALE_FIELDS.includes(k)) P.error(file, where, `unknown field "${k}"`, { code: 'locales' });
    if (typeof l.code !== 'string' || !/^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$/.test(l.code)) P.error(file, where, 'bad "code"', { code: 'locales' });
    else if (codes.has(l.code)) P.error(file, where, 'the code is listed twice', { code: 'locales' });
    else codes.add(l.code);
    for (const f of ['english', 'own']) if (typeof l[f] !== 'string' || l[f].trim() === '') P.error(file, where, `"${f}" is required`, { code: 'locales' });
    if (typeof l.script !== 'string' || !/^[A-Z][a-z]{3}$/.test(l.script)) P.error(file, where, '"script" is an ISO 15924 code', { code: 'locales' });
    if (l.dir !== 'ltr' && l.dir !== 'rtl') P.error(file, where, '"dir" is "ltr" or "rtl"', { code: 'locales' });
    if (![null, 'A', 'B', 'C', 'D'].includes(l.wave)) P.error(file, where, '"wave" is null, "A", "B", "C" or "D"', { code: 'locales' });
    if (typeof l.polite !== 'boolean') P.error(file, where, '"polite" is true or false', { code: 'locales' });
    if (l.pseudo !== undefined && l.pseudo !== true) P.error(file, where, '"pseudo" is true or absent', { code: 'locales' });
    for (const f of ['formatsFrom', 'pluralFrom']) if (l[f] !== undefined && (typeof l[f] !== 'string' || l[f] === '')) P.error(file, where, `"${f}" names a locale`, { code: 'locales' });
  }
  if (!codes.has('en')) P.error(file, null, 'English ("en") is not listed', { code: 'locales' });
}

// ---------- English ----------

export function checkEnglishMessage(ctx, key, P) {
  const e = ctx.catalog.en.get(key);
  const p = ctx.compiler.englishNodes(key);
  if (p.error) {
    P.error(e.file, key, `does not parse: ${p.error.message} (at ${p.error.offset})`, { code: 'parse' });
    return;
  }
  const shape = describe(p.nodes);
  for (const m of argProblems(shape, e.args)) P.error(e.file, key, m, { code: 'args' });
  for (const [name, kind] of Object.entries(e.args || {})) {
    if (typeof kind === 'object') continue; // a code may be declared for translations to select on (DESIGN 1.9)
    if (!shape.args.has(name)) P.warn(e.file, key, `argument "${name}" is declared in "args" but the message does not use it`, { code: 'args' });
  }
  const r = ctx.compiler.compiled('en', key);
  if (r.error) P.error(e.file, key, r.error.message, { code: 'refs' });
  const cats = ctx.plural.categories('en');
  if (cats) for (const m of pluralCategoryProblems(p.nodes, cats, 'en')) P.error(e.file, key, m, { code: 'plural-categories' });
  if (e.max && !r.error) {
    const n = graphemes(longestLiteral(r.compiled));
    if (n > e.max) P.error(e.file, key, `${n} graphemes, over its "max" of ${e.max}`, { code: 'max' });
  }
  if (e.dynamic && ctx.root) {
    const found = ['coach', 'client'].some((app) => existsSync(join(ctx.root, 'apps', app, e.dynamic)));
    if (!found && !existsSync(join(ctx.root, e.dynamic))) P.warn(e.file, key, `"dynamic" names ${e.dynamic}, which neither app has`, { code: 'dynamic' });
  }
}

function pluralCategoryProblems(nodes, cats, locale) {
  const out = [];
  const want = [...cats].sort();
  for (const pl of plurals(nodes)) {
    const have = Object.keys(pl.cases).filter((k) => !k.startsWith('=')).sort();
    if (have.length !== want.length || have.some((c, i) => c !== want[i])) {
      const extra = have.filter((c) => !want.includes(c));
      const lack = want.filter((c) => !have.includes(c));
      out.push(`plural on {${pl.name}} has ${have.join(', ')}; ${locale} needs exactly ${want.join(', ')}${lack.length ? ` (lacks ${lack.join(', ')})` : ''}${extra.length ? ` (${extra.join(', ')} not used in ${locale})` : ''}`);
    }
  }
  return out;
}

// The English checks of DESIGN 13.3 and 14: notes, and digits written into the text.
export function checkEnglishExtra(ctx, key, P, { digitsAsErrors = false } = {}) {
  const e = ctx.catalog.en.get(key);
  if (e.translate === false) return;
  const p = ctx.compiler.englishNodes(key);
  if (p.error) return;
  const shape = describe(p.nodes);
  const hasArgs = shape.args.size > 0 || Object.keys(e.args || {}).length > 0;
  const r = ctx.compiler.compiled('en', key);
  const words = wordCount(allLiteral(r.error ? e.text : r.compiled));
  if ((hasArgs || words <= 3) && !e.note) {
    P.error(e.file, key, `a message ${hasArgs ? 'with arguments' : 'of three words or fewer'} needs a "note" for translators`, { code: 'note' });
  }
  let lit = literalText(p.nodes);
  for (const a of DIGIT_ALLOW) lit = lit.split(a).join(' ');
  const digits = lit.match(/[0-9]+/g);
  if (digits) {
    const m = `digits written into the text (${[...new Set(digits)].join(', ')}): a number in a sentence is an argument (DESIGN 4.4)`;
    if (digitsAsErrors) P.error(e.file, key, m, { code: 'digits' });
    else P.warn(e.file, key, m, { code: 'digits' });
  }
}

// ---------- Translations ----------

// Whether a branch shows the count, for each translated branch against its English branch (DESIGN 1.8).
export function countDrops(enNodes, trNodes, locale, covers) {
  const out = [];
  const enPlurals = new Map();
  for (const p of plurals(enNodes)) if (!enPlurals.has(p.name)) enPlurals.set(p.name, p);
  const enShape = describe(enNodes);
  for (const pl of plurals(trNodes)) {
    const ep = enPlurals.get(pl.name);
    for (const [cat, branch] of Object.entries(pl.cases)) {
      if (cat.startsWith('=')) continue;
      let englishShows;
      if (ep) {
        const eb = ep.cases[cat] || ep.cases.other;
        englishShows = !!eb && showsCount(eb, pl.name);
      } else {
        englishShows = (enShape.args.get(pl.name) || []).some((u) => SHOWN.has(u.kind));
      }
      if (!englishShows || showsCount(branch, pl.name)) continue;
      const n = covers(locale, cat);
      if (n > 1) out.push(`the "${cat}" branch of the plural on {${pl.name}} drops the count, and "${cat}" covers ${n} whole numbers from 0 to 1000 in ${locale}: show # or {${pl.name}}`);
    }
  }
  return out;
}

// Arguments declared `name` with letters straight before or after them (DESIGN 1.9).
export function nameTouches(nodes, kinds = {}) {
  const out = [];
  const walk = (list) => {
    list.forEach((n, i) => {
      if (n.type === 'arg' && kinds[n.name] === 'name') {
        const prev = list[i - 1];
        const next = list[i + 1];
        if (prev && prev.type === 'text' && /[\p{L}\p{M}\p{N}]$/u.test(prev.value)) out.push(`letters touch {${n.name}} before it ("${prev.value.slice(-8)}{${n.name}}"): use a construction that does not need an affix on the name`);
        if (next && next.type === 'text' && /^[\p{L}\p{M}\p{N}]/u.test(next.value)) out.push(`letters touch {${n.name}} after it ("{${n.name}}${next.value.slice(0, 8)}"): use a construction that does not need an affix on the name`);
      }
      if (n.type === 'plural' || n.type === 'select') for (const k of Object.keys(n.cases)) walk(n.cases[k]);
      if (n.type === 'tag') walk(n.children);
    });
  };
  walk(nodes);
  return out;
}

const FINAL_RE = /[.!?…:;。！？：；։۔።؟।॥။፧]$/u;
const CLOSERS_RE = /[\s"'”’»›)\]」』》〉]+$/u;
const QUOTE_RE = /["“”„‟«»‹›「」『』]/gu;

// The end of the text a compiled message shows: its last string (in the `other` branch of a closing plural or
// select); '' when it ends with an argument.
function tail(c) {
  if (typeof c === 'string') return c;
  const last = c[c.length - 1];
  if (last === undefined) return '';
  if (typeof last === 'string') return last;
  if (last[0] === 4 || last[0] === 5) return tail(last[2].other || Object.values(last[2])[0] || '');
  if (last[0] === 6) return tail(last[2]);
  return '';
}

function finalMark(c) {
  const t = tail(c).replace(CLOSERS_RE, '');
  const m = FINAL_RE.exec(t);
  return m ? m[0] : null;
}

// Punctuation against English and the language's glossary (`quotes`) (DESIGN 13.3).
export function punctuationProblems(enText, trText, enC, trC, glossary) {
  const out = [];
  const ef = finalMark(enC);
  const tf = finalMark(trC);
  if (ef && !tf && tail(enC) !== '' && tail(trC) !== '') out.push(`the English ends with "${ef}" and the translation has no final mark`);
  if (!ef && tf && tf !== ':' && tail(enC) !== '') out.push(`the translation ends with "${tf}" and the English has no final mark`);
  if (/^\s/.test(enText) !== /^\s/.test(trText) || /\s$/.test(enText) !== /\s$/.test(trText)) out.push('spaces at the start or end differ from the English');
  // An argument stands as U+FFFC, so the spaces around it count as they will show.
  const enAll = allLiteral(enC, '￼');
  const trAll = allLiteral(trC, '￼');
  if (/\S {2,}\S/.test(trAll) && !/\S {2,}\S/.test(enAll)) out.push('two spaces in a row');
  for (const [o, c] of [['(', ')'], ['[', ']']]) {
    const bal = (s) => s.split(o).length - s.split(c).length;
    if (bal(trAll) !== 0 && bal(enAll) === 0) out.push(`brackets ${o}${c} do not pair up`);
  }
  // A › or ‹ the English holds too is the sign of a path ("Settings › Notifications"), not a quotation mark.
  const quotesIn = (s) => (s.match(QUOTE_RE) || []).filter((q) => !('‹›'.includes(q) && enAll.includes(q)));
  const enQ = quotesIn(enAll);
  const trQ = quotesIn(trAll);
  if (enQ.length > 0 && trQ.length === 0) out.push('the English quotes something and the translation has no quotation marks');
  if (trQ.includes('"') && !enQ.includes('"')) out.push('straight quotation marks (") where the English uses none');
  if (glossary && glossary.quotes) {
    const other = [...new Set(trQ.filter((q) => !glossary.quotes.includes(q)))];
    if (other.length) out.push(`quotation marks ${other.join(' ')}: this language quotes with ${glossary.quotes.join(' … ')}`);
  }
  return out;
}

function sameAsEnglish(enC, trC, glossary, names) {
  const en = allLiteral(enC).replace(/\s+/g, ' ').trim();
  const tr = allLiteral(trC).replace(/\s+/g, ' ').trim();
  if (en !== tr || wordCount(en) < 2) return false;
  const keep = [...(glossary?.same || []), ...names];
  if (keep.some((w) => w.toLowerCase() === en.toLowerCase())) return false;
  const rest = removeWords(en, keep);
  return /[\p{L}]/u.test(rest);
}

// One language's checks on one translated key. full: the DESIGN 13.3 run (--locale), which adds stale, the
// native mark and the warnings. Returns the key's state.
export function checkTranslation(ctx, locale, key, P, { full = false, requireAll = false } = {}) {
  const { en, tr } = ctx.catalog;
  const e = en.get(key);
  if (e.translate === false) return 'english';
  const t = tr.get(locale)?.get(key);
  if (!t) {
    if (requireAll) P.error(`i18n/tr/${locale}/${e.ns}/${e.area}.json`, key, 'not translated', { code: 'missing' });
    return 'missing';
  }
  const file = t.file;
  if (full && t.by === 'native') {
    const ok = nativeTexts(ctx, locale).get(key);
    if (!ok || !ok.has(t.t)) P.error(file, key, `marked "by": "native" but no returned checking CSV in i18n/kits/${locale}/ holds this text; only node i18n/tools/kit.mjs --import sets it`, { code: 'native-unchecked' });
  }
  const src = ctx.compiler.source(locale, key);
  if (src.state === 'stale') {
    if (full) P.error(file, key, `stale: the English changed since this was translated (h ${t.h}, English ${textHash(e.text)})`, { code: 'stale' });
    return 'stale';
  }
  if (src.state === 'broken') {
    for (const pr of src.problems) P.error(file, key, pr.message, { code: pr.code });
    return 'broken';
  }
  const nodes = src.nodes;
  const enNodes = ctx.compiler.englishNodes(key).nodes;
  for (const m of missingSelectCases(enNodes, nodes)) P.error(file, key, m, { code: 'select-branch' });
  const cats = ctx.plural.categories(locale);
  if (cats) for (const m of pluralCategoryProblems(nodes, cats, locale)) P.error(file, key, m, { code: 'plural-categories' });
  for (const m of countDrops(enNodes, nodes, locale, ctx.plural.covers)) P.error(file, key, m, { code: 'count-dropped' });
  const r = ctx.compiler.compiled(locale, key);
  if (r.trError) P.error(file, key, r.trError.message, { code: 'refs' });
  if (r.from !== 'tr') return 'broken';
  if (e.max) {
    const n = graphemes(longestLiteral(r.compiled));
    if (n > e.max) P.error(file, key, `${n} graphemes, over its "max" of ${e.max}`, { code: 'max' });
  }
  if (!full) return 'ok';

  // Warnings.
  const l = localeEntry(ctx, locale);
  const script = l?.script || 'Latn';
  const enC = ctx.compiler.compiled('en', key).compiled;
  const trC = r.compiled;
  const fit = e.fit || DEFAULT_FIT;
  const f = FIT[fit];
  const enLit = longestLiteral(enC);
  const trLit = longestLiteral(trC);
  const b = budget(enLit, fit);
  const w = width(trLit, locale, script);
  if (w > b + 1e-9) {
    P.warn(file, key, `${w.toFixed(1)} width units, over the ${fit} budget of ${b.toFixed(1)} (${f.ratio} times the English, at least ${f.floor})`, { code: 'length' });
  }
  const cls = scriptClass(locale, script);
  if (cls !== 'cjk' && cls !== 'sea') {
    const word = longestWord(trLit);
    const ww = width(word, locale, script);
    if (ww > f.word + 1e-9) P.warn(file, key, `the word "${word}" is ${ww.toFixed(1)} width units, over the ${f.word} a ${fit} word may take`, { code: 'long-word' });
  }
  const glossary = glossaryOf(ctx, locale);
  const names = [...BRAND_NAMES, ...(englishGlossary(ctx)?.names || [])];
  const letters = removeWords(allLiteral(trC), [...names, ...(glossary?.same || [])]);
  const re = scriptRe(script);
  const bad = [...new Set((letters.match(/\p{L}/gu) || []).filter((ch) => !re.test(ch)))];
  if (bad.length) P.warn(file, key, `letters outside the ${script} script: ${bad.slice(0, 12).join(' ')}`, { code: 'script' });
  if (sameAsEnglish(enC, trC, glossary, names)) P.warn(file, key, 'identical to the English; if it stays so on purpose, add its words to "same" in the glossary', { code: 'same-as-english' });
  for (const m of missingTerms(allLiteral(enC), allLiteral(trC), englishGlossary(ctx), glossary, locale, ctx.tables)) {
    P.warn(file, key, `the English uses the glossary term "${m.word}" and the translation lacks "${m.term}"`, { code: 'glossary' });
  }
  for (const m of nameTouches(nodes, e.args || {})) P.warn(file, key, m, { code: 'name-touch' });
  for (const m of punctuationProblems(e.text, t.t, enC, trC, glossary)) P.warn(file, key, m, { code: 'punctuation' });
  return 'ok';
}

// ---------- Lock, changes, unused keys ----------

export function readChanges(ctx, P) {
  const path = join(ctx.i18nDir, 'en-changes.json');
  const file = 'i18n/en-changes.json';
  if (!existsSync(path)) return [];
  let v;
  try {
    v = parseJsonStrict(readFileSync(path, 'utf8')).value;
  } catch (e) {
    P.error(file, null, `not valid JSON: ${e.message}`, { code: 'lock' });
    return [];
  }
  if (!Array.isArray(v)) {
    P.error(file, null, 'a list of { "key", "old", "new", "reason", "date" }', { code: 'lock' });
    return [];
  }
  const hash = (h) => h === null || (typeof h === 'string' && /^[0-9a-f]{8}$/.test(h));
  const out = [];
  v.forEach((c, i) => {
    const where = `entry ${i + 1}`;
    if (!c || typeof c !== 'object' || typeof c.key !== 'string' || !hash(c.old) || !hash(c.new)) {
      P.error(file, where, 'an entry is { "key", "old": hash or null, "new": hash or null, "reason", "date" }', { code: 'lock' });
      return;
    }
    if (typeof c.reason !== 'string' || c.reason.trim() === '') P.error(file, where, '"reason" is required', { code: 'lock' });
    if (typeof c.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(c.date)) P.error(file, where, '"date" is YYYY-MM-DD', { code: 'lock' });
    out.push(c);
  });
  return out;
}

// Every English text must equal its locked hash, or a chain of en-changes.json entries must lead from the locked
// hash (null for a key added after the lock) to the current one (null for a removed key).
export function checkLock(ctx, P) {
  if (!ctx.lock) return;
  let lock;
  try {
    lock = JSON.parse(readFileSync(ctx.lock, 'utf8'));
  } catch (e) {
    P.error('i18n/en.lock.json', null, `not valid JSON: ${e.message}`, { code: 'lock' });
    return;
  }
  const changes = readChanges(ctx, P);
  const { en } = ctx.catalog;
  const keys = new Set([...Object.keys(lock), ...en.keys()]);
  for (const key of [...keys].sort()) {
    let h = Object.prototype.hasOwnProperty.call(lock, key) ? lock[key] : null;
    for (const c of changes) if (c.key === key && c.old === h) h = c.new;
    const e = en.get(key);
    const want = e ? textHash(e.text) : null;
    if (h === want) continue;
    const locked = Object.prototype.hasOwnProperty.call(lock, key) ? lock[key] : null;
    const what = !e ? 'was removed' : locked === null ? 'was added' : 'changed';
    P.error(e ? e.file : 'i18n/en.lock.json', key, `the English ${what} after the lock (locked ${locked ?? 'none'}, now ${want ?? 'none'}) with no entry in i18n/en-changes.json leading there (DESIGN 14)`, { code: 'lock' });
  }
}

// Every catalogue-key-shaped string in the apps' code: t('…'), <T k="…">, constants typed Key (DESIGN 10.3).
export function scanUsedKeys(root) {
  const used = new Set();
  const re = /(['"`])([a-z][a-zA-Z0-9]*(?:\.[a-z][a-zA-Z0-9]*)+)\1/g;
  for (const app of ['coach', 'client']) {
    const base = join(root, 'apps', app, 'src');
    if (!existsSync(base)) continue;
    const go = (dir) => {
      const gi = join(dir, '.gitignore');
      if (existsSync(gi) && readFileSync(gi, 'utf8').trim() === '*') return;
      for (const name of readdirSync(dir, { withFileTypes: true })) {
        if (name.name === 'node_modules' || name.name.startsWith('.')) continue;
        const p = join(dir, name.name);
        if (name.isDirectory()) go(p);
        else if (/\.(tsx?|jsx?|mjs|cjs)$/.test(name.name)) {
          const src = readFileSync(p, 'utf8');
          for (const m of src.matchAll(re)) used.add(m[2]);
        }
      }
    };
    go(base);
  }
  return used;
}

export function unusedKeys(ctx) {
  const { en } = ctx.catalog;
  const used = scanUsedKeys(ctx.root);
  for (const key of en.keys()) {
    const p = ctx.compiler.englishNodes(key);
    if (!p.error) for (const r of describe(p.nodes).refs) used.add(r);
  }
  const out = [];
  for (const [key, e] of en) {
    if (!USED_NAMESPACES.some((n) => key === n || key.startsWith(n + '.'))) continue;
    if (e.dynamic || used.has(key)) continue;
    out.push(key);
  }
  return out;
}

// ---------- Runs ----------

function keyFilter(ctx, group) {
  if (!group) return null;
  const keys = groupKeys(ctx.groups, group, ctx.catalog.en);
  if (!keys) throw new Error(`no group ${group} in i18n/groups.json`);
  return keys;
}

// ---------- The packages' english-changes files (DESIGN 12.1) ----------

export const ENGLISH_CHANGES_DIR = 'docs/worldwide/english-changes';
// `pixels` and `blank` entries change no text (e2e/lib/english.mjs), so their `before` and `after` may be left out.
export const CHANGE_KINDS = ['change', 'pixels', 'assembled', 'blank'];
const TEXTLESS_KINDS = ['pixels', 'blank'];

const typeName = (v) => (v === undefined ? 'missing' : v === null ? 'null' : Array.isArray(v) ? 'a list' : typeof v === 'object' ? 'an object' : `a ${typeof v}`);

// What is wrong with an entry's `before` and `after`: the check provenance.mjs and e2e/lib/english.mjs also make on
// the files they read, since an entry whose text is not a string explains nothing and would pass unread.
export function changeTextProblems(entry) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return [`${typeName(entry)}, not an entry { "app", "screen", "key", "before", "after", "why", "kind" }`];
  const out = [];
  for (const field of ['before', 'after']) {
    const v = entry[field];
    if (typeof v === 'string' || (v === undefined && TEXTLESS_KINDS.includes(entry.kind))) continue;
    out.push(`"${field}" is ${typeName(v)}, not a string`);
  }
  return out;
}

// Everything wrong with one entry's shape.
export function changeEntryProblems(entry) {
  const out = changeTextProblems(entry);
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return out;
  for (const field of ['app', 'screen', 'key', 'why', 'kind']) {
    if (typeof entry[field] !== 'string') out.push(`"${field}" is ${typeName(entry[field])}, not a string`);
  }
  if (typeof entry.kind === 'string' && !CHANGE_KINDS.includes(entry.kind)) out.push(`"kind" is ${JSON.stringify(entry.kind)}, not one of ${CHANGE_KINDS.join(', ')}`);
  if (entry.lines !== undefined && typeof entry.lines !== 'boolean') out.push(`"lines" is ${typeName(entry.lines)}, not true or false`);
  return out;
}

// Every docs/worldwide/english-changes/*.json: a list of entries, each problem named by its file and the entry's
// index in the list (from 0).
export function checkEnglishChanges(root, P) {
  const dir = join(root, ENGLISH_CHANGES_DIR);
  if (!isDir(dir)) return;
  for (const name of readdirSync(dir).filter((n) => n.endsWith('.json')).sort()) {
    const file = `${ENGLISH_CHANGES_DIR}/${name}`;
    let list;
    try {
      list = JSON.parse(readFileSync(join(dir, name), 'utf8'));
    } catch (e) {
      P.error(file, null, `not valid JSON: ${e.message}`, { code: 'english-changes' });
      continue;
    }
    if (!Array.isArray(list)) {
      P.error(file, null, `${typeName(list)}, not a list of entries (DESIGN 12.1)`, { code: 'english-changes' });
      continue;
    }
    list.forEach((entry, i) => {
      const key = typeof entry?.key === 'string' && entry.key ? ` (${entry.key})` : '';
      for (const m of changeEntryProblems(entry)) P.error(file, `[${i}]`, `${m}${key}`, { code: 'english-changes' });
    });
  }
}

// The default run: every catalogue (DESIGN 1.2 to 1.4, 1.8, 1.9), and once English is locked DESIGN 14. The
// packages' english-changes files too.
export function checkAll(ctx, { group = null, locked = !!ctx.lock } = {}) {
  const P = new Problems();
  const only = keyFilter(ctx, group);
  for (const p of ctx.catalog.problems.list) P.list.push({ code: 'shape', ...p });
  checkLocales(ctx, P);
  englishGlossary(ctx, P);
  if (ctx.groups) for (const m of groupProblems(ctx.groups, ctx.catalog.en)) P.error('i18n/groups.json', null, m, { code: 'groups' });
  for (const key of ctx.catalog.en.keys()) {
    if (only && !only.has(key)) continue;
    checkEnglishMessage(ctx, key, P);
    if (locked) checkEnglishExtra(ctx, key, P, { digitsAsErrors: true });
  }
  for (const [locale, map] of ctx.catalog.tr) {
    for (const key of map.keys()) {
      if (only && !only.has(key)) continue;
      checkTranslation(ctx, locale, key, P);
    }
  }
  if (locked) checkLock(ctx, P);
  if (ctx.root && !only) checkEnglishChanges(ctx.root, P);
  if (ctx.root && !only) {
    for (const key of unusedKeys(ctx)) {
      const e = ctx.catalog.en.get(key);
      const m = 'no code uses this key (DESIGN 10.3); remove it, or name the file that builds it in "dynamic"';
      if (locked) P.error(e.file, key, m, { code: 'unused' });
      else P.warn(e.file, key, m, { code: 'unused' });
    }
  }
  return P;
}

// English (--locale en): the default English checks plus notes and digits (DESIGN 13.3, 14).
export function checkEnglish(ctx, { group = null } = {}) {
  const P = new Problems();
  const only = keyFilter(ctx, group);
  for (const p of ctx.catalog.problems.list) if (p.file && (p.file.startsWith('i18n/en/') || p.file === 'i18n/locales.json')) P.list.push({ code: 'shape', ...p });
  checkLocales(ctx, P);
  englishGlossary(ctx, P);
  for (const key of ctx.catalog.en.keys()) {
    if (only && !only.has(key)) continue;
    checkEnglishMessage(ctx, key, P);
    checkEnglishExtra(ctx, key, P, { digitsAsErrors: !!ctx.lock });
  }
  if (ctx.lock) checkLock(ctx, P);
  return P;
}

// Reviewers' recorded reasons for warnings that stand: i18n/review/<locale>/*.json `warnings`.
export function recordedWarnings(i18nDir, locale) {
  const out = new Set();
  const dir = join(i18nDir, 'review', locale);
  for (const path of listFiles(dir, (p) => p.endsWith('.json'))) {
    const r = readReview(path);
    if (r.error) continue;
    for (const w of r.warnings) if (w && typeof w.key === 'string' && typeof w.code === 'string' && typeof w.reason === 'string' && w.reason.trim()) out.add(`${w.key}|${w.code}`);
  }
  return out;
}

// One language (--locale <code>): DESIGN 13.3. Warnings a reviewer recorded a reason for carry `recorded: true`.
export function checkLocale(ctx, locale, { group = null } = {}) {
  const P = new Problems();
  const l = localeEntry(ctx, locale);
  if (!l || l.pseudo || locale === 'en') throw new Error(`"${locale}" is not a language of i18n/locales.json that takes translations`);
  const only = keyFilter(ctx, group);
  for (const p of ctx.catalog.problems.list) {
    if (p.file && (p.file.startsWith('i18n/en/') || p.file === 'i18n/locales.json' || p.file.startsWith(`i18n/tr/${locale}/`) || p.file === `i18n/tr/${locale}`)) P.list.push({ code: 'shape', ...p });
  }
  // English errors stop a language too; English warnings are not the language's to clear.
  const E = new Problems();
  for (const key of ctx.catalog.en.keys()) {
    if (only && !only.has(key)) continue;
    checkEnglishMessage(ctx, key, E);
  }
  P.list.push(...E.errors);
  const counts = { ok: 0, missing: 0, stale: 0, broken: 0 };
  // Of format.cldr.*, a language answers only for the gaps of its own pack.
  const needed = neededKeys(ctx.i18nDir, locale, ctx.catalog.locales);
  for (const key of ctx.catalog.en.keys()) {
    if (only && !only.has(key)) continue;
    if (!needed(key)) continue;
    const s = checkTranslation(ctx, locale, key, P, { full: true, requireAll: !!group });
    if (s in counts) counts[s]++;
  }
  const recorded = recordedWarnings(ctx.i18nDir, locale);
  for (const p of P.list) if (p.level === 'warning' && recorded.has(`${p.key}|${p.code}`)) p.recorded = true;
  P.counts = counts;
  return P;
}

// --glossary <code>: the English glossary, and the language's against it (every term has an entry).
export function checkGlossaryRun(ctx, code) {
  const P = new Problems();
  const en = readEnglishGlossary(ctx.i18nDir, ctx.catalog.en, P);
  if (!en) P.error('i18n/glossary/en.json', null, 'the English glossary does not exist yet (FZ-g writes it)', { code: 'glossary' });
  if (code !== 'en') {
    const l = localeEntry(ctx, code);
    if (!l || l.pseudo) throw new Error(`"${code}" is not a language of i18n/locales.json that takes translations`);
    const g = readGlossary(ctx.i18nDir, code, en, P);
    if (!g) P.error(`i18n/glossary/${code}.json`, null, 'this language has no glossary', { code: 'glossary' });
  }
  return P;
}

// The language's style guide, the other half of --glossary <code> (DESIGN 13.2). English has none.
export function checkStyleRun(ctx, code) {
  const P = new Problems();
  if (code !== 'en') checkStyleGuide(ctx.i18nDir, code, P);
  return P;
}

// ---------- Reviews and status (DESIGN 13.4, 13.6) ----------

// A review file: { "findings": [...], "warnings": [...] }, or a bare list of findings.
export function readReview(path) {
  let v;
  try {
    v = JSON.parse(readFileSync(path, 'utf8'));
  } catch (e) {
    return { error: e.message };
  }
  if (Array.isArray(v)) return { findings: v, warnings: [] };
  if (!v || typeof v !== 'object') return { error: 'a review file is { "findings": [...], "warnings": [...] }' };
  const findings = Array.isArray(v.findings) ? v.findings : [];
  const warnings = Array.isArray(v.warnings) ? v.warnings : [];
  return { findings, warnings };
}

export function isOpen(f) {
  if (!f || typeof f !== 'object') return true;
  if (f.disposition === 'accepted') return false;
  if (f.disposition === 'rejected' && typeof f.reason === 'string' && f.reason.trim() !== '') return false;
  return true;
}

function reviewState(paths) {
  const [main, ...more] = paths;
  if (!existsSync(main)) return 'missing';
  for (const p of [main, ...more]) {
    if (!existsSync(p)) continue;
    const r = readReview(p);
    if (r.error) return 'fail';
    if (r.findings.some((f) => isOpen(f) && f?.severity === 'high')) return 'fail';
  }
  return 'pass';
}

// i18n/status/rtl-phone.json (REL-3): { "items": { "1": "pass" | "fail", ... }, "scripts": { "Mymr": "fail" } }.
export function readPhoneChecks(i18nDir) {
  const path = join(i18nDir, 'status', 'rtl-phone.json');
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch {
    return null;
  }
}

export function phoneOk(phone, locale, l) {
  if (!phone || !phone.items) return false;
  const pass = (n) => phone.items[String(n)] === 'pass';
  if (!pass(11)) return false;
  if (phone.scripts && phone.scripts[l.script] === 'fail') return false;
  if (l.dir === 'rtl') {
    for (let n = 1; n <= 7; n++) if (!pass(n)) return false;
    if (locale.split('-')[0] === 'ur' && !pass(8)) return false;
  }
  return true;
}

export function computeStatus(ctx, locale, { today = new Date().toISOString().slice(0, 10) } = {}) {
  const l = localeEntry(ctx, locale);
  const P = checkLocale(ctx, locale);
  const { en } = ctx.catalog;
  const namespaces = [...new Set([...APP_NAMESPACES.coach, ...APP_NAMESPACES.client, ...SERVER_NAMESPACES])];
  // The bundles' and the server catalogue's keys, and of format.cldr.* the gaps of this language's pack, which fill
  // its format data in those bundles.
  const keys = keysOf(en, namespaces, { exclude: [] }).filter(neededKeys(ctx.i18nDir, locale, ctx.catalog.locales));
  let missing = 0;
  let stale = 0;
  let machine = false;
  const nativeOk = (key) => {
    const s = ctx.compiler.source(locale, key);
    return s.state === 'ok' && s.entry.by === 'native';
  };
  for (const key of keys) {
    const s = ctx.compiler.source(locale, key);
    if (s.state === 'english') continue;
    if (s.state === 'missing') missing++;
    if (s.state === 'stale') stale++;
    if (!(s.state === 'ok' && s.entry.by === 'native')) machine = true;
  }
  const scoped = (prefix) => keys.filter((k) => k.startsWith(prefix) && en.get(k).translate !== false);
  const legal = scoped('legal.short.');
  const health = scoped('content.health.');
  const groups = {};
  for (const g of ctx.groups?.groups || []) groups[g.id] = reviewState([join(ctx.i18nDir, 'review', locale, `${g.id}.json`)]);
  const screens = {};
  for (const app of ['coach', 'client']) {
    screens[app] = reviewState([join(ctx.i18nDir, 'review', locale, `screens-${app}.json`), join(ctx.i18nDir, 'review', locale, `layout-${app}.json`)]);
  }
  const errors = P.errors.length;
  const openWarnings = P.warnings.filter((w) => !w.recorded).length;
  const groupList = Object.values(groups);
  const visible =
    missing === 0 && stale === 0 && errors === 0 && openWarnings === 0 &&
    groupList.length > 0 && groupList.every((s) => s === 'pass') &&
    screens.coach === 'pass' && screens.client === 'pass';
  return {
    locale,
    visible,
    visibleOnPhones: visible && phoneOk(readPhoneChecks(ctx.i18nDir), locale, l),
    legalShort: legal.length > 0 && legal.every(nativeOk) ? 'summary' : 'english',
    healthNative: health.length > 0 && health.every(nativeOk),
    machine,
    missing,
    stale,
    errors,
    openWarnings,
    groups,
    screens,
    checkedAt: today,
  };
}

export { FITS };
