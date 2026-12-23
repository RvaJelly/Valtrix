/// <reference types="node" />
// "This year" on the coach's Calendar and money pages (PLAN M4a): the week's label (app/(app)/(tabs)/calendar.tsx) and
// lib/paid.ts yearOf() ask lib/format.ts sameYear(), which compares years where dates are shown: in the format zone
// when there is one, else on the phone's clock. The week here crosses New Year in Johannesburg while the phone's clock,
// on UTC, is still in the old year.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import { applyFormats, fmt, formatPrefs } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import { sameYear } from '@/lib/format';

// lib/paid.ts makes the Supabase client when it loads, which needs an address and a key; nothing is sent.
process.env.EXPO_PUBLIC_SUPABASE_URL ??= 'http://127.0.0.1:54321';
process.env.EXPO_PUBLIC_SUPABASE_KEY ??= 'test';
const { yearOf } = await import('@/lib/paid');

process.env.TZ = 'UTC';
const ZONE = 'Africa/Johannesburg';

// Monday 28 December 2026 to Sunday 3 January 2027, each day at its start in Johannesburg (22:00 UTC the day before).
const week = Array.from({ length: 7 }, (_, i) => new Date(Date.UTC(2026, 11, 27 + i, 22)));
// 00:30 on 1 January 2027 in Johannesburg, 22:30 on 31 December 2026 on the phone.
const NOW = new Date('2026-12-31T22:30:00Z');

// The formats with nothing chosen, dates shown in a zone (null: the phone's).
function showIn(zone: string | null) {
  applyFormats({ ...KEPT });
  if (zone) Object.assign(formatPrefs(), { timeZone: zone });
}

test('a week across New Year in Johannesburg, on a phone whose clock is on UTC', () => {
  assert.equal(NOW.getFullYear(), 2026, 'the phone is still in the old year');
  showIn(ZONE);
  try {
    // Thursday 31 December is last year already; Friday 1 January to Sunday are this year.
    assert.deepEqual(week.map((d) => yearOf(d, NOW)), [
      'otherYear', 'otherYear', 'otherYear', 'otherYear', 'thisYear', 'thisYear', 'thisYear',
    ]);
    // The week's label takes its year from the last day: this year's, so none is shown.
    assert.equal(sameYear(week[6], NOW), true);
    // Each answer is the one the date itself shows.
    for (const d of week) assert.equal(/20\d\d/.test(fmt(NOW).date(d, 'medium')), yearOf(d, NOW) === 'otherYear', d.toISOString());
  } finally {
    showIn(null);
  }
});

test('with no format zone (the phones today) the phone’s clock decides, as before', () => {
  showIn(null);
  // On UTC the week's first five days still fall in 2026, as now does.
  assert.deepEqual(week.map((d) => yearOf(d, NOW)), [
    'thisYear', 'thisYear', 'thisYear', 'thisYear', 'thisYear', 'otherYear', 'otherYear',
  ]);
  assert.equal(sameYear(week[6], NOW), false);
  for (const d of week) assert.equal(yearOf(d, NOW), d.getFullYear() === NOW.getFullYear() ? 'thisYear' : 'otherYear');
});

test('the Calendar’s week label asks sameYear(), not the phone’s clock', () => {
  const source = readFileSync(new URL('../src/app/(app)/(tabs)/calendar.tsx', import.meta.url), 'utf8');
  assert.match(source, /const otherYear = !sameYear\(last, today\);/);
  assert.doesNotMatch(source, /getFullYear\(\) [!=]==/);
});
