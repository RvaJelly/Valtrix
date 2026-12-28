// The money and exercise states of Voltrix Coach (PLAN C5, coach areas 6 and 8): a client's money page, Earnings, Who
// owes you, Settings › Prices and their sheets (marking paid, selling and changing packs, a client's price), and the
// exercise library with its form and the sheet that says where an exercise is used. Rows the base fixtures do not
// have, on the fixtures' clock (Monday 16 November 2026, 09:00 in Johannesburg):
//
// - Lerato owes two sessions (one done, one a no-show) and a pack; she has three packs (the base's paid one, an unpaid one with a session booked on it, one that ended) and
//   paid for two sessions in cash and in another way in the last 90 days.
// - Two more clients: Naledi, with her own price and a pack whose sessions are all used or booked, who trained,
//   missed a session and bought her pack this morning; and Omar, whose sessions are in US dollars from before Thandi
//   changed currency, so he owes nothing in rand.
// - This morning's other sessions for Earnings: Layla's with no price, and two blocked times (a free bootcamp, and one
//   with no client and no title). October has 101 sessions done, more than Earnings shows at once.
// - Four built-in exercises with their library keys (DESIGN 7.7) and one more of Thandi's own, with a demo video; Thandi's
//   "Hill sprints" (base) is in a client's plan, a program's workout and her own library, so deleting it is refused.
//
// Ids start with `c0a6` (fixtures/ids.mjs). The base fixtures answer every function these screens call (owed_items,
// client_packs, money_totals, session_totals, set_paid, sell_pack, fill_session_prices, clients_overview_v2,
// archived_owing): a state that needs another answer gives it in a hook. The steps find what they press by the test id
// the app gives it, or, on a build from before this package gave it one, by its English words (the English diff opens
// these states on that build too).
import { RestError } from '../fake/postgrest.mjs';
import { Refusal } from '../fake/server.mjs';
import { rpc as baseRpc } from './base/functions.mjs';
import { ids } from './base.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'coach-money';
const id = (n) => fixtureId('c0a6', n);
const at = (month, day, time) =>
  new Date(`2026-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}T${time}:00+02:00`).toISOString();
const nov = (day, time) => at(11, day, time);

export const moneyIds = {
  // Clients.
  naledi: id(0x101), // her own price, R500
  omar: id(0x102), // trains in US dollars: owes for 4 Nov, and trained this morning
  // Lerato's sessions.
  leratoDone: id(0x201), // Tue 3 Nov, done, not paid: owed, and her pack has room
  leratoNoShow: id(0x202), // Thu 5 Nov, a no-show, not paid: owed
  leratoCash: id(0x203), // Mon 2 Nov, done, paid in cash that day
  leratoOther: id(0x204), // Wed 28 Oct, done, paid another way on 30 Oct
  leratoBooked: id(0x206), // Thu 19 Nov, booked on her unpaid pack
  laylaDone: id(0x207), // Tue 10 Nov, done, not paid: Layla owes it and last week's no-show
  // Packs.
  leratoUnpaid: id(0x301), // 5 sessions, sold 10 Nov, not paid, one booked on it
  leratoEnded: id(0x302), // 5 sessions, May to August, none used
  nalediPack: id(0x303), // 3 sessions, sold this morning, two used and one booked: all taken
  // This morning, for Earnings.
  nalediDone: id(0x401), // 05:30, paid in cash
  omarDone: id(0x402), // 06:30, US dollars, not paid
  omarDollars: id(0x403), // Wed 4 Nov, US dollars, not paid
  laylaUnpriced: id(0x40a), // 07:00, no price
  nalediNoShow: id(0x404), // 07:15, a no-show, not paid
  bootcamp: id(0x405), // 08:00, blocked time called Bootcamp, free
  untitled: id(0x406), // 08:30, blocked time with no client and no title, no price
  nalediOnPack: id(0x407), // 08:45, on her pack
  nalediFriday: id(0x408), // Fri 13 Nov, on her pack
  nalediBooked: id(0x409), // Wed 18 Nov, booked on her pack
  // October, more than one page of Earnings.
  october: (n) => id(0x1000 + n),
  // Exercises.
  benchPress: id(0x501),
  plank: id(0x502),
  swing: id(0x503),
  treadmill: id(0x504),
  sledPush: id(0x505), // Thandi's own, with a demo video
  // Workouts that use Hill sprints, besides the base program's Full body B.
  siphoPlanWorkout: id(0x601), // in Sipho's plan
  libraryWorkout: id(0x602), // in Thandi's own library
  siphoPlanUse: id(0x611),
  libraryUse: id(0x612),
  gone: id(0xfff), // an exercise that is not there
};
const m = moneyIds;

const client = (key, fields) => ({
  id: m[key],
  trainer_id: ids.thandi,
  status: 'active',
  created_at: '2026-10-28T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  invited_at: '2026-10-28T08:00:00.000Z',
  invite_status: 'waiting',
  user_id: null,
  ...fields,
});

const session = (fields) => ({
  trainer_id: ids.thandi,
  status: 'completed',
  currency: 'ZAR',
  online: false,
  duration_minutes: 60,
  booked_by: null,
  created_at: '2026-10-20T08:00:00.000Z',
  ...fields,
});

const pack = (fields) => ({
  trainer_id: ids.thandi,
  currency: 'ZAR',
  expires_on: null,
  paid_on: null,
  paid_method: null,
  note: null,
  created_at: '2026-10-20T08:00:00.000Z',
  ...fields,
});

const exercise = (fields) => ({ trainer_id: null, video_path: '', instructions: null, ...fields });

// 101 sessions done in October, three a day on weekdays from the 1st: Earnings shows 100 and "Show more".
const OCTOBER = Array.from({ length: 101 }, (_, n) => {
  const weekdays = [];
  for (let d = 1; d <= 31; d += 1) if (![0, 6].includes(new Date(Date.UTC(2026, 9, d)).getUTCDay())) weekdays.push(d);
  const day = weekdays[Math.floor(n / 5)];
  const time = ['06:00', '07:00', '12:00', '17:00', '18:00'][n % 5];
  return session({
    id: m.october(n),
    client_id: [ids.linkSipho, ids.linkLayla, m.naledi][n % 3],
    starts_at: at(10, day, time),
    price_cents: 45000,
    paid_on: `2026-10-${String(day).padStart(2, '0')}`,
    paid_method: 'eft',
  });
});

export const tables = {
  clients: [
    client('naledi', { first_name: 'Naledi', last_name: 'Khoza', email: 'naledi@example.com', session_price_cents: 50000 }),
    client('omar', { first_name: 'Omar', last_name: 'Haddad', email: 'omar@example.com' }),
  ],
  session_packs: [
    pack({ id: m.leratoUnpaid, client_id: ids.linkLerato, sessions_total: 5, price_cents: 160000, sold_on: '2026-11-10' }),
    pack({
      id: m.leratoEnded,
      client_id: ids.linkLerato,
      sessions_total: 5,
      price_cents: 150000,
      sold_on: '2026-05-04',
      expires_on: '2026-08-03',
      paid_on: '2026-05-04',
      paid_method: 'cash',
    }),
    pack({
      id: m.nalediPack,
      client_id: m.naledi,
      sessions_total: 3,
      price_cents: 150000,
      sold_on: '2026-11-16',
      note: 'Half now, half at the end of the month',
    }),
  ],
  sessions: [
    // Lerato.
    session({ id: m.leratoDone, client_id: ids.linkLerato, starts_at: nov(3, '18:00'), duration_minutes: 45, price_cents: 35000 }),
    session({ id: m.leratoNoShow, client_id: ids.linkLerato, starts_at: nov(5, '18:00'), duration_minutes: 45, status: 'no_show', price_cents: 35000 }),
    session({
      id: m.leratoCash,
      client_id: ids.linkLerato,
      starts_at: nov(2, '18:00'),
      duration_minutes: 45,
      price_cents: 35000,
      paid_on: '2026-11-02',
      paid_method: 'cash',
    }),
    session({
      id: m.leratoOther,
      client_id: ids.linkLerato,
      starts_at: at(10, 28, '18:00'),
      duration_minutes: 45,
      price_cents: 35000,
      paid_on: '2026-10-30',
      paid_method: 'other',
    }),
    session({ id: m.omarDollars, client_id: m.omar, starts_at: nov(4, '18:00'), duration_minutes: 45, price_cents: 6000, currency: 'USD' }),
    session({
      id: m.leratoBooked,
      client_id: ids.linkLerato,
      starts_at: nov(19, '18:00'),
      duration_minutes: 45,
      status: 'scheduled',
      price_cents: 32000,
      pack_id: m.leratoUnpaid,
      booked_by: ids.lerato,
    }),
    // Layla.
    session({ id: m.laylaDone, client_id: ids.linkLayla, starts_at: nov(10, '07:00'), price_cents: 45000, location: 'Thandi Fitness studio' }),
    // This morning.
    session({
      id: m.nalediDone,
      client_id: m.naledi,
      starts_at: nov(16, '05:30'),
      price_cents: 50000,
      paid_on: '2026-11-16',
      paid_method: 'cash',
      location: 'Zoo Lake park',
    }),
    session({ id: m.omarDone, client_id: m.omar, starts_at: nov(16, '06:30'), duration_minutes: 45, price_cents: 6000, currency: 'USD', online: true }),
    session({ id: m.laylaUnpriced, client_id: ids.linkLayla, starts_at: nov(16, '07:00'), duration_minutes: 30, price_cents: null }),
    session({ id: m.nalediNoShow, client_id: m.naledi, starts_at: nov(16, '07:15'), duration_minutes: 30, status: 'no_show', price_cents: 50000 }),
    session({ id: m.bootcamp, client_id: null, title: 'Bootcamp', starts_at: nov(16, '08:00'), duration_minutes: 30, price_cents: 0, location: 'Zoo Lake park' }),
    session({ id: m.untitled, client_id: null, starts_at: nov(16, '08:30'), duration_minutes: 15, price_cents: null, currency: null }),
    session({ id: m.nalediOnPack, client_id: m.naledi, starts_at: nov(16, '08:45'), duration_minutes: 15, price_cents: 50000, pack_id: m.nalediPack }),
    session({ id: m.nalediFriday, client_id: m.naledi, starts_at: nov(13, '06:00'), price_cents: 50000, pack_id: m.nalediPack }),
    session({
      id: m.nalediBooked,
      client_id: m.naledi,
      starts_at: nov(18, '06:00'),
      status: 'scheduled',
      price_cents: 50000,
      pack_id: m.nalediPack,
    }),
    ...OCTOBER,
  ],
  exercises: [
    exercise({ id: m.benchPress, name: 'Barbell Bench Press', key: 'barbellBenchPress', muscle_group: 'chest', equipment: 'barbell' }),
    exercise({ id: m.plank, name: 'Plank', key: 'plank', muscle_group: 'core', equipment: 'none' }),
    exercise({ id: m.swing, name: 'Kettlebell Swing', key: 'kettlebellSwing', muscle_group: 'full_body', equipment: 'kettlebell' }),
    exercise({ id: m.treadmill, name: 'Treadmill Run', key: 'treadmillRun', muscle_group: 'cardio', equipment: 'machine' }),
    exercise({
      id: m.sledPush,
      trainer_id: ids.thandi,
      name: 'Sled push',
      muscle_group: 'legs',
      equipment: 'other',
      instructions: 'Low hips, short fast steps.',
      video_path: `${ids.thandi}/sled-push.mp4`,
    }),
  ],
  workouts: [
    {
      id: m.siphoPlanWorkout,
      trainer_id: ids.thandi,
      name: 'Hills and core',
      client_id: ids.linkSipho,
      created_at: '2026-11-02T08:00:00.000Z',
      updated_at: '2026-11-02T08:00:00.000Z',
    },
    { id: m.libraryWorkout, trainer_id: ids.thandi, name: 'Sprint day', created_at: '2026-11-02T08:00:00.000Z', updated_at: '2026-11-02T08:00:00.000Z' },
  ],
  workout_exercises: [
    { id: m.siphoPlanUse, workout_id: m.siphoPlanWorkout, exercise_id: ids.exerciseOwn, position: 0, sets: 6, reps: '1', rest_seconds: 90 },
    { id: m.libraryUse, workout_id: m.libraryWorkout, exercise_id: ids.exerciseOwn, position: 0, sets: 8, reps: '1', rest_seconds: 60 },
  ],
};

// ---------- Answers the base fixtures do not give ----------

const FAILED = /Failed to load resource: net::ERR_FAILED/;
export const expectFailed = [FAILED];

// Requests matching are dropped as if the connection had failed (lib/hooks.mjs unreachable), with the browser's line.
export const failing = (match) => ({ abort: match, expectConsole: [FAILED] });

// A read of a table that fails the way a dropped connection does (the app's words are its offline words), at once: a
// dropped GET or HEAD is tried again by supabase-js for 7 seconds, which a page waiting for its recording moment can't
// spare.
const offline = () => new RestError(500, { code: '', message: 'TypeError: Failed to fetch', details: null, hint: null });
export const failedRead = (table, method = 'GET') => ({
  table(req) {
    if (req.table === table && req.method === method) throw offline();
  },
  expectConsole: [/status of 500/],
});

// From now on reads of the table fail so (the page's next load fails). The fake's hooks are its own for this run.
export function failReadsFromNow(s, table, method = 'GET') {
  const before = s.fake.hooks.table;
  s.fake.hooks.table = (req) => {
    if (req.table === table && req.method === method) throw offline();
    before?.(req);
  };
}
export const failedCall = (fn) => failing((method, p) => method === 'POST' && p === `/rest/v1/rpc/${fn}`);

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

// A function answering something else (fake/postgrest.mjs runs `hooks.rpc` before the handler; a Refusal with status
// 200 answers with its body).
export function answer(fn, body) {
  return {
    rpc(name, args, req) {
      if (name === fn) throw new Refusal(200, typeof body === 'function' ? body(args, req) : body);
    },
  };
}

// Selling a pack moved two of the client's sessions onto it (the base's sell_pack moves none).
export const sellMoves = {
  rpc(fn, args, req) {
    if (fn !== 'sell_pack') return;
    const sold = baseRpc.sell_pack(args, req.ctx);
    throw new Refusal(200, { ...sold, moved: 2 });
  },
};

// Pricing sessions priced three (the base's fill_session_prices prices none).
export const fillsThree = answer('fill_session_prices', 3);

// money_totals with places on packs that ended unused (the base's leaves them at none).
export const packsEnded = {
  rpc(fn, args, req) {
    if (fn !== 'money_totals') return;
    const rows = baseRpc.money_totals(args, req.ctx);
    throw new Refusal(
      200,
      rows.map((r) => (r.currency === 'ZAR' ? { ...r, expired_sessions: 2, expired_cents: 64000 } : r)),
    );
  },
};

// Deleting an exercise still in a workout: the foreign key refuses it, as PostgreSQL does.
export const stillUsed = {
  table(req) {
    if (req.table !== 'exercises' || req.method !== 'DELETE') return;
    throw new RestError(409, {
      code: '23503',
      message: 'update or delete on table "exercises" violates foreign key constraint "workout_exercises_exercise_id_fkey" on table "workout_exercises"',
      details: 'Key is still referenced from table "workout_exercises".',
      hint: null,
    });
  },
  expectConsole: [/status of 409/],
};

// Refused the same way, but by the time the sheet looks, no workout uses it any more.
export const nowhereUsed = {
  table(req) {
    stillUsed.table(req);
    if (req.table === 'workout_exercises' && req.method === 'GET') throw new Refusal(200, []);
  },
  expectConsole: stillUsed.expectConsole,
};

// ---------- Steps ----------

async function complain(page, message) {
  await page.evaluate((x) => console.error(x), message);
}

function shows(locator, state = 'visible', timeout = 10000) {
  return locator.waitFor({ state, timeout }).then(
    () => true,
    () => false,
  );
}

// What to press: the element with the test id, or else the one with these English words, as its label or its text,
// or a CSS selector given as { css } (a build from before the test id). Only what is on screen counts: a sheet's
// words can also be on the page under it.
function target(page, testId, english) {
  let loc = page.locator(`[data-testid="${testId}"]`);
  if (english && typeof english === 'object') loc = loc.or(page.locator(english.css));
  else if (english) loc = loc.or(page.locator(`[aria-label="${english}"]`)).or(page.getByText(english, { exact: true }));
  return loc.filter({ visible: true }).last();
}

export async function press(page, testId, english = null) {
  const el = target(page, testId, english);
  if (await shows(el)) await el.click();
  else await complain(page, `money: no ${testId} to press`);
}

// Types into a field (an input or a text area, also inside a test id's wrapper).
export async function type(page, testId, text, english = null) {
  const wrap = target(page, testId, english);
  if (!(await shows(wrap))) return complain(page, `money: no ${testId} to type in`);
  const tag = await wrap.evaluate((el) => el.tagName);
  const field = ['INPUT', 'TEXTAREA'].includes(tag) ? wrap : wrap.locator('input, textarea').first();
  await field.fill(text);
  await field.blur();
}

export async function expectShown(page, testId, english = null) {
  if (!(await shows(target(page, testId, english)))) await complain(page, `money: ${testId} never showed`);
}

// A dialog the app raised (window.confirm on the web; the harness answers No and records its words).
export async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `money: no dialog ${what}`);
}

// A change to the fake's rows, then the app starts again with them.
export async function changeRows(page, s, change) {
  change(s.fake.db);
  await page.reload();
}

// Thandi has no usual price yet.
export const noUsualPrice = (db) => {
  db.rows('profiles').find((p) => p.id === ids.thandi).session_price_cents = null;
};

// No client has a price of their own.
export const noOwnPrices = (db) => {
  for (const c of db.rows('clients')) if (c.trainer_id === ids.thandi) c.session_price_cents = null;
};

// Naledi trains for free: a price of her own of nothing, which her row says as "free".
export const nalediFree = (db) => {
  db.rows('clients').find((c) => c.id === m.naledi).session_price_cents = 0;
};

// Nothing that happened has a price.
export const nothingPriced = (db) => {
  for (const x of db.rows('sessions')) if (x.trainer_id === ids.thandi) x.price_cents = null;
};

// Everything owed is marked paid.
export const allPaid = (db) => {
  for (const x of db.rows('sessions')) if (x.trainer_id === ids.thandi && !x.paid_on) x.paid_on = '2026-11-16';
  for (const k of db.rows('session_packs')) if (k.trainer_id === ids.thandi && !k.paid_on) k.paid_on = '2026-11-16';
};

// Nothing done this week (Monday 16 November) yet.
export const nothingDoneThisWeek = (db) => {
  const rows = db.rows('sessions');
  for (let i = rows.length - 1; i >= 0; i -= 1) {
    const x = rows[i];
    if (x.trainer_id === ids.thandi && x.status !== 'scheduled' && x.starts_at >= nov(16, '00:00')) rows.splice(i, 1);
  }
};

// From now on the calls matching fail, as if the connection had dropped (the page's next call fails). A dropped POST
// is not tried again.
export function failFromNow(s, match) {
  s.fake.hooks = { ...s.fake.hooks, abort: match };
}
