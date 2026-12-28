// Food, the health form and progress in Voltrix (PLAN K4, areas 7 and 12 of client-texts.md; the habits states are
// e2e/fixtures/client-habits.mjs): the food diary with its plans, Search, the barcode page and Enter it yourself, the
// health form, Progress with its sheets, the weekly check-in and the progress photos. Rows the base fixtures do not
// have, on the fixtures' clock (Monday 16 November 2026, 09:00 in Johannesburg):
//
// - Sipho's food today: breakfast with a brand and without, lunch in grams with a brand and a product Open Food Facts
//   had no name for (stored as the English "Unnamed product"), snacks in servings; yesterday's dinner. Johan's plan
//   for him, with a meal saved under its default name ("Meal 2") and one named, beside Thandi's (base: targets and a
//   note). His own foods (one with a barcode) for Search and the barcode page.
// - Sipho's progress over a year: weights (one today), measurements on four days, photos of every pose on many days
//   (more than one page of 30, so "Show older" shows), and three check-ins, two with Thandi's and Johan's replies.
// - Lerato (Thandi only): a signed health form with a yes, a check-in to send, one trainer's words.
// - Kagiso (no trainer): nothing logged anywhere.
//
// No change to the base fixtures' rows. save_health_form_v2 (20261203100000_release_c_language.sql) is defined here
// as the migration defines it, with its calls in `contract` for e2e/tools/contract.mjs. Ids start with `c1a7`
// (fixtures/ids.mjs). The steps never throw: an element that does not show is reported on the page's console, so the
// sweep's console check fails that state with the reason, and the same states open on a build from before K4
// (english --base), which has the English words a step falls back to where it has no test id yet.
import { RestError } from '../fake/postgrest.mjs';
import { unreachable } from '../lib/hooks.mjs';
import { ids } from './base.mjs';
import { rpc as baseRpc } from './base/functions.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'client-food';
const id = (n) => fixtureId('c1a7', n);

const at = (day, time) => new Date(`${day}T${time}:00+02:00`).toISOString();
const TODAY = '2026-11-16';
const day = (n) => {
  const d = new Date(Date.UTC(2026, 10, 16 + n));
  return d.toISOString().slice(0, 10);
};

export const foodIds = {
  johanPlan: id(0x101),
  checkInOld: id(0x201),
  checkInOlder: id(0x202),
  checkInLerato: id(0x203),
  myBarcode: '6009876500017',
  unknownBarcode: '6001234500002',
  noCaloriesBarcode: '6001234500019',
};
const f = foodIds;

// ---------- Food ----------

const food = (n, user_id, d, meal, fields, time) => ({
  id: id(0x300 + n),
  user_id,
  day: d,
  meal,
  barcode: null,
  brand: null,
  created_at: at(d, time),
  ...fields,
});

const diary = [
  food(1, ids.sipho, TODAY, 'breakfast', { name: 'Milk', brand: 'Clover', amount: 250, unit: 'ml', kcal: 160, protein: 8.3, carbs: 12, fat: 8.8 }, '07:10'),
  food(2, ids.sipho, TODAY, 'lunch', { name: 'Chicken breast', brand: 'Farm Fresh', amount: 150, unit: 'g', kcal: 247.5, protein: 46.5, carbs: 0, fat: 5.4 }, '08:30'),
  // Open Food Facts had no name for it: stored as the English placeholder (lib/food.ts parseProduct).
  food(3, ids.sipho, TODAY, 'lunch', { name: 'Unnamed product', brand: 'Bokomo', barcode: '6001052000015', amount: 40.5, unit: 'g', kcal: 152, protein: 4.9, carbs: 25.6, fat: 2.6 }, '08:31'),
  food(4, ids.sipho, TODAY, 'snacks', { name: 'Buttermilk rusks', amount: 1, unit: 'serving', kcal: 130, protein: 2.5, carbs: 20, fat: 4.8 }, '08:45'),
  food(5, ids.sipho, TODAY, 'snacks', { name: 'Biltong', brand: 'Karoo Meats', amount: 2.5, unit: 'serving', kcal: 312.5, protein: 55, carbs: 2.5, fat: 9 }, '08:50'),
  // Yesterday's dinner.
  food(6, ids.sipho, day(-1), 'dinner', { name: 'Pap and chakalaka', amount: 350, unit: 'g', kcal: 420, protein: 11, carbs: 80, fat: 6 }, '19:00'),
  // Lerato: one food today.
  food(7, ids.lerato, TODAY, 'breakfast', { name: 'Greek yoghurt', amount: 175, unit: 'g', kcal: 166, protein: 15.8, carbs: 6.8, fat: 8.6 }, '07:15'),
];

const customFoods = [
  { id: id(0x401), user_id: ids.sipho, barcode: f.myBarcode, name: 'Protein bar', brand: 'Gym Fuel', per: 'serving', kcal: 210, protein: 20, carbs: 22, fat: 6, serving_size: 60, liquid: false },
  { id: id(0x402), user_id: ids.sipho, barcode: null, name: 'Oat porridge', brand: null, per: '100g', kcal: 372, protein: 13, carbs: 60, fat: 7, serving_size: 40, liquid: false },
];

// Johan's plan for Sipho (base: Thandi's, with targets and a note but no meals): only protein and calories, a meal left
// unnamed (saved as "Meal 2") and one named, no note.
const plans = [
  {
    id: f.johanPlan,
    trainer_id: ids.johan,
    client_id: ids.linkSiphoJohan,
    kcal: 2300,
    protein_g: 160,
    carbs_g: null,
    fat_g: null,
    meals: [
      { name: 'Breakfast', food: 'Three eggs, two slices of brown toast' },
      { name: 'Meal 2', food: 'Chicken, rice and vegetables' },
      { name: 'After training', food: 'A protein shake and a banana' },
    ],
    notes: null,
    created_at: at('2026-11-02', '08:00'),
    updated_at: at('2026-11-12', '08:00'),
  },
];

// ---------- Progress ----------

// A weight about every week for a year, the newest today (Sipho's base weights are 2, 9 and 16 November).
const weights = [];
for (let w = 52; w >= 3; w -= 1) {
  weights.push({ user_id: ids.sipho, day: day(-7 * w), weight_kg: Math.round((84 - (52 - w) * 0.11) * 10) / 10 });
}
// About a month ago, so the change "in 30 days" shows (base has 2, 9 and 16 November).
weights.push({ user_id: ids.sipho, day: day(-30), weight_kg: 79.6 });

const measure = (d, fields) => ({ user_id: ids.sipho, day: d, waist_cm: null, hips_cm: null, chest_cm: null, arm_cm: null, thigh_cm: null, ...fields });
const measurements = [
  measure(day(-120), { waist_cm: 92, hips_cm: 99, chest_cm: 97, arm_cm: 34, thigh_cm: 58 }),
  measure(day(-60), { waist_cm: 89.5, hips_cm: 98.5, chest_cm: 97.5, arm_cm: 34.5 }),
  measure(day(-30), { waist_cm: 88, chest_cm: 102 }),
  // Today: the hips not measured; the thigh unchanged since the first.
  measure(TODAY, { waist_cm: 86.5, chest_cm: 98.5, arm_cm: 35, thigh_cm: 58 }),
];

// Photos: today front and side (back still to take), and the three poses every two weeks back to May, more than a page
// of 30. Side has its first photo later than the others.
const POSES = ['front', 'side', 'back'];
const photos = [];
let p = 0;
const photo = (d, pose) => {
  p += 1;
  photos.push({
    id: id(0x500 + p),
    user_id: ids.sipho,
    day: d,
    pose,
    path: `${ids.sipho}/${d}-${pose}-${String(p).padStart(4, '0')}.jpg`,
    width: 810,
    height: 1080,
    created_at: at(d, '07:00'),
    updated_at: at(d, '07:00'),
  });
};
photo(TODAY, 'front');
photo(TODAY, 'side');
for (let w = 1; w <= 14; w += 1) for (const pose of POSES) if (!(pose === 'side' && w > 10)) photo(day(-14 * w), pose);

// Check-ins: last week's is base (2026-11-09); the two before it, with replies from both trainers.
const checkIns = [
  { id: f.checkInOld, user_id: ids.sipho, week_start: '2026-11-02', rating: 3, energy: 2, sleep: 2, stress: 4, wins: 'Three gym sessions', struggles: 'Work deadlines all week', weight_kg: 79.1, created_at: at('2026-11-08', '19:00'), updated_at: at('2026-11-08', '19:00') },
  { id: f.checkInOlder, user_id: ids.sipho, week_start: '2026-10-26', rating: 5, energy: 5, sleep: 4, stress: 1, wins: null, struggles: null, weight_kg: null, created_at: at('2026-11-01', '18:30'), updated_at: at('2026-11-01', '18:30') },
];
const replies = [
  { id: id(0x601), check_in_id: ids.checkIn, trainer_id: ids.thandi, body: 'Great run! Let’s add a longer one on Saturday.', created_at: at('2026-11-15', '21:00'), updated_at: at('2026-11-15', '21:00') },
  { id: id(0x602), check_in_id: f.checkInOld, trainer_id: ids.johan, body: 'Deadlines pass. Keep the sessions short and sleep first.', created_at: at('2026-11-09', '07:30'), updated_at: at('2026-11-09', '07:30') },
  { id: id(0x603), check_in_id: f.checkInOld, trainer_id: ids.thandi, body: 'Well done on the three sessions.', created_at: at('2026-11-09', '08:10'), updated_at: at('2026-11-09', '08:10') },
];

// ---------- Health forms ----------

const answers = (yes = []) =>
  Object.fromEntries(['heart', 'chest_pain', 'dizzy', 'condition', 'medicine', 'joints', 'supervised', 'pregnant'].map((k) => [k, yes.includes(k)]));
const form = (user_id, signed_name, yes, signed_at, more = {}) => ({
  user_id,
  version: 1,
  answers: answers(yes),
  details: null,
  emergency_name: null,
  emergency_phone: null,
  signed_name,
  needs_doctor: yes.length > 0,
  signed_at,
  created_at: signed_at,
  updated_at: signed_at,
  ...more,
});

export const tables = {
  food_diary: diary,
  custom_foods: customFoods,
  nutrition_plans: plans,
  body_weights: weights,
  body_measurements: measurements,
  progress_photos: photos,
  check_ins: [
    ...checkIns,
    { id: f.checkInLerato, user_id: ids.lerato, week_start: '2026-11-02', rating: 4, energy: 3, sleep: 4, stress: 2, wins: 'Slept eight hours most nights', struggles: null, weight_kg: 64.2, created_at: at('2026-11-07', '17:00'), updated_at: at('2026-11-07', '17:00') },
  ],
  check_in_replies: replies,
  health_forms: [
    // Lerato signed on 3 November with a yes and her emergency contact.
    form(ids.lerato, 'Lerato Dlamini', ['joints'], at('2026-11-03', '18:00'), {
      details: 'Old knee injury from netball.',
      emergency_name: 'Thabo Dlamini',
      emergency_phone: '+27 82 555 0144',
    }),
  ],
};

// The progress photos (e2e/fixtures/files): one still for each.
export const storage = Object.fromEntries(photos.map((ph) => [`progress-photos/${ph.path}`, { file: 'story.png' }]));

// ---------- Functions ----------

export const rpc = {
  // save_health_form_v2 (20261203100000_release_c_language.sql): save_health_form, then the language the questions
  // were shown in; a malformed code is refused and nothing is saved. Answers as save_health_form does.
  save_health_form_v2({ p_answers, p_details, p_emergency_name, p_emergency_phone, p_signed_name, p_locale = null } = {}, ctx) {
    if (p_locale !== null && (String(p_locale).length > 16 || !/^[a-z]{2,3}(-[A-Z][a-z]{3})?(-([A-Z]{2}|[0-9]{3}))?$/.test(p_locale))) {
      ctx.refuse('language.invalid', { hint: true });
    }
    const saved = baseRpc.save_health_form({ p_answers, p_details, p_emergency_name, p_emergency_phone, p_signed_name }, ctx);
    const row = ctx.db.rows('health_forms').find((h) => h.user_id === ctx.uid);
    if (row) row.locale = p_locale;
    return { ...saved, locale: p_locale };
  },
};

const ANSWERS = answers();
// The calls the contract check replays against the real function: shown in English, in another language, with no
// language, and with a malformed code (refused).
export const contract = {
  save_health_form_v2: [
    { as: 'kagiso', with: 'client-food', args: () => ({ p_answers: ANSWERS, p_details: '', p_emergency_name: '', p_emergency_phone: '', p_signed_name: 'Kagiso Molefe', p_locale: 'en' }) },
    { as: 'kagiso', with: 'client-food', args: () => ({ p_answers: ANSWERS, p_details: 'Asthma', p_emergency_name: 'Mpho Molefe', p_emergency_phone: '+27 82 555 0123', p_signed_name: 'Kagiso Molefe', p_locale: 'zu' }) },
    { as: 'kagiso', with: 'client-food', args: () => ({ p_answers: ANSWERS, p_details: '', p_emergency_name: '', p_emergency_phone: '', p_signed_name: 'Kagiso Molefe', p_locale: null }) },
    { as: 'kagiso', with: 'client-food', args: () => ({ p_answers: ANSWERS, p_details: '', p_emergency_name: '', p_emergency_phone: '', p_signed_name: 'Kagiso Molefe', p_locale: 'not a code' }) },
  ],
};

// ---------- Hooks ----------

const failure = () => new RestError(500, { code: 'XX000', message: 'internal error', details: null, hint: null });

// A function the database doesn't have yet (an older database): PostgREST answers 404 with PGRST202.
export function missing(...fns) {
  return {
    rpc(fn) {
      if (!fns.includes(fn)) return;
      throw new RestError(404, { code: 'PGRST202', message: `Could not find the function public.${fn} in the schema cache`, details: null, hint: null });
    },
    expectConsole: [/status of 404/],
  };
}

// Requests to a table that the database refuses with an error the app has no words of its own for (a 500).
export function refused(table, method) {
  return {
    table(req) {
      if (req.table === table && req.method === method) throw failure();
    },
    expectConsole: [/status of 500/],
  };
}

// A function that answers with an error the app has no words of its own for (a 500).
export function failing(...fns) {
  return {
    rpc(fn) {
      if (fns.includes(fn)) throw failure();
    },
    expectConsole: [/status of 500/],
  };
}

// Functions whose requests never reach the server (no signal).
export function offline(...fns) {
  return {
    ...unreachable((method, path) => fns.some((fn) => path === `/rest/v1/rpc/${fn}`)),
    expectConsole: [/Failed to load resource: net::ERR_FAILED/],
  };
}

// A table request that works on the first load and fails once a step has called failFromNow(s).
export function failsLater(table, method = 'GET') {
  return {
    table(req) {
      if (req.ctx?.fake?.failLater && req.table === table && req.method === method) throw failure();
    },
    expectConsole: [/status of 500/],
  };
}
export const failFromNow = (s) => {
  s.fake.failLater = true;
};

// The first photo of each pose can't be loaded (the query ordered oldest first), while the page of photos loads.
export const firstPhotosFail = {
  table(req) {
    if (req.table === 'progress_photos' && req.method === 'GET' && /day\.asc/.test(req.params.get('order') ?? '')) throw failure();
  },
  expectConsole: [/status of 500/],
};

// No link to any progress photo can be made (no signal): the pictures don't come, and the viewer says so.
export const photoLinksFail = {
  ...unreachable((method, path) => method === 'POST' && path.startsWith('/storage/v1/object/sign/progress-photos')),
  expectConsole: [/Failed to load resource: net::ERR_FAILED/],
};

// Thandi, who answered Sipho's last two check-ins, under another name (null: none, and no business name either), from the
// app's first read of the check-ins.
const thandiNamed = (full_name) => ({
  rpc(fn, _args, req) {
    if (fn !== 'my_check_ins') return;
    const thandi = req.ctx.db.rows('profiles').find((p) => p.id === ids.thandi);
    Object.assign(thandi, { full_name, business_name: full_name && thandi.business_name });
  },
});
export const replyNameless = thandiNamed(null);
export const replyArabicName = thandiNamed('ليلى حسن');

// ---------- What the phone keeps ----------

// Pounds and inches (lib/settings.tsx STORAGE_KEY): the phone's own settings, as Settings › Units saves them.
export const poundsAndInches = { 'valtrix.settings': JSON.stringify({ units: 'lb', lengths: 'in', v: 2 }) };

// ---------- Steps ----------

async function complain(page, message) {
  await page.evaluate((m) => console.error(m), message);
}

function shows(locator, state = 'visible') {
  return locator.waitFor({ state, timeout: 8000 }).then(
    () => true,
    () => false,
  );
}

// What an element is: its test id, or on a build from before K4 (which gave it none) its English words.
// `english` is the words, a pattern of them, or { css } for a selector; `which` picks the first or the last element that matches.
export function target(page, testId, english = null, which = 'first') {
  let loc = page.locator(`[data-testid="${testId}"]`);
  if (english instanceof RegExp) loc = loc.or(page.getByText(english));
  else if (english?.css) loc = loc.or(page.locator(english.css));
  else if (english) loc = loc.or(page.locator(`[aria-label="${english}"]`)).or(page.getByText(english, { exact: true }));
  loc = loc.filter({ visible: true });
  return which === 'last' ? loc.last() : loc.first();
}

export async function press(page, testId, english = null, which = 'first') {
  const el = target(page, testId, english, which);
  if (await shows(el)) await el.click();
  else await complain(page, `food: no ${testId} to press`);
}

export async function fill(page, testId, text, english = null) {
  const el = target(page, testId, english);
  if (await shows(el)) await el.fill(text);
  else await complain(page, `food: no ${testId} to type in`);
}

// A field by its place among the text fields of the page or the open sheet (the n-th, from 0), on every build.
export async function fillNth(page, n, text, scope = null) {
  const el = (scope ?? page).locator('input, textarea').filter({ visible: true }).nth(n);
  if (await shows(el)) await el.fill(text);
  else await complain(page, `food: no field ${n} to type in`);
}

// A row found by a fixture's own words (a food's name, a person's name), which stay the same in every locale.
export async function pressText(page, text) {
  const el = page.getByText(text, { exact: true }).filter({ visible: true }).first();
  if (await shows(el)) await el.click();
  else await complain(page, `food: no "${text}" to press`);
}

// A button that holds a fixture's own words among others (a product row with its brand).
export async function pressButtonWith(page, text) {
  const el = page.getByRole('button').filter({ hasText: text }).filter({ visible: true }).first();
  if (await shows(el)) await el.click();
  else await complain(page, `food: no button with "${text}" to press`);
}

// The open sheet (components/sheet.tsx draws a modal dialog).
export const sheet = (page) => page.locator('[role="dialog"][aria-modal="true"]').last();

// The n-th button of the open sheet (from 0).
export async function sheetButton(page, n) {
  const el = sheet(page).locator('[role="button"]').filter({ visible: true }).nth(n);
  if (await shows(el)) await el.click();
  else await complain(page, `food: no button ${n} in the sheet`);
}

export async function expect(page, testId, english = null) {
  if (!(await shows(target(page, testId, english)))) await complain(page, `food: ${testId} is not shown`);
}

// A dialog the app raised (window.confirm on the web; the harness answers No and records it).
export async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `food: no dialog ${what}`);
}

// The page's clock held just before the sweep records the screen (lib/harness.mjs records 20 s after the fixtures'
// clock), so a toast raised now is still showing when the screen is recorded.
const RECORDED = Date.parse('2026-11-16T07:00:00.000Z') + 20000;
export async function holdClock(page) {
  const atMs = RECORDED - 2000;
  const now = await page.evaluate(() => Date.now());
  if (now >= atMs) return complain(page, `food: the page's clock is ${now - atMs} ms past the moment a toast is raised`);
  await page.clock.pauseAt(new Date(atMs));
}
export const run = (page, ms = 400) => page.clock.runFor(ms);

// Open Food Facts, answered on the page itself (nothing leaves the machine): a search gives `hits`; a product page
// gives `product` (null: not found). `fail` makes every request answer 503 (the service busy).
export async function foodFacts(page, { hits = [], product = null, fail = false } = {}) {
  await page.evaluate(
    ({ found, one, broken }) => {
      const real = window.fetch.bind(window);
      window.fetch = (input, init) => {
        const url = String(typeof input === 'string' ? input : input?.url);
        if (!url.includes('openfoodfacts.org')) return real(input, init);
        const json = (body, status = 200) =>
          Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
        if (broken) return json({ error: 'busy' }, 503);
        if (url.includes('/api/v2/product/')) {
          return one ? json({ status: 1, code: one.code, product: one }) : json({ status: 0, status_verbose: 'product not found' }, 404);
        }
        if (url.includes('search.openfoodfacts.org')) return json({ hits: found, count: found.length, page: 1 });
        return json({ products: found, count: found.length });
      };
    },
    { found: hits, one: product, broken: fail },
  );
}

// Products as Open Food Facts answers them (lib/food.ts parseProduct): one from South Africa first, one with energy only
// in kJ, one with no name and no nutrition (opening it goes to Enter it yourself).
export const FOUND = [
  {
    code: '6001052001234',
    product_name: 'Rolled oats',
    brands: 'Jungle',
    countries: 'en:south-africa',
    nutriments: { 'energy-kcal_100g': 375, proteins_100g: 13, carbohydrates_100g: 63.3, fat_100g: 7 },
    serving_size: '40 g',
    serving_quantity: 40,
  },
  {
    code: '5000159459228',
    product_name: 'Oat biscuits',
    brands: 'Hobnobs',
    countries: 'en:united-kingdom',
    nutriments: { 'energy-kj_100g': 2010, proteins_100g: 6.9, carbohydrates_100g: 62.1, fat_100g: 21.5 },
  },
  { code: '6001052009995', brands: 'Bokomo', countries: 'en:south-africa', nutriments: {} },
];
export const UNNAMED = FOUND[2];
// A product the barcode page finds with no calories listed.
export const NO_CALORIES = { code: f.noCaloriesBarcode, product_name: 'Rooibos tea bags', brands: 'Freshpak', nutriments: {} };

// Types in the barcode field of the type-a-barcode page (a computer has no camera) and looks it up with Enter.
export async function typeBarcode(page, digits) {
  const field = page.locator('input').first();
  if (!(await shows(field))) return complain(page, 'food: no barcode field');
  await field.fill(digits);
  await field.press('Enter');
}
