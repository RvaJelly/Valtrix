// The programs states of Voltrix Coach (PLAN C6, coach area 7), beside routes.mjs's `programs`, `program`,
// `program-new`, `template`, `workout` and `workout-new`: the Programs tab's three segments, its sheets and a failed
// load; a program read and edited, with each of its sheets and questions; giving a program to a client (who has a plan
// running or not, a week picked, a failed load) and adding a workout to a client's plan; a workout of the library, of a
// program and of one client, with its sheets (sets and reps, the row menu, videos with a long exercise name) and
// questions; a Voltrix template of each kind; and the new program and workout forms. The rows and steps are
// e2e/fixtures/coach-programs.mjs.
import { ids, people } from '../../fixtures/base.mjs';
import {
  dialogShown,
  expectFailed,
  idsAsJson,
  landmineItem,
  longExerciseName,
  press,
  programIds as p,
  type,
} from '../../fixtures/coach-programs.mjs';
import { justBeforeRecording, toastShown } from '../../fixtures/shared-blocks.mjs';
import { combine, unreachable } from '../../lib/hooks.mjs';

const thandi = people.thandi;
const fixtures = ['coach-programs'];
// Every state answers the new ids as JSON (fixtures/coach-programs.mjs idsAsJson).
const hooks = idsAsJson;
const tab = (query = '', more = {}) => ({ route: '(app)/(tabs)/programs.tsx', path: `/programs${query}`, as: thandi, fixtures, hooks, ...more });
const programAt = (pid, query = '', more = {}) => ({ route: '(app)/programs/[id].tsx', path: `/programs/${pid}${query}`, as: thandi, fixtures, hooks, ...more });
const workoutAt = (wid, more = {}) => ({ route: '(app)/workouts/[id].tsx', path: `/workouts/${wid}`, as: thandi, fixtures, hooks, ...more });
const templateAt = (slug, more = {}) => ({ route: '(app)/templates/[slug].tsx', path: `/templates/${slug}`, as: thandi, fixtures, hooks, ...more });
const newProgram = { route: '(app)/programs/new.tsx', path: '/programs/new', as: thandi, fixtures, hooks };
const newWorkout = (query = '') => ({ route: '(app)/workouts/new.tsx', path: `/workouts/new${query}`, as: thandi, fixtures, hooks });
// A client's Plan tab (C3's page), where "Add to plan" opens this package's add-to-plan sheet.
const clientPlan = (link) => ({ route: '(app)/clients/[id]/index.tsx', path: `/clients/${link}?tab=plan`, as: thandi, fixtures, hooks });

const failedGet = (path) => combine(hooks, unreachable((method, at) => method === 'GET' && at === path), { expectConsole: expectFailed });

// ---------- Steps ----------

// The Programs tab's Workouts segment, then a workout's ⋯ menu.
const workoutMenu = async (page) => press(page, `workout-more-${p.push}`, 'More for Upper body push');
// A program's page in edit mode, then a slot's sheet.
const editSlot = (sid, title) => async (page) => {
  await press(page, 'program-edit', 'Edit');
  await press(page, `program-slot-${sid}`, title);
};
// Give to a client from a program's page, then a client.
const giveTo = (link) => async (page) => {
  await press(page, 'program-give', 'Give to a client');
  await press(page, `give-client-${link}`);
};
// The give sheet's data arrived: the client's current plan is read (give-program-sheet.tsx's one-line stand-in has
// gone, and the confirm button is no longer disabled). Waited for before justBeforeRecording pauses the page's clock,
// which a late answer could no longer get past (M2a's English diff: programs-program-given with the button disabled).
const giveReady = async (page) => {
  await page.locator('[role="dialog"] [data-testid="loading"]').waitFor({ state: 'detached', timeout: 20000 });
  await page.locator('[data-testid="give-confirm"]:not([aria-disabled="true"]):not([disabled])').waitFor({ timeout: 20000 });
};
// A workout's page in edit mode, then the ⋯ menu of its second exercise (the one with a long name).
const itemMenu = async (page) => {
  await press(page, 'workout-edit', 'Edit');
  await press(page, `workout-item-more-${landmineItem}`, `More for ${longExerciseName}`);
};

export default [
  // ---------- The Programs tab ----------
  // Programs: one from a Voltrix template that two clients are on, the base fixtures' program and one with no workouts.
  { name: 'programs-list', ...tab() },
  // Workouts: the exercise library row and Thandi's own workouts (one with none yet).
  { name: 'programs-workouts', ...tab('?tab=workouts') },
  // Voltrix templates, all and only those for home.
  { name: 'programs-templates', ...tab('?tab=templates') },
  { name: 'programs-templates-home', ...tab('?tab=templates', { act: (page) => press(page, 'templates-filter-home', 'At home') }) },
  // The + sheet.
  { name: 'programs-add', ...tab('', { act: (page) => press(page, 'programs-add') }) },
  // A workout's menu, its delete question, a copy made, and giving it to a client: who, then which days.
  { name: 'programs-workout-menu', ...tab('?tab=workouts', { act: workoutMenu }) },
  {
    name: 'programs-workout-delete',
    ...tab('?tab=workouts', {
      act: async (page, s) => {
        await workoutMenu(page);
        await press(page, 'workout-menu-delete', 'Delete');
        await dialogShown(page, s, 'delete the workout');
      },
    }),
  },
  {
    name: 'programs-workout-copied',
    ...tab('?tab=workouts', {
      act: async (page) => {
        await workoutMenu(page);
        await justBeforeRecording(page);
        await press(page, 'workout-menu-duplicate', 'Duplicate');
        await toastShown(page);
      },
    }),
  },
  {
    name: 'programs-workout-give',
    ...tab('?tab=workouts', {
      act: async (page) => {
        await workoutMenu(page);
        await press(page, 'workout-menu-give', 'Give to a client');
      },
    }),
  },
  {
    name: 'programs-workout-give-days',
    ...tab('?tab=workouts', {
      act: async (page) => {
        await workoutMenu(page);
        await press(page, 'workout-menu-give', 'Give to a client');
        await press(page, `give-client-${ids.linkSipho}`);
        await press(page, 'day-1', 'Monday');
        await press(page, 'day-3', 'Wednesday');
      },
    }),
  },
  {
    name: 'programs-workout-given',
    ...tab('?tab=workouts', {
      act: async (page) => {
        await workoutMenu(page);
        await press(page, 'workout-menu-give', 'Give to a client');
        await press(page, `give-client-${ids.linkSipho}`);
        await press(page, 'day-5', 'Friday');
        await justBeforeRecording(page);
        await press(page, 'add-plan-confirm');
        await toastShown(page);
      },
    }),
  },
  // The tab couldn't be loaded.
  { name: 'programs-failed', ...tab('', { hooks: failedGet('/rest/v1/workouts') }) },
  // A trainer with no programs and no workouts yet.
  { name: 'programs-none', ...tab('', { as: people.johan }) },
  { name: 'programs-workouts-none', ...tab('?tab=workouts', { as: people.johan }) },

  // ---------- A program ----------
  // Read: weeks 1–3, weeks 4–6, and a workout that starts after the program ends; on two clients.
  { name: 'programs-program', ...programAt(p.home) },
  { name: 'programs-program-edit', ...programAt(p.home, '?edit=1') },
  { name: 'programs-program-more', ...programAt(p.home, '', { act: (page) => press(page, 'program-more') }) },
  {
    name: 'programs-program-delete',
    ...programAt(p.home, '', {
      act: async (page, s) => {
        await press(page, 'program-more');
        await press(page, 'program-delete', 'Delete program');
        await dialogShown(page, s, 'delete the program');
      },
    }),
  },
  {
    name: 'programs-program-copied',
    ...programAt(p.home, '', {
      act: async (page) => {
        await press(page, 'program-more');
        await justBeforeRecording(page);
        await press(page, 'program-duplicate', 'Duplicate');
        await toastShown(page);
      },
    }),
  },
  // A slot's days and weeks: two days in weeks 1–3, one day to the end, any day after the program ends.
  { name: 'programs-program-slot', ...programAt(p.home, '', { act: editSlot(p.slotA1, 'Home A') }) },
  { name: 'programs-program-slot-end', ...programAt(p.home, '', { act: editSlot(p.slotB, 'Home B') }) },
  { name: 'programs-program-slot-after', ...programAt(p.home, '', { act: editSlot(p.slotC, 'Home C') }) },
  // Taking a workout out: one on these weeks only, and one that is on other weeks too.
  {
    name: 'programs-program-remove',
    ...programAt(p.home, '?edit=1', {
      act: async (page, s) => {
        await press(page, `program-remove-${p.slotB}`, 'Remove Home B');
        await dialogShown(page, s, 'remove the workout');
      },
    }),
  },
  {
    name: 'programs-program-remove-shared',
    ...programAt(p.home, '?edit=1', {
      act: async (page, s) => {
        await press(page, `program-remove-${p.slotA1}`, 'Remove Home A');
        await dialogShown(page, s, 'remove the workout');
      },
    }),
  },
  // Adding a workout: a new one, Thandi's own and Voltrix workout templates; then a search that finds none.
  { name: 'programs-program-add', ...programAt(p.home, '?edit=1&add=1') },
  {
    name: 'programs-program-add-search',
    ...programAt(p.home, '?edit=1&add=1', { act: (page) => type(page, 'workout-search', 'zzz', 'Search workouts') }),
  },
  // A program with no workouts, one that is gone, and one that couldn't be loaded.
  { name: 'programs-program-empty', ...programAt(p.empty) },
  { name: 'programs-program-missing', ...programAt(p.gone) },
  { name: 'programs-program-failed', ...programAt(p.home, '', { hooks: failedGet('/rest/v1/programs') }) },
  // Giving it: the client, then the start for Sipho (a program and a workout end; one from next Monday runs alongside),
  // his plan kept, a week picked, and Pieter, who has nothing on his plan; given; and Sipho's plan that couldn't be read.
  { name: 'programs-program-give', ...programAt(p.home, '', { act: (page) => press(page, 'program-give', 'Give to a client') }) },
  { name: 'programs-program-give-start', ...programAt(p.home, '', { act: giveTo(ids.linkSipho) }) },
  {
    name: 'programs-program-give-keep',
    ...programAt(p.home, '', {
      act: async (page) => {
        await giveTo(ids.linkSipho)(page);
        await press(page, 'give-end-current');
      },
    }),
  },
  {
    name: 'programs-program-give-week',
    ...programAt(p.home, '', {
      act: async (page) => {
        await giveTo(ids.linkSipho)(page);
        await press(page, 'give-start-pick');
      },
    }),
  },
  { name: 'programs-program-give-fresh', ...programAt(p.home, '', { act: giveTo(ids.linkPieter) }) },
  {
    name: 'programs-program-given',
    ...programAt(p.home, '', {
      act: async (page) => {
        await giveTo(ids.linkPieter)(page);
        await giveReady(page);
        await justBeforeRecording(page);
        await press(page, 'give-confirm');
        await toastShown(page);
      },
    }),
  },
  {
    name: 'programs-program-give-failed',
    ...programAt(p.home, '', { hooks: failedGet('/rest/v1/plan_items'), act: giveTo(ids.linkSipho) }),
  },

  // ---------- Adding to a client's plan (from the client's Plan tab) ----------
  { name: 'programs-plan-add', ...clientPlan(ids.linkPieter), act: (page) => press(page, 'plan-add') },
  {
    name: 'programs-plan-program',
    ...clientPlan(ids.linkPieter),
    act: async (page) => {
      await press(page, 'plan-add');
      await press(page, 'add-plan-program');
    },
  },
  {
    name: 'programs-plan-template',
    ...clientPlan(ids.linkPieter),
    act: async (page) => {
      await press(page, 'plan-add');
      await press(page, 'add-plan-program');
      await press(page, 'give-program-foundations');
      await press(page, 'give-start-pick');
    },
  },
  {
    name: 'programs-plan-program-failed',
    ...clientPlan(ids.linkPieter),
    hooks: failedGet('/rest/v1/voltrix_templates'),
    act: async (page) => {
      await press(page, 'plan-add');
      await press(page, 'add-plan-program');
    },
  },
  {
    name: 'programs-plan-workout',
    ...clientPlan(ids.linkPieter),
    act: async (page) => {
      await press(page, 'plan-add');
      await press(page, 'add-plan-workout');
    },
  },
  {
    name: 'programs-plan-workout-days',
    ...clientPlan(ids.linkPieter),
    act: async (page) => {
      await press(page, 'plan-add');
      await press(page, 'add-plan-workout');
      await press(page, `add-plan-workout-${p.core}`);
    },
  },

  // ---------- A workout ----------
  // Thandi's own: on two clients' plans directly, with a workout video and a demo; on one client's plan; with no
  // exercises; Sipho's own copy; one that is gone.
  { name: 'programs-workout-library', ...workoutAt(p.push) },
  { name: 'programs-workout-one-plan', ...workoutAt(p.core) },
  { name: 'programs-workout-empty', ...workoutAt(p.mobility) },
  { name: 'programs-workout-client', ...workoutAt(p.siphoCopy) },
  { name: 'programs-workout-missing', ...workoutAt(p.gone) },
  // Edit mode, an exercise's sets and reps, the row menu and its remove question.
  { name: 'programs-workout-edit', ...workoutAt(p.push, { act: (page) => press(page, 'workout-edit', 'Edit') }) },
  {
    name: 'programs-workout-sets',
    ...workoutAt(p.push, { act: (page) => press(page, `workout-item-${landmineItem}`, longExerciseName) }),
  },
  { name: 'programs-workout-row-menu', ...workoutAt(p.push, { act: itemMenu }) },
  {
    name: 'programs-workout-row-remove',
    ...workoutAt(p.push, {
      act: async (page, s) => {
        await itemMenu(page);
        await press(page, 'workout-item-remove', 'Remove from workout');
        await dialogShown(page, s, 'remove the exercise');
      },
    }),
  },
  // The ⋯ sheet: for a library workout, and for a client's copy (saved to the library).
  { name: 'programs-workout-more', ...workoutAt(p.push, { act: (page) => press(page, 'workout-more', 'More for Upper body push') }) },
  {
    name: 'programs-workout-give-library',
    ...workoutAt(p.push, {
      act: async (page) => {
        await press(page, 'workout-more', 'More for Upper body push');
        await press(page, 'workout-give', 'Give to a client');
      },
    }),
  },
  { name: 'programs-workout-more-copy', ...workoutAt(p.siphoCopy, { act: (page) => press(page, 'workout-more', 'More for Full body A') }) },
  {
    name: 'programs-workout-saved',
    ...workoutAt(p.siphoCopy, {
      act: async (page) => {
        await press(page, 'workout-more', 'More for Full body A');
        await justBeforeRecording(page);
        await press(page, 'workout-save-to-library');
        await toastShown(page);
      },
    }),
  },
  // Deleting: a library workout on plans, Sipho's copy, and a program's workout.
  ...[
    ['programs-workout-page-delete', p.push],
    ['programs-workout-page-delete-client', p.siphoCopy],
    ['programs-workout-page-delete-program', p.homeA],
  ].map(([name, wid]) => ({
    name,
    ...workoutAt(wid, {
      act: async (page, s) => {
        await press(page, 'workout-delete', 'Delete workout');
        await dialogShown(page, s, 'delete the workout');
      },
    }),
  })),
  // The videos sheet: the workout video and the demos, one on an exercise with a long name; and with no videos yet.
  { name: 'programs-workout-videos', ...workoutAt(p.push, { act: (page) => press(page, 'workout-videos', 'Workout video · 1 of 3 demos') }) },
  { name: 'programs-workout-videos-none', ...workoutAt(p.core, { act: (page) => press(page, 'workout-videos', 'Add videos') }) },

  // ---------- Voltrix templates ----------
  { name: 'programs-template', ...templateAt('foundations') },
  { name: 'programs-template-open', ...templateAt('foundations', { act: (page) => press(page, 'template-workout-1-4-0', 'Foundations A') }) },
  {
    name: 'programs-template-heavy',
    ...templateAt('strength-base', { act: (page) => press(page, 'template-workout-5-8-3', 'Strength Base A, heavy') }),
  },
  { name: 'programs-template-home', ...templateAt('home-strength') },
  { name: 'programs-template-workout', ...templateAt('first-session') },
  { name: 'programs-template-missing', ...templateAt('no-such-template') },
  { name: 'programs-template-failed', ...templateAt('foundations', { hooks: failedGet('/rest/v1/voltrix_templates') }) },
  // Using it: the new program with the toast; giving it to a client.
  {
    name: 'programs-template-used',
    ...templateAt('foundations', {
      act: async (page) => {
        await justBeforeRecording(page);
        await press(page, 'template-use');
        await toastShown(page);
      },
    }),
  },
  { name: 'programs-template-give', ...templateAt('foundations', { act: (page) => press(page, 'template-give') }) },

  // ---------- New ----------
  { name: 'programs-new-unnamed', ...newProgram, act: (page) => press(page, 'program-create') },
  {
    name: 'programs-new-weeks',
    ...newProgram,
    act: async (page) => {
      await press(page, 'program-weeks-more');
      await press(page, 'program-weeks-more');
    },
  },
  { name: 'programs-workout-new-unnamed', ...newWorkout(), act: (page) => press(page, 'workout-create', 'Create workout') },
  { name: 'programs-workout-new-program', ...newWorkout(`?program=${p.home}`) },
];
