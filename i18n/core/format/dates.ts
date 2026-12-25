// Dates and times from CLDR patterns (DESIGN 4.3), Gregorian only.

import type { View } from './pack.ts';
import type { Wall } from './zone.ts';

type Item = { field: string } | { text: string };

const cache = new Map<string, Item[]>();

// A CLDR date pattern ("EEEE d MMMM y", "h:mm a", "d 'de' MMMM") as fields and literal text.
export function itemsOf(pattern: string): Item[] {
  const hit = cache.get(pattern);
  if (hit) return hit;
  const items: Item[] = [];
  let text = '';
  for (let i = 0; i < pattern.length; ) {
    const ch = pattern[i];
    if (ch === "'") {
      if (pattern[i + 1] === "'") {
        text += "'";
        i += 2;
        continue;
      }
      let j = i + 1;
      for (; j < pattern.length; j++) {
        if (pattern[j] === "'") {
          if (pattern[j + 1] === "'") {
            text += "'";
            j++;
          } else break;
        } else text += pattern[j];
      }
      i = j + 1;
      continue;
    }
    if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (pattern[j] === ch) j++;
      if (text) items.push({ text });
      text = '';
      items.push({ field: pattern.slice(i, j) });
      i = j;
      continue;
    }
    text += ch;
    i++;
  }
  if (text) items.push({ text });
  cache.set(pattern, items);
  return items;
}

const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

export type DateContext = {
  view: View;
  digits: (ascii: string) => string;
};

const pad = (n: number, width: number) => String(n).padStart(width, '0');

function monthName(ctx: DateContext, month: number, standalone: boolean, width: 'wide' | 'abbr'): string {
  const ctxName = standalone ? 'standalone' : 'format';
  return ctx.view.text(`months.${ctxName}.${width}.m${month}`) ?? ctx.view.text(`months.format.wide.m${month}`) ?? String(month);
}

function dayName(ctx: DateContext, weekday: number, standalone: boolean, width: 'wide' | 'abbr' | 'narrow'): string {
  const key = DAY_KEYS[weekday];
  if (width === 'narrow') return ctx.view.text(`days.standalone.narrow.${key}`) ?? dayName(ctx, weekday, standalone, 'abbr');
  return ctx.view.text(`days.${standalone ? 'standalone' : 'format'}.${width}.${key}`) ?? key;
}

// One field of a pattern for a wall clock.
function field(ctx: DateContext, f: string, w: Wall): string {
  const ch = f[0];
  const n = f.length;
  switch (ch) {
    case 'y':
    case 'u':
      return ctx.digits(n === 2 ? pad(w.year % 100, 2) : pad(w.year, n));
    case 'M':
    case 'L': {
      if (n <= 2) return ctx.digits(pad(w.month, n));
      const standalone = ch === 'L';
      if (n === 3) return monthName(ctx, w.month, standalone, 'abbr');
      if (n === 4) return monthName(ctx, w.month, standalone, 'wide');
      // MMMMM: the packs carry no narrow month names, as no skeleton of DESIGN 4.3 uses them (each would be one more
      // gap message for the languages CLDR lacks); the first letter of the abbreviated name stands in.
      return [...monthName(ctx, w.month, standalone, 'abbr')][0] ?? '';
    }
    case 'd':
      return ctx.digits(pad(w.day, n));
    case 'E':
      return dayName(ctx, w.weekday, false, n === 4 ? 'wide' : n >= 5 ? 'narrow' : 'abbr');
    case 'c':
    case 'e':
      if (n <= 2) return ctx.digits(String(((w.weekday + 6) % 7) + 1));
      return dayName(ctx, w.weekday, ch === 'c', n === 4 ? 'wide' : n >= 5 ? 'narrow' : 'abbr');
    case 'a':
    case 'b':
    case 'B':
      return ctx.view.text(w.hour < 12 ? 'periods.am' : 'periods.pm') ?? (w.hour < 12 ? 'AM' : 'PM');
    case 'h':
      return ctx.digits(pad(w.hour % 12 === 0 ? 12 : w.hour % 12, n));
    case 'H':
      return ctx.digits(pad(w.hour, n));
    case 'K':
      return ctx.digits(pad(w.hour % 12, n));
    case 'k':
      return ctx.digits(pad(w.hour === 0 ? 24 : w.hour, n));
    case 'm':
      return ctx.digits(pad(w.minute, n));
    case 's':
      return ctx.digits(pad(w.second, n));
    case 'G':
      return '';
    default:
      return '';
  }
}

export function formatPattern(ctx: DateContext, pattern: string, w: Wall): string {
  let out = '';
  for (const item of itemsOf(pattern)) out += 'field' in item ? field(ctx, item.field, w) : item.text;
  return out;
}

// The kind a field letter stands for, to find where an interval pattern repeats a field.
const KIND: Record<string, string> = {
  y: 'y', u: 'y', M: 'M', L: 'M', d: 'd', E: 'E', c: 'E', e: 'E', a: 'a', b: 'a', B: 'a',
  h: 'h', H: 'h', K: 'h', k: 'h', m: 'm', s: 's',
};

// Where the end of an interval pattern begins: its first repeated field.
function splitOf(items: Item[]): number {
  const seen = new Set<string>();
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (!('field' in item)) continue;
    const kind = KIND[item.field[0]] ?? item.field[0];
    if (seen.has(kind)) return i;
    seen.add(kind);
  }
  return items.length;
}

// What an interval pattern writes between its start and its end: " – " of "h:mm a – h:mm a".
export function intervalMark(pattern: string): string {
  const items = itemsOf(pattern);
  const before = items[splitOf(items) - 1];
  return before && 'text' in before ? before.text : ' – ';
}

// A CLDR interval pattern ("HH:mm – HH:mm", "h:mm – h:mm a"): the part up to the first repeated field formats the
// start, the rest the end.
export function formatInterval(ctx: DateContext, pattern: string, start: Wall, end: Wall): string {
  const items = itemsOf(pattern);
  const split = splitOf(items);
  let out = '';
  items.forEach((item, i) => {
    out += 'field' in item ? field(ctx, item.field, i < split ? start : end) : item.text;
  });
  return out;
}
