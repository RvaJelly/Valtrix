/// <reference types="node" />
// lib/progress.ts recordArgs (PLAN C3): a new personal best under a logged workout ("New bests"): log.recordLine and
// log.recordSpoken choose the words by the record's kind, with the weights as formatted text arguments and the counts
// as numbers (DESIGN 1.7, 1.9, 4.4), so no message takes another message's words as an argument. The base fixture's
// client_records answers no rows, so no screen state of the harness shows these lines (e2e/fixtures/coach-records.mjs);
// this holds their English.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate, t } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';

process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { recordArgs } = await import('@/lib/progress');

activate('en', en, { formats: { ...KEPT }, device: { region: null, hourCycle: null, firstDay: null } });

// The words as the base wrote them, with the invisible marks that isolate a text argument left out.
const words = (s: string) => s.replace(/[⁦-⁩]/g, '');
// The row's line with the exercise's isolated name taken off the front: the best as the base wrote it.
const recordLabel = (r: ReturnType<typeof best>, unit: 'kg' | 'lb') =>
  t('coach.records.log.recordLine', { exercise: r.exercise_name, ...recordArgs(r, unit) }).replace('⁨Goblet squat⁩ · ', '');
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

test('the spoken row: the exercise, the best and the day', () => {
  const r = best('weight', 65, 62.5, 6);
  assert.equal(
    words(t('coach.records.log.recordSpoken', { exercise: r.exercise_name, ...recordArgs(r, 'kg'), day: '2026-11-12' }))
      // CLDR's no-break spaces, between a number and its unit and between the day and the month.
      .replace(/\u00a0/g, ' '),
    'Goblet squat, Heaviest: 65 kg × 6 (was 62.5 kg), 12 Nov',
  );
});
