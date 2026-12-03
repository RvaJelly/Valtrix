// Plural categories (core/plural.ts, data/plurals.ts) against Node's Intl.PluralRules, which carries CLDR 48.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { I18N, localeList, requireCldr48 } from './fixtures/cldr/helpers.mjs';

requireCldr48();
const { pluralCategory, pluralCategories, operands } = await import('../core/plural.ts');
const { RULES } = await import('../data/plurals.ts');

test('Node carries CLDR 48.0', () => {
  assert.equal(process.versions.cldr, '48.0');
});

// Every locale with CLDR rules that Node's ICU resolves to itself (not to a fallback).
const intlLocales = Object.keys(RULES).filter((loc) => {
  if (/-X[AB]$/.test(loc)) return false;
  try {
    const got = new Intl.PluralRules(loc).resolvedOptions().locale;
    return got === loc || got.split('-')[0] === loc.split('-')[0];
  } catch {
    return false;
  }
});

test('Node knows most CLDR plural locales', () => {
  assert.ok(intlLocales.length >= 200, `only ${intlLocales.length} locales`);
});

test('integers 0 to 10,000 and 1,000,000 with its multiples equal Intl.PluralRules', () => {
  const big = [];
  for (let k = 1; k <= 20; k++) big.push(k * 1e6);
  big.push(1e8, 1e9, 1e12);
  for (const loc of intlLocales) {
    const pr = new Intl.PluralRules(loc);
    for (let n = 0; n <= 10000; n++) {
      const want = pr.select(n);
      const got = pluralCategory(loc, n);
      if (got !== want) assert.fail(`${loc} ${n}: ${got}, Intl says ${want}`);
    }
    for (const n of big) assert.equal(pluralCategory(loc, n), pr.select(n), `${loc} ${n}`);
  }
});

test('decimals with one to three visible fraction digits equal Intl.PluralRules', () => {
  const cases = [];
  for (let digits = 1; digits <= 3; digits++) {
    const step = 10 ** -digits;
    const top = digits === 1 ? 30 : digits === 2 ? 3 : 1.2;
    for (let i = 0; i * step <= top + step / 2; i++) cases.push([digits, (i * step).toFixed(digits)]);
    for (const x of [10.5, 21.25, 101.125, 1000.5, 1000000.25]) cases.push([digits, x.toFixed(digits)]);
  }
  for (const loc of intlLocales) {
    const rules = [1, 2, 3].map((d) => new Intl.PluralRules(loc, { minimumFractionDigits: d, maximumFractionDigits: d }));
    for (const [digits, text] of cases) {
      const want = rules[digits - 1].select(Number(text));
      const got = pluralCategory(loc, text);
      if (got !== want) assert.fail(`${loc} "${text}": ${got}, Intl says ${want}`);
    }
  }
});

test('a JavaScript number is shown as Intl.PluralRules shows it (at most three fraction digits)', () => {
  for (const loc of ['en', 'fr', 'pt-PT', 'ru', 'lv', 'ar', 'cy', 'pl', 'is', 'mk', 'br']) {
    if (!intlLocales.includes(loc)) continue;
    const pr = new Intl.PluralRules(loc);
    for (const n of [0.1, 0.5, 1.5, 1.25, 1.2345, 1.0005, 2.1, 21.1, 0.01, 1e-7, -1, -1.5, -21]) {
      assert.equal(pluralCategory(loc, n), pr.select(n), `${loc} ${n}`);
    }
  }
});

test('the counts 0, 1, 2, 3, 11, 100, 101 and 1.5 in ar, ru, pl, cy and lv', () => {
  const counts = [0, 1, 2, 3, 11, 100, 101, 1.5];
  const want = {
    ar: ['zero', 'one', 'two', 'few', 'many', 'other', 'other', 'other'],
    ru: ['many', 'one', 'few', 'few', 'many', 'many', 'one', 'other'],
    pl: ['many', 'one', 'few', 'few', 'many', 'many', 'many', 'other'],
    cy: ['zero', 'one', 'two', 'few', 'other', 'other', 'other', 'other'],
    lv: ['zero', 'one', 'other', 'other', 'zero', 'zero', 'one', 'other'],
  };
  for (const [loc, cats] of Object.entries(want)) {
    const pr = new Intl.PluralRules(loc);
    counts.forEach((n, i) => {
      assert.equal(pluralCategory(loc, n), cats[i], `${loc} ${n}`);
      assert.equal(pr.select(n), cats[i], `Intl ${loc} ${n}`);
    });
  }
});

test('pluralCategories lists what Intl.PluralRules lists, in CLDR order', () => {
  const order = ['zero', 'one', 'two', 'few', 'many', 'other'];
  for (const loc of intlLocales) {
    const want = new Intl.PluralRules(loc).resolvedOptions().pluralCategories;
    const got = pluralCategories(loc);
    assert.deepEqual([...got].sort(), [...want].sort(), loc);
    assert.deepEqual(got, [...got].sort((a, b) => order.indexOf(a) - order.indexOf(b)), `${loc} order`);
  }
});

test('compact numbers take the compact exponent as an operand (DESIGN 1.8)', () => {
  // Hand-written from the CLDR 48 rules ("many: e = 0 and i != 0 and i % 1000000 = 0 and v = 0 or e != 0..5").
  const cases = [
    ['fr', '1c6', 'many'], ['fr', '1.5c6', 'many'], ['fr', '2c6', 'many'], ['fr', '1c3', 'other'], ['fr', '1.2c3', 'other'],
    ['fr', '1000000', 'many'], ['fr', '1500000', 'other'], ['es', '1c6', 'many'], ['es', '1.2c6', 'many'],
    ['es', '1c3', 'other'], ['it', '1c6', 'many'], ['pt-PT', '1c6', 'many'], ['ca', '2c6', 'many'],
    ['en', '1.2c3', 'other'], ['en', '1c3', 'other'], ['ru', '1.2c3', 'many'], ['ru', '1c3', 'many'],
    ['de', '1c6', 'other'], ['ar', '1.5c3', 'other'], ['he', '1c6', 'other'],
  ];
  for (const [loc, operand, want] of cases) assert.equal(pluralCategory(loc, operand), want, `${loc} ${operand}`);
  assert.deepEqual(operands('1.2c3'), { n: 1200, i: 1200, v: 0, w: 0, f: 0, t: 0, e: 3 });
  assert.deepEqual(operands('1.50'), { n: 1.5, i: 1, v: 2, w: 1, f: 50, t: 5, e: 0 });
  assert.deepEqual(operands(-21), { n: 21, i: 21, v: 0, w: 0, f: 0, t: 0, e: 0 });
});

test('every app language has rules; rw takes Swahili\'s, the pseudo-locales their sources\'', () => {
  const list = localeList();
  const categories = JSON.parse(fs.readFileSync(path.join(I18N, 'data/plural-categories.json'), 'utf8'));
  for (const l of list) {
    assert.ok(RULES[l.code], `${l.code} has no rule`);
    assert.deepEqual(categories[l.code], pluralCategories(l.code), l.code);
    if (l.pluralFrom) assert.equal(RULES[l.code], RULES[l.pluralFrom], `${l.code} from ${l.pluralFrom}`);
  }
  assert.equal(RULES.rw, RULES.sw);
  assert.equal(RULES['en-XA'], RULES.en);
  assert.equal(RULES['ar-XB'], RULES.ar);
  for (const n of [0, 1, 2, 5, 1.5]) assert.equal(pluralCategory('rw', n), pluralCategory('sw', n));
});

test('locale codes resolve by their subtags; an unknown language is "other"', () => {
  assert.equal(pluralCategory('pt-BR', 0), 'one');
  assert.equal(pluralCategory('pt-PT', 0), 'other');
  assert.equal(pluralCategory('pt_br', 0), 'one');
  assert.equal(pluralCategory('en-ZA', 1), 'one');
  assert.equal(pluralCategory('zh-Hant-TW', 1), 'other');
  assert.equal(pluralCategory('qqq', 1), 'other');
  assert.deepEqual(pluralCategories('qqq'), ['other']);
  assert.equal(pluralCategory('en', Number.NaN), 'other');
  assert.equal(pluralCategory('en', 'abc'), 'other');
});
