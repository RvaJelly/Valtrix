// The programs states of Voltrix Coach (PLAN C6, coach area 7): the Programs tab (programs, workouts and Voltrix
// templates), a program and its sheets, a workout and its sheets (sets and reps, the row menu, videos), a Voltrix
// template, and the give and add-to-plan sheets. Rows the base fixtures do not have, on the fixtures' clock (Monday
// 16 November 2026, 09:00 in Johannesburg): a program made from the Home Strength template that Lerato and Layla are on,
// with a workout on two stretches of weeks and one that starts after the program ends; a program with no workouts;
// three of Thandi's own workouts (one on two clients' plans directly, with a workout video and a demo on an exercise with
// a long name; one with no exercises; one on Sipho's plan); Sipho's own copy of a workout; four of the real Voltrix
// templates, as supabase/migrations/20261010120000_round2.sql seeds them; and built-in exercises with their keys
// (exercises.key, 20261203120000_release_c_content.sql), so their names show from content.exercises.
//
// Ids start with `c0a7` (fixtures/ids.mjs). The fixture answers use_voltrix_template_v2 (DESIGN 15.4), which the base
// fixtures do not, and lists its calls in `contract`, with and without p_texts, on a template row the database
// accepts. The steps find what they press by the test id the app gives it, or, on a build from before this package
// gave it one, by its English words (the English diff opens these states on that build too).
import { Refusal } from '../fake/server.mjs';
import { ids, rpc as baseRpc } from './base.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'coach-programs';
const id = (n) => fixtureId('c0a7', n);

export const programIds = {
  // Programs.
  home: id(0x101), // from the Home Strength template, 6 weeks; Lerato and Layla are on it
  empty: id(0x102), // 8 weeks, no workouts yet
  // The Home program's own workouts.
  homeA: id(0x111),
  homeB: id(0x112),
  homeC: id(0x113),
  // The program's schedule.
  slotA1: id(0x121), // Home A, Mon and Wed, weeks 1–3, with a note
  slotA2: id(0x122), // Home A again, Tue and Thu, weeks 4–6
  slotB: id(0x123), // Home B, Friday, weeks 1–6
  slotC: id(0x124), // Home C, any day, from week 8: after the program ends
  // Thandi's own workouts (the library).
  push: id(0x131), // a workout video, three exercises, on Lerato's and Layla's plans directly
  mobility: id(0x132), // no exercises
  core: id(0x133), // one exercise, on Sipho's plan
  siphoCopy: id(0x134), // Sipho's own copy of a workout
  // Exercises: built-in ones with their keys, and one of Thandi's own with a long name and a demo video.
  plank: id(0x141),
  gluteBridge: id(0x142),
  latPulldown: id(0x143),
  landmine: id(0x144),
  // Plans.
  leratoOnHome: id(0x151),
  laylaOnHome: id(0x152),
  siphoNext: id(0x153), // a program for Sipho from next Monday: it runs alongside one given this week
  leratoPush: id(0x161),
  laylaPush: id(0x162),
  siphoCore: id(0x163),
  // Voltrix templates, as the database seeds them.
  foundations: id(0x501),
  strengthBase: id(0x502),
  homeStrength: id(0x503),
  firstSession: id(0x504),
  gone: id(0xfff), // a program, workout or template that is not there
};
const p = programIds;

const LONG_EXERCISE = 'Single-arm landmine press with a pause at the bottom';
export const longExerciseName = LONG_EXERCISE;
// Upper body push's second exercise, the one with the long name, a weight in pounds and its own demo.
export const landmineItem = id(0x212);

const program = (key, fields) => ({
  id: p[key],
  trainer_id: ids.thandi,
  created_at: '2026-11-02T08:00:00.000Z',
  updated_at: '2026-11-12T08:00:00.000Z',
  ...fields,
});

const workout = (key, fields) => ({
  id: p[key],
  trainer_id: ids.thandi,
  notes: null,
  video_path: null,
  client_id: null,
  program_id: null,
  created_at: '2026-11-02T08:00:00.000Z',
  updated_at: '2026-11-12T08:00:00.000Z',
  ...fields,
});

const item = (n, workoutKey, exercise, position, fields) => ({
  id: id(n),
  workout_id: p[workoutKey],
  exercise_id: exercise,
  position,
  sets: 3,
  reps: '10',
  weight: null,
  weight_unit: null,
  rest_seconds: 60,
  notes: null,
  video_path: null,
  ...fields,
});

const slot = (key, workoutKey, fields) => ({
  id: p[key],
  trainer_id: ids.thandi,
  program_id: p.home,
  note: null,
  ...fields,
  workout_id: p[workoutKey],
});

const planItem = (key, client, workoutKey, fields) => ({
  id: p[key],
  trainer_id: ids.thandi,
  client_id: client,
  workout_id: p[workoutKey],
  position: 5,
  weekdays: [],
  note: null,
  starts_on: '2026-11-09',
  ends_on: null,
  assignment_id: null,
  ...fields,
});

export const tables = {
  exercises: [
    { id: p.plank, trainer_id: null, key: 'plank', name: 'Plank', muscle_group: 'core', equipment: 'none', video_path: null },
    { id: p.gluteBridge, trainer_id: null, key: 'gluteBridge', name: 'Glute Bridge', muscle_group: 'glutes', equipment: 'none', video_path: null },
    { id: p.latPulldown, trainer_id: null, key: 'latPulldown', name: 'Lat Pulldown', muscle_group: 'back', equipment: 'cable', video_path: null },
    {
      id: p.landmine,
      trainer_id: ids.thandi,
      name: LONG_EXERCISE,
      muscle_group: 'shoulders',
      equipment: 'barbell',
      instructions: 'Lower slowly and hold for a second at the bottom.',
      video_path: `${ids.thandi}/landmine.mp4`,
    },
  ],
  programs: [
    program('home', {
      name: 'Home Strength',
      description: 'For clients who train at home with a pair of dumbbells. No gym needed.',
      weeks: 6,
      template_id: p.homeStrength,
      updated_at: '2026-11-13T08:00:00.000Z',
    }),
    program('empty', { name: 'Pre-season block', description: null, weeks: 8, template_id: null }),
  ],
  workouts: [
    workout('homeA', { name: 'Home A', program_id: p.home }),
    workout('homeB', { name: 'Home B', program_id: p.home }),
    workout('homeC', { name: 'Home C', program_id: p.home }),
    workout('push', {
      name: 'Upper body push',
      notes: 'Warm up the shoulders first.',
      video_path: `${ids.thandi}/push-follow-along.mp4`,
      updated_at: '2026-11-14T08:00:00.000Z',
    }),
    workout('mobility', { name: 'Mobility flow', updated_at: '2026-11-11T08:00:00.000Z' }),
    workout('core', { name: 'Core finisher', updated_at: '2026-11-10T08:00:00.000Z' }),
    workout('siphoCopy', { name: 'Full body A', client_id: ids.linkSipho }),
  ],
  workout_exercises: [
    item(0x201, 'homeA', ids.exerciseSquat, 0, { reps: '12', weight: '12', weight_unit: 'kg', rest_seconds: 60 }),
    item(0x202, 'homeA', ids.exercisePushUp, 1, { reps: '8–12', rest_seconds: 60 }),
    item(0x203, 'homeA', p.plank, 2, { reps: '30 s', rest_seconds: 45 }),
    item(0x204, 'homeB', p.gluteBridge, 0, { reps: '15', rest_seconds: 45 }),
    item(0x205, 'homeC', ids.exerciseRow, 0, { sets: 4, reps: '10 each side', weight: '10', weight_unit: 'kg', rest_seconds: 90 }),
    // Upper body push: seconds of rest that are not whole minutes, none, and none set; a weight in pounds.
    item(0x211, 'push', ids.exercisePushUp, 0, { sets: 4, reps: '8-10', rest_seconds: 0 }),
    item(0x212, 'push', p.landmine, 1, { reps: '6 each side', weight: '35', weight_unit: 'lb', rest_seconds: 150, video_path: `${ids.thandi}/landmine-push.mp4` }),
    item(0x213, 'push', p.latPulldown, 2, { sets: 1, reps: 'Max, good form', rest_seconds: null }),
    item(0x221, 'core', p.plank, 0, { reps: '45 s', rest_seconds: 120 }),
    item(0x231, 'siphoCopy', ids.exerciseSquat, 0, { reps: '10 reps', weight: '12', weight_unit: 'kg', rest_seconds: 90 }),
  ],
  program_slots: [
    slot('slotA1', 'homeA', { week_from: 1, week_to: 3, weekdays: [1, 3], position: 0, note: 'Rest two minutes between sets.' }),
    slot('slotB', 'homeB', { week_from: 1, week_to: null, weekdays: [5], position: 1 }),
    slot('slotA2', 'homeA', { week_from: 4, week_to: 6, weekdays: [2, 4], position: 2 }),
    slot('slotC', 'homeC', { week_from: 8, week_to: null, weekdays: [], position: 3 }),
  ],
  plan_assignments: [
    { id: p.leratoOnHome, trainer_id: ids.thandi, client_id: ids.linkLerato, program_id: p.home, name: 'Home Strength', weeks: 6, starts_on: '2026-11-09', ends_on: '2026-12-20' },
    { id: p.laylaOnHome, trainer_id: ids.thandi, client_id: ids.linkLayla, program_id: p.home, name: 'Home Strength', weeks: 6, starts_on: '2026-11-16', ends_on: '2026-12-27' },
    { id: p.siphoNext, trainer_id: ids.thandi, client_id: ids.linkSipho, program_id: p.empty, name: 'Pre-season block', weeks: 8, starts_on: '2026-11-23', ends_on: '2027-01-17' },
  ],
  plan_items: [
    planItem('leratoPush', ids.linkLerato, 'push', { weekdays: [2] }),
    planItem('laylaPush', ids.linkLayla, 'push', { weekdays: [] }),
    planItem('siphoCore', ids.linkSipho, 'core', { weekdays: [6] }),
  ],
  voltrix_templates: [
  {
    id: programIds.foundations,
    slug: 'foundations',
    kind: 'program',
    name: "Foundations",
    summary: "Three full-body sessions a week to learn the main lifts and build the habit. For new clients.",
    level: 'beginner',
    equipment: 'gym',
    weeks: 4,
    days_per_week: 3,
    minutes: 45,
    position: 10,
    body: {"workouts": [{"key": "a", "name": "Foundations A", "notes": "Leave two or three reps in the tank on every set.", "exercises": [{"name": "Goblet Squat", "sets": 3, "reps": "10", "rest": 90, "notes": "Sit down between your heels, chest up."}, {"name": "Chest Press Machine", "sets": 3, "reps": "10", "rest": 90}, {"name": "Lat Pulldown", "sets": 3, "reps": "10", "rest": 90, "notes": "Pull to the top of your chest."}, {"name": "Glute Bridge", "sets": 3, "reps": "12", "rest": 60}, {"name": "Plank", "sets": 3, "reps": "30 s", "rest": 45}]}, {"key": "b", "name": "Foundations B", "notes": "Leave two or three reps in the tank on every set.", "exercises": [{"name": "Leg Press", "sets": 3, "reps": "12", "rest": 90}, {"name": "Seated Cable Row", "sets": 3, "reps": "10", "rest": 90}, {"name": "Seated Dumbbell Shoulder Press", "sets": 3, "reps": "10", "rest": 90}, {"name": "Lying Leg Curl", "sets": 3, "reps": "12", "rest": 60}, {"name": "Dead Bug", "sets": 3, "reps": "8 each side", "rest": 45}]}, {"key": "c", "name": "Foundations C", "notes": "Leave two or three reps in the tank on every set.", "exercises": [{"name": "Romanian Deadlift", "sets": 3, "reps": "10", "rest": 90, "notes": "Light. Push your hips back and feel the hamstrings."}, {"name": "Incline Dumbbell Press", "sets": 3, "reps": "10", "rest": 90}, {"name": "One-Arm Dumbbell Row", "sets": 3, "reps": "10 each side", "rest": 60}, {"name": "Walking Lunge", "sets": 2, "reps": "10 each leg", "rest": 60}, {"name": "Side Plank", "sets": 2, "reps": "20 s each side", "rest": 45}]}], "schedule": [{"workout": "a", "weekdays": [1], "from": 1, "to": 4}, {"workout": "b", "weekdays": [3], "from": 1, "to": 4}, {"workout": "c", "weekdays": [5], "from": 1, "to": 4}]},
  },
  {
    id: programIds.strengthBase,
    slug: 'strength-base',
    kind: 'program',
    name: "Strength Base",
    summary: "Squat, bench, deadlift and press three days a week. Weeks 5 to 8 go heavier with fewer reps.",
    level: 'intermediate',
    equipment: 'gym',
    weeks: 8,
    days_per_week: 3,
    minutes: 60,
    position: 20,
    body: {"workouts": [{"key": "a", "name": "Strength Base A", "exercises": [{"name": "Back Squat", "sets": 4, "reps": "8", "rest": 150}, {"name": "Barbell Bench Press", "sets": 4, "reps": "8", "rest": 150}, {"name": "Barbell Row", "sets": 3, "reps": "8", "rest": 120}, {"name": "Face Pull", "sets": 3, "reps": "15", "rest": 60}, {"name": "Hanging Leg Raise", "sets": 3, "reps": "10", "rest": 60}]}, {"key": "b", "name": "Strength Base B", "exercises": [{"name": "Deadlift", "sets": 3, "reps": "6", "rest": 180}, {"name": "Overhead Press", "sets": 4, "reps": "8", "rest": 120}, {"name": "Pull-Up", "sets": 3, "reps": "6–8", "rest": 120, "notes": "Use a band or the assisted machine if needed."}, {"name": "Bulgarian Split Squat", "sets": 3, "reps": "8 each leg", "rest": 90}, {"name": "Plank", "sets": 3, "reps": "45 s", "rest": 45}]}, {"key": "c", "name": "Strength Base C", "exercises": [{"name": "Front Squat", "sets": 3, "reps": "8", "rest": 150}, {"name": "Incline Dumbbell Press", "sets": 3, "reps": "10", "rest": 90}, {"name": "Seated Cable Row", "sets": 3, "reps": "10", "rest": 90}, {"name": "Hip Thrust", "sets": 3, "reps": "10", "rest": 90}, {"name": "Farmer's Carry", "sets": 3, "reps": "30 m", "rest": 60}]}, {"key": "a2", "name": "Strength Base A, heavy", "notes": "Heavier than weeks 1 to 4. Keep every rep clean.", "exercises": [{"name": "Back Squat", "sets": 5, "reps": "5", "rest": 180}, {"name": "Barbell Bench Press", "sets": 5, "reps": "5", "rest": 180}, {"name": "Barbell Row", "sets": 4, "reps": "6", "rest": 120}, {"name": "Face Pull", "sets": 3, "reps": "15", "rest": 60}, {"name": "Cable Crunch", "sets": 3, "reps": "12", "rest": 60}]}, {"key": "b2", "name": "Strength Base B, heavy", "notes": "Heavier than weeks 1 to 4. Keep every rep clean.", "exercises": [{"name": "Deadlift", "sets": 4, "reps": "3–5", "rest": 180}, {"name": "Overhead Press", "sets": 5, "reps": "5", "rest": 150}, {"name": "Pull-Up", "sets": 4, "reps": "5–6", "rest": 120}, {"name": "Bulgarian Split Squat", "sets": 3, "reps": "6 each leg", "rest": 90}, {"name": "Side Plank", "sets": 3, "reps": "30 s each side", "rest": 45}]}, {"key": "c2", "name": "Strength Base C, heavy", "notes": "Heavier than weeks 1 to 4. Keep every rep clean.", "exercises": [{"name": "Front Squat", "sets": 4, "reps": "5", "rest": 180}, {"name": "Incline Dumbbell Press", "sets": 4, "reps": "8", "rest": 90}, {"name": "One-Arm Dumbbell Row", "sets": 4, "reps": "8 each side", "rest": 90}, {"name": "Hip Thrust", "sets": 4, "reps": "8", "rest": 90}, {"name": "Farmer's Carry", "sets": 4, "reps": "30 m", "rest": 60}]}], "schedule": [{"workout": "a", "weekdays": [1], "from": 1, "to": 4}, {"workout": "b", "weekdays": [3], "from": 1, "to": 4}, {"workout": "c", "weekdays": [5], "from": 1, "to": 4}, {"workout": "a2", "weekdays": [1], "from": 5, "to": 8}, {"workout": "b2", "weekdays": [3], "from": 5, "to": 8}, {"workout": "c2", "weekdays": [5], "from": 5, "to": 8}]},
  },
  {
    id: programIds.homeStrength,
    slug: 'home-strength',
    kind: 'program',
    name: "Home Strength",
    summary: "For clients who train at home with a pair of dumbbells. No gym needed.",
    level: 'beginner',
    equipment: 'home',
    weeks: 4,
    days_per_week: 3,
    minutes: 35,
    position: 60,
    body: {"workouts": [{"key": "a", "name": "Home A", "exercises": [{"name": "Goblet Squat", "sets": 3, "reps": "12", "rest": 60}, {"name": "Push-Up", "sets": 3, "reps": "8–12", "rest": 60}, {"name": "One-Arm Dumbbell Row", "sets": 3, "reps": "10 each side", "rest": 60, "notes": "Free hand on a chair."}, {"name": "Glute Bridge", "sets": 3, "reps": "15", "rest": 45}, {"name": "Plank", "sets": 3, "reps": "30 s", "rest": 45}]}, {"key": "b", "name": "Home B", "exercises": [{"name": "Walking Lunge", "sets": 3, "reps": "10 each leg", "rest": 60}, {"name": "Seated Dumbbell Shoulder Press", "sets": 3, "reps": "10", "rest": 60, "notes": "Sit tall on a chair."}, {"name": "Romanian Deadlift", "sets": 3, "reps": "10", "rest": 60, "notes": "With dumbbells."}, {"name": "Dumbbell Hammer Curl", "sets": 3, "reps": "12", "rest": 45}, {"name": "Dead Bug", "sets": 3, "reps": "8 each side", "rest": 45}]}, {"key": "c", "name": "Home C", "exercises": [{"name": "Bulgarian Split Squat", "sets": 3, "reps": "8 each leg", "rest": 60, "notes": "Back foot on a chair or couch."}, {"name": "Bench Dip", "sets": 3, "reps": "10", "rest": 60, "notes": "Use a sturdy chair."}, {"name": "Rear Delt Fly", "sets": 3, "reps": "12", "rest": 45}, {"name": "Burpee", "sets": 3, "reps": "8", "rest": 60}, {"name": "Side Plank", "sets": 2, "reps": "20 s each side", "rest": 45}]}], "schedule": [{"workout": "a", "weekdays": [1], "from": 1, "to": 4}, {"workout": "b", "weekdays": [3], "from": 1, "to": 4}, {"workout": "c", "weekdays": [5], "from": 1, "to": 4}]},
  },
  {
    id: programIds.firstSession,
    slug: 'first-session',
    kind: 'workout',
    name: "First Session",
    summary: "A gentle first workout to see how a new client moves before you plan their program.",
    level: 'beginner',
    equipment: 'gym',
    weeks: 1,
    days_per_week: 1,
    minutes: 40,
    position: 110,
    body: {"workouts": [{"key": "w", "name": "First Session", "notes": "Watch the form on every exercise and note what to work on.", "exercises": [{"name": "Goblet Squat", "sets": 2, "reps": "10", "rest": 60}, {"name": "Push-Up", "sets": 2, "reps": "Max, good form", "rest": 60}, {"name": "Lat Pulldown", "sets": 2, "reps": "10", "rest": 60}, {"name": "Glute Bridge", "sets": 2, "reps": "12", "rest": 45}, {"name": "Dead Bug", "sets": 2, "reps": "8 each side", "rest": 45}, {"name": "Plank", "sets": 2, "reps": "20 s", "rest": 45}]}]},
  },  ],
};

// ---------- Functions ----------

// What "Use this template" sends from a build of Release C (lib/content.ts templateTexts('foundations') in English):
// the program's name and summary, and each workout's name, notes and word reps, by position.
const FOUNDATIONS_TEXTS = {
  slug: 'foundations',
  name: 'Foundations',
  summary: 'Three full-body sessions a week to learn the main lifts and build the habit. For new clients.',
  workouts: [
    {
      name: 'Foundations A',
      notes: 'Leave two or three reps in the tank on every set.',
      exercises: [{ notes: 'Sit down between your heels, chest up.' }, {}, { notes: 'Pull to the top of your chest.' }, {}, { reps: '30 s' }],
    },
    { name: 'Foundations B', notes: 'Leave two or three reps in the tank on every set.', exercises: [{}, {}, {}, {}, { reps: '8 each side' }] },
    {
      name: 'Foundations C',
      notes: 'Leave two or three reps in the tank on every set.',
      exercises: [{ notes: 'Light. Push your hips back and feel the hamstrings.' }, {}, { reps: '10 each side' }, { reps: '10 each leg' }, { reps: '20 s each side' }],
    },
  ],
};

export const rpc = {
  // use_voltrix_template_v2 (20261203120000_release_c_content.sql): use_voltrix_template, then the texts the app sends
  // in the trainer's language over the copy's English. Like the base fixtures' use_voltrix_template it makes rows
  // without exercises or slots: for a program template the program (named as the template, or as p_texts names it when
  // the trainer gave no name), answering its id; for a workout template its workout, in p_program when given (one of
  // the trainer's) or the library, named as given, else as p_texts or the template names it, answering the workout's id.
  use_voltrix_template_v2({ p_template, p_name = null, p_program = null, p_texts = null } = {}, ctx) {
    if (p_texts !== null && (typeof p_texts !== 'object' || Array.isArray(p_texts))) ctx.refuse('appSentSomethingUnexpected', { hint: true });
    const t = ctx.db.rows('voltrix_templates').find((x) => x.id === p_template);
    if (!t) ctx.refuse('templateNoLongerAvailable');
    const named = typeof p_name === 'string' && p_name.trim() !== '';
    const texts = p_texts && p_texts.slug === t.slug ? p_texts : null;
    const clean = (v) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 120) : null);
    if (t.kind === 'workout') {
      if (p_program && !ctx.db.rows('programs').some((r) => r.id === p_program && r.trainer_id === ctx.uid)) {
        ctx.refuse('programNoLongerAvailable');
      }
      const name = (named ? p_name.trim().slice(0, 120) : null) ?? clean(texts?.workouts?.[0]?.name) ?? clean(t.body?.workouts?.[0]?.name) ?? t.name;
      const made = ctx.db.withDefaults('workouts', { trainer_id: ctx.uid, name, program_id: p_program ?? null }, ctx);
      ctx.db.rows('workouts').push(made);
      return made.id;
    }
    const given = !named ? clean(texts?.name) : null;
    const made = ctx.db.withDefaults(
      'programs',
      { trainer_id: ctx.uid, name: named ? p_name.trim().slice(0, 120) : (given ?? t.name), weeks: t.weeks, template_id: t.id },
      ctx,
    );
    ctx.db.rows('programs').push(made);
    return made.id;
  },
};

// The calls the contract check replays against the real function (e2e/tools/contract.mjs): a program template with
// the texts a build sends and without them (then it is use_voltrix_template exactly), a workout template into one of
// Thandi's programs, and a template that is not there.
export const contract = {
  use_voltrix_template_v2: [
    { as: 'thandi', with: 'coach-programs', args: () => ({ p_template: p.foundations, p_texts: FOUNDATIONS_TEXTS }) },
    { as: 'thandi', with: 'coach-programs', args: () => ({ p_template: p.foundations }) },
    { as: 'thandi', with: 'coach-programs', args: () => ({ p_template: p.firstSession, p_program: p.empty, p_texts: { slug: 'first-session', name: 'First Session', summary: 'x', workouts: [] } }) },
    { as: 'thandi', with: 'coach-programs', args: () => ({ p_template: p.gone, p_texts: FOUNDATIONS_TEXTS }) },
  ],
};

// The functions these screens call that answer a uuid (the new program, workout, plan workout or assignment). The fake
// sends a handler's string answer as it is, not as JSON (fake/server.mjs `finish` encodes only objects), so supabase-js
// can't read it and the app shows the id as an error. These states answer it as JSON, as PostgREST does, by running the
// same handler first (a hook, so the handlers stay defined once across the fixtures, rule 9). The base fixtures'
// copy_program and copy_workout leave their copies without an id (`{ ...src, id: undefined }` keeps the undefined
// through withDefaults): the copies get theirs here, and the copied exercises their workout.
const ANSWER_IDS = ['assign_program', 'assign_workout', 'copy_program', 'copy_workout', 'use_voltrix_template', 'use_voltrix_template_v2'];
export const idsAsJson = {
  rpc(fn, args, req) {
    if (!ANSWER_IDS.includes(fn)) return;
    const { db } = req.ctx;
    const handler = rpc[fn] ?? baseRpc[fn];
    let answer = handler(args ?? {}, req.ctx);
    if (answer === undefined && (fn === 'copy_program' || fn === 'copy_workout')) {
      const copy = db.rows(fn === 'copy_program' ? 'programs' : 'workouts').find((r) => r.id === undefined);
      if (copy) copy.id = db.newId();
      for (const we of db.rows('workout_exercises').filter((r) => r.id === undefined)) {
        we.id = db.newId();
        we.workout_id = copy?.id;
      }
      answer = copy?.id;
    }
    throw new Refusal(200, JSON.stringify(answer ?? null));
  },
};

// ---------- Steps ----------

const FAILED = /Failed to load resource: net::ERR_FAILED/;
export const expectFailed = [FAILED];

async function complain(page, message) {
  await page.evaluate((m) => console.error(m), message);
}

function shows(locator, state = 'visible', timeout = 10000) {
  return locator.waitFor({ state, timeout }).then(
    () => true,
    () => false,
  );
}

// What to press: the element with the test id, or else the one with these English words, as its label or its text
// (a build from before the test id). Only what is on screen counts: a sheet's words can also be on the page under it.
function target(page, testId, english) {
  let loc = page.locator(`[data-testid="${testId}"]`);
  if (english) loc = loc.or(page.locator(`[aria-label="${english}"]`)).or(page.getByText(english, { exact: true }));
  return loc.filter({ visible: true }).last();
}

export async function press(page, testId, english = null) {
  const el = target(page, testId, english);
  if (await shows(el)) await el.click();
  else await complain(page, `programs: no ${testId} to press`);
}

export async function type(page, testId, text, english = null) {
  const el = target(page, testId, english);
  if (await shows(el)) await el.fill(text);
  else await complain(page, `programs: no ${testId} to type in`);
}

export async function expectShown(page, testId, english = null) {
  if (!(await shows(target(page, testId, english)))) await complain(page, `programs: ${testId} never showed`);
}

// A dialog the app raised (window.confirm on the web; the harness answers No and records its words).
export async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `programs: no dialog ${what}`);
}
