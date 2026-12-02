// Computes text-tables.json (DESIGN 1.5, 4.4, 4.9, 4.11) from Node's Unicode data, for core/text.ts and core/fold.ts,
// which may use neither Intl nor String.prototype.normalize at run time.
//
// - digits: the zero of every run of ten `Nd` digits (`\p{Nd}`).
// - compat: compatibility forms to their plain forms (NFKC) in the blocks a keyboard or a copy can bring in: the
//   ideographic space, half- and full-width forms, Arabic presentation forms A and B, alphabetic presentation forms
//   (ligatures, Hebrew presentation forms), vertical, small and CJK compatibility forms.
// - base: every precomposed letter whose canonical decomposition (NFD) is a letter plus generic combining
//   diacritics (U+0300 to U+036F and the other blocks of combining diacritical marks), to that letter: é to e,
//   й to и, ǘ to u. Script-specific marks inside letters (Japanese dakuten, Indic nukta, Arabic hamza) are kept.
// - marks: the combining marks search folding drops: the generic combining diacritics, Arabic harakat and the
//   superscript alef, Hebrew points and accents.
// - gcb and incb: Grapheme_Cluster_Break and Indic_Conjunct_Break. JavaScript exposes neither as a property, so
//   each code point's class is read from how Node's own `Intl.Segmenter` (ICU, Unicode `process.versions.unicode`)
//   treats it in a few probe strings; Hangul syllables are one class whose LV or LVT the reader computes.

const DIACRITIC_BLOCKS = [
  [0x0300, 0x036f], [0x1ab0, 0x1aff], [0x1dc0, 0x1dff], [0x20d0, 0x20ff], [0xfe20, 0xfe2f],
];
const SEARCH_MARKS = [
  [0x064b, 0x0652], [0x0670, 0x0670], // Arabic harakat, superscript alef
  [0x0591, 0x05bd], [0x05bf, 0x05bf], [0x05c1, 0x05c2], [0x05c4, 0x05c5], [0x05c7, 0x05c7], // Hebrew
];
const COMPAT_BLOCKS = [
  [0x3000, 0x3000], // ideographic space
  [0xfb00, 0xfb4f], // alphabetic presentation forms
  [0xfb50, 0xfdff], // Arabic presentation forms A
  [0xfe10, 0xfe1f], // vertical forms
  [0xfe30, 0xfe6f], // CJK compatibility forms, small form variants
  [0xfe70, 0xfefe], // Arabic presentation forms B (not the BOM at U+FEFF)
  [0xff01, 0xffee], // half-width and full-width forms
];

export const GCB = {
  Other: 0, CR: 1, LF: 2, Control: 3, Extend: 4, ZWJ: 5, RI: 6, Prepend: 7, SpacingMark: 8,
  L: 9, V: 10, T: 11, LV: 12, LVT: 13, ExtPict: 14, Hangul: 15,
};

const inRanges = (cp, ranges) => ranges.some(([a, b]) => cp >= a && cp <= b);
const isLetter = /^\p{L}$/u;
const isMark = /^\p{M}$/u;
const isNd = /^\p{Nd}$/u;
const isRI = /^\p{Regional_Indicator}$/u;
const isExtPict = /^\p{Extended_Pictographic}$/u;
const isAssigned = /^\p{Assigned}$/u;
const isDefaultIgnorable = /^\p{Default_Ignorable_Code_Point}$/u;

// Code points that are certainly Other with no Indic conjunct role: CJK ideographs, Yi, Tangut and the like,
// private use, and unassigned code points that are not default-ignorable.
function skip(cp) {
  return (
    (cp >= 0x3400 && cp <= 0x4dbf) || (cp >= 0x4e00 && cp <= 0x9fff) || (cp >= 0xa000 && cp <= 0xa48f) ||
    (cp >= 0xe000 && cp <= 0xf8ff) || (cp >= 0x17000 && cp <= 0x18cff) || (cp >= 0x1b000 && cp <= 0x1b2ff) ||
    (cp >= 0x20000 && cp <= 0x3ffff) || (cp >= 0x40000 && cp <= 0xdffff) || cp >= 0xf0000
  );
}

// [start, end, value, ...] for every run of equal non-zero values.
function runs(values) {
  const out = [];
  let start = 0;
  let cur = 0;
  for (let cp = 0; cp <= values.length; cp++) {
    const v = cp < values.length ? values[cp] : 0;
    if (v !== cur) {
      if (cur !== 0) out.push(start, cp - 1, cur);
      start = cp;
      cur = v;
    }
  }
  return out;
}

function pairs(set) {
  const sorted = [...set].sort((a, b) => a - b);
  const out = [];
  for (const cp of sorted) {
    if (out.length && out[out.length - 1] === cp - 1) out[out.length - 1] = cp;
    else out.push(cp, cp);
  }
  return out;
}

export function computeTextTables() {
  const seg = new Intl.Segmenter('und', { granularity: 'grapheme' });
  const count = (s) => {
    let n = 0;
    for (const _ of seg.segment(s)) n++;
    return n;
  };
  const MAX = 0x110000;

  // Digits.
  const digits = [];
  for (let cp = 0; cp < MAX; cp++) {
    if (cp >= 0xd800 && cp <= 0xdfff) continue;
    if (!isNd.test(String.fromCodePoint(cp))) continue;
    digits.push(cp);
    for (let k = 1; k < 10; k++) {
      if (!isNd.test(String.fromCodePoint(cp + k))) throw new Error(`Nd run at U+${cp.toString(16)} is not ten digits`);
    }
    cp += 9;
  }

  // Compatibility forms.
  const compat = [];
  for (const [a, b] of COMPAT_BLOCKS) {
    for (let cp = a; cp <= b; cp++) {
      const ch = String.fromCodePoint(cp);
      if (!isAssigned.test(ch)) continue;
      const n = ch.normalize('NFKC');
      if (n === ch) continue;
      const cps = [...n];
      compat.push(cp, cps.length === 1 ? cps[0].codePointAt(0) : n);
    }
  }

  // Base letters.
  const base = [];
  for (let cp = 0xc0; cp < MAX; cp++) {
    if (cp >= 0xd800 && cp <= 0xdfff) continue;
    if (skip(cp) || (cp >= 0xac00 && cp <= 0xd7a3)) continue;
    const ch = String.fromCodePoint(cp);
    if (!isLetter.test(ch)) continue;
    const nfd = [...ch.normalize('NFD')];
    if (nfd.length < 2) continue;
    if (!isLetter.test(nfd[0])) continue;
    const rest = nfd.slice(1).map((c) => c.codePointAt(0));
    if (!rest.every((m) => inRanges(m, DIACRITIC_BLOCKS))) continue;
    base.push(cp, nfd[0].codePointAt(0));
  }

  // Marks search folding drops.
  const marks = new Set();
  for (const [a, b] of [...DIACRITIC_BLOCKS, ...SEARCH_MARKS]) {
    for (let cp = a; cp <= b; cp++) if (isMark.test(String.fromCodePoint(cp))) marks.add(cp);
  }

  // Grapheme_Cluster_Break and Indic_Conjunct_Break.
  const gcb = new Uint8Array(MAX);
  const incb = new Uint8Array(MAX);
  const EMOJI = '\u{1F600}';
  for (let cp = 0x7f; cp < MAX; cp++) {
    if (cp >= 0xd800 && cp <= 0xdfff) {
      gcb[cp] = GCB.Control;
      continue;
    }
    if (cp >= 0xac00 && cp <= 0xd7a3) {
      gcb[cp] = GCB.Hangul;
      continue;
    }
    if ((cp >= 0x1100 && cp <= 0x115f) || (cp >= 0xa960 && cp <= 0xa97c)) {
      gcb[cp] = GCB.L;
      continue;
    }
    if ((cp >= 0x1160 && cp <= 0x11a7) || (cp >= 0xd7b0 && cp <= 0xd7c6)) {
      gcb[cp] = GCB.V;
      continue;
    }
    if ((cp >= 0x11a8 && cp <= 0x11ff) || (cp >= 0xd7cb && cp <= 0xd7fb)) {
      gcb[cp] = GCB.T;
      continue;
    }
    const ch = String.fromCodePoint(cp);
    if (skip(cp) && !isDefaultIgnorable.test(ch)) continue;
    let cls;
    if (cp === 0x200d) cls = GCB.ZWJ;
    else if (isRI.test(ch)) cls = GCB.RI;
    else if (count(ch + '́') === 2) cls = GCB.Control;
    else if (count('a' + ch) === 1) cls = count(EMOJI + ch + '‍' + EMOJI) === 1 ? GCB.Extend : GCB.SpacingMark;
    else if (count(ch + 'a') === 1) cls = GCB.Prepend;
    else if (isExtPict.test(ch)) cls = GCB.ExtPict;
    else cls = GCB.Other;
    gcb[cp] = cls;
    if (cls === GCB.Other) {
      if (count(ch + '्क') === 1) incb[cp] = 2; // Consonant
    } else if (cls === GCB.Extend || cls === GCB.ZWJ) {
      if (count('क' + ch + 'क') === 1) incb[cp] = 1; // Linker
      else if (count('क्' + ch + 'क') === 1) incb[cp] = 3; // Extend
    }
  }
  for (let cp = 0; cp < 0x7f; cp++) gcb[cp] = cp === 0x0d ? GCB.CR : cp === 0x0a ? GCB.LF : cp < 0x20 ? GCB.Control : 0;

  // The reader computes LV or LVT for the Hangul class; check that rule against the decompositions here.
  for (let cp = 0xac00; cp <= 0xd7a3; cp++) {
    const n = String.fromCodePoint(cp).normalize('NFD').length;
    const lv = (cp - 0xac00) % 28 === 0;
    if ((lv && n !== 2) || (!lv && n !== 3)) throw new Error(`Hangul rule fails at U+${cp.toString(16)}`);
  }

  return {
    v: 1,
    unicode: process.versions.unicode,
    digits,
    compat,
    base,
    marks: pairs(marks),
    gcb: runs(gcb),
    incb: runs(incb),
  };
}
