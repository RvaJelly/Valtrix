// A client's workout plan: workouts on chosen days of the week, or on any day, from a first day
// to a last one (none: every week). A program given to the client adds its workouts dated to their
// weeks. The client ticks each one off in the Voltrix app.

import { fmt, t } from '@/i18n/runtime';
import { timesThisWeek } from '@/lib/plan-dates';

export { runsOn, timesThisWeek } from '@/lib/plan-dates';

export type PlanItem = {
  id: string;
  client_id: string;
  workout_id: string;
  position: number;
  // 1 = Monday to 7 = Sunday. Empty means any day, once a week.
  weekdays: number[];
  note: string | null;
  // The first and last day it runs (YYYY-MM-DD); none on workouts added on their own.
  starts_on: string | null;
  ends_on: string | null;
  // The program on the client's plan it came with.
  assignment_id: string | null;
  workouts: { name: string; client_id?: string | null } | null;
};

export const PLAN_COLUMNS =
  'id, client_id, workout_id, position, weekdays, note, starts_on, ends_on, assignment_id, workouts(name, client_id)';

// A day of the week of 1 = Monday to 7 = Sunday: 1 January 2024 was a Monday.
function dayOfWeek(day: number): string {
  return `2024-01-0${day}`;
}

// Monday first, like the calendar. The names are the language's ('Mon', 'Monday' in English), read each time they
// are used, never once when the file loads (which would keep the language the app started in).
export const WEEKDAYS = ([1, 2, 3, 4, 5, 6, 7] as const).map((day) => ({
  day,
  get short(): string {
    return fmt().date(dayOfWeek(day), 'weekdayShort');
  },
  get long(): string {
    return fmt().date(dayOfWeek(day), 'weekday');
  },
}));

// 'Any day', 'Every day', or the days' short names in order, joined by the language's separator: 'Mon · Wed · Fri'.
export function daysLabel(weekdays: number[]) {
  if (!weekdays.length) return t('coach.records.plan.anyDay');
  if (weekdays.length === 7) return t('coach.records.plan.everyDay');
  return [...weekdays]
    .sort((a, b) => a - b)
    .map((d) => WEEKDAYS[d - 1]?.short)
    .join(t('coach.records.plan.dayList.separator'));
}

// How many times a workout is planned each week: once per chosen day, or once for "any day".
export function timesPerWeek(item: Pick<PlanItem, 'weekdays'>) {
  return item.weekdays.length || 1;
}

// Ticks this week count up to the planned number, whichever days they were done on.
export function doneThisWeek(item: Pick<PlanItem, 'weekdays'>, ticks: string[] | undefined) {
  return Math.min(ticks?.length ?? 0, timesPerWeek(item));
}

// The week starting `monday`: how many plan workouts are due (only days inside each one's dates
// and its program's end) and how many of those are ticked. The same count as clients_overview
// and Voltrix.
export function weekProgress(
  items: PlanItem[],
  ticks: Map<string, string[]>,
  monday?: string,
  assignmentEnds?: Map<string, string>,
) {
  let planned = 0;
  let done = 0;
  for (const item of items) {
    const times = monday
      ? timesThisWeek(item, monday, item.assignment_id ? assignmentEnds?.get(item.assignment_id) : null)
      : timesPerWeek(item);
    planned += times;
    done += Math.min(ticks.get(item.id)?.length ?? 0, times);
  }
  return { planned, done };
}
