/// <reference types="node" />
// lib/progress.ts durationLabel (PLAN C3): how long a logged workout took, as CLDR's short units in the format locale
// (DESIGN 4.3), a formatted value that the line under a workout takes as an argument. No padded minutes ("1 h 05 min"
// before), a no-break space between number and unit as CLDR writes it.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';

process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { durationLabel } = await import('@/lib/progress');

activate('en', en, { formats: { ...KEPT }, device: { region: null, hourCycle: null, firstDay: null } });

const START = '2026-11-20T06:00:00Z';
const after = (minutes: number) => new Date(Date.parse(START) + minutes * 60_000).toISOString();

test('minutes, hours and both, in short units with a no-break space', () => {
  assert.equal(durationLabel(START, after(48)), '48 min');
  assert.equal(durationLabel(START, after(65)), '1 h 5 min');
  assert.equal(durationLabel(START, after(120)), '2 h');
});

test('seconds round to the nearest minute', () => {
  assert.equal(durationLabel(START, new Date(Date.parse(START) + 47 * 60_000 + 31_000).toISOString()), '48 min');
});

test('a finish before the start reads as no time, and an unreadable time as a dash', () => {
  assert.equal(durationLabel(START, after(-5)), durationLabel(START, START));
  assert.equal(durationLabel(START, 'not a time'), '–');
});
