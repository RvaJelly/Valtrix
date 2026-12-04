// The coverage table of i18n/tools/fonts.mjs (DESIGN 6.2, 6.3): CLDR's exemplar characters, the script classes, which
// font each language's headings and body take, and i18n/locales.json `fonts` as the fonts and CLDR say; the budgets
// and assets/fonts/SOURCES.md.

import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';

import {
  BUDGETS,
  CANDIDATES,
  CLASSES,
  budgets,
  classOf,
  cldrMissing,
  decide,
  exemplars,
  familyCoverage,
  fileProblems,
  formatLocales,
  localesPath,
  main,
  readLocales,
  unicodeSet,
  withFonts,
} from '../tools/fonts.mjs';

const MISSING = cldrMissing();
const list = readLocales();

test('a CLDR UnicodeSet: letters, ranges, sequences in braces and escapes', () => {
  assert.deepEqual(unicodeSet('[a b ɓ {sh} á-ã \\- \\u0300 \\U0001F600]'), ['a', 'b', 'ɓ', 'sh', 'á', 'â', 'ã', '-', '̀', '😀']);
  assert.throws(() => unicodeSet('a b'), /not a UnicodeSet/);
});

test('the ten classes of DESIGN 6.2, and every language in one', () => {
  assert.deepEqual([...CLASSES].sort(), [
    'arabic',
    'armenian-georgian',
    'cjk',
    'cyrillic-greek',
    'ethiopic',
    'hebrew',
    'indic',
    'latin',
    'nastaliq',
    'thai-khmer-myanmar',
  ]);
  const by = (cls) => list.filter((l) => classOf(l) === cls).map((l) => l.code).sort();
  assert.deepEqual(by('cyrillic-greek'), ['bg', 'el', 'kk', 'mk', 'mn', 'ru', 'sr', 'uk']);
  assert.deepEqual(by('armenian-georgian'), ['hy', 'ka']);
  assert.deepEqual(by('arabic'), ['ar', 'ckb', 'fa', 'ps']);
  assert.deepEqual(by('nastaliq'), ['ur']);
  assert.deepEqual(by('hebrew'), ['he']);
  assert.deepEqual(by('ethiopic'), ['am', 'ti']);
  assert.deepEqual(by('indic'), ['bn', 'gu', 'hi', 'kn', 'ml', 'mr', 'ne', 'or', 'pa', 'si', 'ta', 'te']);
  assert.deepEqual(by('thai-khmer-myanmar'), ['km', 'my', 'th']);
  assert.deepEqual(by('cjk'), ['ja', 'ko', 'zh-Hans', 'zh-Hant']);
  // The pseudo-locales are English text, in Latin.
  assert.equal(classOf(list.find((l) => l.code === 'ar-XB')), 'latin');
  for (const cls of CLASSES) assert.ok(CANDIDATES[cls], cls);
});

// A coverage made up for the choice of fonts: Chakra Petch lacks ɓ and ɗ, Inter lacks nothing on phones and ɗ on the
// web.
function made(letters) {
  const all = new Set([...letters.join('')].map((c) => c.codePointAt(0)));
  const without = (...cs) => new Set([...all].filter((c) => !cs.includes(c)));
  return {
    'Chakra Petch': { phones: without(0x253, 0x181, 0x257, 0x18a), web: without(0x253, 0x181, 0x257, 0x18a) },
    Inter: { phones: all, web: without(0x257, 0x18a) },
    'Noto Kufi Arabic': { phones: all, web: all },
    'Noto Nastaliq Urdu': { phones: all, web: all },
  };
}

test('decide: Inter takes Latin headings only where it lacks fewer letters than Chakra Petch', (t) => {
  if (MISSING) return t.skip(MISSING);
  const ha = list.find((l) => l.code === 'ha');
  const { letters } = exemplars(ha);
  assert.ok(letters.includes('ɓ') && letters.includes('Ɓ') && letters.includes('ɗ'), 'Hausa needs ɓ, Ɓ and ɗ');
  const f = decide(ha, made(letters));
  assert.equal(f.heading, 'Inter');
  assert.equal(f.body, 'Inter');
  // Inter lacks ɗ on the web only: one entry for the web.
  assert.deepEqual(f.lacks, { 'Inter on the web': 'Ɗ ɗ' });
  // When Inter lacks what Chakra Petch lacks and more, the headings stay in Chakra Petch.
  const c = made(letters);
  c.Inter = { phones: c['Chakra Petch'].phones, web: new Set([...c['Chakra Petch'].web].filter((x) => x !== 0x61)) };
  assert.equal(decide(ha, c).heading, 'Chakra Petch');
  assert.deepEqual(decide(ha, c).lacks, { 'Chakra Petch': 'Ɓ Ɗ ɓ ɗ', 'Inter on phones': 'Ɓ Ɗ ɓ ɗ', 'Inter on the web': 'a Ɓ Ɗ ɓ ɗ' });
});

test('decide: a letter drawn from its parts counts; every other class takes the system font or its own', (t) => {
  if (MISSING) return t.skip(MISSING);
  const vi = list.find((l) => l.code === 'vi');
  const { letters } = exemplars(vi);
  // Without the precomposed ệ but with e, the circumflex and the dot below, Vietnamese is covered.
  const c = made([...letters, 'ệ']);
  for (const fam of Object.values(c)) for (const set of [fam.phones, fam.web]) set.delete(0x1ec7);
  assert.equal(decide(vi, c).heading, 'Chakra Petch');
  assert.equal(decide(vi, c).lacks, undefined);
  const ar = list.find((l) => l.code === 'ar');
  const arabic = made(exemplars(ar).letters);
  assert.deepEqual(decide(ar, arabic), { class: 'arabic', heading: 'Noto Kufi Arabic', body: 'system' });
  // Noto Kufi Arabic lacking a letter Arabic needs: the system font, which lacks none, takes the headings.
  arabic['Noto Kufi Arabic'].web.delete(0x628);
  assert.deepEqual(decide(ar, arabic), { class: 'arabic', heading: 'system', body: 'system' });
  const hi = decide(list.find((l) => l.code === 'hi'), c);
  assert.deepEqual(hi, { class: 'indic', heading: 'system', body: 'system' });
});

test('exemplars: CLDR main letters in both cases; the pseudo-locales take English', (t) => {
  if (MISSING) return t.skip(MISSING);
  const en = exemplars(list.find((l) => l.code === 'en'));
  for (const c of 'azAZ') assert.ok(en.letters.includes(c), c);
  const xa = exemplars(list.find((l) => l.code === 'en-XA'));
  assert.deepEqual(xa.letters, en.letters);
  const tr = exemplars(list.find((l) => l.code === 'tr'));
  assert.ok(tr.letters.includes('İ') && tr.letters.includes('ı'), 'Turkish dotted and dotless i in both cases');
});

test("the coverage table: i18n/locales.json `fonts` is what the shipped fonts and CLDR say", (t) => {
  if (MISSING) return t.skip(MISSING);
  const decided = withFonts(list, familyCoverage());
  for (let i = 0; i < list.length; i += 1) assert.deepEqual(list[i].fonts, decided[i].fonts, list[i].code);
  const f = (code) => list.find((l) => l.code === code).fonts;
  // DESIGN 6.1's findings, as the fonts stand now.
  assert.equal(f('en').heading, 'Chakra Petch');
  for (const code of ['ve', 'ha']) assert.equal(f(code).heading, 'Inter', code);
  for (const code of ['ru', 'el', 'sr', 'kk']) assert.deepEqual([f(code).heading, f(code).body], ['Inter', 'Inter'], code);
  for (const code of ['ar', 'fa', 'ps', 'ckb']) assert.deepEqual([f(code).heading, f(code).body, f(code).lacks], ['Noto Kufi Arabic', 'system', undefined], code);
  assert.deepEqual([f('ur').heading, f('ur').body, f('ur').lacks], ['Noto Nastaliq Urdu', 'Noto Nastaliq Urdu', undefined]);
  // Every Latin, Cyrillic and Greek body is Inter, and Inter lacks nothing on phones for any of them.
  for (const l of list.filter((x) => ['latin', 'cyrillic-greek'].includes(x.fonts.class))) {
    assert.equal(l.fonts.body, 'Inter', l.code);
    assert.ok(!Object.keys(l.fonts.lacks ?? {}).some((k) => k === 'Inter' || k === 'Inter on phones'), `${l.code}: ${JSON.stringify(l.fonts.lacks)}`);
  }
});

test('i18n/locales.json keeps its layout: one language per line', () => {
  assert.equal(formatLocales(list), fs.readFileSync(localesPath(), 'utf8'));
});

test('the budgets of DESIGN 6.3: Noto Kufi Arabic under 1 MB, Noto Nastaliq Urdu under 1.5 MB', () => {
  assert.deepEqual(
    BUDGETS.map((b) => [b.family, b.max]),
    [
      ['Noto Kufi Arabic', 1_000_000],
      ['Noto Nastaliq Urdu', 1_500_000],
    ],
  );
  for (const b of budgets()) assert.ok(b.ok && b.present, `${b.family}: ${b.bytes} bytes`);
  const lines = [];
  assert.equal(main(['--budget'], (s) => lines.push(s), (s) => lines.push(s)), 0);
  assert.equal(lines.length, 2);
});

test('assets/fonts/SOURCES.md lists every font file of both apps with its hash, and the apps carry the same files', () => {
  assert.deepEqual(fileProblems(), []);
});

test('--check passes on the repository', (t) => {
  if (MISSING) return t.skip(MISSING);
  const err = [];
  assert.equal(main(['--check'], () => {}, (s) => err.push(s)), 0, err.join('\n'));
});
