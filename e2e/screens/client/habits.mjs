// The Habits screen of Voltrix and its step counter (PLAN H1), beside routes.mjs's `habits`: the screen as it was
// before the step counter (a day with values, an empty day, the targets, steps and sleep sheets), the Steps card in
// each of its shapes with Health Connect (the offer, Health Connect to get, counting with a fresh or a three-hour-old
// count, a day corrected by hand, a read that failed, Health Connect gone since), the consent sheet, and Settings ›
// Health connected, not connected, refused, on a phone without Health Connect and with Health Connect gone since; and
// (PLAN K4) the screen in pounds, with no trainer, not loaded, a habit not saved, and each check of the three sheets. The rows and the phone's answers are
// e2e/fixtures/client-habits.mjs. The steps find what they press by the test id the app gives it, or, on a build
// from before H1, by its English words (the English diff opens these states on that build too).
import { people } from '../../fixtures/base.mjs';
import {
  correctedToday,
  daysFail,
  fillInSheet,
  healthPhone,
  hoursAgo,
  logFails,
  pounds,
  saveSheet,
  targetsFail,
} from '../../fixtures/client-habits.mjs';

const sipho = people.sipho;
const fixtures = ['client-habits'];
const habits = (more = {}) => ({ route: '(app)/habits.tsx', path: '/habits', as: sipho, fixtures, ...more });
const health = (more = {}) => ({
  route: '(app)/settings/health.tsx',
  path: '/settings/health',
  as: sipho,
  fixtures,
  ...more,
});

// What an element is: its test id, or on an older build its English words.
function target(page, testId, english) {
  let loc = page.locator(`[data-testid="${testId}"]`);
  if (english) loc = loc.or(page.locator(`[aria-label="${english}"]`)).or(page.getByText(english, { exact: true }));
  return loc.filter({ visible: true }).last();
}

// A step that finds nothing to press says so on the console, which fails the state's checks on this build (a
// build from before H1 has no step counter to press, and the English diff records what it shows instead).
async function press(page, testId, english = null) {
  const el = target(page, testId, english);
  const shown = await el.waitFor({ state: 'visible', timeout: 10000 }).then(
    () => true,
    () => false,
  );
  if (shown) await el.click();
  else await page.evaluate((x) => console.error(x), `habits: no ${testId} to press`);
}

// The app starts again with the rows changed.
async function changeRows(page, s, change) {
  change(s.fake.db);
  await page.reload();
}

const counting = (more = {}) => healthPhone({ granted: true, connected: true, lastSyncAt: hoursAgo(3), ...more });

export default [
  // The screen as it was: today with values, an empty day (Thursday 12th), and the three sheets.
  habits({ name: 'habits-today' }),
  habits({
    name: 'habits-empty-day',
    act: async (page) => {
      for (let i = 0; i < 4; i += 1) await press(page, 'habit-day-prev');
    },
  }),
  habits({ name: 'habits-targets', act: (page) => press(page, 'habit-targets', 'Targets') }),
  habits({ name: 'habits-steps-sheet', act: (page) => press(page, 'set-steps', 'Set steps') }),
  habits({ name: 'habits-sleep-sheet', act: (page) => press(page, 'set-sleep', 'Set sleep') }),

  // (a) Health Connect is on the phone and Voltrix doesn't count steps yet: the offer.
  habits({ name: 'habits-steps-offer', storage: healthPhone() }),
  // (b) Health Connect needs installing or updating first.
  habits({ name: 'habits-steps-get-health-connect', storage: healthPhone({ status: 'update' }) }),
  // (c) Counting: the screen's focus read Health Connect at once, so the count is fresh.
  habits({ name: 'habits-steps-connected', storage: counting() }),
  // (c) Counting, the last count three hours old while the read still runs.
  habits({ name: 'habits-steps-stale', storage: counting({ read: 'wait' }) }),
  // (c) Counting, with today corrected by hand: "Set by you" and "Use my phone's count".
  habits({
    name: 'habits-steps-corrected',
    storage: counting({ read: 'wait' }),
    act: (page, s) => changeRows(page, s, correctedToday),
  }),
  // (d) Counting, and the last read failed: the numbers from three hours ago stay, with Try again.
  habits({
    name: 'habits-steps-failed',
    storage: counting({ read: 'fail', lastError: 'read' }),
  }),
  // (d) Counting, and Health Connect is gone from the phone (or needs an update): the numbers stay, with "Get Health
  // Connect" in place of Try again, which could not succeed.
  habits({
    name: 'habits-steps-gone',
    storage: counting({ status: 'update', lastError: 'missing' }),
  }),
  // The consent sheet, before Health Connect's own screen.
  habits({
    name: 'habits-steps-consent',
    storage: healthPhone(),
    act: (page) => press(page, 'steps-connect', 'Count my steps automatically'),
  }),
  // A refusal on Health Connect's screen: back to the offer, with where to allow it later.
  habits({
    name: 'habits-steps-refused',
    storage: healthPhone(),
    act: async (page) => {
      await press(page, 'steps-connect', 'Count my steps automatically');
      await press(page, 'health-consent-agree', 'Agree and continue');
    },
  }),

  // Settings › Health: counting, not counting, and an Android phone without Health Connect.
  health({ name: 'habits-settings-health', storage: counting({ read: 'wait' }) }),
  health({ name: 'habits-settings-health-off', storage: healthPhone() }),
  health({ name: 'habits-settings-health-missing', storage: healthPhone({ status: 'update' }) }),
  // Counting, and Health Connect is gone from the phone since: the problem, with "Get Health Connect".
  health({
    name: 'habits-settings-health-gone',
    storage: counting({ status: 'update', lastError: 'missing', read: 'wait' }),
  }),
  // A refusal on Health Connect's screen, started from Settings › Health: where to allow it later.
  health({
    name: 'habits-settings-health-refused',
    storage: healthPhone(),
    act: async (page) => {
      await press(page, 'health-connect', 'Count my steps automatically');
      await press(page, 'health-consent-agree', 'Agree and continue');
    },
  }),
  // Settings, with its Health row under the Health form.
  {
    name: 'habits-settings-row',
    route: '(app)/settings/index.tsx',
    path: '/settings',
    as: sipho,
    fixtures,
    storage: counting({ read: 'wait' }),
  },
  // The question before stopping.
  health({
    name: 'habits-settings-health-stop',
    storage: counting({ read: 'wait' }),
    act: (page) => press(page, 'health-stop', 'Stop counting automatically'),
  }),
  // (PLAN K4) Water in fluid ounces; no trainer (who sees it); the days can't be loaded; a quick add refused.
  habits({ name: 'habits-pounds', storage: pounds }),
  habits({ name: 'habits-no-trainer', as: people.kagiso }),
  habits({ name: 'habits-failed', hooks: daysFail }),
  habits({ name: 'habits-log-failed', hooks: logFails, act: (page) => press(page, 'water-add-small', 'Add 250 ml of water') }),
  // The sheets' checks: steps out of range, sleep minutes out of range, and each target out of range; a target refused.
  habits({
    name: 'habits-steps-bad',
    act: async (page) => {
      await press(page, 'set-steps', 'Set steps');
      await fillInSheet(page, 0, '300000');
      await saveSheet(page);
    },
  }),
  habits({
    name: 'habits-sleep-bad',
    act: async (page) => {
      await press(page, 'set-sleep', 'Set sleep');
      await fillInSheet(page, 0, '7');
      await fillInSheet(page, 1, '75');
      await saveSheet(page);
    },
  }),
  habits({
    name: 'habits-targets-water-bad',
    act: async (page) => {
      await press(page, 'habit-targets', 'Targets');
      await fillInSheet(page, 0, '50');
      await saveSheet(page);
    },
  }),
  habits({
    name: 'habits-targets-steps-bad',
    act: async (page) => {
      await press(page, 'habit-targets', 'Targets');
      await fillInSheet(page, 1, '50');
      await saveSheet(page);
    },
  }),
  habits({
    name: 'habits-targets-sleep-bad',
    storage: pounds,
    act: async (page) => {
      await press(page, 'habit-targets', 'Targets');
      await fillInSheet(page, 2, '20');
      await saveSheet(page);
    },
  }),
  habits({
    name: 'habits-targets-failed',
    hooks: targetsFail,
    act: async (page) => {
      await press(page, 'habit-targets', 'Targets');
      await fillInSheet(page, 1, '9000');
      await saveSheet(page);
    },
  }),
];
