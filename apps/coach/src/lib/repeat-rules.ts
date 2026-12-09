// Repeat bookings in words and numbers, for the booking form. The database makes the sessions (12
// weeks ahead, topped up as time goes on); this only counts what the button will book. The counting
// functions are pure; the words come from the catalogue (coach.calendar.repeat) and the formatters.

import { t } from '@/i18n/runtime';
import { errorKey } from '@/lib/errors';
import { dateText, dayMonth } from '@/lib/format';
import { dayFromKey } from '@/lib/zones';

const DAY_MS = 86_400_000;
// Weekdays as codes in sentences (design-worldwide 1.9), Monday 1 … Sunday 7.
const WEEKDAY_CODES = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export type WeekdayCode = (typeof WEEKDAY_CODES)[number];
// A Monday, for the names of the days.
const A_MONDAY = new Date(2026, 9, 5, 12);

function utc(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

function keyOf(time: number) {
  const d = new Date(time);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

// How many sessions a repeat books now: every week from the first day to the earlier of `until` and
// today + 83 days (the database makes 12 weeks at a time), less the skipped days.
export function seriesCount(firstDay: string, until: string | null, today: string, skip: string[]): number {
  const horizon = utc(today) + 83 * DAY_MS;
  const last = until ? Math.min(utc(until), horizon) : horizon;
  const skipped = new Set(skip);
  let count = 0;
  for (let t = utc(firstDay); t <= last; t += 7 * DAY_MS) {
    if (!skipped.has(keyOf(t))) count += 1;
  }
  return count;
}

// The day of the last session of a repeat that runs `weeks` weeks: firstDay + 7 × (weeks − 1).
export function untilDay(firstDay: string, weeks: number): string {
  return keyOf(utc(firstDay) + 7 * Math.max(0, weeks - 1) * DAY_MS);
}

// The choices of a repeat's Until, keys to words: no end date, 4, 8 or 12 weeks, or a day to pick (that day, when
// one is picked: `picked`, 'YYYY-MM-DD'). No end first; the week keys start with a letter, as number-like keys would
// come first in the chips.
export function untilOptions(picked?: string | null): Record<string, string> {
  return {
    none: t('coach.calendar.repeat.until.none'),
    w4: t('coach.calendar.repeat.until.weeks', { count: 4 }),
    w8: t('coach.calendar.repeat.until.weeks', { count: 8 }),
    w12: t('coach.calendar.repeat.until.weeks', { count: 12 }),
    pick: picked ? dayMonth(dayFromKey(picked)) : t('coach.calendar.repeat.until.pick'),
  };
}

// The database's refusal when "This and later" moves to a day outside the session's week (public.change_series), by its
// key in the error map: a refusal is recognised by key, never by its words, which are in the person's language.
export const SAME_WEEK_KEY = 'errors.server.pickDayInSame';

// Whether `error` is that refusal: the scope sheet then says why the next time it opens.
export function isSameWeekRefusal(error: unknown): boolean {
  return errorKey(error) === SAME_WEEK_KEY;
}

// The code of a weekday (Monday 1 … Sunday 7) for "every {weekday}" sentences: 'tue' for 2.
export function weekdayCode(weekday: number): WeekdayCode {
  return WEEKDAY_CODES[(((weekday - 1) % 7) + 7) % 7];
}

// A stored time 'HH:MM' as a moment on the phone's clock, for {start, time, short} in a message.
export function clockTime(time: string): Date {
  const [h, m] = time.split(':').map(Number);
  return new Date(2000, 0, 1, h || 0, m || 0);
}

// "Every Tuesday at 07:00" (weekday Monday 1 … Sunday 7; time 'HH:MM'), in the person's hour cycle.
export function repeatLabel(weekday: number, time: string): string {
  return t('coach.calendar.repeat.every', { weekday: weekdayCode(weekday), start: clockTime(time) });
}

// "Tuesday" for weekday 2: the day's name on its own (a title).
export function weekdayName(weekday: number): string {
  return dateText(new Date(A_MONDAY.getFullYear(), A_MONDAY.getMonth(), A_MONDAY.getDate() + (weekday - 1), 12), 'weekday');
}
