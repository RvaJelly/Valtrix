// Space budgets (DESIGN 1.2 `fit`, 6.2, 6.4, 11, 13.3).
//
// Width units: graphemes times the script class's width factor (DESIGN 6.4), times 1.2 when the script class keeps
// uppercase (the Uppercase column of DESIGN 6.2: the Chakra Petch styles are drawn in capitals there, which are
// wider). A translation may use `ratio` times the English width and never less than `floor`; one word may be at
// most `word` width units, because long words cannot break.

import { textOps } from '../../core/text.ts';
import { computeTextTables } from './text-tables.mjs';

export const FIT = {
  tab: { ratio: 1.3, floor: 8, word: 10 },
  button: { ratio: 1.6, floor: 10, word: 14 },
  chip: { ratio: 1.5, floor: 10, word: 14 },
  header: { ratio: 1.5, floor: 12, word: 16 },
  row: { ratio: 1.8, floor: 18, word: 22 },
  body: { ratio: 1.4, floor: 0, word: 24 },
  long: { ratio: 1.4, floor: 0, word: 24 },
};
// A message with no `fit` is measured as body text.
export const DEFAULT_FIT = 'body';

// Script classes of DESIGN 6.2 with the width factors of 6.4. Armenian and Georgian have no factor in 6.4 and take
// Cyrillic's.
const CLASSES = {
  latin: { factor: 0.62, upper: true },
  cyrillic: { factor: 0.64, upper: true },
  armenian: { factor: 0.64, upper: true },
  georgian: { factor: 0.64, upper: false },
  arabic: { factor: 0.55, upper: false },
  nastaliq: { factor: 0.6, upper: false },
  hebrew: { factor: 0.58, upper: false },
  ethiopic: { factor: 0.75, upper: false },
  indic: { factor: 0.7, upper: false },
  sea: { factor: 0.7, upper: false },
  cjk: { factor: 1.0, upper: false },
};
const NO_UPPER = new Set(['tr', 'az', 'ga', 'el']);

export function scriptClass(locale, script) {
  const lang = locale.split('-')[0];
  if (lang === 'ur') return 'nastaliq';
  switch (script) {
    case 'Cyrl':
    case 'Grek':
      return 'cyrillic';
    case 'Armn':
      return 'armenian';
    case 'Geor':
      return 'georgian';
    case 'Arab':
      return 'arabic';
    case 'Hebr':
      return 'hebrew';
    case 'Ethi':
      return 'ethiopic';
    case 'Deva': case 'Beng': case 'Guru': case 'Gujr': case 'Taml': case 'Telu': case 'Knda': case 'Mlym': case 'Orya': case 'Sinh':
      return 'indic';
    case 'Thai': case 'Khmr': case 'Mymr':
      return 'sea';
    case 'Hans': case 'Hant': case 'Jpan': case 'Kore':
      return 'cjk';
    default:
      return 'latin';
  }
}

export function widthFactor(locale, script) {
  const c = CLASSES[scriptClass(locale, script)];
  const upper = c.upper && !NO_UPPER.has(locale.split('-')[0]);
  return c.factor * (upper ? 1.2 : 1);
}

let ops = null;
export function text() {
  if (!ops) ops = textOps(computeTextTables());
  return ops;
}

export function graphemes(s) {
  return text().count(s);
}

export function width(s, locale, script) {
  return graphemes(s) * widthFactor(locale, script);
}

// The budget of a message in width units, from its English literal text: the class's ratio and floor (DESIGN
// 13.3). Body and long text, which 13.3 gives no ratio, take what en-XA fills them to (DESIGN 11): 1.4 times the
// English, twice for ten characters or fewer, so a translation within its budget fits wherever en-XA did.
export function budget(englishLiteral, fit) {
  const f = FIT[fit] || FIT[DEFAULT_FIT];
  const w = width(englishLiteral, 'en', 'Latn');
  const short = (fit === 'body' || fit === 'long' || !FIT[fit]) && graphemes(englishLiteral) <= 10;
  return Math.max((short ? Math.max(f.ratio, 2) : f.ratio) * w, f.floor);
}

// en-XA's target length in graphemes for an English literal of `len` graphemes (DESIGN 11): the class's budget, at
// least twice the English for body and long messages of ten characters or fewer, exactly `max` when one is set.
export function pseudoTarget(len, fit, max) {
  if (max) return max;
  const f = FIT[fit] || FIT[DEFAULT_FIT];
  const unit = widthFactor('en', 'Latn');
  let target = Math.max(f.ratio * len, f.floor / unit);
  if ((fit === 'body' || fit === 'long' || !FIT[fit]) && len <= 10) target = Math.max(target, 2 * len);
  return Math.ceil(target - 1e-9);
}

// The longest text a compiled message can show, arguments left out: its strings, the longest branch of each plural
// or select, tag contents. What the length, word and `max` checks measure (DESIGN 13.3).
export function longestLiteral(c) {
  if (typeof c === 'string') return c;
  let s = '';
  for (const p of c) {
    if (typeof p === 'string') s += p;
    else if (p[0] === 4 || p[0] === 5) {
      let best = '';
      for (const b of Object.values(p[2])) {
        const t = longestLiteral(b);
        if (graphemes(t) > graphemes(best)) best = t;
      }
      s += best;
    } else if (p[0] === 6) s += longestLiteral(p[2]);
  }
  return s;
}

// Every branch's text of a compiled message, an argument as `arg` (a space by default): for checks that read every
// letter (script letters, same-as-English, punctuation).
export function allLiteral(c, arg = ' ') {
  if (typeof c === 'string') return c;
  let s = '';
  for (const p of c) {
    if (typeof p === 'string') s += p;
    else if (p[0] === 4 || p[0] === 5) s += Object.values(p[2]).map((b) => allLiteral(b, arg)).join(' ');
    else if (p[0] === 6) s += allLiteral(p[2], arg);
    else s += arg;
  }
  return s;
}

export function longestWord(s) {
  let best = '';
  for (const w of s.split(/[\s  ​/—–-]+/)) if (graphemes(w) > graphemes(best)) best = w;
  return best;
}
