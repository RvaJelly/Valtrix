// checks/fonts.mjs: with fonts/fonts.conf every glyph comes from the harness's Noto fonts, in every script and
// weight; a glyph drawn in a machine font (planted by opening Chromium without fonts.conf) fails.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';

import { familyOf, fontFamilies, fontFileFamilies, fontsCheck, harnessFace, harnessFamilies } from '../checks/fonts.mjs';
import { E2E } from '../lib/paths.mjs';
import { pages } from './helpers.mjs';

const FONTS = join(E2E, 'node_modules', '@expo-google-fonts');

const SCRIPTS = {
  latin: 'Thandi Mokoena, Zoë, Đặng',
  cyrillic: 'Привет',
  arabic: 'ليلى حسن',
  hebrew: 'שלום',
  devanagari: 'नमस्ते',
  telugu: 'నమస్కారం',
  thai: 'สวัสดี',
  khmer: 'សួស្តី',
  myanmar: 'မင်္ဂလာပါ',
  ethiopic: 'ሰላም',
  georgian: 'გამარჯობა',
  han: '你好',
  korean: '안녕하세요',
  emoji: '💪🏽',
};

test('the font reader names the families of the harness fonts', () => {
  const file = join(FONTS, 'noto-sans', '400Regular', 'NotoSans_400Regular.ttf');
  assert.deepEqual(fontFamilies(readFileSync(file)), ['Noto Sans']);
  assert.deepEqual(fontFileFamilies(file), ['Noto Sans']);
  const medium = join(FONTS, 'noto-sans', '500Medium', 'NotoSans_500Medium.ttf');
  assert.deepEqual(fontFileFamilies(medium), ['Noto Sans Medium', 'Noto Sans']);
  assert.deepEqual(fontFileFamilies(medium), fontFamilies(readFileSync(medium)));
  const all = harnessFamilies();
  for (const fam of ['Noto Sans', 'Noto Sans Arabic', 'Noto Sans SC', 'Noto Nastaliq Urdu', 'Noto Color Emoji']) {
    assert.ok(all.has(fam), fam);
  }
});

// The font files under a folder.
function fontFilesUnder(dir) {
  const out = [];
  for (const f of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    if (f.isFile() && /\.(ttf|otf|ttc|otc)$/i.test(f.name)) out.push(join(f.parentPath, f.name));
  }
  return out;
}

test('every font file of every harness package is read, each weight by its own name', () => {
  const all = harnessFamilies();
  const files = fontFilesUnder(FONTS);
  assert.ok(files.length > 100, `${files.length} font files`);
  for (const file of files) {
    for (const fam of fontFileFamilies(file)) assert.ok(all.has(fam), `${fam} (${file})`);
  }
  // Faces that only later files of a package name (the first two files of noto-sans are its Thin faces).
  for (const fam of ['Noto Sans Medium', 'Noto Sans SemiBold', 'Noto Sans Black', 'Noto Sans Arabic SemiBold', 'Noto Nastaliq Urdu SemiBold']) {
    assert.ok(all.has(fam), fam);
  }
});

// A minimal font: an sfnt with only a name table naming `families` (name ID 1, then 16), its table at `at`.
function nameTable(families) {
  const strings = families.map((f) => Buffer.from(f, 'utf16le').swap16());
  const head = Buffer.alloc(6 + 12 * families.length);
  head.writeUInt16BE(families.length, 2);
  head.writeUInt16BE(head.length, 4);
  let offset = 0;
  strings.forEach((str, i) => {
    [3, 1, 0x409, i === 0 ? 1 : 16, str.length, offset].forEach((v, j) => head.writeUInt16BE(v, 6 + i * 12 + j * 2));
    offset += str.length;
  });
  return Buffer.concat([head, ...strings]);
}
function sfnt(families, at = 0) {
  const name = nameTable(families);
  const dir = Buffer.alloc(28);
  dir.writeUInt32BE(0x00010000, 0);
  dir.writeUInt16BE(1, 4);
  dir.write('name', 12, 'latin1');
  dir.writeUInt32BE(at + 28, 20);
  dir.writeUInt32BE(name.length, 24);
  return Buffer.concat([dir, name]);
}
// A font collection (.ttc) of fonts naming these families.
function collection(fonts) {
  const head = Buffer.alloc(12 + 4 * fonts.length);
  head.write('ttcf', 0, 'latin1');
  head.writeUInt32BE(0x00010000, 4);
  head.writeUInt32BE(fonts.length, 8);
  const parts = [head];
  let at = head.length;
  fonts.forEach((families, i) => {
    head.writeUInt32BE(at, 12 + 4 * i);
    const font = sfnt(families, at);
    parts.push(font);
    at += font.length;
  });
  return Buffer.concat(parts);
}

test('a planted package is read file by file, past its first two files, collections included', () => {
  const dir = mkdtempSync(join(tmpdir(), 'e2e-fonts-'));
  try {
    const put = (path, buffer) => {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), buffer);
    };
    put('planted-sans/100Thin/PlantedSans_100Thin.ttf', sfnt(['Planted Sans Thin', 'Planted Sans']));
    put('planted-sans/100Thin_Italic/PlantedSans_100Thin_Italic.ttf', sfnt(['Planted Sans Thin', 'Planted Sans']));
    put('planted-sans/500Medium/PlantedSans_500Medium.ttf', sfnt(['Planted Sans Medium', 'Planted Sans']));
    put('planted-sans/900Black/PlantedSans_900Black.ttf', sfnt(['Planted Sans Black', 'Planted Sans']));
    put('planted-sans/Display/PlantedSans_Display.otf', sfnt(['Planted Display']));
    put('planted-cjk/PlantedCJK.ttc', collection([['Planted CJK SC'], ['Planted CJK TC Medium', 'Planted CJK TC']]));
    put('planted-sans/README.md', Buffer.from('not a font'));
    assert.deepEqual(fontFileFamilies(join(dir, 'planted-cjk', 'PlantedCJK.ttc')), ['Planted CJK SC', 'Planted CJK TC Medium', 'Planted CJK TC']);
    assert.deepEqual([...harnessFamilies(dir)].sort(), [
      'Planted CJK SC',
      'Planted CJK TC',
      'Planted CJK TC Medium',
      'Planted Display',
      'Planted Sans',
      'Planted Sans Black',
      'Planted Sans Medium',
      'Planted Sans Thin',
    ]);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('a face named with its weight or slant counts as its family; a face outside the harness stays outside', () => {
  const cases = {
    'Noto Sans Medium': 'Noto Sans',
    'Noto Sans SemiBold': 'Noto Sans',
    'Noto Sans Arabic ExtraBold': 'Noto Sans Arabic',
    'Noto Sans Medium Italic': 'Noto Sans',
    'Noto Sans Extra Bold': 'Noto Sans',
    'Noto Sans KR Black': 'Noto Sans KR',
    'Noto Sans Symbols 2': 'Noto Sans Symbols 2',
    'Noto Sans': 'Noto Sans',
    'DejaVu Sans Bold': 'DejaVu Sans',
    Bold: 'Bold',
  };
  for (const [face, family] of Object.entries(cases)) assert.equal(familyOf(face), family, face);
  const ok = new Set(['Noto Sans', 'Noto Sans Arabic']);
  for (const face of ['Noto Sans Medium', 'Noto Sans Arabic SemiBold', 'Noto Sans Black', 'Noto Sans']) assert.ok(harnessFace(face, ok), face);
  for (const face of ['DejaVu Sans Bold', 'DejaVu Sans', 'Liberation Sans', 'Noto Serif Medium', 'Unifont']) assert.ok(!harnessFace(face, ok), face);
});

// The faces Chromium reports for the elements a selector finds.
async function reportedFaces(page, selector) {
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector });
    const out = new Set();
    for (const nodeId of nodeIds) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      for (const f of fonts) out.add(f.familyName);
    }
    return out;
  } finally {
    await cdp.detach().catch(() => {});
  }
}

test('text at every weight passes, though Chromium names the face with its weight ("Noto Sans Medium")', async () => {
  // Like a header title at weight 500 in en-XA: accented letters the apps' own Inter lacks.
  const body =
    [100, 200, 300, 400, 500, 600, 700, 800, 900]
      .map((w) => `<p class="w" style="font-family:sans-serif;font-weight:${w}">[Šéţţîñĝš ${w}]</p>`)
      .join('') +
    '<p class="w" style="font-family:sans-serif;font-weight:500;font-style:italic">[Ĺàñĝûàĝé]</p>' +
    '<p class="w" style="font-family:sans-serif;font-weight:600">ليلى حسن</p>';
  const site = await pages({ 'weights.html': body });
  try {
    const s = await site.open('weights.html');
    const faces = await reportedFaces(s.page, 'p.w');
    assert.ok(faces.has('Noto Sans Medium'), [...faces].join(', '));
    assert.deepEqual(await fontsCheck(s.page), []);
    // Given only the families' plain names, each weight's face still counts as its family.
    assert.deepEqual(await fontsCheck(s.page, { families: new Set(['Noto Sans', 'Noto Sans Arabic']) }), []);
    // A family the page drew with, left out, fails.
    const missing = await fontsCheck(s.page, { families: new Set(['Noto Sans Arabic']) });
    assert.ok(missing.length >= 1 && missing.every((f) => /glyphs drawn in Noto Sans/.test(f.detail)), JSON.stringify(missing));
    await s.context.close();
  } finally {
    await site.close();
  }
});

test('with fonts.conf, every script is drawn in the harness fonts, whatever family the page asks for', async () => {
  const body = Object.entries(SCRIPTS)
    .map(([k, v]) => `<p style="font-family:${k === 'latin' ? "'DejaVu Sans', Arial" : 'sans-serif'}">${v}</p>`)
    .join('');
  const site = await pages({ 'scripts.html': body });
  try {
    const s = await site.open('scripts.html');
    assert.deepEqual(await fontsCheck(s.page), []);
    await s.context.close();
  } finally {
    await site.close();
  }
});

// A font this machine has that the harness does not.
function machineFont() {
  const r = spawnSync('fc-list', [':', 'family'], { encoding: 'utf8' });
  if (r.status !== 0) return null;
  const families = new Set(r.stdout.split('\n').flatMap((l) => l.split(',')).map((f) => f.trim()));
  return ['DejaVu Sans', 'Liberation Sans', 'FreeSans', 'Inter'].find((f) => families.has(f)) ?? null;
}

test('a glyph drawn in a machine font fails', async (t) => {
  const family = machineFont();
  if (!family) {
    t.skip('this machine has no font outside the harness to plant');
    return;
  }
  // Chromium without fonts.conf: the machine's own fonts.
  const site = await pages(
    {
      'planted.html': `<p style="font-family:'${family}'">Planted text</p>`,
      'planted-bold.html': `<p style="font-family:'${family}';font-weight:700">Planted bold</p>`,
    },
    { fonts: null },
  );
  try {
    const s = await site.open('planted.html');
    const f = await fontsCheck(s.page);
    await s.context.close();
    assert.equal(f.length, 1, JSON.stringify(f));
    assert.equal(f[0].check, 'fonts');
    assert.match(f[0].detail, new RegExp(family));
    assert.equal(f[0].element, '"Planted text"');
    // Its bold face too, whatever Chromium names it.
    const b = await site.open('planted-bold.html');
    const fb = await fontsCheck(b.page);
    await b.context.close();
    assert.equal(fb.length, 1, JSON.stringify(fb));
    assert.match(fb[0].detail, new RegExp(family));
    assert.equal(fb[0].element, '"Planted bold"');
  } finally {
    await site.close();
  }
});
