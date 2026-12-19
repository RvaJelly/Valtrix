/// <reference types="node" />
// lib/progress.ts signedUnit (PLAN C3, M2c): a change with its sign and its unit from CLDR's unit pattern (DESIGN 4.4),
// fmt().unit with its sign option, the argument of the body weight change line and of a measurement row's change
// column. English keeps the real minus sign (U+2212) the app wrote by hand, and CLDR's no-break space before the unit.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';

process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { signedUnit } = await import('@/lib/progress');
const { signedNumber, unitText } = await import('@/lib/format');
const { fmt } = await import('@/i18n/runtime');

activate('en', en, { formats: { ...KEPT }, device: { region: null, hourCycle: null, firstDay: null } });

test('body weight: a loss and a gain, in kilograms or pounds, to one decimal', () => {
  assert.equal(signedUnit(-1.8, 'kilogram', 1), '−1.8 kg');
  assert.equal(signedUnit(1.2, 'kilogram', 1), '+1.2 kg');
  assert.equal(signedUnit(-4, 'pound', 1), '−4 lb');
  assert.equal(signedUnit(2.25, 'pound', 1), '+2.3 lb');
});

test('measurements: to two decimals, in centimetres or inches', () => {
  assert.equal(signedUnit(-1.5, 'centimeter', 2), '−1.5 cm');
  assert.equal(signedUnit(0.5, 'centimeter', 2), '+0.5 cm');
  assert.equal(signedUnit(-3, 'centimeter', 2), '−3 cm');
  assert.equal(signedUnit(-1.1811, 'inch', 2), '−1.18 in');
  assert.equal(signedUnit(0.19685, 'inch', 2), '+0.2 in');
});

test('a change too small to show keeps a sign, as signedNumber gives it: the sign of the size shown', () => {
  assert.equal(signedUnit(0.004, 'centimeter', 2), '+0 cm');
  assert.equal(signedUnit(-0.004, 'centimeter', 2), '+0 cm');
});

// In other format locales the sign is there, as signedNumber writes it, inside the unit's own pattern: what fmt().unit
// gives with the sign option, with no text taken apart.
const LOCALES: { lang: string; region: string; digits: string | null }[] = [
  { lang: 'en', region: 'US', digits: null },
  { lang: 'de', region: 'DE', digits: null },
  { lang: 'fr', region: 'FR', digits: null },
  { lang: 'ar', region: 'EG', digits: 'arab' },
  { lang: 'hi', region: 'IN', digits: 'deva' },
  { lang: 'ja', region: 'JP', digits: null },
];

function packOf(lang: string): unknown {
  return JSON.parse(readFileSync(new URL(`../../../i18n/data/cldr/${lang}.json`, import.meta.url), 'utf8'));
}

for (const l of LOCALES) {
  test(`the sign survives in ${l.lang}-${l.region}${l.digits ? ` with ${l.digits} digits` : ''}`, () => {
    const dir = l.lang === 'ar' ? 'rtl' : 'ltr';
    const bundle = { v: 1, locale: l.lang, dir, hash: en.hash, messages: en.messages, format: packOf(l.lang) };
    activate(l.lang, bundle as unknown as typeof en, {
      formats: { region: l.region, hourCycle: null, firstDay: null, digits: l.digits },
      device: { region: null, hourCycle: null, firstDay: null },
    });
    try {
      for (const [value, unit, decimals] of [
        [-1.8, 'kilogram', 1],
        [1.2, 'kilogram', 1],
        [-1234.5, 'centimeter', 2],
        [0.5, 'inch', 2],
      ] as const) {
        const signed = signedUnit(value, unit, decimals);
        const size = Math.round(Math.abs(value) * 10 ** decimals) / 10 ** decimals;
        assert.notEqual(signed, unitText(size, unit), `${value} ${unit}`);
        assert.ok(signed.includes(signedNumber(value, decimals, 'always')), `${signed} has ${signedNumber(value, decimals, 'always')}`);
        if (l.lang !== 'en') assert.equal(signed, fmt().unit(value < 0 ? -size : size, unit, 'short', { sign: 'always' }));
      }
    } finally {
      activate('en', en, { formats: { ...KEPT }, device: { region: null, hourCycle: null, firstDay: null } });
    }
  });
}
