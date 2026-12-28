// Food, the health form and progress in Voltrix (PLAN K4), beside routes.mjs's `nutrition*`, `health` and `progress*`:
// the food diary with its plans, other days, the add sheet, an entry opened, its failures; Search with recent and own
// foods, products found, nothing found; the barcode page, with a product that has no name; Enter it yourself with each of its
// checks; the health form signed, with a yes, its failures and its question; Progress full, empty, in pounds and inches,
// with its sheets, checks and question; the weekly check-in for one trainer, two and none, sent and updated; the
// progress photos with a page of older ones, the viewer, the sheet and their failures. The habits states are
// e2e/screens/client/habits.mjs. The rows, hooks and steps are e2e/fixtures/client-food.mjs.
import { ids, people } from '../../fixtures/base.mjs';
import {
  dialogShown,
  expect,
  failFromNow,
  failing,
  failsLater,
  fill,
  fillNth,
  firstPhotosFail,
  foodFacts,
  foodIds,
  FOUND,
  holdClock,
  missing,
  NO_CALORIES,
  photoLinksFail,
  poundsAndInches,
  press,
  pressText,
  refused,
  replyArabicName,
  replyNameless,
  run,
  sheet,
  sheetButton,
  typeBarcode,
  UNNAMED,
} from '../../fixtures/client-food.mjs';

const fixtures = ['client-food'];
const { sipho, lerato, kagiso } = people;

const diary = (more = {}) => ({ route: '(app)/(tabs)/nutrition.tsx', path: '/nutrition', as: sipho, fixtures, ...more });
const search = (query = '', more = {}) => ({
  route: '(app)/nutrition/search.tsx',
  path: `/nutrition/search${query}`,
  as: sipho,
  fixtures,
  ...more,
});
const scan = (more = {}) => ({ route: '(app)/nutrition/scan.tsx', path: '/nutrition/scan?meal=lunch', as: sipho, fixtures, masks: ['video'], ...more });
const custom = (query = '', more = {}) => ({
  route: '(app)/nutrition/custom.tsx',
  path: `/nutrition/custom${query}`,
  as: sipho,
  fixtures,
  ...more,
});
const health = (more = {}) => ({ route: '(app)/health.tsx', path: '/health', as: sipho, fixtures, ...more });
const progress = (more = {}) => ({ route: '(app)/progress/index.tsx', path: '/progress', as: sipho, fixtures, ...more });
const checkIn = (more = {}) => ({ route: '(app)/progress/check-in.tsx', path: '/progress/check-in', as: sipho, fixtures, ...more });
const photos = (more = {}) => ({ route: '(app)/progress/photos.tsx', path: '/progress/photos', as: sipho, fixtures, ...more });

// ---------- Steps ----------

// The diary's arrows: by test id, or on the build from before K4 by their spoken names.
const dayBefore = (page) => press(page, 'food-day-prev', 'Day before');
const dayAfter = (page) => press(page, 'food-day-next', 'Day after');

// The food sheet (components/food-sheet.tsx, X5's): its amount field and the button that adds or saves, the second
// button after the field (the + step comes first). Found by their shape, on every build and in every locale.
const amountField = (page) => page.locator('input[inputmode="decimal"]').first();
async function submitFoodSheet(page) {
  const button = amountField(page).locator('xpath=following::*[@role="button"][2]');
  if (await button.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) await button.click();
  else await page.evaluate(() => console.error('food: no food sheet button'));
}
// The food sheet's Remove: its last button.
async function removeInFoodSheet(page) {
  const button = sheet(page).locator('[role="button"]').filter({ visible: true }).last();
  if (await button.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) await button.click();
  else await page.evaluate(() => console.error('food: no Remove in the food sheet'));
}

// A tab of the n-th segmented control (from 0) on the page: by its place, on every build and in every locale.
async function segment(page, list, tab) {
  const el = page.getByRole('tablist').nth(list).getByRole('tab').nth(tab);
  if (await el.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) await el.click();
  else await page.evaluate((m) => console.error(m), `food: no tab ${tab} of segmented control ${list}`);
}

// Answers every health question no, or yes for the keys given.
async function answerAll(page, yes = []) {
  for (const key of ['heart', 'chest_pain', 'dizzy', 'condition', 'medicine', 'joints', 'supervised', 'pregnant']) {
    await press(page, `health-q-${key}-${yes.includes(key) ? 'yes' : 'no'}`);
  }
}

// Answers the four check-in questions.
async function answerCheckIn(page) {
  for (const q of ['rating', 'energy', 'sleep', 'stress']) await press(page, `checkin-${q}-4`);
}

// Fills Enter it yourself's form: name, then the energy field (the fourth field), then saves.
async function customForm(page, { name = 'Chicken curry', energy = '250', more = async () => {} } = {}) {
  await fillNth(page, 0, name);
  await fillNth(page, 3, energy);
  await more();
  await press(page, 'custom-save', 'Save and add');
}

export default [
  // ---------- The food diary ----------

  // Today with every kind of row (a brand and none, ml, g, servings, a long name, a product stored with no name), two
  // trainers' plans and the trainer note.
  diary({ name: 'food-day' }),
  // Johan's plan opened: his meals (one saved under its default name) and Thandi's note-only plan beside it.
  diary({
    name: 'food-plans-open',
    act: async (page) => {
      await press(page, `food-plan-${foodIds.johanPlan}`, 'Plan from Johan van Wyk');
      await press(page, `food-plan-${ids.nutrition}`, 'Plan from Thandi Mokoena');
    },
  }),
  // Yesterday (one dinner) with "Back to today", and the day after today (nothing logged).
  diary({ name: 'food-yesterday', act: (page) => dayBefore(page) }),
  diary({ name: 'food-tomorrow', act: (page) => dayAfter(page) }),
  // The add sheet for a meal.
  diary({ name: 'food-add-sheet', act: (page) => press(page, 'food-add-lunch', 'Add food to Lunch') }),
  // An entry opened to change its amount, and the change refused; the removal refused.
  diary({ name: 'food-edit', act: (page) => pressText(page, 'Chicken breast') }),
  diary({
    name: 'food-edit-failed',
    hooks: refused('food_diary', 'PATCH'),
    act: async (page) => {
      await pressText(page, 'Chicken breast');
      await amountField(page).fill('200');
      await submitFoodSheet(page);
    },
  }),
  diary({
    name: 'food-remove-failed',
    hooks: refused('food_diary', 'DELETE'),
    act: async (page) => {
      await pressText(page, 'Milk');
      await removeInFoodSheet(page);
    },
  }),
  // The diary can't be loaded; loaded, then a later load fails (the rows stay, with "Try again" above them); the plans
  // can't be loaded.
  diary({ name: 'food-failed', hooks: refused('food_diary', 'GET') }),
  diary({
    name: 'food-refresh-failed',
    hooks: failsLater('food_diary'),
    act: async (page, s) => {
      failFromNow(s);
      await dayBefore(page);
      await dayAfter(page);
    },
  }),
  diary({ name: 'food-plans-failed', hooks: failing('my_nutrition_plans') }),
  // One trainer, no plan; no trainer at all.
  diary({ name: 'food-one-trainer', as: lerato }),
  diary({ name: 'food-no-trainer', as: kagiso }),

  // ---------- Search ----------

  // Your foods and recent foods, a search typed (its button at the foot), products found with the credit, nothing found.
  search('?meal=lunch', { name: 'food-search' }),
  search('?meal=lunch', { name: 'food-search-typed', act: (page) => fillNth(page, 0, 'oat') }),
  search('?meal=lunch', {
    name: 'food-search-found',
    act: async (page) => {
      await foodFacts(page, { hits: FOUND });
      await fillNth(page, 0, 'oats');
      await page.keyboard.press('Enter');
    },
  }),
  search('?meal=lunch', {
    name: 'food-search-nothing',
    act: async (page) => {
      await foodFacts(page, { hits: [] });
      await fillNth(page, 0, 'xyzzy');
      await page.keyboard.press('Enter');
    },
  }),
  search('?meal=lunch', {
    name: 'food-search-failed',
    act: async (page) => {
      await foodFacts(page, { fail: true });
      await fillNth(page, 0, 'oats');
      await page.keyboard.press('Enter');
    },
  }),

  // One of your foods opened to add it.
  search('?meal=lunch', { name: 'food-search-add', act: (page) => pressText(page, 'Protein bar') }),
  // Recent foods: none yet, and failed.
  search('?mode=recent&meal=dinner', { name: 'food-search-recent-empty', as: kagiso }),
  search('?mode=recent&meal=dinner', { name: 'food-search-recent-failed', hooks: refused('food_diary', 'GET') }),

  // ---------- The barcode page ----------

  // One of your foods by its barcode; a barcode nobody knows, and one found with no calories (both on Enter it
  // yourself); the lookup failed.
  scan({ name: 'food-scan-mine', act: (page) => typeBarcode(page, foodIds.myBarcode) }),
  scan({
    name: 'food-scan-unknown',
    act: async (page) => {
      await foodFacts(page);
      await typeBarcode(page, foodIds.unknownBarcode);
    },
  }),
  scan({
    name: 'food-scan-no-calories',
    act: async (page) => {
      await foodFacts(page, { product: NO_CALORIES });
      await typeBarcode(page, foodIds.noCaloriesBarcode);
    },
  }),
  // A product Open Food Facts knows with no name and no calories: Enter it yourself, with its brand and the name left
  // for the person to type (a build from before K4 filled in the English "Unnamed product").
  scan({
    name: 'food-scan-unnamed',
    act: async (page) => {
      await foodFacts(page, { product: UNNAMED });
      await typeBarcode(page, UNNAMED.code);
    },
  }),
  scan({
    name: 'food-scan-failed',
    act: async (page) => {
      await foodFacts(page, { fail: true });
      await typeBarcode(page, foodIds.unknownBarcode);
    },
  }),

  // ---------- Enter it yourself ----------

  custom('?meal=snacks', { name: 'food-custom-no-name', act: (page) => press(page, 'custom-save', 'Save and add') }),
  custom('?meal=snacks', {
    name: 'food-custom-bad-barcode',
    act: async (page) => {
      await fillNth(page, 0, 'Chicken curry');
      await fillNth(page, 2, '123');
      await press(page, 'custom-save', 'Save and add');
    },
  }),
  custom('?meal=snacks', { name: 'food-custom-no-energy', act: (page) => customForm(page, { energy: '' }) }),
  custom('?meal=snacks', { name: 'food-custom-too-much', act: (page) => customForm(page, { energy: '1200' }) }),
  // Per serving, a number no food has.
  custom('?meal=snacks', {
    name: 'food-custom-way-too-much',
    act: (page) => customForm(page, { energy: '25000', more: () => segment(page, 0, 2) }),
  }),
  custom('?meal=snacks', {
    name: 'food-custom-bad-macros',
    act: (page) => customForm(page, { more: () => fillNth(page, 4, '9999') }),
  }),
  custom('?meal=snacks', {
    name: 'food-custom-bad-serving',
    act: (page) => customForm(page, { more: () => fillNth(page, 7, '0') }),
  }),
  // In kJ, per 100 ml: the calories it makes, and the serving in ml.
  custom('?meal=snacks', {
    name: 'food-custom-kj',
    act: async (page) => {
      await segment(page, 0, 1);
      await segment(page, 1, 1);
      await fillNth(page, 3, '1046');
    },
  }),
  // Saved: the food sheet to add it.
  custom('?meal=snacks', { name: 'food-custom-saved', act: (page) => customForm(page) }),
  custom('?meal=snacks', { name: 'food-custom-save-failed', hooks: refused('custom_foods', 'POST'), act: (page) => customForm(page) }),
  // From the barcode page: a barcode nobody knows, and one found with no calories listed.
  custom(`?meal=lunch&barcode=${foodIds.unknownBarcode}`, { name: 'food-custom-barcode' }),
  custom(`?meal=lunch&barcode=${foodIds.noCaloriesBarcode}&name=Rooibos%20tea%20bags&brand=Freshpak`, { name: 'food-custom-no-calories' }),

  // ---------- The health form ----------

  // Lerato's signed form (a yes: the warning names her one trainer), and Sipho's empty one answered with a yes (two
  // trainers) and signed.
  health({ name: 'health-signed', as: lerato }),
  health({
    name: 'health-yes',
    act: async (page) => {
      await answerAll(page, ['heart']);
      await fill(page, 'health-sign', 'Sipho Ndlovu');
    },
  }),
  // Saved and signed (the toast, on the page it goes back to), saved with an older database (save_health_form), and
  // refused.
  health({
    name: 'health-saved',
    as: lerato,
    act: async (page) => {
      await fill(page, 'health-sign', 'Lerato Dlamini');
      await holdClock(page);
      await press(page, 'health-save');
      await run(page, 600);
    },
  }),
  health({
    name: 'health-saved-older',
    as: lerato,
    hooks: missing('save_health_form_v2'),
    act: async (page) => {
      await fill(page, 'health-sign', 'Lerato Dlamini');
      await holdClock(page);
      await press(page, 'health-save');
      await run(page, 600);
    },
  }),
  health({
    name: 'health-save-failed',
    hooks: failing('save_health_form_v2', 'save_health_form'),
    act: async (page) => {
      await answerAll(page);
      await fill(page, 'health-sign', 'Sipho Ndlovu');
      await press(page, 'health-save');
      await expect(page, 'health-error');
    },
  }),
  // The question before removing, and the removal refused.
  health({
    name: 'health-remove-asked',
    as: lerato,
    act: async (page, s) => {
      await press(page, 'health-remove');
      await dialogShown(page, s, 'before removing the health form');
    },
  }),
  // The form can't be loaded; the database has no health form yet.
  health({ name: 'health-failed', hooks: failing('health_questions') }),
  health({ name: 'health-missing', hooks: missing('health_questions') }),
  // No trainer: who sees it.
  health({ name: 'health-no-trainer', as: kagiso, act: (page) => answerAll(page, ['joints']) }),

  // ---------- Progress ----------

  // A year of weights, measurements on four days, photos and check-ins with replies; in pounds and inches; nothing
  // yet; part of it not loaded.
  progress({ name: 'progress-full' }),
  // The replies in the check-in card, from a trainer with no name and from one whose name is in Arabic.
  progress({ name: 'progress-reply-nameless', hooks: replyNameless }),
  progress({ name: 'progress-reply-arabic', hooks: replyArabicName }),
  progress({ name: 'progress-pounds', storage: poundsAndInches }),
  progress({ name: 'progress-empty', as: kagiso }),
  progress({ name: 'progress-failed', hooks: refused('body_measurements', 'GET') }),
  // The weight chart over a year, and the hips' chart (never measured since the first day).
  progress({ name: 'progress-year', act: (page) => segment(page, 0, 2) }),
  progress({ name: 'progress-hips', act: (page) => press(page, 'measure-chip-hips_cm', 'Hips', 'last') }),
  // Log weight: today's weight already logged ("This replaces"); a weight out of range.
  progress({ name: 'progress-weight', act: (page) => press(page, 'log-weight') }),
  progress({
    name: 'progress-weight-bad',
    act: async (page) => {
      await press(page, 'log-weight');
      await fillNth(page, 0, '5', sheet(page));
      await page.keyboard.press('Enter');
    },
  }),
  progress({ name: 'progress-weight-remove-asked', act: async (page, s) => {
    await press(page, 'weight-remove-0', { css: '[aria-label^="Remove the weight"]' });
    await dialogShown(page, s, 'before removing a weight');
  } }),
  progress({
    name: 'progress-weight-remove-failed',
    hooks: refused('body_weights', 'DELETE'),
    act: async (page) => {
      await page.evaluate(() => {
        window.confirm = () => true;
      });
      await press(page, 'weight-remove-0', { css: '[aria-label^="Remove the weight"]' });
    },
  }),
  // Add measurements: today's replaced; a measurement out of range; nothing filled in.
  progress({ name: 'progress-measure', act: (page) => press(page, 'add-measurements') }),
  progress({
    name: 'progress-measure-bad',
    act: async (page) => {
      await press(page, 'add-measurements');
      await fillNth(page, 0, '5', sheet(page));
      await sheetButton(page, -1);
    },
  }),
  progress({
    name: 'progress-measure-empty',
    as: kagiso,
    act: async (page) => {
      await press(page, 'add-measurements');
      await press(page, 'measure-save', 'Save');
    },
  }),

  // ---------- The weekly check-in ----------

  // Sipho's sent check-in (two trainers, replies from both); updated.
  checkIn({ name: 'progress-check-in-full' }),
  // The same replies from a trainer with no name, and from one whose name is in Arabic: the line under it ("name · day")
  // still reads in the app's direction (FX-a's report 5.8).
  checkIn({ name: 'progress-check-in-reply-nameless', hooks: replyNameless }),
  checkIn({ name: 'progress-check-in-reply-arabic', hooks: replyArabicName }),
  checkIn({
    name: 'progress-check-in-updated',
    act: async (page) => {
      await press(page, 'send-check-in');
      await expect(page, 'check-in-sent', /^Check-in (sent|updated)\.$/);
    },
  }),
  // Lerato's new week (one trainer): unanswered, a weight out of range, sent.
  checkIn({ name: 'progress-check-in-new', as: lerato }),
  checkIn({ name: 'progress-check-in-unanswered', as: lerato, act: (page) => press(page, 'send-check-in') }),
  checkIn({
    name: 'progress-check-in-bad-weight',
    as: lerato,
    act: async (page) => {
      await answerCheckIn(page);
      await fillNth(page, 2, '500');
      await press(page, 'send-check-in');
    },
  }),
  checkIn({
    name: 'progress-check-in-sent',
    as: lerato,
    act: async (page) => {
      await answerCheckIn(page);
      await press(page, 'send-check-in');
      await expect(page, 'check-in-sent', /^Check-in (sent|updated)\.$/);
    },
  }),
  // No trainer; the check-ins can't be loaded.
  checkIn({ name: 'progress-check-in-no-trainer', as: kagiso }),
  checkIn({ name: 'progress-check-in-failed', hooks: failing('my_check_ins') }),

  // ---------- The progress photos ----------

  // Today's front and side, compare, the earlier days and "Show older"; the page after it; another pose.
  photos({ name: 'progress-photos-full' }),
  photos({ name: 'progress-photos-older', act: (page) => press(page, 'photos-older', 'Show older') }),
  photos({ name: 'progress-photos-side', act: (page) => segment(page, 0, 1) }),
  // Nothing yet: the compare card's words.
  photos({ name: 'progress-photos-empty', as: kagiso }),
  // The sheet for today's back photo.
  photos({ name: 'progress-photos-sheet', act: (page) => press(page, 'photo-slot-back') }),
  // A photo full screen, its question before deleting; the link not made (no signal).
  photos({ name: 'progress-photos-viewer', act: (page) => press(page, 'photo-slot-front') }),
  photos({
    name: 'progress-photos-delete-asked',
    act: async (page, s) => {
      await press(page, 'photo-slot-front');
      await press(page, 'photo-delete', 'Delete');
      await dialogShown(page, s, 'before deleting a photo');
    },
  }),
  photos({ name: 'progress-photos-no-link', hooks: photoLinksFail, act: (page) => press(page, 'photo-slot-front') }),
  // The photos can't be loaded; the first photos can't be loaded.
  photos({ name: 'progress-photos-failed', hooks: refused('progress_photos', 'GET') }),
  photos({ name: 'progress-photos-first-failed', hooks: firstPhotosFail }),
];
