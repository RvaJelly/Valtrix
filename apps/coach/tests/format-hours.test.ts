/// <reference types="node" />
// lib/hours.ts (Voltrix Coach) in English, region ZA, against today’s outputs.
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
import * as hours from '@/lib/hours';

process.env.TZ = 'Africa/Johannesburg';
// Today's look: region ZA, 24-hour, weeks from Monday (design-worldwide 2.8).
applyFormats({ ...KEPT });
mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-10-09T08:00:00.000Z') });

type Row = [name: string, args: unknown[] | null, expected: unknown, now?: string];
type Change = { name: string; args: unknown[] | null; after: unknown; why: string };

const MODULES: Record<string, Record<string, unknown>> = { hours };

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
  ['hours.hoursProblem', [[]], null],
  ['hours.normaliseHours', [[]], []],
  ['hours.hoursSummary', [[]], 'Closed every day'],
  ['hours.dayHours', [[], 1], 'Closed'],
  ['hours.dayHours', [[], 2], 'Closed'],
  ['hours.dayHours', [[], 3], 'Closed'],
  ['hours.dayHours', [[], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 1, "from": '06:00', "to": '12:00' }]], null],
  ['hours.normaliseHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }]], [{ "day": 1, "from": '06:00', "to": '12:00' }]],
  ['hours.hoursSummary', [[{ "day": 1, "from": '06:00', "to": '12:00' }]], 'Mon 06:00\u201312:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }], 1], '06:00\u201312:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '16:00', "to": '19:00' }]], null],
  ['hours.normaliseHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '16:00', "to": '19:00' }]], [{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '16:00', "to": '19:00' }]],
  ['hours.hoursSummary', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '16:00', "to": '19:00' }]], 'Mon 06:00\u201312:00, 16:00\u201319:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '16:00', "to": '19:00' }], 1], '06:00\u201312:00, 16:00\u201319:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '16:00', "to": '19:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '16:00', "to": '19:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '16:00', "to": '19:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '09:00', "to": '13:00' }]], '06:00 to 12:00 overlaps 09:00 to 13:00.'],
  ['hours.normaliseHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '09:00', "to": '13:00' }]], [{ "day": 1, "from": '06:00', "to": '13:00' }]],
  ['hours.hoursSummary', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '09:00', "to": '13:00' }]], 'Mon 06:00\u201313:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '09:00', "to": '13:00' }], 1], '06:00\u201313:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '09:00', "to": '13:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '09:00', "to": '13:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '09:00', "to": '13:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '12:00', "to": '14:00' }]], null],
  ['hours.normaliseHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '12:00', "to": '14:00' }]], [{ "day": 1, "from": '06:00', "to": '14:00' }]],
  ['hours.hoursSummary', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '12:00', "to": '14:00' }]], 'Mon 06:00\u201314:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '12:00', "to": '14:00' }], 1], '06:00\u201314:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '12:00', "to": '14:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '12:00', "to": '14:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '12:00', "to": '14:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 0, "from": '06:00', "to": '12:00' }]], 'Pick a day for these hours.'],
  ['hours.normaliseHours', [[{ "day": 0, "from": '06:00', "to": '12:00' }]], []],
  ['hours.hoursSummary', [[{ "day": 0, "from": '06:00', "to": '12:00' }]], 'Closed every day'],
  ['hours.dayHours', [[{ "day": 0, "from": '06:00', "to": '12:00' }], 1], 'Closed'],
  ['hours.dayHours', [[{ "day": 0, "from": '06:00', "to": '12:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 0, "from": '06:00', "to": '12:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 0, "from": '06:00', "to": '12:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 8, "from": '06:00', "to": '12:00' }]], 'Pick a day for these hours.'],
  ['hours.normaliseHours', [[{ "day": 8, "from": '06:00', "to": '12:00' }]], []],
  ['hours.hoursSummary', [[{ "day": 8, "from": '06:00', "to": '12:00' }]], 'Closed every day'],
  ['hours.dayHours', [[{ "day": 8, "from": '06:00', "to": '12:00' }], 1], 'Closed'],
  ['hours.dayHours', [[{ "day": 8, "from": '06:00', "to": '12:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 8, "from": '06:00', "to": '12:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 8, "from": '06:00', "to": '12:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 2, "from": '6:00', "to": '12:00' }]], 'Pick times on the hour, or every 5 minutes.'],
  ['hours.normaliseHours', [[{ "day": 2, "from": '6:00', "to": '12:00' }]], []],
  ['hours.hoursSummary', [[{ "day": 2, "from": '6:00', "to": '12:00' }]], 'Closed every day'],
  ['hours.dayHours', [[{ "day": 2, "from": '6:00', "to": '12:00' }], 1], 'Closed'],
  ['hours.dayHours', [[{ "day": 2, "from": '6:00', "to": '12:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 2, "from": '6:00', "to": '12:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 2, "from": '6:00', "to": '12:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 2, "from": '06:03', "to": '12:00' }]], 'Pick times on the hour, or every 5 minutes.'],
  ['hours.normaliseHours', [[{ "day": 2, "from": '06:03', "to": '12:00' }]], [{ "day": 2, "from": '06:03', "to": '12:00' }]],
  ['hours.hoursSummary', [[{ "day": 2, "from": '06:03', "to": '12:00' }]], 'Tue 06:03\u201312:00'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:03', "to": '12:00' }], 1], 'Closed'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:03', "to": '12:00' }], 2], '06:03\u201312:00'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:03', "to": '12:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:03', "to": '12:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 2, "from": '06:00', "to": '24:00' }]], null],
  ['hours.normaliseHours', [[{ "day": 2, "from": '06:00', "to": '24:00' }]], [{ "day": 2, "from": '06:00', "to": '24:00' }]],
  ['hours.hoursSummary', [[{ "day": 2, "from": '06:00', "to": '24:00' }]], 'Tue 06:00\u201324:00'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:00', "to": '24:00' }], 1], 'Closed'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:00', "to": '24:00' }], 2], '06:00\u201324:00'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:00', "to": '24:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:00', "to": '24:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 2, "from": '06:00', "to": '24:05' }]], 'Pick times on the hour, or every 5 minutes.'],
  ['hours.normaliseHours', [[{ "day": 2, "from": '06:00', "to": '24:05' }]], [{ "day": 2, "from": '06:00', "to": '24:05' }]],
  ['hours.hoursSummary', [[{ "day": 2, "from": '06:00', "to": '24:05' }]], 'Tue 06:00\u201324:05'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:00', "to": '24:05' }], 1], 'Closed'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:00', "to": '24:05' }], 2], '06:00\u201324:05'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:00', "to": '24:05' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 2, "from": '06:00', "to": '24:05' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 3, "from": '12:00', "to": '12:00' }]], 'End after it starts.'],
  ['hours.normaliseHours', [[{ "day": 3, "from": '12:00', "to": '12:00' }]], []],
  ['hours.hoursSummary', [[{ "day": 3, "from": '12:00', "to": '12:00' }]], 'Closed every day'],
  ['hours.dayHours', [[{ "day": 3, "from": '12:00', "to": '12:00' }], 1], 'Closed'],
  ['hours.dayHours', [[{ "day": 3, "from": '12:00', "to": '12:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 3, "from": '12:00', "to": '12:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 3, "from": '12:00', "to": '12:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 3, "from": '12:00', "to": '11:00' }]], 'End after it starts.'],
  ['hours.normaliseHours', [[{ "day": 3, "from": '12:00', "to": '11:00' }]], []],
  ['hours.hoursSummary', [[{ "day": 3, "from": '12:00', "to": '11:00' }]], 'Closed every day'],
  ['hours.dayHours', [[{ "day": 3, "from": '12:00', "to": '11:00' }], 1], 'Closed'],
  ['hours.dayHours', [[{ "day": 3, "from": '12:00', "to": '11:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 3, "from": '12:00', "to": '11:00' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 3, "from": '12:00', "to": '11:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 2, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }, { "day": 5, "from": '06:00', "to": '10:00' }, { "day": 6, "from": '08:00', "to": '12:00' }]], null],
  ['hours.normaliseHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 2, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }, { "day": 5, "from": '06:00', "to": '10:00' }, { "day": 6, "from": '08:00', "to": '12:00' }]], [{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 2, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }, { "day": 5, "from": '06:00', "to": '10:00' }, { "day": 6, "from": '08:00', "to": '12:00' }]],
  ['hours.hoursSummary', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 2, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }, { "day": 5, "from": '06:00', "to": '10:00' }, { "day": 6, "from": '08:00', "to": '12:00' }]], 'Mon\u2013Fri 06:00\u201310:00 \u00b7 Sat 08:00\u201312:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 2, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }, { "day": 5, "from": '06:00', "to": '10:00' }, { "day": 6, "from": '08:00', "to": '12:00' }], 1], '06:00\u201310:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 2, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }, { "day": 5, "from": '06:00', "to": '10:00' }, { "day": 6, "from": '08:00', "to": '12:00' }], 2], '06:00\u201310:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 2, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }, { "day": 5, "from": '06:00', "to": '10:00' }, { "day": 6, "from": '08:00', "to": '12:00' }], 3], '06:00\u201310:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 2, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }, { "day": 5, "from": '06:00', "to": '10:00' }, { "day": 6, "from": '08:00', "to": '12:00' }], 7], 'Closed'],
  ['hours.hoursProblem', [[{ "day": 7, "from": '05:00', "to": '06:30' }, { "day": 7, "from": '18:00', "to": '24:00' }, { "day": 1, "from": '00:00', "to": '23:55' }]], null],
  ['hours.normaliseHours', [[{ "day": 7, "from": '05:00', "to": '06:30' }, { "day": 7, "from": '18:00', "to": '24:00' }, { "day": 1, "from": '00:00', "to": '23:55' }]], [{ "day": 1, "from": '00:00', "to": '23:55' }, { "day": 7, "from": '05:00', "to": '06:30' }, { "day": 7, "from": '18:00', "to": '24:00' }]],
  ['hours.hoursSummary', [[{ "day": 7, "from": '05:00', "to": '06:30' }, { "day": 7, "from": '18:00', "to": '24:00' }, { "day": 1, "from": '00:00', "to": '23:55' }]], 'Mon 00:00\u201323:55 \u00b7 Sun 05:00\u201306:30, 18:00\u201324:00'],
  ['hours.dayHours', [[{ "day": 7, "from": '05:00', "to": '06:30' }, { "day": 7, "from": '18:00', "to": '24:00' }, { "day": 1, "from": '00:00', "to": '23:55' }], 1], '00:00\u201323:55'],
  ['hours.dayHours', [[{ "day": 7, "from": '05:00', "to": '06:30' }, { "day": 7, "from": '18:00', "to": '24:00' }, { "day": 1, "from": '00:00', "to": '23:55' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 7, "from": '05:00', "to": '06:30' }, { "day": 7, "from": '18:00', "to": '24:00' }, { "day": 1, "from": '00:00', "to": '23:55' }], 3], 'Closed'],
  ['hours.dayHours', [[{ "day": 7, "from": '05:00', "to": '06:30' }, { "day": 7, "from": '18:00', "to": '24:00' }, { "day": 1, "from": '00:00', "to": '23:55' }], 7], '05:00\u201306:30, 18:00\u201324:00'],
  ['hours.hoursProblem', [[{ "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }]], 'Keep to 42 sets of hours.'],
  ['hours.normaliseHours', [[{ "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }]], [{ "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }]],
  ['hours.hoursSummary', [[{ "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }]], 'Mon\u2013Sun 06:00\u201307:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }], 1], '06:00\u201307:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }], 2], '06:00\u201307:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }], 3], '06:00\u201307:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }, { "day": 2, "from": '06:00', "to": '07:00' }, { "day": 3, "from": '06:00', "to": '07:00' }, { "day": 4, "from": '06:00', "to": '07:00' }, { "day": 5, "from": '06:00', "to": '07:00' }, { "day": 6, "from": '06:00', "to": '07:00' }, { "day": 7, "from": '06:00', "to": '07:00' }, { "day": 1, "from": '06:00', "to": '07:00' }], 7], '06:00\u201307:00'],
  ['hours.hoursProblem', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }]], null],
  ['hours.normaliseHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }]], [{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }]],
  ['hours.hoursSummary', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }]], 'Mon 06:00\u201310:00 \u00b7 Wed\u2013Thu 06:00\u201310:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }], 1], '06:00\u201310:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }], 2], 'Closed'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }], 3], '06:00\u201310:00'],
  ['hours.dayHours', [[{ "day": 1, "from": '06:00', "to": '10:00' }, { "day": 3, "from": '06:00', "to": '10:00' }, { "day": 4, "from": '06:00', "to": '10:00' }], 7], 'Closed'],
  ['hours.durationWords', [0], '0 min'],
  ['hours.durationWords', [5], '5 min'],
  ['hours.durationWords', [15], '15 min'],
  ['hours.durationWords', [30], '30 min'],
  ['hours.durationWords', [45], '45 min'],
  ['hours.durationWords', [59], '59 min'],
  ['hours.durationWords', [60], '1 hour'],
  ['hours.durationWords', [90], '90 min'],
  ['hours.durationWords', [120], '2 hours'],
  ['hours.durationWords', [180], '3 hours'],
  ['hours.durationWords', [720], '12 hours'],
  ['hours.durationWords', [1440], '1 day'],
  ['hours.durationWords', [1500], '25 hours'],
  ['hours.durationWords', [2880], '2 days'],
  ['hours.durationWords', [4320], '3 days'],
  ['hours.durationWords', [10080], '1 week'],
  ['hours.durationWords', [20160], '2 weeks'],
  ['hours.durationWords', [30240], '3 weeks'],
  ['hours.durationWords', [60480], '6 weeks'],
  ['hours.durationWords', [525600], '365 days'],
  // Recorded from the code of the wave base (f2dc71d) after F5's third review: counts past 999.
  ['hours.durationWords', [1005], '1005 min'],
  ['hours.durationWords', [60000], '1000 hours'],
];

// Deliberate changes, each with what the helper gives now and why.
const CHANGED: Change[] = [
  { name: 'hours.hoursProblem', args: [[{ "day": 1, "from": '06:00', "to": '12:00' }, { "day": 1, "from": '09:00', "to": '13:00' }]], after: '\u206806:00\u2069 to \u206812:00\u2069 overlaps \u206809:00\u2069 to \u206813:00\u2069.', why: 'The times are text arguments of a message, isolated with FSI and PDI (design-worldwide 1.7).' },
  { name: 'hours.durationWords', args: [1005], after: '1\u00a0005 min', why: 'A count from 1 000 groups its thousands, as every number does (design-worldwide 4.4: the format locale\'s grouping; in English region ZA a no-break space). Today\'s code wrote the digits alone. The booking rules offer nothing that long that is not whole hours or days.' },
  { name: 'hours.durationWords', args: [60000], after: '1\u00a0000 hours', why: 'A count from 1 000 groups its thousands, as every number does (design-worldwide 4.4: the format locale\'s grouping; in English region ZA a no-break space). Today\'s code wrote the digits alone. The booking rules offer nothing that long that is not whole hours or days.' },
];

const same = (a: unknown, b: unknown) => JSON.stringify(plain(a)) === JSON.stringify(plain(b));

test('lib/hours.ts gives today’s English in region ZA', () => {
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

