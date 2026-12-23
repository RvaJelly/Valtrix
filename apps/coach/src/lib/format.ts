// Dates, times, durations and numbers in the format locale (design-worldwide 4.1, 4.3, 4.4). Every helper keeps the
// name and signature it had before Release C and asks the active formatters (fmt(), src/i18n/runtime.ts), which
// follow the app language and the region, hour cycle, first day of the week and digits chosen in Units and formats.
// In English with region ZA each one gives what it gave before, byte for byte (tests/format-golden.test.ts): 24-hour
// times ('18:00'), the day before the month ('Friday 9 October'), a no-break space between a day and its month and
// before the year, so '9 October' never breaks across two lines. The same file in both apps.
//
// Times and days are on the phone's clock, as before. Words CLDR does not give the way the apps use them ("just now",
// "Today", "midnight") are in i18n/en/format/app.json.

import type { DateStyle, Sign, UnitId } from '@/i18n/generated/core/types';
import { fmt, formatPrefs, languageOf, t } from '@/i18n/runtime';
import { zonedParts } from '@/lib/zones';

// Runs helpers of this file in English, region ZA, with nothing chosen (24-hour, weeks from Monday), whatever the
// person's language and Units and formats: `inEnglish(() => shortDate(d))` gives 'Tue 18 Oct' in every language. For
// the owner centre, which stays English and as before Release C (decision 19, design-worldwide 5.4); every other
// caller calls the helpers as they are. How the scope works: src/i18n/runtime.ts.
export { inEnglish } from '@/i18n/runtime';

const DAY_MS = 86_400_000;
// Marks a right-to-left locale may put around a sign or a number; they are not digits or marks of the number itself.
const BIDI_MARKS = /[\u200e\u200f\u061c\u2066-\u2069]/g;

// Rounds as the helpers always have (Math.round on the scaled value), so the digits shown are today's digits.
function round(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  const rounded = Math.round(value * factor) / factor;
  return Object.is(rounded, -0) ? 0 : rounded;
}

// "midnight" in place of 00:00 on a 12-hour clock, which only a person's choice turns on: English only
// (DECISIONS.md:61).
function saysMidnight(hours: number, minutes: number): boolean {
  return fmt().hourCycle() === 'h12' && hours % 24 === 0 && minutes === 0 && formatPrefs().locale.split('-')[0] === 'en';
}

// The start of a day on the phone's clock: a Date, or a day 'YYYY-MM-DD'.
function startOfDay(day: Date | string): number {
  if (typeof day === 'string') {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day.trim());
    if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime();
    const at = new Date(day);
    return new Date(at.getFullYear(), at.getMonth(), at.getDate()).getTime();
  }
  return new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
}

// '07:05', '18:00' (24-hour); '7:05 AM', 'midnight' (12-hour).
export function time24(d: Date): string {
  if (saysMidnight(d.getHours(), d.getMinutes())) return t('format.app.time.midnight');
  return fmt().time(d);
}

// '18:00–19:00'. A range that starts and ends at the same minute shows both ends, as it always has. On an English
// 12-hour clock an end at midnight says so, with each end in full: 'midnight – 7:00 am'.
export function timeRange(a: Date, b: Date): string {
  if (a.getHours() === b.getHours() && a.getMinutes() === b.getMinutes()) return `${time24(a)}–${time24(b)}`;
  if (saysMidnight(a.getHours(), a.getMinutes()) || saysMidnight(b.getHours(), b.getMinutes())) {
    return `${time24(a)}${rangeMark()}${time24(b)}`;
  }
  return fmt().timeRange(a, b);
}

// What stands between two times that both show in full: the middle of the range from 1 am to 1 pm.
function rangeMark(): string {
  const f = fmt();
  const am = new Date(2000, 0, 1, 1, 0);
  const pm = new Date(2000, 0, 1, 13, 0);
  const both = f.timeRange(am, pm);
  return both.slice(f.time(am).length, both.length - f.time(pm).length);
}

// 'Friday 9 October', with the year when it isn't this year.
export function longDate(d: Date, now = new Date()): string {
  // The year shows when the day is not in `now`'s year, whatever year the phone's clock is in: the formatters at
  // `now`'s clock decide.
  return fmt(now).date(d, 'long');
}

// 'Fri 9 Oct', with the year when it isn't this year.
export function shortDate(d: Date, now = new Date()): string {
  // Another year than `now`'s: 'medium', which the formatters at `now`'s clock give with the year.
  return fmt(now).date(d, sameYear(d, now) ? 'weekdayDayMonth' : 'medium');
}

// Whether `at` falls in `now`'s year on the calendar dates are shown in: the format zone's (formatPrefs().timeZone,
// which fmt(now).date() reads to leave out this year), else the phone's clock, as the formatters fall back. For a
// message's year select ('this' or 'another'), so a date near New Year shows its year exactly when its date does.
// `zone` is for tests.
export function sameYear(at: Date, now = new Date(), zone: string | null = formatPrefs().timeZone ?? null): boolean {
  if (zone) {
    const a = zonedParts(at, zone);
    const b = zonedParts(now, zone);
    if (a.exact && b.exact) return a.day.slice(0, 4) === b.day.slice(0, 4);
  }
  return at.getFullYear() === now.getFullYear();
}

// '18 October'
export function dayMonth(d: Date): string {
  return fmt().date(d, 'dayMonth');
}

// 'October 2026'
export function monthYear(d: Date): string {
  return fmt().date(d, 'monthYear');
}

// '18 Oct'
export function dayMonthShort(d: Date): string {
  return fmt().date(d, 'dayMonthShort');
}

// 'Mon'
export function weekdayShort(d: Date): string {
  return fmt().date(d, 'weekdayShort');
}

// 'Monday'
export function weekdayLong(d: Date): string {
  return fmt().date(d, 'weekday');
}

// 'now', 'in 25 min', 'in 3 h', 'tomorrow', 'in 4 days'. A time already past is 'now'.
export function relative(d: Date, now = new Date()): string {
  return fmt().relative(d.getTime() < now.getTime() ? now : d, now);
}

// 'just now', '5 min ago', '3 hours ago', 'yesterday', '4 days ago', else 'on 12 Oct'.
export function ago(d: Date, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - d.getTime()) / 60_000);
  if (!(minutes >= 1)) return t('format.app.ago.justNow');
  if (dayOffset(d, now) <= -7) return t('format.app.ago.onDay', { date: d });
  return fmt().relative(d, now);
}

// A countdown in minutes and seconds: '0:42', '1:00', '10:00'; from an hour '1:02:03'. Never below '0:00'.
export function minutesSeconds(totalSeconds: number): string {
  return fmt().timer(totalSeconds);
}

// ---------------------------------------------------------------------------------------------------------------
// For the helpers in other files (formats.md A.1 and A.2): days next to today, durations, units, lists and signs.

// Whole days from now's day to the day of `day` on the phone's clock: 0 today, 1 tomorrow, -1 yesterday. `day` is a
// Date or a day 'YYYY-MM-DD'.
export function dayOffset(day: Date | string, now = new Date()): number {
  return Math.round((startOfDay(day) - startOfDay(now)) / DAY_MS);
}

// 'Today', 'Yesterday' or 'Tomorrow' as a day's own title, or null for any other day: the caller shows that day its
// own way ('Mon 6 Oct', longDate). `day` is a Date or a day 'YYYY-MM-DD'.
export function relativeDay(day: Date | string, now = new Date()): string | null {
  const offset = dayOffset(day, now);
  if (offset === 0) return t('format.app.day.today');
  if (offset === -1) return t('format.app.day.yesterday');
  if (offset === 1) return t('format.app.day.tomorrow');
  return null;
}

// A date in one of the named styles of messages (design-worldwide 4.3): 'Thu 9 Oct' for 'weekdayDayMonth', 'M' for
// 'weekdayNarrow'. `day` is a Date or a day 'YYYY-MM-DD', which is that day wherever the phone is.
export function dateText(day: Date | string, style: DateStyle): string {
  return fmt().date(day, style);
}

// A length of time from its seconds, with CLDR's unit words joined as the language joins units: '1 h 30 min',
// '45 s'; width 'long' gives '1 hour, 30 minutes', 'narrow' '1h 30m'.
export function duration(seconds: number, width: 'short' | 'long' | 'narrow' = 'short'): string {
  return fmt().duration(seconds, width);
}

// A number with its unit: unitText(4.5, 'gram') → '4.5 g', unitText(2, 'kilometer', 'long') → '2 kilometres',
// unitText(1, 'day', 'long') → '1 day'. With `decimals`, rounded to at most that many decimals first, as formatNumber
// rounds. With `sign`, a change with its sign inside the unit's pattern (fmt().unit's sign option, formats.md 3.7), the
// sign as signedNumber writes it: unitText(-1.8, 'kilogram', 'short', 1, 'always') → '−1.8 kg', and '+0 cm' for a
// change too small to show with 'always'.
export function unitText(
  value: number,
  unit: UnitId,
  width: 'short' | 'long' | 'narrow' = 'short',
  decimals?: number,
  sign?: Exclude<Sign, 'auto'>,
): string {
  const f = fmt();
  if (!sign) return f.unit(decimals === undefined ? value : round(value, decimals), unit, width);
  const size = decimals === undefined ? Math.abs(value) : round(Math.abs(value), decimals);
  const text = f.unit(value < 0 ? -size : size, unit, width, { sign });
  // English keeps the real minus sign (U+2212) today's code writes by hand, as signedNumber does.
  return englishNumbers() ? text.replace('-', '\u2212') : text;
}

// Items joined as the language joins them: 'Anna and Ben', 'Anna, Ben and Cara'; 'or' gives 'Anna or Ben'; 'unit'
// joins amounts ('1 h, 30 min').
export function listText(items: string[], type: 'and' | 'or' | 'unit' = 'and'): string {
  return fmt().list(items, type);
}

// How a change shows its sign: 'exceptZero' and 'always' as CLDR decides them for the number as shown, and
// 'plusMinusZero' as the client's progress shows a change (signedNumber).
export type ChangeSign = Exclude<Sign, 'auto'> | 'plusMinusZero';

// The format locale's numbers are English's: English in any region, and the pseudo-locales, whose formats are English's
// (i18n/locales.json `formatsFrom`).
function englishNumbers(): boolean {
  const code = formatPrefs().locale;
  return code.split('-')[0] === 'en' || languageOf(code)?.pseudo === true;
}

// A change with its sign (design-worldwide 4.4), its size rounded to `decimals` as today's code rounds it (half away
// from zero): signedNumber(1.25, 1) → '+1.3'. With 'exceptZero' (the default) a number shown as 0 has no sign, with
// 'always' it is '+0'. Other languages take the locale's plus and minus signs (CLDR's, with the marks of right-to-left
// locales), and there 'plusMinusZero' is 'always'. English keeps the signs today's code writes by hand: U+2212 for
// minus (signedNumber(-2) → '−2'), and with 'plusMinusZero' the client's progress rule, the sign of the value before
// rounding ('+0' for 0.04 at one decimal, '−0' for -0.04) and '±0' for no change at all.
export function signedNumber(value: number, decimals = 0, sign: ChangeSign = 'exceptZero'): string {
  const f = fmt();
  const size = round(Math.abs(value), decimals);
  if (!englishNumbers()) {
    return f.number(value < 0 ? -size : size, 'decimal', { max: decimals, sign: sign === 'plusMinusZero' ? 'always' : sign });
  }
  if (sign === 'plusMinusZero') {
    return `${Math.abs(value) < 1e-9 ? '\u00b1' : value < 0 ? '\u2212' : '+'}${f.number(size, 'decimal', { max: decimals })}`;
  }
  return f.number(value < 0 ? -size : size, 'decimal', { max: decimals, sign }).replace('-', '\u2212');
}

// The format locale's decimal mark and digit-group mark, as numbers show them: '.' and a no-break space in English,
// region ZA; ',' and '.' in German. For text inputs and for reading typed amounts.
export function numberMarks(): { decimal: string; group: string } {
  const f = fmt();
  const marks = (s: string) => s.replace(BIDI_MARKS, '').replace(/\p{Nd}/gu, '');
  return { decimal: marks(f.number(1.5, 'decimal', { min: 1, max: 1 })), group: marks(f.number(1234567)).charAt(0) };
}
