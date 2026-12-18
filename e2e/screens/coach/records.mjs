// The client records of Voltrix Coach (PLAN C3): a client's page with its three tabs in every state, its sheets,
// questions and toasts; the nutrition plan editor and the food diary; the health form page and its doctor's OK sheet;
// Check a food and the barcode page. The data and steps are e2e/fixtures/coach-records.mjs.
import { ids, people } from '../../fixtures/base.mjs';
import {
  afterId,
  afterText,
  answerYes,
  bookingOff,
  buttonAfter,
  buttonBefore,
  click,
  clickText,
  dialogShown,
  expect,
  expectThere,
  failFromNow,
  failsLater,
  fill,
  foodFacts,
  FOUND,
  goBack,
  holdClock,
  jsonAnswer,
  missing,
  moreWorkoutsFail,
  news,
  noConnection,
  offline,
  photosUnreachable,
  press,
  recordIds as r,
  refused,
  replyRefused,
  run,
  sheet,
  toastShown,
  type,
} from '../../fixtures/coach-records.mjs';

const fixtures = ['coach-records'];
const thandi = people.thandi;
const CLIENT = '(app)/clients/[id]/index.tsx';
const HEALTH = '(app)/clients/[id]/health.tsx';
const client = (link, query = '') => ({ route: CLIENT, path: `/clients/${link}${query}`, as: thandi, fixtures });
const plan = (link) => client(link, '?tab=plan');
const progress = (link, more = '') => client(link, `?tab=progress${more}`);
const health = (link) => ({ route: HEALTH, path: `/clients/${link}/health`, as: thandi, fixtures });
const check = { route: '(app)/nutrition/check.tsx', path: '/nutrition/check', as: thandi, fixtures };
const scan = { route: '(app)/nutrition/scan.tsx', path: '/nutrition/scan', as: thandi, fixtures };

// ---------- Steps on the client page ----------

// The More sheet, and its rows after Health form (the one with a test id): Pause client or Mark as active or Restore
// client first, then Archive client.
async function more(page) {
  await click(page, 'client-more');
  await expectThere(page, sheet(page), 'the More sheet');
}
const statusRow = (page) => afterId(page, 'more-health', 1);
const archiveRow = (page) => afterId(page, 'more-health', 2);

// A sheet's toast: the clock held, the sheet opened and its row pressed, the sheet gone.
async function fromMore(page, row) {
  await holdClock(page);
  await click(page, 'client-more');
  await run(page);
  await press(page, row(page), 'the More sheet row');
  await run(page, 800);
  await toastShown(page);
}

// The Edit sheet's form: its email field and its Save changes button (after the notes field).
const editEmail = (page) => sheet(page).locator('input[type="email"]').first();
const editSave = (page) => buttonAfter(sheet(page).locator('textarea').last(), 1);

// The nutrition plan's editor (Plan tab): opened from the plan (Edit plan, after its notes), or a new one (Set a
// nutrition plan, the second button after Add to plan on an empty plan: Check a food comes first).
const editPlan = (page, notes) => press(page, afterText(page, notes, 1), 'Edit plan');
const newPlan = (page) => press(page, afterId(page, 'plan-add', 2), 'Set a nutrition plan');
const NALEDI_NOTES = 'Drink 2 litres of water a day.';
// The editor's number fields: calories, protein, carbs, fat.
const number = (page, n) => page.locator('input[inputmode="numeric"]').nth(n);
// After the plan notes (the editor's last multi-line field): Save plan, Cancel, Remove plan; before it, Add a meal.
const notesField = (page) => page.locator('textarea').last();
const savePlan = (page) => press(page, buttonAfter(notesField(page), 1), 'Save plan');
const removePlan = (page) => press(page, buttonAfter(notesField(page), 3), 'Remove plan');
const addMeal = (page) => press(page, buttonBefore(notesField(page), 1), 'Add a meal');
// The food diary's week strip: seven days ending on the shown one (Tue 10 to Mon 16 Nov), right before the day's
// summary. Counted back from it: 1 is today, 2 yesterday, 3 Saturday.
const stripDay = (page, n) => press(page, buttonBefore(page.locator('[data-testid="day-summary"]').first(), n), `day ${n} back in the week strip`);

// The program card's More sheet and its rows: Rename, End program, Take off plan.
async function programMore(page) {
  await click(page, 'plan-program-more');
  await expectThere(page, sheet(page), 'the program sheet');
}
const sheetRow = (page, n) => press(page, sheet(page).locator('[role="button"]').nth(n + 1), `row ${n} of the sheet`);
const lastSheetRow = (page) => press(page, sheet(page).locator('[role="button"]').last(), 'the sheet’s last row');
// A single workout's menu (the button after its name).
const rowMenu = (page, workout) => press(page, afterText(page, workout, 1), `${workout}’s menu`);

// ---------- Steps on the Progress tab ----------

// The workout log's buttons: the first five workouts, Show more, then Show all (personal bests).
const logButtons = (page) => page.locator('[data-testid="client-training-log"] [role="button"]');
// The photos' thumbnails (pictures you can press: no role of their own on the web).
const thumbs = (page) => page.locator('[data-testid="client-progress"] div[aria-label][tabindex="0"]:not([role])');

export default [
  // ---------- Overview ----------

  // Naledi, with everything: owes money, a pack, a session to mark, her weekly booking, the program this
  // week, two check-ins waiting, recent sessions, about (Books in Voltrix on), notes.
  { name: 'records-client', ...client(r.linkNaledi) },
  // Paused: a doctor's OK, owes only in another currency, the pack used up, can't be booked (online booking off).
  { name: 'records-client-paused', ...client(r.linkMpho), hooks: bookingOff },
  // Can't book himself, another name on his account, nothing booked, a program that starts next week, his health form
  // signed again after the doctor's OK. Added with the code: on the base, the program's row clipped at 360 and 390.
  { name: 'records-client-bongani', ...client(r.linkBongani) },
  // A pack paid, a session today, no health form yet (base fixtures).
  { name: 'records-client-lerato', ...client(ids.linkLerato) },
  // Not in Voltrix: with an email (base), and with only a phone number and free sessions.
  { name: 'records-client-not-on-app', ...client(ids.linkPieter) },
  { name: 'records-client-phone-only', ...client(r.linkThulani) },
  // Invited: the code shared on WhatsApp three days ago; through the email of their Voltrix account.
  { name: 'records-client-invited', ...client(r.linkAyanda) },
  { name: 'records-client-invited-account', ...client(r.linkKagiso) },
  { name: 'records-client-declined', ...client(r.linkZodwa) },
  // Left on a day, with a doctor's OK noted while they trained.
  { name: 'records-client-left', ...client(r.linkLwazi) },
  { name: 'records-client-gone', ...client(r.linkSizwe) },
  { name: 'records-client-archived', ...client(ids.linkKaren) },

  // Money and sessions that couldn't be loaded, an older database without the money, and without the overview at all.
  { name: 'records-client-money-failed', ...client(r.linkNaledi), hooks: offline('clients_overview_v2') },
  { name: 'records-client-money-missing', ...client(r.linkNaledi), hooks: missing('clients_overview_v2') },
  { name: 'records-client-row-missing', ...client(r.linkNaledi), hooks: missing('clients_overview_v2', 'clients_overview') },
  { name: 'records-client-sessions-failed', ...client(r.linkNaledi), hooks: refused('sessions', 'GET') },
  // A client that isn't there (or not Thandi's), and one that couldn't be loaded.
  { name: 'records-client-not-found', ...client('c0a40000-0000-4000-8000-0000000000ff') },
  { name: 'records-client-failed', ...client(r.linkNaledi), hooks: refused('clients', 'GET') },

  // The phone number's sheet: Call, WhatsApp, Copy number.
  { name: 'records-client-phone', ...client(r.linkNaledi), act: (page) => clickText(page, '+27 72 555 0188') },
  // Books in Voltrix switched off: saved, and refused.
  {
    name: 'records-client-self-booking',
    ...client(r.linkNaledi),
    act: async (page) => {
      await holdClock(page);
      await click(page, 'overview-self-booking');
      await toastShown(page);
    },
  },
  {
    name: 'records-client-self-booking-failed',
    ...client(r.linkNaledi),
    hooks: refused('clients', 'PATCH'),
    act: async (page) => {
      await holdClock(page);
      await click(page, 'overview-self-booking');
      await toastShown(page);
    },
  },

  // The More sheet: an active client in Voltrix (Report), a paused one (Mark as active), an archived one (Restore).
  { name: 'records-client-more', ...client(r.linkNaledi), act: more },
  { name: 'records-client-more-paused', ...client(r.linkMpho), hooks: bookingOff, act: more },
  { name: 'records-client-more-archived', ...client(ids.linkKaren), act: more },
  // Paused, marked as active, restored (from the archived card), and a change the database refused.
  { name: 'records-client-pause', ...client(r.linkNaledi), hooks: bookingOff, act: (page) => fromMore(page, statusRow) },
  { name: 'records-client-unpause', ...client(r.linkMpho), act: (page) => fromMore(page, statusRow) },
  {
    name: 'records-client-restore',
    ...client(ids.linkKaren),
    act: async (page) => {
      await holdClock(page);
      await press(page, page.locator('[data-testid="overview-archived"] [role="button"]').first(), 'Restore client');
      await toastShown(page);
    },
  },
  {
    name: 'records-client-restore-failed',
    ...client(ids.linkKaren),
    hooks: refused('clients', 'PATCH'),
    act: (page) => press(page, page.locator('[data-testid="overview-archived"] [role="button"]').first(), 'Restore client'),
  },
  // Archive asked: with money owed and three sessions booked; with one session booked; with nothing booked or owed
  // (added with the code, as records-client-bongani); and the check of sessions and money that couldn't be made.
  ...[
    ['records-client-archive', r.linkNaledi],
    ['records-client-archive-one', ids.linkLerato],
    ['records-client-archive-plain', r.linkBongani],
  ].map(([name, link]) => ({
    name,
    ...client(link),
    act: async (page, s) => {
      await more(page);
      await press(page, archiveRow(page), 'Archive client');
      await dialogShown(page, s, 'asking to archive');
    },
  })),
  {
    name: 'records-client-archive-failed',
    ...client(r.linkNaledi),
    hooks: refused('sessions', 'HEAD'),
    act: async (page, s) => {
      await more(page);
      await press(page, archiveRow(page), 'Archive client');
      await dialogShown(page, s, 'saying the check couldn’t be made');
    },
  },

  // The Edit sheet, and an email another client already has.
  { name: 'records-client-edit', ...client(r.linkNaledi), act: (page) => click(page, 'client-edit') },
  {
    name: 'records-client-edit-same-email',
    ...client(r.linkNaledi),
    act: async (page, s) => {
      await click(page, 'client-edit');
      await type(page, editEmail(page), 'sipho@example.com', 'the email field');
      await press(page, editSave(page), 'Save changes');
      await dialogShown(page, s, 'asking to save a second client with that email');
    },
  },

  // Leaving with changes not saved: the nutrition plan, a reply, both.
  {
    name: 'records-client-leave-plan',
    ...plan(r.linkNaledi),
    act: async (page, s) => {
      await editPlan(page, NALEDI_NOTES);
      await type(page, number(page, 0), '2100', 'daily calories');
      await goBack(page);
      await dialogShown(page, s, 'asking to leave without saving');
    },
  },
  {
    name: 'records-client-leave-reply',
    ...progress(r.linkNaledi),
    act: async (page, s) => {
      await fill(page, `reply-${r.checkInWaiting}`, 'Rest this week, then we pick up again.');
      await goBack(page);
      await dialogShown(page, s, 'asking to leave without sending');
    },
  },
  {
    name: 'records-client-leave-both',
    ...plan(r.linkNaledi),
    act: async (page, s) => {
      await editPlan(page, NALEDI_NOTES);
      await type(page, number(page, 0), '2100', 'daily calories');
      await click(page, 'client-tabs-progress');
      await fill(page, `reply-${r.checkInWaiting}`, 'Rest this week, then we pick up again.');
      await goBack(page);
      await dialogShown(page, s, 'asking to leave without saving or sending');
    },
  },

  // ---------- Plan ----------

  // Naledi's program in its second week, the week's workouts by day (two done), a single any-day workout with a note,
  // past programs; her nutrition plan (a meal saved as "Meal 2") and today's food.
  { name: 'records-plan', ...plan(r.linkNaledi) },
  { name: 'records-plan-last-week', ...plan(r.linkNaledi), act: (page) => click(page, 'plan-week-prev') },
  {
    name: 'records-plan-ahead',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await click(page, 'plan-week-next');
      await click(page, 'plan-week-next');
    },
  },
  // A program that starts next week (nothing this week); one in its last week; nothing yet; not in Voltrix yet
  // (with a nutrition plan, and without).
  { name: 'records-plan-starts', ...plan(r.linkBongani) },
  { name: 'records-plan-ends', ...plan(r.linkMpho) },
  { name: 'records-plan-empty', ...plan(ids.linkLerato) },
  { name: 'records-plan-not-on-app', ...plan(ids.linkPieter) },
  { name: 'records-plan-phone-only', ...plan(r.linkThulani) },
  // The plan couldn't be loaded; it loaded and a later load failed.
  { name: 'records-plan-failed', ...plan(r.linkNaledi), hooks: refused('plan_items', 'GET') },
  {
    name: 'records-plan-refresh-failed',
    ...plan(r.linkNaledi),
    hooks: failsLater((req) => req.table === 'plan_items'),
    act: async (page, s) => {
      failFromNow(s);
      await click(page, 'plan-week-next');
      await expect(page, 'client-plan-failed');
    },
  },

  // The program's sheets: More, End (after this week, or today), Rename (and a name left empty), Save as template,
  // Past programs.
  { name: 'records-plan-program', ...plan(r.linkNaledi), act: programMore },
  {
    name: 'records-plan-end',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await programMore(page);
      await sheetRow(page, 1);
    },
  },
  {
    name: 'records-plan-rename',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await programMore(page);
      await sheetRow(page, 0);
    },
  },
  {
    name: 'records-plan-rename-empty',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await programMore(page);
      await sheetRow(page, 0);
      await type(page, sheet(page).locator('input').first(), ' ', 'the name');
      await lastSheetRow(page);
    },
  },
  { name: 'records-plan-template', ...plan(r.linkNaledi), act: (page) => click(page, 'plan-save-template') },
  { name: 'records-plan-past', ...plan(r.linkNaledi), act: (page) => press(page, afterId(page, 'plan-add', 1), 'Past programs') },
  // The questions before ending and taking off a program, and the program ended, renamed, saved as a template.
  {
    name: 'records-plan-end-asked',
    ...plan(r.linkNaledi),
    act: async (page, s) => {
      await programMore(page);
      await sheetRow(page, 1);
      await lastSheetRow(page);
      await dialogShown(page, s, 'asking to end the program');
    },
  },
  {
    name: 'records-plan-ended',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await answerYes(page);
      await holdClock(page);
      await click(page, 'plan-program-more');
      await run(page);
      await sheetRow(page, 1);
      await run(page);
      await lastSheetRow(page);
      await run(page, 800);
      await toastShown(page);
    },
  },
  {
    name: 'records-plan-take-off-asked',
    ...plan(r.linkNaledi),
    act: async (page, s) => {
      await programMore(page);
      await lastSheetRow(page);
      await dialogShown(page, s, 'asking to take the program off');
    },
  },
  {
    name: 'records-plan-renamed',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await holdClock(page);
      await click(page, 'plan-program-more');
      await run(page);
      await sheetRow(page, 0);
      await run(page);
      await type(page, sheet(page).locator('input').first(), 'Half marathon, part 1', 'the name');
      await lastSheetRow(page);
      await run(page, 800);
      await toastShown(page);
    },
  },
  {
    name: 'records-plan-templated',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await jsonAnswer(page, 'save_assignment_as_program');
      await holdClock(page);
      await click(page, 'plan-save-template');
      await run(page);
      await lastSheetRow(page);
      await run(page, 800);
      await toastShown(page);
    },
  },
  // A single workout's sheets: its menu, Days and note; removing it asked and done.
  { name: 'records-plan-workout', ...plan(r.linkNaledi), act: (page) => rowMenu(page, 'Mobility flow') },
  {
    name: 'records-plan-workout-days',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await rowMenu(page, 'Mobility flow');
      await sheetRow(page, 0);
    },
  },
  {
    name: 'records-plan-workout-remove',
    ...plan(r.linkNaledi),
    act: async (page, s) => {
      await rowMenu(page, 'Mobility flow');
      await lastSheetRow(page);
      await dialogShown(page, s, 'asking to remove the workout');
    },
  },
  {
    name: 'records-plan-workout-removed',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await answerYes(page);
      await holdClock(page);
      await rowMenu(page, 'Mobility flow');
      await run(page);
      await lastSheetRow(page);
      await run(page, 800);
      await toastShown(page);
    },
  },

  // ---------- Nutrition plan and food diary (Plan tab) ----------

  // The editor: Naledi's plan (macros 10 kcal under her calories); a new plan with the usual meals to fill in.
  { name: 'records-nutrition-edit', ...plan(r.linkNaledi), act: (page) => editPlan(page, NALEDI_NOTES) },
  { name: 'records-nutrition-new', ...plan(ids.linkLerato), act: newPlan },
  // Macros over the calories; one meal with nothing to eat.
  {
    name: 'records-nutrition-over',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await editPlan(page, NALEDI_NOTES);
      await type(page, number(page, 0), '2000', 'daily calories');
    },
  },
  {
    name: 'records-nutrition-meal-empty',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await editPlan(page, NALEDI_NOTES);
      await addMeal(page);
    },
  },
  // Its checks: nothing to save, calories out of range, grams too high; a save and a load the database refused.
  {
    name: 'records-nutrition-nothing',
    ...plan(ids.linkLerato),
    act: async (page) => {
      await newPlan(page);
      await savePlan(page);
    },
  },
  {
    name: 'records-nutrition-kcal',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await editPlan(page, NALEDI_NOTES);
      await type(page, number(page, 0), '300', 'daily calories');
      await savePlan(page);
    },
  },
  {
    name: 'records-nutrition-grams',
    ...plan(r.linkNaledi),
    act: async (page) => {
      await editPlan(page, NALEDI_NOTES);
      await type(page, number(page, 1), '1200', 'protein');
      await savePlan(page);
    },
  },
  {
    name: 'records-nutrition-save-failed',
    ...plan(r.linkNaledi),
    hooks: refused('nutrition_plans', 'PATCH'),
    act: async (page) => {
      await editPlan(page, NALEDI_NOTES);
      await savePlan(page);
    },
  },
  {
    name: 'records-nutrition-remove',
    ...plan(r.linkNaledi),
    act: async (page, s) => {
      await editPlan(page, NALEDI_NOTES);
      await removePlan(page);
      await dialogShown(page, s, 'asking to remove the plan');
    },
  },
  { name: 'records-nutrition-failed', ...plan(r.linkNaledi), hooks: refused('nutrition_plans', 'GET') },
  // Only a protein target; the food diary on an earlier day, on a day with nothing, and couldn't be loaded.
  { name: 'records-nutrition-protein', ...plan(r.linkBongani) },
  { name: 'records-nutrition-day', ...plan(r.linkNaledi), act: (page) => stripDay(page, 3) },
  { name: 'records-nutrition-day-empty', ...plan(r.linkNaledi), act: (page) => stripDay(page, 2) },
  { name: 'records-nutrition-diary-failed', ...plan(r.linkNaledi), hooks: offline('client_food_diary') },

  // ---------- Progress ----------

  // Naledi: workouts (more than five), personal bests (more than five), weight down 1.8 kg in 30 days, measurements
  // (one older, one unchanged, one measured once), photos, check-ins (two waiting), habits (no sleep logged).
  { name: 'records-progress', ...progress(r.linkNaledi) },
  { name: 'records-progress-pounds', ...progress(r.linkNaledi), storage: { 'valtrix.settings': JSON.stringify({ units: 'lb', lengths: 'in' }) } },
  // A workout opened to its sets; more workouts; all personal bests; all photo days; all check-ins.
  { name: 'records-progress-sets', ...progress(r.linkNaledi), act: (page) => press(page, logButtons(page).first(), 'the first workout') },
  { name: 'records-progress-more', ...progress(r.linkNaledi), act: (page) => press(page, logButtons(page).nth(5), 'Show more') },
  {
    name: 'records-progress-more-failed',
    ...progress(r.linkNaledi),
    hooks: moreWorkoutsFail,
    act: (page) => press(page, logButtons(page).nth(5), 'Show more'),
  },
  { name: 'records-progress-bests', ...progress(r.linkNaledi), act: (page) => press(page, logButtons(page).last(), 'Show all bests') },
  { name: 'records-progress-photos', ...progress(r.linkNaledi), act: (page) => press(page, buttonAfter(thumbs(page).last(), 1), 'Show all photos') },
  {
    name: 'records-progress-check-ins',
    ...progress(r.linkNaledi),
    act: (page) => press(page, buttonBefore(page.locator('[data-testid="client-habits"]'), 1), 'Show more check-ins'),
  },
  // From Needs you: a check-in further down than the first four, its reply box in view.
  { name: 'records-progress-focus', ...progress(r.linkNaledi, `&checkIn=${r.checkInOld}`) },
  // A photo opened, and one that couldn't be loaded.
  { name: 'records-progress-photo', ...progress(r.linkNaledi), act: (page) => press(page, thumbs(page).first(), 'the first photo') },
  {
    name: 'records-progress-photo-failed',
    ...progress(r.linkNaledi),
    hooks: photosUnreachable,
    act: (page) => press(page, thumbs(page).first(), 'the first photo'),
  },
  // Replies: sent, sent empty, refused by the database, not sent (no signal), and one opened to change it.
  {
    name: 'records-progress-replied',
    ...progress(r.linkNaledi),
    act: async (page) => {
      await fill(page, `reply-${r.checkInWaiting}`, 'Rest this week, then we pick up again.');
      await click(page, `send-reply-${r.checkInWaiting}`);
    },
  },
  { name: 'records-progress-reply-empty', ...progress(r.linkNaledi), act: (page) => click(page, `send-reply-${r.checkInWaiting}`) },
  {
    name: 'records-progress-reply-refused',
    ...progress(r.linkNaledi),
    hooks: replyRefused,
    act: async (page) => {
      await fill(page, `reply-${r.checkInWaiting}`, 'Rest this week, then we pick up again.');
      await click(page, `send-reply-${r.checkInWaiting}`);
    },
  },
  {
    name: 'records-progress-reply-offline',
    ...progress(r.linkNaledi),
    hooks: offline('reply_to_check_in'),
    act: async (page) => {
      await fill(page, `reply-${r.checkInWaiting}`, 'Rest this week, then we pick up again.');
      await click(page, `send-reply-${r.checkInWaiting}`);
    },
  },
  {
    name: 'records-progress-reply-edit',
    ...progress(r.linkNaledi),
    act: (page) => press(page, afterText(page, 'Great week! Stretch your calves after each run.', 1), 'Edit'),
  },
  // Nothing logged yet; nothing could be loaded; not in Voltrix yet; one weight and one check-in; no change in 30 days
  // and no workouts or habits.
  { name: 'records-progress-empty', ...progress(ids.linkLerato) },
  {
    name: 'records-progress-failed',
    ...progress(r.linkNaledi),
    hooks: offline('client_body_weights', 'client_workout_logs', 'client_habits'),
  },
  { name: 'records-progress-not-on-app', ...progress(ids.linkPieter) },
  { name: 'records-progress-paused', ...progress(r.linkMpho) },
  { name: 'records-progress-steady', ...progress(r.linkBongani) },

  // ---------- Health form ----------

  // Two yes answers, details, an emergency contact, changed after signing, no doctor's OK yet.
  { name: 'records-health', ...health(r.linkNaledi) },
  { name: 'records-health-doctor-ok', ...health(r.linkMpho) },
  { name: 'records-health-signed-again', ...health(r.linkBongani) },
  { name: 'records-health-clear', ...health(ids.linkSipho) },
  { name: 'records-health-none', ...health(ids.linkLerato) },
  { name: 'records-health-not-on-app', ...health(ids.linkPieter) },
  { name: 'records-health-failed', ...health(r.linkNaledi), hooks: offline('clients_overview_v2') },
  {
    name: 'records-health-refresh-failed',
    ...health(r.linkNaledi),
    hooks: failsLater((req) => req.fn === 'clients_overview_v2'),
    act: async (page, s) => {
      failFromNow(s);
      await news(page, s, { kind: 'health', client_id: r.linkNaledi });
    },
  },
  // The doctor's OK sheet: a first date, one to change or clear; saved, cleared, refused.
  { name: 'records-health-sheet', ...health(r.linkNaledi), act: (page) => click(page, 'health-doctor-ok') },
  { name: 'records-health-sheet-set', ...health(r.linkMpho), act: (page) => click(page, 'health-doctor-ok') },
  {
    name: 'records-health-saved',
    ...health(r.linkNaledi),
    act: async (page) => {
      await holdClock(page);
      await click(page, 'health-doctor-ok');
      await run(page);
      await click(page, 'doctor-ok-save');
      await run(page, 800);
      await toastShown(page);
    },
  },
  {
    name: 'records-health-cleared',
    ...health(r.linkMpho),
    act: async (page) => {
      await holdClock(page);
      await click(page, 'health-doctor-ok');
      await run(page);
      await click(page, 'doctor-ok-clear');
      await run(page, 800);
      await toastShown(page);
    },
  },
  {
    name: 'records-health-save-failed',
    ...health(r.linkNaledi),
    hooks: refused('clients', 'PATCH'),
    act: async (page) => {
      await click(page, 'health-doctor-ok');
      await click(page, 'doctor-ok-save');
    },
  },

  // ---------- Check a food, and the barcode page ----------

  // Products found (Open Food Facts answered on the page), nothing found, no connection.
  {
    name: 'records-check-found',
    ...check,
    act: async (page) => {
      await foodFacts(page, FOUND);
      await type(page, page.locator('input').first(), 'oats', 'the search field');
      await click(page, 'food-search');
    },
  },
  {
    name: 'records-check-nothing',
    ...check,
    act: async (page) => {
      await foodFacts(page, []);
      await type(page, page.locator('input').first(), 'moon cheese', 'the search field');
      await click(page, 'food-search');
    },
  },
  {
    name: 'records-check-offline',
    ...check,
    act: async (page) => {
      await noConnection(page);
      await type(page, page.locator('input').first(), 'oats', 'the search field');
      await click(page, 'food-search');
    },
  },
  // A barcode Open Food Facts doesn't know; no connection.
  {
    name: 'records-scan-unknown',
    ...scan,
    act: async (page) => {
      await foodFacts(page, []);
      await typeBarcode(page, '6009880001234');
    },
  },
  {
    name: 'records-scan-offline',
    ...scan,
    act: async (page) => {
      await noConnection(page);
      await typeBarcode(page, '6009880001234');
    },
  },
];

// The barcode page on a computer (no camera): its number field, looked up with Enter.
async function typeBarcode(page, digits) {
  const field = page.locator('input').first();
  await type(page, field, digits, 'the barcode field');
  await field.press('Enter').catch(() => {});
}
