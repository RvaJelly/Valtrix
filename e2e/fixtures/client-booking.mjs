// Booking, sessions and trainers in Voltrix (PLAN K3): rows the base fixtures do not have, on the fixtures' clock
// (Monday 16 November 2026, 09:00 in Johannesburg), and the answers and phone stubs the states in
// e2e/screens/client/booking.mjs use.
//
// - Sipho's sessions with Thandi: Wednesday 18th at 07:00, booked by him in Voltrix and on his pack (10 sessions,
//   ending 31 January); Thursday 19th at 08:00, one of a weekly repeat; Friday 20th at 10:00, cancelled by Thandi
//   (Home's notice); Thursday 12th at 07:00, missed. With Johan: Tuesday 24th at 18:00, online.
// - Sipho's requests for a time: Thursday 19th at 10:00 waiting, with a note; Wednesday 18th at 16:00 declined
//   yesterday.
// - Lindiwe invited Kagiso by his email (Home's invite card).
//
// The fixture's prefix is `b0c5`. It defines no database function: where a state needs another answer than the base's
// (a refusal, a function an older database lacks, no signal), a hook below gives it, and where it needs other rows,
// `change()` sets them before the app reads anything.
import { RestError } from '../fake/postgrest.mjs';
import { Refusal } from '../fake/server.mjs';
import { unreachable } from '../lib/hooks.mjs';
import { ids as base, people } from './base.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'client-booking';

const id = (n) => fixtureId('b0c5', n);
export const ids = {
  siphoPack: id(0x01),
  series: id(0x02),
  onPack: id(0x11),
  repeat: id(0x12),
  cancelledByThandi: id(0x13),
  missed: id(0x14),
  onlineJohan: id(0x15),
  waitingTime: id(0x21),
  declinedTime: id(0x22),
  inviteKagiso: id(0x31),
  askedThandi: id(0x41),
  askedJohan: id(0x42),
};

const at = (day, time) => new Date(`2026-11-${String(day).padStart(2, '0')}T${time}:00+02:00`).toISOString();
export const NOW = at(16, '09:00');

const session = (key, fields) => ({
  id: ids[key],
  trainer_id: base.thandi,
  client_id: base.linkSipho,
  duration_minutes: 60,
  location: 'Zoo Lake park',
  status: 'scheduled',
  price_cents: 45000,
  currency: 'ZAR',
  booked_by: null,
  created_at: at(10, '08:00'),
  updated_at: at(10, '08:00'),
  ...fields,
});

export const tables = {
  session_packs: [
    {
      id: ids.siphoPack,
      trainer_id: base.thandi,
      client_id: base.linkSipho,
      sessions_total: 10,
      price_cents: 320000,
      currency: 'ZAR',
      sold_on: '2026-11-01',
      expires_on: '2027-01-31',
      paid_on: '2026-11-01',
      paid_method: 'card',
    },
  ],
  session_series: [
    {
      id: ids.series,
      trainer_id: base.thandi,
      client_id: base.linkSipho,
      weekday: 4,
      start_time: '08:00',
      duration_minutes: 60,
      time_zone: 'Africa/Johannesburg',
      location: 'Zoo Lake park',
      online: false,
      price_cents: 45000,
      starts_on: '2026-11-19',
      ends_on: null,
      made_until: '2026-12-31',
      created_at: at(10, '08:00'),
      updated_at: at(10, '08:00'),
    },
  ],
  sessions: [
    session('onPack', { starts_at: at(18, '07:00'), booked_by: base.sipho, pack_id: ids.siphoPack }),
    session('repeat', { starts_at: at(19, '08:00'), series_id: ids.series }),
    session('cancelledByThandi', {
      starts_at: at(20, '10:00'),
      status: 'cancelled',
      cancelled_by: base.thandi,
      updated_at: at(16, '07:30'),
    }),
    session('missed', { starts_at: at(12, '07:00'), status: 'no_show', location: null }),
    session('onlineJohan', {
      trainer_id: base.johan,
      client_id: base.linkSiphoJohan,
      starts_at: at(24, '18:00'),
      duration_minutes: 45,
      location: null,
      online: true,
    }),
  ],
  booking_requests: [
    {
      id: ids.waitingTime,
      trainer_id: base.thandi,
      client_id: base.linkSipho,
      user_id: base.sipho,
      starts_at: at(19, '10:00'),
      duration_minutes: 60,
      note: 'My knee feels better, can we try squats?',
      status: 'pending',
      created_at: at(16, '08:10'),
      answered_at: null,
    },
    {
      id: ids.declinedTime,
      trainer_id: base.thandi,
      client_id: base.linkSipho,
      user_id: base.sipho,
      starts_at: at(18, '16:00'),
      duration_minutes: 45,
      note: null,
      status: 'declined',
      created_at: at(14, '10:00'),
      answered_at: at(15, '12:00'),
    },
  ],
  clients: [
    {
      id: ids.inviteKagiso,
      trainer_id: base.lindiwe,
      status: 'active',
      first_name: 'Kagiso',
      last_name: 'Molefe',
      email: people.kagiso,
      created_at: at(15, '08:00'),
      updated_at: at(15, '08:00'),
      invited_at: at(15, '08:00'),
      invite_status: 'waiting',
      invite_answered_at: null,
      self_booking: true,
      user_id: null,
    },
  ],
};

// ---------- Rows a state changes before the app reads anything ----------

// A hook that changes the fake database once, on its first request (the app's first read), so the state opens on
// those rows. `fn(db)` changes rows in place: `db.rows('table')`.
export function change(fn) {
  const done = new WeakSet();
  const once = (req) => {
    const db = req?.ctx?.db;
    if (!db || done.has(db)) return;
    done.add(db);
    fn(db);
  };
  return { table: (req) => once(req), rpc: (_fn, _args, req) => once(req) };
}

// Several hooks as one: each runs in turn; expected console lines add up.
export function hooks(...list) {
  const out = { expectConsole: list.flatMap((h) => h.expectConsole ?? []) };
  for (const kind of ['table', 'rpc', 'select']) {
    const fns = list.map((h) => h[kind]).filter(Boolean);
    if (fns.length) out[kind] = (...args) => fns.forEach((f) => f(...args));
  }
  const aborts = list.map((h) => h.abort).filter(Boolean);
  if (aborts.length) out.abort = (...args) => aborts.some((f) => f(...args));
  return out;
}

const one = (db, table, rowId) => db.rows(table).find((r) => (r.id ?? r.trainer_id) === rowId);
export const rules = (db) => db.rows('booking_rules').find((r) => r.trainer_id === base.thandi);
export const profile = (db, who) => db.rows('profiles').find((p) => p.id === who);
export const link = (db, linkId) => one(db, 'clients', linkId);

// Thandi books straight away ("Instant"), with a cancel window of `cancel` minutes (null: no window, message her).
export const instant = (cancel) => change((db) => Object.assign(rules(db), { mode: 'auto', cancel_minutes: cancel }));

// Thandi with neither a name nor a business name: the sentences say "your trainer" (the `unknown` person).
export const nameless = change((db) => Object.assign(profile(db, base.thandi), { full_name: null, business_name: null }));

// Lindiwe, who invited Kagiso, with neither: the invite card says "A trainer" and "Your trainer".
export const inviterNameless = change((db) => Object.assign(profile(db, base.lindiwe), { full_name: null, business_name: null }));

// ---------- Answers ----------

// book_slot answers as the database does (round3.sql: `kind`, the id and the time), whatever the trainer's mode.
export const booked = {
  rpc(fn, args) {
    if (fn !== 'book_slot') return;
    throw new Refusal(200, { kind: 'booked', session_id: id(0x99), starts_at: args.p_starts_at });
  },
};
export const requested = {
  rpc(fn, args) {
    if (fn !== 'book_slot') return;
    throw new Refusal(200, { kind: 'requested', request_id: id(0x98), starts_at: args.p_starts_at });
  },
};

// A database refusal of `fn` with the sentence of an errors.server key (`args`: the sentence's values, as the
// database fills them in).
export function refuses(fn, key, args = {}) {
  return {
    rpc(name, _args, req) {
      if (name === fn) req.ctx.refuse(key, { args });
    },
    expectConsole: [/status of 400/],
  };
}

// A database without these functions yet (PostgREST's 404 PGRST202).
export function missing(...fns) {
  return {
    rpc(name) {
      if (!fns.includes(name)) return;
      throw new RestError(404, {
        code: 'PGRST202',
        message: `Could not find the function public.${name} in the schema cache`,
        details: null,
        hint: null,
      });
    },
    expectConsole: [/status of 404/],
  };
}

// Functions whose requests never reach the server (no signal).
export function offline(...fns) {
  return {
    ...unreachable((_method, path) => fns.some((fn) => path === `/rest/v1/rpc/${fn}`)),
    expectConsole: [/Failed to load resource: net::ERR_FAILED/],
  };
}

// A function that fails with an error the app has no words of its own for (a 500).
export function fails(fn) {
  return {
    rpc(name) {
      if (name !== fn) return;
      throw new RestError(500, { code: 'XX000', message: 'internal error', details: null, hint: null });
    },
    expectConsole: [/status of 500/],
  };
}

// Kagiso's requests to train: one waiting with Thandi, or answered.
export const askedThandi = (status = 'pending', fields = {}) =>
  change((db) =>
    db.rows('training_requests').push({
      id: ids.askedThandi,
      user_id: base.kagiso,
      trainer_id: base.thandi,
      note: null,
      phone: null,
      status,
      client_id: null,
      consented_at: at(15, '10:00'),
      created_at: at(15, '10:00'),
      answered_at: status === 'pending' ? null : at(15, '18:00'),
      ...fields,
    }),
  );
export const askedJohan = change((db) =>
  db.rows('training_requests').push({
    id: ids.askedJohan,
    user_id: base.kagiso,
    trainer_id: base.johan,
    note: null,
    phone: null,
    status: 'pending',
    client_id: null,
    consented_at: at(14, '10:00'),
    created_at: at(14, '10:00'),
    answered_at: null,
  }),
);
