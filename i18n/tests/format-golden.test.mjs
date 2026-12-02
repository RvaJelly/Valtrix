// English in region ZA gives today's outputs byte for byte (PLAN F1b; DESIGN 4.1, 4.3): every vector of golden.json,
// recorded from today's lib/format.ts, lib/units.ts and lib/money.ts by fixtures/cldr/record-golden.mjs, through the
// formatters; and the other locales, zones and digit systems recorded there from Node's Intl, as the on-device check
// page runs them (DESIGN 12.2).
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
  assert.deepEqual([...sources].sort(), ['lib/days.ts', 'lib/format.ts', 'lib/money.ts', 'lib/social.ts', 'lib/units.ts']);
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
    monthYear: 'October 2026',
    monthYearGenitive: 'October 2026',
    weekday: 'Friday',
    weekdayShort: 'Fri',
  };
  for (const [style, value] of Object.entries(expected)) assert.equal(f.date(d, style), value, style);
  assert.equal(f.date('2026-10-08', 'weekdayDayMonth'), 'Thu 8\u00a0Oct');
  assert.equal(f.firstDay(), 1);
  assert.equal(f.hourCycle(), 'h23');
});
