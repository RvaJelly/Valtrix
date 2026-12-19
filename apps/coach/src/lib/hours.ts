// Weekly booking hours on the trainer's clock: ranges like Monday 06:00 to 12:00. The database checks
// them (booking_hours_ok); this says what's wrong in words while the trainer edits, and tidies them.
// The stored times stay 'HH:MM' ('24:00' ends a day); they show in the person's hour cycle (design-worldwide 4.8):
// as stored on a 24-hour clock, '6:00 AM' and 'midnight' on a 12-hour one.

import type { HoursRange } from '@/lib/booking-rules';
import { fmt, t } from '@/i18n/runtime';
import { dateText, time24 } from '@/lib/format';

export const MAX_RANGES = 42;
// Every 5 minutes: the steps of the time pickers, and what the database accepts.
const STEP_MINUTES = 5;
const FROM = /^([01][0-9]|2[0-3]):[0-5][05]$/;
const TO = /^(([01][0-9]|2[0-3]):[0-5][05]|24:00)$/;
// A Monday, for the short names of the days (ISO: 1 is Monday).
const A_MONDAY = '2026-10-05';

function minutes(time: string) {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
}

function clock(total: number) {
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

// A stored time as the person reads it: '06:00' and '24:00' on a 24-hour clock (in the locale's digits and time
// separator), '6:00 AM' and 'midnight' on a 12-hour one.
export function hoursTime(time: string): string {
  const [h, m] = time.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return time;
  const at = new Date(2000, 0, 1, h % 24, m);
  if (h < 24 || fmt().hourCycle() === 'h12') return time24(at);
  // The end of the day on a 24-hour clock: 00:00 written with 24 for its hours.
  return time24(at).replace(/\p{Nd}+/u, fmt().digits('24'));
}

// '06:00–12:00'
export function rangeText(from: string, to: string): string {
  return `${hoursTime(from)}–${hoursTime(to)}`;
}

// 'Mon' for 1 … 'Sun' for 7.
function dayShort(day: number): string {
  const [y, m, d] = A_MONDAY.split('-').map(Number);
  return dateText(new Date(y, m - 1, d + day - 1, 12), 'weekdayShort');
}

// What's wrong with the hours, in words, or null when they're fine. Overlapping ranges on one day are
// named; touching ones are fine (they join when saved).
export function hoursProblem(ranges: HoursRange[]): string | null {
  if (ranges.length > MAX_RANGES) return t('format.app.hours.tooMany', { max: MAX_RANGES });
  for (const r of ranges) {
    if (!Number.isInteger(r.day) || r.day < 1 || r.day > 7) return t('format.app.hours.noDay');
    if (!FROM.test(r.from) || !TO.test(r.to)) return t('format.app.hours.badTime', { step: STEP_MINUTES });
    if (r.to <= r.from) return t('format.app.hours.endFirst');
  }
  for (let day = 1; day <= 7; day += 1) {
    const sorted = ranges.filter((r) => r.day === day).sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0));
    for (let i = 1; i < sorted.length; i += 1) {
      const before = sorted[i - 1];
      if (sorted[i].from < before.to) {
        return t('format.app.hours.overlap', {
          from: hoursTime(before.from),
          to: hoursTime(before.to),
          otherFrom: hoursTime(sorted[i].from),
          otherTo: hoursTime(sorted[i].to),
        });
      }
    }
  }
  return null;
}

// Sorted by day and time, with touching or overlapping ranges on a day joined into one.
export function normaliseHours(ranges: HoursRange[]): HoursRange[] {
  const out: HoursRange[] = [];
  for (let day = 1 as HoursRange['day']; day <= 7; day = (day + 1) as HoursRange['day']) {
    const sorted = ranges
      .filter((r) => r.day === day && r.to > r.from)
      .map((r) => ({ from: minutes(r.from), to: minutes(r.to) }))
      .sort((a, b) => a.from - b.from || a.to - b.to);
    let current: { from: number; to: number } | null = null;
    for (const r of sorted) {
      if (current && r.from <= current.to) current.to = Math.max(current.to, r.to);
      else {
        if (current) out.push({ day, from: clock(current.from), to: clock(current.to) });
        current = { ...r };
      }
    }
    if (current) out.push({ day, from: clock(current.from), to: clock(current.to) });
  }
  return out;
}

// One day's hours: "06:00–12:00, 16:00–19:00", or "Closed".
export function dayHours(ranges: HoursRange[], day: number): string {
  const mine = normaliseHours(ranges).filter((r) => r.day === day);
  if (!mine.length) return t('format.app.hours.closed');
  return fmt().list(mine.map((r) => rangeText(r.from, r.to)), 'unit');
}

// The week in one line: "Mon–Fri 06:00–10:00 · Sat 08:00–12:00", or "Closed every day". Days in a row
// with the same hours share a span.
export function hoursSummary(ranges: HoursRange[]): string {
  const text = [1, 2, 3, 4, 5, 6, 7].map((day) => {
    const mine = normaliseHours(ranges).filter((r) => r.day === day);
    return mine.length ? fmt().list(mine.map((r) => rangeText(r.from, r.to)), 'unit') : '';
  });
  const parts: string[] = [];
  let i = 0;
  while (i < 7) {
    if (!text[i]) {
      i += 1;
      continue;
    }
    let j = i;
    while (j + 1 < 7 && text[j + 1] === text[i]) j += 1;
    const span = j > i ? `${dayShort(i + 1)}–${dayShort(j + 1)}` : dayShort(i + 1);
    parts.push(`${span} ${text[i]}`);
    i = j + 1;
  }
  if (!parts.length) return t('format.app.hours.closedEveryDay');
  return parts.join(' · ');
}

// A length of time in words for the booking rules: '30 min', '1 hour', '12 hours', '1 day', '2 weeks'.
export function durationWords(total: number): string {
  if (total >= 10080 && total % 10080 === 0) return t('format.app.duration.weeks', { count: total / 10080 });
  if (total >= 1440 && total % 1440 === 0) return t('format.app.duration.days', { count: total / 1440 });
  if (total >= 60 && total % 60 === 0) return t('format.app.duration.hours', { count: total / 60 });
  return t('format.app.duration.minutes', { count: total });
}
