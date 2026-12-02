// Graphemes, digits and compatibility forms from text-tables.json (DESIGN 1.5, 4.4, 4.11): graphemes against
// Node's Intl.Segmenter on a sample of every script of i18n/locales.json, with the known differences listed.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { textOps } from '../core/text.ts';
import { computeTextTables } from '../tools/lib/text-tables.mjs';

const tables = computeTextTables();
const ops = textOps(tables);
const seg = new Intl.Segmenter('en', { granularity: 'grapheme' });
const segment = (s) => [...seg.segment(s)].map((x) => x.segment);

// A sample per script of i18n/locales.json, and the hard cases of UAX #29.
export const SAMPLES = {
  Latn: ['Tshivenḓa', 'Èdè Yorùbá', 'Gaeilge', 'Tiếng Việt', 'été café', 'Lithuanian ą̃ į̃'],
  Cyrl: ['Русский', 'Українська ї', 'Қазақ тілі', 'Монгол'],
  Grek: ['Ελληνικά ΐ ῼ'],
  Armn: ['Հայերեն'],
  Geor: ['ქართული'],
  Hebr: ['עִבְרִית', 'שָׁלוֹם'],
  Arab: ['العربية', 'مُحَمَّد', 'پښتو', 'کوردیی ناوەندی', 'اردو', 'فارسی', 'لا ﻻ'],
  Ethi: ['ትግርኛ', 'አማርኛ'],
  Deva: ['हिन्दी', 'मराठी', 'नेपाली', 'क्षत्रिय', 'स्त्री', 'अर्द्ध', 'क्‍ष'],
  Beng: ['বাংলা', 'ক্ষ্ম', 'র‍্যাব'],
  Guru: ['ਪੰਜਾਬੀ'],
  Gujr: ['ગુજરાતી', 'ક્ષ'],
  Taml: ['தமிழ்', 'க்ஷ', 'ஸ்ரீ'],
  Telu: ['తెలుగు', 'క్ష'],
  Knda: ['ಕನ್ನಡ', 'ಕ್ಷ'],
  Mlym: ['മലയാളം', 'ക്ഷ', 'ന്റെ'],
  Orya: ['ଓଡ଼ିଆ', 'କ୍ଷ'],
  Sinh: ['සිංහල', 'ශ්‍රී'],
  Thai: ['ไทย', 'น้ำ', 'กำ'],
  Khmr: ['ខ្មែរ', 'ស្ត្រី'],
  Mymr: ['မြန်မာ', 'ကြွ'],
  Hans: ['简体中文'],
  Hant: ['繁體中文'],
  Jpan: ['日本語 ひらがな カタカナ ｶﾞ'],
  Kore: ['한국어', '각', '가', 'ᄀᄀ각'],
  Emoji: ['👩‍👩‍👧‍👦', '🇿🇦🇳🇬', '👍🏽', '1️⃣', '🏳️‍🌈', '🧑🏿‍🦱', '❤️‍🔥', '🫱🏼‍🫲🏿'],
  Controls: ['a\r\nb', '\r\r\n', 'a‍b', '؀١', 'ä́', 'क्‍ष'],
};

// Strings where core/text.ts and Node 22.23.4's Intl.Segmenter (ICU 78.3, Unicode 17.0) part ways, each as
// { text, why }. There are none: the tables are read from that Segmenter, and a sweep of every code point in five
// contexts (after a base, before a combining mark, before ZWJ and an emoji, before a letter, inside a Devanagari
// conjunct) and 300,000 random strings of break-relevant characters found no difference when this list was written.
// A newer Node whose ICU changes a rule shows up here first: list the case, with why, instead of changing the tables.
export const KNOWN_DIFFERENCES = [];

test('the tables come from this Node and are small', () => {
  assert.equal(tables.v, 1);
  assert.equal(tables.unicode, process.versions.unicode);
  assert.ok(JSON.stringify(tables).length < 60 * 1024, 'text-tables.json stays small');
});

test('graphemes match Intl.Segmenter on every script, except the listed differences', () => {
  const differ = [];
  for (const [script, list] of Object.entries(SAMPLES)) {
    for (const s of list) {
      const ours = ops.graphemes(s);
      const icu = segment(s);
      if (JSON.stringify(ours) !== JSON.stringify(icu)) differ.push(s);
      assert.equal(ours.join(''), s, `${script}: graphemes put back together give the text`);
    }
  }
  assert.deepEqual(differ, KNOWN_DIFFERENCES.map((d) => d.text));
});

test('graphemes match Intl.Segmenter across mixed text from every sample', () => {
  const all = Object.values(SAMPLES).flat();
  let mismatches = 0;
  for (let i = 0; i < all.length; i++) {
    const s = all[i] + all[(i * 7 + 3) % all.length] + ' ' + all[(i * 13 + 5) % all.length];
    if (KNOWN_DIFFERENCES.some((d) => s.includes(d.text))) continue;
    if (JSON.stringify(ops.graphemes(s)) !== JSON.stringify(segment(s))) mismatches++;
  }
  assert.equal(mismatches, 0);
});

test('every code point of the Basic Multilingual Plane and the emoji planes breaks as Intl.Segmenter does', () => {
  const differ = [];
  const ranges = [[0, 0xffff], [0x1f000, 0x1faff]];
  for (const [from, to] of ranges) {
    for (let cp = from; cp <= to; cp++) {
      if (cp >= 0xd800 && cp <= 0xdfff) continue;
      const x = String.fromCodePoint(cp);
      for (const s of ['a' + x + '́', x + '‍\u{1F600}', 'क्' + x + 'क']) {
        const a = ops.graphemes(s);
        const b = segment(s);
        if (a.length !== b.length || a.some((v, i) => v !== b[i])) {
          differ.push(cp.toString(16));
          break;
        }
      }
    }
  }
  assert.deepEqual(differ, []);
});

test('count, clip and first work in graphemes', () => {
  assert.equal(ops.count('👩‍👩‍👧‍👦abc'), 4);
  assert.equal(ops.clip('👩‍👩‍👧‍👦abc', 2), '👩‍👩‍👧‍👦a');
  assert.equal(ops.clip('हिन्दी भाषा', 3, '…'), 'हिन्दी…', 'न्दी is one cluster (GB9c)');
  assert.equal(ops.clip('short', 10, '…'), 'short');
  assert.equal(ops.first('🇿🇦 Mzansi'), '🇿🇦');
  assert.equal(ops.first('école'), 'é');
  assert.equal(ops.first(''), '');
  assert.equal(ops.count('क्षत्रिय'), segment('क्षत्रिय').length);
});

test('digits and compatibility forms become plain', () => {
  assert.equal(ops.digits('٠١٢٣٤٥٦٧٨٩'), '0123456789');
  assert.equal(ops.digits('۱۲٫۵'), '12٫5');
  assert.equal(ops.digits('१२३ ১২৩ ๑๒๓ ၁၂၃ ១២៣'), '123 123 123 123 123');
  assert.equal(ops.plain('１２．５'), '12.5');
  assert.equal(ops.plain('ＡＢＣ ａｂｃ'), 'ABC abc');
  assert.equal(ops.plain('ﻻ'), 'لا');
  for (const zero of tables.digits) {
    for (let d = 0; d < 10; d++) assert.equal(ops.digits(String.fromCodePoint(zero + d)), String(d));
  }
});

test('base letters for search', () => {
  assert.equal(ops.base('Crème brûlée'), 'Creme brulee');
  assert.equal(ops.base('Tshivenḓa'), 'Tshivenda');
  assert.equal(ops.base('Ελληνικά'), 'Ελληνικα');
  assert.equal(ops.base('é'), 'e');
});
