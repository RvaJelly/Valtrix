// Every glyph drawn from the harness's fonts (DESIGN 12.1): the apps' own web fonts, or the Noto fonts of
// e2e/node_modules/@expo-google-fonts that fonts/fonts.conf names. Chromium says which fonts drew each element's
// text (CSS.getPlatformFontsForNode); a glyph drawn in any other font (the machine's DejaVu, Unifont, a font the
// fonts.conf did not reach) fails, named with the element and the font.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { E2E } from '../lib/paths.mjs';

const FONT_DIR = join(E2E, 'node_modules', '@expo-google-fonts');

// The family names in a TrueType or OpenType file's name table (name ID 1, and 16 when present).
export function fontFamilies(buffer) {
  const out = new Set();
  const tables = buffer.readUInt16BE(4);
  let name = null;
  for (let i = 0; i < tables; i += 1) {
    const at = 12 + i * 16;
    if (buffer.toString('latin1', at, at + 4) === 'name') name = buffer.readUInt32BE(at + 8);
  }
  if (name === null) return [];
  const count = buffer.readUInt16BE(name + 2);
  const strings = name + buffer.readUInt16BE(name + 4);
  for (let i = 0; i < count; i += 1) {
    const at = name + 6 + i * 12;
    const platform = buffer.readUInt16BE(at);
    const id = buffer.readUInt16BE(at + 6);
    if (id !== 1 && id !== 16) continue;
    const length = buffer.readUInt16BE(at + 8);
    const offset = strings + buffer.readUInt16BE(at + 10);
    const raw = buffer.subarray(offset, offset + length);
    if (platform === 3 || platform === 0) {
      const be = Buffer.from(raw);
      out.add(be.swap16().toString('utf16le'));
    } else if (platform === 1) out.add(raw.toString('latin1'));
  }
  return [...out];
}

let harness = null;
// The families of every font the harness installs, with their style-less names ("Noto Sans Arabic").
export function harnessFamilies(dir = FONT_DIR) {
  if (harness && dir === FONT_DIR) return harness;
  const families = new Set();
  for (const pkg of readdirSync(dir)) {
    const files = [];
    const walk = (d) => {
      for (const f of readdirSync(d, { withFileTypes: true })) {
        if (f.isDirectory()) walk(join(d, f.name));
        else if (/\.(ttf|otf)$/i.test(f.name)) files.push(join(d, f.name));
      }
    };
    walk(join(dir, pkg));
    for (const file of files.slice(0, 2)) for (const fam of fontFamilies(readFileSync(file))) families.add(fam);
  }
  const out = new Set();
  for (const fam of families) {
    out.add(fam);
    // Weight variants name themselves "Noto Sans Medium" in ID 1; the family is "Noto Sans".
    out.add(fam.replace(/ (Thin|ExtraLight|Light|Regular|Medium|SemiBold|Bold|ExtraBold|Black)$/, ''));
  }
  if (dir === FONT_DIR) harness = out;
  return out;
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
        if (f.isCustomFont || ok.has(f.familyName)) continue;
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
