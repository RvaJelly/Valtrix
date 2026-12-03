// Search folding and the cached collator (DESIGN 4.9): Turkish dotted and dotless i, width, digits, accents, and
// the code-point fallback where Intl.Collator is missing.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { clearCollators, collator, fold, matches } from '../core/fold.ts';
import { computeTextTables } from '../tools/lib/text-tables.mjs';

const T = computeTextTables();

test('Turkish and Azerbaijani: I is the capital of ı, İ the capital of i', () => {
  assert.equal(fold('İSTANBUL', 'tr', T), 'istanbul');
  assert.equal(fold('ISPARTA', 'tr', T), 'ısparta');
  assert.equal(fold('ISPARTA', 'az', T), 'ısparta');
  assert.equal(fold('ISPARTA', 'en', T), 'isparta');
  assert.equal(fold('İzmir', 'en', T), 'izmir');
  assert.equal(matches('istanbul', 'İstanbul', 'tr', T), true);
  assert.equal(matches('isparta', 'ISPARTA', 'tr', T), false, 'dotted i does not find dotless I in Turkish');
  assert.equal(matches('ısparta', 'ISPARTA', 'tr', T), true);
  assert.equal(matches('isparta', 'ISPARTA', 'en', T), true);
});

test('width, digits and compatibility forms fold to plain ones', () => {
  assert.equal(fold('ＡＢＣ１２３', 'ja', T), 'abc123');
  assert.equal(fold('٣٤ كجم', 'ar', T), '34 كجم');
  assert.equal(fold('۱۲', 'fa', T), '12');
  assert.equal(fold('१२', 'hi', T), '12');
  assert.equal(fold('ﻻ', 'ar', T), 'لا');
  assert.equal(matches('12', 'Set ١٢', 'ar', T), true);
});

test('accents, case, ß and final sigma', () => {
  assert.equal(fold('Crème Brûlée', 'fr', T), 'creme brulee');
  assert.equal(fold('Straße', 'de', T), 'strasse');
  assert.equal(fold('ΣΟΦΟΣ', 'el', T), 'σοφοσ');
  assert.equal(fold('Tshivenḓa', 've', T), 'tshivenda');
  assert.equal(matches('creme', 'Crème brûlée', 'fr', T), true);
  assert.equal(matches('brulee creme', 'Crème brûlée', 'fr', T), true, 'every word, any order');
  assert.equal(matches('', 'anything', 'en', T), true);
  assert.equal(matches('xyz', 'Crème', 'fr', T), false);
});

test('collator: one per locale and options, cached; root sorts own names', () => {
  clearCollators();
  const a = collator('sv');
  assert.equal(collator('sv'), a);
  assert.notEqual(collator('sv', { numeric: true }), a);
  assert.equal(a.native, true);
  assert.deepEqual(['ö', 'z', 'a'].sort(collator('sv').compare), ['a', 'z', 'ö']);
  assert.deepEqual(['ö', 'z', 'a'].sort(collator('de').compare), ['a', 'ö', 'z']);
  const own = ['isiZulu', 'Afrikaans', 'Ελληνικά', 'Deutsch', 'العربية', 'English'];
  assert.deepEqual([...own].sort(collator('root').compare), ['Afrikaans', 'Deutsch', 'English', 'isiZulu', 'Ελληνικά', 'العربية']);
  assert.deepEqual(['item 10', 'item 9'].sort(collator('en', { numeric: true }).compare), ['item 9', 'item 10']);
});

test('without Intl.Collator the order is the folded key, then the text', () => {
  const saved = globalThis.Intl;
  try {
    globalThis.Intl = {};
    clearCollators();
    const s = collator('fr', undefined, T);
    assert.equal(s.native, false);
    assert.deepEqual(['b', 'É', 'a', 'e', 'Ａ'].sort(s.compare), ['a', 'Ａ', 'b', 'e', 'É']);
    const raw = collator('fr');
    assert.equal(raw.native, false);
    assert.deepEqual(['B', 'a'].sort(raw.compare), ['a', 'B']);
  } finally {
    globalThis.Intl = saved;
    clearCollators();
  }
});
