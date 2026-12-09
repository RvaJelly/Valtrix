/// <reference types="node" />
// lib/progress.ts recordLabel (PLAN C3): a new personal best under a logged workout ("New bests"), one message for each
// kind with the weights as formatted text arguments (DESIGN 1.7, 4.4). The base fixture's client_records answers no
// rows, so no screen state of the harness shows these lines (e2e/fixtures/coach-records.mjs); this holds their English.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';

process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { recordLabel } = await import('@/lib/progress');

activate('en', en, { formats: { ...KEPT }, device: { region: null, hourCycle: null, firstDay: null } });

// The words as the base wrote them, with the invisible marks that isolate a text argument left out.
const words = (s: string) => s.replace(/[⁦-⁩]/g, '');
const best = (kind: 'weight' | 'e1rm' | 'reps', value: number, previous: number, reps: number | null = null) => ({
  exercise_name: 'Goblet squat',
  kind,
  value,
  reps,
  previous,
});

test('the heaviest weight, with its reps or without', () => {
  assert.equal(words(recordLabel(best('weight', 65, 62.5, 6), 'kg')), 'Heaviest: 65 kg × 6 (was 62.5 kg)');
  assert.equal(words(recordLabel(best('weight', 65, 62.5), 'kg')), 'Heaviest: 65 kg (was 62.5 kg)');
  assert.equal(words(recordLabel(best('weight', 65, 62.5, 1), 'kg')), 'Heaviest: 65 kg × 1 (was 62.5 kg)');
});

test('the estimated one-rep max, rounded to 0.5 kg or to 1 lb', () => {
  assert.equal(words(recordLabel(best('e1rm', 80.2, 77.4), 'kg')), 'Best one-rep max (estimated): 80 kg (was 77.5 kg)');
  assert.equal(words(recordLabel(best('e1rm', 80, 77.5), 'lb')), 'Best one-rep max (estimated): 176 lb (was 171 lb)');
});

test('most reps, as numbers', () => {
  assert.equal(recordLabel(best('reps', 22, 20), 'kg'), 'Most reps: 22 (was 20)');
  assert.equal(recordLabel(best('reps', 1200, 999), 'kg'), 'Most reps: 1 200 (was 999)');
});

test('the weights are isolated text arguments', () => {
  assert.equal(recordLabel(best('weight', 65, 62.5, 6), 'kg'), 'Heaviest: ⁨65 kg⁩ × 6 (was ⁨62.5 kg⁩)');
});
