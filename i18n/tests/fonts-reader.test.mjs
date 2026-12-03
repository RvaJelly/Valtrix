// The character-map reader of i18n/tools/fonts.mjs (DESIGN 6.2, 6.3): fonts built here in every format it reads
// (TrueType, a collection, WOFF, WOFF2) with every cmap subtable format the shipped fonts use; then every font file
// both apps ship, read whole, against fontconfig's own reading where fc-query is installed.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';

import { FontError, REPO, cmapOf, fontFaces, fontTables, namesOf, parseUnicodeRange, rangesOf, readFont, shippedFonts } from '../tools/fonts.mjs';

// ---------- fonts built here ----------

const u16 = (n) => {
  const b = Buffer.alloc(2);
  b.writeUInt16BE(n);
  return b;
};
const u32 = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
};

// A format 4 subtable mapping each [start, end, firstGlyph] segment by delta.
function format4(segments) {
  const segs = [...segments, [0xffff, 0xffff, 0]];
  const n = segs.length;
  const ends = Buffer.concat(segs.map(([, e]) => u16(e)));
  const starts = Buffer.concat(segs.map(([s]) => u16(s)));
  const deltas = Buffer.concat(segs.map(([s, , g]) => u16((g - s + 0x10000) & 0xffff || (s === 0xffff ? 1 : 0))));
  const ranges = Buffer.concat(segs.map(() => u16(0)));
  const body = Buffer.concat([u16(n * 2), u16(0), u16(0), u16(0), ends, u16(0), starts, deltas, ranges]);
  return Buffer.concat([u16(4), u16(14 + body.length - 8), u16(0), body]);
}
// A format 12 subtable of [start, end, firstGlyph] groups.
function format12(groups) {
  const body = Buffer.concat(groups.map(([s, e, g]) => Buffer.concat([u32(s), u32(e), u32(g)])));
  return Buffer.concat([u16(12), u16(0), u32(16 + body.length), u32(0), u32(groups.length), body]);
}
// A cmap table with Windows BMP (3,1) and full (3,10) subtables.
function cmapTable(bmp, full) {
  const subs = [
    [3, 1, bmp],
    [3, 10, full],
  ].filter(([, , t]) => t);
  let offset = 4 + subs.length * 8;
  const dir = [];
  for (const [p, e, t] of subs) {
    dir.push(Buffer.concat([u16(p), u16(e), u32(offset)]));
    offset += t.length;
  }
  return Buffer.concat([u16(0), u16(subs.length), ...dir, ...subs.map(([, , t]) => t)]);
}
// A name table with the family (1) and style (2) in Windows English.
function nameTable(family, style) {
  const strings = [family, style].map((s) => Buffer.from(s, 'utf16le').swap16());
  let at = 0;
  const records = strings.map((s, i) => {
    const r = Buffer.concat([u16(3), u16(1), u16(0x409), u16(i + 1), u16(s.length), u16(at)]);
    at += s.length;
    return r;
  });
  return Buffer.concat([u16(0), u16(strings.length), u16(6 + 12 * strings.length), ...records, ...strings]);
}
const pad4 = (b) => (b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - (b.length % 4))]) : b);

// An SFNT font of the given tables (no glyphs: the reader needs only cmap and name), its tables at `base` onwards.
function sfnt(tables, base = 0) {
  const tags = Object.keys(tables).sort();
  let offset = base + 12 + tags.length * 16;
  const dir = [];
  const data = [];
  for (const tag of tags) {
    const t = tables[tag];
    dir.push(Buffer.concat([Buffer.from(tag, 'latin1'), u32(0), u32(offset), u32(t.length)]));
    data.push(pad4(t));
    offset += pad4(t).length;
  }
  return Buffer.concat([u32(0x00010000), u16(tags.length), u16(0), u16(0), u16(0), ...dir, ...data]);
}
// The same tables as WOFF 1.0, each compressed with zlib.
function woff(tables) {
  const tags = Object.keys(tables).sort();
  let offset = 44 + tags.length * 20;
  const dir = [];
  const data = [];
  for (const tag of tags) {
    const t = tables[tag];
    const z = zlib.deflateSync(t);
    const stored = z.length < t.length ? z : t;
    dir.push(Buffer.concat([Buffer.from(tag, 'latin1'), u32(offset), u32(stored.length), u32(t.length), u32(0)]));
    data.push(pad4(stored));
    offset += pad4(stored).length;
  }
  const head = Buffer.concat([Buffer.from('wOFF', 'latin1'), u32(0x00010000), u32(offset), u16(tags.length), u16(0), u32(0), u16(1), u16(0), u32(0), u32(0), u32(0), u32(0), u32(0)]);
  return Buffer.concat([head, ...dir, ...data]);
}
// UIntBase128 (WOFF2 5.1).
function base128(n) {
  const bytes = [];
  do {
    bytes.unshift(n & 0x7f);
    n >>>= 7;
  } while (n);
  return Buffer.from(bytes.map((b, i) => (i < bytes.length - 1 ? b | 0x80 : b)));
}
// The same tables as WOFF2: one Brotli stream, known tags by index, an unknown one spelled out. `loca` and `glyf`
// would be transformed by a real encoder; this font has none, and the reader never needs them.
function woff2(tables) {
  const known = { cmap: 0, name: 5, head: 1 };
  const tags = Object.keys(tables);
  const dir = [];
  for (const tag of tags) {
    const flags = tag in known ? known[tag] : 0x3f;
    dir.push(Buffer.from([flags]));
    if (flags === 0x3f) dir.push(Buffer.from(tag, 'latin1'));
    dir.push(base128(tables[tag].length));
  }
  const data = zlib.brotliCompressSync(Buffer.concat(tags.map((t) => tables[t])));
  const directory = Buffer.concat(dir);
  const head = Buffer.concat([Buffer.from('wOF2', 'latin1'), u32(0x00010000), u32(0), u16(tags.length), u16(0), u32(0), u32(data.length), u16(1), u16(0), u32(0), u32(0), u32(0), u32(0), u32(0)]);
  return Buffer.concat([head, directory, data]);
}

const LATIN = [
  [0x20, 0x7e, 1],
  [0xa0, 0xff, 100],
];
const BEYOND = [[0x1f600, 0x1f602, 300]];
const TABLES = {
  cmap: cmapTable(format4(LATIN), format12([...LATIN, ...BEYOND])),
  name: nameTable('Test Sans', 'SemiBold'),
  'zzz ': Buffer.from('an unknown table'),
};
const WANT = new Set();
for (const [s, e] of [...LATIN, ...BEYOND]) for (let c = s; c <= e; c += 1) WANT.add(c);

test('TrueType, WOFF and WOFF2 give the same characters and names', () => {
  for (const [what, buffer] of [
    ['TrueType', sfnt(TABLES)],
    ['WOFF', woff(TABLES)],
    ['WOFF2', woff2(TABLES)],
  ]) {
    const t = fontTables(buffer);
    assert.deepEqual([...cmapOf(t)].sort((a, b) => a - b), [...WANT].sort((a, b) => a - b), what);
    assert.equal(namesOf(t).family, 'Test Sans', what);
    assert.equal(namesOf(t).style, 'SemiBold', what);
  }
});

test('a collection is read by its first font', () => {
  const inner = sfnt(TABLES, 16);
  const ttc = Buffer.concat([Buffer.from('ttcf', 'latin1'), u32(0x00010000), u32(1), u32(16), inner]);
  assert.equal(cmapOf(fontTables(ttc)).size, WANT.size);
});

test('format 4 alone (no 3,10 subtable), and a glyph 0 is no character', () => {
  const t = { cmap: cmapTable(format4([[0x41, 0x43, 0], [0x61, 0x62, 7]]), null) };
  // 0x41 maps to glyph 0 (.notdef): not a character; 0x42 and 0x43 map to glyphs 1 and 2.
  assert.deepEqual([...cmapOf(fontTables(sfnt(t)))].sort(), [0x42, 0x43, 0x61, 0x62]);
});

test('what is not a font, or is cut short, says so', () => {
  assert.throws(() => fontTables(Buffer.from('GIF89a')), FontError);
  assert.throws(() => fontTables(sfnt(TABLES).subarray(0, 40)), FontError);
  assert.throws(() => cmapOf(fontTables(sfnt({ name: TABLES.name }))), /no cmap/);
});

test('ranges and unicode-range', () => {
  assert.equal(rangesOf(new Set([0x41, 0x42, 0x43, 0x45, 0x1f600])), '0041-0043 0045 1F600');
  assert.deepEqual(parseUnicodeRange('U+0000-00FF, U+0131,U+1E??'), [
    [0, 0xff],
    [0x131, 0x131],
    [0x1e00, 0x1eff],
  ]);
  assert.throws(() => parseUnicodeRange('0041'), /not a unicode-range/);
});

// ---------- the shipped fonts ----------

const APPS = ['coach', 'client'];
// The family each shipped file's name table gives.
const FAMILY = /^(ChakraPetch|Inter|NotoKufiArabic|NotoNastaliqUrdu)/;
const FAMILY_NAME = { ChakraPetch: 'Chakra Petch', Inter: 'Inter', NotoKufiArabic: 'Noto Kufi Arabic', NotoNastaliqUrdu: 'Noto Nastaliq Urdu' };

test('every font file both apps ship reads, with its family and characters of its script', () => {
  for (const app of APPS) {
    const files = shippedFonts(app);
    assert.ok(files.length >= 37, `apps/${app}: ${files.length} font files`);
    for (const f of files) {
      const font = readFont(path.join(REPO, 'apps', app, f));
      const base = path.basename(f).match(FAMILY)?.[1];
      assert.ok(base, f);
      assert.ok(font.names.family?.startsWith(FAMILY_NAME[base]), `${f}: family ${font.names.family}`);
      assert.ok(font.cmap.size > 30, `${f}: ${font.cmap.size} characters`);
      if (base.startsWith('Noto')) assert.ok(font.cmap.has(0x627), `${f} has no alef`);
      if (/-cyrillic\./.test(f)) assert.ok(font.cmap.has(0x416), `${f} has no Ж`);
      if (/-greek\./.test(f)) assert.ok(font.cmap.has(0x3a9), `${f} has no Ω`);
      if (/-vietnamese\./.test(f)) assert.ok(font.cmap.has(0x1ec7), `${f} has no ệ`);
      if (/-latin-ext\./.test(f)) assert.ok(font.cmap.has(0x11f), `${f} has no ğ`);
    }
  }
});

test('the reader agrees with fontconfig on every shipped font (where fc-query is installed)', (t) => {
  const probe = spawnSync('fc-query', ['--version'], { encoding: 'utf8' });
  if (probe.error || probe.status !== 0) {
    t.skip('fc-query is not installed');
    return;
  }
  for (const f of shippedFonts('coach')) {
    const file = path.join(REPO, 'apps', 'coach', f);
    const r = spawnSync('fc-query', ['--format', '%{charset}', file], { encoding: 'utf8' });
    assert.equal(r.status, 0, `fc-query ${f}`);
    const theirs = new Set();
    for (const part of r.stdout.trim().split(/\s+/).filter(Boolean)) {
      const [a, b] = part.split('-').map((h) => parseInt(h, 16));
      for (let c = a; c <= (b ?? a); c += 1) theirs.add(c);
    }
    // fontconfig leaves out control characters a font maps (NUL and CR, in some of these).
    const cmap = readFont(file).cmap;
    const mine = [...cmap].filter((c) => c >= 0x20);
    assert.deepEqual(
      mine.filter((c) => !theirs.has(c)),
      [],
      `${f}: characters only this reader finds`,
    );
    assert.deepEqual(
      [...theirs].filter((c) => !cmap.has(c)),
      [],
      `${f}: characters only fontconfig finds`,
    );
  }
});

test('public/index.html: every face is a file that exists, the new ones with a unicode-range and not preloaded', () => {
  for (const app of APPS) {
    const html = fs.readFileSync(path.join(REPO, 'apps', app, 'public', 'index.html'), 'utf8');
    const faces = fontFaces(html);
    assert.equal(faces.length, 28, `apps/${app}: ${faces.length} @font-face rules`);
    for (const face of faces) {
      assert.ok(fs.existsSync(path.join(REPO, 'apps', app, 'public', face.url)), face.url);
      assert.equal(face.display, 'swap', face.url);
      const subset = /-(latin-ext|cyrillic|cyrillic-ext|greek|vietnamese)\.woff2$/.test(face.url) || /Noto/.test(face.url);
      assert.equal(Boolean(face.ranges), subset, `${face.url}: unicode-range ${face.ranges ? 'set' : 'missing'}`);
      if (subset) assert.ok(!html.includes(`rel="preload" href="${face.url}"`), `${face.url} is preloaded`);
    }
  }
});
