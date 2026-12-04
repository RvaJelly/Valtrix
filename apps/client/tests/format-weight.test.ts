/// <reference types="node" />
// weightLabel of lib/units.ts (Voltrix) in English, region ZA, against today’s outputs.
//
// English in region ZA gives today's outputs byte for byte (PLAN F5, design-worldwide 4.1): each row is a helper, its
// arguments and what the code before Release C returned, recorded in F5's first commit with the phone's clock in
// Africa/Johannesburg (and the clock at the row's fourth field, when it has one). A deliberate change, one the design
// asks for, is listed in CHANGED with what the helper gives now and why; a change that shows on a screen of the
// harness is in docs/worldwide/english-changes/f5.json too. Nothing else may differ.
import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import { applyFormats } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';
import * as units from '@/lib/units';

process.env.TZ = 'Africa/Johannesburg';
// Today's look: region ZA, 24-hour, weeks from Monday (design-worldwide 2.8).
applyFormats({ ...KEPT });
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-10-09T08:00:00.000Z') });

type Row = [name: string, args: unknown[] | null, expected: unknown, now?: string];
type Change = { name: string; args: unknown[] | null; after: unknown; why: string };

const MODULES: Record<string, Record<string, unknown>> = { units };

// What a value is, for comparing: a Date by its instant, a number that is not finite by its name.
function plain(x: unknown): unknown {
  if (x instanceof Date) return { date: x.toISOString() };
  if (typeof x === 'number' && !Number.isFinite(x)) return { number: String(x) };
  if (Array.isArray(x)) return x.map(plain);
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plain(v)]));
  return x;
}

// Fields a helper gained in Release C, compared on their own (design-worldwide 4.7: zonedParts says whether the
// zone's clock was exact).
const ADDED: Record<string, string[]> = {};

function run([name, args, , now]: Row): unknown {
  if (now) mock.timers.setTime(Date.parse(now));
  const [mod, fn] = name.split('.');
  const value = MODULES[mod][fn];
  const got = args === null ? value : (value as (...a: unknown[]) => unknown)(...args);
  if (!ADDED[name] || !got || typeof got !== 'object') return got;
  return Object.fromEntries(Object.entries(got).filter(([k]) => !ADDED[name].includes(k)));
}

const GOLDEN: Row[] = [
  ['units.weightLabel', ['40', 'kg', 'kg'], { "value": '40 kg' }],
  ['units.weightLabel', ['40', 'kg', 'lb'], { "value": '40 kg', "also": '\u2248 88 lb' }],
  ['units.weightLabel', ['20-25', 'kg', 'lb'], { "value": '20-25 kg', "also": '\u2248 44\u201355 lb' }],
  ['units.weightLabel', ['20 \u2013 25', 'lb', 'kg'], { "value": '20 \u2013 25 lb', "also": '\u2248 9\u201311.5 kg' }],
  ['units.weightLabel', ['22,5', 'kg', 'lb'], { "value": '22,5 kg', "also": '\u2248 50 lb' }],
  ['units.weightLabel', ['45', 'lb', 'kg'], { "value": '45 lb', "also": '\u2248 20.5 kg' }],
  ['units.weightLabel', ['light band', 'kg', 'lb'], { "value": 'light band' }],
  ['units.weightLabel', ['  60  ', 'lb', 'lb'], { "value": '60 lb' }],
  ['units.weightLabel', ['100.5', 'lb', 'kg'], { "value": '100.5 lb', "also": '\u2248 45.5 kg' }],
  // Recorded from the code of the wave base (f2dc71d) after F5's third review: conversions past 999.
  ['units.weightLabel', ['453', 'kg', 'lb'], { "value": '453 kg', "also": '\u2248 999 lb' }],
  ['units.weightLabel', ['454', 'kg', 'lb'], { "value": '454 kg', "also": '\u2248 1001 lb' }],
  ['units.weightLabel', ['227 \u2013 454', 'kg', 'lb'], { "value": '227 \u2013 454 kg', "also": '\u2248 500\u20131001 lb' }],
  ['units.weightLabel', ['2205', 'lb', 'kg'], { "value": '2205 lb', "also": '\u2248 1000 kg' }],
  ['units.weightLabel', ['1000', 'kg', 'kg'], { "value": '1000 kg' }],
];

// Deliberate changes, each with what the helper gives now and why.
const CHANGED: Change[] = [
  { name: 'units.weightLabel', args: ['454', 'kg', 'lb'], after: { "value": '454 kg', "also": '\u2248 1\u00a0001 lb' }, why: 'The amount it converts to groups its thousands from 1 000, as every number does (design-worldwide 4.4: the format locale\'s grouping; in English region ZA a no-break space). Today\'s code wrote the digits alone. The trainer\'s own text is kept as written.' },
  { name: 'units.weightLabel', args: ['227 \u2013 454', 'kg', 'lb'], after: { "value": '227 \u2013 454 kg', "also": '\u2248 500\u20131\u00a0001 lb' }, why: 'The amount it converts to groups its thousands from 1 000, as every number does (design-worldwide 4.4: the format locale\'s grouping; in English region ZA a no-break space). Today\'s code wrote the digits alone. The trainer\'s own text is kept as written.' },
  { name: 'units.weightLabel', args: ['2205', 'lb', 'kg'], after: { "value": '2205 lb', "also": '\u2248 1\u00a0000 kg' }, why: 'The amount it converts to groups its thousands from 1 000, as every number does (design-worldwide 4.4: the format locale\'s grouping; in English region ZA a no-break space). Today\'s code wrote the digits alone. The trainer\'s own text is kept as written.' },
];

const same = (a: unknown, b: unknown) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));

test('weightLabel gives today’s English in region ZA', () => {
  const failures: string[] = [];
  for (const row of GOLDEN) {
    const change = CHANGED.find((c) => c.name === row[0] && same(c.args, row[1]));
    const expected = change ? change.after : row[2];
    const got = run(row);
    if (!same(got, expected)) failures.push(`${row[0]}(${JSON.stringify(plain(row[1]))}): ${JSON.stringify(plain(got))}, expected ${JSON.stringify(plain(expected))}`);
  }
  assert.deepEqual(failures, []);
});

test('every deliberate change names a recorded row', () => {
  for (const c of CHANGED) assert.ok(GOLDEN.some((r) => r[0] === c.name && same(r[1], c.args)), `${c.name}: no such row`);
});

