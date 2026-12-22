// The start and Home states of Voltrix (PLAN K1, client areas 1 and 2): the people Home needs beyond the base
// fixtures' Sipho (two trainers), Lerato (one trainer, a pack) and Kagiso (no trainer yet), with the rows that put
// each card on screen. On the fixtures' clock (Monday 16 November 2026, 09:00 in Johannesburg):
//
// - Nandi: no trainer, a long email address (Home's email row), and Johan's no to her request to train;
// - Bheki: invited by Thandi with his email (the invite card);
// - Zola: asked Thandi to train her, waiting for the answer (Request sent, Withdraw);
// - Amara: trains with Thandi, nothing booked (Book a time), Thandi's no to a time she asked for, four workouts today
//   (See all), a food plan she is past (kcal over);
// - Tumi: trains with Johan, who books her sessions and just accepted her request to train;
// - Refilwe: trains with Thandi: a session on Thursday (Next session, not soon), two times waiting for Thandi's answer
//   (Waiting for Thandi), Thandi's yes to another, a pack, and a workout on Thursdays only (Rest day today);
// - Lwazi: trains with Thandi and, paused, with Johan: times waiting for both (Waiting for an answer);
// - Sizakele: no name on her account, and a trainer with no name on his (the no-name sentences);
// - Mbali: signed up, email never confirmed (signing in);
// - Lerato (the base's) gets Thandi's reply to last week's check-in (New reply), with none yet this week.
//
// Ids start with `c1a1` (fixtures/ids.mjs). No RPC handlers: the base fixtures answer every function these screens call.
// A state that needs another answer gives it in a hook below.
//
// The steps find what they press by the test id the app gives it, or, on a build from before this package gave it
// one, by its English words or by what the field is (its type or autocomplete): the English diff opens these states on
// that build too. A step never throws: an element that never shows is reported on the page's console, so the sweep's
// console check fails that state with the reason.
import { CLOCK, Refusal } from '../fake/server.mjs';
import { unreachable } from '../lib/hooks.mjs';
import { ids } from './base.mjs';
import { TERMS } from './base/functions.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'client-start';
const id = (n) => fixtureId('c1a1', n);

export const startIds = {
  nandi: id(0x01),
  bheki: id(0x02),
  zola: id(0x03),
  amara: id(0x04),
  tumi: id(0x05),
  refilwe: id(0x06),
  lwazi: id(0x07),
  sizakele: id(0x08),
  // A trainer with no name and no business name.
  anon: id(0x09),
  // Signed up, email never confirmed.
  mbali: id(0x0a),
  // Clients rows (a trainer's link to the person, and the chat's id).
  bhekiInvite: id(0x101),
  amaraThandi: id(0x102),
  tumiJohan: id(0x103),
  refilweThandi: id(0x104),
  lwaziThandi: id(0x105),
  lwaziJohan: id(0x106),
  sizakeleAnon: id(0x107),
  zolaAsk: id(0x201),
  nandiAsk: id(0x202),
  tumiAsk: id(0x203),
  refilweSession: id(0x301),
  refilwePack: id(0x302),
  refilweWaitA: id(0x311),
  refilweWaitB: id(0x312),
  refilweApproved: id(0x313),
  lwaziWaitThandi: id(0x314),
  lwaziWaitJohan: id(0x315),
  amaraDeclined: id(0x316),
  newsNandi: id(0x401),
  newsAmara: id(0x402),
  newsTumi: id(0x403),
  newsRefilwe: id(0x404),
  amaraPlan: id(0x501),
  amaraDiary: id(0x502),
  leratoCheckIn: id(0x601),
  reply: id(0x602),
};

export const startPeople = {
  nandi: 'nandi.mahlangu-vanderwesthuizen@example.co.za',
  bheki: 'bheki@example.com',
  zola: 'zola@example.com',
  amara: 'amara@example.com',
  tumi: 'tumi@example.com',
  refilwe: 'refilwe@example.com',
  lwazi: 'lwazi@example.com',
  sizakele: 'sizakele@example.com',
  anon: 'coach.anon@example.com',
  mbali: 'mbali@example.com',
};

const at = (day, time) => new Date(`2026-11-${String(day).padStart(2, '0')}T${time}:00+02:00`).toISOString();

const user = (key, fullName, role = 'client', more = {}) => ({
  id: startIds[key],
  email: startPeople[key],
  raw_user_meta_data: fullName ? { full_name: fullName, role } : { role },
  created_at: '2026-11-01T08:00:00.000Z',
  ...more,
});

const client = (key, fullName) => ({
  id: startIds[key],
  role: 'client',
  full_name: fullName,
  created_at: '2026-11-01T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  preferences: {},
  terms_version: TERMS,
  terms_accepted_at: '2026-11-01T08:00:00.000Z',
});

const link = (key, person, trainer, first, last, fields = {}) => ({
  id: startIds[key],
  trainer_id: trainer,
  status: 'active',
  first_name: first,
  last_name: last,
  email: startPeople[person],
  created_at: '2026-11-02T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  invited_at: '2026-11-02T08:00:00.000Z',
  invite_status: 'joined',
  invite_answered_at: '2026-11-03T08:00:00.000Z',
  self_booking: true,
  user_id: startIds[person],
  last_user_id: startIds[person],
  ...fields,
});

const waiting = (key, person, trainer, link, startsAt, createdAt, status = 'pending') => ({
  id: startIds[key],
  user_id: startIds[person],
  trainer_id: trainer,
  client_id: startIds[link],
  starts_at: startsAt,
  duration_minutes: 60,
  note: null,
  status,
  created_at: createdAt,
  answered_at: status === 'pending' ? null : createdAt,
});

const news = (key, person, kind, clientId, createdAt, payload) => ({
  id: startIds[key],
  person_id: startIds[person],
  kind,
  client_id: clientId,
  payload,
  created_at: createdAt,
  seen_at: null,
});

const planItem = (n, link, workout, weekdays) => ({
  id: id(0x700 + n),
  trainer_id: ids.thandi,
  client_id: startIds[link],
  workout_id: workout,
  position: n,
  weekdays,
  starts_on: '2026-11-09',
  ends_on: '2026-12-06',
  assignment_id: null,
});

export const tables = {
  'auth.users': [
    user('nandi', 'Nandi Mahlangu'),
    user('bheki', 'Bheki Zulu'),
    user('zola', 'Zola Ndaba'),
    user('amara', 'Amara Okafor'),
    user('tumi', 'Tumi Mokoena'),
    user('refilwe', 'Refilwe Molefe'),
    user('lwazi', 'Lwazi Khoza'),
    user('sizakele', null),
    user('anon', null, 'trainer'),
    user('mbali', 'Mbali Nkosi', 'client', { email_confirmed_at: null }),
  ],
  profiles: [
    client('nandi', 'Nandi Mahlangu'),
    client('bheki', 'Bheki Zulu'),
    client('zola', 'Zola Ndaba'),
    client('amara', 'Amara Okafor'),
    client('tumi', 'Tumi Mokoena'),
    client('refilwe', 'Refilwe Molefe'),
    client('lwazi', 'Lwazi Khoza'),
    client('sizakele', null),
    client('mbali', 'Mbali Nkosi'),
    {
      id: startIds.anon,
      role: 'trainer',
      full_name: null,
      business_name: null,
      created_at: '2026-10-20T08:00:00.000Z',
      updated_at: '2026-11-10T08:00:00.000Z',
      trial_ends_at: '2026-11-03T08:00:00.000Z',
      subscription_status: 'active',
      subscription_expires_at: '2026-12-20T08:00:00.000Z',
      preferences: {},
      country: 'ZA',
      currency: 'ZAR',
      session_price_cents: 40000,
      time_zone: 'Africa/Johannesburg',
      terms_version: TERMS,
      terms_accepted_at: '2026-10-20T08:00:00.000Z',
    },
  ],
  clients: [
    // Thandi invited Bheki with his email; he hasn't answered.
    link('bhekiInvite', 'bheki', ids.thandi, 'Bheki', 'Zulu', {
      invite_status: 'waiting',
      invite_answered_at: null,
      user_id: null,
      last_user_id: null,
      invited_at: '2026-11-15T17:00:00.000Z',
    }),
    link('amaraThandi', 'amara', ids.thandi, 'Amara', 'Okafor'),
    link('tumiJohan', 'tumi', ids.johan, 'Tumi', 'Mokoena', { self_booking: false }),
    link('refilweThandi', 'refilwe', ids.thandi, 'Refilwe', 'Molefe'),
    link('lwaziThandi', 'lwazi', ids.thandi, 'Lwazi', 'Khoza'),
    link('lwaziJohan', 'lwazi', ids.johan, 'Lwazi', 'Khoza', { status: 'paused' }),
    link('sizakeleAnon', 'sizakele', startIds.anon, 'Sizakele', 'Dube'),
  ],
  training_requests: [
    { id: startIds.zolaAsk, user_id: startIds.zola, trainer_id: ids.thandi, note: 'I want to run my first 10 km.', status: 'pending', created_at: at(15, '18:00'), answered_at: null },
    { id: startIds.nandiAsk, user_id: startIds.nandi, trainer_id: ids.johan, note: null, status: 'declined', created_at: at(14, '10:00'), answered_at: at(16, '08:30') },
    { id: startIds.tumiAsk, user_id: startIds.tumi, trainer_id: ids.johan, note: null, status: 'accepted', created_at: at(13, '10:00'), answered_at: at(16, '08:40') },
  ],
  sessions: [
    {
      id: startIds.refilweSession,
      trainer_id: ids.thandi,
      client_id: startIds.refilweThandi,
      starts_at: at(19, '08:00'),
      duration_minutes: 60,
      location: 'Thandi Fitness studio',
      status: 'scheduled',
      price_cents: 45000,
      currency: 'ZAR',
      booked_by: startIds.refilwe,
      pack_id: startIds.refilwePack,
    },
  ],
  session_packs: [
    {
      id: startIds.refilwePack,
      trainer_id: ids.thandi,
      client_id: startIds.refilweThandi,
      sessions_total: 2,
      price_cents: 90000,
      currency: 'ZAR',
      sold_on: '2026-11-10',
      expires_on: '2027-01-31',
      paid_on: '2026-11-10',
      paid_method: 'card',
    },
  ],
  booking_requests: [
    waiting('refilweWaitA', 'refilwe', ids.thandi, 'refilweThandi', at(17, '10:00'), at(16, '07:00')),
    waiting('refilweWaitB', 'refilwe', ids.thandi, 'refilweThandi', at(18, '08:00'), at(13, '19:30')),
    waiting('refilweApproved', 'refilwe', ids.thandi, 'refilweThandi', at(19, '08:00'), at(15, '09:00'), 'approved'),
    waiting('lwaziWaitThandi', 'lwazi', ids.thandi, 'lwaziThandi', at(17, '07:00'), at(16, '08:15')),
    waiting('lwaziWaitJohan', 'lwazi', ids.johan, 'lwaziJohan', at(18, '17:00'), at(15, '12:00')),
    waiting('amaraDeclined', 'amara', ids.thandi, 'amaraThandi', at(17, '10:00'), at(15, '20:00'), 'declined'),
  ],
  news: [
    news('newsNandi', 'nandi', 'training_answered', null, at(16, '08:30'), {
      request_id: startIds.nandiAsk,
      accepted: false,
      trainer_id: ids.johan,
      trainer_name: 'Johan',
    }),
    news('newsAmara', 'amara', 'booking_answered', startIds.amaraThandi, at(16, '08:20'), {
      request_id: startIds.amaraDeclined,
      approved: false,
      starts_at: at(17, '10:00'),
      minutes: 60,
      trainer_id: ids.thandi,
      trainer_name: 'Thandi',
      session_id: null,
    }),
    news('newsTumi', 'tumi', 'training_answered', startIds.tumiJohan, at(16, '08:40'), {
      request_id: startIds.tumiAsk,
      accepted: true,
      trainer_id: ids.johan,
      trainer_name: 'Johan',
    }),
    news('newsRefilwe', 'refilwe', 'booking_answered', startIds.refilweThandi, at(15, '09:30'), {
      request_id: startIds.refilweApproved,
      approved: true,
      starts_at: at(19, '08:00'),
      minutes: 60,
      trainer_id: ids.thandi,
      trainer_name: 'Thandi',
      session_id: startIds.refilweSession,
    }),
  ],
  plan_items: [
    // Amara: four workouts on Mondays, one done today.
    planItem(1, 'amaraThandi', ids.workoutA, [1]),
    planItem(2, 'amaraThandi', ids.workoutB, [1]),
    planItem(3, 'amaraThandi', ids.workoutA, [1]),
    planItem(4, 'amaraThandi', ids.workoutB, [1]),
    // Refilwe: Thursdays only, so today is a rest day.
    planItem(5, 'refilweThandi', ids.workoutB, [4]),
  ],
  plan_completions: [{ plan_item_id: id(0x701), done_on: '2026-11-16', user_id: startIds.amara, created_at: at(16, '07:30') }],
  nutrition_plans: [
    { id: startIds.amaraPlan, trainer_id: ids.thandi, client_id: startIds.amaraThandi, kcal: 1800, protein_g: 120, carbs_g: 190, fat_g: 60, meals: {}, notes: null },
  ],
  food_diary: [
    { id: startIds.amaraDiary, user_id: startIds.amara, day: '2026-11-16', meal: 'breakfast', name: 'Full English breakfast', amount: 1, unit: 'serving', kcal: 2100, protein: 60, carbs: 150, fat: 120 },
  ],
  habit_targets: [{ user_id: startIds.amara, water_ml: 2000, steps: 10000, sleep_minutes: 450 }],
  habit_days: [{ user_id: startIds.amara, day: '2026-11-16', water_ml: 750, steps: 1234, sleep_minutes: 405 }],
  // Lerato checked in last week (not yet this week), and Thandi answered yesterday evening.
  check_ins: [
    { id: startIds.leratoCheckIn, user_id: ids.lerato, week_start: '2026-11-09', rating: 3, energy: 3, sleep: 4, stress: 3, wins: 'Squats without knee pain', struggles: null, weight_kg: null, created_at: at(14, '19:00'), updated_at: at(14, '19:00') },
  ],
  check_in_replies: [
    { id: startIds.reply, check_in_id: startIds.leratoCheckIn, trainer_id: ids.thandi, body: 'Great week. Keep the long run on Saturdays.', created_at: at(15, '21:00'), updated_at: at(15, '21:00') },
  ],
};

// ---------- What the phone kept ----------

// The settings kept on the phone (lib/settings.tsx), with pounds and ounces.
export const inPounds = {
  'valtrix.settings': JSON.stringify({ appearance: 'light', accent: 'orange', units: 'lb', lengths: 'in', reminder: 60, biometric: false }),
};

// A workout kept on the phone (lib/active-workout.ts): Full body A, `done` of its six sets ticked, started at `day`
// 07:30; `finished` when Save was tapped and the save didn't go through.
export function workoutOnPhone(userId, { day = '2026-11-16', done = 2, finished = false } = {}) {
  const started = new Date(`${day}T07:30:00+02:00`).getTime();
  const sets = (key, n, weight, reps) =>
    Array.from({ length: n }, (_, i) => ({ key: `${key}-${i}`, weight, kg: weight ? Number(weight) : null, reps, done: false, doneAt: null }));
  const exercises = [
    { key: 'squat', name: 'Goblet squat', sets: sets('squat', 3, '12', '10'), weight: '12', reps: '10' },
    { key: 'push', name: 'Push-up', sets: sets('push', 3, '', '12'), weight: null, reps: '12' },
  ].map((e) => ({
    key: e.key,
    name: e.name,
    target: { sets: 3, reps: e.reps, weight: e.weight, weightUnit: 'kg', restSeconds: 90, notes: null, instructions: null, videoPath: null },
    restSeconds: 90,
    last: null,
    best: null,
    sets: e.sets,
  }));
  let ticked = 0;
  for (const e of exercises) {
    for (const s of e.sets) {
      if (ticked < done) {
        s.done = true;
        s.doneAt = started + (ticked + 1) * 120000;
        ticked += 1;
      }
    }
  }
  return {
    [`voltrix.activeWorkout.${userId}`]: JSON.stringify({
      v: 1,
      id: id(0x801),
      userId,
      planItemId: ids.planItemA,
      name: 'Full body A',
      trainerName: 'Thandi Mokoena',
      planNote: null,
      day,
      startedAt: started,
      unit: 'kg',
      exercises,
      restEndsAt: null,
      restTotal: null,
      lastTickAt: started + done * 120000,
      note: '',
      touched: true,
      finishedAt: finished ? started + 40 * 60000 : null,
    }),
  };
}

// ---------- The server answering otherwise ----------

const FAILED = /Failed to load resource: net::ERR_FAILED/;

// Function calls that never reach the server (no signal).
export const failedCalls = (...fns) => ({
  ...unreachable((method, path) => method === 'POST' && fns.some((fn) => path === `/rest/v1/rpc/${fn}`)),
  expectConsole: [FAILED],
});

// A function answering `value` for this state.
export const answering = (fn, value) => ({
  rpc(f) {
    if (f === fn) throw new Refusal(200, value);
  },
});

// ---------- Steps ----------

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
// (a build from before the test id). Only what is on screen counts.
function target(page, testId, english) {
  let loc = page.locator(`[data-testid="${testId}"]`);
  if (english) {
    loc = loc
      .or(page.locator(`[aria-label="${english}"]`))
      .or(page.getByText(english, { exact: true }))
      .or(page.getByText(marked(english)));
  }
  return loc.filter({ visible: true }).first();
}

// The English as a whole text with bidi marks allowed anywhere in it: a message isolates its arguments (an email in
// LRI and PDI), which the base's text built in code did not.
function marked(english) {
  const marks = '[\u200e\u200f\u2066-\u2069]*';
  return new RegExp(`^${marks}${[...english].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join(marks)}${marks}$`);
}

export async function press(page, testId, english = null) {
  const el = target(page, testId, english);
  if (await shows(el)) await el.click();
  else await complain(page, `start: no ${testId} to press`);
}

export async function expectShown(page, testId, english = null) {
  if (!(await shows(target(page, testId, english)))) await complain(page, `start: ${testId} never showed`);
}

// A field found by a CSS selector that says what it is on both builds (its type or autocomplete), typed into.
export async function typeInto(page, selector, text, what = selector) {
  const el = page.locator(selector).filter({ visible: true }).first();
  if (await shows(el)) await el.fill(text);
  else await complain(page, `start: no ${what} to type in`);
}

// The Enter key in a field: the form's own submit (onSubmitEditing).
export async function submitFrom(page, selector, what = selector) {
  const el = page.locator(selector).filter({ visible: true }).first();
  if (await shows(el)) await el.press('Enter');
  else await complain(page, `start: no ${what} to submit from`);
}

export const EMAIL = 'input[type="email"]';
export const PASSWORD = 'input[type="password"]';

// Sign in with these details.
export async function signIn(page, email, password = 'password') {
  await typeInto(page, EMAIL, email, 'email field');
  await typeInto(page, PASSWORD, password, 'password field');
  await submitFrom(page, PASSWORD, 'password field');
}

// Sign up's Terms ticked (the Health notice's box opens the Notice, and closing it ticks the box), as far as the form.
export async function tickTerms(page) {
  if (!(await shows(page.locator('[data-testid="terms-gate"]').first()))) return complain(page, 'start: no Terms to tick');
  const others = page.locator('[data-testid^="terms-check-"]:not([data-testid="terms-check-health"])');
  const count = await others.count();
  for (let i = 0; i < count; i++) await others.nth(i).click();
  await page.locator('[data-testid="terms-check-health"]').first().click();
  const reader = page.locator('[data-testid="legal-reader"]').first();
  if (await shows(reader)) {
    await page.locator('[data-testid="legal-reader-close"]').first().click();
    await shows(reader, 'hidden');
  } else await complain(page, 'start: the Health notice did not open');
  await page.locator('[data-testid="terms-accept"]').first().click();
  if (!(await shows(page.locator('input[autocomplete="name"]').first()))) await complain(page, 'start: no sign-up form after the Terms');
}

// The sign-up form filled with these details and sent (the Terms ticked first, unless `ticked`).
export async function signUp(page, { name = 'Nomsa Dube', email = 'nomsa.dube@example.com', password = 'long enough', ticked = false } = {}) {
  if (!ticked) await tickTerms(page);
  if (name !== null) await typeInto(page, 'input[autocomplete="name"]', name, 'name field');
  if (email !== null) await typeInto(page, EMAIL, email, 'email field');
  if (password !== null) await typeInto(page, PASSWORD, password, 'password field');
  await submitFrom(page, PASSWORD, 'password field');
}

// The page's clock moved on `ms` without running its timers, a step, then back: what the app reads as now while the
// step runs (a Terms tick older than 15 minutes), with the recording moment still ahead.
export async function later(page, ms, step) {
  const now = await page.evaluate(() => Date.now());
  await page.clock.setSystemTime(new Date(now + ms));
  await step();
  await page.clock.setSystemTime(new Date(now + 500));
}

// The page's clock held at 12 s after the fixtures' clock while a code is asked for, so the code page's countdown shows
// the same seconds on every run (as shared-blocks' holdClock).
export async function holdClock(page) {
  const at = new Date(CLOCK).getTime() + 12000;
  const now = await page.evaluate(() => Date.now());
  if (now >= at) return complain(page, `start: the page's clock is ${now - at} ms past the moment the code goes out`);
  await page.clock.pauseAt(new Date(at));
}

// A dialog the app raised (window.confirm on the web; the harness answers No and records its words).
export async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `start: no dialog ${what}`);
}
