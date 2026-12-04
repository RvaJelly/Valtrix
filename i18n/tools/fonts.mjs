#!/usr/bin/env node
// Scripts and fonts (docs/worldwide/DESIGN.md 6.2 and 6.3): which font draws each language's headings and body text.
//
//   node i18n/tools/fonts.mjs                 the coverage table: per language its script class, the fonts its headings
//                                             and body take, and the letters a chosen font lacks (after
//                                             `npm ci --prefix i18n`)
//   node i18n/tools/fonts.mjs --write         writes the `fonts` field of every language in i18n/locales.json
//   node i18n/tools/fonts.mjs --check         fails when that field differs from what the fonts and CLDR say, when the
//                                             apps' theme.ts decides a language's type otherwise, when a font file of
//                                             assets/fonts or public/fonts is not in SOURCES.md with its hash, or when
//                                             the two apps' fonts differ
//   node i18n/tools/fonts.mjs --budget        Noto Kufi Arabic 600 and 700 under 1 MB together, Noto Nastaliq Urdu 400
//                                             and 700 under 1.5 MB (DESIGN 6.3: else only the lighter weight ships)
//   node i18n/tools/fonts.mjs --cmap <file>   the characters a font file maps, as ranges
//   --root <dir> reads another repository tree (the tests use it).
//
// What it reads. Each font's character map, with the small reader below (TrueType and OpenType, collections, WOFF and
// WOFF2; no package): on phones the TTFs in apps/coach/assets/fonts, on the web the WOFF2 files that
// apps/coach/public/index.html declares, each limited to its @font-face unicode-range, since a browser takes a glyph
// from a file only for the characters of its range. A family covers a character when every weight the app uses has
// it, or has every character of its canonical decomposition (the text shaper draws a precomposed letter from its base
// and marks when the font lacks it), on phones and on the web. The letters a language needs are CLDR 48's main
// exemplar characters (cldr-misc-full), in both cases where the script has case: headings are uppercase.
//
// What it decides (DESIGN 6.2). The script class comes from the language's script (and Urdu's Nastaliq style). Latin
// headings take Chakra Petch when it covers the language, else Inter SemiBold (unless Inter lacks at least as much);
// Arabic headings take Noto Kufi Arabic and Urdu takes Noto Nastaliq Urdu when they cover the language, else the
// system font; Latin, Cyrillic and Greek bodies take Inter; every other class draws in the system font. The result is
// the `fonts` field: { "class", "heading", "body" } and, where a chosen font lacks letters, "lacks": { family: the
// letters, space-separated } (the key "<family> on phones" or "<family> on the web" when only one of them lacks
// them, or they lack different letters). The apps read the same decisions from constants/theme.ts (scriptInfo), which --check
// and i18n/tests/fonts-app.test.mjs hold to this field.

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import zlib from 'node:zlib';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO = path.resolve(HERE, '..', '..');
export const CLDR_VERSION = '48.0.0';
export const APPS = ['coach', 'client'];

// ---------------------------------------------------------------------------------------------------------------
// The font reader
// ---------------------------------------------------------------------------------------------------------------

// WOFF2's known table tags, by their index in a table directory entry's flags (WOFF2 specification, 5.1).
const WOFF2_TAGS = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ',
  'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS',
  'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc',
  'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop',
  'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill',
];

export class FontError extends Error {}

function need(buffer, end, what) {
  if (end > buffer.length) throw new FontError(`the font is cut short (${what})`);
}

// The tables of an SFNT font (TrueType or OpenType) starting at `start`, as { tag: Buffer }.
function sfntTables(buffer, start = 0) {
  need(buffer, start + 12, 'offset table');
  const count = buffer.readUInt16BE(start + 4);
  need(buffer, start + 12 + count * 16, 'table directory');
  const tables = {};
  for (let i = 0; i < count; i += 1) {
    const at = start + 12 + i * 16;
    const tag = buffer.toString('latin1', at, at + 4);
    const offset = buffer.readUInt32BE(at + 8);
    const length = buffer.readUInt32BE(at + 12);
    need(buffer, offset + length, `table ${tag}`);
    tables[tag] = buffer.subarray(offset, offset + length);
  }
  return tables;
}

// WOFF 1.0: each table zlib-compressed on its own.
function woffTables(buffer) {
  need(buffer, 44, 'WOFF header');
  const count = buffer.readUInt16BE(12);
  need(buffer, 44 + count * 20, 'WOFF table directory');
  const tables = {};
  for (let i = 0; i < count; i += 1) {
    const at = 44 + i * 20;
    const tag = buffer.toString('latin1', at, at + 4);
    const offset = buffer.readUInt32BE(at + 4);
    const compLength = buffer.readUInt32BE(at + 8);
    const origLength = buffer.readUInt32BE(at + 12);
    need(buffer, offset + compLength, `WOFF table ${tag}`);
    const raw = buffer.subarray(offset, offset + compLength);
    tables[tag] = compLength < origLength ? zlib.inflateSync(raw) : raw;
    if (tables[tag].length !== origLength) throw new FontError(`WOFF table ${tag} is ${tables[tag].length} bytes, not ${origLength}`);
  }
  return tables;
}

// WOFF2: one Brotli stream holding every table in directory order, glyf and loca (and hmtx) possibly transformed.
// The character map is never transformed, so the tables are cut from the stream by their stored lengths.
function woff2Tables(buffer) {
  need(buffer, 48, 'WOFF2 header');
  const flavor = buffer.toString('latin1', 4, 8);
  const count = buffer.readUInt16BE(12);
  const compressedSize = buffer.readUInt32BE(20);
  let at = 48;
  const base128 = () => {
    let value = 0;
    for (let i = 0; i < 5; i += 1) {
      need(buffer, at + 1, 'WOFF2 table directory');
      const byte = buffer[at];
      at += 1;
      if (i === 0 && byte === 0x80) throw new FontError('WOFF2: a number starts with a zero byte');
      if (value & 0xfe000000) throw new FontError('WOFF2: a number is too large');
      value = (value << 7) | (byte & 0x7f);
      if (!(byte & 0x80)) return value >>> 0;
    }
    throw new FontError('WOFF2: a number is longer than five bytes');
  };
  const entries = [];
  for (let i = 0; i < count; i += 1) {
    need(buffer, at + 1, 'WOFF2 table directory');
    const flags = buffer[at];
    at += 1;
    let tag;
    if ((flags & 0x3f) === 0x3f) {
      need(buffer, at + 4, 'WOFF2 table tag');
      tag = buffer.toString('latin1', at, at + 4);
      at += 4;
    } else tag = WOFF2_TAGS[flags & 0x3f];
    const version = flags >> 6;
    const origLength = base128();
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0;
    const length = transformed ? base128() : origLength;
    entries.push({ tag, length });
  }
  if (flavor === 'ttcf') throw new FontError('WOFF2 collections are not read');
  need(buffer, at + compressedSize, 'WOFF2 data');
  const data = zlib.brotliDecompressSync(buffer.subarray(at, at + compressedSize));
  const tables = {};
  let offset = 0;
  for (const e of entries) {
    if (offset + e.length > data.length) throw new FontError(`WOFF2 table ${e.tag} runs past the data`);
    tables[e.tag] = data.subarray(offset, offset + e.length);
    offset += e.length;
  }
  return tables;
}

// The tables of a font file of any of the formats above; for a collection, its first font.
export function fontTables(buffer) {
  need(buffer, 4, 'signature');
  const sig = buffer.toString('latin1', 0, 4);
  if (sig === 'wOFF') return woffTables(buffer);
  if (sig === 'wOF2') return woff2Tables(buffer);
  if (sig === 'ttcf') {
    need(buffer, 16, 'collection header');
    return sfntTables(buffer, buffer.readUInt32BE(12));
  }
  if (sig === '\0\x01\0\0' || sig === 'OTTO' || sig === 'true') return sfntTables(buffer);
  throw new FontError(`not a font file (signature ${JSON.stringify(sig)})`);
}

// One cmap subtable's characters with a glyph other than .notdef, added to `out`.
function readSubtable(t, out) {
  const format = t.readUInt16BE(0);
  if (format === 0) {
    for (let c = 0; c < 256; c += 1) if (t[6 + c]) out.add(c);
  } else if (format === 4) {
    const segs = t.readUInt16BE(6) / 2;
    const ends = 14;
    const starts = ends + segs * 2 + 2;
    const deltas = starts + segs * 2;
    const ranges = deltas + segs * 2;
    for (let s = 0; s < segs; s += 1) {
      const end = t.readUInt16BE(ends + s * 2);
      const start = t.readUInt16BE(starts + s * 2);
      const delta = t.readInt16BE(deltas + s * 2);
      const rangeOffset = t.readUInt16BE(ranges + s * 2);
      for (let c = start; c <= end && c !== 0xffff; c += 1) {
        let glyph;
        if (rangeOffset === 0) glyph = (c + delta) & 0xffff;
        else {
          const at = ranges + s * 2 + rangeOffset + (c - start) * 2;
          if (at + 2 > t.length) continue;
          glyph = t.readUInt16BE(at);
          if (glyph) glyph = (glyph + delta) & 0xffff;
        }
        if (glyph) out.add(c);
      }
    }
  } else if (format === 6) {
    const first = t.readUInt16BE(6);
    const n = t.readUInt16BE(8);
    for (let i = 0; i < n; i += 1) if (t.readUInt16BE(10 + i * 2)) out.add(first + i);
  } else if (format === 12 || format === 13) {
    const groups = t.readUInt32BE(12);
    for (let g = 0; g < groups; g += 1) {
      const at = 16 + g * 12;
      const start = t.readUInt32BE(at);
      const end = t.readUInt32BE(at + 4);
      const glyph = t.readUInt32BE(at + 8);
      for (let c = start; c <= end; c += 1) {
        // Format 12 maps consecutive glyphs from `glyph`; format 13 maps the whole range to one glyph.
        if (format === 13 ? glyph : glyph + (c - start)) out.add(c);
      }
    }
  }
  // Format 14 (variation sequences) adds no characters; formats 2, 8 and 10 are for legacy encodings.
}

// The Unicode characters a font maps to a glyph: every Unicode subtable (platform 0, and platform 3 encodings 1 and
// 10) taken together.
export function cmapOf(tables) {
  const t = tables.cmap;
  if (!t) throw new FontError('the font has no cmap table');
  const out = new Set();
  const count = t.readUInt16BE(2);
  for (let i = 0; i < count; i += 1) {
    const at = 4 + i * 8;
    const platform = t.readUInt16BE(at);
    const encoding = t.readUInt16BE(at + 2);
    const offset = t.readUInt32BE(at + 4);
    if (platform === 0 || (platform === 3 && (encoding === 1 || encoding === 10))) readSubtable(t.subarray(offset), out);
  }
  return out;
}

// The name table's family (ID 16, else 1), style (17, else 2), full name (4), PostScript name (6) and version (5).
export function namesOf(tables) {
  const t = tables.name;
  const found = {};
  if (!t) return found;
  const count = t.readUInt16BE(2);
  const strings = t.readUInt16BE(4);
  for (let i = 0; i < count; i += 1) {
    const at = 6 + i * 12;
    const platform = t.readUInt16BE(at);
    const language = t.readUInt16BE(at + 4);
    const id = t.readUInt16BE(at + 6);
    const length = t.readUInt16BE(at + 8);
    const offset = strings + t.readUInt16BE(at + 10);
    const raw = t.subarray(offset, offset + length);
    let text;
    if (platform === 3 && language === 0x409) text = Buffer.from(raw).swap16().toString('utf16le');
    else if (platform === 1 && language === 0) text = raw.toString('latin1');
    else continue;
    // Windows English wins over Macintosh English.
    if (found[id] === undefined || platform === 3) found[id] = text;
  }
  return {
    family: found[16] ?? found[1],
    style: found[17] ?? found[2],
    full: found[4],
    postscript: found[6],
    version: found[5],
  };
}

// A font file: its format, size, names and character map.
export function readFont(file) {
  const buffer = fs.readFileSync(file);
  const tables = fontTables(buffer);
  return {
    file,
    size: buffer.length,
    sha256: createHash('sha256').update(buffer).digest('hex'),
    names: namesOf(tables),
    cmap: cmapOf(tables),
  };
}

// A set of code points as ranges: "0020-007E 00A0-00FF".
export function rangesOf(points) {
  const sorted = [...points].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < sorted.length; ) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1) j += 1;
    const hex = (n) => n.toString(16).toUpperCase().padStart(4, '0');
    out.push(i === j ? hex(sorted[i]) : `${hex(sorted[i])}-${hex(sorted[j])}`);
    i = j + 1;
  }
  return out.join(' ');
}

// ---------------------------------------------------------------------------------------------------------------
// CSS: the @font-face rules of public/index.html
// ---------------------------------------------------------------------------------------------------------------

// A CSS unicode-range ("U+0100-02BA,U+0304,U+1E??") as [start, end] pairs.
export function parseUnicodeRange(text) {
  const out = [];
  for (const part of text.split(',').map((s) => s.trim()).filter(Boolean)) {
    const m = /^U\+([0-9A-Fa-f?]{1,6})(?:-([0-9A-Fa-f]{1,6}))?$/.exec(part);
    if (!m) throw new FontError(`not a unicode-range: ${part}`);
    if (m[1].includes('?')) {
      out.push([parseInt(m[1].replace(/\?/g, '0'), 16), parseInt(m[1].replace(/\?/g, 'F'), 16)]);
    } else {
      const start = parseInt(m[1], 16);
      out.push([start, m[2] ? parseInt(m[2], 16) : start]);
    }
  }
  return out;
}

const inRanges = (ranges, c) => ranges.some(([a, b]) => c >= a && c <= b);

// Every @font-face rule of an HTML page or style sheet: { family, url, ranges (null: every character), weight,
// display }.
export function fontFaces(html) {
  const out = [];
  for (const m of html.matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const body = m[1];
    const prop = (name) => {
      const p = new RegExp(`(?:^|;)\\s*${name}\\s*:\\s*([^;]+)`, 'i').exec(body);
      return p ? p[1].trim() : null;
    };
    const family = (prop('font-family') ?? '').replace(/^['"]|['"]$/g, '');
    const src = prop('src') ?? '';
    const url = /url\(\s*['"]?([^'")]+)['"]?\s*\)/.exec(src)?.[1] ?? null;
    const range = prop('unicode-range');
    out.push({ family, url, ranges: range ? parseUnicodeRange(range) : null, weight: prop('font-weight'), display: prop('font-display') });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// CLDR exemplar characters
// ---------------------------------------------------------------------------------------------------------------

// A CLDR UnicodeSet of exemplar characters ("[a b ɓ c {sh} á-â \\- \\u0300]") as its strings: single characters, and
// the sequences written in braces. Ranges are expanded.
export function unicodeSet(text) {
  const s = text.trim();
  if (!s.startsWith('[') || !s.endsWith(']')) throw new Error(`not a UnicodeSet: ${text}`);
  const body = [...s.slice(1, -1)];
  const out = [];
  let i = 0;
  const one = () => {
    let c = body[i];
    i += 1;
    if (c !== '\\') return c;
    c = body[i];
    i += 1;
    if (c === 'u' || c === 'x') {
      const hex = body.slice(i, i + 4).join('');
      i += 4;
      return String.fromCodePoint(parseInt(hex, 16));
    }
    if (c === 'U') {
      const hex = body.slice(i, i + 8).join('');
      i += 8;
      return String.fromCodePoint(parseInt(hex, 16));
    }
    return c;
  };
  while (i < body.length) {
    const c = body[i];
    if (c === ' ') {
      i += 1;
      continue;
    }
    if (c === '{') {
      const end = body.indexOf('}', i);
      out.push(body.slice(i + 1, end).join(''));
      i = end + 1;
      continue;
    }
    const first = one();
    if (body[i] === '-' && i + 1 < body.length && body[i + 1] !== ' ') {
      i += 1;
      const last = one();
      for (let p = first.codePointAt(0); p <= last.codePointAt(0); p += 1) out.push(String.fromCodePoint(p));
    } else out.push(first);
  }
  return out;
}

export function cldrDir(root = REPO) {
  return path.join(root, 'i18n', 'node_modules', 'cldr-misc-full');
}

// Whether the CLDR package fonts.mjs reads is installed at the pinned version: null when it is, else why not.
export function cldrMissing(root = REPO) {
  const file = path.join(cldrDir(root), 'package.json');
  if (!fs.existsSync(file)) return 'i18n/node_modules/cldr-misc-full is missing: run `npm ci --prefix i18n`';
  const version = JSON.parse(fs.readFileSync(file, 'utf8')).version;
  if (version !== CLDR_VERSION) return `cldr-misc-full ${version} is installed, not ${CLDR_VERSION}: run \`npm ci --prefix i18n\``;
  return null;
}

// The CLDR locale whose characters a language uses: its own, else its language subtag (pt-BR is CLDR's pt).
function cldrLocale(code, root) {
  for (const c of [code, code.split('-')[0]]) {
    if (fs.existsSync(path.join(cldrDir(root), 'main', c, 'characters.json'))) return c;
  }
  return null;
}

// The letters a language needs: its main exemplar characters, and their capitals where the script has case. The
// pseudo-locales stand in for a Latin translation (DESIGN 11): they take English's letters, so they draw in the
// fonts most translations draw in. en-XA's accented look-alikes (tools/pseudo.mjs) that Chakra Petch lacks come from
// the system font, glyph by glyph, as any language's rare letters do.
export function exemplars(language, root = REPO) {
  const code = language.code;
  const base = language.pseudo ? 'en' : code;
  const cldr = cldrLocale(base, root);
  if (!cldr) throw new Error(`CLDR has no exemplar characters for ${code}`);
  const data = JSON.parse(fs.readFileSync(path.join(cldrDir(root), 'main', cldr, 'characters.json'), 'utf8'));
  const main = unicodeSet(data.main[cldr].characters.exemplarCharacters);
  const lang = base.split('-')[0];
  const all = new Set();
  for (const s of main) {
    all.add(s.normalize('NFC'));
    for (const cased of [s.toLocaleUpperCase(lang), s.toLocaleLowerCase(lang)]) all.add(cased.normalize('NFC'));
  }
  return { cldr: language.pseudo ? `${cldr} (${code})` : cldr, letters: [...all].filter(Boolean).sort() };
}

// ---------------------------------------------------------------------------------------------------------------
// Script classes (DESIGN 6.2)
// ---------------------------------------------------------------------------------------------------------------

// The ten rows of DESIGN 6.2's table, by the ISO 15924 script of i18n/locales.json; Urdu (Arabic script in the
// Nastaliq style) is its own row.
export const CLASS_OF_SCRIPT = {
  Latn: 'latin',
  Cyrl: 'cyrillic-greek',
  Grek: 'cyrillic-greek',
  Armn: 'armenian-georgian',
  Geor: 'armenian-georgian',
  Arab: 'arabic',
  Hebr: 'hebrew',
  Ethi: 'ethiopic',
  Deva: 'indic',
  Beng: 'indic',
  Guru: 'indic',
  Gujr: 'indic',
  Taml: 'indic',
  Telu: 'indic',
  Knda: 'indic',
  Mlym: 'indic',
  Orya: 'indic',
  Sinh: 'indic',
  Thai: 'thai-khmer-myanmar',
  Khmr: 'thai-khmer-myanmar',
  Mymr: 'thai-khmer-myanmar',
  Hans: 'cjk',
  Hant: 'cjk',
  Jpan: 'cjk',
  Kore: 'cjk',
};
export const NASTALIQ = ['ur'];
export const CLASSES = [...new Set(Object.values(CLASS_OF_SCRIPT)), 'nastaliq'];

export function classOf(language) {
  if (NASTALIQ.includes(language.code)) return 'nastaliq';
  const c = CLASS_OF_SCRIPT[language.script];
  if (!c) throw new Error(`${language.code}: no script class for script ${language.script} (DESIGN 6.2)`);
  return c;
}

// The fonts each class may take, best first, by role. 'system' is the phone's or browser's own font, which covers
// what any font here lacks (glyph by glyph, DESIGN 6.1), so it ends every list it is in.
export const CANDIDATES = {
  latin: { heading: ['Chakra Petch', 'Inter'], body: ['Inter'] },
  'cyrillic-greek': { heading: ['Inter'], body: ['Inter'] },
  'armenian-georgian': { heading: ['system'], body: ['system'] },
  arabic: { heading: ['Noto Kufi Arabic', 'system'], body: ['system'] },
  nastaliq: { heading: ['Noto Nastaliq Urdu', 'system'], body: ['Noto Nastaliq Urdu', 'system'] },
  hebrew: { heading: ['system'], body: ['system'] },
  ethiopic: { heading: ['system'], body: ['system'] },
  indic: { heading: ['system'], body: ['system'] },
  'thai-khmer-myanmar': { heading: ['system'], body: ['system'] },
  cjk: { heading: ['system'], body: ['system'] },
};

// The bundled families: their files on phones (every weight the app uses) and their faces on the web (the
// font-family names of public/index.html, one per weight).
export const FAMILIES = {
  'Chakra Petch': { files: ['ChakraPetch-SemiBold.ttf', 'ChakraPetch-Bold.ttf'], faces: ['ChakraPetch-SemiBold', 'ChakraPetch-Bold'] },
  Inter: { files: ['Inter-Regular.ttf', 'Inter-Medium.ttf', 'Inter-SemiBold.ttf'], faces: ['Inter-Regular', 'Inter-Medium', 'Inter-SemiBold'] },
  'Noto Kufi Arabic': { files: ['NotoKufiArabic-SemiBold.ttf', 'NotoKufiArabic-Bold.ttf'], faces: ['NotoKufiArabic-SemiBold', 'NotoKufiArabic-Bold'] },
  'Noto Nastaliq Urdu': { files: ['NotoNastaliqUrdu-Regular.ttf', 'NotoNastaliqUrdu-Bold.ttf'], faces: ['NotoNastaliqUrdu-Regular', 'NotoNastaliqUrdu-Bold'] },
};

// DESIGN 6.3's budgets: both weights of a family together, on phones (the TTFs every install carries).
export const BUDGETS = [
  { family: 'Noto Kufi Arabic', files: ['NotoKufiArabic-SemiBold.ttf', 'NotoKufiArabic-Bold.ttf'], max: 1_000_000, keep: 'NotoKufiArabic-Bold.ttf' },
  { family: 'Noto Nastaliq Urdu', files: ['NotoNastaliqUrdu-Regular.ttf', 'NotoNastaliqUrdu-Bold.ttf'], max: 1_500_000, keep: 'NotoNastaliqUrdu-Regular.ttf' },
];

const appDir = (app, root) => path.join(root, 'apps', app);

// What each bundled family covers, on phones and on the web: { family: { phones: Set, web: Set, files: [...] } }.
// A character counts when every weight has it (on the web, a weight's faces taken together, each within its range).
export function familyCoverage(root = REPO, app = 'coach') {
  const out = {};
  const html = fs.readFileSync(path.join(appDir(app, root), 'public', 'index.html'), 'utf8');
  const faces = fontFaces(html);
  for (const [family, { files, faces: names }] of Object.entries(FAMILIES)) {
    const phones = files.map((f) => readFont(path.join(appDir(app, root), 'assets', 'fonts', f)).cmap);
    const web = names.map((name) => {
      const set = new Set();
      const rules = faces.filter((f) => f.family === name);
      if (!rules.length) throw new FontError(`public/index.html declares no @font-face for ${name}`);
      for (const rule of rules) {
        const file = path.join(appDir(app, root), 'public', rule.url.replace(/^\//, ''));
        for (const c of readFont(file).cmap) if (!rule.ranges || inRanges(rule.ranges, c)) set.add(c);
      }
      return set;
    });
    out[family] = { phones: intersect(phones), web: intersect(web) };
  }
  return out;
}

function intersect(sets) {
  const [first, ...rest] = sets;
  return new Set([...first].filter((c) => rest.every((s) => s.has(c))));
}

// Whether a character set covers a letter (one character, or a sequence): each character directly, or through its
// canonical decomposition.
function covers(set, letter) {
  for (const ch of letter) {
    if (set.has(ch.codePointAt(0))) continue;
    const parts = [...ch.normalize('NFD')];
    if (parts.length > 1 && parts.every((p) => set.has(p.codePointAt(0)))) continue;
    // Marks that draw nothing (joiners and direction marks) need no glyph.
    if (/[​-‏‪-‮⁦-⁩]/u.test(ch)) continue;
    return false;
  }
  return true;
}

// The letters a family lacks for a language: { phones, web, all } (all: on either).
function lacking(cover, letters) {
  if (!cover) return { phones: [], web: [], all: [] };
  const phones = letters.filter((l) => !covers(cover.phones, l));
  const web = letters.filter((l) => !covers(cover.web, l));
  return { phones, web, all: letters.filter((l) => phones.includes(l) || web.includes(l)) };
}

// The `fonts` field of one language.
export function decide(language, coverage, root = REPO) {
  const cls = classOf(language);
  const { letters } = exemplars(language, root);
  const lacks = {};
  const pick = (candidates) => {
    // The first candidate that covers every letter, else the first whose gaps no later candidate fills better: Latin
    // headings stay in Chakra Petch when Inter lacks the same letters.
    const gaps = candidates.map((f) => lacking(f === 'system' ? null : coverage[f], letters));
    let best = 0;
    for (let i = 1; i < candidates.length; i += 1) {
      const [now, then] = [gaps[best].all, gaps[i].all];
      if (then.every((g) => now.includes(g)) && then.length < now.length) best = i;
    }
    const chosen = candidates[best];
    const { phones, web } = gaps[best];
    // One entry when phones and the web lack the same letters, else one for each that lacks any.
    if (phones.join(' ') === web.join(' ')) {
      if (phones.length) lacks[chosen] = phones.join(' ');
    } else {
      if (phones.length) lacks[`${chosen} on phones`] = phones.join(' ');
      if (web.length) lacks[`${chosen} on the web`] = web.join(' ');
    }
    return chosen;
  };
  const heading = pick(CANDIDATES[cls].heading);
  const body = pick(CANDIDATES[cls].body);
  const fonts = { class: cls, heading, body };
  if (Object.keys(lacks).length) fonts.lacks = Object.fromEntries(Object.entries(lacks).sort(([a], [b]) => a.localeCompare(b)));
  return fonts;
}

// ---------------------------------------------------------------------------------------------------------------
// i18n/locales.json
// ---------------------------------------------------------------------------------------------------------------

export function localesPath(root = REPO) {
  return path.join(root, 'i18n', 'locales.json');
}

export function readLocales(root = REPO) {
  return JSON.parse(fs.readFileSync(localesPath(root), 'utf8'));
}

// The file's own layout: one language per line, `{ "key": value, ... }` with a space inside the braces.
function inline(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return `{ ${Object.entries(value).map(([k, v]) => `${JSON.stringify(k)}: ${inline(v)}`).join(', ')} }`;
  }
  return JSON.stringify(value);
}
export function formatLocales(list) {
  return `[\n${list.map((l) => `  ${inline(l)}`).join(',\n')}\n]\n`;
}

// Every language with its `fonts` field as the fonts and CLDR say, the field last.
export function withFonts(list, coverage, root = REPO) {
  return list.map((l) => {
    const { fonts: _old, ...rest } = l;
    return { ...rest, fonts: decide(l, coverage, root) };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The apps' own decisions: constants/theme.ts scriptInfo() for every language
// ---------------------------------------------------------------------------------------------------------------

// theme.ts names the families by these ids (its FontId).
export const FONT_IDS = {
  'chakra-petch': 'Chakra Petch',
  inter: 'Inter',
  'noto-kufi-arabic': 'Noto Kufi Arabic',
  'noto-nastaliq-urdu': 'Noto Nastaliq Urdu',
  system: 'system',
};

// Runs the app's theme.ts under its unit-test loader (tests/loader.mjs: react-native and Expo answered by stubs) and
// returns, for every code, what scriptInfo(code) says: { class, heading, body } with the families' names, and the
// whole ScriptInfo as `info`.
export function appDecisions(app, codes, root = REPO) {
  const dir = appDir(app, root);
  const loader = pathToFileURL(path.join(dir, 'tests', 'loader.mjs')).href;
  const theme = pathToFileURL(path.join(dir, 'src', 'constants', 'theme.ts')).href;
  const script = `
    const { scriptInfo } = await import(${JSON.stringify(theme)});
    const ids = ${JSON.stringify(FONT_IDS)};
    const out = {};
    for (const code of ${JSON.stringify(codes)}) {
      const i = scriptInfo(code);
      out[code] = { class: i.scriptClass, heading: ids[i.headingFont] ?? i.headingFont, body: ids[i.bodyFont] ?? i.bodyFont, info: i };
    }
    process.stdout.write(JSON.stringify(out));
  `;
  const r = spawnSync(process.execPath, ['--import', loader, '--input-type=module', '-e', script], {
    cwd: dir,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
  if (r.status !== 0) throw new Error(`apps/${app}/src/constants/theme.ts could not be read: ${(r.stderr || r.stdout).trim().split('\n').slice(-3).join(' ')}`);
  return JSON.parse(r.stdout);
}

// Where the apps' scriptInfo() and locales.json `fonts` disagree, as sentences.
export function appDifferences(list, root = REPO) {
  const out = [];
  for (const app of APPS) {
    const theirs = appDecisions(app, list.map((l) => l.code), root);
    for (const l of list) {
      const want = l.fonts;
      const got = theirs[l.code];
      if (!want) continue;
      for (const k of ['class', 'heading', 'body']) {
        const field = { class: 'scriptClass', heading: 'headingFont', body: 'bodyFont' }[k];
        if (got?.[k] !== want[k]) out.push(`apps/${app} scriptInfo('${l.code}').${field} is ${JSON.stringify(got?.info?.[field])}; locales.json says ${JSON.stringify(want[k])}`);
      }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------
// The files: SOURCES.md, both apps alike, the budgets
// ---------------------------------------------------------------------------------------------------------------

const FONT_FILE = /\.(ttf|otf|woff2?)$/i;

// The font files an app ships: assets/fonts/* and public/fonts/*, as paths relative to the app.
export function shippedFonts(app = 'coach', root = REPO) {
  const out = [];
  for (const dir of ['assets/fonts', 'public/fonts']) {
    const full = path.join(appDir(app, root), dir);
    if (!fs.existsSync(full)) continue;
    for (const f of fs.readdirSync(full).sort()) if (FONT_FILE.test(f)) out.push(`${dir}/${f}`);
  }
  return out;
}

// SOURCES.md's table rows: | `path` | source | sha256 |, keyed by path.
export function readSources(app = 'coach', root = REPO) {
  const file = path.join(appDir(app, root), 'assets', 'fonts', 'SOURCES.md');
  if (!fs.existsSync(file)) return null;
  const rows = new Map();
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const m = /^\|\s*`([^`]+)`\s*\|(.*)\|\s*`?([0-9a-f]{64})`?\s*\|\s*$/.exec(line);
    if (m) rows.set(m[1], { source: m[2].trim(), sha256: m[3] });
  }
  return rows;
}

// What is wrong with the shipped files: missing from SOURCES.md, a hash that differs, a listed file that is gone,
// the two apps' copies differing.
export function fileProblems(root = REPO) {
  const out = [];
  const files = shippedFonts('coach', root);
  const other = shippedFonts('client', root);
  for (const f of new Set([...files, ...other])) {
    if (!files.includes(f) || !other.includes(f)) {
      out.push(`${f} is in apps/${files.includes(f) ? 'coach' : 'client'} only`);
      continue;
    }
    const a = fs.readFileSync(path.join(appDir('coach', root), f));
    const b = fs.readFileSync(path.join(appDir('client', root), f));
    if (!a.equals(b)) out.push(`${f} differs between the apps`);
  }
  for (const app of APPS) {
    const sources = readSources(app, root);
    if (!sources) {
      out.push(`apps/${app}/assets/fonts/SOURCES.md is missing`);
      continue;
    }
    for (const f of shippedFonts(app, root)) {
      const row = sources.get(f);
      const sha = createHash('sha256').update(fs.readFileSync(path.join(appDir(app, root), f))).digest('hex');
      if (!row) out.push(`apps/${app}/${f} is not listed in assets/fonts/SOURCES.md`);
      else if (row.sha256 !== sha) out.push(`apps/${app}/${f}: SOURCES.md says sha256 ${row.sha256}, the file is ${sha}`);
    }
    for (const f of sources.keys()) {
      if (!fs.existsSync(path.join(appDir(app, root), f))) out.push(`apps/${app}/assets/fonts/SOURCES.md lists ${f}, which is not there`);
    }
  }
  const coach = path.join(appDir('coach', root), 'assets', 'fonts', 'SOURCES.md');
  const client = path.join(appDir('client', root), 'assets', 'fonts', 'SOURCES.md');
  if (fs.existsSync(coach) && fs.existsSync(client) && fs.readFileSync(coach, 'utf8') !== fs.readFileSync(client, 'utf8')) {
    out.push('assets/fonts/SOURCES.md differs between the apps');
  }
  return out;
}

// DESIGN 6.3's budgets: [{ family, bytes, max, ok, keep }].
export function budgets(root = REPO, app = 'coach') {
  return BUDGETS.map((b) => {
    const sizes = b.files.map((f) => {
      const file = path.join(appDir(app, root), 'assets', 'fonts', f);
      return fs.existsSync(file) ? fs.statSync(file).size : 0;
    });
    const bytes = sizes.reduce((a, n) => a + n, 0);
    return { family: b.family, files: b.files, sizes, bytes, max: b.max, ok: bytes > 0 && bytes < b.max, keep: b.keep, present: sizes.every((n) => n > 0) };
  });
}

// ---------------------------------------------------------------------------------------------------------------
// The command
// ---------------------------------------------------------------------------------------------------------------

const kb = (n) => `${(n / 1000).toFixed(0)} kB`;

function table(list) {
  const rows = list.map((l) => {
    const f = l.fonts;
    const lacks = f.lacks ? Object.entries(f.lacks).map(([k, v]) => `${k} lacks ${v}`).join('; ') : '';
    return [l.code, f.class, f.heading, f.body, lacks];
  });
  const head = ['code', 'class', 'heading', 'body', 'gaps'];
  const width = head.map((h, i) => Math.max(h.length, ...rows.map((r) => r[i].length)));
  const line = (r) => r.map((c, i) => (i === r.length - 1 ? c : c.padEnd(width[i]))).join('  ').trimEnd();
  return [line(head), ...rows.map(line)].join('\n');
}

export function main(argv = process.argv.slice(2), log = console.log, err = console.error) {
  const opt = (name) => {
    const i = argv.indexOf(name);
    return i >= 0 ? argv[i + 1] : undefined;
  };
  const root = path.resolve(opt('--root') ?? REPO);
  const mode = ['--write', '--check', '--budget', '--cmap'].find((m) => argv.includes(m)) ?? 'table';

  if (mode === '--cmap') {
    const file = opt('--cmap');
    if (!file) throw new Error('--cmap needs a font file');
    const f = readFont(path.resolve(file));
    log(`${file}: ${f.names.family} ${f.names.style} (${f.names.postscript}), ${f.names.version}; ${f.cmap.size} characters`);
    log(rangesOf(f.cmap));
    return 0;
  }

  if (mode === '--budget') {
    let ok = true;
    for (const b of budgets(root)) {
      const parts = b.files.map((f, i) => `${f} ${kb(b.sizes[i])}`).join(' + ');
      if (!b.present) {
        ok = false;
        err(`${b.family}: ${b.files.filter((_, i) => !b.sizes[i]).join(', ')} missing in apps/coach/assets/fonts`);
      } else if (!b.ok) {
        ok = false;
        err(`${b.family}: ${parts} = ${kb(b.bytes)}, over ${kb(b.max)}: ship only ${b.keep} (DESIGN 6.3)`);
      } else log(`${b.family}: ${parts} = ${kb(b.bytes)}, under ${kb(b.max)}`);
    }
    return ok ? 0 : 1;
  }

  const missing = cldrMissing(root);
  if (missing) {
    err(`fonts: ${missing}`);
    return 1;
  }
  const list = readLocales(root);
  const coverage = familyCoverage(root);
  const decided = withFonts(list, coverage, root);

  if (mode === 'table') {
    log(table(decided));
    return 0;
  }
  if (mode === '--write') {
    fs.writeFileSync(localesPath(root), formatLocales(decided));
    log(`i18n/locales.json: fonts for ${decided.length} languages`);
    return 0;
  }
  // --check
  const problems = [];
  for (let i = 0; i < list.length; i += 1) {
    const have = JSON.stringify(list[i].fonts ?? null);
    const want = JSON.stringify(decided[i].fonts);
    if (have !== want) problems.push(`${list[i].code}: locales.json fonts is ${have}; the fonts and CLDR say ${want}`);
  }
  if (fs.readFileSync(localesPath(root), 'utf8') !== formatLocales(list)) problems.push('i18n/locales.json is not laid out as fonts.mjs writes it (one language per line)');
  problems.push(...fileProblems(root));
  for (const b of budgets(root)) if (!b.ok) problems.push(`${b.family}: ${kb(b.bytes)} is over its budget of ${kb(b.max)} (node i18n/tools/fonts.mjs --budget)`);
  problems.push(...appDifferences(list, root));
  for (const p of problems) err(`fonts: ${p}`);
  if (problems.length) {
    err(`fonts: ${problems.length} problem(s). The fields come from node i18n/tools/fonts.mjs --write.`);
    return 1;
  }
  log(`fonts: ${list.length} languages, ${shippedFonts('coach', root).length} font files in each app: all agree`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    process.exit(main());
  } catch (e) {
    console.error(`fonts: ${e.message}`);
    process.exit(2);
  }
}
