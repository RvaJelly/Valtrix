// The step counter's days (src/lib/health/days.ts, PLAN H1): the phone's calendar days across midnight, a time-zone
// change and a clock change; the 7- and 30-day windows; Health Connect's buckets; the 10-minute rule; typed days
// against the phone's count.
import assert from 'node:assert/strict';
import { afterEach, describe, test } from 'node:test';

import {
  bucketDay,
  entriesOf,
  FIRST_SYNC_DAYS,
  isTyped,
  localDay,
  planSync,
  startOfLocalDay,
  SYNC_DAYS,
  syncRange,
  throttled,
} from '@/lib/health/days';

const zone = process.env.TZ;
function inZone(tz: string) {
  process.env.TZ = tz;
}
afterEach(() => {
  if (zone === undefined) delete process.env.TZ;
  else process.env.TZ = zone;
});

describe('the phone’s calendar day', () => {
  test('a minute before and at midnight in Johannesburg', () => {
    inZone('Africa/Johannesburg');
    assert.equal(localDay(new Date('2026-12-17T21:59:00Z')), '2026-12-17');
    assert.equal(localDay(new Date('2026-12-17T22:00:00Z')), '2026-12-18');
  });

  test('the same moment after the phone moved to another time zone', () => {
    const moment = new Date('2026-12-17T22:30:00Z');
    inZone('Africa/Johannesburg');
    assert.equal(localDay(moment), '2026-12-18');
    inZone('America/New_York');
    assert.equal(localDay(moment), '2026-12-17');
    inZone('Asia/Tokyo');
    assert.equal(localDay(moment), '2026-12-18');
  });

  test('a day starts at local midnight, also on the day the clocks change', () => {
    inZone('Europe/London');
    // Clocks go forward at 01:00 on 29 March 2026: the day is 23 hours long.
    const after = new Date('2026-03-29T12:00:00Z');
    assert.equal(startOfLocalDay(after).toISOString(), '2026-03-29T00:00:00.000Z');
    assert.equal(startOfLocalDay(after, 1).toISOString(), '2026-03-29T23:00:00.000Z');
    assert.equal(localDay(startOfLocalDay(after, 1)), '2026-03-30');
  });

  test('the range starts at the local midnight of its first day', () => {
    inZone('Africa/Johannesburg');
    const now = new Date('2026-12-17T07:00:00Z');
    const range = syncRange(now, false);
    assert.equal(range.from.toISOString(), '2026-12-10T22:00:00.000Z');
    assert.equal(range.to, now);
    inZone('America/New_York');
    assert.equal(syncRange(now, false).from.toISOString(), '2026-12-11T05:00:00.000Z');
  });
});

describe('the windows', () => {
  test('7 days on every sync, ending today', () => {
    inZone('Africa/Johannesburg');
    const range = syncRange(new Date('2026-12-17T07:00:00Z'), false);
    assert.equal(range.days.length, SYNC_DAYS);
    assert.deepEqual(range.days, ['2026-12-11', '2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17']);
  });

  test('30 days at the first connection, across a month', () => {
    inZone('Africa/Johannesburg');
    const range = syncRange(new Date('2026-12-17T07:00:00Z'), true);
    assert.equal(range.days.length, FIRST_SYNC_DAYS);
    assert.equal(range.days[0], '2026-11-18');
    assert.equal(range.days.at(-1), '2026-12-17');
  });

  test('a day asked for again stretches the window back to it, never past 30 days', () => {
    inZone('Africa/Johannesburg');
    const now = new Date('2026-12-17T07:00:00Z');
    assert.equal(syncRange(now, false, ['2026-12-01']).days[0], '2026-12-01');
    assert.equal(syncRange(now, false, ['2026-12-15']).days.length, SYNC_DAYS);
    assert.equal(syncRange(now, false, ['2026-10-01']).days.length, FIRST_SYNC_DAYS);
  });
});

describe('Health Connect’s buckets', () => {
  test('a bucket counts for the local date it starts on', () => {
    assert.equal(bucketDay('2026-12-17T00:00'), '2026-12-17');
    assert.equal(bucketDay('2026-12-17T00:00:00'), '2026-12-17');
    assert.equal(bucketDay('yesterday'), null);
    assert.equal(bucketDay(undefined), null);
  });

  test('the days to save: in the range, counted, whole and within limits', () => {
    inZone('Africa/Johannesburg');
    const range = syncRange(new Date('2026-12-17T07:00:00Z'), false);
    const totals = { '2026-12-09': 5000, '2026-12-12': 0, '2026-12-15': 6420.4, '2026-12-16': 250000, '2026-12-17': 312 };
    assert.deepEqual(entriesOf(totals, range), [
      { day: '2026-12-15', steps: 6420 },
      { day: '2026-12-16', steps: 200000 },
      { day: '2026-12-17', steps: 312 },
    ]);
  });

  test('a day asked from the phone again is sent with 0 when the phone counted nothing', () => {
    inZone('Africa/Johannesburg');
    const range = syncRange(new Date('2026-12-17T07:00:00Z'), false, ['2026-12-12', '2026-12-14']);
    const totals = { '2026-12-12': 0, '2026-12-15': 6420 };
    assert.deepEqual(entriesOf(totals, range, ['2026-12-12', '2026-12-14']), [
      { day: '2026-12-12', steps: 0 },
      { day: '2026-12-14', steps: 0 },
      { day: '2026-12-15', steps: 6420 },
    ]);
  });
});

describe('the 10-minute rule', () => {
  const now = new Date('2026-12-17T07:00:00Z');
  test('never tried, or tried 10 minutes ago or longer: read', () => {
    assert.equal(throttled(null, now), false);
    assert.equal(throttled('2026-12-17T06:50:00Z', now), false);
    assert.equal(throttled('2026-12-16T07:00:00Z', now), false);
  });
  test('tried less than 10 minutes ago: wait', () => {
    assert.equal(throttled('2026-12-17T06:50:01Z', now), true);
    assert.equal(throttled('2026-12-17T07:00:00Z', now), true);
  });
  test('a clock set back, or nothing readable: read', () => {
    assert.equal(throttled('2026-12-17T07:05:00Z', now), false);
    assert.equal(throttled('soon', now), false);
  });
});

describe('typed days against the phone’s count', () => {
  const entries = [
    { day: '2026-12-13', steps: 9000 },
    { day: '2026-12-14', steps: 7000 },
    { day: '2026-12-15', steps: 6420 },
    { day: '2026-12-16', steps: 8100 },
    { day: '2026-12-17', steps: 312 },
  ];
  const saved = {
    '2026-12-13': { steps: 5000, steps_source: 'manual' as const }, // typed
    '2026-12-14': { steps: 0, steps_source: 'manual' as const }, // water only
    '2026-12-15': { steps: 6420, steps_source: 'health' as const }, // the phone's, unchanged
    '2026-12-16': { steps: 7900, steps_source: 'health' as const }, // the phone's, grown
  };

  test('a typed day is the person’s; a row with 0 steps is not', () => {
    assert.equal(isTyped(saved['2026-12-13']), true);
    assert.equal(isTyped(saved['2026-12-14']), false);
    assert.equal(isTyped(saved['2026-12-15']), false);
    assert.equal(isTyped(undefined), false);
  });

  test('typed days and unchanged days are not sent; new and grown days are', () => {
    assert.deepEqual(
      planSync(entries, saved).map((e) => e.day),
      ['2026-12-14', '2026-12-16', '2026-12-17'],
    );
  });

  test('“Use my phone’s count” sends a typed day', () => {
    assert.deepEqual(
      planSync(entries, saved, ['2026-12-13']).map((e) => e.day),
      ['2026-12-13', '2026-12-14', '2026-12-16', '2026-12-17'],
    );
  });

  test('today is sent unchanged, so its sync time stays the last sync’s; a typed today is not', () => {
    const same = { ...saved, '2026-12-17': { steps: 312, steps_source: 'health' as const } };
    assert.deepEqual(
      planSync(entries, same).map((e) => e.day),
      ['2026-12-14', '2026-12-16'],
    );
    assert.deepEqual(
      planSync(entries, same, [], '2026-12-17').map((e) => e.day),
      ['2026-12-14', '2026-12-16', '2026-12-17'],
    );
    const typedToday = { ...saved, '2026-12-17': { steps: 500, steps_source: 'manual' as const } };
    assert.deepEqual(
      planSync(entries, typedToday, [], '2026-12-17').map((e) => e.day),
      ['2026-12-14', '2026-12-16'],
    );
  });
});
