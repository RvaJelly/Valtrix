/// <reference types="node" />
// lib/progress.ts signedUnit (PLAN C3): a change with its sign and its unit from CLDR's unit pattern (DESIGN 4.4), the
// argument of the body weight change line and of a measurement row's change column. English keeps the real minus
// sign (U+2212) the app wrote by hand, and CLDR's no-break space before the unit.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';

process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { signedUnit } = await import('@/lib/progress');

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
