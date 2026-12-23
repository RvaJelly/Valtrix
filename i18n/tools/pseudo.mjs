#!/usr/bin/env node
// Pseudo-locales (DESIGN 11), made from English at build time for every app bundle by build.mjs, which imports
// this file. Run alone it prints what a message becomes:
//
//   node i18n/tools/pseudo.mjs --locale en-XA --key coach.settings.title
//   node i18n/tools/pseudo.mjs --locale ar-XB --text "{count, plural, one {# client} other {# clients}}"
//
// en-XA: ASCII letters become accented look-alikes, the message is wrapped in brackets, and it grows to the budget
// its `fit` class allows a translation (filler words after the text), exactly `max` where one is set. Arguments,
// tags and ICU syntax are kept, and English plural rules apply.
//
// ar-XB: direction rtl. Each message starts with RLM; only its literal text parts are wrapped in RLO ... PDF, so they
// read reversed; everything the formatters write (numbers, dates, times, a whole time range, relative times, the
// plural #) is wrapped in LRI ... PDI; arguments are isolated by the renderer (DESIGN 1.7). Plurals get Arabic's six
// categories, each branch the English one prefixed with its category ("[few] 3 clients"); in a message with a `max`, a
// one-letter marker ("[f] 3 clients") and the branch cut so the literal text stays within max, as en-XA's.

const MIN = [22, 18, 0];
const have = process.versions.node.split('.').map(Number);
if (have[0] < MIN[0] || (have[0] === MIN[0] && have[1] < MIN[1])) {
  console.error(`i18n tools need Node ${MIN.join('.')} or newer (found ${process.versions.node}); the repository pins 22.23.4 in .nvmrc.`);
  process.exit(1);
}

const { pseudoTarget, graphemes, text } = await import('./lib/fit.mjs');

export const PSEUDO = ['en-XA', 'ar-XB'];
export const ARABIC_CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'];

const RLM = '‏';
const RLO = '‮';
const PDF = '‬';
const LRI = '⁦';
const PDI = '⁩';

const ACCENTS = {
  a: 'á', b: 'ƀ', c: 'ç', d: 'ð', e: 'é', f: 'ƒ', g: 'ĝ', h: 'ĥ', i: 'î', j: 'ĵ', k: 'ķ', l: 'ļ', m: 'ɱ',
  n: 'ñ', o: 'ö', p: 'þ', q: 'ǫ', r: 'ŕ', s: 'š', t: 'ţ', u: 'û', v: 'ṽ', w: 'ŵ', x: 'ẋ', y: 'ý', z: 'ž',
  A: 'Å', B: 'Ɓ', C: 'Ç', D: 'Ð', E: 'É', F: 'Ƒ', G: 'Ĝ', H: 'Ĥ', I: 'Î', J: 'Ĵ', K: 'Ķ', L: 'Ļ', M: 'Ṁ',
  N: 'Ñ', O: 'Ö', P: 'Þ', Q: 'Ǫ', R: 'Ŕ', S: 'Š', T: 'Ţ', U: 'Û', V: 'Ṽ', W: 'Ŵ', X: 'Ẋ', Y: 'Ý', Z: 'Ž',
};
const FILLER = ' one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty';

export function accent(s) {
  return s.replace(/[A-Za-z]/g, (c) => ACCENTS[c]);
}

function filler(n) {
  let s = '';
  while (s.length < n) s += FILLER;
  return s.slice(0, n);
}

// The literal length of a compiled message in graphemes: strings, the longest branch of each plural or select,
// tag contents; arguments count as nothing.
export function literalLength(c) {
  if (typeof c === 'string') return graphemes(c);
  let n = 0;
  for (const p of c) {
    if (typeof p === 'string') n += graphemes(p);
    else if (p[0] === 4 || p[0] === 5) n += Math.max(0, ...Object.values(p[2]).map(literalLength));
    else if (p[0] === 6) n += literalLength(p[2]);
  }
  return n;
}

function mapStrings(parts, f) {
  return parts.map((p) => {
    if (typeof p === 'string') return f(p);
    if (p[0] === 4 || p[0] === 5) {
      const cases = {};
      for (const k of Object.keys(p[2])) cases[k] = mapStrings(p[2][k], f);
      const q = p.slice();
      q[2] = cases;
      return q;
    }
    if (p[0] === 6) return [6, p[1], mapStrings(p[2], f)];
    return p;
  });
}

function merge(parts) {
  const out = [];
  for (const p of parts) {
    if (typeof p === 'string') {
      if (p === '') continue;
      if (typeof out[out.length - 1] === 'string') out[out.length - 1] += p;
      else out.push(p);
    } else out.push(p);
  }
  return out;
}

// entry: the English catalogue entry ({ fit, max }).
export function enXA(compiled, entry = {}) {
  const len = literalLength(compiled);
  const target = pseudoTarget(len, entry.fit, entry.max);
  if (typeof compiled === 'string') {
    let body = accent(compiled);
    if (entry.max && graphemes(body) + 2 > entry.max) body = text().clip(body, Math.max(0, entry.max - 2));
    const natural = graphemes(body) + 2;
    return '[' + body + filler(Math.max(0, target - natural)) + ']';
  }
  const natural = len + 2;
  return merge(['[', ...mapStrings(compiled, accent), filler(Math.max(0, target - natural)) + ']']);
}

// Each plural branch of ar-XB is marked with its Arabic category: "[many] " in full, or, in a message with a `max`
// (a fixed-width place), one letter, "[m] ", with the branch's text cut so the message's literal text stays within
// max, as en-XA's does: z zero, o one, t two, f few, m many, x other.
const CATEGORY_LETTER = { zero: 'z', one: 'o', two: 't', few: 'f', many: 'm', other: 'x' };
const LETTER_MARK = 4; // "[m] "

// At most n graphemes of literal text: strings cut at a grapheme boundary, each branch of a plural or select to what
// is left, tag contents; arguments kept.
function clipParts(parts, n) {
  const out = [];
  let left = Math.max(0, n);
  for (const p of parts) {
    if (typeof p === 'string') {
      const kept = graphemes(p) > left ? text().clip(p, left) : p;
      left -= graphemes(kept);
      out.push(kept);
    } else if (p[0] === 4 || p[0] === 5) {
      const cases = {};
      for (const k of Object.keys(p[2])) cases[k] = clipParts(p[2][k], left);
      const q = p.slice();
      q[2] = cases;
      left -= Math.max(0, ...Object.values(cases).map(literalLength));
      out.push(q);
    } else if (p[0] === 6) {
      const inner = clipParts(p[2], left);
      left -= literalLength(inner);
      out.push([6, p[1], inner]);
    } else out.push(p);
  }
  return out;
}

// budget: the most literal text `parts` may show (the message's max less what stands around them), or null.
function arParts(parts, budget = null) {
  // What the other parts at this level show, with the markers of their plurals.
  const restOf = (p) =>
    literalLength(parts) - literalLength([p]) + LETTER_MARK * parts.filter((x) => x !== p && Array.isArray(x) && x[0] === 4).length;
  const out = [];
  for (const p of parts) {
    if (typeof p === 'string') {
      if (p !== '') out.push(RLO + p + PDF);
    } else if (p[0] === 1 || p[0] === 2 || p[0] === 3 || p[0] === 7 || p[0] === 8) {
      out.push(LRI, p, PDI);
    } else if (p[0] === 4) {
      const inside = budget === null ? null : budget - restOf(p);
      const cases = {};
      for (const k of Object.keys(p[2])) if (k.startsWith('=')) cases[k] = merge(arParts(p[2][k], inside));
      for (const cat of ARABIC_CATEGORIES) {
        const src = cat === 'one' && p[2].one ? p[2].one : p[2].other;
        if (inside === null) cases[cat] = merge([`[${cat}] `, ...arParts(src)]);
        else {
          const room = inside - LETTER_MARK;
          const branch = literalLength(src) > room ? clipParts(src, room) : src;
          cases[cat] = merge([`[${CATEGORY_LETTER[cat]}] `, ...arParts(branch, room)]);
        }
      }
      const q = p.slice();
      q[2] = cases;
      out.push(q);
    } else if (p[0] === 5) {
      const inside = budget === null ? null : budget - restOf(p);
      const cases = {};
      for (const k of Object.keys(p[2])) cases[k] = merge(arParts(p[2][k], inside));
      out.push([5, p[1], cases]);
    } else if (p[0] === 6) {
      out.push([6, p[1], merge(arParts(p[2], budget === null ? null : budget - restOf(p)))]);
    } else {
      out.push(p);
    }
  }
  return out;
}

// entry: the English catalogue entry ({ max }).
export function arXB(compiled, entry = {}) {
  if (typeof compiled === 'string') return compiled === '' ? RLM : RLM + RLO + compiled + PDF;
  return merge([RLM, ...arParts(compiled, entry.max ? entry.max : null)]);
}

export function pseudo(locale, compiled, entry = {}) {
  if (entry.translate === false) return compiled;
  if (locale === 'en-XA') return enXA(compiled, entry);
  if (locale === 'ar-XB') return arXB(compiled, entry);
  throw new Error(`not a pseudo-locale: ${locale}`);
}

// ---------- Command line ----------

async function main(argv) {
  const { parseArgs, UsageError, I18N_DIR } = await import('./lib/util.mjs');
  let a;
  try {
    a = parseArgs(argv, { options: ['locale', 'text', 'fit', 'max', 'root'], many: ['key'] });
  } catch (e) {
    if (e instanceof UsageError) {
      console.error(e.message);
      return 2;
    }
    throw e;
  }
  if (!PSEUDO.includes(a.locale)) {
    console.error('usage: node i18n/tools/pseudo.mjs --locale en-XA|ar-XB (--key <key> ... | --text <message> [--fit <class>] [--max <n>])');
    return 2;
  }
  const { compileText } = await import('../core/message.ts');
  const show = (c) => JSON.stringify(c).replace(/[‎‏‪-‮⁦-⁩]/g, (m) => `\\u${m.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')}`);
  if (a.text !== undefined) {
    const entry = { fit: a.fit, max: a.max ? Number(a.max) : undefined };
    console.log(show(pseudo(a.locale, compileText(a.text), entry)));
    return 0;
  }
  const { loadAll } = await import('./lib/catalog.mjs');
  const { Compiler } = await import('./lib/compile.mjs');
  const { join } = await import('node:path');
  const i18n = a.root ? join(a.root, 'i18n') : I18N_DIR;
  const { en, tr } = loadAll(i18n);
  const c = new Compiler(en, tr);
  let code = 0;
  for (const key of a.key) {
    const e = en.get(key);
    if (!e) {
      console.error(`${key}: no such key`);
      code = 1;
      continue;
    }
    console.log(`${key}: ${show(pseudo(a.locale, c.compiled('en', key).compiled, e))}`);
  }
  return code;
}

import { pathToFileURL } from 'node:url';
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2));
}
