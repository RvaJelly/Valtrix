// The plan and workouts of Voltrix (PLAN K2, client areas 3 and 4): the Plan tab's Workouts and Sessions views, a
// workout of the plan, the live workout (its sets, rest, finish sheet and saved screen), the workout history with
// personal bests, and a logged workout. Rows the base fixtures do not have, on the fixtures' clock (Monday 16
// November 2026, 09:00 in Johannesburg):
//
// - Sipho's week with both his trainers. Thandi's "Upper body push" on Monday, Wednesday and Friday, with her note,
//   a follow-along video and three exercises of her own (a weight she wrote in pounds, a range of reps, reps as
//   text, no rest, a demo video, an exercise with a long name); her "Core finisher" on any day, which ends on
//   Wednesday; her "Mobility flow" with no exercises yet, on Tuesday. Johan's "Deadlift day" on Monday, from his
//   six-week program in its last week, done today.
// - Lerato, with Thandi only: a program that is running but has a rest week this week (its next workout is next
//   Monday). Layla: a program that starts next Monday.
// - Sipho's history: a workout an hour and five minutes long with sets of each kind (weight and reps, reps only, one
//   rep, a set that was just done), his note and new bests; one exactly an hour long; and enough older ones that the
//   list has more to load. Kagiso (no trainer, nothing logged) shows the empty history.
// - Sipho's packs (one running, one of Johan's ended, one used up) and the times he asked for (waiting, expired, and
//   one Johan declined).
//
// What the phone keeps (the workout in progress, the plan workouts kept for no signal) is not in the database: the
// functions below write it for a state (`storage`), as lib/active-workout.ts keeps it. Records of new bests (my_records,
// and finish_workout's answer) have no rows the fake can work them out from: `bests` answers them as the database
// would for these logs, through a hook, so the handlers stay defined once across the fixtures (rule 9).
//
// Ids start with `c1a3` (fixtures/ids.mjs).
import { Refusal } from '../fake/server.mjs';
import { ids, rpc as baseRpc } from './base.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'client-workouts';
const id = (n) => fixtureId('c1a3', n);

const at = (day, time) => new Date(`${day}T${time}:00+02:00`).toISOString();
// The fixtures' clock: 2026-11-16 09:00 in Johannesburg.
export const NOW = at('2026-11-16', '09:00');
const TODAY = '2026-11-16';

export const workoutIds = {
  // Workouts.
  push: id(0x101), // Thandi's, three exercises, a video; Mon, Wed and Fri on Sipho's plan
  core: id(0x102), // Thandi's, one exercise; any day, until Wednesday
  mobility: id(0x103), // Thandi's, no exercises; Tuesday
  deadlift: id(0x104), // Johan's, from his program; Monday, done today
  leratoNext: id(0x105), // Thandi's, on Lerato's program from next Monday
  laylaNext: id(0x106), // Thandi's, on Layla's program from next Monday
  // Exercises (each trainer's own; built-in exercises carry no key in the client's plan reads, DESIGN 7.7).
  bench: id(0x201),
  landmine: id(0x202),
  plank: id(0x203),
  hollow: id(0x204),
  deadliftEx: id(0x205),
  // Programs and their plans.
  johanProgram: id(0x301),
  johanOnSipho: id(0x302),
  leratoProgram: id(0x303),
  laylaProgram: id(0x304),
  // Plan workouts.
  planPush: id(0x401),
  planCore: id(0x402),
  planMobility: id(0x403),
  planDeadlift: id(0x404),
  planLerato: id(0x405),
  planLayla: id(0x406),
  // Logs.
  logPush: id(0x501), // Friday 13th, 1 h 05 min, every kind of set, new bests
  logHour: id(0x502), // Saturday 14th, exactly an hour
  logLastTime: id(0x503), // Sunday 15th, a state's own (lastTimeLog): sets of every shape last time can show
  // Packs and the times Sipho asked for.
  pack: id(0x601),
  packJohan: id(0x602),
  packUsed: id(0x603),
  sessionOnPack: id(0x611),
  sessionOnPackBooked: id(0x612),
  sessionUsedUp: id(0x613),
  requestWaiting: id(0x621),
  requestExpired: id(0x622),
  requestDeclined: id(0x623),
  // The workout in progress on the phone.
  active: id(0x701),
  gone: id(0xfff), // a plan workout or a log that is not there
};
const w = workoutIds;

const LONG_NAME = 'Single-arm landmine press with a pause at the bottom';
export const longExerciseName = LONG_NAME;

const workout = (key, trainer, fields) => ({
  id: w[key],
  trainer_id: trainer,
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
  workout_id: w[workoutKey],
  exercise_id: w[exercise],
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

const planItem = (key, trainer, client, workoutKey, fields) => ({
  id: w[key],
  trainer_id: trainer,
  client_id: client,
  workout_id: w[workoutKey],
  position: 5,
  weekdays: [],
  note: null,
  starts_on: '2026-11-09',
  ends_on: null,
  assignment_id: null,
  created_at: '2026-11-09T08:00:00.000Z',
  updated_at: '2026-11-09T08:00:00.000Z',
  ...fields,
});

const set = (n, log, position, exercise, number, weightKg, reps) => ({
  id: id(n),
  log_id: log,
  user_id: ids.sipho,
  position,
  exercise_name: exercise,
  set_number: number,
  weight_kg: weightKg,
  reps,
});

// Older workouts, every second day back from Wednesday 11 November: enough that the history's first page (20) is full.
const OLDER = Array.from({ length: 18 }, (_, i) => {
  const day = new Date(Date.UTC(2026, 10, 11 - 2 * i)).toISOString().slice(0, 10);
  return {
    log: {
      id: id(0x510 + i),
      user_id: ids.sipho,
      plan_item_id: ids.planItemA,
      workout_name: 'Full body A',
      day,
      started_at: at(day, '06:00'),
      finished_at: at(day, '06:40'),
      note: null,
    },
    sets: [set(0x900 + i, id(0x510 + i), 0, 'Goblet squat', 1, 12, 10)],
  };
});

export const tables = {
  exercises: [
    {
      id: w.bench,
      trainer_id: ids.thandi,
      name: 'Dumbbell bench press',
      muscle_group: 'chest',
      equipment: 'dumbbell',
      instructions: 'Lower the dumbbells to your chest, then press them up.',
      video_path: `${ids.thandi}/bench-demo.mp4`,
    },
    { id: w.landmine, trainer_id: ids.thandi, name: LONG_NAME, muscle_group: 'shoulders', equipment: 'barbell', video_path: null },
    { id: w.plank, trainer_id: ids.thandi, name: 'Side plank', muscle_group: 'core', equipment: 'none', video_path: null },
    { id: w.hollow, trainer_id: ids.thandi, name: 'Hollow hold', muscle_group: 'core', equipment: 'none', video_path: null },
    { id: w.deadliftEx, trainer_id: ids.johan, name: 'Conventional deadlift', muscle_group: 'legs', equipment: 'barbell', video_path: null },
  ],
  programs: [{ id: w.johanProgram, trainer_id: ids.johan, name: 'Powerlifting basics', description: null, weeks: 6, created_at: '2026-10-05T08:00:00.000Z', updated_at: '2026-10-05T08:00:00.000Z' }],
  workouts: [
    workout('push', ids.thandi, {
      name: 'Upper body push',
      notes: 'Warm up the shoulders first.',
      video_path: `${ids.thandi}/push-follow-along.mp4`,
    }),
    workout('core', ids.thandi, { name: 'Core finisher' }),
    workout('mobility', ids.thandi, { name: 'Mobility flow' }),
    workout('deadlift', ids.johan, { name: 'Deadlift day', program_id: w.johanProgram }),
    workout('leratoNext', ids.thandi, { name: 'Full body C', client_id: ids.linkLerato }),
    workout('laylaNext', ids.thandi, { name: 'Strength 1', client_id: ids.linkLayla }),
  ],
  workout_exercises: [
    item(0x211, 'push', 'bench', 0, { sets: 4, reps: '8-12', weight: '35', weight_unit: 'lb', rest_seconds: 90, notes: 'Slow on the way down.' }),
    item(0x212, 'push', 'landmine', 1, { sets: 1, reps: '10', weight: '20-25', weight_unit: 'kg', rest_seconds: null }),
    item(0x213, 'push', 'plank', 2, { sets: 2, reps: '30 s each side', rest_seconds: 0 }),
    item(0x214, 'core', 'hollow', 0, { sets: 3, reps: '20 s', rest_seconds: 150 }),
    item(0x215, 'deadlift', 'deadliftEx', 0, { sets: 5, reps: '5', weight: '100', weight_unit: 'kg', rest_seconds: 180 }),
    item(0x216, 'leratoNext', 'hollow', 0, { sets: 2, reps: '20 s', rest_seconds: 60 }),
    item(0x217, 'laylaNext', 'hollow', 0, { sets: 2, reps: '20 s', rest_seconds: 60 }),
  ],
  plan_assignments: [
    // Johan's six weeks for Sipho, from 12 October: this is the last week.
    { id: w.johanOnSipho, trainer_id: ids.johan, client_id: ids.linkSiphoJohan, program_id: w.johanProgram, name: 'Powerlifting basics', weeks: 6, starts_on: '2026-10-12', ends_on: '2026-11-22' },
    // Lerato's, running since 2 November, with nothing this week.
    { id: w.leratoProgram, trainer_id: ids.thandi, client_id: ids.linkLerato, program_id: null, name: 'Back to running', weeks: 8, starts_on: '2026-11-02', ends_on: '2026-12-27' },
    // Layla's, from next Monday.
    { id: w.laylaProgram, trainer_id: ids.thandi, client_id: ids.linkLayla, program_id: null, name: 'Strong start', weeks: 4, starts_on: '2026-11-23', ends_on: '2026-12-20' },
  ],
  plan_items: [
    planItem('planPush', ids.thandi, ids.linkSipho, 'push', { weekdays: [1, 3, 5], position: 2, note: 'Go light this week, your knee comes first.' }),
    planItem('planCore', ids.thandi, ids.linkSipho, 'core', { weekdays: [], position: 3, ends_on: '2026-11-18' }),
    planItem('planMobility', ids.thandi, ids.linkSipho, 'mobility', { weekdays: [2], position: 4 }),
    planItem('planDeadlift', ids.johan, ids.linkSiphoJohan, 'deadlift', {
      weekdays: [1],
      position: 0,
      starts_on: '2026-10-12',
      ends_on: '2026-11-22',
      assignment_id: w.johanOnSipho,
    }),
    planItem('planLerato', ids.thandi, ids.linkLerato, 'leratoNext', {
      weekdays: [1],
      starts_on: '2026-11-23',
      ends_on: '2026-12-27',
      assignment_id: w.leratoProgram,
    }),
    planItem('planLayla', ids.thandi, ids.linkLayla, 'laylaNext', {
      weekdays: [1, 4],
      starts_on: '2026-11-23',
      ends_on: '2026-12-20',
      assignment_id: w.laylaProgram,
    }),
  ],
  plan_completions: [{ plan_item_id: w.planDeadlift, done_on: TODAY, user_id: ids.sipho, created_at: at(TODAY, '07:15') }],
  workout_logs: [
    {
      id: w.logPush,
      user_id: ids.sipho,
      plan_item_id: w.planPush,
      workout_name: 'Upper body push',
      day: '2026-11-13',
      started_at: at('2026-11-13', '17:00'),
      finished_at: at('2026-11-13', '18:05'),
      note: 'Shoulder felt fine. The last set was hard.',
    },
    {
      id: w.logHour,
      user_id: ids.sipho,
      plan_item_id: null,
      workout_name: 'Hill sprints',
      day: '2026-11-14',
      started_at: at('2026-11-14', '07:00'),
      finished_at: at('2026-11-14', '08:00'),
      note: null,
    },
    ...OLDER.map((o) => o.log),
  ],
  workout_sets: [
    set(0x801, w.logPush, 0, 'Dumbbell bench press', 1, 15, 10),
    set(0x802, w.logPush, 0, 'Dumbbell bench press', 2, 16, 8),
    set(0x803, w.logPush, 1, 'Push-up', 1, null, 15),
    set(0x804, w.logPush, 1, 'Push-up', 2, null, 1),
    set(0x805, w.logPush, 2, 'Side plank', 1, null, null),
    set(0x806, w.logHour, 0, 'Hill sprints', 1, null, 8),
    ...OLDER.flatMap((o) => o.sets),
  ],
  session_packs: [
    { id: w.pack, trainer_id: ids.thandi, client_id: ids.linkSipho, sessions_total: 10, price_cents: 400000, currency: 'ZAR', sold_on: '2026-11-02', expires_on: '2027-01-31', paid_on: '2026-11-02', paid_method: 'eft' },
    { id: w.packJohan, trainer_id: ids.johan, client_id: ids.linkSiphoJohan, sessions_total: 5, price_cents: 250000, currency: 'ZAR', sold_on: '2026-09-01', expires_on: '2026-11-10', paid_on: '2026-09-01', paid_method: 'card' },
    { id: w.packUsed, trainer_id: ids.thandi, client_id: ids.linkSipho, sessions_total: 1, price_cents: 45000, currency: 'ZAR', sold_on: '2026-10-26', expires_on: null, paid_on: '2026-10-26', paid_method: 'cash' },
  ],
  sessions: [
    { id: w.sessionOnPack, trainer_id: ids.thandi, client_id: ids.linkSipho, starts_at: at('2026-11-05', '10:00'), duration_minutes: 60, location: 'Zoo Lake park', status: 'completed', price_cents: 0, currency: 'ZAR', pack_id: w.pack, booked_by: null, marked_at: at('2026-11-05', '11:05') },
    { id: w.sessionOnPackBooked, trainer_id: ids.thandi, client_id: ids.linkSipho, starts_at: at('2026-11-20', '10:00'), duration_minutes: 60, location: 'Zoo Lake park', status: 'scheduled', price_cents: 0, currency: 'ZAR', pack_id: w.pack, booked_by: ids.sipho },
    { id: w.sessionUsedUp, trainer_id: ids.thandi, client_id: ids.linkSipho, starts_at: at('2026-10-29', '10:00'), duration_minutes: 60, location: 'Zoo Lake park', status: 'completed', price_cents: 0, currency: 'ZAR', pack_id: w.packUsed, booked_by: null, marked_at: at('2026-10-29', '11:05') },
  ],
  booking_requests: [
    { id: w.requestWaiting, trainer_id: ids.thandi, client_id: ids.linkSipho, user_id: ids.sipho, starts_at: at('2026-11-19', '07:00'), duration_minutes: 45, note: null, status: 'pending', created_at: at('2026-11-14', '12:00') },
    // Pending, but its time passed before Thandi answered: my_booking_requests calls it expired.
    { id: w.requestExpired, trainer_id: ids.thandi, client_id: ids.linkSipho, user_id: ids.sipho, starts_at: at('2026-11-15', '08:00'), duration_minutes: 60, note: null, status: 'pending', created_at: at('2026-11-12', '20:00') },
    { id: w.requestDeclined, trainer_id: ids.johan, client_id: ids.linkSiphoJohan, user_id: ids.sipho, starts_at: at('2026-11-18', '18:00'), duration_minutes: 60, note: null, status: 'declined', created_at: at('2026-11-13', '09:00'), answered_at: at('2026-11-15', '10:00') },
  ],
};

// The workout videos (e2e/fixtures/files: the base's two-second clip, as reels use it).
export const storage = {
  [`workout-videos/${ids.thandi}/push-follow-along.mp4`]: { file: 'reel.webm', type: 'video/webm' },
  [`workout-videos/${ids.thandi}/bench-demo.mp4`]: { file: 'reel.webm', type: 'video/webm' },
};

// ---------- Last time ----------

// A workout Sipho logged on Sunday 15th, for a state to add before the live workout starts (`lastTimeLog(db)`), so each
// exercise of "Upper body push" has a last time of a different shape (components/exercise-card.tsx lastTimeLine): the
// bench press with weights, one set without its reps; the landmine press (the long name) with reps only. The side plank
// is not in it: its last time stays Friday's, a set just done (✓). Names in another case and with spaces around them
// still match, as last_sets_for matches them.
export function lastTimeLog(db) {
  db.rows('workout_logs').push({
    id: w.logLastTime,
    user_id: ids.sipho,
    plan_item_id: null,
    workout_name: 'Upper body push',
    day: '2026-11-15',
    started_at: at('2026-11-15', '16:00'),
    finished_at: at('2026-11-15', '16:50'),
    note: null,
  });
  db.rows('workout_sets').push(
    set(0x807, w.logLastTime, 0, 'Dumbbell bench press', 1, 17.5, 8),
    set(0x808, w.logLastTime, 0, 'Dumbbell bench press', 2, 17.5, 7),
    set(0x809, w.logLastTime, 0, 'Dumbbell bench press', 3, 15, null),
    set(0x80a, w.logLastTime, 1, ` ${LONG_NAME.toUpperCase()} `, 1, null, 10),
    set(0x80b, w.logLastTime, 1, ` ${LONG_NAME.toUpperCase()} `, 2, null, 9),
  );
}

// ---------- New bests ----------

// What my_records answers for Sipho's logs, as public.my_records (20261009220000_training_progress_habits.sql) works
// them out: a heavier weight and a better estimate on the bench, and more reps of push-ups, on Friday's workout.
const RECORDS = [
  { log_id: w.logPush, day: '2026-11-13', finished_at: at('2026-11-13', '18:05'), exercise_name: 'Dumbbell bench press', kind: 'weight', value: 16, reps: 8, previous: 15 },
  { log_id: w.logPush, day: '2026-11-13', finished_at: at('2026-11-13', '18:05'), exercise_name: 'Dumbbell bench press', kind: 'e1rm', value: 20.267, reps: null, previous: 20 },
  { log_id: w.logPush, day: '2026-11-13', finished_at: at('2026-11-13', '18:05'), exercise_name: 'Push-up', kind: 'reps', value: 15, reps: null, previous: 12 },
];

// The new bests a workout saved in these states sets, as finish_workout answers them.
const SAVED_RECORDS = [
  { exercise_name: 'Dumbbell bench press', kind: 'weight', value: 17.5, reps: 8, previous: 16 },
  { exercise_name: 'Hollow hold', kind: 'reps', value: 3, reps: null, previous: 2 },
];

// The hook that answers my_records and finish_workout as the database does for these rows: my_records from RECORDS,
// and finish_workout by running the base fixtures' handler (which keeps the log) and answering with the tick on the
// plan and the new bests. The fake sends a handler's answer through a Refusal with status 200, as
// fixtures/coach-programs.mjs does for ids.
export const bests = {
  rpc(fn, args, req) {
    if (fn === 'my_records') throw new Refusal(200, JSON.stringify(req.ctx.uid === ids.sipho ? RECORDS : []));
    if (fn === 'finish_workout') {
      const answer = baseRpc.finish_workout(args ?? {}, req.ctx);
      throw new Refusal(200, JSON.stringify({ ...answer, ticked: Boolean(args?.p_log?.plan_item_id), records: SAVED_RECORDS }));
    }
  },
};

// ---------- The phone ----------

const MINUTE = 60_000;
const clock = Date.parse(NOW);

const activeSet = (n, weight, reps, done, doneAt = null) => ({
  key: id(0xa00 + n),
  weight,
  kg: weight === '' ? null : Number(weight),
  reps,
  done,
  doneAt: done ? (doneAt ?? clock - 10 * MINUTE) : null,
});

// Thandi's "Upper body push" as the live workout keeps it, with sets as `sets` says: each exercise's sets, each set
// [weight, reps, done].
function pushExercises(sets) {
  const exercise = (itemN, name, target, restSeconds, list) => ({
    key: id(itemN),
    name,
    target,
    restSeconds,
    last: null,
    best: null,
    sets: list.map(([weight, reps, done], i) => activeSet(itemN * 16 + i, weight, reps, done)),
  });
  return [
    exercise(
      0x211,
      'Dumbbell bench press',
      {
        sets: 4,
        reps: '8-12',
        weight: '35',
        weightUnit: 'lb',
        restSeconds: 90,
        notes: 'Slow on the way down.',
        instructions: 'Lower the dumbbells to your chest, then press them up.',
        videoPath: `${ids.thandi}/bench-demo.mp4`,
      },
      90,
      sets[0],
    ),
    exercise(
      0x212,
      LONG_NAME,
      { sets: 1, reps: '10', weight: '20-25', weightUnit: 'kg', restSeconds: null, notes: null, instructions: null, videoPath: null },
      90,
      sets[1],
    ),
    exercise(
      0x213,
      'Side plank',
      { sets: 2, reps: '30 s each side', weight: null, weightUnit: 'kg', restSeconds: 0, notes: null, instructions: null, videoPath: null },
      0,
      sets[2],
    ),
  ];
}

const ALL_DONE = [
  [
    ['16', '10', true],
    ['16', '9', true],
    ['16', '8', true],
    ['17.5', '8', true],
  ],
  [['20', '10', true]],
  [
    ['', '', true],
    ['', '', true],
  ],
];

// A workout in progress on the phone (lib/active-workout.ts ActiveWorkout, saved under activeWorkoutKey), started
// `minutes` ago. Fields override the rest (for example `day`, `finishedAt`, `restEndsAt`).
export function activeWorkout({ minutes = 25, sets = ALL_DONE, ...fields } = {}) {
  const value = {
    v: 1,
    id: w.active,
    userId: ids.sipho,
    planItemId: w.planPush,
    name: 'Upper body push',
    trainerName: 'Thandi Mokoena',
    planNote: 'Go light this week, your knee comes first.',
    day: TODAY,
    startedAt: clock - minutes * MINUTE,
    unit: 'kg',
    exercises: pushExercises(sets),
    restEndsAt: null,
    restTotal: null,
    lastTickAt: clock - 2 * MINUTE,
    note: '',
    touched: true,
    finishedAt: null,
    ...fields,
  };
  return { [`voltrix.activeWorkout.${ids.sipho}`]: JSON.stringify(value) };
}

// Every set ticked but the last side plank, so the finish sheet says one set isn't ticked off.
export const ONE_LEFT = [ALL_DONE[0], ALL_DONE[1], [['', '', true], ['', '', false]]];
// Nothing ticked yet, with numbers typed into the first set.
export const NONE_TICKED = [
  [
    ['16', '10', false],
    ['16', '', false],
    ['16', '', false],
    ['16', '', false],
  ],
  [['20', '', false]],
  [
    ['', '', false],
    ['', '', false],
  ],
];

// The plan workout kept on the phone for no signal (lib/active-workout.ts rememberPlanWorkout): Thandi's "Upper body
// push" as my_plan_v2 and my_plan_workout_v2 answer it.
export function planCopy() {
  const pushItem = {
    plan_item_id: w.planPush,
    chat_id: ids.linkSipho,
    trainer_id: ids.thandi,
    trainer_name: 'Thandi Mokoena',
    business_name: 'Thandi Fitness',
    trainer_avatar: null,
    workout_id: w.push,
    workout_name: 'Upper body push',
    workout_notes: 'Warm up the shoulders first.',
    workout_video_path: `${ids.thandi}/push-follow-along.mp4`,
    weekdays: [1, 3, 5],
    note: 'Go light this week, your knee comes first.',
    position: 2,
    exercise_count: 3,
    done_on: [],
    trainer_units: 'kg',
    starts_on: '2026-11-09',
    ends_on: null,
    assignment_id: null,
    program_name: null,
    program_starts_on: null,
    program_weeks: null,
    program_ends_on: null,
  };
  const exercise = (n, position, name, muscle, equipment, fields) => ({
    id: id(n),
    position,
    exercise_name: name,
    muscle_group: muscle,
    equipment,
    instructions: null,
    sets: 3,
    reps: '10',
    weight: null,
    weight_unit: null,
    rest_seconds: 60,
    notes: null,
    video_path: null,
    ...fields,
  });
  const exercises = [
    exercise(0x211, 0, 'Dumbbell bench press', 'chest', 'dumbbell', {
      sets: 4,
      reps: '8-12',
      weight: '35',
      weight_unit: 'lb',
      rest_seconds: 90,
      notes: 'Slow on the way down.',
      instructions: 'Lower the dumbbells to your chest, then press them up.',
      video_path: `${ids.thandi}/bench-demo.mp4`,
    }),
    exercise(0x212, 1, LONG_NAME, 'shoulders', 'barbell', { sets: 1, weight: '20-25', weight_unit: 'kg', rest_seconds: null }),
    exercise(0x213, 2, 'Side plank', 'core', 'none', { sets: 2, reps: '30 s each side', rest_seconds: 0 }),
  ];
  return {
    [`voltrix.planWorkouts.${ids.sipho}`]: JSON.stringify({ v: 1, items: [{ item: pushItem, exercises, savedAt: clock - 60 * MINUTE }] }),
  };
}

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
  else await complain(page, `workouts: no ${testId} to press`);
}

export async function expectShown(page, testId, english = null) {
  if (!(await shows(target(page, testId, english)))) await complain(page, `workouts: ${testId} never showed`);
}

// A dialog the app raised (window.confirm on the web; the harness answers No and records its words).
export async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `workouts: no dialog ${what}`);
}

// The app starts again with the rows changed.
export async function changeRows(page, s, change) {
  change(s.fake.db);
  await page.reload();
}

// A workout started from the plan at a set moment of the page's time, `after` ms past the fixtures' clock, so its
// stopwatch reads the same on every run (00:12 when the screen is recorded, 20 s past the clock). Opened from the plan,
// the workout starts when the page has loaded, which takes a little more or less time from run to run. So the page's
// clock stops at that moment, the workout the page started is dropped, the page loads again and starts it anew, and
// the clock runs on once it shows.
export async function startedAtSetTime(page, after = 8_000) {
  await page.clock.pauseAt(new Date(Date.parse(NOW) + after));
  await page.evaluate((key) => localStorage.removeItem(key), `voltrix.activeWorkout.${ids.sipho}`);
  await page.reload();
  await page.locator('[data-testid="finish-workout"]').waitFor({ state: 'attached', timeout: 20000 });
  await page.clock.resume();
}
