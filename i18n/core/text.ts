// Graphemes, digits and width (DESIGN 4.4, 4.9, 4.11), with no Intl and no String.prototype.normalize: everything
// comes from `text-tables.json`, which tools/lib/text-tables.mjs computes from Node's Unicode data at build time
// (generated/data/ in the apps, _shared/i18n/data/ in the functions).
//
// Graphemes are UAX #29 extended grapheme clusters, rules GB3 to GB13 including GB9c (Indic conjuncts).

import type { TextOps } from './types.ts';

// The tables as JSON. Ranges are flat arrays: [start, end, value, start, end, value, ...] with inclusive ends,
// sorted by start. Maps are [code point, code point or string, ...].
export type TextTables = {
  v: 1;
  unicode: string; // the Unicode version the tables were computed from
  digits: number[]; // the zero of every run of ten Nd digits, sorted
  compat: (number | string)[]; // compatibility form (full width, Arabic presentation forms ...) to its plain form
  base: (number | string)[]; // precomposed letter to its base letters (accents removed)
  marks: number[]; // [start, end, ...]: combining marks that search folding removes
  gcb: number[]; // [start, end, class, ...]: Grapheme_Cluster_Break (classes below); absent means Other
  incb: number[]; // [start, end, class, ...]: Indic_Conjunct_Break (1 Linker, 2 Consonant, 3 Extend)
};

// Grapheme_Cluster_Break classes as stored in the tables.
export const GCB = {
  Other: 0, CR: 1, LF: 2, Control: 3, Extend: 4, ZWJ: 5, RI: 6, Prepend: 7, SpacingMark: 8,
  L: 9, V: 10, T: 11, LV: 12, LVT: 13, ExtPict: 14,
  Hangul: 15, // a precomposed Hangul syllable: LV or LVT, computed from the code point
} as const;
const INCB_LINKER = 1;
const INCB_CONSONANT = 2;
const INCB_EXTEND = 3;

export interface Text extends TextOps {
  plain(text: string): string; // compatibility forms to plain forms, every Nd digit to ASCII
  digits(text: string): string; // every Nd digit to ASCII, nothing else
  base(text: string): string; // precomposed letters to base letters, listed combining marks removed
  graphemes(text: string): string[];
  count(text: string): number; // graphemes
  clip(text: string, n: number, ellipsis?: string): string; // at most n graphemes, cut at a grapheme boundary
  first(text: string): string; // the first grapheme
  tables: TextTables;
}

type Decoded = {
  digits: number[];
  compat: Map<number, string>;
  base: Map<number, string>;
  marks: number[];
  gcb: number[];
  incb: number[];
};

function decodeMap(flat: (number | string)[]): Map<number, string> {
  const m = new Map<number, string>();
  for (let i = 0; i + 1 < flat.length; i += 2) {
    const k = flat[i] as number;
    const v = flat[i + 1];
    m.set(k, typeof v === 'number' ? String.fromCodePoint(v) : v);
  }
  return m;
}

// Binary search in [start, end, value] triples (step 3) or [start, end] pairs (step 2).
function lookup(ranges: number[], step: number, cp: number): number {
  let lo = 0;
  let hi = ranges.length / step - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = ranges[mid * step];
    const e = ranges[mid * step + 1];
    if (cp < s) hi = mid - 1;
    else if (cp > e) lo = mid + 1;
    else return step === 3 ? ranges[mid * step + 2] : 1;
  }
  return 0;
}

function digitOf(starts: number[], cp: number): number {
  let lo = 0;
  let hi = starts.length - 1;
  let best = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (starts[mid] <= cp) {
      best = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  if (best < 0) return -1;
  const d = cp - starts[best];
  return d >= 0 && d <= 9 ? d : -1;
}

const decodedCache: { t: TextTables; d: Decoded }[] = [];

function decode(t: TextTables): Decoded {
  for (const c of decodedCache) if (c.t === t) return c.d;
  const d: Decoded = {
    digits: t.digits.slice().sort((a, b) => a - b),
    compat: decodeMap(t.compat),
    base: decodeMap(t.base),
    marks: t.marks,
    gcb: t.gcb,
    incb: t.incb,
  };
  decodedCache.push({ t, d });
  if (decodedCache.length > 4) decodedCache.shift();
  return d;
}

function mapCodePoints(text: string, f: (cp: number, ch: string) => string): string {
  let out = '';
  for (let i = 0; i < text.length; ) {
    const cp = text.codePointAt(i) as number;
    const ch = cp > 0xffff ? text.slice(i, i + 2) : text.charAt(i);
    out += f(cp, ch);
    i += ch.length;
  }
  return out;
}

export function plainWith(d: Decoded, text: string): string {
  return mapCodePoints(text, (cp, ch) => {
    if (cp >= 0x30 && cp <= 0x39) return ch;
    const n = digitOf(d.digits, cp);
    if (n >= 0) return String.fromCharCode(0x30 + n);
    const c = d.compat.get(cp);
    return c !== undefined ? c : ch;
  });
}

function digitsWith(d: Decoded, text: string): string {
  return mapCodePoints(text, (cp, ch) => {
    if (cp < 0x80) return ch;
    const n = digitOf(d.digits, cp);
    return n >= 0 ? String.fromCharCode(0x30 + n) : ch;
  });
}

function baseWith(d: Decoded, text: string): string {
  return mapCodePoints(text, (cp, ch) => {
    if (cp < 0xc0) return ch;
    if (lookup(d.marks, 2, cp)) return '';
    const b = d.base.get(cp);
    return b !== undefined ? b : ch;
  });
}

// ---------- Graphemes (UAX #29) ----------

function gcbOf(d: Decoded, cp: number): number {
  if (cp === 0x0d) return GCB.CR;
  if (cp === 0x0a) return GCB.LF;
  if (cp < 0x20 || cp === 0x7f) return GCB.Control;
  if (cp < 0x7f) return GCB.Other;
  const c = lookup(d.gcb, 3, cp);
  if (c === GCB.Hangul) return (cp - 0xac00) % 28 === 0 ? GCB.LV : GCB.LVT;
  return c;
}

function graphemesWith(d: Decoded, text: string): string[] {
  const out: string[] = [];
  if (text === '') return out;
  let start = 0;
  let prev = -1; // class of the previous code point
  let ri = 0; // regional indicators in a row before this point
  let emoji = 0; // 0 none; 1 after ExtPict Extend*; 2 after ExtPict Extend* ZWJ
  let conj = 0; // GB9c: 0 none; 1 after a Consonant [Extend Linker]*; 2 the same with at least one Linker
  let i = 0;
  while (i < text.length) {
    const cp = text.codePointAt(i) as number;
    const size = cp > 0xffff ? 2 : 1;
    const cls = gcbOf(d, cp);
    const incb = cp < 0x300 ? 0 : lookup(d.incb, 3, cp);
    if (prev >= 0) {
      let join: boolean;
      if (prev === GCB.CR && cls === GCB.LF) join = true; // GB3
      else if (prev === GCB.CR || prev === GCB.LF || prev === GCB.Control) join = false; // GB4
      else if (cls === GCB.CR || cls === GCB.LF || cls === GCB.Control) join = false; // GB5
      else if (prev === GCB.L && (cls === GCB.L || cls === GCB.V || cls === GCB.LV || cls === GCB.LVT)) join = true; // GB6
      else if ((prev === GCB.LV || prev === GCB.V) && (cls === GCB.V || cls === GCB.T)) join = true; // GB7
      else if ((prev === GCB.LVT || prev === GCB.T) && cls === GCB.T) join = true; // GB8
      else if (cls === GCB.Extend || cls === GCB.ZWJ) join = true; // GB9
      else if (cls === GCB.SpacingMark) join = true; // GB9a
      else if (prev === GCB.Prepend) join = true; // GB9b
      else if (conj === 2 && incb === INCB_CONSONANT) join = true; // GB9c
      else if (emoji === 2 && cls === GCB.ExtPict) join = true; // GB11
      else if (prev === GCB.RI && cls === GCB.RI) join = ri % 2 === 1; // GB12, GB13
      else join = false; // GB999
      if (!join) {
        out.push(text.slice(start, i));
        start = i;
      }
    }
    // State for the rules that look further back.
    ri = cls === GCB.RI ? ri + 1 : 0;
    if (cls === GCB.ExtPict) emoji = 1;
    else if (emoji === 1 && cls === GCB.Extend) emoji = 1;
    else if (emoji === 1 && cls === GCB.ZWJ) emoji = 2;
    else emoji = 0;
    if (incb === INCB_CONSONANT) conj = 1;
    else if (conj > 0 && incb === INCB_LINKER) conj = 2;
    else if (!(conj > 0 && (incb === INCB_EXTEND || cp === 0x200d))) conj = 0; // Extend and ZWJ keep the state
    prev = cls;
    i += size;
  }
  out.push(text.slice(start));
  return out;
}

export function textOps(tables: TextTables): Text {
  const d = decode(tables);
  const graphemes = (text: string) => graphemesWith(d, text);
  return {
    tables,
    plain: (text: string) => plainWith(d, text),
    digits: (text: string) => digitsWith(d, text),
    base: (text: string) => baseWith(d, text),
    graphemes,
    count: (text: string) => graphemes(text).length,
    clip(text: string, n: number, ellipsis = '') {
      const g = graphemes(text);
      if (g.length <= n) return text;
      if (ellipsis === '') return g.slice(0, Math.max(0, n)).join('');
      return g.slice(0, Math.max(0, n - 1)).join('') + ellipsis;
    },
    first(text: string) {
      const g = graphemes(text);
      return g.length > 0 ? g[0] : '';
    },
  };
}
