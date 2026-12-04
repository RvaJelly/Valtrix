/// <reference types="node" />
// lib/format.ts and lib/units.ts in other format locales (design-worldwide 4.3, 4.4): each helper that maps to a CLDR
// skeleton against Node's Intl, which carries the same CLDR 48, with U+00A0 and U+202F read as spaces on both sides;
// typed numbers with every example of design-worldwide 4.4; the helpers Release C adds. The same file in both apps.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mock, test } from 'node:test';

import { en } from '@/i18n/generated/en';
import { activate, applyFormats } from '@/i18n/runtime';
import { KEPT, type Formats } from '@/i18n/storage';
import * as format from '@/lib/format';
import * as units from '@/lib/units';

type HourCycle = NonNullable<Formats['hourCycle']>;
type Digits = NonNullable<Formats['digits']>;

if (process.versions.cldr !== '48.0') {
  throw new Error(`These tests compare with Node's Intl, which must carry CLDR 48.0 (Node 22.23.4); this Node carries ${process.versions.cldr}.`);
}

process.env.TZ = 'Africa/Johannesburg';
mock.timers.enable({ apis: ['Date'], now: new Date(2026, 9, 9, 10, 0).getTime() });

const NO_DEVICE = { region: null, hourCycle: null, firstDay: null };

// A language's CLDR pack as the generator wrote it (i18n/data/cldr).
function packOf(lang: string): { times: Record<HourCycle, string> } {
  return JSON.parse(readFileSync(new URL(`../../../i18n/data/cldr/${lang}.json`, import.meta.url), 'utf8'));
}

// Makes a language active with its pack and the English messages.
function inLocale(lang: string, region: string, hourCycle: HourCycle | null = null, digits: Digits | null = null) {
  const pack = packOf(lang);
  const dir = ['ar', 'fa', 'he', 'ur', 'ps', 'ckb'].includes(lang) ? 'rtl' : 'ltr';
  const bundle = { v: 1, locale: lang, dir, hash: en.hash, messages: en.messages, format: pack };
  activate(lang, bundle as unknown as typeof en, { formats: { region, hourCycle, firstDay: null, digits }, device: NO_DEVICE });
}

function inEnglishZA() {
  activate('en', en, { formats: { ...KEPT }, device: NO_DEVICE });
}

const spaces = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

// Format locales: the language, its region, the digits Intl names, and the language as Intl takes it.
const LOCALES: { lang: string; region: string; digits: Digits; intl: string }[] = [
  { lang: 'de', region: 'DE', digits: 'latn', intl: 'de-DE' },
  { lang: 'en', region: 'US', digits: 'latn', intl: 'en-US' },
  { lang: 'en', region: 'GB', digits: 'latn', intl: 'en-GB' },
  { lang: 'fr', region: 'FR', digits: 'latn', intl: 'fr-FR' },
  { lang: 'ar', region: 'EG', digits: 'arab', intl: 'ar-EG' },
  { lang: 'ar', region: 'EG', digits: 'latn', intl: 'ar-EG' },
  { lang: 'fa', region: 'IR', digits: 'arabext', intl: 'fa-IR' },
  { lang: 'hi', region: 'IN', digits: 'latn', intl: 'hi-IN' },
  { lang: 'hi', region: 'IN', digits: 'deva', intl: 'hi-IN' },
  { lang: 'ja', region: 'JP', digits: 'latn', intl: 'ja-JP' },
  { lang: 'ru', region: 'RU', digits: 'latn', intl: 'ru-RU' },
  { lang: 'pt-BR', region: 'BR', digits: 'latn', intl: 'pt-BR' },
  { lang: 'zu', region: 'ZA', digits: 'latn', intl: 'zu-ZA' },
  { lang: 'af', region: 'ZA', digits: 'latn', intl: 'af-ZA' },
  { lang: 'es', region: 'MX', digits: 'latn', intl: 'es-MX' },
  { lang: 'pl', region: 'PL', digits: 'latn', intl: 'pl-PL' },
];

const AT = new Date(2026, 9, 9, 18, 5);
const LATER = new Date(2026, 9, 9, 19, 30);
const MORNING = new Date(2026, 9, 9, 7, 0);
const NOON = new Date(2026, 9, 9, 12, 45);
const LAST_YEAR = new Date(2025, 2, 3, 7, 0);

for (const l of LOCALES) {
  // Gregorian always (decision 21): Persian Intl would otherwise count in its own calendar.
  const tag = `${l.intl}-u-ca-gregory-nu-${l.digits}`;
  const date = (options: Intl.DateTimeFormatOptions, at: Date) => spaces(new Intl.DateTimeFormat(tag, options).format(at));
  const number = (value: number, options: Intl.NumberFormatOptions = {}) => spaces(new Intl.NumberFormat(tag, options).format(value));
  // A rest in minutes and seconds, '2:30 min', and from an hour still '61:05 min': the minutes ungrouped, the time
  // separator Intl writes between minutes and seconds, and the minute unit's pattern around them.
  const minutesAndSeconds = (minutes: number, seconds: number) => {
    const parts = new Intl.DateTimeFormat(tag, { minute: '2-digit', second: '2-digit' }).formatToParts(new Date(0));
    const mark = parts.find((p) => p.type === 'literal')?.value ?? ':';
    const text = `${number(minutes, { useGrouping: false })}${mark}${number(seconds, { minimumIntegerDigits: 2 })}`;
    return number(7, { style: 'unit', unit: 'minute' }).replace(number(7), text);
  };

  test(`${l.intl} (${l.digits}): dates against Intl`, () => {
    inLocale(l.lang, l.region, null, l.digits);
    const cases: [string, string, string][] = [
      ['longDate', format.longDate(AT), date({ weekday: 'long', month: 'long', day: 'numeric' }, AT)],
      ['longDate, last year', format.longDate(LAST_YEAR), date({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }, LAST_YEAR)],
      ['shortDate', format.shortDate(AT), date({ weekday: 'short', month: 'short', day: 'numeric' }, AT)],
      ['shortDate, last year', format.shortDate(LAST_YEAR), date({ weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }, LAST_YEAR)],
      ['dayMonth', format.dayMonth(AT), date({ month: 'long', day: 'numeric' }, AT)],
      ['monthYear', format.monthYear(AT), date({ month: 'long', year: 'numeric' }, AT)],
      ['dayMonthShort', format.dayMonthShort(AT), date({ month: 'short', day: 'numeric' }, AT)],
      ['weekdayShort', format.weekdayShort(AT), date({ weekday: 'short' }, AT)],
      ['weekdayLong', format.weekdayLong(AT), date({ weekday: 'long' }, AT)],
      ["dateText 'short'", format.dateText(AT, 'short'), date({ year: 'numeric', month: 'numeric', day: 'numeric' }, AT)],
      ["dateText 'full'", format.dateText('2026-10-09', 'full'), date({ weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }, AT)],
    ];
    for (const [what, got, want] of cases) assert.equal(spaces(got), want, `${tag} ${what}`);
  });

  for (const hourCycle of ['h23', 'h12'] as const) {
    test(`${l.intl} (${l.digits}), ${hourCycle}: times against Intl`, () => {
      inLocale(l.lang, l.region, hourCycle, l.digits);
      // The skeleton's pattern as CLDR gives it ("HH:mm" in German, "H:mm" in Japanese); Intl's hour "numeric" fits
      // the hour's width to the skeleton instead, so the width is asked for as the pattern has it.
      const hour = /HH|hh/.test(packOf(l.lang).times[hourCycle]) ? '2-digit' : 'numeric';
      const options: Intl.DateTimeFormatOptions = { hour, minute: '2-digit', hourCycle };
      // CLDR's Japanese 12-hour ranges count hours from 0 (K); on a 12-hour clock the app writes 12, as its single
      // times and Intl's do.
      const range = (a: Date, b: Date) => {
        const text = spaces(new Intl.DateTimeFormat(tag, options).formatRange(a, b));
        return hourCycle === 'h12' ? text.replace(/午後0時/g, '午後12時') : text;
      };
      for (const at of [AT, MORNING, NOON]) assert.equal(spaces(format.time24(at)), date(options, at), `${tag} time24 ${at.getHours()}`);
      assert.equal(spaces(format.timeRange(AT, LATER)), range(AT, LATER), `${tag} timeRange`);
      assert.equal(spaces(format.timeRange(MORNING, NOON)), range(MORNING, NOON), `${tag} timeRange across noon`);
      assert.equal(spaces(format.timeRange(MORNING, AT)), range(MORNING, AT), `${tag} timeRange morning to evening`);
    });
  }

  test(`${l.intl} (${l.digits}): numbers and units against Intl`, () => {
    inLocale(l.lang, l.region, null, l.digits);
    // signedNumber writes U+2212 for minus in English, as today's code does (PLAN M03c), and the locale's sign elsewhere.
    const minus = (text: string) => (l.lang === 'en' ? text.replace('-', '\u2212') : text);
    const cases: [string, string, string][] = [
      ['formatNumber', units.formatNumber(1234567.891, 2), number(1234567.891, { maximumFractionDigits: 2 })],
      ['formatNumber four digits', units.formatNumber(1234), number(1234)],
      ['formatNumber fraction', units.formatNumber(0.25, 2), number(0.25)],
      ['formatNumber negative', units.formatNumber(-1250.5, 1), number(-1250.5)],
      ['formatSteps', units.formatSteps(12500), number(12500)],
      ['formatWeight kg', units.formatWeight(62.5, 'kg'), number(62.5, { style: 'unit', unit: 'kilogram' })],
      ['formatWeight lb', units.formatWeight(62.5, 'lb'), number(137.79, { style: 'unit', unit: 'pound' })],
      ['formatEstimate', units.formatEstimate(1250, 'kg'), number(1250, { style: 'unit', unit: 'kilogram' })],
      ['formatLength cm', units.formatLength(82.5, 'cm'), number(82.5, { style: 'unit', unit: 'centimeter' })],
      ['formatLength in', units.formatLength(82.5, 'in'), number(32.48, { style: 'unit', unit: 'inch' })],
      ['formatWater ml', units.formatWater(750, 'kg'), number(750, { style: 'unit', unit: 'milliliter' })],
      ['formatWater l', units.formatWater(2140, 'kg'), number(2.1, { style: 'unit', unit: 'liter' })],
      ['formatWater fl oz', units.formatWater(750, 'lb'), number(25, { style: 'unit', unit: 'fluid-ounce' })],
      ['restLabel seconds', units.restLabel(90), number(90, { style: 'unit', unit: 'second' })],
      ['restLabel minutes', units.restLabel(180), number(3, { style: 'unit', unit: 'minute' })],
      ['restLabel minutes and seconds', units.restLabel(150), minutesAndSeconds(2, 30)],
      ['restLabel from an hour', units.restLabel(3665), minutesAndSeconds(61, 5)],
      ['unitText', format.unitText(4.5, 'gram'), number(4.5, { style: 'unit', unit: 'gram' })],
      ['unitText long', format.unitText(2, 'kilometer', 'long'), number(2, { style: 'unit', unit: 'kilometer', unitDisplay: 'long' })],
      ['unitText narrow', format.unitText(1.26, 'mile', 'narrow', 1), number(1.3, { style: 'unit', unit: 'mile', unitDisplay: 'narrow' })],
      ['signedNumber', format.signedNumber(1.25, 1), number(1.3, { signDisplay: 'exceptZero', maximumFractionDigits: 1 })],
      ['signedNumber minus', format.signedNumber(-2), minus(number(-2, { signDisplay: 'exceptZero' }))],
      ['signedNumber zero', format.signedNumber(0), number(0, { signDisplay: 'exceptZero' })],
      ['signedNumber always', format.signedNumber(0, 0, 'always'), number(0, { signDisplay: 'always' })],
      ['signedNumber half away from zero', format.signedNumber(-0.25, 1), minus(number(-0.25, { signDisplay: 'exceptZero', maximumFractionDigits: 1 }))],
      ['signedNumber thousands', format.signedNumber(-1250.5, 1), minus(number(-1250.5, { signDisplay: 'exceptZero', maximumFractionDigits: 1 }))],
      ['signedNumber plusMinusZero', format.signedNumber(-2.6, 1, 'plusMinusZero'), minus(number(-2.6, { signDisplay: 'always', maximumFractionDigits: 1 }))],
      ['signedNumber plusMinusZero plus', format.signedNumber(1.25, 1, 'plusMinusZero'), number(1.3, { signDisplay: 'always', maximumFractionDigits: 1 })],
      ['signedNumber plusMinusZero zero', format.signedNumber(0, 1, 'plusMinusZero'), l.lang === 'en' ? '\u00b10' : number(0, { signDisplay: 'always' })],
    ];
    for (const [what, got, want] of cases) assert.equal(spaces(got), want, `${tag} ${what}`);
  });

  test(`${l.intl} (${l.digits}): lists against Intl`, () => {
    inLocale(l.lang, l.region, null, l.digits);
    const items = ['Anna', 'Ben', 'Cara'];
    const list = (type: Intl.ListFormatType, n: number) => new Intl.ListFormat(l.intl, { type, style: 'long' }).format(items.slice(0, n));
    for (const n of [1, 2, 3]) {
      assert.equal(format.listText(items.slice(0, n)), list('conjunction', n), `${l.intl} and, ${n}`);
      assert.equal(format.listText(items.slice(0, n), 'or'), list('disjunction', n), `${l.intl} or, ${n}`);
      assert.equal(format.listText(items.slice(0, n), 'unit'), list('unit', n), `${l.intl} unit, ${n}`);
    }
  });

  test(`${l.intl} (${l.digits}): numbers the helpers write are read back`, () => {
    inLocale(l.lang, l.region, null, l.digits);
    for (const value of [0, 0.5, 62.5, 1234, 1250.5, 1234567.25]) {
      assert.equal(units.parseNumber(units.trim(value)), value, `${tag} trim ${value}`);
      assert.equal(units.parseNumber(units.formatNumber(value, 2)), value, `${tag} formatNumber ${value}`);
      assert.equal(units.parseNumber(units.weightInput(value, 'kg')), value, `${tag} weightInput ${value}`);
    }
    const { decimal, group } = format.numberMarks();
    const marks = new Intl.NumberFormat(tag).formatToParts(1234567.5);
    assert.equal(decimal, marks.find((p) => p.type === 'decimal')?.value, `${tag} decimal mark`);
    assert.equal(spaces(group), spaces(marks.find((p) => p.type === 'group')?.value ?? ''), `${tag} group mark`);
  });
}

// Every example of design-worldwide 4.4, in the format locale it names.
const TYPED: [lang: string, region: string, typed: string, value: number][] = [
  ['en', 'ZA', '62,5', 62.5],
  ['en', 'ZA', '1 250.5', 1250.5],
  ['en', 'US', '1,250', 1250],
  ['de', 'DE', '1.250,5', 1250.5],
  ['de', 'DE', '1.250', 1250],
  ['de', 'DE', '62.5', 62.5],
  ['af', 'ZA', '1 250,5', 1250.5],
  ['af', 'ZA', '1,5', 1.5],
  ['ar', 'EG', '١٢٫٥', 12.5],
  ['fa', 'IR', '۱۲٫۵', 12.5],
  ['ja', 'JP', '１２．５', 12.5],
];

test('parseNumber reads every example of design-worldwide 4.4', () => {
  for (const [lang, region, typed, value] of TYPED) {
    if (lang === 'en' && region === 'ZA') inEnglishZA();
    else inLocale(lang, region);
    assert.equal(units.parseNumber(typed), value, `${lang}-${region} ${JSON.stringify(typed)}`);
  }
});

test('parseNumber: the rules of design-worldwide 4.4 around the examples', () => {
  inEnglishZA();
  // As before: one mark is a decimal mark unless it is "," before exactly three digits; a sign or a word is no number.
  for (const [typed, value] of [
    [' 62.5 ', 62.5],
    ['62.5', 62.5],
    ['1\u00a0250', 1250],
    ['1 250 000', 1250000],
    ['0', 0],
    ['', null],
    ['-5', null],
    ['+5', null],
    ['abc', null],
    ['1.2.3', null],
    ['٦٢٫٥', 62.5],
    ['६२.५', 62.5],
  ] as const) {
    assert.equal(units.parseNumber(typed), value, JSON.stringify(typed));
  }
  inLocale('de', 'DE');
  assert.equal(units.parseNumber('62,5'), 62.5);
  assert.equal(units.parseNumber('1 250,5'), 1250.5);
  inLocale('fr', 'FR');
  assert.equal(units.parseNumber('1\u202f250,5'), 1250.5);
  assert.equal(units.parseNumber('62.5'), 62.5);
  inLocale('ar', 'EG', null, 'arab');
  assert.equal(units.parseNumber('١٬٢٥٠٫٥'), 1250.5);
  inLocale('hi', 'IN');
  assert.equal(units.parseNumber('12,34,567'), 1234567);
});

test('"midnight" only on a 12-hour clock in English', () => {
  const midnight = new Date(2026, 9, 9, 0, 0);
  inEnglishZA();
  assert.equal(format.time24(midnight), '00:00');
  applyFormats({ region: 'ZA', hourCycle: 'h12', firstDay: 1, digits: null });
  assert.equal(format.time24(midnight), 'midnight');
  assert.equal(format.time24(new Date(2026, 9, 9, 0, 5)), '12:05\u202fam');
  assert.equal(format.timeRange(midnight, MORNING), 'midnight\u2009–\u20097:00\u202fam');
  assert.equal(format.timeRange(new Date(2026, 9, 9, 22, 0), new Date(2026, 9, 10, 0, 0)), '10:00\u202fpm\u2009–\u2009midnight');
  inLocale('en', 'US', 'h12');
  assert.equal(format.time24(midnight), 'midnight');
  // Other languages write the hour, as CLDR does.
  inLocale('de', 'DE', 'h12');
  assert.equal(spaces(format.time24(midnight)), '12:00 AM');
  inLocale('fr', 'FR', 'h23');
  assert.equal(format.time24(midnight), '00:00');
});

test('dayOffset and relativeDay count days on the phone’s clock', () => {
  inEnglishZA();
  const now = new Date(2026, 9, 9, 23, 30);
  assert.equal(format.dayOffset(new Date(2026, 9, 9, 0, 1), now), 0);
  assert.equal(format.dayOffset(new Date(2026, 9, 10, 0, 1), now), 1);
  assert.equal(format.dayOffset('2026-10-08', now), -1);
  assert.equal(format.dayOffset('2026-12-25', now), 77);
  // Across the change of year and a month of 31 days.
  assert.equal(format.dayOffset('2027-01-01', new Date(2026, 11, 31, 12)), 1);
  assert.equal(format.relativeDay(now, now), 'Today');
  assert.equal(format.relativeDay('2026-10-08', now), 'Yesterday');
  assert.equal(format.relativeDay(new Date(2026, 9, 10, 6), now), 'Tomorrow');
  assert.equal(format.relativeDay('2026-10-11', now), null);
  assert.equal(format.relativeDay('2026-10-07', now), null);
});

test('the helpers Release C adds, in English region ZA', () => {
  inEnglishZA();
  assert.equal(format.dateText('2026-10-09', 'weekdayDayMonth'), 'Fri 9\u00a0Oct');
  assert.equal(format.dateText(AT, 'long'), 'Friday 9\u00a0October');
  assert.equal(format.dateText('2026-10-05', 'weekdayNarrow'), 'M');
  assert.equal(format.duration(5400), '1\u00a0h 30\u00a0min');
  assert.equal(format.duration(45), '45\u00a0s');
  assert.equal(format.duration(5400, 'long'), '1 hour, 30 minutes');
  assert.equal(format.duration(5400, 'narrow'), '1h 30m');
  assert.equal(format.unitText(4.5, 'gram'), '4.5\u00a0g');
  assert.equal(format.unitText(2, 'kilometer', 'long'), '2 kilometres');
  assert.equal(format.unitText(1.26, 'kilometer', 'short', 1), '1.3\u00a0km');
  assert.equal(format.listText(['Anna', 'Ben']), 'Anna and Ben');
  assert.equal(format.listText(['Anna', 'Ben', 'Cara']), 'Anna, Ben and Cara');
  assert.equal(format.listText(['Anna', 'Ben'], 'or'), 'Anna or Ben');
  assert.equal(format.listText(['1\u00a0h', '30\u00a0min'], 'unit'), '1\u00a0h, 30\u00a0min');
  assert.equal(format.signedNumber(1.25, 1), '+1.3');
  assert.equal(format.signedNumber(-2), '\u22122');
  assert.equal(format.signedNumber(0), '0');
  assert.equal(format.signedNumber(-0.04, 1), '0');
  assert.equal(format.signedNumber(0, 0, 'always'), '+0');
  assert.equal(format.signedNumber(-0.04, 1, 'always'), '+0');
  assert.equal(format.signedNumber(1250.5, 1), '+1\u00a0250.5');
  // The client's progress: the sign before rounding, ± for no change at all.
  assert.equal(format.signedNumber(0, 1, 'plusMinusZero'), '\u00b10');
  assert.equal(format.signedNumber(0.04, 1, 'plusMinusZero'), '+0');
  assert.equal(format.signedNumber(-0.04, 1, 'plusMinusZero'), '\u22120');
  assert.equal(format.signedNumber(-2.6, 1, 'plusMinusZero'), '\u22122.6');
  assert.deepEqual(format.numberMarks(), { decimal: '.', group: '\u00a0' });
});

test('the region and hour cycle follow the choice, in English', () => {
  // English has Latin digits only: a choice of other digits leaves them.
  applyFormats({ region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'arab' });
  assert.equal(format.time24(AT), '18:05');
  applyFormats({ region: 'ZA', hourCycle: 'h12', firstDay: 1, digits: null });
  assert.equal(format.time24(AT), '6:05\u202fpm');
  assert.equal(format.timeRange(AT, LATER), '6:05\u2009\u2013\u20097:30\u202fpm');
  applyFormats({ region: 'US', hourCycle: null, firstDay: null, digits: null });
  assert.equal(spaces(format.time24(AT)), '6:05 PM');
  assert.equal(format.dayMonth(AT), 'October 9');
  assert.equal(units.formatNumber(1250.5, 1), '1,250.5');
  assert.equal(units.parseNumber('1,250'), 1250);
  inEnglishZA();
  assert.equal(format.time24(AT), '18:05');
});
