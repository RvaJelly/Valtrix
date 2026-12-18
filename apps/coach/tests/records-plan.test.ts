/// <reference types="node" />
// The client plan's messages (components/client-plan.tsx, PLAN C3): the week's first and last days are two whole dates,
// so a region that writes the month first (en-US) never reads a day number against the other date's month; and the
// Save as template sheet's name field starts from t.plain(), so the name saved holds no isolation marks (DESIGN 1.7).
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate, applyFormats, t } from '@/i18n/runtime';
import { KEPT } from '@/i18n/storage';

process.env.TZ = 'Africa/Johannesburg';
const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };
activate('en', en, { formats: { ...KEPT }, device: NO_DEVICE });

const spaces = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');
const week = (from: string, to: string) => ({ from: new Date(`${from}T00:00`), to: new Date(`${to}T00:00`) });
const title = (from: string, to: string) => spaces(t('coach.records.plan.weekTitle', { which: 'week', ...week(from, to) }));
const note = (from: string, to: string) =>
  spaces(t('coach.records.plan.weekNote', { which: 'this', ...week(from, to), progress: 'yes', done: 1, planned: 3 }));

test('a week in one month and across two, in South Africa', () => {
  applyFormats({ ...KEPT });
  assert.equal(title('2026-11-09', '2026-11-15'), '9 Nov – 15 Nov');
  assert.equal(title('2026-11-30', '2026-12-06'), '30 Nov – 6 Dec');
  assert.equal(note('2026-11-16', '2026-11-22'), '16 Nov – 22 Nov · 1 of 3 done');
});

test('in the United States the month comes first on both dates', () => {
  applyFormats({ region: 'US', hourCycle: null, firstDay: null, digits: null });
  assert.equal(title('2026-11-09', '2026-11-15'), 'Nov 9 – Nov 15');
  assert.equal(note('2026-11-30', '2026-12-06'), 'Nov 30 – Dec 6 · 1 of 3 done');
  applyFormats({ ...KEPT });
});

test('the template name field starts with no isolation marks', () => {
  const start = t.plain('coach.records.plan.templateName', { program: 'Strength', first: 'Naledi' });
  assert.equal(start, 'Strength (Naledi)');
  assert.doesNotMatch(start, /[\u2066-\u2069]/);
  // What t() shows on screen isolates both names; that is never a field's value.
  assert.match(t('coach.records.plan.templateName', { program: 'Strength', first: 'Naledi' }), /\u2068Strength\u2069/);
});
