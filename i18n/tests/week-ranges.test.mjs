// The month's name alone (`month`, `monthShort`) and the four messages that show a week with it (PLAN M5g): the weeks
// read in English, region ZA, as they did when the last day was one date, and the arguments let a language put the
// month before both days or give it the form it takes after a day, within the checks of a translation.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createFormatters } from '../core/format/index.ts';
import { compileText, parse } from '../core/message.ts';
import { pluralCategory } from '../core/plural.ts';
import { renderText } from '../core/render.ts';
import { loadAll } from '../tools/lib/catalog.mjs';
import { structuralProblems } from '../tools/lib/shape.mjs';
import { I18N_DIR } from '../tools/lib/util.mjs';
import { pack, regions, textOps } from './fixtures/cldr/helpers.mjs';

const NOW = new Date('2026-11-16T07:00:00Z');
const { en } = loadAll(I18N_DIR);

function envOf(locale, formats = pack(locale)) {
  const prefs = { locale, region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Africa/Johannesburg' };
  return { locale, rtl: false, plural: pluralCategory, formatters: createFormatters(formats, regions, prefs, textOps, () => NOW), now: () => NOW };
}

const dayOf = (iso) => Number(iso.slice(8));
// What the apps pass: coach calendar.tsx and client trainer-week.ts, and coach earnings.tsx.
const week = (shape, first, last) => ({ shape, firstDay: dayOf(first), lastDay: dayOf(last), first, last, year: last.slice(0, 4) });
const earned = (month, from, to) => ({ month, fromDay: dayOf(from), toDay: dayOf(to), from, to });

const show = (key, values, locale = 'en', text = en.get(key).text) => renderText(compileText(text, en.get(key).args), values, envOf(locale), 'none');

// {year} is declared `ltr`, so it stands between its marks (U+2066, U+2069).
const SHOWN = [
  ['coach.calendar.tab.week', week('month', '2026-11-16', '2026-11-22'), '16–22\u00a0November'],
  ['coach.calendar.tab.week', week('monthYear', '2027-01-11', '2027-01-17'), '11–17\u00a0January \u20662027\u2069'],
  ['coach.calendar.tab.week', week('months', '2026-11-30', '2026-12-06'), '30\u00a0Nov – 6\u00a0Dec'],
  ['coach.calendar.tab.week', week('monthsYear', '2026-12-28', '2027-01-03'), '28\u00a0Dec – 3\u00a0Jan \u20662027\u2069'],
  ['client.trainers.week.range', week('month', '2026-10-12', '2026-10-18'), '12–18\u00a0Oct'],
  ['client.trainers.week.range', week('months', '2026-10-28', '2026-11-03'), '28\u00a0Oct – 3\u00a0Nov'],
  ['coach.money.earnings.weekRange', earned('same', '2026-10-05', '2026-10-11'), '5 – 11\u00a0Oct'],
  ['coach.money.earnings.weekRange', earned('different', '2026-09-28', '2026-10-04'), '28\u00a0Sep – 4\u00a0Oct'],
  ['coach.money.earnings.emptyWeek', earned('same', '2026-10-05', '2026-10-11'), 'Nothing earned in 5 – 11\u00a0Oct'],
  ['coach.money.earnings.emptyWeek', earned('different', '2026-09-28', '2026-10-04'), 'Nothing earned in 28\u00a0Sep – 4\u00a0Oct'],
];

test('the four week messages read in English, region ZA, as before', () => {
  for (const [key, values, expected] of SHOWN) assert.equal(show(key, values), expected, key);
});

test('inside one month the number and the name give what one date gave, in every month', () => {
  const f = envOf('en').formatters;
  for (let m = 1; m <= 12; m++) {
    const last = `2026-${String(m).padStart(2, '0')}-07`;
    assert.equal(`${f.number(7)}\u00a0${f.date(last, 'month')}`, f.date(last, 'dayMonth'));
    assert.equal(`${f.number(7)}\u00a0${f.date(last, 'monthShort')}`, f.date(last, 'dayMonthShort'));
  }
});

test('month and monthShort are the stand-alone names', () => {
  const names = (locale, day) => ['month', 'monthShort', 'dayMonth'].map((s) => envOf(locale).formatters.date(day, s));
  assert.deepEqual(names('zu', '2026-11-22'), ['Novemba', 'Nov', 'Novemba 22']);
  assert.deepEqual(names('ru', '2026-11-22'), ['ноябрь', 'нояб.', '22 ноября']);
  assert.deepEqual(names('ru', '2026-03-22'), ['март', 'март', '22 марта']);
  assert.deepEqual(names('pl', '2026-11-22'), ['listopad', 'lis', '22 listopada']);
  // isiXhosa has stand-alone names of its own for two months only.
  assert.equal(envOf('xh').formatters.date('2026-10-22', 'month'), 'Okthoba');
  assert.equal(envOf('xh').formatters.date('2026-09-22', 'monthShort'), 'Sep');
  assert.equal(envOf('xh').formatters.date('2026-11-22', 'month'), 'Novemba');
});

test('a pack without stand-alone names gives the format names', () => {
  const ru = pack('ru');
  const f = envOf('ru', { ...ru, months: { format: ru.months.format }, overlays: {} }).formatters;
  assert.equal(f.date('2026-11-22', 'month'), 'ноября');
  assert.equal(f.date('2026-11-22', 'monthShort'), 'нояб.');
});

// Translations as the notes describe them, each accepted by the checks.
test('a language can write the month first, or in the form it takes after a day', () => {
  const key = 'coach.calendar.tab.week';
  const across = '{first, date, dayMonthShort} – {last, date, dayMonthShort}';
  const accepted = (text) => assert.deepEqual(structuralProblems(parse(en.get(key).text), parse(text), en.get(key).args), []);
  const one = week('month', '2026-11-16', '2026-11-22');
  const year = week('monthYear', '2027-01-11', '2027-01-17');

  const zu = `{shape, select, month {{last, date, month} {firstDay, number}–{lastDay, number}} monthYear {{last, date, month} {firstDay, number}–{lastDay, number}, {year}} months {${across}} other {${across}, {year}}}`;
  accepted(zu);
  assert.equal(show(key, one, 'zu', zu), 'Novemba 16–22');
  assert.equal(show(key, year, 'zu', zu), 'Januwari 11–17, \u20662027\u2069');

  const ru = `{shape, select, month {{firstDay, number}–{last, date, dayMonth}} monthYear {{firstDay, number}–{last, date, dayMonth} {year}} months {${across}} monthsYear {${across} {year}} other {{firstDay, number}–{lastDay, number} {last, date, month}}}`;
  accepted(ru);
  assert.equal(show(key, one, 'ru', ru), '16–22 ноября');
  assert.equal(show(key, year, 'ru', ru), '11–17 января \u20662027\u2069');
});
