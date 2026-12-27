import { t } from '@/i18n/runtime';
import { dateText, listText } from '@/lib/format';
import { addDay, firstDayFrom, runsOn, timesThisWeek } from '@/lib/plan-dates';
import { callRpc } from '@/lib/rpc';
import { addDays, dayKey, startOfDay } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { LB_PER_KG, type WeightUnit } from '@/lib/units';

export { programWeek, runsOn, timesThisWeek } from '@/lib/plan-dates';

// The client's workout plan: workouts their trainers put on chosen days of the
// week, or on any day. The client ticks each one off when it's done.

// One workout in the plan, as the my_plan function returns it.
export type PlanItem = {
  plan_item_id: string;
  // The client's link with this trainer, which is also their chat.
  chat_id: string;
  trainer_id: string;
  trainer_name: string | null;
  business_name: string | null;
  trainer_avatar: string | null;
  workout_id: string;
  workout_name: string;
  workout_notes: string | null;
  workout_video_path: string | null;
  // 1 = Monday to 7 = Sunday. Empty means any day, once a week.
  weekdays: number[];
  note: string | null;
  position: number;
  exercise_count: number;
  // The days (YYYY-MM-DD) it was ticked off this week.
  done_on: string[];
  // The trainer's current weight units, for weights saved without their own unit.
  trainer_units: 'kg' | 'lb';
  // The rest come from my_plan_v2, and are null from my_plan (an older database) and for
  // workouts planned before programs, which run every week.
  // The first and last day it runs (YYYY-MM-DD): its own end or its program's, the earlier.
  starts_on: string | null;
  ends_on: string | null;
  // The program on the plan it came with.
  assignment_id: string | null;
  program_name: string | null;
  // A Monday.
  program_starts_on: string | null;
  program_weeks: number | null;
  // After "End program", the new end.
  program_ends_on: string | null;
};

// A program on the client's plan, as its workouts this week show it.
export type PlanProgram = {
  assignment_id: string;
  name: string;
  starts_on: string;
  weeks: number;
  ends_on: string;
  trainer_id: string;
  trainer_name: string | null;
  business_name: string | null;
};

// One exercise in a planned workout, as my_plan_workout returns it.
export type PlanExercise = {
  id: string;
  position: number;
  exercise_name: string;
  // The built-in library's key (design-worldwide 7.7), for showing its name in the reader's language with
  // exerciseName(). my_plan_workout_v2 doesn't send it yet, so the stored name shows; never matched by name.
  key?: string | null;
  muscle_group: string;
  equipment: string;
  instructions: string | null;
  sets: number;
  reps: string;
  weight: string | null;
  // The unit the trainer wrote the weight in.
  weight_unit: 'kg' | 'lb' | null;
  rest_seconds: number | null;
  notes: string | null;
  video_path: string | null;
};

// Monday first, like the trainer's calendar: ISO weekdays, 1 = Monday to 7 = Sunday.
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 7] as const;

// The muscle groups and equipment of exercises, as the database stores them (codes of the messages
// client.workouts.workout.kind and client.workouts.muscle.*, client.workouts.equipment.*).
export const MUSCLE_GROUPS = [
  'chest',
  'back',
  'shoulders',
  'arms',
  'legs',
  'glutes',
  'core',
  'full_body',
  'cardio',
] as const;
export const EQUIPMENT = ['none', 'barbell', 'dumbbell', 'kettlebell', 'machine', 'cable', 'band', 'other'] as const;
export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
export type Equipment = (typeof EQUIPMENT)[number];

// "Chest · Dumbbell" as client.workouts.workout.kind takes it: what is known of the two, or null when neither is.
// Equipment 'other' is the code otherKind (a message's select keeps "other" for its fallback).
export function kindArgs(muscle: string, equipment: string) {
  const group = (MUSCLE_GROUPS as readonly string[]).includes(muscle) ? (muscle as MuscleGroup) : null;
  const gear = (EQUIPMENT as readonly string[]).includes(equipment) ? (equipment as Equipment) : null;
  if (!group && !gear) return null;
  return {
    shape: group && gear ? 'both' : group ? 'muscle' : 'equipment',
    muscle: group ?? 'chest',
    equipment: gear === 'other' ? 'otherKind' : (gear ?? 'none'),
  } as const;
}

// 1 = Monday to 7 = Sunday.
export function isoWeekday(date: Date) {
  return ((date.getDay() + 6) % 7) + 1;
}

// Weeks start on Monday.
export function startOfWeek(date: Date) {
  return addDays(startOfDay(date), -(isoWeekday(date) - 1));
}

// A YYYY-MM-DD day as a local date, for showing it ("Sun 29 Nov").
export function dateOf(day: string) {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// A weekday's short name in the person's language ('Mon' for 1): 1 January 2024 was a Monday.
export function weekdayName(weekday: number): string {
  return dateText(`2024-01-0${weekday}`, 'weekdayShort');
}

// A text without the marks that only set its direction (LRM, RLM, ALM, embeddings and isolates): they take no room, so
// a width worked out from a label's letters leaves them out.
export function withoutMarks(text: string): string {
  return text.replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '');
}

// The planned days as the messages take them: any (any day, once a week), every (all seven) or list, the short
// weekdays joined as the language joins a list ("Mon, Wed and Fri"; "Mon, Wed, and Fri" in US English).
export function daysArgs(weekdays: number[]) {
  if (!weekdays.length) return { days: 'any', dayList: '' } as const;
  if (weekdays.length === 7) return { days: 'every', dayList: '' } as const;
  const names = [...weekdays].sort((a, b) => a - b).map(weekdayName);
  return { days: 'list', dayList: listText(names, 'and') } as const;
}

// The planned days written out on their own: "Mon and Fri", "Mon, Wed and Fri", "Every day" or "Any day".
export function daysLabel(weekdays: number[]) {
  const { days, dayList } = daysArgs(weekdays);
  if (days === 'any') return t('client.workouts.days.any');
  if (days === 'every') return t('client.workouts.days.every');
  return dayList;
}

// The trainer's name for a sentence, or '' when they have none (the sentence then says "your trainer").
export function trainerNameOf(item: Pick<PlanItem, 'trainer_name' | 'business_name'>) {
  return item.trainer_name?.trim() || item.business_name?.trim() || '';
}

// The first word of a name, or '' for none.
export function firstNameOf(name: string) {
  return name.trim().split(/\s+/)[0] ?? '';
}

// A person's name as the messages take it: named, or unknown for '' (a sentence with "your trainer").
export function personArgs(name: string) {
  return { person: name ? 'named' : 'unknown', name } as const;
}

// Reps a trainer typed that are only a number or a range ("10", "8-12", "8–12", "10 reps", "1 rep": the pattern of
// plannedReps, lib/active-workout.ts, written as the messages write them), as numbers, which each language writes in
// its own digits; any other reps ("30 s each side", "AMRAP", "8 - 12") as stored. The digits stay ASCII in the
// database (the live workout reads them).
const PLAIN_REPS = /^(0|[1-9]\d{0,2})(?:([-–])(0|[1-9]\d{0,2}))?( reps?)?$/;

export function repsArgs(reps: string) {
  const asTyped = { reps: 'text', repsUnit: 'none', repsCount: 0, repsFrom: 0, repsTo: 0, repsText: reps } as const;
  const plain = PLAIN_REPS.exec(reps);
  if (!plain) return asTyped;
  const last = Number(plain[3] ?? plain[1]);
  // "1 reps" or "10 rep" read as typed: the message's plural would change the word.
  if (plain[4] && (last === 1) !== (plain[4] === ' rep')) return asTyped;
  const repsUnit = plain[4] ? 'word' : 'none';
  if (!plain[2]) return { ...asTyped, reps: 'number', repsUnit, repsCount: Number(plain[1]), repsText: '' } as const;
  return {
    ...asTyped,
    reps: plain[2] === '-' ? 'hyphen' : 'range',
    repsUnit,
    repsFrom: Number(plain[1]),
    repsTo: last,
    repsText: '',
  } as const;
}

// A trainer's weight as the messages take it. Numbers ("40", "17.5", "20-25") keep the unit they were written in, with
// about how much that is in the person's unit when the two differ (whole pounds, or kilograms to the nearest half);
// a plain number as a number, other numbers as written; words ("light band") as written, with no unit.
const WEIGHT_NUMBERS = /^(\d+(?:[.,]\d+)?)(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?$/;
const PLAIN_WEIGHT = /^(0|[1-9]\d{0,2})(\.\d?[1-9])?$/;

export function weightArgs(weight: string | null, written: WeightUnit, mine: WeightUnit) {
  const none = {
    weight: 'none',
    weightNumber: 0,
    weightText: '',
    weightUnit: written,
    about: 'none',
    aboutLow: 0,
    aboutHigh: 0,
    aboutUnit: mine,
  } as const;
  if (!weight) return none;
  const text = weight.trim();
  const numbers = WEIGHT_NUMBERS.exec(text);
  if (!numbers) return { ...none, weight: 'text', weightText: weight } as const;
  const shown = PLAIN_WEIGHT.test(text)
    ? ({ weight: 'number', weightNumber: Number(text), weightText: '' } as const)
    : ({ weight: 'written', weightNumber: 0, weightText: text } as const);
  if (written === mine) return { ...none, ...shown };
  const convert = (n: string) => {
    const amount = Number(n.replace(',', '.'));
    return mine === 'lb' ? Math.round(amount * LB_PER_KG) : Math.round((amount / LB_PER_KG) * 2) / 2;
  };
  return {
    ...none,
    ...shown,
    about: numbers[2] ? 'range' : 'one',
    aboutLow: convert(numbers[1]),
    aboutHigh: numbers[2] ? convert(numbers[2]) : 0,
  } as const;
}

// How many times a workout is planned each week: once per chosen day, or once for "any day".
export function timesPerWeek(item: Pick<PlanItem, 'weekdays'>) {
  return item.weekdays.length || 1;
}

// Ticks count up to the times it is due in the week, whichever days they were done on. A program
// that ends on Wednesday is due only on its days up to then.
export function doneThisWeek(
  item: Pick<PlanItem, 'weekdays' | 'done_on' | 'starts_on' | 'ends_on'>,
  monday: Date = startOfWeek(new Date()),
) {
  return Math.min(item.done_on.length, timesThisWeek(item, dayKey(monday)));
}

// "{done} of {planned}" for the week: the same count the trainer sees for this client.
export function weekProgress(items: PlanItem[], monday: Date = startOfWeek(new Date())) {
  const key = dayKey(monday);
  return items.reduce(
    (sum, item) => ({
      planned: sum.planned + timesThisWeek(item, key),
      done: sum.done + Math.min(item.done_on.length, timesThisWeek(item, key)),
    }),
    { planned: 0, done: 0 },
  );
}

// What's on a day: workouts planned for that weekday, "any day" ones not yet done
// this week, and anything ticked off that day (so it stays with its tick, also
// when it was done on a different day than planned). Nothing outside its dates.
export function dueOn(item: PlanItem, day: Date) {
  const key = dayKey(day);
  if (item.done_on.includes(key)) return true;
  if (!runsOn(item, key)) return false;
  if (item.weekdays.length) return item.weekdays.includes(isoWeekday(day));
  return item.done_on.length === 0;
}

// The weekday workouts shown on a day of the week: the ones planned for it within their
// dates, and ones ticked off that day although they were planned for another day.
export function weekdayItems(plan: PlanItem[], day: Date) {
  const key = dayKey(day);
  return plan.filter(
    (item) =>
      item.weekdays.length > 0 &&
      ((item.weekdays.includes(isoWeekday(day)) && runsOn(item, key)) || item.done_on.includes(key)),
  );
}

// The programs among the week's workouts, one each, the one that started first first.
export function programsIn(items: PlanItem[]): PlanProgram[] {
  const programs = new Map<string, PlanProgram>();
  for (const item of items) {
    if (!item.assignment_id || !item.program_starts_on || !item.program_weeks || programs.has(item.assignment_id)) {
      continue;
    }
    programs.set(item.assignment_id, {
      assignment_id: item.assignment_id,
      // '' for a program with no name: its card says "Program".
      name: item.program_name || '',
      starts_on: item.program_starts_on,
      weeks: item.program_weeks,
      ends_on: item.program_ends_on ?? addDay(item.program_starts_on, item.program_weeks * 7 - 1),
      trainer_id: item.trainer_id,
      trainer_name: item.trainer_name,
      business_name: item.business_name,
    });
  }
  return [...programs.values()].sort((a, b) => a.starts_on.localeCompare(b.starts_on) || a.name.localeCompare(b.name));
}

const NO_DATES = {
  starts_on: null,
  ends_on: null,
  assignment_id: null,
  program_name: null,
  program_starts_on: null,
  program_weeks: null,
  program_ends_on: null,
} as const;

// The plan from all the client's trainers for the days from..to (at most 62), with their ticks in
// those days. An older database without my_plan_v2 answers through my_plan, with no dates.
async function planBetween(from: string, to: string): Promise<PlanItem[]> {
  const answer = await callRpc<PlanItem[]>('my_plan_v2', { p_from: from, p_to: to });
  let rows = answer.data;
  if (answer.missing) {
    const { data, error } = await supabase.rpc('my_plan', { p_from: from, p_to: to });
    if (error) throw error;
    rows = ((data ?? []) as PlanItem[]).map((item) => ({ ...item, ...NO_DATES }));
  }
  return (rows ?? []).map((item) => ({
    ...item,
    weekdays: item.weekdays ?? [],
    done_on: item.done_on ?? [],
    trainer_units: item.trainer_units === 'lb' ? ('lb' as const) : ('kg' as const),
    program_weeks: item.program_weeks == null ? null : Number(item.program_weeks),
  }));
}

// This week's plan (Monday to Sunday): only workouts that run on some day of it, with the week's ticks.
export async function loadPlan(today = new Date()) {
  const week = startOfWeek(today);
  return planBetween(dayKey(week), dayKey(addDays(week, 6)));
}

// When nothing is planned this week: the first workout in the next 8 weeks, and the day it is
// first due. Null when there is none.
export async function loadNextPlanned(today = new Date()) {
  const from = dayKey(addDays(startOfWeek(today), 7));
  const to = addDay(from, 55);
  const items = await planBetween(from, to);
  let next: { item: PlanItem; day: string } | null = null;
  for (const item of items) {
    const day = firstDayFrom(item, from, to);
    if (day && (!next || day < next.day)) next = { item, day };
  }
  return next;
}

export async function loadPlanWorkout(planItemId: string) {
  let { data, error } = await supabase.rpc('my_plan_workout_v2', { p_item: planItemId });
  // PGRST202: a database without the newer function yet. Its weights read in the trainer's units.
  if (error?.code === 'PGRST202') ({ data, error } = await supabase.rpc('my_plan_workout', { p_item: planItemId }));
  if (error) throw error;
  return ((data ?? []) as PlanExercise[]).map((ex) => ({
    ...ex,
    weight_unit: ex.weight_unit === 'kg' || ex.weight_unit === 'lb' ? ex.weight_unit : null,
  }));
}

// Ticks a workout off for a day (the phone's own date).
export async function markDone(planItemId: string, day: string) {
  const { error } = await supabase.from('plan_completions').insert({ plan_item_id: planItemId, done_on: day });
  // Ticking it twice (for example from two phones) is not an error.
  if (error && error.code !== '23505') throw error;
}

export async function undoDone(planItemId: string, day: string) {
  const { error } = await supabase.from('plan_completions').delete().eq('plan_item_id', planItemId).eq('done_on', day);
  if (error) throw error;
}
