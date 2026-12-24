// Records golden.json (PLAN F1b; DESIGN 4.3, 12.2): what today's apps/coach/src/lib/format.ts, lib/units.ts and
// lib/money.ts show (and lib/days.ts and lib/social.ts's compactCount, built from them), as English in region ZA,
// each beside the formatter call that must give the same bytes; then a few other locales, time zones and digit
// systems from Node's Intl (CLDR 48), for the on-device check page. PLAN F1d appended the timer, litres and narrow
// weekday names after the vectors F1b recorded, which keep their ids. Run it before Release C changes those files
// (F5 rewrites them over the core); a run on unchanged files gives the same vectors:
//
//   node i18n/tests/fixtures/cldr/record-golden.mjs
//
// F5 has changed them, so it no longer runs; vectors added since come from append-golden.mjs (PLAN M4c).
//
// It runs today's code in Africa/Johannesburg, the zone today's code was written for (it reads the device clock's
// zone). format-golden.test.mjs checks the formatters against the file; it never re-records.
import fs from 'node:fs';
import path from 'node:path';
import { stripTypeScriptTypes } from 'node:module';
import { I18N } from './helpers.mjs';

process.env.TZ = 'Africa/Johannesburg';
if (new Date('2026-06-15T00:00:00Z').getHours() !== 2) throw new Error('record-golden: the zone did not change to Africa/Johannesburg.');
if (process.versions.cldr !== '48.0') throw new Error(`record-golden: Node carries CLDR ${process.versions.cldr}, not 48.0.`);

const LIB = path.join(I18N, '..', 'apps', 'coach', 'src', 'lib');
const format = await import(path.join(LIB, 'format.ts'));
const units = await import(path.join(LIB, 'units.ts'));
const money = await import(path.join(LIB, 'money.ts'));
// lib/days.ts and lib/social.ts import modules with side effects (Supabase), so their two helpers are taken from the
// source text: days.ts builds weekdayDayMonth from format.ts as below, and compactCount is pure.
const social = fs.readFileSync(path.join(LIB, 'social.ts'), 'utf8');
const compactSource = /export function compactCount\(n: number\) \{[\s\S]*?\n\}/.exec(social)?.[0];
if (!compactSource) throw new Error('record-golden: compactCount not found in lib/social.ts.');
const compactCount = new Function(`${stripTypeScriptTypes(compactSource.replace(/^export /, ''))}; return compactCount;`)();
const days = fs.readFileSync(path.join(LIB, 'days.ts'), 'utf8');
if (!days.includes('return `${weekdayShort(date)} ${dayMonthShort(date)}`;')) throw new Error('record-golden: lib/days.ts weekdayDayMonth changed.');
const fromDayKey = (key) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
const weekdayDayMonth = (key) => `${format.weekdayShort(fromDayKey(key))} ${format.dayMonthShort(fromDayKey(key))}`;

const ZA = { locale: 'en', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Africa/Johannesburg' };
const PREFS = {
  ZA,
  'de-DE': { locale: 'de', region: 'DE', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Europe/Berlin' },
  'de-DE-NY': { locale: 'de', region: 'DE', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'America/New_York' },
  'de-DE-Kolkata': { locale: 'de', region: 'DE', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Asia/Kolkata' },
  'de-DE-LordHowe': { locale: 'de', region: 'DE', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Australia/Lord_Howe' },
  'de-DE-Kiritimati': { locale: 'de', region: 'DE', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Pacific/Kiritimati' },
  'en-US': { locale: 'en', region: 'US', hourCycle: 'h12', firstDay: 7, digits: 'latn', timeZone: 'America/New_York' },
  'fr-FR': { locale: 'fr', region: 'FR', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Europe/Paris' },
  'ar-EG': { locale: 'ar', region: 'EG', hourCycle: 'h12', firstDay: 6, digits: 'arab', timeZone: 'Africa/Cairo' },
  'fa-IR': { locale: 'fa', region: 'IR', hourCycle: 'h23', firstDay: 6, digits: 'arabext', timeZone: 'Asia/Tehran' },
  'hi-IN-deva': { locale: 'hi', region: 'IN', hourCycle: 'h12', firstDay: 7, digits: 'deva', timeZone: 'Asia/Kolkata' },
  'ja-JP': { locale: 'ja', region: 'JP', hourCycle: 'h23', firstDay: 7, digits: 'latn', timeZone: 'Asia/Tokyo' },
  'ru-RU': { locale: 'ru', region: 'RU', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Europe/Moscow' },
  'pt-BR': { locale: 'pt-BR', region: 'BR', hourCycle: 'h23', firstDay: 7, digits: 'latn', timeZone: 'America/Sao_Paulo' },
  'zu-ZA': { locale: 'zu', region: 'ZA', hourCycle: 'h23', firstDay: 1, digits: 'latn', timeZone: 'Africa/Johannesburg' },
};

const vectors = [];
// A date argument is {"date": ISO}; "now" is the clock and the relative time's now.
const at = (iso) => ({ date: new Date(iso).toISOString() });
const add = (v) => vectors.push({ id: `${v.prefs}-${vectors.length + 1}`, ...v });

// ---------- English in ZA, from today's code ----------
const NOW = new Date('2026-10-09T10:00:00+02:00'); // a Friday
const MOMENTS = [
  '2026-01-05T07:05:00+02:00',
  '2026-02-14T00:00:00+02:00',
  '2026-03-01T00:05:00+02:00',
  '2026-04-30T12:00:00+02:00',
  '2026-05-31T23:59:00+02:00',
  '2026-06-15T18:00:00+02:00',
  '2026-07-04T09:30:00+02:00',
  '2026-08-09T13:45:00+02:00',
  '2026-09-24T06:00:00+02:00',
  '2026-10-09T18:00:00+02:00',
  '2026-11-11T11:11:00+02:00',
  '2026-12-31T23:00:00+02:00',
  '2025-12-25T08:00:00+02:00',
  '2027-01-01T00:30:00+02:00',
];
const za = (from, call, args, expected, now = NOW) => add({ prefs: 'ZA', from, now: now.toISOString(), call, args, expected, match: 'exact' });

for (const iso of MOMENTS) {
  const d = new Date(iso);
  za('lib/format.ts time24', 'time', [at(iso)], format.time24(d));
  za('lib/format.ts longDate', 'date', [at(iso), 'long'], format.longDate(d, NOW));
  za('lib/format.ts shortDate', 'date', [at(iso), 'medium'], format.shortDate(d, NOW));
  za('lib/format.ts dayMonth', 'date', [at(iso), 'dayMonth'], format.dayMonth(d));
  za('lib/format.ts monthYear', 'date', [at(iso), 'monthYear'], format.monthYear(d));
  za('lib/format.ts monthYear', 'date', [at(iso), 'monthYearGenitive'], format.monthYear(d));
  za('lib/format.ts dayMonthShort', 'date', [at(iso), 'dayMonthShort'], format.dayMonthShort(d));
  za('lib/format.ts weekdayShort', 'date', [at(iso), 'weekdayShort'], format.weekdayShort(d));
  za('lib/format.ts weekdayLong', 'date', [at(iso), 'weekday'], format.weekdayLong(d));
  // "full" is longDate with its year (DESIGN 4.3): today's longDate seen from the next year.
  const nextYear = new Date(d.getFullYear() + 1, 2, 1, 10);
  za('lib/format.ts longDate (another year)', 'date', [at(iso), 'full'], format.longDate(d, nextYear), nextYear);
}
for (const key of ['2026-10-09', '2026-01-01', '2026-02-28', '2026-12-31', '2027-06-14']) {
  za('lib/days.ts weekdayDayMonth', 'date', [key, 'weekdayDayMonth'], weekdayDayMonth(key));
  za('lib/days.ts dayMonth', 'date', [key, 'dayMonthShort'], format.dayMonthShort(fromDayKey(key)));
}
for (const [a, b] of [
  ['2026-10-09T18:00:00+02:00', '2026-10-09T19:00:00+02:00'],
  ['2026-10-09T07:05:00+02:00', '2026-10-09T07:50:00+02:00'],
  ['2026-10-09T09:30:00+02:00', '2026-10-09T14:00:00+02:00'],
  ['2026-10-09T23:00:00+02:00', '2026-10-09T23:45:00+02:00'],
]) {
  za('lib/format.ts timeRange', 'timeRange', [at(a), at(b)], format.timeRange(new Date(a), new Date(b)));
}
// relative(): "now", "in 25 min", "in 3 h", "tomorrow", "in 4 days" (lib/format.ts:72-82), for now and later; an
// earlier time is ago()'s.
const MIN = 60000;
for (const minutes of [0, 1, 25, 59, 60, 89, 90, 179, 13 * 60, 14 * 60, 20 * 60, 24 * 60, 30 * 60, 2 * 24 * 60, 4 * 24 * 60, 10 * 24 * 60, 40 * 24 * 60]) {
  const d = new Date(NOW.getTime() + minutes * MIN);
  za('lib/format.ts relative', 'relative', [at(d), { now: true }], format.relative(d, NOW));
}
// ago(): "5 min ago", "3 hours ago", "yesterday", "4 days ago" (lib/format.ts:84-95). Not "just now" (under a
// minute) nor "on 12 Oct" (a week or more): those are F5's messages (format.*), not CLDR's.
for (const minutes of [1, 5, 59, 60, 61, 119, 120, 3 * 60, 10 * 60, 11 * 60 + 59, 12 * 60, 20 * 60, 30 * 60, 2 * 24 * 60, 4 * 24 * 60, 6 * 24 * 60]) {
  const d = new Date(NOW.getTime() - minutes * MIN);
  const today = format.ago(d, NOW);
  if (today === 'just now' || today.startsWith('on ')) continue;
  za('lib/format.ts ago', 'relative', [at(d), { now: true }], today);
}

// Numbers: formatNumber(value, decimals) is number(value, 'decimal', { max: decimals }). Not the values where
// today's Math.round(value * 10^d) / 10^d and the formatters' rounding of the number as written, halves away from
// zero as in ICU, differ: a negative half (-2.5 is "-2" today, "-3" now) and a half that floating point stores below
// itself (1.005 is "1" today, "1.01" now).
for (const [value, decimals] of [[0, 0], [8250, 0], [2.25, 1], [62.5, 2], [62.5, 0], [-1234.5, 1], [1e6, 0], [1234567.891, 2], [0.1 + 0.2, 2], [-0.001, 2], [999.999, 2], [12, 0], [-8250, 0], [100000, 0], [1250.75, 1]]) {
  za('lib/units.ts formatNumber', 'number', [value, 'decimal', { max: decimals }], units.formatNumber(value, decimals));
}
for (const steps of [0, 12, 999, 1000, 8250, 12345, 1234567]) za('lib/units.ts formatSteps', 'number', [steps], units.formatSteps(steps));
// Units: the value converted and rounded as today, then the unit pattern.
for (const [kg, unit] of [[62.5, 'kg'], [62.5, 'lb'], [1250, 'kg'], [0, 'kg'], [80.25, 'kg'], [100, 'lb'], [0.5, 'kg'], [3000, 'lb']]) {
  za('lib/units.ts formatWeight', 'unit', [units.fromKg(kg, unit), unit === 'kg' ? 'kilogram' : 'pound'], units.formatWeight(kg, unit));
}
for (const [kg, unit] of [[80.3, 'kg'], [77.4, 'kg'], [100, 'lb'], [140, 'kg'], [1000, 'kg']]) {
  const value = unit === 'lb' ? Math.round(kg * units.LB_PER_KG) : Math.round(kg * 2) / 2;
  za('lib/units.ts formatEstimate', 'unit', [value, unit === 'kg' ? 'kilogram' : 'pound'], units.formatEstimate(kg, unit));
}
for (const [cm, unit] of [[82.5, 'cm'], [82.5, 'in'], [180, 'cm'], [180, 'in'], [1500, 'cm']]) {
  za('lib/units.ts formatLength', 'unit', [units.fromCm(cm, unit), unit === 'cm' ? 'centimeter' : 'inch'], units.formatLength(cm, unit));
}
// Water below 1 000 ml, and in fl oz for lb; from 1 000 ml ("2.1 L") with the F1d vectors at the end.
for (const [ml, unit] of [[750, 'kg'], [250, 'kg'], [0, 'kg'], [999, 'kg'], [250, 'lb'], [2000, 'lb'], [3785, 'lb']]) {
  const value = unit === 'lb' ? Math.round(ml / units.ML_PER_FL_OZ) : Math.round(ml);
  za('lib/units.ts formatWater', 'unit', [value, unit === 'lb' ? 'fluid-ounce' : 'milliliter'], units.formatWater(ml, unit));
}
// Sleep: "7 h 30 min" is a duration in the short unit list.
for (const minutes of [450, 480, 45, 0, 61, 600, 59.6]) za('lib/units.ts formatSleep', 'duration', [Math.round(minutes) * 60, 'short'], units.formatSleep(minutes));
// Rest: "45 s", "90 s", "2 min"; not "2:30 min" (a minute and seconds, F5's message).
for (const seconds of [0, 45, 90, 119, 120, 180, 300, 600]) {
  const today = units.restLabel(seconds);
  const call = seconds < 120 ? [seconds, 'second'] : [seconds / 60, 'minute'];
  za('lib/units.ts restLabel', 'unit', call, today);
}
// Typed numbers that today's parseNumber reads (it refuses a sign and grouping, which DESIGN 4.4 now reads).
for (const text of ['62,5', ' 62.5 ', '62.5', '1,250', '1.250', '7', '.5', '0', 'abc', '', '12a', '1,2,3']) {
  za('lib/units.ts parseNumber', 'parseNumber', [text], units.parseNumber(text));
}

// Money: the 12 currencies, cents only when not whole, U+2212 after the symbol for a negative amount.
for (const c of money.CURRENCIES) {
  for (const cents of [40000, 125000, 125050, 5, 0, -125050, 10000000, 99]) {
    za('lib/money.ts formatMoney', 'money', [cents, c.code], money.formatMoney(cents, c.code));
  }
}
za('lib/money.ts formatMoney (a code it does not know)', 'money', [500, 'XYZ'], money.formatMoney(500, 'XYZ'));
// Compact counts: "1.2K", toward zero (lib/social.ts:42-46).
for (const n of [0, 7, 999, 1000, 1049, 1234, 9999, 10000, 12345, 99999, 999999, 1000000, 1234567, 9999999, 12345678, 123456789]) {
  za('lib/social.ts compactCount', 'number', [n, 'compact'], compactCount(n));
}

// ---------- Other locales, zones and digit systems, from Node's Intl ----------
const DATE_OPTIONS = {
  medium: { weekday: 'short', month: 'short', day: 'numeric' },
  long: { weekday: 'long', month: 'long', day: 'numeric' },
  full: { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' },
  dayMonth: { month: 'long', day: 'numeric' },
  monthYear: { month: 'long', year: 'numeric' },
};
const intlTag = (p) => `${p.locale === 'pt-BR' ? 'pt' : p.locale}-${p.region}-u-ca-gregory-nu-${p.digits}`;
const intl = (key, call, args, expected, now = NOW) => add({ prefs: key, from: `Node ${process.version} Intl (CLDR ${process.versions.cldr})`, now: now.toISOString(), call, args, expected, match: 'spaces' });

const LATE = '2026-10-09T21:45:00Z';
const MORNING = '2026-10-09T06:05:00Z';
for (const key of ['de-DE', 'en-US', 'fr-FR', 'ar-EG', 'fa-IR', 'hi-IN-deva', 'ja-JP', 'ru-RU', 'pt-BR', 'zu-ZA']) {
  const p = PREFS[key];
  const tag = intlTag(p);
  for (const [style, options] of Object.entries(DATE_OPTIONS)) {
    intl(key, 'date', [at(LATE), style], new Intl.DateTimeFormat(tag, { ...options, timeZone: p.timeZone }).format(new Date(LATE)));
  }
  const clock = { hour: 'numeric', minute: 'numeric', hourCycle: p.hourCycle, timeZone: p.timeZone };
  intl(key, 'time', [at(MORNING)], new Intl.DateTimeFormat(tag, clock).format(new Date(MORNING)));
  intl(key, 'time', [at(LATE)], new Intl.DateTimeFormat(tag, clock).format(new Date(LATE)));
  intl(key, 'timeRange', [at(MORNING), at('2026-10-09T07:35:00Z')], new Intl.DateTimeFormat(tag, clock).formatRange(new Date(MORNING), new Date('2026-10-09T07:35:00Z')));
  for (const n of [1234567.891, -12.5, 0.5]) intl(key, 'number', [n], new Intl.NumberFormat(tag).format(n));
  intl(key, 'number', [0.256, 'percent'], new Intl.NumberFormat(tag, { style: 'percent' }).format(0.256));
  intl(key, 'number', [1234567, 'compact'], new Intl.NumberFormat(tag, { notation: 'compact', roundingMode: 'trunc' }).format(1234567));
  for (const [cents, code] of [[125050, 'EUR'], [125000, 'USD'], [-500, 'ZAR']]) {
    const whole = cents % 100 === 0;
    const nf = new Intl.NumberFormat(tag, { style: 'currency', currency: code, minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : 2 });
    intl(key, 'money', [cents, code], nf.format(cents / 100));
  }
  for (const [n, unit, width] of [[2, 'kilogram', 'short'], [5, 'kilogram', 'long'], [1, 'hour', 'long'], [21, 'minute', 'narrow']]) {
    intl(key, 'unit', [n, unit, width], new Intl.NumberFormat(tag, { style: 'unit', unit, unitDisplay: width }).format(n));
  }
  const rtf = new Intl.RelativeTimeFormat(tag);
  intl(key, 'relative', [at(new Date(NOW.getTime() - 3 * 60 * MIN)), { now: true }], rtf.format(-3, 'hour'));
  intl(key, 'relative', [at(new Date(NOW.getTime() + 5 * 24 * 60 * MIN)), { now: true }], rtf.format(5, 'day'));
  intl(key, 'list', [['A', 'B', 'C']], new Intl.ListFormat(tag).format(['A', 'B', 'C']));
}
// Time zones: the wall clock of the zone, across a DST change and at a half-hour or 45-minute offset.
for (const key of ['de-DE-NY', 'de-DE-Kolkata', 'de-DE-LordHowe', 'de-DE-Kiritimati']) {
  const p = PREFS[key];
  const tag = intlTag(p);
  for (const iso of ['2026-01-15T12:00:00Z', '2026-07-15T12:00:00Z', '2026-03-08T06:59:00Z', '2026-03-08T07:01:00Z', '2026-10-09T23:30:00Z']) {
    intl(key, 'time', [at(iso)], new Intl.DateTimeFormat(tag, { hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZone: p.timeZone }).format(new Date(iso)));
    intl(key, 'date', [at(iso), 'long'], new Intl.DateTimeFormat(tag, { ...DATE_OPTIONS.long, timeZone: p.timeZone }).format(new Date(iso)));
  }
}

// ---------- PLAN F1d: timers, litres and narrow weekday names ----------
// English in ZA, from today's code: minutesSeconds under an hour (from an hour the timer writes "h:mm:ss" where
// today's countdown, which never runs that long, would write "60:00"); formatWater from 1 000 ml, the value rounded
// to one decimal as today shows it; the letters of client lib/days.ts weekdayLetter and of coach
// components/day-pick-sheet.tsx, Monday first.
for (const seconds of [0, 0.2, 1, 9, 41.2, 42, 59, 59.4, 60, 61, 119, 599, 600, 601, 899, 900, 3599, -1, -0.5]) {
  za('lib/format.ts minutesSeconds', 'timer', [seconds], format.minutesSeconds(seconds));
}
for (const ml of [1000, 1049, 1050, 1150, 1250, 2125, 2150, 2500, 9999, 10000, 12345, 99999, 100000, 1234567]) {
  za('lib/units.ts formatWater (1 000 ml and more)', 'unit', [Number(units.trim(ml / 1000, 1)), 'liter'], units.formatWater(ml, 'kg'));
}
const clientDays = fs.readFileSync(path.join(I18N, '..', 'apps', 'client', 'src', 'lib', 'days.ts'), 'utf8');
if (!clientDays.includes('return weekdayShort(fromDayKey(day)).slice(0, 1);')) throw new Error('record-golden: client lib/days.ts weekdayLetter changed.');
const weekdayLetter = (key) => format.weekdayShort(fromDayKey(key)).slice(0, 1);
for (const key of ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09', '2026-10-10', '2026-10-11', '2026-01-01', '2027-06-14']) {
  za('lib/days.ts weekdayLetter (client)', 'date', [key, 'weekdayNarrow'], weekdayLetter(key));
}
const pickSheet = fs.readFileSync(path.join(LIB, '..', 'components', 'day-pick-sheet.tsx'), 'utf8');
const letters = /const LETTERS = (\[[^\]]*\]);/.exec(pickSheet)?.[1];
if (!letters) throw new Error('record-golden: LETTERS not found in coach components/day-pick-sheet.tsx.');
JSON.parse(letters.replace(/'/g, '"')).forEach((letter, i) => {
  za('components/day-pick-sheet.tsx LETTERS', 'date', [`2026-11-${String(16 + i).padStart(2, '0')}`, 'weekdayNarrow'], letter);
});
// The other locales, from Node's Intl: a timer is the digits Intl writes and the mark Intl puts between the minutes
// and the seconds of a time (skeleton Hms); litres are Intl's unit "liter"; narrow weekday names are Intl's.
function intlTimer(tag, seconds) {
  const parts = new Intl.DateTimeFormat(tag, { hour: 'numeric', minute: '2-digit', second: '2-digit', hourCycle: 'h23', timeZone: 'UTC' }).formatToParts(new Date(Date.UTC(2026, 0, 1, 1, 2, 3)));
  const sep = parts[parts.findIndex((x) => x.type === 'minute') + 1].value;
  const one = new Intl.NumberFormat(tag, { useGrouping: false });
  const two = new Intl.NumberFormat(tag, { useGrouping: false, minimumIntegerDigits: 2 });
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h ? `${one.format(h)}${sep}${two.format(m)}${sep}${two.format(s)}` : `${one.format(m)}${sep}${two.format(s)}`;
}
for (const key of ['de-DE', 'en-US', 'fr-FR', 'ar-EG', 'fa-IR', 'hi-IN-deva', 'ja-JP', 'ru-RU', 'pt-BR', 'zu-ZA']) {
  const p = PREFS[key];
  const tag = intlTag(p);
  for (const seconds of [42, 600, 3723, 90061]) intl(key, 'timer', [seconds], intlTimer(tag, seconds));
  for (const [n, width] of [[2.1, 'short'], [1, 'long'], [5, 'long'], [1234.5, 'short'], [0.5, 'narrow']]) {
    intl(key, 'unit', [n, 'liter', width], new Intl.NumberFormat(tag, { style: 'unit', unit: 'liter', unitDisplay: width }).format(n));
  }
  intl(key, 'date', [at(LATE), 'weekdayNarrow'], new Intl.DateTimeFormat(tag, { weekday: 'narrow', timeZone: p.timeZone }).format(new Date(LATE)));
  intl(key, 'date', ['2026-10-05', 'weekdayNarrow'], new Intl.DateTimeFormat(tag, { weekday: 'narrow', timeZone: 'UTC' }).format(new Date('2026-10-05T12:00:00Z')));
}

const golden = {
  v: 1,
  note: 'Recorded by tests/fixtures/cldr/record-golden.mjs. Each vector: build the formatters for prefs (the key into "prefs") with the clock at "now", call "call" with "args" ({"date": ISO} is a Date, {"now": true} is the clock\'s Date), and expect "expected": byte for byte when "match" is "exact" (English in ZA, from today\'s code named in "from"), or with U+00A0 and U+202F read as U+0020 when "match" is "spaces" (from Node\'s Intl, DESIGN 4.3).',
  recorded: { node: process.version, cldr: process.versions.cldr, tz: process.env.TZ },
  prefs: PREFS,
  vectors,
};
const out = path.join(I18N, 'tests', 'fixtures', 'cldr', 'golden.json');
// One vector a line, so a change shows as the lines it touches.
const head = JSON.stringify({ ...golden, vectors: [] }, null, 1).replace(/\n \"vectors\": \[\]\n\}$/, '');
fs.writeFileSync(out, `${head}\n "vectors": [\n${vectors.map((v) => `  ${JSON.stringify(v)}`).join(',\n')}\n ]\n}\n`);
console.log(`record-golden: ${vectors.length} vectors (${vectors.filter((v) => v.match === 'exact').length} from today's code) in ${path.relative(process.cwd(), out)}`);
