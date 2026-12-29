// i18n/core/types.ts
export type Category = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';
// n: a number, or the number as shown, in ASCII digits with its visible fraction digits ("1.0"), and for a compact
// number CLDR's compact exponent ("1.2c3") (DESIGN 1.8).
export type PluralFn = (locale: string, n: number | string) => Category;
export type NumberStyle = 'decimal' | 'integer' | 'percent' | 'compact';
export type DateStyle =
  | 'short' | 'medium' | 'long' | 'full' | 'dayMonth' | 'dayMonthShort'
  | 'dayMonthYear' // a full date without its weekday, always with the year: "13 October 2026" (PLAN M4c)
  | 'dayMonthShortOrYear' // dayMonthShort, with the year when it is another year: "8 Jan", "8 Jan 2027" (PLAN M4c)
  | 'month' | 'monthShort' // the month's name alone, stand-alone: "November", "Nov" (PLAN M5g)
  | 'weekdayDayMonth' | 'monthYear' | 'monthYearGenitive' | 'weekday' | 'weekdayShort' | 'weekdayNarrow';
export type TextContext = 'start' | 'middle' | 'standalone'; // where a relative time sits (DESIGN 4.3)
export type UnitId =
  | 'kilogram' | 'pound' | 'centimeter' | 'inch' | 'milliliter' | 'fluid-ounce' | 'gram'
  | 'kilocalorie' | 'kilometer' | 'mile' | 'day' | 'hour' | 'minute' | 'second' | 'liter';
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7; // ISO: 1 is Monday, 7 is Sunday
export type FormatPrefs = {
  locale: string; // the app language, a code from i18n/locales.json
  region: string; // ISO 3166 region, already resolved (DESIGN 4.1)
  hourCycle: 'h12' | 'h23';
  firstDay: Weekday;
  digits: string; // CLDR numbering system: 'latn', 'arab', 'deva', ...
  timeZone?: string; // IANA zone; the device's when absent
};
export type FormatPack = { lang: string; gaps: string[]; [field: string]: unknown };
export interface TextOps {
  plain(text: string): string; // compatibility forms to plain forms, every Nd digit to ASCII (DESIGN 4.4, 4.9)
}
export type Part =
  | string
  | [0, string]
  | [0, string, 'ltr']
  | [1, string, NumberStyle]
  | [2, string, DateStyle]
  | [3, string, 'short']
  | [4, string, Record<string, Part[]>]
  | [4, string, Record<string, Part[]>, 'compact']
  | [5, string, Record<string, Part[]>]
  | [6, string, Part[]]
  | [7, string]
  | [8, string, string];
export type Compiled = string | Part[];
export type Sign = 'auto' | 'always' | 'exceptZero';
export interface Formatters {
  number(n: number, style?: NumberStyle, opts?: { min?: number; max?: number; sign?: Sign }): string;
  operand(n: number, style?: NumberStyle, opts?: { min?: number; max?: number }): string; // DESIGN 1.8
  date(d: Date | string, style: DateStyle): string;
  // midnight: the word that stands for 00:00, on an English 12-hour clock only (DESIGN 4.3, PLAN M4c); without it
  // every time shows in figures.
  time(d: Date | string, midnight?: string): string;
  timeRange(start: Date | string, end: Date | string, midnight?: string): string;
  relative(d: Date | string, now: Date, context?: TextContext): string;
  unit(n: number, unit: UnitId, width?: 'short' | 'long' | 'narrow', opts?: { sign?: Sign }): string;
  duration(seconds: number, width?: 'short' | 'long' | 'narrow'): string;
  timer(seconds: number): string; // "m:ss" under an hour, "h:mm:ss" from an hour (PLAN F1d)
  money(cents: number, currency: string, opts?: { sign?: Sign }): string;
  list(items: string[], type?: 'and' | 'or' | 'unit'): string;
  regionName(region: string): string;
  languageName(code: string): string;
  currencyName(currency: string, count?: number): string;
  zoneCity(zone: string): string | null;
  parseNumber(text: string): number | null;
  digits(text: string): string;
  firstDay(): Weekday;
  hourCycle(): 'h12' | 'h23';
}
// clock: now, for what "this year" is in date() (PLAN F1d); the device's clock when absent.
export type CreateFormatters = (
  pack: FormatPack, regions: unknown, prefs: FormatPrefs, text: TextOps, clock?: () => Date,
) => Formatters;
