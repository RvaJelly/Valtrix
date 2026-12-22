import { t } from '@/i18n/runtime';
import { fromDayKey } from '@/lib/food';
import { dateText, dayMonthShort, time24 } from '@/lib/format';
import { addDays, dayKey } from '@/lib/sessions';

// Short dates for the training and progress screens, in the person's language and region (the formatters of
// lib/format.ts): "9 Oct", "Thu 9 Oct" in English. Days are the person's own date (YYYY-MM-DD).

// '9 Oct'
export function dayMonth(day: string): string {
  return dayMonthShort(fromDayKey(day));
}

// 'Thu 9 Oct'
export function weekdayDayMonth(day: string): string {
  return dateText(fromDayKey(day), 'weekdayDayMonth');
}

// 'Today', 'Yesterday' or 'Mon 6 Oct'.
export function relativeDay(day: string, today = new Date()): string {
  if (day === dayKey(today)) return t('format.app.day.today');
  if (day === dayKey(addDays(today, -1))) return t('format.app.day.yesterday');
  return weekdayDayMonth(day);
}

// One letter for a 7-day bar chart: 'M', 'T', 'W'… (the language's own narrow weekday names).
export function weekdayLetter(day: string): string {
  return dateText(fromDayKey(day), 'weekdayNarrow');
}

// '17:05' from an ISO time.
export function clockTime(iso: string): string {
  return time24(new Date(iso));
}
