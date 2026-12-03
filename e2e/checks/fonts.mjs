// Every glyph drawn from the harness's fonts (DESIGN 12.1): the apps' own web fonts, or the Noto fonts of
// e2e/node_modules/@expo-google-fonts that fonts/fonts.conf names. Chromium says which fonts drew each element's
// text (CSS.getPlatformFontsForNode); a glyph drawn in any other font (the machine's DejaVu, Unifont, a font the
// fonts.conf did not reach) fails, named with the element and the font.
//
// Chromium names a face by its file's family (name ID 1), which for a weight other than Regular and Bold carries
// the weight: text at font-weight 500 in Noto Sans is reported as "Noto Sans Medium". Such a face counts as its
// family (familyOf), and every font file of every package is read, so each weight's own name is known too.
import { closeSync, openSync, readdirSync, readSync } from 'node:fs';
import { join } from 'node:path';

import { E2E } from '../lib/paths.mjs';

const FONT_DIR = join(E2E, 'node_modules', '@expo-google-fonts');

// The family names in a TrueType or OpenType font's name table (name ID 1, and 16 when present), from the whole file.
export function fontFamilies(buffer) {
  const tables = buffer.readUInt16BE(4);
  for (let i = 0; i < tables; i += 1) {
    const at = 12 + i * 16;
    if (buffer.toString('latin1', at, at + 4) !== 'name') continue;
    const offset = buffer.readUInt32BE(at + 8);
    return [...nameTableFamilies(buffer.subarray(offset, offset + buffer.readUInt32BE(at + 12)))];
  }
  return [];
}

// The families named in a font file, reading only its table directory and its name table (the harness's fonts are
// about 350 MB, mostly glyphs). A collection (.ttc) gives the families of every font in it.
export function fontFileFamilies(file) {
  const fd = openSync(file, 'r');
  try {
    const read = (at, length) => {
      const buffer = Buffer.alloc(length);
      const got = readSync(fd, buffer, 0, length, at);
      return got === length ? buffer : null;
    };
    const head = read(0, 12);
    if (!head) return [];
    const starts = [0];
    if (head.toString('latin1', 0, 4) === 'ttcf') {
      const count = head.readUInt32BE(8);
      const offsets = read(12, 4 * count);
      if (!offsets) return [];
      starts.splice(0, 1, ...Array.from({ length: count }, (_, i) => offsets.readUInt32BE(4 * i)));
    }
    const out = new Set();
    for (const start of starts) {
      const sfnt = read(start, 12);
      if (!sfnt) continue;
      const tables = sfnt.readUInt16BE(4);
      const dir = read(start + 12, 16 * tables);
      if (!dir) continue;
      for (let i = 0; i < tables; i += 1) {
        if (dir.toString('latin1', i * 16, i * 16 + 4) !== 'name') continue;
        const offset = dir.readUInt32BE(i * 16 + 8);
        const length = dir.readUInt32BE(i * 16 + 12);
        const name = read(offset, length);
        if (name) for (const fam of nameTableFamilies(name)) out.add(fam);
      }
    }
    return [...out];
  } finally {
    closeSync(fd);
  }
}

// The family names in a name table (name ID 1, and 16 when present).
function nameTableFamilies(table) {
  const out = new Set();
  const count = table.readUInt16BE(2);
  const strings = table.readUInt16BE(4);
  for (let i = 0; i < count; i += 1) {
    const at = 6 + i * 12;
    if (at + 12 > table.length) break;
    const platform = table.readUInt16BE(at);
    const id = table.readUInt16BE(at + 6);
    if (id !== 1 && id !== 16) continue;
    const length = table.readUInt16BE(at + 8);
    const offset = strings + table.readUInt16BE(at + 10);
    const raw = table.subarray(offset, offset + length);
    if (platform === 3 || platform === 0) out.add(Buffer.from(raw).swap16().toString('utf16le'));
    else if (platform === 1) out.add(raw.toString('latin1'));
  }
  return out;
}

// The weight and slant words a face's family name may end with ("Noto Sans Medium", "Noto Sans Arabic ExtraBold",
// "Noto Sans SemiBold Italic"), as Google Fonts and the OpenType weight classes spell them.
const STYLE_WORD = '(?:Thin|Hairline|ExtraLight|Extra Light|UltraLight|Ultra Light|Light|Regular|Normal|Book|Medium|' +
  'SemiBold|Semi Bold|DemiBold|Demi Bold|Bold|ExtraBold|Extra Bold|UltraBold|Ultra Bold|Black|Heavy|Italic|Oblique)';
const STYLE_SUFFIX = new RegExp(`(?: ${STYLE_WORD})+$`, 'i');

// The family a face belongs to: its name without the weight and slant words at its end ("Noto Sans Medium" is
// "Noto Sans"). A face of a font outside the harness stays outside it ("DejaVu Sans Bold" is "DejaVu Sans").
export function familyOf(name) {
  const family = String(name).replace(STYLE_SUFFIX, '');
  return family || String(name);
}

// Every font file under a folder.
function fontFiles(dir) {
  const files = [];
  const walk = (d) => {
    for (const f of readdirSync(d, { withFileTypes: true })) {
      if (f.isDirectory()) walk(join(d, f.name));
      else if (/\.(ttf|otf|ttc|otc)$/i.test(f.name)) files.push(join(d, f.name));
    }
  };
  walk(dir);
  return files.sort();
}

let harness = null;
// The families of every font file the harness installs (every weight of every package), each also by its family
// without the weight ("Noto Sans Arabic SemiBold" and "Noto Sans Arabic").
export function harnessFamilies(dir = FONT_DIR) {
  if (harness && dir === FONT_DIR) return harness;
  const out = new Set();
  for (const file of fontFiles(dir)) {
    for (const fam of fontFileFamilies(file)) {
      out.add(fam);
      out.add(familyOf(fam));
    }
  }
  if (dir === FONT_DIR) harness = out;
  return out;
}

// Whether a face Chromium reports may draw: one of `ok` by its own name or by its family.
export function harnessFace(familyName, ok) {
  return ok.has(familyName) || ok.has(familyOf(familyName));
}

// Checks the page. `allowed`: more family names that may draw (none by default).
export async function fontsCheck(page, { allowed = [], families = harnessFamilies() } = {}) {
  const ok = new Set([...families, ...allowed]);
  const marked = await page.evaluate(() => {
    let n = 0;
    for (const el of document.body.querySelectorAll('*')) {
      const own = [...el.childNodes].some((c) => c.nodeType === 3 && c.textContent.trim());
      if (!own || !el.checkVisibility()) continue;
      el.setAttribute('data-e2e-font', String(n));
      n += 1;
    }
    return n;
  });
  const out = [];
  if (!marked) return out;
  const cdp = await page.context().newCDPSession(page);
  try {
    await cdp.send('DOM.enable');
    await cdp.send('CSS.enable');
    const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
    const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: '[data-e2e-font]' });
    const bad = new Map();
    for (const nodeId of nodeIds) {
      const { fonts } = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
      for (const f of fonts) {
        if (f.isCustomFont || harnessFace(f.familyName, ok)) continue;
        if (bad.has(f.familyName)) continue;
        const { outerHTML } = await cdp.send('DOM.getOuterHTML', { nodeId });
        const text = outerHTML.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
        bad.set(f.familyName, { check: 'fonts', element: `"${text}"`, detail: `${f.glyphCount} glyphs drawn in ${f.familyName} (${f.postScriptName})` });
      }
    }
    out.push(...bad.values());
  } finally {
    await cdp.detach().catch(() => {});
    await page.evaluate(() => {
      for (const el of document.querySelectorAll('[data-e2e-font]')) el.removeAttribute('data-e2e-font');
    });
  }
  return out;
}
