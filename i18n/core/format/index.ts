// The formatters of one format locale (DESIGN 4): dates, times, numbers, units, money, lists and names from a CLDR 48
// format pack, with no Intl except for time-zone offsets (zone.ts).

import type {
  CreateFormatters,
  DateStyle,
  FormatPack,
  FormatPrefs,
  Formatters,
  NumberStyle,
  Sign,
  TextContext,
  TextOps,
  UnitId,
} from '../types.ts';
import { pluralCategory } from '../plural.ts';
import { formatInterval, formatPattern, intervalMark } from './dates.ts';
import type { DateContext } from './dates.ts';
import { compact, decimal, localDigits, money, parsePattern, patternOf, symbolsOf } from './numbers.ts';
import type { Shown } from './numbers.ts';
import { viewOf } from './pack.ts';
import { wallOf, wallOfDay } from './zone.ts';
import type { Wall } from './zone.ts';
import { cldrZone } from './zone-ids.ts';

export { cldrZone, ZONE_ALIASES } from './zone-ids.ts';

export type Clock = () => Date;

// The styles that are one name alone, each a single stand-alone field. No pack holds a pattern for them.
// - weekdayNarrow: the narrow name of the day ("M", "T"), for day strips and weekday pickers (PLAN F1d). CLDR's
//   skeleton EEEEE gives "ccccc" in 97 of the 99 languages and "EEEEE" in fr and sr, and the packs carry only the
//   stand-alone narrow names, which dates.ts reads for both.
// - month, monthShort: the month's name ("November", "Nov"), for a message that writes the days beside it as numbers,
//   so a language that puts the month first can too ("16–22 November", isiZulu "Novemba 16–22"; PLAN M5g). A pack
//   without a stand-alone name gives the format one (pack.ts).
type NameStyle = 'weekdayNarrow' | 'month' | 'monthShort';
const NAME_PATTERNS: Record<NameStyle, string> = { weekdayNarrow: 'ccccc', month: 'LLLL', monthShort: 'LLL' };
const isNameStyle = (style: DateStyle): style is NameStyle => Object.prototype.hasOwnProperty.call(NAME_PATTERNS, style);

const DATE_KEYS: Record<Exclude<DateStyle, NameStyle>, [string, string]> = {
  // style: [pattern this year, pattern another year]
  short: ['short', 'short'],
  medium: ['medium', 'mediumYear'],
  weekdayDayMonth: ['medium', 'medium'],
  long: ['long', 'longYear'],
  full: ['longYear', 'longYear'],
  dayMonth: ['dayMonth', 'dayMonth'],
  dayMonthShort: ['dayMonthShort', 'dayMonthShort'],
  dayMonthYear: ['dayMonthYear', 'dayMonthYear'],
  dayMonthShortOrYear: ['dayMonthShort', 'dayMonthShortYear'],
  monthYear: ['monthYear', 'monthYear'],
  monthYearGenitive: ['monthYearGenitive', 'monthYearGenitive'],
  weekday: ['weekday', 'weekday'],
  weekdayShort: ['weekdayShort', 'weekdayShort'],
};

// Patterns for a pack that lacks one (never the case for a pack the tool wrote).
const DATE_FALLBACK: Record<string, string> = {
  short: 'y-MM-dd',
  medium: 'EEE d MMM',
  mediumYear: 'EEE d MMM y',
  long: 'EEEE d MMMM',
  longYear: 'EEEE d MMMM y',
  dayMonth: 'd MMMM',
  dayMonthShort: 'd MMM',
  dayMonthShortYear: 'd MMM y',
  dayMonthYear: 'd MMMM y',
  monthYear: 'LLLL y',
  monthYearGenitive: 'MMMM y',
  weekday: 'cccc',
  weekdayShort: 'ccc',
};

const UNIT_LISTS = { long: 'unit', short: 'unitShort', narrow: 'unitNarrow' } as const;

// ICU's contextual list words: Spanish "y" becomes "e" before an "i" sound and "o" becomes "u" before an "o" sound;
// Hebrew "ו" takes a hyphen before a word not in Hebrew letters (icu4c listformatter.cpp).
function listPatternFor(lang: string, pattern: string, next: string): string {
  if (lang === 'es') {
    if (pattern === '{0} y {1}' && /^(i|hi(?![ae])|hi$)/i.test(next)) return '{0} e {1}';
    if (pattern === '{0} o {1}' && /^(o|8|ho|11(?: |$))/i.test(next)) return '{0} u {1}';
  }
  if (lang === 'he' && pattern === '{0} ו{1}' && next && !/^[֐-׿יִ-ﭏ]/.test(next)) return '{0} ו-{1}';
  return pattern;
}

function upperFirst(text: string, lang: string): string {
  const first = text.codePointAt(0);
  if (first === undefined) return text;
  const ch = String.fromCodePoint(first);
  const rest = text.slice(ch.length);
  if (ch === 'i' && (lang === 'tr' || lang === 'az')) return `İ${rest}`;
  const up = ch.toUpperCase();
  return ([...up].length === 1 ? up : ch) + rest;
}

const SPACES = /[\s\u00a0\u202f\u2009\u2007\u066c]/g;
const BIDI = /[\u200e\u200f\u061c]/g;

function create(pack: FormatPack, regions: unknown, prefs: FormatPrefs, text: TextOps, clock: Clock = () => new Date()): Formatters {
  const lang = prefs.locale;
  const base = lang.split('-')[0];
  const view = viewOf(pack, prefs.region);
  const symbols = symbolsOf(view, prefs.digits);
  const plural = (n: number | string) => pluralCategory(lang, n);
  const ctx: DateContext = { view, digits: (ascii) => localDigits(ascii, symbols.digits) };
  const decimalPattern = patternOf(view, symbols, 'pattern', '#,##0.###');
  const percentPattern = patternOf(view, symbols, 'percentPattern', '#,##0%');
  const currencyDigits = (() => {
    const r = regions as { currencyDigits?: Record<string, number> } | null;
    return (code: string) => {
      const table = r && typeof r === 'object' ? r.currencyDigits : undefined;
      const d = table?.[code] ?? table?.DEFAULT;
      return typeof d === 'number' ? d : 2;
    };
  })();

  const toWall = (d: Date | string): Wall | null => {
    if (typeof d === 'string') {
      const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.trim());
      if (day) return wallOfDay(Number(day[1]), Number(day[2]), Number(day[3]));
      const t = Date.parse(d);
      return Number.isNaN(t) ? null : wallOf(t, prefs.timeZone);
    }
    const t = d.getTime();
    return Number.isNaN(t) ? null : wallOf(t, prefs.timeZone);
  };
  // A calendar day "YYYY-MM-DD" is that day in every zone; anything else is an instant.
  const calendarDay = (d: Date | string): Wall | null => {
    if (typeof d !== 'string') return null;
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d.trim());
    return day ? wallOfDay(Number(day[1]), Number(day[2]), Number(day[3])) : null;
  };
  const toMs = (d: Date | string): number => (typeof d === 'string' ? Date.parse(d) : d.getTime());
  // A time of day, with `midnight` for 00:00 on an English 12-hour clock (DESIGN 4.3), as the apps' time24().
  const saysMidnight = (w: Wall) => prefs.hourCycle === 'h12' && base === 'en' && w.hour === 0 && w.minute === 0;
  const timeText = (w: Wall, midnight?: string) =>
    midnight && saysMidnight(w)
      ? midnight
      : formatPattern(ctx, view.text(`times.${prefs.hourCycle}`) ?? (prefs.hourCycle === 'h12' ? 'h:mm a' : 'HH:mm'), w);
  const datePattern = (key: string) => view.text(`dates.${key}`) ?? DATE_FALLBACK[key];

  const show = (n: number, style: NumberStyle = 'decimal', opts: { min?: number; max?: number; sign?: Sign } = {}): Shown => {
    switch (style) {
      case 'integer':
        return decimal(n, decimalPattern, symbols, { min: 0, max: 0, sign: opts.sign });
      case 'percent':
        return decimal(n, percentPattern, symbols, { ...opts, scale: 2 });
      case 'compact':
        return compact(n, view, symbols, plural, { sign: opts.sign, pattern: decimalPattern });
      default:
        return decimal(n, decimalPattern, symbols, opts);
    }
  };

  const fillNumber = (pattern: string, number: string) => pattern.replace('{0}', number);

  const joinList = (items: string[], key: string): string => {
    if (items.length === 0) return '';
    if (items.length === 1) return items[0];
    const word = view.text('lists.orWord') ?? '';
    const pattern = (part: string) => view.text(`lists.${key}.${part}`) ?? '{0}, {1}';
    const apply = (p: string, a: string, b: string) =>
      listPatternFor(base, p, b).replace(/\{([01w])\}/g, (_m, k: string) => (k === '0' ? a : k === '1' ? b : word));
    if (items.length === 2) return apply(pattern('two'), items[0], items[1]);
    let out = apply(pattern('start'), items[0], items[1]);
    for (let i = 2; i < items.length - 1; i++) out = apply(pattern('middle'), out, items[i]);
    return apply(pattern('end'), out, items[items.length - 1]);
  };

  // The number goes into CLDR's unit pattern as number() writes it, with its sign as `sign` asks (a signed change with
  // its unit, '+1.2 kg', formats.md 3.7); the plural form follows the number as shown.
  const unitText = (n: number, unit: UnitId, width: 'short' | 'long' | 'narrow' = 'short', sign: Sign = 'auto') => {
    const shown = show(n, 'decimal', { sign });
    const pattern = view.text(`units.${unit}.${width}.${plural(shown.operand)}`) ?? `{0} ${unit}`;
    return fillNumber(pattern, shown.text);
  };

  const relativeUnit = (unit: string, dir: 'future' | 'past', n: number) => {
    const shown = show(n, 'integer');
    const pattern = view.text(`relative.${unit}.${dir}.${plural(shown.operand)}`) ?? (dir === 'future' ? '+{0}' : '-{0}');
    return fillNumber(pattern, shown.text);
  };

  const dayNumber = (w: Wall) => Date.UTC(w.year, w.month - 1, w.day) / 86400000;

  const formatters: Formatters = {
    number(n, style, opts) {
      return show(n, style, opts).text;
    },
    operand(n, style, opts) {
      return show(n, style, opts).operand;
    },
    date(d, style) {
      const w = toWall(d);
      if (!w) return '';
      if (isNameStyle(style)) return formatPattern(ctx, NAME_PATTERNS[style], w);
      const [thisYear, otherYear] = DATE_KEYS[style] ?? DATE_KEYS.medium;
      const now = wallOf(clock().getTime(), prefs.timeZone);
      return formatPattern(ctx, datePattern(w.year === now.year ? thisYear : otherYear), w);
    },
    time(d, midnight) {
      const w = toWall(d);
      return w ? timeText(w, midnight) : '';
    },
    timeRange(start, end, midnight) {
      const a = toWall(start);
      const b = toWall(end);
      if (!a || !b) return '';
      const cycle = prefs.hourCycle;
      if (a.hour === b.hour && a.minute === b.minute) return timeText(a, midnight);
      // An end that reads as a word leaves each end in full, with the mark CLDR puts between a morning and an
      // afternoon time: "midnight – 7:00 am", "10:00 pm – midnight".
      const word = !!midnight && (saysMidnight(a) || saysMidnight(b));
      const key = word || (cycle === 'h12' && a.hour < 12 !== b.hour < 12) ? 'a' : a.hour !== b.hour ? 'h' : 'm';
      const pattern = view.text(`ranges.${cycle}.${key}`);
      if (pattern && word) return timeText(a, midnight) + intervalMark(pattern) + timeText(b, midnight);
      if (pattern) return formatInterval(ctx, pattern, a, b);
      const fallback = view.text('ranges.fallback') ?? '{0} – {1}';
      return fallback.replace(/\{([01])\}/g, (_m, k: string) => timeText(k === '0' ? a : b, midnight));
    },
    relative(d, now, context: TextContext = 'middle') {
      const nowMs = now.getTime();
      if (Number.isNaN(nowMs)) return '';
      const word = (path: string) => view.text(path) ?? '';
      const day = calendarDay(d);
      const t = day ? nowMs : toMs(d); // an instant; a calendar day is counted below by its date alone
      if (Number.isNaN(t)) return '';
      const diff = t - nowMs;
      let out: string;
      if (day) {
        // A calendar day counts in days from today's date on the wall clock of now, as date() reads it: "today",
        // "tomorrow", "yesterday", "in 3 days", "3 days ago".
        const days = dayNumber(day) - dayNumber(wallOf(nowMs, prefs.timeZone));
        if (days === 0) out = word('relative.day.this');
        else if (days === 1) out = word('relative.day.next');
        else if (days === -1) out = word('relative.day.prev');
        else out = relativeUnit('day', days > 0 ? 'future' : 'past', Math.abs(days));
      } else if (diff > 0) {
        const minutes = Math.round(diff / 60000);
        if (minutes <= 0) out = word('relative.now');
        else if (minutes < 60) out = relativeUnit('minute', 'future', minutes);
        else {
          const days = dayNumber(wallOf(t, prefs.timeZone)) - dayNumber(wallOf(nowMs, prefs.timeZone));
          if (days === 0 || (days === 1 && minutes < 12 * 60)) out = relativeUnit('hour', 'future', Math.round(minutes / 60));
          else if (days === 1) out = word('relative.day.next');
          else out = relativeUnit('day', 'future', days);
        }
      } else {
        const minutes = Math.floor(-diff / 60000);
        if (minutes < 1) out = word('relative.now');
        else if (minutes < 60) out = relativeUnit('minute', 'past', minutes);
        else {
          const days = dayNumber(wallOf(nowMs, prefs.timeZone)) - dayNumber(wallOf(t, prefs.timeZone));
          const hours = Math.floor(minutes / 60);
          if (days === 0 || hours < 12) out = relativeUnit('hour', 'past', hours);
          else if (days === 1) out = word('relative.day.prev');
          else out = relativeUnit('day', 'past', days);
        }
      }
      if (context === 'start' || (context === 'standalone' && view.read('transforms.relative') === 1)) return upperFirst(out, base);
      return out;
    },
    unit(n, unit, width = 'short', opts) {
      return unitText(n, unit, width, opts?.sign ?? 'auto');
    },
    duration(seconds, width = 'short') {
      const total = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      const parts: string[] = [];
      if (h) parts.push(unitText(h, 'hour', width));
      if (m) parts.push(unitText(m, 'minute', width));
      if (s) parts.push(unitText(s, 'second', width));
      if (!parts.length) parts.push(unitText(0, 'minute', width));
      return joinList(parts, UNIT_LISTS[width] ?? 'unitShort');
    },
    timer(seconds) {
      // A countdown or a stopwatch: "0:42", "10:00", "1:02:03" (PLAN F1d), in whole seconds rounded up and never
      // below zero, as today's minutesSeconds (apps/*/src/lib/format.ts:98-101); the hours count on past 24. The
      // digits of the format locale and its CLDR time separator (DESIGN 4.3).
      const total = Number.isFinite(seconds) ? Math.max(0, Math.ceil(seconds)) : 0;
      const h = Math.floor(total / 3600);
      const m = Math.floor((total % 3600) / 60);
      const s = total % 60;
      const two = (n: number) => localDigits(String(n).padStart(2, '0'), symbols.digits);
      const lead = localDigits(String(h || m), symbols.digits);
      return h ? `${lead}${symbols.time}${two(m)}${symbols.time}${two(s)}` : `${lead}${symbols.time}${two(s)}`;
    },
    money(cents, currency, opts) {
      const code = currency.toUpperCase();
      const whole = Math.round(cents);
      const digits = currencyDigits(code);
      const amount = whole / 100;
      const fraction = whole % 100 === 0 ? 0 : digits;
      return money(amount, fraction, code, view, symbols, opts?.sign ?? 'auto');
    },
    list(items, type = 'and') {
      return joinList(items, type === 'or' ? 'or' : type === 'unit' ? 'unit' : 'and');
    },
    regionName(region) {
      return view.name('regionNames', region.toUpperCase()) ?? region;
    },
    languageName(code) {
      return view.name('languageNames', code) ?? code;
    },
    currencyName(currency, count) {
      const code = currency.toUpperCase();
      if (count === undefined) return view.text(`currencies.${code}.name`) ?? code;
      return view.text(`currencies.${code}.${plural(show(count).operand)}`) ?? code;
    },
    zoneCity(zone) {
      // The packs key cities by CLDR id; a phone may report the IANA name ("Asia/Kolkata" for "Asia/Calcutta").
      return view.zoneCity(cldrZone(zone));
    },
    parseNumber(input) {
      const { primary, secondary } = parsePattern(decimalPattern);
      return parseLocalNumber(
        text.plain(input),
        symbols.decimal,
        symbols.group,
        view.text('numbers.latn.decimal') ?? '.',
        view.text('numbers.latn.group') ?? ',',
        { primary, secondary },
      );
    },
    digits(input) {
      return localDigits(input, symbols.digits);
    },
    firstDay() {
      return prefs.firstDay;
    },
    hourCycle() {
      return prefs.hourCycle;
    },
  };
  return formatters;
}

// A typed number (DESIGN 4.4), after TextOps.plain has made every digit ASCII and every compatibility form plain:
// U+066B and the locale's decimal mark are decimal marks; a single "." or "," followed by exactly three digits is a
// group mark when it is the locale's group mark, else a decimal mark; spaces, U+066C and the locale's group mark
// between digit groups are ignored. A "." or "," repeated with no other mark separates groups of three digits, or,
// when it is the locale's group mark, the groups of the locale's own pattern (`grouping`: Indian "12,34,567" is
// primary 3, secondary 2). Null when it is not a number.
export function parseLocalNumber(
  input: string,
  decimal: string,
  group: string,
  latnDecimal = '.',
  latnGroup = ',',
  grouping: { primary: number; secondary: number } = { primary: 3, secondary: 3 },
): number | null {
  const marks = (s: string) => s.replace(BIDI, '');
  let s = marks(input).trim();
  let negative = false;
  if (/^[-−]/.test(s)) {
    negative = true;
    s = s.slice(1);
  } else if (s.startsWith('+')) s = s.slice(1);
  s = s.trim();
  const dec = marks(decimal);
  const grp = marks(group);
  const latnDec = marks(latnDecimal);
  const latnGrp = marks(latnGroup);
  // Marks that are neither "." nor ",": decimal marks become ".", group marks go.
  for (const g of [grp, latnGrp]) if (g && g !== '.' && g !== ',' && !/\s/.test(g)) s = s.split(g).join('');
  s = s.replace(SPACES, '');
  s = s.replace(/٫/g, '\u0001');
  for (const d of [dec, latnDec]) if (d && d !== '.' && d !== ',') s = s.split(d).join('\u0001');
  if (!/^[\d.,\u0001]+$/.test(s) || !/\d/.test(s)) return null;
  const groupMark = grp === '.' || grp === ',' ? grp : null;
  let normal: string;
  if (s.includes('\u0001')) {
    // An explicit decimal mark: "." and "," before it separate groups.
    if (s.split('\u0001').length > 2) return null;
    const [int, frac] = s.split('\u0001');
    if (/[.,]/.test(frac)) return null;
    normal = `${int.replace(/[.,]/g, '')}.${frac}`;
  } else {
    const dots = (s.match(/\./g) ?? []).length;
    const commas = (s.match(/,/g) ?? []).length;
    if (dots && commas) {
      // Both: the last one is the decimal mark, the other separates groups.
      const decimalMark = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',';
      const other = decimalMark === '.' ? ',' : '.';
      const [int, frac, extra] = s.split(other).join('').split(decimalMark);
      if (extra !== undefined) return null;
      normal = `${int}.${frac}`;
    } else if (dots + commas > 1) {
      // "1,250,000": groups only when every group after the first has three digits, or, for the locale's own group
      // mark, when the groups follow its pattern ("1,25,000" and "12,34,567" in hi-IN: the last group has the
      // primary size, the ones before it the secondary size, the first at most that).
      const mark = dots ? '.' : ',';
      const [head, ...tail] = s.split(mark);
      const { primary, secondary } = grouping;
      const threes = tail.every((p) => p.length === 3);
      const own =
        mark === groupMark &&
        primary > 0 &&
        secondary > 0 &&
        head.length <= secondary &&
        tail[tail.length - 1].length === primary &&
        tail.slice(0, -1).every((p) => p.length === secondary);
      if (!head || !(threes || own)) return null;
      normal = head + tail.join('');
    } else if (dots + commas === 1) {
      const mark = dots ? '.' : ',';
      const [int, frac] = s.split(mark);
      normal = /^\d{3}$/.test(frac) && int.length > 0 && mark === groupMark ? int + frac : `${int}.${frac}`;
    } else normal = s;
  }
  if (!/^(\d+\.?\d*|\.\d+)$/.test(normal)) return null;
  const value = Number(normal);
  if (!Number.isFinite(value)) return null;
  return negative ? -value : value;
}

// clock: now, for what "this year" is in date() (longDate leaves out the current year); the device's clock when absent.
export const createFormatters: CreateFormatters = create;
