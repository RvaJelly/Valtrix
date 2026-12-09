import { fromDayKey } from '@/lib/food';
import { dateText, dayMonthShort, weekdayShort } from '@/lib/format';

// Short dates for a client's workouts, progress and habits, in the person's language and region (the formatters
// of lib/format.ts): "9 Oct", "Thu 9 Oct" in English. Days are the client's own date (YYYY-MM-DD).

// '9 Oct'
export function dayMonth(day: string): string {
  return dayMonthShort(fromDayKey(day));
}

// 'Thu 9 Oct'
export function weekdayDayMonth(day: string): string {
  return dateText(fromDayKey(day), 'weekdayDayMonth');
}

// 'Thu'
export function weekdayOf(day: string): string {
  return weekdayShort(fromDayKey(day));
}
