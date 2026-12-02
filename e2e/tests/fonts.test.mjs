// checks/fonts.mjs: with fonts/fonts.conf every glyph comes from the harness's Noto fonts, in every script; a glyph
// drawn in a machine font (planted by opening Chromium without fonts.conf) fails.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { fontFamilies, fontsCheck, harnessFamilies } from '../checks/fonts.mjs';
import { E2E } from '../lib/paths.mjs';
import { pages } from './helpers.mjs';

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
  const file = join(E2E, 'node_modules', '@expo-google-fonts', 'noto-sans', '400Regular', 'NotoSans_400Regular.ttf');
  assert.deepEqual(fontFamilies(readFileSync(file)), ['Noto Sans']);
  const all = harnessFamilies();
  for (const fam of ['Noto Sans', 'Noto Sans Arabic', 'Noto Sans SC', 'Noto Nastaliq Urdu', 'Noto Color Emoji']) {
    assert.ok(all.has(fam), fam);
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
  const site = await pages({ 'planted.html': `<p style="font-family:'${family}'">Planted text</p>` }, { fonts: null });
  try {
    const s = await site.open('planted.html');
    const f = await fontsCheck(s.page);
    await s.context.close();
    assert.equal(f.length, 1, JSON.stringify(f));
    assert.equal(f[0].check, 'fonts');
    assert.match(f[0].detail, new RegExp(family));
    assert.equal(f[0].element, '"Planted text"');
  } finally {
    await site.close();
  }
});
