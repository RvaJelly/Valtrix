// The plan and workouts of Voltrix (PLAN K2, client areas 3 and 4), beside routes.mjs's `plan`, `workout`,
// `workout-live`, `workout-history` and `workout-log`: the Plan tab's Workouts view in each of its shapes (both
// trainers, a program in its last week, a rest day, a rest week, a program that starts later, nothing planned, a load
// that failed) and its Sessions view (booking, packs, the times asked for, Past, the empty states); a workout of the
// plan (its exercises, done today, no exercises, gone, a tick that didn't save, the video saved); the live workout
// (ready, resting, the rest over, an exercise's info, the finish sheet, saved, locked after a save that didn't go
// through, another workout in progress, too old to save, the copy on the phone, nothing to load); the history and the
// personal bests, full and empty; a logged workout, missing and failed. The rows and the phone's storage are
// e2e/fixtures/client-workouts.mjs. The steps find what they press by the test id the app gives it, or, on a build
// from before K2, by its English words (the English diff opens these states on that build too).
import { combine, unreachable } from '../../lib/hooks.mjs';
import { ids, people } from '../../fixtures/base.mjs';
import {
  activeWorkout,
  bests,
  changeRows,
  dialogShown,
  expectFailed,
  expectShown,
  lastTimeLog,
  NONE_TICKED,
  NOW,
  ONE_LEFT,
  planCopy,
  press,
  startedAtSetTime,
  workoutIds as w,
} from '../../fixtures/client-workouts.mjs';

const sipho = people.sipho;
const fixtures = ['client-workouts'];
const state = (route, path, more = {}) => ({ route, path, as: sipho, fixtures, hooks: bests, ...more });

const plan = (more = {}) => state('(app)/(tabs)/plan.tsx', '/plan', more);
const sessions = (more = {}) => state('(app)/(tabs)/plan.tsx', '/plan?view=sessions', more);
const workout = (planItem, more = {}) => state('(app)/workouts/[id].tsx', `/workouts/${planItem}`, more);
const live = (planItem, more = {}) =>
  state('(app)/workouts/live.tsx', planItem ? `/workouts/live?plan=${planItem}` : '/workouts/live', more);
const history = (more = {}) => state('(app)/workouts/history.tsx', '/workouts/history', more);
const log = (logId, more = {}) => state('(app)/workouts/log/[id].tsx', `/workouts/log/${logId}`, more);

// A request that never reaches the server, as on no signal, with the console's own line about it.
const failed = (match) => combine(bests, unreachable(match), { expectConsole: expectFailed });
const failedCall = (...fns) => failed((method, path) => method === 'POST' && fns.some((fn) => path === `/rest/v1/rpc/${fn}`));

// The day after the fixtures' clock, at the same hour: Tuesday 17 November.
const TUESDAY = new Date(Date.parse(NOW) + 86_400_000).toISOString();
// The fixtures' clock plus 19 s: a rest that ends one second before the screen is recorded.
const SOON = Date.parse(NOW) + 19_000;

export default [
  // ---------- Plan, Workouts ----------
  // Sipho's week with both trainers: today's four workouts (one done, one any-day), the programs, the week's rows.
  plan({ name: 'workouts-plan' }),
  // The same week on Tuesday: Mobility flow is today's, the rest are done or later.
  plan({ name: 'workouts-plan-tuesday', clock: TUESDAY }),
  // The base fixtures' week on a Tuesday: nothing today, a rest day.
  plan({ name: 'workouts-plan-rest-day', clock: TUESDAY, fixtures: [] }),
  // Lerato's program runs, but not this week: a rest week, and when it carries on.
  plan({ name: 'workouts-plan-rest-week', as: people.lerato }),
  // Layla's first program starts next Monday.
  plan({ name: 'workouts-plan-starts', as: people.layla }),
  // Nothing planned at all, with one trainer (Lerato, before her program: her plan's rows removed).
  plan({
    name: 'workouts-plan-empty',
    as: people.lerato,
    act: (page, s) => changeRows(page, s, (db) => db.rows('plan_items').splice(0)),
  }),
  // Nothing planned and no trainer: Find a trainer.
  plan({ name: 'workouts-plan-no-trainer', as: people.kagiso }),
  // Nothing planned, two trainers: Message your trainers.
  plan({
    name: 'workouts-plan-empty-two',
    act: (page, s) => changeRows(page, s, (db) => db.rows('plan_items').splice(0)),
  }),
  // The plan couldn't load: the notice with Try again.
  plan({ name: 'workouts-plan-failed', hooks: failedCall('my_plan_v2') }),
  // The plan loaded, the packs didn't: "Could not load everything".
  plan({ name: 'workouts-plan-partial', hooks: failedCall('my_booking_requests') }),

  // ---------- Plan, Sessions ----------
  // Sipho: booking with Thandi, his packs, a time waiting for an answer and one expired, the sessions to come.
  sessions({ name: 'workouts-sessions' }),
  // Past: the time Johan declined and the sessions that ended.
  // (The base fixtures' session at "Zoo Lake park" is at "Zoo Lake" here: with two trainers, a session row's place and
  // trainer are cut at 360 px, components/session-row.tsx, K3's file.)
  sessions({
    name: 'workouts-sessions-past',
    act: async (page, s) => {
      await changeRows(page, s, (db) => {
        for (const row of db.rows('sessions')) if (row.location === 'Zoo Lake park') row.location = 'Zoo Lake';
      });
      await press(page, 'plan-when-past', 'Past');
    },
  }),
  // Lerato, nothing coming up: the empty state with Book a session.
  sessions({
    name: 'workouts-sessions-empty',
    as: people.lerato,
    act: (page, s) => changeRows(page, s, (db) => db.rows('sessions').splice(0)),
  }),
  // Lerato, with Thandi's booking off: Thandi books for her.
  sessions({
    name: 'workouts-sessions-empty-off',
    as: people.lerato,
    act: (page, s) =>
      changeRows(page, s, (db) => {
        db.rows('sessions').splice(0);
        db.rows('booking_rules').splice(0);
      }),
  }),
  // Lerato, her sessions with Thandi paused.
  sessions({
    name: 'workouts-sessions-paused',
    as: people.lerato,
    act: (page, s) =>
      changeRows(page, s, (db) => {
        db.rows('sessions').splice(0);
        for (const c of db.rows('clients')) if (c.id === ids.linkLerato) c.status = 'paused';
      }),
  }),
  // Kagiso, no trainer: Find a trainer; then Past with nothing in it.
  sessions({ name: 'workouts-sessions-no-trainer', as: people.kagiso }),
  sessions({ name: 'workouts-sessions-no-past', as: people.kagiso, act: (page) => press(page, 'plan-when-past', 'Past') }),
  // The sessions loaded, but not who books: the plain empty state.
  sessions({
    name: 'workouts-sessions-unknown',
    as: people.lerato,
    hooks: failedCall('my_booking_infos', 'booking_info'),
    act: (page, s) => changeRows(page, s, (db) => db.rows('sessions').splice(0)),
  }),

  // ---------- A workout of the plan ----------
  // Upper body push: Thandi's note, the video, three exercises (a weight in pounds with kilograms beside it, reps as
  // text, no rest, a demo video, a long name).
  workout(w.planPush, { name: 'workouts-workout' }),
  // Any day, once a week, with one exercise.
  workout(w.planCore, { name: 'workouts-workout-any-day' }),
  // Johan's, done today: Undo and Log your sets.
  workout(w.planDeadlift, { name: 'workouts-workout-done' }),
  // Undo on a workout logged today asks first.
  workout(w.planDeadlift, {
    name: 'workouts-workout-undo',
    act: async (page, s) => {
      s.fake.db.rows('workout_logs').push({
        id: w.active,
        user_id: ids.sipho,
        plan_item_id: w.planDeadlift,
        workout_name: 'Deadlift day',
        day: '2026-11-16',
        started_at: '2026-11-16T05:00:00.000Z',
        finished_at: '2026-11-16T05:45:00.000Z',
        note: null,
      });
      await press(page, 'workout-undo', 'Undo');
      await dialogShown(page, s, 'to undo');
    },
  }),
  // No exercises yet.
  workout(w.planMobility, { name: 'workouts-workout-empty' }),
  // No longer in the plan.
  workout(w.gone, { name: 'workouts-workout-gone' }),
  // Ticking it off didn't save.
  workout(w.planCore, {
    name: 'workouts-workout-tick-failed',
    hooks: failed((method, path) => method === 'POST' && path === '/rest/v1/plan_completions'),
    act: (page) => press(page, 'workout-tick-off', 'Just tick it off'),
  }),
  // The workout video saved (on the web: downloaded).
  workout(w.planPush, {
    name: 'workouts-workout-video-saved',
    act: async (page) => {
      // The first Save on the page is the workout video's (press() takes the last: an exercise's demo).
      await page
        .locator('[data-testid="plan-video-save"], [aria-label="Download workout video"]')
        .filter({ visible: true })
        .first()
        .click();
      await expectShown(page, 'plan-video-message', 'Saved to your downloads');
    },
  }),

  // ---------- The live workout ----------
  // Ready: the first set large, last time's numbers where there are some.
  live(w.planPush, { name: 'workouts-live', act: (page) => startedAtSetTime(page) }),
  // Last time on every card, in each of its shapes: weights and reps, a weight alone (kg), reps alone, a set just done.
  live(w.planPush, {
    name: 'workouts-live-last-time',
    act: async (page, s) => {
      lastTimeLog(s.fake.db);
      await startedAtSetTime(page);
    },
  }),
  // Resting between sets, 40 seconds left.
  live(w.planPush, {
    name: 'workouts-live-rest',
    storage: activeWorkout({ sets: NONE_TICKED, restEndsAt: SOON + 41_000, restTotal: 90 }),
  }),
  // The rest just ended.
  live(w.planPush, { name: 'workouts-live-rest-over', storage: activeWorkout({ sets: NONE_TICKED, restEndsAt: SOON, restTotal: 90 }) }),
  // An exercise's notes, instructions and demo video.
  live(w.planPush, {
    name: 'workouts-live-info',
    act: async (page) => {
      await startedAtSetTime(page);
      await press(page, 'exercise-info-0', 'How to do Dumbbell bench press');
    },
  }),
  // The finish sheet with nothing ticked, then with one set left.
  live(w.planPush, {
    name: 'workouts-live-finish',
    act: async (page) => {
      await startedAtSetTime(page);
      await press(page, 'finish-workout');
    },
  }),
  live(w.planPush, { name: 'workouts-live-finish-one', storage: activeWorkout({ sets: ONE_LEFT }), act: (page) => press(page, 'finish-workout') }),
  // Save with nothing ticked: the sheet says what to do.
  live(w.planPush, {
    name: 'workouts-live-finish-none',
    act: async (page) => {
      await startedAtSetTime(page);
      await press(page, 'finish-workout');
      await press(page, 'save-workout');
    },
  }),
  // Saved, 25 minutes, ticked off in the plan, two new bests.
  live(w.planPush, {
    name: 'workouts-live-saved',
    storage: activeWorkout(),
    act: async (page) => {
      await press(page, 'finish-workout');
      await press(page, 'save-workout');
      await expectShown(page, 'workout-saved', 'Workout saved');
    },
  }),
  // Saved after an hour and a quarter: the time in hours.
  live(w.planPush, {
    name: 'workouts-live-saved-long',
    storage: activeWorkout({ minutes: 75 }),
    act: async (page) => {
      await press(page, 'finish-workout');
      await press(page, 'save-workout');
      await expectShown(page, 'workout-saved', 'Workout saved');
    },
  }),
  // Save was tried and didn't go through: locked until it saves or the person keeps logging.
  live(w.planPush, { name: 'workouts-live-locked', storage: activeWorkout({ finishedAt: Date.parse(NOW) - 60_000 }) }),
  // Discard asks first.
  live(w.planPush, {
    name: 'workouts-live-discard',
    storage: activeWorkout(),
    act: async (page, s) => {
      await press(page, 'discard-workout');
      await dialogShown(page, s, 'to discard');
    },
  }),
  // Another workout is in progress on the phone.
  live(ids.planItemA, { name: 'workouts-live-conflict', storage: activeWorkout() }),
  // Discarding it to start this one asks first, naming it.
  live(ids.planItemA, {
    name: 'workouts-live-conflict-discard',
    storage: activeWorkout(),
    act: async (page, s) => {
      await press(page, 'live-discard-start', 'Discard it and start Full body A');
      await dialogShown(page, s, 'to discard and start');
    },
  }),
  // A workout from ten days ago: too old to save.
  live(w.planPush, { name: 'workouts-live-old', storage: activeWorkout({ day: '2026-11-06' }) }),
  // No signal: the copy kept on the phone.
  live(w.planPush, {
    name: 'workouts-live-phone-copy',
    storage: planCopy(),
    hooks: failedCall('my_plan_v2', 'my_plan_workout_v2'),
    act: (page) => startedAtSetTime(page),
  }),
  // No signal and no copy.
  live(w.planPush, { name: 'workouts-live-failed', hooks: failedCall('my_plan_v2', 'my_plan_workout_v2') }),
  // Nothing in progress and nothing asked for; a workout no longer in the plan; one with no exercises.
  live(null, { name: 'workouts-live-empty' }),
  live(w.gone, { name: 'workouts-live-gone' }),
  live(w.planMobility, { name: 'workouts-live-no-exercises' }),

  // ---------- History ----------
  // Sipho's workouts, newest first, with new bests and more to load.
  history({ name: 'workouts-history' }),
  // His personal bests.
  history({ name: 'workouts-history-bests', act: (page) => press(page, 'history-view-bests', 'Personal bests') }),
  // Nothing logged yet.
  history({ name: 'workouts-history-empty', as: people.kagiso }),
  history({ name: 'workouts-history-bests-empty', as: people.kagiso, act: (page) => press(page, 'history-view-bests', 'Personal bests') }),
  // The workouts couldn't load.
  history({ name: 'workouts-history-failed', hooks: failedCall('my_workout_logs') }),

  // ---------- A logged workout ----------
  // Friday's: every kind of set, the note, the new bests.
  log(w.logPush, { name: 'workouts-log' }),
  // Exactly an hour, reps only.
  log(w.logHour, { name: 'workouts-log-hour' }),
  // Delete asks first.
  log(w.logPush, {
    name: 'workouts-log-delete',
    act: async (page, s) => {
      await press(page, 'log-delete', 'Delete workout');
      await dialogShown(page, s, 'to delete');
    },
  }),
  log(w.gone, { name: 'workouts-log-missing' }),
  log(w.logPush, { name: 'workouts-log-failed', hooks: failed((method, path) => method === 'GET' && path === '/rest/v1/workout_logs') }),
];
