// The Habits screen of Voltrix and its step counter (PLAN H1): water, steps and last night's sleep day by day, the
// Steps card in each of its shapes with Health Connect, the consent sheet, and Settings › Health. Rows the base
// fixtures do not have, on the fixtures' clock (Monday 16 November 2026, 09:00 in Johannesburg):
//
// - Sipho's week: Tuesday 10 to Saturday 14 November and today, the 16th, with water, steps and sleep. The base's
//   Sunday 15th (9 120 steps, typed) stays as it is. Thursday 12th has nothing, so the week shows an empty day and
//   the day switcher can open one.
// - Steps that came from his phone carry `steps_source` 'health' and `steps_synced_at`; typed ones 'manual'.
//
// What the phone keeps and what Health Connect answers is not in the database: the reader's web stub
// (apps/client/src/lib/health/health-connect.web.ts) takes the harness's override from localStorage, and the
// connection preference (src/lib/health/prefs.ts) is the phone's own storage. `healthPhone()` below writes both
// for a state, so the web export can show every shape of the card. A build from before H1 ignores both keys and
// shows the screen as it was.
//
// `sync_health_steps` is defined here as supabase/migrations/20261217140000_health_steps.sql defines it; its calls
// are in `contract` for e2e/tools/contract.mjs. Ids are not needed (habit_days is keyed by person and day); the
// fixture's prefix for anything that needs one is `c1a7`.
import { RestError } from '../fake/postgrest.mjs';
import { ids } from './base.mjs';
import { ts } from './base/functions.mjs';

export const name = 'client-habits';

const at = (day, time) => new Date(`${day}T${time}:00+02:00`).toISOString();
// The fixtures' clock: 2026-11-16 09:00 in Johannesburg.
export const NOW = at('2026-11-16', '09:00');
const HOURS = 3_600_000;
export const hoursAgo = (h) => new Date(Date.parse(NOW) - h * HOURS).toISOString();

const day = (d, fields) => ({
  user_id: ids.sipho,
  day: d,
  water_ml: 0,
  steps: 0,
  sleep_minutes: null,
  created_at: at(d, '07:00'),
  updated_at: at(d, '21:00'),
  steps_source: 'manual',
  steps_synced_at: null,
  ...fields,
});
const fromPhone = (d, steps, fields = {}) =>
  day(d, { steps, steps_source: 'health', steps_synced_at: at(d, '21:00'), ...fields });

export const tables = {
  habit_days: [
    fromPhone('2026-11-10', 10450, { water_ml: 2250, sleep_minutes: 455 }),
    fromPhone('2026-11-11', 7310, { water_ml: 1750, sleep_minutes: 400 }),
    // Thursday 12th: nothing logged.
    fromPhone('2026-11-13', 12020, { water_ml: 2500, sleep_minutes: 480 }),
    day('2026-11-14', { steps: 5000, water_ml: 1000, sleep_minutes: 510 }),
    // Today so far, from his phone at 06:00.
    fromPhone('2026-11-16', 4210, {
      water_ml: 750,
      sleep_minutes: 425,
      updated_at: at('2026-11-16', '06:00'),
      steps_synced_at: at('2026-11-16', '06:00'),
    }),
  ],
};

// ---------- The phone: Health Connect's answers and the connection preference ----------

// The reader's override (health-connect.web.ts HARNESS_KEY): status 'available' | 'update' | 'unavailable';
// granted, whether Voltrix may read steps; days, Health Connect's daily totals; read 'ok' | 'fail' | 'wait' (the
// read never answers, as while a sync is still running).
export const HARNESS_KEY = 'voltrix.health.harness';
// The connection preference (prefs.ts PREFS_KEY).
export const PREFS_KEY = 'voltrix.health';

export const PHONE_DAYS = {
  '2026-11-10': 10450,
  '2026-11-11': 7310,
  '2026-11-13': 12020,
  '2026-11-14': 6890,
  '2026-11-15': 9480,
  '2026-11-16': 6420,
};

export function healthPhone({
  status = 'available',
  granted = false,
  read = 'ok',
  days = PHONE_DAYS,
  connected = false,
  lastSyncAt = null,
  lastError = null,
} = {}) {
  const storage = { [HARNESS_KEY]: JSON.stringify({ status, granted, read, days }) };
  if (connected) {
    storage[PREFS_KEY] = JSON.stringify({
      v: 1,
      consentAt: '2026-11-01T08:00:00.000Z',
      connectedAt: '2026-11-01T08:00:04.000Z',
      firstSyncAt: '2026-11-01T08:00:05.000Z',
      lastSyncAt,
      lastAttemptAt: lastSyncAt,
      lastError,
    });
  }
  return storage;
}

// Today's steps typed by Sipho after his phone's count: the day is his own until he goes back to the phone's.
export const correctedToday = (db) => {
  const row = db.rows('habit_days').find((h) => h.user_id === ids.sipho && h.day === '2026-11-16');
  row.steps = 5200;
  row.steps_source = 'manual';
  row.updated_at = at('2026-11-16', '08:30');
};

// ---------- sync_health_steps ----------

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const addDays = (d, n) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

// A refusal as the migration raises it: the key's sentence from i18n/en/errors/server.json, with the hint and
// details the raise sends (DESIGN 7.9).
function refuse(ctx, key) {
  ctx.refuse(`errors.server.${key}`, { hint: true });
}

export const rpc = {
  // Saves the phone's daily step totals: 1 to 31 days, each from 31 days ago to tomorrow (the database's UTC day, as
  // log_habit), 0 to 200 000 steps. A day whose steps were typed (steps_source 'manual' with steps above 0) keeps
  // them unless it is in p_force_days. Answers the rows of the days sent, as saved, oldest first.
  sync_health_steps({ p_days = null, p_force_days = [] } = {}, ctx) {
    if (!ctx.uid) ctx.fail(401, { code: '42501', message: 'permission denied for function sync_health_steps' });
    if (!Array.isArray(p_days) || p_days.length < 1 || p_days.length > 31) refuse(ctx, 'appSentSomethingUnexpected');
    const today = ctx.now.toISOString().slice(0, 10);
    const seen = new Set();
    for (const e of p_days) {
      const ok =
        e && typeof e === 'object' && typeof e.day === 'string' && DAY.test(e.day) && Number.isInteger(e.steps) && !seen.has(e.day);
      if (!ok) refuse(ctx, 'appSentSomethingUnexpected');
      seen.add(e.day);
      if (e.steps < 0 || e.steps > 200000) refuse(ctx, 'appSentSomethingUnexpected');
      if (e.day < addDays(today, -31) || e.day > addDays(today, 1)) refuse(ctx, 'habitsLoggedLastMonth');
    }
    const force = new Set(Array.isArray(p_force_days) ? p_force_days : []);
    const list = ctx.db.rows('habit_days');
    const out = [];
    for (const e of p_days) {
      let row = list.find((h) => h.user_id === ctx.uid && h.day === e.day);
      if (!row) {
        row = ctx.db.withDefaults('habit_days', { user_id: ctx.uid, day: e.day }, ctx);
        list.push(row);
      }
      const typed = row.steps_source === 'manual' && (row.steps ?? 0) > 0;
      if (!typed || force.has(e.day)) {
        row.steps = e.steps;
        row.steps_source = 'health';
        row.steps_synced_at = ts(ctx.now);
        row.updated_at = ts(ctx.now);
      }
      out.push(row);
    }
    return out.sort((a, b) => (a.day < b.day ? -1 : 1)).map((r) => ({ ...r }));
  },
};

// The calls the app makes, for e2e/tools/contract.mjs to run against the real function.
export const contract = {
  sync_health_steps: [
    // The first connection: the last days from the phone, one of them over a typed day, which stays.
    {
      as: 'sipho',
      with: 'client-habits',
      args: (f) => ({
        p_days: [
          { day: f.today(-2), steps: 9480 },
          { day: f.today(-1), steps: 6890 },
          { day: f.today(0), steps: 6420 },
        ],
      }),
    },
    // "Use my phone's count": today again, even though it was typed.
    {
      as: 'sipho',
      with: 'client-habits',
      args: (f) => ({ p_days: [{ day: f.today(0), steps: 6420 }], p_force_days: [f.today(0)] }),
    },
  ],
};

// ---------- More states (PLAN K4) ----------

// The habit days can't be loaded; a habit logged and refused with an error the app has no words of its own for.
const failure = () => new RestError(500, { code: 'XX000', message: 'internal error', details: null, hint: null });
export const daysFail = {
  table(req) {
    if (req.table === 'habit_days' && req.method === 'GET') throw failure();
  },
  expectConsole: [/status of 500/],
};
export const logFails = {
  rpc(fn) {
    if (fn === 'log_habit') throw failure();
  },
  expectConsole: [/status of 500/],
};
export const targetsFail = {
  table(req) {
    if (req.table === 'habit_targets' && req.method !== 'GET') throw failure();
  },
  expectConsole: [/status of 500/],
};

// Pounds and inches (lib/settings.tsx STORAGE_KEY): water in fluid ounces.
export const pounds = { 'valtrix.settings': JSON.stringify({ units: 'lb', lengths: 'in', v: 2 }) };

// A field by its place among the text fields of the open sheet (from 0), on every build and in every locale.
export async function fillInSheet(page, n, text) {
  const field = page.locator('[role="dialog"][aria-modal="true"]').last().locator('input').filter({ visible: true }).nth(n);
  if (await field.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) await field.fill(text);
  else await page.evaluate((m) => console.error(m), `habits: no field ${n} in the sheet`);
}
// The open sheet's last button (Save).
export async function saveSheet(page) {
  const button = page.locator('[role="dialog"][aria-modal="true"]').last().locator('[role="button"]').filter({ visible: true }).last();
  if (await button.waitFor({ state: 'visible', timeout: 8000 }).then(() => true, () => false)) await button.click();
  else await page.evaluate(() => console.error('habits: no Save in the sheet'));
}
