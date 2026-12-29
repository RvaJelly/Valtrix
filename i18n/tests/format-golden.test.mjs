// English in region ZA gives today's outputs byte for byte (PLAN F1b, F1d; DESIGN 4.1, 4.3): every vector of
// golden.json, recorded from today's lib/format.ts, lib/units.ts and lib/money.ts (and the weekday letters of lib/days.ts
// and components/day-pick-sheet.tsx) by fixtures/cldr/record-golden.mjs, through the formatters; and the other
// locales, zones and digit systems recorded there from Node's Intl, as the on-device check page runs them (DESIGN 12.2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { I18N, pack, regions, requireCldr48, spaces, textOps } from './fixtures/cldr/helpers.mjs';

requireCldr48();
const { createFormatters } = await import('../core/format/index.ts');

const golden = JSON.parse(fs.readFileSync(path.join(I18N, 'tests/fixtures/cldr/golden.json'), 'utf8'));

function run(v) {
  const prefs = golden.prefs[v.prefs];
  const now = new Date(v.now);
  const f = createFormatters(pack(prefs.locale), regions, prefs, textOps, () => now);
  const args = v.args.map((a) => (a && typeof a === 'object' && 'date' in a ? new Date(a.date) : a && typeof a === 'object' && a.now === true ? now : a));
  return f[v.call](...args);
}

test('golden.json: recorded on CLDR 48 in Africa/Johannesburg, with today\'s English in ZA and other locales', () => {
  assert.equal(golden.v, 1);
  assert.equal(golden.recorded.cldr, '48.0');
  assert.equal(golden.recorded.tz, 'Africa/Johannesburg');
  assert.deepEqual(golden.prefs.ZA, { locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Africa/Johannesburg' });
  const sources = new Set(golden.vectors.filter((v) => v.match === 'exact').map((v) => v.from.split(' ')[0]));
  assert.deepEqual([...sources].sort(), ['components/day-pick-sheet.tsx', 'lib/days.ts', 'lib/format.ts', 'lib/money.ts', 'lib/social.ts', 'lib/units.ts']);
  // PLAN F1d: the timer, litres and narrow weekday names have vectors of both kinds; PLAN M4c: the two date styles.
  for (const [call, arg] of [['timer', null], ['unit', 'liter'], ['date', 'weekdayNarrow'], ['date', 'dayMonthYear'], ['date', 'dayMonthShortOrYear']]) {
    for (const match of ['exact', 'spaces']) {
      const some = golden.vectors.some((v) => v.match === match && v.call === call && (arg === null || v.args.includes(arg)));
      assert.ok(some, `${call} ${arg ?? ''} ${match}`);
    }
  }
  assert.ok(golden.vectors.filter((v) => v.match === 'exact').every((v) => v.prefs === 'ZA'));
  assert.ok(golden.vectors.some((v) => v.match === 'spaces' && golden.prefs[v.prefs].digits !== 'latn'));
  assert.equal(new Set(golden.vectors.map((v) => v.id)).size, golden.vectors.length);
});

test('English in ZA gives today\'s outputs byte for byte', () => {
  const failures = [];
  const vectors = golden.vectors.filter((v) => v.match === 'exact');
  for (const v of vectors) {
    const ours = run(v);
    if (ours !== v.expected) failures.push(`${v.id} ${v.from} ${v.call}(${JSON.stringify(v.args)}): ${JSON.stringify(ours)} ≠ today ${JSON.stringify(v.expected)}`);
  }
  if (failures.length) assert.fail(`${failures.length} of ${vectors.length} differ:\n${failures.join('\n')}`);
});

test('the other locales, zones and digit systems of the on-device vectors', () => {
  const failures = [];
  const vectors = golden.vectors.filter((v) => v.match === 'spaces');
  for (const v of vectors) {
    const ours = run(v);
    if (spaces(ours) !== spaces(v.expected)) failures.push(`${v.id} ${v.call}(${JSON.stringify(v.args)}): ${JSON.stringify(ours)} ≠ ${JSON.stringify(v.expected)}`);
  }
  if (failures.length) assert.fail(`${failures.length} of ${vectors.length} differ:\n${failures.join('\n')}`);
});

test('the named styles of DESIGN 4.3 for English in ZA', () => {
  const now = new Date('2026-10-09T10:00:00+02:00');
  const f = createFormatters(pack('en'), regions, golden.prefs.ZA, textOps, () => now);
  const d = new Date('2026-10-09T18:00:00+02:00');
  const expected = {
    short: '09/10/2026',
    medium: 'Fri 9\u00a0Oct',
    long: 'Friday 9\u00a0October',
    full: 'Friday 9\u00a0October\u00a02026',
    dayMonth: '9\u00a0October',
    dayMonthShort: '9\u00a0Oct',
    dayMonthYear: '9\u00a0October\u00a02026',
    dayMonthShortOrYear: '9\u00a0Oct',
    month: 'October',
    monthShort: 'Oct',
    monthYear: 'October 2026',
    monthYearGenitive: 'October 2026',
    weekday: 'Friday',
    weekdayShort: 'Fri',
    weekdayNarrow: 'F',
  };
  for (const [style, value] of Object.entries(expected)) assert.equal(f.date(d, style), value, style);
  assert.equal(f.date('2026-10-08', 'weekdayDayMonth'), 'Thu 8\u00a0Oct');
  // The year shows only in another year, before or after this one; a full date always has it.
  assert.equal(f.date('2027-01-08', 'dayMonthShortOrYear'), '8\u00a0Jan\u00a02027');
  assert.equal(f.date('2025-12-31', 'dayMonthShortOrYear'), '31\u00a0Dec\u00a02025');
  assert.equal(f.date('2027-01-15', 'dayMonthYear'), '15\u00a0January\u00a02027');
  assert.equal(f.firstDay(), 1);
  assert.equal(f.hourCycle(), 'h23');
});

// PLAN F1d. Under an hour the timer is today's minutesSeconds (the vectors above); from an hour it writes "h:mm:ss",
// where today's countdown would write "60:00". That countdown never runs so long: it waits 60 seconds, or what
// Supabase names (components/email-code.tsx). Litres in the other widths are CLDR en-ZA's: today shows only "L".
test('English in ZA: the timer from an hour, odd inputs, and litres in every width', () => {
  const f = createFormatters(pack('en'), regions, golden.prefs.ZA, textOps, () => new Date('2026-10-09T10:00:00+02:00'));
  const timers = [
    [3599.5, '1:00:00'],
    [3600, '1:00:00'],
    [3723, '1:02:03'],
    [36000, '10:00:00'],
    [86399, '23:59:59'],
    [90061, '25:01:01'],
    [NaN, '0:00'],
    [Infinity, '0:00'],
    [-Infinity, '0:00'],
    [-3600, '0:00'],
  ];
  for (const [seconds, want] of timers) assert.equal(f.timer(seconds), want, String(seconds));
  assert.equal(f.unit(2.1, 'liter'), '2.1\u00a0L');
  assert.equal(f.unit(1, 'liter'), '1\u00a0L');
  assert.equal(f.unit(1, 'liter', 'long'), '1 litre');
  assert.equal(f.unit(2.1, 'liter', 'long'), '2.1 litres');
  assert.equal(f.unit(2.1, 'liter', 'narrow'), '2.1l');
  assert.equal(f.unit(12345.6, 'liter'), '12\u00a0345.6\u00a0L');
});
