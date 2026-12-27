/// <reference types="node" />
// The words of a planned exercise and of the plan's days (PLAN K2): in English, region ZA, the line under an exercise
// on a workout's page and the days a workout is done read as before Release C, byte for byte. Each is compared with
// the code at the train base, copied below as BEFORE.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate, t } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { restLabel, type WeightUnit } from '@/lib/units';

process.env.TZ = 'Africa/Johannesburg';
// lib/plan.ts makes the Supabase client when it loads, which needs an address and a key; nothing is sent.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { daysArgs, daysLabel, kindArgs, repsArgs, weightArgs } = await import('@/lib/plan');
activate('en', en, { formats: { ...KEPT }, device: { region: null, hourCycle: null, firstDay: null } });

// ---------------------------------------------------------------------------------------------------------------
// The code at the train base (workouts/[id].tsx prescription, lib/plan.ts daysLabel, lib/units.ts weightLabel).

function weightLabel(weight: string, written: WeightUnit, mine: WeightUnit): { value: string; also?: string } {
  const text = weight.trim();
  const numbers = /^(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?$/.exec(text);
  if (!numbers) return { value: weight };
  const value = `${text} ${written}`;
  if (written === mine) return { value };
  const convert = (n: string) => {
    const amount = Number(n.replace(',', '.'));
    return mine === 'lb' ? Math.round(amount * 2.20462) : Math.round((amount / 2.20462) * 2) / 2;
  };
  const low = convert(numbers[1]);
  return { value, also: `≈ ${numbers[2] ? `${low}–${convert(numbers[2])}` : low} ${mine}` };
}

const BEFORE = {
  prescription(
    sets: number,
    reps: string,
    weight: string | null,
    rest: number | null,
    written: WeightUnit,
    mine: WeightUnit,
  ) {
    const parts = [reps ? `${sets} × ${reps}` : sets === 1 ? '1 set' : `${sets} sets`];
    if (weight) {
      const w = weightLabel(weight, written, mine);
      parts.push(w.also ? `${w.value} (${w.also})` : w.value);
    }
    if (rest != null) parts.push(`${restLabel(rest)} rest`);
    return parts.join(' · ');
  },
  daysLabel(weekdays: number[]) {
    const short = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    if (!weekdays.length) return 'Any day';
    if (weekdays.length === 7) return 'Every day';
    const names = [...weekdays].sort((a, b) => a - b).map((d) => short[d - 1] ?? '');
    return names.length === 1 ? names[0] : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
  },
};

// The text as read: without the marks that isolate each text argument (first-strong isolate and its end).
const unmarked = (s: string) => s.replace(/[\u2068\u2069]/g, '');

// As workouts/[id].tsx builds the line.
function prescription(
  sets: number,
  reps: string,
  weight: string | null,
  rest: number | null,
  written: WeightUnit,
  mine: WeightUnit,
) {
  return t('client.workouts.workout.line', {
    sets: reps ? 'reps' : 'none',
    setCount: sets,
    ...repsArgs(reps),
    ...weightArgs(weight, written, mine),
    rest: rest != null ? 'yes' : 'no',
    restTime: rest != null ? restLabel(rest) : '',
  });
}

const REPS = [
  '',
  '8',
  '12',
  '8-12',
  '8–12',
  '10 reps',
  '1 rep',
  '1 reps',
  '10 rep',
  'AMRAP',
  '30 s each side',
  '8 - 12',
  '012',
];
const WEIGHTS = [null, '40', '17.5', '2.25', '20-25', '20 – 25', '40,5', 'light band', 'bodyweight + 10'];
const UNITS: [WeightUnit, WeightUnit][] = [
  ['kg', 'kg'],
  ['kg', 'lb'],
  ['lb', 'kg'],
];

test('the line under a planned exercise reads as before in English', () => {
  for (const sets of [1, 4])
    for (const reps of REPS)
      for (const weight of WEIGHTS)
        for (const [written, mine] of UNITS)
          for (const rest of [null, 0, 45, 90, 120]) {
            assert.equal(
              unmarked(prescription(sets, reps, weight, rest, written, mine)),
              BEFORE.prescription(sets, reps, weight, rest, written, mine),
              JSON.stringify({ sets, reps, weight, written, mine, rest }),
            );
          }
});

test('reps that are a number or a range are numbers; anything else stays as typed', () => {
  assert.deepEqual(
    { ...repsArgs('8–12') },
    { reps: 'range', repsUnit: 'none', repsCount: 0, repsFrom: 8, repsTo: 12, repsText: '' },
  );
  assert.equal(repsArgs('10 reps').reps, 'number');
  assert.equal(repsArgs('1 reps').reps, 'text');
  assert.equal(repsArgs('AMRAP').repsText, 'AMRAP');
});

test('the days a workout is done read as before in English (region ZA)', () => {
  for (const days of [[], [1], [3, 1], [1, 3, 5], [7, 6], [1, 2, 3, 4, 5, 6, 7], [2, 4, 6, 7]]) {
    assert.equal(unmarked(daysLabel(days)), BEFORE.daysLabel(days), JSON.stringify(days));
  }
  assert.deepEqual({ ...daysArgs([]) }, { days: 'any', dayList: '' });
});

test('muscle group and equipment are codes of one message', () => {
  assert.equal(t('client.workouts.workout.kind', kindArgs('chest', 'dumbbell')!), 'Chest · Dumbbell');
  assert.equal(t('client.workouts.workout.kind', kindArgs('full_body', 'other')!), 'Full body · Other');
  assert.equal(t('client.workouts.workout.kind', kindArgs('neck', 'none')!), 'Bodyweight');
  assert.equal(kindArgs('neck', 'rope'), null);
});
