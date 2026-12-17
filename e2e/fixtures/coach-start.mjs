// The start and clients states of Voltrix Coach (PLAN C1, coach areas 1 and 3): the people the start-up screens need
// beyond the base fixtures' one per gate, and the clients and requests the Clients tab, the client form, the WhatsApp
// invite and the person sheet need. On the fixtures' clock (Monday 16 November 2026, 09:00 in Johannesburg):
//
// - trainers: Zinhle, who signed up and never confirmed her email; Sizwe, who has no business name and no plan (Set up
//   in two steps); Bongani, set up, who never started a trial (the plan's first page); Palesa, whose trial ends today,
//   and Musa, whose trial ends tomorrow (the plan, from Settings); Grace, whose only client is archived;
// - Thandi's clients (beside the base's Sipho, Lerato, Layla, Pieter and Karen): Ayanda, with no phone and no email;
//   Precious, who declined her invite; and Kagiso, invited with the email of his Voltrix account;
// - requests to train with Thandi: Kagiso's, with a note and his number, and one from Femi, whose account has no name.
//
// Ids start with `c0a1` (fixtures/ids.mjs). No RPC handlers: the base fixtures answer every function these screens call
// (invite_code, invite_shared, invite_client_again, training_requests_for_me, answer_request, start_my_trial,
// has_coach_access, signup_check, service_status). A state that needs another answer gives it in a hook below.
//
// The steps find what they press by the test id the app gives it, or, on a build from before this package gave it
// one, by its English words or by what the field is (its type or autocomplete): the English diff opens these states on
// that build too. A step never throws: an element that never shows is reported on the page's console, so the sweep's
// console check fails that state with the reason.
import { RestError } from '../fake/postgrest.mjs';
import { CLOCK, Refusal } from '../fake/server.mjs';
import { unreachable } from '../lib/hooks.mjs';
import { ids, rpc as baseRpc } from './base.mjs';
import { TERMS } from './base/functions.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'coach-start';
const id = (n) => fixtureId('c0a1', n);

export const startIds = {
  zinhle: id(0x01), // signed up, email never confirmed
  sizwe: id(0x02), // no business name, no plan: Set up, step 1 of 2
  bongani: id(0x03), // set up, never started a trial: the plan's first page
  palesa: id(0x04), // trial ends today
  musa: id(0x05), // trial ends tomorrow
  grace: id(0x06), // her only client is archived
  femi: id(0x07), // a client whose account has no name, asking to train with Thandi
  ayanda: id(0x101), // Thandi's client with no phone and no email
  precious: id(0x102), // declined Thandi's invite
  kagisoInvited: id(0x103), // invited with the email of his Voltrix account
  graceArchived: id(0x104), // Grace's archived client
  askKagiso: id(0x201), // Kagiso asks to train with Thandi
  askFemi: id(0x202), // Femi asks, with no name on his account
};

export const startPeople = {
  zinhle: 'zinhle@example.com',
  sizwe: 'sizwe@example.com',
  bongani: 'bongani@example.com',
  palesa: 'palesa@example.com',
  musa: 'musa@example.com',
  grace: 'grace@example.com',
};

const user = (key, email, meta, more = {}) => ({
  id: startIds[key],
  email,
  raw_user_meta_data: meta,
  created_at: '2026-11-01T08:00:00.000Z',
  ...more,
});

const trainer = (key, fields) => ({
  id: startIds[key],
  role: 'trainer',
  created_at: '2026-11-01T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  trial_ends_at: null,
  subscription_status: 'none',
  subscription_expires_at: null,
  preferences: {},
  country: 'ZA',
  currency: 'ZAR',
  session_price_cents: 45000,
  time_zone: 'Africa/Johannesburg',
  terms_version: TERMS,
  terms_accepted_at: '2026-11-01T08:00:00.000Z',
  ...fields,
});

const client = (key, fields) => ({
  id: startIds[key],
  trainer_id: ids.thandi,
  status: 'active',
  created_at: '2026-11-03T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  invited_at: '2026-11-03T08:00:00.000Z',
  invite_status: 'waiting',
  invite_answered_at: null,
  user_id: null,
  self_booking: true,
  ...fields,
});

export const tables = {
  'auth.users': [
    user('zinhle', startPeople.zinhle, { full_name: 'Zinhle Ndaba', role: 'trainer' }, { email_confirmed_at: null }),
    user('sizwe', startPeople.sizwe, { full_name: 'Sizwe Mahlangu', role: 'trainer' }),
    user('bongani', startPeople.bongani, { full_name: 'Bongani Khoza', role: 'trainer' }),
    user('palesa', startPeople.palesa, { full_name: 'Palesa Nkosi', role: 'trainer' }),
    user('musa', startPeople.musa, { full_name: 'Musa Zwane', role: 'trainer' }),
    user('grace', startPeople.grace, { full_name: 'Grace Adeyemi', role: 'trainer' }),
    user('femi', 'femi@example.com', { role: 'client' }),
  ],
  profiles: [
    trainer('zinhle', { full_name: 'Zinhle Ndaba', business_name: null }),
    trainer('sizwe', { full_name: 'Sizwe Mahlangu', business_name: null, session_price_cents: null }),
    trainer('bongani', { full_name: 'Bongani Khoza', business_name: 'Khoza Coaching' }),
    // Today, in the evening (Johannesburg): the last day of the trial.
    trainer('palesa', { full_name: 'Palesa Nkosi', business_name: 'Palesa Pilates', trial_ends_at: '2026-11-16T18:00:00.000Z' }),
    // Tomorrow: one day left.
    trainer('musa', { full_name: 'Musa Zwane', business_name: 'Zwane Boxing', trial_ends_at: '2026-11-17T18:00:00.000Z' }),
    trainer('grace', {
      full_name: 'Grace Adeyemi',
      business_name: 'Grace Moves',
      subscription_status: 'active',
      subscription_expires_at: '2026-12-20T08:00:00.000Z',
      trial_ends_at: '2026-11-03T08:00:00.000Z',
    }),
    {
      id: startIds.femi,
      role: 'client',
      full_name: null,
      created_at: '2026-11-12T08:00:00.000Z',
      updated_at: '2026-11-12T08:00:00.000Z',
      preferences: {},
      terms_version: TERMS,
      terms_accepted_at: '2026-11-12T08:00:00.000Z',
    },
  ],
  clients: [
    client('ayanda', { first_name: 'Ayanda', last_name: 'Cele', email: null, phone: null, goal: null }),
    client('precious', {
      first_name: 'Precious',
      last_name: 'Mabuza',
      email: 'precious@example.com',
      phone: '+27 72 555 0188',
      goal: 'Tone up for the wedding',
      invite_status: 'declined',
      invite_answered_at: '2026-11-05T08:00:00.000Z',
    }),
    // Kagiso has a confirmed Voltrix account with this email and no trainer (base fixtures): the invite shows in Voltrix.
    client('kagisoInvited', {
      first_name: 'Kagiso',
      last_name: 'Molefe',
      email: 'kagiso@example.com',
      phone: '+27 61 555 0123',
      goal: 'Build muscle',
    }),
    client('graceArchived', {
      trainer_id: startIds.grace,
      first_name: 'Megan',
      last_name: 'Fourie',
      email: 'megan@example.com',
      status: 'archived',
    }),
  ],
  training_requests: [
    {
      id: startIds.askKagiso,
      user_id: ids.kagiso,
      trainer_id: ids.thandi,
      note: 'I want to get stronger for rugby season. Mornings suit me best.',
      phone: '+27 61 555 0123',
      status: 'pending',
      consented_at: '2026-11-16T05:00:00.000Z',
      created_at: '2026-11-16T05:00:00.000Z',
    },
    {
      id: startIds.askFemi,
      user_id: startIds.femi,
      trainer_id: ids.thandi,
      note: null,
      phone: null,
      status: 'pending',
      consented_at: '2026-11-13T12:00:00.000Z',
      created_at: '2026-11-13T12:00:00.000Z',
    },
  ],
};

// ---------- The server answering otherwise ----------

const FAILED = /Failed to load resource: net::ERR_FAILED/;
export const expectFailed = [FAILED];

// A GET of a table that never reaches the server (no signal).
export const failedGet = (table) => ({
  ...unreachable((method, path) => method === 'GET' && path === `/rest/v1/${table}`),
  expectConsole: expectFailed,
});

// A function call that never reaches the server.
export const failedCall = (fn) => ({
  ...unreachable((method, path) => method === 'POST' && path === `/rest/v1/rpc/${fn}`),
  expectConsole: expectFailed,
});

// A function refused with the database's sentence for `key` (fake/server.mjs ctx.refuse: the sentence comes from
// i18n/en/errors/server.json).
export const refusedCall = (fn, key) => ({
  rpc(f, _args, req) {
    if (f === fn) req.ctx.refuse(key);
  },
  expectConsole: [/status of 400/],
});

// A function answering `value` for this state.
export const answering = (fn, value) => ({
  rpc(f) {
    if (f === fn) throw new Refusal(200, value);
  },
});

// The functions these screens call that answer one text (a code, a time, an id), answered as PostgREST does: a JSON
// string. The fake's server sends a handler's string as it is (fake/server.mjs, `finish`), so supabase-js can't read
// it and takes the bare text for an error message (the invite sheet showed its code as a refusal); the base handler
// runs, with its writes, and its answer goes out as JSON. Combined with any other hook of a state that calls them.
const TEXT_ANSWERS = ['invite_code', 'invite_shared', 'answer_request', 'start_my_trial'];
export const textAnswers = {
  rpc(fn, args, req) {
    if (!TEXT_ANSWERS.includes(fn)) return;
    const answer = baseRpc[fn](args, req.ctx);
    throw new Refusal(200, JSON.stringify(answer ?? null));
  },
};

// app_status, a computed field of public.clients (the database works it out from the invite and the accounts), which
// the fake answers with nothing (fake/strict.mjs): these clients' statuses as the database gives them, so the list
// and the invite show Precious as declined and Kagiso as invited. The others stay as the fake answers them.
const APP_STATUSES = { [startIds.precious]: 'declined', [startIds.kagisoInvited]: 'invited' };
export const appStatuses = {
  table(req) {
    if (req.table !== 'clients') return;
    for (const row of req.ctx.db.rows('clients')) if (Object.hasOwn(APP_STATUSES, row.id)) row.app_status = APP_STATUSES[row.id];
  },
};

// Adding a client refused by the row's policy (42501), as the database turns away a trainer whose trial or plan has
// ended (public.coach_adding), with has_coach_access() answering `access`.
export const addRefused = (access) => ({
  table(req) {
    if (req.table === 'clients' && req.method === 'POST') {
      throw new RestError(403, { code: '42501', message: 'new row violates row-level security policy for table "clients"' });
    }
  },
  rpc(f) {
    if (f === 'has_coach_access') throw new Refusal(200, access);
  },
  expectConsole: [/status of 403/],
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
  if (english) loc = loc.or(page.locator(`[aria-label="${english}"]`)).or(page.getByText(english, { exact: true }));
  return loc.filter({ visible: true }).first();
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

// The sign-up form filled with these details and sent (the Terms ticked first).
export async function signUp(page, { name = 'Nomsa Dube', email = 'nomsa.dube@example.com', password = 'long enough' } = {}) {
  await tickTerms(page);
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

// The client form's fields, found by what they are on both builds.
export const FIRST_NAME = 'input[autocomplete="given-name"]';
export const CLIENT_PHONE = 'input[autocomplete="tel"]';
export const GOAL = 'input[autocapitalize="sentences"]';

// The client form's button: "Add client" (adding) or "Save changes" (editing).
export async function submitClient(page, english = 'Add client') {
  const el = page
    .locator('[data-testid="client-form-submit"]')
    .or(page.getByRole('button', { name: english, exact: true }))
    .filter({ visible: true })
    .last();
  if (await shows(el)) await el.click();
  else await complain(page, 'start: no client form button to press');
}

// The search box of the Clients tab.
export async function search(page, text) {
  await typeInto(page, 'input[enterkeyhint="search"]', text, 'search box');
}
