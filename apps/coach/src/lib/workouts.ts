import { t } from '@/i18n';
import { textOps, type Text as TextTools, type TextTables } from '@/i18n/generated/core/index';
import tables from '@/i18n/generated/data/text-tables.json';

// The muscle groups and equipment of an exercise, by the code the database stores, to their names in the app's
// language: read each time they are used, never once when the file loads (which would keep the language the app
// started in).
export const MUSCLE_GROUPS = {
  get chest() {
    return t('coach.programs.muscle.chest');
  },
  get back() {
    return t('coach.programs.muscle.back');
  },
  get shoulders() {
    return t('coach.programs.muscle.shoulders');
  },
  get arms() {
    return t('coach.programs.muscle.arms');
  },
  get legs() {
    return t('coach.programs.muscle.legs');
  },
  get glutes() {
    return t('coach.programs.muscle.glutes');
  },
  get core() {
    return t('coach.programs.muscle.core');
  },
  get full_body() {
    return t('coach.programs.muscle.fullBody');
  },
  get cardio() {
    return t('coach.programs.muscle.cardio');
  },
};

export const EQUIPMENT = {
  get none() {
    return t('coach.programs.equipment.none');
  },
  get barbell() {
    return t('coach.programs.equipment.barbell');
  },
  get dumbbell() {
    return t('coach.programs.equipment.dumbbell');
  },
  get kettlebell() {
    return t('coach.programs.equipment.kettlebell');
  },
  get machine() {
    return t('coach.programs.equipment.machine');
  },
  get cable() {
    return t('coach.programs.equipment.cable');
  },
  get band() {
    return t('coach.programs.equipment.band');
  },
  get other() {
    return t('coach.programs.equipment.other');
  },
};

export type MuscleGroup = keyof typeof MUSCLE_GROUPS;
export type Equipment = keyof typeof EQUIPMENT;

export type Exercise = {
  id: string;
  // null for the built-in Voltrix library.
  trainer_id: string | null;
  name: string;
  // The built-in library's key (content.exercises.<key>): exerciseName() shows its name in the app's language. Null
  // for a trainer's own exercise, which shows as typed.
  key: string | null;
  muscle_group: MuscleGroup;
  equipment: Equipment;
  instructions: string | null;
  // The exercise's demo video in the workout-videos bucket, for a trainer's own exercises.
  video_path: string | null;
};

export const EXERCISE_COLUMNS = 'id, trainer_id, name, key, muscle_group, equipment, instructions, video_path';

export type Workout = {
  id: string;
  name: string;
  notes: string | null;
  updated_at: string;
  // A video for the whole workout, like a follow-along.
  video_path: string | null;
  // Where it lives: one client's plan (client_id), one of the trainer's programs (program_id), or
  // the trainer's library (neither).
  client_id: string | null;
  program_id: string | null;
};

export const WORKOUT_COLUMNS = 'id, name, notes, updated_at, video_path, client_id, program_id';

// Only the trainer's library ("Your workouts"): not clients' copies or programs' workouts.
export function libraryOnly<Q extends { is: (column: string, value: null) => Q }>(query: Q): Q {
  return query.is('client_id', null).is('program_id', null);
}

export type WorkoutExercise = {
  id: string;
  workout_id: string;
  exercise_id: string;
  position: number;
  sets: number;
  reps: string;
  weight: string | null;
  // The unit the weight was written in. Empty for weights saved before units were kept,
  // which read in the trainer's current unit.
  weight_unit: 'kg' | 'lb' | null;
  rest_seconds: number | null;
  notes: string | null;
  // A demo for this exercise in this workout. Without one, the exercise's own demo shows.
  video_path: string | null;
  exercises: Pick<Exercise, 'name' | 'key' | 'muscle_group' | 'equipment' | 'video_path'>;
};

export const WORKOUT_EXERCISE_COLUMNS =
  'id, workout_id, exercise_id, position, sets, reps, weight, weight_unit, rest_seconds, notes, video_path, exercises(name, key, muscle_group, equipment, video_path)';

// About how long a workout takes: each set about 40 seconds of work plus its rest (90 seconds when
// none is set), to the nearest 5 minutes and at least 5.
export function workoutMinutes(exercises: Pick<WorkoutExercise, 'sets' | 'rest_seconds'>[]) {
  const seconds = exercises.reduce((sum, e) => sum + (e.sets || 0) * (40 + (e.rest_seconds ?? 90)), 0);
  return Math.max(5, Math.round(seconds / 300) * 5);
}

// "4 exercises · 35 min", or "No exercises yet".
export function workoutSummary(exercises: Pick<WorkoutExercise, 'sets' | 'rest_seconds'>[]) {
  return t('coach.programs.workoutLine', { count: exercises.length, minutes: workoutMinutes(exercises) });
}

// Reps as the messages take them: a number ("10") or a range ("6–8") as numbers, which each language writes in its
// own digits; anything else ("30 s", "Max", "6-8") as written. Stored reps keep ASCII digits (saveableReps).
export function repsArgs(reps: string) {
  const range = /^(\d{1,4})–(\d{1,4})$/.exec(reps);
  if (/^(0|[1-9]\d{0,3})$/.test(reps)) {
    return { reps: 'number', repsCount: Number(reps), repsFrom: 0, repsTo: 0, repsText: '' } as const;
  }
  if (range && !/^0\d/.test(range[1]) && !/^0\d/.test(range[2])) {
    return { reps: 'range', repsCount: 0, repsFrom: Number(range[1]), repsTo: Number(range[2]), repsText: '' } as const;
  }
  return { reps: 'text', repsCount: 0, repsFrom: 0, repsTo: 0, repsText: reps } as const;
}

// Reps as typed, with digits of any script (Arabic-Indic, full width) as 0 to 9: what the database keeps, so that
// every language reads them as numbers.
export function saveableReps(typed: string) {
  text ??= textOps(tables as unknown as TextTables);
  return text.digits(typed);
}
let text: TextTools | null = null;
