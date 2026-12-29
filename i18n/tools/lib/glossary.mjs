// Glossaries (DESIGN 13.2): i18n/glossary/en.json, made at the freeze, and i18n/glossary/<locale>.json per language;
// and each language's style guide, i18n/style/<locale>.md. i18n/README.md gives the formats.
//
//   en.json:       { "terms": { "<id>": { "word", "forms"?, "definition", "shows": [keys], "differs"?: [keys] } },
//                    "names": ["Voltrix", "Voltrix Coach", ...] }
//   <locale>.json: { "terms": { "<id>": { "term", "forms"?, "note"? } }, "same": [words], "quotes"?: "„“" }

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fold } from '../../core/fold.ts';
import { parseJsonStrict } from './util.mjs';

// Names that stay as they are even before en.json exists.
export const BRAND_NAMES = ['Voltrix Coach', 'Voltrix'];

const ID_RE = /^[a-z][a-zA-Z0-9]*$/;

function readStrict(path, file, problems) {
  let parsed;
  try {
    parsed = parseJsonStrict(readFileSync(path, 'utf8'));
  } catch (e) {
    problems.error(file, null, `not valid JSON: ${e.message}`, { code: 'glossary' });
    return null;
  }
  for (const d of parsed.duplicates) problems.error(file, d.path.join(' › '), `key appears twice (line ${d.line})`, { code: 'glossary' });
  return parsed.value;
}

const strings = (v) => Array.isArray(v) && v.every((s) => typeof s === 'string' && s.trim() !== '');

// The English glossary, checked; null when it does not exist. problems: a catalog.mjs Problems.
export function readEnglishGlossary(i18nDir, en, problems) {
  const path = join(i18nDir, 'glossary', 'en.json');
  if (!existsSync(path)) return null;
  const file = 'i18n/glossary/en.json';
  const g = readStrict(path, file, problems);
  if (!g) return null;
  if (typeof g !== 'object' || Array.isArray(g) || !g.terms || typeof g.terms !== 'object' || Array.isArray(g.terms)) {
    problems.error(file, null, 'the English glossary is { "terms": { ... }, "names": [...] }', { code: 'glossary' });
    return null;
  }
  for (const k of Object.keys(g)) if (k !== 'terms' && k !== 'names') problems.error(file, k, `unknown field "${k}"`, { code: 'glossary' });
  if (g.names !== undefined && !strings(g.names)) problems.error(file, 'names', '"names" is a list of names that stay as they are', { code: 'glossary' });
  const terms = new Map();
  for (const [id, t] of Object.entries(g.terms)) {
    const where = `terms.${id}`;
    if (!ID_RE.test(id)) problems.error(file, where, 'a term id is [a-z][a-zA-Z0-9]*', { code: 'glossary' });
    if (!t || typeof t !== 'object' || Array.isArray(t)) {
      problems.error(file, where, 'a term is { "word", "definition", "shows" }', { code: 'glossary' });
      continue;
    }
    for (const k of Object.keys(t)) {
      if (!['word', 'forms', 'definition', 'shows', 'differs'].includes(k)) problems.error(file, where, `unknown field "${k}"`, { code: 'glossary' });
    }
    if (typeof t.word !== 'string' || t.word.trim() === '') problems.error(file, where, '"word" is the English word every catalogue uses', { code: 'glossary' });
    if (t.forms !== undefined && !strings(t.forms)) problems.error(file, where, '"forms" is a list of other English forms', { code: 'glossary' });
    if (typeof t.definition !== 'string' || t.definition.trim() === '') problems.error(file, where, '"definition" is required', { code: 'glossary' });
    if (!strings(t.shows) || t.shows.length === 0) problems.error(file, where, '"shows" lists at least one key where the term shows', { code: 'glossary' });
    else if (en) for (const k of t.shows) if (!en.has(k)) problems.error(file, where, `"shows" names ${k}, which no English message has`, { code: 'glossary' });
    if (t.differs !== undefined) {
      if (!strings(t.differs)) problems.error(file, where, '"differs" is a list of keys', { code: 'glossary' });
      else if (en) for (const k of t.differs) if (!en.has(k)) problems.error(file, where, `"differs" names ${k}, which no English message has`, { code: 'glossary' });
    }
    if (typeof t.word === 'string') terms.set(id, { id, word: t.word, forms: strings(t.forms) ? t.forms : [] });
  }
  return { terms, names: strings(g.names) ? g.names : [] };
}

// A language's glossary, checked against the English one (`--glossary <code>`); null when it does not exist.
export function readGlossary(i18nDir, code, english, problems) {
  const path = join(i18nDir, 'glossary', `${code}.json`);
  const file = `i18n/glossary/${code}.json`;
  if (!existsSync(path)) return null;
  const g = readStrict(path, file, problems);
  if (!g) return null;
  if (typeof g !== 'object' || Array.isArray(g) || !g.terms || typeof g.terms !== 'object' || Array.isArray(g.terms)) {
    problems.error(file, null, 'a glossary is { "terms": { ... }, "same": [...] }', { code: 'glossary' });
    return null;
  }
  for (const k of Object.keys(g)) if (!['terms', 'same', 'quotes'].includes(k)) problems.error(file, k, `unknown field "${k}"`, { code: 'glossary' });
  if (g.same !== undefined && !strings(g.same)) problems.error(file, 'same', '"same" is a list of words that stay as in English', { code: 'glossary' });
  if (g.quotes !== undefined && (typeof g.quotes !== 'string' || [...g.quotes].length !== 2)) {
    problems.error(file, 'quotes', '"quotes" is the opening and the closing quotation mark, two characters', { code: 'glossary' });
  }
  const terms = new Map();
  for (const [id, t] of Object.entries(g.terms)) {
    const where = `terms.${id}`;
    if (english && !english.terms.has(id)) problems.error(file, where, 'no term of i18n/glossary/en.json has this id', { code: 'glossary' });
    if (!t || typeof t !== 'object' || Array.isArray(t)) {
      problems.error(file, where, 'a term is { "term", "forms"?, "note"? }', { code: 'glossary' });
      continue;
    }
    for (const k of Object.keys(t)) if (!['term', 'forms', 'note'].includes(k)) problems.error(file, where, `unknown field "${k}"`, { code: 'glossary' });
    if (typeof t.term !== 'string' || t.term.trim() === '') {
      problems.error(file, where, '"term" is the chosen word', { code: 'glossary' });
      continue;
    }
    if (t.forms !== undefined && !strings(t.forms)) problems.error(file, where, '"forms" is a list of the term\'s forms', { code: 'glossary' });
    if (t.note !== undefined && typeof t.note !== 'string') problems.error(file, where, '"note" is a string', { code: 'glossary' });
    terms.set(id, { id, term: t.term, forms: strings(t.forms) ? t.forms : [] });
  }
  if (english) {
    for (const id of english.terms.keys()) if (!terms.has(id) && !(id in g.terms)) problems.error(file, `terms.${id}`, 'this term of i18n/glossary/en.json has no entry', { code: 'glossary' });
  }
  return { terms, same: strings(g.same) ? g.same : [], quotes: typeof g.quotes === 'string' ? [...g.quotes] : null };
}

// ---------- Style guides (DESIGN 13.2) ----------

// The nine headings of i18n/style/<locale>.md, as `## ` lines in this order and wording (PLAN M5b).
export const STYLE_HEADINGS = [
  'You',
  'Buttons and sentences without a gendered you',
  'A named person as the subject',
  'Names that need an affix, a case ending or a possessive',
  'Month and year in a sentence',
  'Capitals in titles and buttons',
  'Quotation marks and punctuation',
  'Loanwords',
  'Tone',
];

// An opening code fence, also on a list item's own line ("- ```": the item's markers are group 1); a backtick fence has
// no other backtick on its line (```x``` is inline code).
const FENCE_RE = /^(?: {0,3}|([ \t]*(?:(?:[-*+]|\d{1,9}[.)])[ \t]+)+))(`{3,}(?!.*`)|~{3,})/;
// A closing one: nothing else on its line.
const FENCE_END_RE = /^([ \t]*)(`{3,}|~{3,})[ \t]*$/;
// Inline code, a whole comment, or the start of one that goes on after the line.
const CODE_OR_COMMENT_RE = /(?<!`)(`+)(?!`).*?(?<!`)\1(?!`)|<!--.*?(?:-->|$)/g;

// The `## ` sections of a Markdown text: [{ heading, line, body }]. A section ends at the next `# ` or `## ` line;
// deeper headings, code fences and HTML comments are left out of `body`, and a `## ` line inside a fence or a comment
// is no heading. A `<!--` in inline code or in a fence starts no comment.
export function styleSections(text) {
  const out = [];
  let section = null;
  let fence = null;
  let comment = false;
  text.replace(/^\ufeff/, '').split(/\r?\n/).forEach((raw, i) => {
    let line = raw;
    if (comment) {
      const end = line.indexOf('-->');
      if (end < 0) return;
      comment = false;
      line = line.slice(end + 3);
    } else {
      if (fence) {
        // Indented by three spaces at most, counted from where the text of the fence's list item starts.
        const end = FENCE_END_RE.exec(line);
        if (end && end[2].startsWith(fence.mark) && end[1].length <= fence.indent + 3) fence = null;
        return;
      }
      const open = FENCE_RE.exec(line);
      if (open) {
        fence = { mark: open[2], indent: open[1]?.length ?? 0 };
        return;
      }
    }
    line = line.replace(CODE_OR_COMMENT_RE, (m, ticks) => {
      if (ticks) return m;
      if (!m.endsWith('-->')) comment = true;
      return '';
    });
    const h = /^(#{1,6})\s+(.*?)\s*$/.exec(line);
    if (!h) {
      if (section) section.body += `${line}\n`;
    } else if (h[1].length === 2) out.push((section = { heading: h[2], line: i + 1, body: '' }));
    else if (h[1].length === 1) section = null;
  });
  return out;
}

// A language's style guide (`--glossary <code>`): it exists, and carries each of the nine headings once, in order, with
// text under it. Other `## ` sections are allowed.
export function checkStyleGuide(i18nDir, code, problems) {
  const file = `i18n/style/${code}.md`;
  const path = join(i18nDir, 'style', `${code}.md`);
  const error = (key, message) => problems.error(file, key, message, { code: 'style' });
  if (!existsSync(path)) {
    error(null, 'this language has no style guide');
    return;
  }
  const sections = styleSections(readFileSync(path, 'utf8'));
  let last = null;
  for (const heading of STYLE_HEADINGS) {
    const where = `## ${heading}`;
    const found = sections.filter((s) => s.heading === heading);
    if (!found.length) {
      error(where, 'the style guide has no such heading (wording and capitals exactly as here)');
      continue;
    }
    if (found.length > 1) error(where, `the heading appears ${found.length} times (lines ${found.map((s) => s.line).join(', ')})`);
    if (!found.some((s) => /[\p{L}\p{N}]/u.test(s.body))) error(where, `no text under the heading (line ${found[0].line})`);
    if (last && found[0].line < last.line) error(where, `out of order: it comes after "## ${last.heading}"`);
    else last = found[0];
  }
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A no-break space reads as a space: "Sign in" is the same term however its line may break.
const spaced = (s) => s.replace(/\u00a0/g, ' ');

// Whether `text` holds `word` as a whole word (not inside a longer word), ignoring case.
export function hasWord(text, word) {
  return new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escape(spaced(word))}(?![\\p{L}\\p{M}\\p{N}])`, 'iu').test(spaced(text));
}

function commonPrefix(list) {
  if (list.length === 0) return '';
  let p = [...list[0]];
  for (const s of list.slice(1)) {
    const c = [...s];
    let i = 0;
    while (i < p.length && i < c.length && p[i] === c[i]) i++;
    p = p.slice(0, i);
  }
  return p.join('');
}

// What counts as the chosen term in a translation (a stem match, DESIGN 13.3): any of its forms, their common
// prefix when it has three letters or more, and each form of six letters or more without its last two.
export function stems(entry, locale, tables) {
  const forms = [entry.term, ...entry.forms].map((f) => fold(spaced(f), locale, tables));
  const out = new Set(forms);
  const p = commonPrefix(forms);
  if ([...p].length >= 3) out.add(p);
  for (const f of forms) {
    const c = [...f];
    if (c.length >= 6) out.add(c.slice(0, -2).join(''));
  }
  return [...out].filter((s) => s.trim() !== '');
}

// What stands where a kept name was: no letter, digit or space, so the words around it never read as one term.
const KEPT = '\ufffc';

// The text without these phrases, as whole words, case ignored; the longest first ("Voltrix Coach" before "Voltrix").
function without(text, phrases) {
  let s = spaced(text);
  for (const w of [...phrases].sort((a, b) => b.length - a.length)) {
    s = s.replace(new RegExp(`(?<![\\p{L}\\p{M}\\p{N}])${escape(spaced(w))}(?![\\p{L}\\p{M}\\p{N}])`, 'giu'), KEPT);
  }
  return s;
}

const sameWord = (a, b) => spaced(a).toLowerCase() === spaced(b).toLowerCase();

// Whether the phrase is more than one word ("Goblet Squat", "Push-Up").
const compound = (phrase) => (phrase.match(/[\p{L}\p{M}\p{N}]+/gu) || []).length > 1;

// The glossary terms an English text uses whose chosen term the translation lacks. A term inside a kept name does not
// count, in either text: "Health Connect" is not `connect`. Kept names are the English glossary's `names` and the
// language's `same`. A `same` word that is itself the term ("reel"), or stands in a longer one ("doctor's OK"), hides
// nothing: only a longer phrase around the term does.
export function missingTerms(english, translation, enGlossary, glossary, locale, tables) {
  if (!enGlossary || !glossary) return [];
  const out = [];
  const folding = (s) => fold(spaced(s), locale, tables);
  const names = [...BRAND_NAMES, ...(enGlossary.names || [])];
  const same = glossary.same || [];
  const kept = [...new Set([...names, ...same])];
  // In a translation a term is matched by its stem, so a plain loanword of `same` ("squats") still shows the term.
  const keptThere = [...new Set([...names, ...same.filter(compound)].map(folding))];
  const folded = folding(translation);
  for (const [id, t] of enGlossary.terms) {
    const chosen = glossary.terms.get(id);
    if (!chosen) continue;
    const around = (w) => kept.filter((k) => hasWord(k, w) && !sameWord(k, w));
    const used = (w) => hasWord(english, w) && hasWord(without(english, around(w)), w);
    if (![t.word, ...t.forms].some(used)) continue;
    const forms = [chosen.term, ...chosen.forms].map(folding);
    const hiding = (s) => keptThere.filter((k) => k.includes(s) && !forms.includes(k));
    const shown = (s) => folded.includes(s) && without(folded, hiding(s)).includes(s);
    if (stems(chosen, locale, tables).some(shown)) continue;
    out.push({ id, word: t.word, term: chosen.term });
  }
  return out;
}
