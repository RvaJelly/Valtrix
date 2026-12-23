// The base fixtures' database functions: each answers what the function of the same name in supabase/migrations
// answers for the rows the fake holds (keys, types and order as the newest migration defines them), so any area's
// fixture rows show through without a handler of its own. Writes change the fake's rows the way the function does.
//
// Times: the database's own clock is ctx.now; a person's days are counted in their profile's time zone. timestamptz
// values the functions make are written as PostgREST writes them (2026-11-16T07:00:00+00:00).

// ---------- Helpers ----------

const pad = (n) => String(n).padStart(2, '0');
export const ts = (d) => (d === null || d === undefined ? null : new Date(d).toISOString().replace(/\.000Z$|Z$/, '+00:00'));

const zoneParts = (d, tz) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(new Date(d))
      .filter((p) => p.type !== 'literal')
      .map((p) => [p.type, Number(p.value)]),
  );

// The calendar day (YYYY-MM-DD) and wall time (HH:MM) of an instant in a time zone.
export const dayIn = (d, tz) => {
  const p = zoneParts(d, tz);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
};
export const timeIn = (d, tz) => {
  const p = zoneParts(d, tz);
  return `${pad(p.hour)}:${pad(p.minute)}`;
};
// The instant of a wall time on a day in a time zone.
export function zoned(day, hhmm, tz) {
  const wall = Date.parse(`${day}T${hhmm}:00Z`);
  const offset = (ms) => {
    const p = zoneParts(ms, tz);
    return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - ms;
  };
  return new Date(wall - offset(wall - offset(wall)));
}
export const addDays = (day, n) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
// ISO weekday, Monday 1 to Sunday 7.
export const isoDow = (day) => ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
const ms = (d) => new Date(d).getTime();
const DAY = 86400000;

const rows = (ctx, table) => ctx.db.rows(table);
const profileOf = (ctx, id) => rows(ctx, 'profiles').find((p) => p.id === id) ?? null;
const authUser = (ctx, id) => rows(ctx, 'auth.users').find((u) => u.id === id) ?? null;
const zoneOf = (ctx, id) => profileOf(ctx, id)?.time_zone ?? 'Africa/Johannesburg';
const today = (ctx, id = ctx.uid) => dayIn(ctx.now, zoneOf(ctx, id));
const newId = (ctx) => ctx.db.newId();
const nowTs = (ctx) => ts(ctx.now);

function signedIn(ctx) {
  if (!ctx.uid) ctx.fail(401, { code: '42501', message: 'Not signed in' });
  return ctx.uid;
}

// The person a trainer coaches through a client row (public.coached_user): the row's account, when it is the
// signed-in trainer's.
const ownLink = (ctx, clientId) => rows(ctx, 'clients').find((c) => c.id === clientId && c.trainer_id === ctx.uid) ?? null;
const coachedUser = (ctx, clientId) => ownLink(ctx, clientId)?.user_id ?? null;
// The signed-in person's links with their trainers.
const myLinks = (ctx) => rows(ctx, 'clients').filter((c) => c.user_id === ctx.uid && c.status !== 'archived');

const fullName = (p) => (p ? (p.full_name ?? '').trim() || null : null);
const trainerName = (p) => fullName(p) ?? p?.business_name ?? null;
const charged = (s, chargeNoShows = true) => s.status === 'completed' || (s.status === 'no_show' && chargeNoShows);

const sortBy = (list, ...keys) =>
  list.sort((a, b) => {
    for (const k of keys) {
      const [f, dir] = typeof k === 'function' ? [k, 1] : [k.f, k.dir];
      const x = f(a);
      const y = f(b);
      if (x === y) continue;
      if (x === null || x === undefined) return 1;
      if (y === null || y === undefined) return -1;
      return (x < y ? -1 : 1) * dir;
    }
    return 0;
  });
const desc = (f) => ({ f, dir: -1 });

// public.coach_access_of: a paying trainer, a trainer in their trial, or one with free access.
function coachAccess(ctx, id) {
  const p = profileOf(ctx, id);
  if (!p || p.role !== 'trainer') return false;
  if (p.free_access || p.is_admin) return true;
  if (p.subscription_status === 'active' && (!p.subscription_expires_at || ms(p.subscription_expires_at) > ms(ctx.now))) return true;
  return Boolean(p.trial_ends_at && ms(p.trial_ends_at) > ms(ctx.now));
}

// The ban that holds a person now (private.account_bans), or null.
function banOf(ctx, id) {
  return (
    rows(ctx, 'private.account_bans').find(
      (b) => b.person_id === id && !b.lifted_at && (!b.until || ms(b.until) > ms(ctx.now)),
    ) ?? null
  );
}
const CONTACT = 'support@getvoltrix.app';

// ---------- Booking times ----------

function busyFor(ctx, trainer, from, to) {
  const out = [];
  for (const s of rows(ctx, 'sessions')) {
    if (s.trainer_id !== trainer || s.status === 'cancelled') continue;
    const a = ms(s.starts_at);
    const b = a + (s.duration_minutes ?? 60) * 60000;
    if (b > from && a < to) out.push([a, b]);
  }
  for (const q of rows(ctx, 'booking_requests')) {
    if (q.trainer_id !== trainer || q.status !== 'pending' || ms(q.starts_at) <= ms(ctx.now)) continue;
    const a = ms(q.starts_at);
    const b = a + (q.duration_minutes ?? 60) * 60000;
    if (b > from && a < to) out.push([a, b]);
  }
  return out.sort((x, y) => x[0] - y[0]);
}

const hoursOn = (rules, dow) =>
  (Array.isArray(rules?.hours) ? rules.hours : [])
    .filter((h) => Number(h.day) === dow)
    .map((h) => [minutes(h.from), minutes(h.to)])
    .sort((a, b) => a[0] - b[0]);

// The times a client may book with a trainer (public.open_slots), or the trainer's own preview.
function openSlots(ctx, trainer, fromDay, days, length) {
  const rules = rows(ctx, 'booking_rules').find((r) => r.trainer_id === trainer);
  if (!rules) return [];
  const tz = zoneOf(ctx, trainer);
  const step = rules.step_minutes ?? 30;
  const buffer = (rules.buffer_minutes ?? 0) * 60000;
  const earliest = ms(ctx.now) + (rules.notice_minutes ?? 720) * 60000;
  const latest = ms(ctx.now) + (rules.horizon_days ?? 28) * DAY;
  const len = length ?? (rules.lengths ?? [60])[0];
  const start = fromDay ?? dayIn(ctx.now, tz);
  const busy = busyFor(ctx, trainer, zoned(start, '00:00', tz).getTime() - DAY, zoned(addDays(start, days + 1), '00:00', tz).getTime());
  const out = [];
  for (let i = 0; i < days; i += 1) {
    const day = addDays(start, i);
    for (const [from, to] of hoursOn(rules, isoDow(day))) {
      for (let m = from; m + len <= to; m += step) {
        const a = zoned(day, hhmm(m), tz).getTime();
        const b = a + len * 60000;
        if (a < earliest || a > latest) continue;
        if (busy.some(([x, y]) => a < y + buffer && b + buffer > x)) continue;
        out.push({ starts_at: ts(a), local_day: day, local_time: hhmm(m) });
      }
    }
  }
  return out;
}

function bookingInfo(ctx, trainer) {
  const link = sortBy(
    rows(ctx, 'clients').filter((c) => c.trainer_id === trainer && c.user_id === ctx.uid && c.status !== 'archived'),
    (c) => c.created_at,
  )[0];
  if (!link) return { can_book: false, reason: 'not_linked' };
  const r = rows(ctx, 'booking_rules').find((b) => b.trainer_id === trainer) ?? null;
  const p = profileOf(ctx, trainer);
  const reason =
    link.status === 'paused'
      ? 'paused'
      : !r || !r.enabled || !link.self_booking
        ? 'off'
        : !coachAccess(ctx, trainer)
          ? 'lapsed'
          : null;
  const open = reason === null;
  return {
    can_book: open,
    reason,
    client_id: link.id,
    trainer_id: trainer,
    trainer_name: p?.full_name ?? null,
    business_name: p?.business_name ?? null,
    trainer_avatar: p?.avatar_url ?? null,
    time_zone: p?.time_zone ?? null,
    today: dayIn(ctx.now, zoneOf(ctx, trainer)),
    mode: open ? r.mode : null,
    lengths: open ? r.lengths : null,
    notice_minutes: open ? r.notice_minutes : null,
    horizon_days: open ? r.horizon_days : null,
    cancel_minutes: open ? r.cancel_minutes : null,
    step_minutes: open ? r.step_minutes : null,
    max_ahead: open ? r.max_ahead : null,
    location: open ? r.location : null,
  };
}

// ---------- Clients (Voltrix Coach) ----------

function appStatus(ctx, c) {
  const users = rows(ctx, 'auth.users');
  const confirmed = (u) => u && u.email_confirmed_at !== null;
  if (c.user_id) return 'joined';
  if (c.last_user_id && !confirmed(users.find((u) => u.id === c.last_user_id))) return 'gone';
  if (c.invite_status === 'declined' || c.invite_status === 'left') return c.invite_status;
  const sameEmail = (u) => c.email && (u.email ?? '').toLowerCase() === c.email.toLowerCase();
  if (c.last_user_id) {
    const fresh = c.invite_code && c.invite_code_at && ms(c.invite_code_at) > ms(ctx.now) - 30 * DAY;
    const u = users.find((x) => x.id === c.last_user_id);
    return fresh || (u && sameEmail(u)) ? 'invited' : 'not_on_app';
  }
  if (c.email && users.some((u) => sameEmail(u) && confirmed(u))) return 'invited';
  return 'not_on_app';
}

// ---------- Announcements ----------

// The owner's announcements live now for an app (audience the app's or 'everyone', owner_centre.sql:1531), not
// stopped, newest start first, three at most; none for someone signed out.
function liveAnnouncements(ctx, app) {
  if (!ctx.uid) return [];
  const now = ms(ctx.now);
  return sortBy(
    rows(ctx, 'private.announcements').filter(
      (a) => (a.audience === app || a.audience === 'everyone') && !a.stopped_at && ms(a.starts_at) <= now && ms(a.ends_at) > now,
    ),
    desc((a) => ms(a.starts_at)),
  ).slice(0, 3);
}

// Computed fields, which PostgREST serves as columns of a table's rows (fake/server.mjs `computed`).
// public.app_status(public.clients) (round2.sql:485): the client's state on Voltrix, for the client's own trainer only
// (`c.trainer_id = auth.uid()`; anyone else gets null).
export const computed = {
  clients: {
    app_status: (row, ctx) => (ctx.uid && row.trainer_id === ctx.uid ? appStatus(ctx, row) : null),
  },
};

// public.plan_item_runs: an item runs on any day of [from, to] between its start and end.
const runs = (startsOn, endsOn, from, to) => (!startsOn || startsOn <= to) && (!endsOn || endsOn >= from);

function overviewV1(ctx, c, monday) {
  const person = c.user_id && c.trainer_id === ctx.uid ? c.user_id : null;
  const now = ms(ctx.now);
  const sess = rows(ctx, 'sessions').filter((x) => x.client_id === c.id && x.trainer_id === c.trainer_id);
  const count = (f) => sess.filter(f).length;
  const startsMs = (x) => ms(x.starts_at);
  const completed = sess.filter((x) => x.status === 'completed').map(startsMs);
  const upcoming = sess.filter((x) => x.status === 'scheduled' && startsMs(x) > now).map(startsMs);
  const lastLog = person
    ? sortBy(rows(ctx, 'workout_logs').filter((l) => l.user_id === person), desc((l) => l.finished_at))[0]
    : null;
  const items = rows(ctx, 'plan_items').filter((pi) => pi.client_id === c.id && pi.trainer_id === c.trainer_id);
  const ticks = rows(ctx, 'plan_completions').filter((pc) => person && pc.user_id === person && items.some((pi) => pi.id === pc.plan_item_id));
  const sunday = addDays(monday, 6);
  let planned = 0;
  let done = 0;
  for (const pi of items) {
    const a = rows(ctx, 'plan_assignments').find((x) => x.id === pi.assignment_id);
    const ends = [pi.ends_on, a?.ends_on].filter(Boolean).sort()[0] ?? null;
    if (!runs(pi.starts_on, ends, monday, sunday)) continue;
    const days = pi.weekdays ?? [];
    const n = days.length === 0 ? 1 : days.filter((wd) => runs(pi.starts_on, ends, addDays(monday, wd - 1), addDays(monday, wd - 1))).length;
    planned += n;
    done += Math.min(n, ticks.filter((t) => t.plan_item_id === pi.id && t.done_on >= monday && t.done_on <= sunday).length);
  }
  const program = sortBy(
    rows(ctx, 'plan_assignments').filter((a) => a.client_id === c.id && a.trainer_id === c.trainer_id && a.ends_on >= monday),
    (a) => a.starts_on,
    (a) => a.created_at,
  )[0];
  const replies = rows(ctx, 'check_in_replies');
  const checkIns = person ? rows(ctx, 'check_ins').filter((ci) => ci.user_id === person) : [];
  const open = sortBy(
    checkIns.filter((ci) => ms(ci.updated_at ?? ci.created_at) > now - 14 * DAY && !replies.some((r) => r.check_in_id === ci.id && r.trainer_id === c.trainer_id)),
    desc((ci) => ci.week_start),
  );
  return {
    client_id: c.id,
    first_name: c.first_name,
    last_name: c.last_name ?? null,
    status: c.status,
    app_status: appStatus(ctx, c),
    email: c.email ?? null,
    phone: c.phone ?? null,
    created_at: c.created_at,
    invited_at: c.invited_at ?? null,
    invite_code_at: c.invite_code_at ?? null,
    invite_shared_at: c.invite_shared_at ?? null,
    linked: person !== null,
    joined_at: person ? (c.invite_answered_at ?? null) : null,
    account_name: person ? (profileOf(ctx, person)?.full_name ?? null) : null,
    session_price_cents: c.session_price_cents ?? null,
    sessions_done: count((x) => x.status === 'completed'),
    no_shows: count((x) => x.status === 'no_show'),
    no_shows_30d: count((x) => x.status === 'no_show' && startsMs(x) > now - 30 * DAY),
    open_sessions: count(
      (x) => x.status === 'scheduled' && startsMs(x) > now - 30 * DAY && startsMs(x) + (x.duration_minutes ?? 60) * 60000 <= now,
    ),
    last_session_at: completed.length ? ts(Math.max(...completed)) : null,
    next_session_at: upcoming.length ? ts(Math.min(...upcoming)) : null,
    last_workout_on: lastLog?.day ?? null,
    last_workout_name: lastLog?.workout_name ?? null,
    last_tick_on: ticks.length ? ticks.map((t) => t.done_on).sort().at(-1) : null,
    plan_planned_week: planned,
    plan_done_week: person ? done : null,
    program_id: program?.id ?? null,
    program_name: program?.name ?? null,
    program_starts_on: program?.starts_on ?? null,
    program_weeks: program?.weeks ?? null,
    program_ends_on: program?.ends_on ?? null,
    last_check_in_week: checkIns.length ? checkIns.map((ci) => ci.week_start).sort().at(-1) : null,
    unanswered_check_ins: open.length,
    unanswered_since: open.length ? open.map((ci) => ci.updated_at ?? ci.created_at).sort()[0] : null,
    unanswered_check_in_id: open[0]?.id ?? null,
  };
}

function packState(ctx, k, chargeNoShows) {
  const sess = rows(ctx, 'sessions').filter((s) => s.pack_id === k.id);
  const used = sess.filter((s) => charged(s, chargeNoShows)).length;
  const booked = sess.filter((s) => s.status === 'scheduled').length;
  return { used, booked, left: Math.max(k.sessions_total - used - booked, 0) };
}

// What a client owes the signed-in trainer (sessions not on a pack, unpaid packs), as owed_items lists it.
function owedFor(ctx, me, clientId) {
  const out = [];
  for (const s of rows(ctx, 'sessions')) {
    if (s.client_id !== clientId || s.trainer_id !== me.id || s.pack_id || s.paid_on || !(s.price_cents > 0)) continue;
    if (!charged(s, me.charge_no_shows !== false)) continue;
    out.push({
      kind: 'session',
      id: s.id,
      day: dayIn(s.starts_at, me.time_zone ?? 'Africa/Johannesburg'),
      starts_at: s.starts_at,
      status: s.status,
      sessions: null,
      cents: s.price_cents,
      currency: s.currency ?? me.currency,
    });
  }
  for (const k of rows(ctx, 'session_packs')) {
    if (k.client_id !== clientId || k.trainer_id !== me.id || k.paid_on || !(k.price_cents > 0)) continue;
    out.push({ kind: 'pack', id: k.id, day: k.sold_on, starts_at: null, status: null, sessions: k.sessions_total, cents: k.price_cents, currency: k.currency });
  }
  return sortBy(out, (i) => i.day, (i) => i.starts_at);
}

function overviewV2(ctx, c, monday) {
  const me = profileOf(ctx, ctx.uid) ?? {};
  const meToday = today(ctx);
  const person = c.user_id && c.trainer_id === ctx.uid ? c.user_id : null;
  const hf = person ? rows(ctx, 'health_forms').find((h) => h.user_id === person) : null;
  const health = !person
    ? null
    : !hf
      ? 'missing'
      : !hf.needs_doctor
        ? 'clear'
        : c.doctor_ok_on && c.doctor_ok_on >= dayIn(hf.signed_at, me.time_zone ?? 'Africa/Johannesburg')
          ? 'doctor_ok'
          : 'doctor';
  const owed = owedFor(ctx, me, c.id);
  const mine = owed.filter((i) => i.currency === me.currency);
  const chargeNoShows = me.charge_no_shows !== false;
  const packs = rows(ctx, 'session_packs')
    .filter((k) => k.client_id === c.id && k.trainer_id === ctx.uid && (!k.expires_on || k.expires_on >= meToday))
    .map((k) => ({ ...k, ...packState(ctx, k, chargeNoShows) }));
  const pk = sortBy(
    packs,
    desc((y) => (y.left > 0 ? 1 : 0)),
    (y) => (y.left > 0 ? y.expires_on : null),
    (y) => (y.left > 0 ? y.sold_on : null),
    desc((y) => y.sold_on),
    desc((y) => y.created_at),
    (y) => y.id,
  )[0];
  return {
    ...overviewV1(ctx, c, monday),
    self_booking: c.self_booking ?? true,
    doctor_ok_on: c.doctor_ok_on ?? null,
    health,
    health_signed_at: person ? (hf?.signed_at ?? null) : null,
    owed_cents: mine.reduce((n, i) => n + i.cents, 0),
    owed_count: mine.length,
    owed_since: mine.length ? mine[0].day : null,
    owed_other: owed.some((i) => i.currency !== me.currency),
    pack_id: pk?.id ?? null,
    pack_total: pk?.sessions_total ?? null,
    pack_used: pk?.used ?? null,
    pack_booked: pk?.booked ?? null,
    pack_left: pk ? pk.left : null,
    pack_expires_on: pk?.expires_on ?? null,
    pack_paid: pk ? Boolean(pk.paid_on) : null,
    series_count: rows(ctx, 'session_series').filter(
      (ss) => ss.client_id === c.id && ss.trainer_id === ctx.uid && (!ss.ends_on || ss.ends_on >= dayIn(ctx.now, ss.time_zone ?? 'Africa/Johannesburg')),
    ).length,
    booking_requests: rows(ctx, 'booking_requests').filter(
      (q) => q.client_id === c.id && q.trainer_id === ctx.uid && q.status === 'pending' && ms(q.starts_at) > ms(ctx.now),
    ).length,
  };
}

function overview(ctx, { p_today, p_client }, row) {
  if (!ctx.uid) return [];
  const utcToday = ctx.now.toISOString().slice(0, 10);
  const day = p_today && p_today >= addDays(utcToday, -1) && p_today <= addDays(utcToday, 1) ? p_today : utcToday;
  const monday = addDays(day, -(isoDow(day) - 1));
  const list = rows(ctx, 'clients').filter(
    (c) => c.trainer_id === ctx.uid && (p_client ? c.id === p_client : c.status !== 'archived'),
  );
  return sortBy(list, (c) => (c.first_name ?? '').toLowerCase(), (c) => (c.last_name ?? '').toLowerCase(), (c) => c.id).map((c) =>
    row(ctx, c, monday),
  );
}

// ---------- Progress (both apps) ----------

function personalBests(ctx, person) {
  if (!person) return [];
  const logs = new Map(rows(ctx, 'workout_logs').filter((l) => l.user_id === person).map((l) => [l.id, l]));
  const byName = new Map();
  for (const s of rows(ctx, 'workout_sets')) {
    const log = logs.get(s.log_id);
    if (!log || !s.exercise_name) continue;
    const list = byName.get(s.exercise_name) ?? [];
    list.push({ ...s, day: log.day });
    byName.set(s.exercise_name, list);
  }
  const out = [];
  for (const [exercise, sets] of byName) {
    const weighted = sets.filter((s) => s.weight_kg > 0 && s.reps > 0);
    const heaviest = sortBy([...weighted], desc((s) => s.weight_kg), desc((s) => s.reps), (s) => s.day)[0];
    const e1rm = (s) => Math.round(s.weight_kg * (1 + s.reps / 30) * 10) / 10;
    const strongest = sortBy([...weighted], desc(e1rm), (s) => s.day)[0];
    const most = sortBy(sets.filter((s) => s.reps > 0), desc((s) => s.reps), (s) => s.day)[0];
    const days = [...new Set(sets.map((s) => s.day))].sort();
    out.push({
      exercise_name: exercise,
      best_weight_kg: heaviest?.weight_kg ?? null,
      best_weight_reps: heaviest?.reps ?? null,
      best_weight_on: heaviest?.day ?? null,
      best_e1rm_kg: strongest ? e1rm(strongest) : null,
      best_e1rm_on: strongest?.day ?? null,
      most_reps: most?.reps ?? null,
      most_reps_on: most?.day ?? null,
      last_done_on: days.at(-1) ?? null,
      times_done: new Set(sets.map((s) => s.log_id)).size,
    });
  }
  return sortBy(out, desc((r) => r.last_done_on), (r) => r.exercise_name);
}

function workoutLogs(ctx, person, before, limit) {
  if (!person) return [];
  const items = rows(ctx, 'plan_items');
  return sortBy(
    rows(ctx, 'workout_logs').filter((l) => l.user_id === person && (!before || ms(l.finished_at) < ms(before))),
    desc((l) => l.finished_at),
  )
    .slice(0, Math.min(Math.max(limit ?? 20, 1), 100))
    .map((l) => ({
      id: l.id,
      plan_item_id: l.plan_item_id ?? null,
      from_my_plan: Boolean(l.plan_item_id && items.some((pi) => pi.id === l.plan_item_id)),
      workout_name: l.workout_name ?? null,
      day: l.day,
      started_at: l.started_at ?? null,
      finished_at: l.finished_at ?? null,
      note: l.note ?? null,
      sets: sortBy(
        rows(ctx, 'workout_sets').filter((s) => s.log_id === l.id),
        (s) => s.position,
        (s) => s.set_number,
      ).map((s) => ({ position: s.position, exercise_name: s.exercise_name, set_number: s.set_number, weight_kg: s.weight_kg ?? null, reps: s.reps ?? null })),
    }));
}

const inRange = (day, from, to) => (!from || day >= from) && (!to || day <= to);

function checkInsOf(ctx, person, limit) {
  if (!person) return [];
  return sortBy(rows(ctx, 'check_ins').filter((ci) => ci.user_id === person), desc((ci) => ci.week_start)).slice(0, limit ?? 12);
}
const checkInFields = (ci) => ({
  id: ci.id,
  week_start: ci.week_start,
  rating: ci.rating ?? null,
  energy: ci.energy ?? null,
  sleep: ci.sleep ?? null,
  stress: ci.stress ?? null,
  wins: ci.wins ?? null,
  struggles: ci.struggles ?? null,
  weight_kg: ci.weight_kg ?? null,
  created_at: ci.created_at,
  updated_at: ci.updated_at,
});

// ---------- Posts ----------

function postCounts(ctx, post) {
  return {
    like_count: rows(ctx, 'post_likes').filter((l) => l.post_id === post.id).length,
    comment_count: rows(ctx, 'post_comments').filter((c) => c.post_id === post.id && !c.hidden).length,
    liked_by_me: rows(ctx, 'post_likes').some((l) => l.post_id === post.id && l.user_id === ctx.uid),
  };
}
const blockedWith = (ctx, other) =>
  rows(ctx, 'user_blocks').some(
    (b) => (b.blocker_id === ctx.uid && b.blocked_id === other) || (b.blocker_id === other && b.blocked_id === ctx.uid),
  );
function reelRow(ctx, p, withComments) {
  const a = profileOf(ctx, p.author_id);
  const counts = postCounts(ctx, p);
  const row = {
    id: p.id,
    author_id: p.author_id,
    author_name: fullName(a) ?? a?.business_name ?? null,
    author_avatar: a?.avatar_url ?? null,
    media_path: p.media_path,
    caption: p.caption ?? null,
    duration_seconds: p.duration_seconds ?? null,
    created_at: p.created_at,
    like_count: counts.like_count,
    liked_by_me: counts.liked_by_me,
    is_mine: p.author_id === ctx.uid,
  };
  if (withComments) row.comment_count = counts.comment_count;
  return row;
}
const visiblePosts = (ctx, kind) =>
  rows(ctx, 'posts').filter((p) => p.kind === kind && !p.hidden && !blockedWith(ctx, p.author_id));

function feedReels(ctx, before, withComments) {
  return sortBy(
    visiblePosts(ctx, 'reel').filter((p) => !before || ms(p.created_at) < ms(before)),
    desc((p) => p.created_at),
  )
    .slice(0, 20)
    .map((p) => reelRow(ctx, p, withComments));
}

// ---------- Settings ----------

function notificationSettings(ctx, app) {
  const s = rows(ctx, 'notification_settings').find((x) => x.person_id === ctx.uid && x.app === app) ?? {};
  const time = (v, d) => (v ?? d).slice(0, 5);
  return {
    messages: s.messages ?? true,
    calls: s.calls ?? true,
    bookings: s.bookings ?? true,
    updates: s.updates ?? true,
    message_text: s.message_text ?? true,
    quiet: s.quiet ?? false,
    quiet_from: time(s.quiet_from, '22:00'),
    quiet_to: time(s.quiet_to, '06:00'),
    ring_in_quiet: s.ring_in_quiet ?? true,
  };
}

function calendarFeed(ctx) {
  return rows(ctx, 'private.calendar_feeds').find((f) => f.user_id === ctx.uid) ?? null;
}
const feedJson = (f) => ({ token: f?.token ?? null, created_at: f?.created_at ?? null, last_used_at: f?.last_used_at ?? null });
const feedToken = (ctx) => `e2efeed${ctx.db.newId().replace(/-/g, '').slice(-20)}`;

export const HEALTH_QUESTIONS = [
  ['heart', 'Has a doctor ever told you that you have a heart condition or high blood pressure?'],
  ['chest_pain', 'Do you feel pain, tightness or pressure in your chest, at rest or when you are active?'],
  ['dizzy', 'In the last 12 months, have you fainted, or lost your balance because you felt dizzy?'],
  ['condition', 'Do you have another long-term medical condition, such as diabetes, asthma, epilepsy, or a lung or kidney condition?'],
  ['medicine', 'Do you take prescribed medicine for a long-term condition?'],
  ['joints', 'Do you have a bone, joint or muscle problem (your back, knees, hips or shoulders, for example) that exercise could make worse?'],
  ['supervised', 'Has a doctor told you to limit how active you are, or to exercise only with medical supervision?'],
  ['pregnant', 'Are you pregnant, or have you given birth in the last 6 months?'],
];

// The version of the Terms and Privacy Policy the apps ask people to accept (current_terms_version()).
export const TERMS = '2026-10-13';

// One report about a post, comment, person, photo or profile (private.reports), counted when made again.
function report(ctx, kind, target, reason, note) {
  signedIn(ctx);
  const list = rows(ctx, 'private.reports');
  let row = list.find((r) => r.target_kind === kind && r.target_id === target && r.status === 'open');
  if (!row) {
    row = { id: newId(ctx), target_kind: kind, target_id: target, subject_id: null, snapshot: {}, reasons: [], report_count: 0, urgent: false, status: 'open', first_at: nowTs(ctx) };
    list.push(row);
  }
  if (reason && !row.reasons.includes(reason)) row.reasons.push(reason);
  row.report_count += 1;
  row.last_at = nowTs(ctx);
  row.decision_note = note ?? row.decision_note ?? null;
  return row;
}

// What call_payload() answers for a call (20261008150000_chat_and_calls.sql): the call's row, with each person's
// name as the other sees it (the server's stand-in words when there is none, DESIGN 7.8), their pictures, and the
// role of the person called. The calls states of e2e/fixtures/shared-chat.mjs broadcast it too, as announce_call does.
export function callPayload(db, row) {
  const link = db.rows('clients').find((c) => c.id === row.chat_id);
  const profile = (who) => db.rows('profiles').find((p) => p.id === who) ?? {};
  const trainer = profile(link.trainer_id);
  const client = profile(link.user_id);
  const text = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);
  const nameOf = (who) =>
    who === link.trainer_id
      ? (text(trainer.full_name) ?? trainer.business_name ?? 'Your trainer')
      : (text([link.first_name, link.last_name].filter((x) => x !== null && x !== undefined).join(' ')) ?? client.full_name ?? 'Client');
  const avatarOf = (who) => (who === link.trainer_id ? trainer.avatar_url : client.avatar_url) ?? null;
  return {
    ...row,
    callee_role: row.callee_id === link.trainer_id ? 'trainer' : 'client',
    caller_name: nameOf(row.caller_id),
    caller_avatar: avatarOf(row.caller_id),
    callee_name: nameOf(row.callee_id),
    callee_avatar: avatarOf(row.callee_id),
  };
}

// finish_call(): ends a call that is still ringing or going and adds its line to the chat (read at once when it was
// ended or declined); a call already over stays as it is. The database also announces the call to both people's
// inboxes (announce_call); the fake sends only the broadcasts a state asks for (fake/realtime.mjs).
function finishCall(ctx, call, status) {
  if (call.status !== 'ringing' && call.status !== 'accepted') return call;
  const now = nowTs(ctx);
  Object.assign(call, { status, ended_at: now });
  rows(ctx, 'messages').push(
    ctx.db.withDefaults(
      'messages',
      { chat_id: call.chat_id, sender_id: call.caller_id, kind: 'call', call_id: call.id, read_at: status === 'ended' || status === 'declined' ? now : null },
      ctx,
    ),
  );
  return call;
}
const live = (k) => k.status === 'ringing' || k.status === 'accepted';
const MINUTE = 60000;

// The reason report_content files a post or comment report under, of the six post_reports and comment_reports keep
// (20261015090000_owner_centre.sql); a reason not listed is refused.
const OLDER_REASON = {
  spam: 'spam',
  scam: 'spam',
  nudity: 'nudity',
  intimate_image: 'nudity',
  violence: 'violence',
  threat: 'violence',
  hate: 'hate',
  bullying: 'bullying',
  harassment: 'bullying',
  child_safety: 'other',
  false_claims: 'other',
  copyright: 'other',
  dangerous: 'other',
  self_harm: 'other',
  impersonation: 'other',
  underage: 'other',
  other: 'other',
};

// ---------- The functions ----------

export const rpc = {
  // Both apps.
  my_account_status: (_a, ctx) => {
    if (!ctx.uid) return { status: 'signed_out', contact: CONTACT };
    const b = banOf(ctx, ctx.uid);
    if (b) {
      return { status: 'suspended', permanent: !b.until, reason: b.reason, reason_code: b.reason_code, since: b.created_at, until: b.until ?? null, contact: CONTACT };
    }
    return { status: 'active', owner: Boolean(profileOf(ctx, ctx.uid)?.is_admin), contact: CONTACT };
  },
  my_notices: (_a, ctx) =>
    ctx.uid
      ? sortBy(rows(ctx, 'private.owner_notices').filter((n) => n.person_id === ctx.uid), desc((n) => n.created_at)).map((n) => ({
          id: n.id,
          kind: n.kind,
          title: n.title ?? null,
          body: n.body ?? null,
          ref: n.ref ?? null,
          created_at: n.created_at,
          seen_at: n.seen_at ?? null,
        }))
      : [],
  notices_seen: ({ p_ids }, ctx) => {
    let n = 0;
    for (const row of rows(ctx, 'private.owner_notices')) {
      if (row.person_id === ctx.uid && (p_ids ?? []).includes(row.id) && !row.seen_at) {
        row.seen_at = nowTs(ctx);
        n += 1;
      }
    }
    return n;
  },
  // owner_centre.sql:1548-1563: what this app shows now, newest first, three at most.
  current_announcements: ({ p_app }, ctx) =>
    liveAnnouncements(ctx, p_app).map((a) => ({ id: a.id, title: a.title, body: a.body, starts_at: ts(a.starts_at), ends_at: ts(a.ends_at) })),
  // 20261203130000_release_c_announcements.sql:153-180: the same rows, each in the caller's language
  // (profiles.locale) when the owner wrote a translation for exactly that language, else the English; locale is the
  // language of the words ('en' for the English).
  current_announcements_v2: ({ p_app }, ctx) => {
    const locale = profileOf(ctx, ctx.uid)?.locale ?? null;
    return liveAnnouncements(ctx, p_app).map((a) => {
      const words = locale ? a.translations?.[locale] : undefined;
      return {
        id: a.id,
        title: words?.title ?? a.title,
        body: words?.body ?? a.body,
        starts_at: ts(a.starts_at),
        ends_at: ts(a.ends_at),
        locale: words ? locale : 'en',
      };
    });
  },
  my_chats: ({ p_as }, ctx) => {
    if (!ctx.uid) return [];
    const list = rows(ctx, 'clients').filter(
      (c) =>
        c.status !== 'archived' &&
        c.user_id &&
        profileOf(ctx, c.trainer_id) &&
        profileOf(ctx, c.user_id) &&
        ((p_as === 'trainer' && c.trainer_id === ctx.uid) || (p_as === 'client' && c.user_id === ctx.uid)),
    );
    const out = list.map((c) => {
      const tp = profileOf(ctx, c.trainer_id);
      const cp = profileOf(ctx, c.user_id);
      const msgs = rows(ctx, 'messages').filter((m) => m.chat_id === c.id);
      const m = sortBy([...msgs], desc((x) => x.created_at))[0] ?? null;
      const k = m?.call_id ? rows(ctx, 'calls').find((x) => x.id === m.call_id) : null;
      return {
        chat_id: c.id,
        other_id: p_as === 'trainer' ? c.user_id : c.trainer_id,
        other_name:
          p_as === 'trainer'
            ? [c.first_name, c.last_name].filter(Boolean).join(' ').trim() || cp.full_name || 'Client'
            : (tp.full_name ?? '').trim() || tp.business_name || 'Your trainer',
        other_avatar: p_as === 'trainer' ? (cp.avatar_url ?? null) : (tp.avatar_url ?? null),
        last_id: m?.id ?? null,
        last_kind: m?.kind ?? null,
        last_body: m?.body ?? null,
        last_sender_id: m?.sender_id ?? null,
        last_read_at: m?.read_at ?? null,
        last_at: m?.created_at ?? null,
        last_call_video: k ? k.video : null,
        last_call_status: k ? k.status : null,
        last_call_answered_at: k?.answered_at ?? null,
        last_call_ended_at: k?.ended_at ?? null,
        unread: msgs.filter((x) => x.sender_id !== ctx.uid && !x.read_at).length,
        _at: m?.created_at ?? c.created_at,
      };
    });
    return sortBy(out, desc((r) => r._at)).map(({ _at, ...r }) => r);
  },
  mark_chat_read: ({ p_chat }, ctx) => {
    let n = 0;
    for (const m of rows(ctx, 'messages')) {
      if (m.chat_id === p_chat && m.sender_id !== ctx.uid && !m.read_at) {
        m.read_at = nowTs(ctx);
        n += 1;
      }
    }
    return n;
  },
  // Nothing happened while the app was away: the inbox is complete and has nothing new.
  my_inbox_since: ({ p_seconds }) => ({ complete: true, seconds: Math.min(Math.max(p_seconds ?? 0, 0), 86400), kinds: {} }),
  my_chat_photos: (_a, ctx) =>
    rows(ctx, 'messages')
      .filter((m) => m.kind === 'image' && m.media_path && myChatIds(ctx).has(m.chat_id))
      .map((m) => m.media_path),
  my_blocks: (_a, ctx) =>
    sortBy(rows(ctx, 'user_blocks').filter((b) => b.blocker_id === ctx.uid), desc((b) => b.created_at)).map((b) => {
      const p = profileOf(ctx, b.blocked_id);
      return { blocked_id: b.blocked_id, name: fullName(p) ?? p?.business_name ?? null, avatar_url: p?.avatar_url ?? null, created_at: b.created_at };
    }),
  paused_people: ({ p_ids }, ctx) =>
    (p_ids ?? [])
      .filter((id) => banOf(ctx, id))
      .map((id) => ({ id })),
  verified_trainers: (_a, ctx) =>
    rows(ctx, 'private.trainer_flags')
      .filter((f) => f.verified_at && !f.hidden_at && !banOf(ctx, f.trainer_id))
      .map((f) => ({ id: f.trainer_id })),
  my_notification_settings: ({ p_app }, ctx) => {
    signedIn(ctx);
    if (p_app !== 'coach' && p_app !== 'client') ctx.refuse('generic', { sentence: 'Unknown app.' });
    return notificationSettings(ctx, p_app);
  },
  save_notification_settings: ({ p_app, p_changes }, ctx) => {
    signedIn(ctx);
    const list = rows(ctx, 'notification_settings');
    let row = list.find((x) => x.person_id === ctx.uid && x.app === p_app);
    if (!row) {
      row = { person_id: ctx.uid, app: p_app };
      list.push(row);
    }
    Object.assign(row, p_changes ?? {}, { updated_at: nowTs(ctx) });
    return notificationSettings(ctx, p_app);
  },
  calendar_link: ({ p_make }, ctx) => {
    signedIn(ctx);
    let f = calendarFeed(ctx);
    if ((!f || !f.token) && p_make) {
      f = { user_id: ctx.uid, token: feedToken(ctx), created_at: nowTs(ctx), last_used_at: null };
      rows(ctx, 'private.calendar_feeds').push(f);
    }
    return feedJson(f);
  },
  reset_calendar_link: (_a, ctx) => {
    signedIn(ctx);
    const list = rows(ctx, 'private.calendar_feeds');
    const i = list.findIndex((f) => f.user_id === ctx.uid);
    if (i >= 0) list.splice(i, 1);
    const f = { user_id: ctx.uid, token: feedToken(ctx), created_at: nowTs(ctx), last_used_at: null };
    list.push(f);
    return feedJson(f);
  },
  calendar_link_off: (_a, ctx) => {
    signedIn(ctx);
    const list = rows(ctx, 'private.calendar_feeds');
    const i = list.findIndex((f) => f.user_id === ctx.uid);
    if (i >= 0) list.splice(i, 1);
    return feedJson(null);
  },
  register_push_device: (_a, ctx) => newId(ctx),
  forget_push_device: () => true,
  accept_terms: ({ p_terms }, ctx) => {
    const p = profileOf(ctx, signedIn(ctx));
    p.terms_version = p_terms?.version ?? TERMS;
    p.terms_accepted_at = nowTs(ctx);
    return { version: p.terms_version, accepted_at: p.terms_accepted_at };
  },
  // Whether this report is new: one per person and post or comment (post_reports, comment_reports, which keep the
  // nearest of their six reasons), counted in private.reports when it is.
  report_content: ({ p_kind, p_target, p_reason, p_note }, ctx) => {
    const me = signedIn(ctx);
    const older = OLDER_REASON[p_reason];
    if (!older) ctx.refuse('chooseReason');
    if (p_kind !== 'post' && p_kind !== 'comment') ctx.refuse('chooseReport');
    const [table, column] = p_kind === 'comment' ? ['comment_reports', 'comment_id'] : ['post_reports', 'post_id'];
    const mine = rows(ctx, table);
    if (mine.some((r) => r[column] === p_target && r.reporter_id === me)) return { reported: false };
    mine.push(ctx.db.withDefaults(table, { [column]: p_target, reporter_id: me, reason: older }, ctx));
    report(ctx, p_kind, p_target, p_reason, p_note);
    return { reported: true };
  },
  report_person: ({ p_person, p_reason, p_note }, ctx) => {
    report(ctx, 'person', p_person, p_reason, p_note);
    return null;
  },
  // start_call (20261008150000_chat_and_calls.sql): first ends the calls that cannot still be going (the caller's own,
  // one that rang over a minute, one on for over 4 hours), then rings, or answers busy when the person called is on
  // another call.
  start_call: ({ p_chat, p_video }, ctx) => {
    const me = signedIn(ctx);
    const link = rows(ctx, 'clients').find((c) => c.id === p_chat && c.user_id && c.status !== 'archived' && (c.trainer_id === me || c.user_id === me));
    if (!link) ctx.refuse('generic', { code: '42501', status: 403, sentence: 'You can only call people you chat with' });
    if (link.trainer_id === link.user_id) ctx.refuse('cantCallYourself');
    const other = link.trainer_id === me ? link.user_id : link.trainer_id;
    const now = ms(ctx.now);
    const calls = rows(ctx, 'calls');
    for (const k of calls.filter((x) => live(x) && [x.caller_id, x.callee_id].some((p) => p === me || p === other))) {
      const stale =
        k.caller_id === me ||
        k.callee_id === me ||
        (k.status === 'ringing' && ms(k.created_at) < now - MINUTE) ||
        (k.status === 'accepted' && ms(k.answered_at) < now - 240 * MINUTE);
      if (stale) finishCall(ctx, k, k.status === 'accepted' ? 'ended' : k.caller_id === me ? 'cancelled' : 'missed');
    }
    const call = { id: newId(ctx), chat_id: p_chat, caller_id: me, callee_id: other, video: Boolean(p_video), status: 'ringing', created_at: nowTs(ctx), answered_at: null, ended_at: null };
    calls.push(call);
    if (calls.some((k) => k.id !== call.id && live(k) && (k.caller_id === other || k.callee_id === other))) finishCall(ctx, call, 'busy');
    return callPayload(ctx.db, call);
  },
  // update_call (20261016220000_hang_up_ends_answered_call.sql): accept, decline, cancel, missed and end, each
  // changing the call only in the states it may; the call as it is now, changed or not.
  update_call: ({ p_call, p_action }, ctx) => {
    const me = ctx.uid;
    const call = rows(ctx, 'calls').find((x) => x.id === p_call && (x.caller_id === me || x.callee_id === me));
    if (!call) ctx.refuse('generic', { code: '42501', status: 403, sentence: 'Call not found' });
    if (p_action === 'accept') {
      let here = false;
      if (call.callee_id === me && call.status === 'ringing') {
        if (ms(call.created_at) < ms(ctx.now) - MINUTE) finishCall(ctx, call, 'missed');
        else {
          Object.assign(call, { status: 'accepted', answered_at: nowTs(ctx) });
          here = true;
        }
      }
      return { ...callPayload(ctx.db, call), answered_here: here };
    }
    if (p_action === 'decline') {
      if (call.callee_id === me && call.status === 'ringing') finishCall(ctx, call, 'declined');
    } else if (p_action === 'cancel' || p_action === 'missed') {
      if (call.caller_id === me && call.status === 'ringing') finishCall(ctx, call, p_action === 'missed' ? 'missed' : 'cancelled');
      // The caller hung up just as the call was answered: that ends it for both people.
      else if (p_action === 'cancel' && call.caller_id === me && call.status === 'accepted') finishCall(ctx, call, 'ended');
    } else if (p_action === 'end') {
      if (call.status === 'accepted') finishCall(ctx, call, 'ended');
      else if (call.status === 'ringing') finishCall(ctx, call, call.caller_id === me ? 'cancelled' : 'declined');
    } else ctx.refuse('generic', { sentence: `Unknown call action ${p_action}` });
    return callPayload(ctx.db, call);
  },
  feed_stories: (_a, ctx) =>
    sortBy(
      visiblePosts(ctx, 'story').filter((p) => !p.expires_at || ms(p.expires_at) > ms(ctx.now)),
      desc((p) => p.author_id === ctx.uid),
      (p) => p.author_id,
      (p) => p.created_at,
    ).map((p) => {
      const a = profileOf(ctx, p.author_id);
      return {
        id: p.id,
        author_id: p.author_id,
        author_name: fullName(a) ?? a?.business_name ?? null,
        author_avatar: a?.avatar_url ?? null,
        media_path: p.media_path,
        media_type: p.media_type,
        duration_seconds: p.duration_seconds ?? null,
        created_at: p.created_at,
        is_mine: p.author_id === ctx.uid,
      };
    }),
  feed_reels: ({ before }, ctx) => feedReels(ctx, before, false),
  feed_reels_v2: ({ before }, ctx) => feedReels(ctx, before, true),
  reels_by_ids: ({ p_ids }, ctx) =>
    visiblePosts(ctx, 'reel')
      .filter((p) => (p_ids ?? []).includes(p.id))
      .map((p) => reelRow(ctx, p, true)),
  post_counts: ({ p_ids }, ctx) =>
    rows(ctx, 'posts')
      .filter((p) => (p_ids ?? []).includes(p.id))
      .map((p) => ({ post_id: p.id, ...postCounts(ctx, p) })),
  post_likers: ({ p_post }, ctx) =>
    sortBy(rows(ctx, 'post_likes').filter((l) => l.post_id === p_post), desc((l) => l.created_at)).map((l) => {
      const p = profileOf(ctx, l.user_id);
      return { user_id: l.user_id, name: fullName(p) ?? p?.business_name ?? null, avatar_url: p?.avatar_url ?? null, created_at: l.created_at };
    }),
  post_comments_for: ({ p_post, p_before }, ctx) => {
    const post = rows(ctx, 'posts').find((p) => p.id === p_post);
    return sortBy(
      rows(ctx, 'post_comments').filter((c) => c.post_id === p_post && !c.hidden && (!p_before || ms(c.created_at) < ms(p_before))),
      desc((c) => c.created_at),
    )
      .slice(0, 30)
      .map((c) => {
        const a = profileOf(ctx, c.author_id);
        return {
          id: c.id,
          post_id: c.post_id,
          author_id: c.author_id,
          author_name: fullName(a) ?? a?.business_name ?? null,
          author_avatar: a?.avatar_url ?? null,
          body: c.body,
          created_at: c.created_at,
          is_mine: c.author_id === ctx.uid,
          can_delete: c.author_id === ctx.uid || post?.author_id === ctx.uid,
        };
      });
  },
  health_questions: ({ p_version }) =>
    (p_version ?? 1) === 1 ? HEALTH_QUESTIONS.map(([key, question], i) => ({ key, position: i + 1, question })) : [],

  // Voltrix Coach.
  clients_overview: (args, ctx) => overview(ctx, args, overviewV1),
  clients_overview_v2: (args, ctx) => overview(ctx, args, overviewV2),
  booking_requests_for_me: (_a, ctx) =>
    sortBy(
      rows(ctx, 'booking_requests').filter(
        (q) => q.trainer_id === ctx.uid && (q.status === 'pending' || ms(q.answered_at ?? 0) > ms(ctx.now) - 7 * DAY),
      ),
      (q) => q.starts_at,
    ).map((q) => {
      const c = rows(ctx, 'clients').find((x) => x.id === q.client_id);
      const a = ms(q.starts_at);
      const b = a + q.duration_minutes * 60000;
      return {
        id: q.id,
        client_id: q.client_id,
        first_name: c?.first_name ?? null,
        last_name: c?.last_name ?? null,
        starts_at: q.starts_at,
        duration_minutes: q.duration_minutes,
        note: q.note ?? null,
        status: q.status,
        created_at: q.created_at,
        answered_at: q.answered_at ?? null,
        session_id: q.session_id ?? null,
        clashes: rows(ctx, 'sessions').some(
          (s) => s.trainer_id === ctx.uid && s.status !== 'cancelled' && ms(s.starts_at) < b && ms(s.starts_at) + s.duration_minutes * 60000 > a,
        ),
      };
    }),
  training_requests_for_me: (_a, ctx) =>
    sortBy(
      rows(ctx, 'training_requests').filter((q) => q.trainer_id === ctx.uid),
      desc((q) => q.created_at),
    ).map((q) => {
      const p = profileOf(ctx, q.user_id);
      return {
        id: q.id,
        user_id: q.user_id,
        full_name: p?.full_name ?? null,
        avatar_url: p?.avatar_url ?? null,
        note: q.note ?? null,
        phone: q.phone ?? null,
        status: q.status,
        created_at: q.created_at,
        answered_at: q.answered_at ?? null,
        client_id: q.client_id ?? null,
        email: authUser(ctx, q.user_id)?.email ?? null,
      };
    }),
  // Repeating sessions are made 8 weeks ahead; the base fixtures have no series, so nothing is added.
  extend_series: () => 0,
  money_totals: ({ p_from, p_to }, ctx) => {
    const me = profileOf(ctx, signedIn(ctx));
    const chargeNoShows = me.charge_no_shows !== false;
    const inside = (d) => ms(d) >= ms(p_from) && ms(d) < ms(p_to);
    const by = new Map();
    const totals = (cur) => {
      if (!by.has(cur)) {
        by.set(cur, {
          currency: cur,
          earned_cents: 0,
          session_cents: 0,
          pack_cents: 0,
          pack_sessions: 0,
          unpriced: 0,
          ahead_cents: 0,
          received_cents: 0,
          owed_cents: 0,
          packs_sold: 0,
          packs_sold_cents: 0,
          expired_sessions: 0,
          expired_cents: 0,
        });
      }
      return by.get(cur);
    };
    const packs = rows(ctx, 'session_packs').filter((k) => k.trainer_id === me.id);
    for (const s of rows(ctx, 'sessions')) {
      if (s.trainer_id !== me.id || !inside(s.starts_at) || s.status === 'cancelled') continue;
      const pack = s.pack_id ? packs.find((k) => k.id === s.pack_id) : null;
      const t = totals(pack?.currency ?? s.currency ?? me.currency);
      if (s.status === 'scheduled') {
        if (ms(s.starts_at) > ms(ctx.now) && !pack) t.ahead_cents += s.price_cents ?? 0;
        continue;
      }
      if (!charged(s, chargeNoShows)) continue;
      if (pack) {
        const each = Math.round(pack.price_cents / pack.sessions_total);
        t.pack_sessions += 1;
        t.pack_cents += each;
      } else if (s.price_cents === null || s.price_cents === undefined) t.unpriced += 1;
      else {
        t.session_cents += s.price_cents;
        if (s.paid_on) t.received_cents += s.price_cents;
        else t.owed_cents += s.price_cents;
      }
    }
    for (const k of packs) {
      if (!inside(zoned(k.sold_on, '00:00', me.time_zone ?? 'Africa/Johannesburg'))) continue;
      const t = totals(k.currency);
      t.packs_sold += 1;
      t.packs_sold_cents += k.price_cents;
      if (k.paid_on) t.received_cents += k.price_cents;
      else t.owed_cents += k.price_cents;
    }
    for (const t of by.values()) t.earned_cents = t.session_cents + t.pack_cents;
    return sortBy([...by.values()], (t) => (t.currency === me.currency ? 0 : 1), (t) => t.currency);
  },
  session_totals: ({ p_from, p_to, p_client }, ctx) => {
    const me = signedIn(ctx);
    const groups = new Map();
    for (const s of rows(ctx, 'sessions')) {
      if (s.trainer_id !== me || ms(s.starts_at) < ms(p_from) || ms(s.starts_at) >= ms(p_to)) continue;
      if (p_client && s.client_id !== p_client) continue;
      const past = ms(s.starts_at) < ms(ctx.now);
      const key = `${s.status}|${past}|${s.currency ?? ''}`;
      const g = groups.get(key) ?? { status: s.status, past, currency: s.currency ?? null, sessions: 0, unpriced: 0, cents: 0 };
      g.sessions += 1;
      if (s.price_cents === null || s.price_cents === undefined) g.unpriced += 1;
      else g.cents += s.price_cents;
      groups.set(key, g);
    }
    return sortBy([...groups.values()], (g) => g.status, (g) => g.past, (g) => g.currency);
  },
  client_packs: ({ p_client }, ctx) => {
    const me = profileOf(ctx, signedIn(ctx));
    return sortBy(
      rows(ctx, 'session_packs').filter((k) => k.trainer_id === me.id && (!p_client || k.client_id === p_client)),
      desc((k) => k.sold_on),
      desc((k) => k.created_at),
    ).map((k) => {
      const st = packState(ctx, k, me.charge_no_shows !== false);
      return {
        id: k.id,
        client_id: k.client_id,
        sessions_total: k.sessions_total,
        used: st.used,
        booked: st.booked,
        sessions_left: st.left,
        price_cents: k.price_cents,
        currency: k.currency,
        sold_on: k.sold_on,
        expires_on: k.expires_on ?? null,
        ended: st.left === 0 || Boolean(k.expires_on && k.expires_on < today(ctx)),
        paid_on: k.paid_on ?? null,
        paid_method: k.paid_method ?? null,
        note: k.note ?? null,
      };
    });
  },
  owed_items: ({ p_client }, ctx) => owedFor(ctx, profileOf(ctx, signedIn(ctx)), p_client),
  archived_owing: (_a, ctx) => {
    const me = profileOf(ctx, signedIn(ctx));
    return rows(ctx, 'clients')
      .filter((c) => c.trainer_id === me.id && c.status === 'archived' && owedFor(ctx, me, c.id).length)
      .map((c) => c.id);
  },
  client_health_form: ({ p_client }, ctx) => {
    const h = rows(ctx, 'health_forms').find((x) => x.user_id === coachedUser(ctx, p_client));
    if (!h) return null;
    const { user_id: _drop, ...rest } = h;
    return rest;
  },
  booking_preview: ({ p_from, p_days, p_minutes }, ctx) => openSlots(ctx, signedIn(ctx), p_from, p_days ?? 7, p_minutes),
  series_clashes: () => [],
  fill_session_prices: () => 0,
  client_body_weights: ({ p_client, p_from, p_to }, ctx) =>
    sortBy(rows(ctx, 'body_weights').filter((w) => w.user_id === coachedUser(ctx, p_client) && inRange(w.day, p_from, p_to)), (w) => w.day).map(
      (w) => ({ day: w.day, weight_kg: w.weight_kg }),
    ),
  client_check_ins: ({ p_client, p_limit }, ctx) =>
    checkInsOf(ctx, coachedUser(ctx, p_client), p_limit).map((ci) => {
      const r = rows(ctx, 'check_in_replies').find((x) => x.check_in_id === ci.id && x.trainer_id === ctx.uid);
      return { ...checkInFields(ci), my_reply: r?.body ?? null, my_reply_at: r?.updated_at ?? null };
    }),
  client_food_diary: ({ p_client, p_from, p_to }, ctx) =>
    sortBy(
      rows(ctx, 'food_diary').filter((f) => f.user_id === coachedUser(ctx, p_client) && inRange(f.day, p_from, p_to)),
      (f) => f.day,
      (f) => f.created_at,
    ).map((f) => ({
      id: f.id,
      day: f.day,
      meal: f.meal,
      name: f.name,
      brand: f.brand ?? null,
      amount: f.amount ?? null,
      unit: f.unit ?? null,
      kcal: f.kcal ?? null,
      protein: f.protein ?? null,
      carbs: f.carbs ?? null,
      fat: f.fat ?? null,
      created_at: f.created_at,
    })),
  client_habit_targets: ({ p_client }, ctx) =>
    rows(ctx, 'habit_targets')
      .filter((t) => t.user_id === coachedUser(ctx, p_client))
      .map((t) => ({ water_ml: t.water_ml ?? null, steps: t.steps ?? null, sleep_minutes: t.sleep_minutes ?? null })),
  client_habits: ({ p_client, p_from, p_to }, ctx) =>
    sortBy(rows(ctx, 'habit_days').filter((h) => h.user_id === coachedUser(ctx, p_client) && inRange(h.day, p_from, p_to)), (h) => h.day).map(
      (h) => ({
        day: h.day,
        water_ml: h.water_ml ?? null,
        steps: h.steps ?? null,
        sleep_minutes: h.sleep_minutes ?? null,
        // 20261217140000_health_steps.sql: where the day's steps came from, and when the phone last sent them.
        steps_source: h.steps_source ?? 'manual',
        steps_synced_at: h.steps_synced_at ?? null,
      }),
    ),
  client_measurements: ({ p_client, p_from, p_to }, ctx) =>
    sortBy(rows(ctx, 'body_measurements').filter((m) => m.user_id === coachedUser(ctx, p_client) && inRange(m.day, p_from, p_to)), (m) => m.day).map(
      (m) => ({
        day: m.day,
        waist_cm: m.waist_cm ?? null,
        hips_cm: m.hips_cm ?? null,
        chest_cm: m.chest_cm ?? null,
        arm_cm: m.arm_cm ?? null,
        thigh_cm: m.thigh_cm ?? null,
      }),
    ),
  client_personal_bests: ({ p_client }, ctx) => personalBests(ctx, coachedUser(ctx, p_client)),
  client_progress_photos: ({ p_client, p_limit }, ctx) =>
    sortBy(rows(ctx, 'progress_photos').filter((p) => p.user_id === coachedUser(ctx, p_client)), desc((p) => p.day))
      .slice(0, p_limit ?? 30)
      .map((p) => ({ id: p.id, day: p.day, pose: p.pose, path: p.path, width: p.width ?? null, height: p.height ?? null })),
  client_records: () => [],
  client_workout_logs: ({ p_client, p_before, p_limit }, ctx) => workoutLogs(ctx, coachedUser(ctx, p_client), p_before, p_limit),
  workout_videos_in_use: () => [],
  invite_code: ({ p_client }, ctx) => {
    const c = ownLink(ctx, p_client);
    if (!c) ctx.refuse('clientCantInvited');
    c.invite_code ??= `E2E${ctx.db.newId().slice(-5).toUpperCase()}`;
    c.invite_code_at = nowTs(ctx);
    return c.invite_code;
  },
  invite_shared: ({ p_client }, ctx) => {
    const c = ownLink(ctx, p_client);
    if (c) c.invite_shared_at = nowTs(ctx);
    return nowTs(ctx);
  },
  invite_client_again: ({ p_client }, ctx) => {
    const c = ownLink(ctx, p_client);
    if (c) Object.assign(c, { invite_status: 'waiting', invited_at: nowTs(ctx), invite_answered_at: null });
    return null;
  },
  set_trainer_visibility: ({ p_ghost, p_show_week }, ctx) => {
    const p = profileOf(ctx, signedIn(ctx));
    if (p_ghost !== null && p_ghost !== undefined) p.ghost = p_ghost;
    if (p_show_week !== null && p_show_week !== undefined) p.show_week = p_show_week;
    return { ghost: p.ghost ?? false, show_week: p.show_week ?? true };
  },
  start_my_trial: (_a, ctx) => {
    const p = profileOf(ctx, signedIn(ctx));
    p.trial_ends_at ??= ts(ms(ctx.now) + 14 * DAY);
    return p.trial_ends_at;
  },
  delete_my_account: () => null,
  set_paid: ({ p_sessions, p_packs, p_paid_on, p_method }, ctx) => {
    let n = 0;
    for (const s of rows(ctx, 'sessions')) {
      if (s.trainer_id === ctx.uid && (p_sessions ?? []).includes(s.id)) {
        Object.assign(s, { paid_on: p_paid_on, paid_method: p_method ?? null });
        n += 1;
      }
    }
    for (const k of rows(ctx, 'session_packs')) {
      if (k.trainer_id === ctx.uid && (p_packs ?? []).includes(k.id)) {
        Object.assign(k, { paid_on: p_paid_on, paid_method: p_method ?? null });
        n += 1;
      }
    }
    return n;
  },
  sell_pack: ({ p_client, p_sessions, p_price_cents, p_expires_on, p_paid_on, p_paid_method, p_note }, ctx) => {
    const me = profileOf(ctx, signedIn(ctx));
    const pack = ctx.db.withDefaults(
      'session_packs',
      {
        trainer_id: me.id,
        client_id: p_client,
        sessions_total: p_sessions,
        price_cents: p_price_cents,
        currency: me.currency,
        sold_on: today(ctx),
        expires_on: p_expires_on ?? null,
        paid_on: p_paid_on ?? null,
        paid_method: p_paid_method ?? null,
        note: p_note ?? null,
      },
      ctx,
    );
    rows(ctx, 'session_packs').push(pack);
    return { pack_id: pack.id, moved: 0 };
  },
  answer_booking: ({ p_request, p_approve }, ctx) => {
    const q = rows(ctx, 'booking_requests').find((x) => x.id === p_request && x.trainer_id === ctx.uid);
    if (!q) ctx.refuse('requestNoLongerAvailable');
    q.answered_at = nowTs(ctx);
    q.status = p_approve ? 'approved' : 'declined';
    if (!p_approve) return null;
    const s = ctx.db.withDefaults(
      'sessions',
      { trainer_id: ctx.uid, client_id: q.client_id, starts_at: q.starts_at, duration_minutes: q.duration_minutes, booked_by: q.user_id },
      ctx,
    );
    rows(ctx, 'sessions').push(s);
    q.session_id = s.id;
    return s.id;
  },
  answer_request: ({ p_request, p_accept }, ctx) => {
    const q = rows(ctx, 'training_requests').find((x) => x.id === p_request && x.trainer_id === ctx.uid);
    if (!q) ctx.refuse('requestNoLongerAvailable');
    q.answered_at = nowTs(ctx);
    q.status = p_accept ? 'accepted' : 'declined';
    if (!p_accept) return null;
    const p = profileOf(ctx, q.user_id);
    const [first, ...rest] = (p?.full_name ?? '').split(' ');
    const c = ctx.db.withDefaults(
      'clients',
      { trainer_id: ctx.uid, first_name: first || 'Client', last_name: rest.join(' ') || null, user_id: q.user_id, last_user_id: q.user_id, invite_status: 'joined', invite_answered_at: nowTs(ctx), email: authUser(ctx, q.user_id)?.email ?? null },
      ctx,
    );
    rows(ctx, 'clients').push(c);
    q.client_id = c.id;
    return c.id;
  },
  reply_to_check_in: ({ p_check_in, p_body }, ctx) => {
    const list = rows(ctx, 'check_in_replies');
    let r = list.find((x) => x.check_in_id === p_check_in && x.trainer_id === ctx.uid);
    if (r) Object.assign(r, { body: p_body, updated_at: nowTs(ctx) });
    else {
      r = ctx.db.withDefaults('check_in_replies', { check_in_id: p_check_in, trainer_id: ctx.uid, body: p_body }, ctx);
      list.push(r);
    }
    return r;
  },
  assign_program: ({ p_program, p_client, p_starts_on }, ctx) => {
    const prog = rows(ctx, 'programs').find((p) => p.id === p_program);
    const a = ctx.db.withDefaults(
      'plan_assignments',
      { trainer_id: ctx.uid, client_id: p_client, program_id: p_program, name: prog?.name ?? null, weeks: prog?.weeks ?? 1, starts_on: p_starts_on, ends_on: addDays(p_starts_on, (prog?.weeks ?? 1) * 7 - 1) },
      ctx,
    );
    rows(ctx, 'plan_assignments').push(a);
    return a.id;
  },
  assign_workout: ({ p_workout, p_client, p_weekdays, p_note }, ctx) => {
    const item = ctx.db.withDefaults(
      'plan_items',
      { trainer_id: ctx.uid, client_id: p_client, workout_id: p_workout, weekdays: p_weekdays ?? [], note: p_note ?? null, starts_on: today(ctx) },
      ctx,
    );
    rows(ctx, 'plan_items').push(item);
    return item.id;
  },
  // The copies get new ids (the source's left out, so withDefaults makes one), answered as the database does.
  copy_program: ({ p_program, p_name }, ctx) => {
    const { id: _source, ...src } = rows(ctx, 'programs').find((p) => p.id === p_program) ?? {};
    const copy = ctx.db.withDefaults('programs', { ...src, name: p_name ?? `${src.name ?? 'Program'} (copy)`, trainer_id: ctx.uid }, ctx);
    rows(ctx, 'programs').push(copy);
    return copy.id;
  },
  copy_workout: ({ p_workout, p_name, p_program }, ctx) => {
    const { id: _source, ...src } = rows(ctx, 'workouts').find((w) => w.id === p_workout) ?? {};
    const copy = ctx.db.withDefaults(
      'workouts',
      { ...src, name: p_name ?? `${src.name ?? 'Workout'} (copy)`, program_id: p_program ?? null, trainer_id: ctx.uid },
      ctx,
    );
    rows(ctx, 'workouts').push(copy);
    for (const { id: _row, ...we } of rows(ctx, 'workout_exercises').filter((x) => x.workout_id === p_workout)) {
      rows(ctx, 'workout_exercises').push(ctx.db.withDefaults('workout_exercises', { ...we, workout_id: copy.id }, ctx));
    }
    return copy.id;
  },
  // round2.sql:1134-1198, without the exercises and slots: a program template makes the program (named as given, else
  // as the template), answering its id; a workout template makes its workout, in p_program when given (one of the
  // trainer's) or the library, named as given, else as the template's workout, answering the workout's id.
  use_voltrix_template: ({ p_template, p_name = null, p_program = null }, ctx) => {
    const t = rows(ctx, 'voltrix_templates').find((x) => x.id === p_template);
    if (!t) ctx.refuse('templateNoLongerAvailable');
    const given = typeof p_name === 'string' && p_name.trim() !== '' ? p_name.trim().slice(0, 120) : null;
    if (t.kind === 'workout') {
      if (p_program && !rows(ctx, 'programs').some((r) => r.id === p_program && r.trainer_id === ctx.uid)) ctx.refuse('programNoLongerAvailable');
      // A workout for each of the template's (round2.sql use_voltrix_template loops over body.workouts), each named as
      // given, else as the template names it; the first one's id is the answer.
      const bodies = Array.isArray(t.body?.workouts) && t.body.workouts.length ? t.body.workouts : [{ name: t.name }];
      let firstMade = null;
      for (const w of bodies) {
        const own = typeof w?.name === 'string' && w.name ? w.name.slice(0, 120) : t.name;
        const made = ctx.db.withDefaults('workouts', { trainer_id: ctx.uid, name: given ?? own, program_id: p_program ?? null }, ctx);
        rows(ctx, 'workouts').push(made);
        firstMade ??= made.id;
      }
      return firstMade;
    }
    const prog = ctx.db.withDefaults('programs', { trainer_id: ctx.uid, name: given ?? t.name, weeks: t.weeks, template_id: t.id }, ctx);
    rows(ctx, 'programs').push(prog);
    return prog.id;
  },
  save_assignment_as_program: ({ p_assignment, p_name }, ctx) => {
    const a = rows(ctx, 'plan_assignments').find((x) => x.id === p_assignment);
    const prog = ctx.db.withDefaults('programs', { trainer_id: ctx.uid, name: p_name ?? a?.name ?? 'Program', weeks: a?.weeks ?? 1 }, ctx);
    rows(ctx, 'programs').push(prog);
    return prog.id;
  },
  book_series: ({ p_client, p_title, p_starts_at, p_duration, p_location, p_online, p_notes, p_price_cents, p_until }, ctx) => {
    const tz = zoneOf(ctx, ctx.uid);
    const first = dayIn(p_starts_at, tz);
    const series = ctx.db.withDefaults(
      'session_series',
      {
        trainer_id: ctx.uid,
        client_id: p_client,
        title: p_title ?? null,
        weekday: isoDow(first),
        start_time: timeIn(p_starts_at, tz),
        duration_minutes: p_duration,
        time_zone: tz,
        location: p_location ?? null,
        online: Boolean(p_online),
        notes: p_notes ?? null,
        price_cents: p_price_cents ?? null,
        starts_on: first,
        ends_on: p_until ?? null,
        made_until: addDays(first, 55),
      },
      ctx,
    );
    rows(ctx, 'session_series').push(series);
    let made = 0;
    for (let day = first; day <= (p_until ?? addDays(first, 55)); day = addDays(day, 7)) {
      rows(ctx, 'sessions').push(
        ctx.db.withDefaults(
          'sessions',
          {
            trainer_id: ctx.uid,
            client_id: p_client,
            title: p_title ?? null,
            starts_at: ts(zoned(day, series.start_time, tz)),
            duration_minutes: p_duration,
            location: p_location ?? null,
            online: Boolean(p_online),
            notes: p_notes ?? null,
            price_cents: p_price_cents ?? null,
            currency: profileOf(ctx, ctx.uid)?.currency ?? null,
            series_id: series.id,
            booked_by: null,
          },
          ctx,
        ),
      );
      made += 1;
    }
    return { series_id: series.id, made, skipped: [] };
  },
  change_series: () => 0,
  set_series_end: () => [],

  // Voltrix.
  my_trainers: (_a, ctx) =>
    myLinks(ctx).map((c) => {
      const t = profileOf(ctx, c.trainer_id);
      return { client_id: c.id, trainer_id: c.trainer_id, trainer_name: t?.full_name ?? null, business_name: t?.business_name ?? null, client_status: c.status };
    }),
  my_trainers_v2: (_a, ctx) =>
    rows(ctx, 'clients')
      .filter((c) => c.user_id === ctx.uid)
      .map((c) => {
        const t = profileOf(ctx, c.trainer_id);
        return {
          client_id: c.id,
          trainer_id: c.trainer_id,
          trainer_name: t?.full_name ?? null,
          business_name: t?.business_name ?? null,
          client_status: c.status,
          trainer_avatar: t?.avatar_url ?? null,
          joined_at: c.invite_answered_at ?? null,
        };
      }),
  my_invites: (_a, ctx) => {
    const email = (authUser(ctx, ctx.uid)?.email ?? '').toLowerCase();
    return rows(ctx, 'clients')
      .filter((c) => !c.user_id && c.status !== 'archived' && c.invite_status === 'waiting' && (c.email ?? '').toLowerCase() === email && email)
      .map((c) => {
        const t = profileOf(ctx, c.trainer_id);
        return { client_id: c.id, trainer_id: c.trainer_id, trainer_name: t?.full_name ?? null, business_name: t?.business_name ?? null, trainer_avatar: t?.avatar_url ?? null, invited_at: c.invited_at };
      });
  },
  // An invite made for the signed-in person's confirmed email, still waiting: it and the trainer's other waiting
  // invites for that email are joined, and the answer counts them (client_accepts_trainer.sql:229-271). One that is
  // theirs already answers 0; any other (another person's email, answered, archived) is refused.
  accept_trainer_invite: ({ p_client }, ctx) => {
    const me = signedIn(ctx);
    const user = authUser(ctx, me);
    const email = user && user.email_confirmed_at !== null && user.email ? user.email.toLowerCase() : null;
    const open = (c) =>
      !c.user_id &&
      c.invite_status === 'waiting' &&
      c.status !== 'archived' &&
      email !== null &&
      (c.email ?? '').toLowerCase() === email &&
      (!c.last_user_id || c.last_user_id === me);
    const c = rows(ctx, 'clients').find((x) => x.id === p_client && open(x));
    if (!c) {
      if (rows(ctx, 'clients').some((x) => x.id === p_client && x.user_id === me)) return 0;
      ctx.refuse('inviteNoLongerAvailable');
    }
    let linked = 0;
    for (const x of rows(ctx, 'clients').filter((y) => y.trainer_id === c.trainer_id && open(y))) {
      Object.assign(x, { user_id: me, invite_status: 'joined', invite_answered_at: nowTs(ctx) });
      linked += 1;
    }
    return linked;
  },
  decline_trainer_invite: ({ p_client }, ctx) => {
    const c = rows(ctx, 'clients').find((x) => x.id === p_client);
    if (!c) return 0;
    Object.assign(c, { invite_status: 'declined', invite_answered_at: nowTs(ctx) });
    return 1;
  },
  leave_trainer: ({ p_client }, ctx) => {
    const c = rows(ctx, 'clients').find((x) => x.id === p_client && x.user_id === ctx.uid);
    if (!c) return false;
    Object.assign(c, { user_id: null, invite_status: 'left', invite_answered_at: nowTs(ctx) });
    return true;
  },
  invite_by_code: ({ p_code }, ctx) => {
    const code = String(p_code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const c = rows(ctx, 'clients').find(
      (x) => x.invite_code === code && x.status !== 'archived' && ms(x.invite_code_at ?? 0) > ms(ctx.now) - 30 * DAY,
    );
    if (!c) return null;
    if (rows(ctx, 'clients').some((x) => x.trainer_id === c.trainer_id && x.user_id === ctx.uid && x.status !== 'archived')) {
      return { already_connected: true };
    }
    const t = profileOf(ctx, c.trainer_id);
    return {
      client_id: c.id,
      trainer_id: c.trainer_id,
      trainer_name: t?.full_name ?? null,
      business_name: t?.business_name ?? null,
      trainer_avatar: t?.avatar_url ?? null,
      invited_at: c.invited_at,
      client_first_name: c.first_name,
    };
  },
  accept_invite_code: ({ p_code }, ctx) => {
    const code = String(p_code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    const c = rows(ctx, 'clients').find((x) => x.invite_code === code && x.status !== 'archived');
    if (!c) return null;
    Object.assign(c, { user_id: ctx.uid, last_user_id: ctx.uid, invite_status: 'joined', invite_answered_at: nowTs(ctx) });
    return c.id;
  },
  my_plan: (args, ctx) => myPlan(ctx, args).map(({ starts_on, ends_on, assignment_id, program_name, program_starts_on, program_weeks, program_ends_on, ...v1 }) => v1),
  my_plan_v2: (args, ctx) => myPlan(ctx, args),
  my_plan_workout: (args, ctx) => myPlanWorkout(ctx, args).map(({ weight_unit, ...v1 }) => v1),
  my_plan_workout_v2: (args, ctx) => myPlanWorkout(ctx, args),
  my_workout_logs: ({ p_before, p_limit }, ctx) => workoutLogs(ctx, ctx.uid, p_before, p_limit),
  my_personal_bests: (_a, ctx) => personalBests(ctx, ctx.uid),
  my_records: () => [],
  // public.last_sets_for: each exercise asked for (by name, any case, trimmed; 50 at most) with the sets of the
  // newest log that has it, keyed by the name in lower case, as the app's exerciseKey() matches them
  // (training_progress_habits.sql:620-655).
  my_last_sets: ({ p_exercises }, ctx) => {
    const logs = sortBy(rows(ctx, 'workout_logs').filter((l) => l.user_id === ctx.uid), desc((l) => l.finished_at));
    const keyOf = (name) => String(name ?? '').trim().toLowerCase();
    const wanted = [...new Set((p_exercises ?? []).slice(0, 50).map(keyOf).filter(Boolean))].sort();
    const out = [];
    for (const key of wanted) {
      for (const l of logs) {
        const sets = rows(ctx, 'workout_sets').filter((s) => s.log_id === l.id && keyOf(s.exercise_name) === key);
        if (!sets.length) continue;
        for (const s of sortBy(sets, (x) => x.position, (x) => x.set_number)) {
          out.push({ exercise_key: key, log_id: l.id, day: l.day, set_number: s.set_number, weight_kg: s.weight_kg ?? null, reps: s.reps ?? null });
        }
        break;
      }
    }
    return out;
  },
  my_check_ins: ({ p_limit }, ctx) =>
    checkInsOf(ctx, ctx.uid, p_limit).map((ci) => ({
      ...checkInFields(ci),
      replies: sortBy(rows(ctx, 'check_in_replies').filter((r) => r.check_in_id === ci.id), (r) => r.created_at).map((r) => {
        const t = profileOf(ctx, r.trainer_id);
        return { id: r.id, trainer_id: r.trainer_id, trainer_name: trainerName(t), body: r.body, created_at: r.created_at, updated_at: r.updated_at };
      }),
    })),
  my_nutrition_plans: (_a, ctx) =>
    rows(ctx, 'nutrition_plans')
      .filter((n) => myLinks(ctx).some((c) => c.id === n.client_id && c.trainer_id === n.trainer_id))
      .map((n) => ({
        id: n.id,
        trainer_id: n.trainer_id,
        trainer_name: trainerName(profileOf(ctx, n.trainer_id)),
        kcal: n.kcal ?? null,
        protein_g: n.protein_g ?? null,
        carbs_g: n.carbs_g ?? null,
        fat_g: n.fat_g ?? null,
        meals: n.meals ?? {},
        notes: n.notes ?? null,
        updated_at: n.updated_at,
      })),
  my_progress_photo_file_count: (_a, ctx) => rows(ctx, 'progress_photos').filter((p) => p.user_id === ctx.uid).length,
  my_packs: (_a, ctx) =>
    rows(ctx, 'session_packs')
      .filter((k) => myLinks(ctx).some((c) => c.id === k.client_id))
      .map((k) => {
        const t = profileOf(ctx, k.trainer_id);
        const st = packState(ctx, k, t?.charge_no_shows !== false);
        return {
          id: k.id,
          client_id: k.client_id,
          trainer_id: k.trainer_id,
          trainer_name: t?.full_name ?? null,
          business_name: t?.business_name ?? null,
          sessions_total: k.sessions_total,
          used: st.used,
          booked: st.booked,
          sessions_left: st.left,
          sold_on: k.sold_on,
          expires_on: k.expires_on ?? null,
          ended: st.left === 0 || Boolean(k.expires_on && k.expires_on < today(ctx)),
        };
      }),
  my_booking_requests: (_a, ctx) =>
    sortBy(rows(ctx, 'booking_requests').filter((q) => q.user_id === ctx.uid), (q) => q.starts_at).map((q) => {
      const t = profileOf(ctx, q.trainer_id);
      return {
        id: q.id,
        trainer_id: q.trainer_id,
        trainer_name: t?.full_name ?? null,
        business_name: t?.business_name ?? null,
        trainer_avatar: t?.avatar_url ?? null,
        client_id: q.client_id,
        starts_at: q.starts_at,
        duration_minutes: q.duration_minutes,
        note: q.note ?? null,
        status: q.status,
        session_id: q.session_id ?? null,
        created_at: q.created_at,
        answered_at: q.answered_at ?? null,
      };
    }),
  my_training_requests: (_a, ctx) =>
    sortBy(rows(ctx, 'training_requests').filter((q) => q.user_id === ctx.uid), desc((q) => q.created_at)).map((q) => {
      const t = profileOf(ctx, q.trainer_id);
      return {
        id: q.id,
        trainer_id: q.trainer_id,
        trainer_name: t?.full_name ?? null,
        business_name: t?.business_name ?? null,
        trainer_avatar: t?.avatar_url ?? null,
        note: q.note ?? null,
        status: q.status,
        created_at: q.created_at,
        answered_at: q.answered_at ?? null,
      };
    }),
  my_sessions_v2: (args, ctx) =>
    mySessions(ctx, args).map((s) => ({
      id: s.id,
      starts_at: s.starts_at,
      duration_minutes: s.duration_minutes,
      location: s.location,
      status: s.status,
      trainer_name: s.trainer_name,
      business_name: s.business_name,
      online: s.online,
      client_id: s.client_id,
      trainer_avatar: s.trainer_avatar,
    })),
  my_sessions_v3: (args, ctx) => mySessions(ctx, args),
  booking_info: ({ p_trainer }, ctx) => {
    signedIn(ctx);
    return bookingInfo(ctx, p_trainer);
  },
  my_booking_infos: (_a, ctx) =>
    Object.fromEntries(
      [...new Set(rows(ctx, 'clients').filter((c) => c.user_id === ctx.uid && c.status !== 'archived').map((c) => c.trainer_id))].map((t) => [
        t,
        bookingInfo(ctx, t),
      ]),
    ),
  open_slots: ({ p_trainer, p_from, p_days, p_minutes }, ctx) =>
    bookingInfo(ctx, p_trainer).can_book ? openSlots(ctx, p_trainer, p_from, p_days ?? 7, p_minutes) : [],
  trainer_week: ({ p_trainer, p_from, p_days }, ctx) => {
    const tz = zoneOf(ctx, p_trainer);
    const now = dayIn(ctx.now, tz);
    const d0 = p_from && p_from > now ? p_from : now;
    const n = p_days ?? 7;
    const rules = rows(ctx, 'booking_rules').find((r) => r.trainer_id === p_trainer);
    const winFrom = Math.max(zoned(d0, '00:00', tz).getTime(), ms(ctx.now));
    const winTo = zoned(addDays(d0, n), '00:00', tz).getTime();
    const busy = busyFor(ctx, p_trainer, winFrom, winTo);
    const days = [];
    for (let i = 0; i < n; i += 1) {
      const day = addDays(d0, i);
      const from = zoned(day, '00:00', tz).getTime();
      const to = zoned(addDays(day, 1), '00:00', tz).getTime();
      const hours = hoursOn(rules, isoDow(day))
        .map(([a, b]) => [Math.max(zoned(day, hhmm(a), tz).getTime(), winFrom), zoned(day, hhmm(b), tz).getTime()])
        .filter(([a, b]) => b > a);
      days.push({
        date: day,
        hours: hours.map(([a, b]) => ({ from: ts(a), to: ts(b) })),
        busy: busy
          .filter(([a, b]) => a < to && b > from)
          .map(([a, b]) => ({ from: ts(Math.max(a, from)), to: ts(Math.min(b, to)) })),
      });
    }
    return { time_zone: tz, from: d0, days, can_book: p_trainer !== ctx.uid && bookingInfo(ctx, p_trainer).can_book };
  },
  list_trainers: (_a, ctx) => listTrainers(ctx).map(({ accepting_clients, ...v1 }) => v1),
  list_trainers_v2: (_a, ctx) => listTrainers(ctx),
  trainer_distances: ({ p_lat, p_lng }, ctx) =>
    listTrainers(ctx)
      .map((t) => profileOf(ctx, t.id))
      .filter((p) => p.latitude !== null && p.latitude !== undefined && p.longitude !== null && p.longitude !== undefined)
      .map((p) => {
        const rad = Math.PI / 180;
        const a =
          Math.sin(((p.latitude - p_lat) * rad) / 2) ** 2 +
          Math.cos(p_lat * rad) * Math.cos(p.latitude * rad) * Math.sin(((p.longitude - p_lng) * rad) / 2) ** 2;
        return { id: p.id, distance_km: Math.round(12742 * Math.asin(Math.sqrt(a)) * 10) / 10 };
      }),
  trainer_request_state: ({ p_trainer }, ctx) => {
    if (!ctx.uid) return null;
    const mine = rows(ctx, 'training_requests').filter((q) => q.user_id === ctx.uid);
    const why = requestCheck(ctx, p_trainer);
    const req = sortBy(
      mine.filter((q) => q.trainer_id === p_trainer && (q.status === 'pending' || ms(q.created_at) > ms(ctx.now) - 30 * DAY)),
      desc((q) => q.created_at),
    )[0];
    const waiting = mine.find((q) => q.status === 'pending' && q.trainer_id !== p_trainer && ms(q.created_at) > ms(ctx.now) - 14 * DAY);
    const declined = mine.filter((q) => q.trainer_id === p_trainer && q.status === 'declined' && ms(q.answered_at) > ms(ctx.now) - 30 * DAY);
    const lastNo = declined.map((q) => ms(q.answered_at)).sort().at(-1);
    return {
      can_ask: why === null,
      why,
      request: req
        ? {
            id: req.id,
            status: req.status === 'pending' && ms(req.created_at) <= ms(ctx.now) - 14 * DAY ? 'expired' : req.status,
            created_at: req.created_at,
            answered_at: req.answered_at ?? null,
          }
        : null,
      waiting_with: waiting ? trainerName(profileOf(ctx, waiting.trainer_id)) : null,
      ask_again_on: lastNo ? new Date(lastNo + 30 * DAY).toISOString().slice(0, 10) : null,
    };
  },
  ask_trainer: ({ p_trainer, p_note, p_phone, p_consent }, ctx) => {
    const q = ctx.db.withDefaults(
      'training_requests',
      { user_id: signedIn(ctx), trainer_id: p_trainer, note: p_note ?? null, phone: p_phone ?? null, consented_at: p_consent ? nowTs(ctx) : null },
      ctx,
    );
    rows(ctx, 'training_requests').push(q);
    return q.id;
  },
  withdraw_request: ({ p_request }, ctx) => {
    const q = rows(ctx, 'training_requests').find((x) => x.id === p_request && x.user_id === ctx.uid && x.status === 'pending');
    if (!q) return false;
    Object.assign(q, { status: 'withdrawn', answered_at: nowTs(ctx) });
    return true;
  },
  // A session booked straight away (mode 'auto') or a request for the time (mode 'approve'), answered as
  // { kind, session_id | request_id, starts_at } (round3.sql:1831-1902).
  book_slot: ({ p_trainer, p_starts_at, p_minutes, p_note }, ctx) => {
    const info = bookingInfo(ctx, p_trainer);
    if (!info.can_book) ctx.refuse({ paused: 'trainerPausedSessionsMessage', off: 'trainerDoesntTakeBookings', lapsed: 'trainerCantTakeBookings' }[info.reason] ?? 'bookOwnTrainerOnly');
    if (info.mode === 'auto') {
      const s = ctx.db.withDefaults(
        'sessions',
        { trainer_id: p_trainer, client_id: info.client_id, starts_at: p_starts_at, duration_minutes: p_minutes, client_note: p_note ?? null, booked_by: ctx.uid, location: info.location },
        ctx,
      );
      rows(ctx, 'sessions').push(s);
      return { kind: 'booked', session_id: s.id, starts_at: ts(p_starts_at) };
    }
    const q = ctx.db.withDefaults(
      'booking_requests',
      { trainer_id: p_trainer, client_id: info.client_id, user_id: ctx.uid, starts_at: p_starts_at, duration_minutes: p_minutes, note: p_note ?? null },
      ctx,
    );
    rows(ctx, 'booking_requests').push(q);
    return { kind: 'requested', request_id: q.id, starts_at: ts(p_starts_at) };
  },
  withdraw_booking: ({ p_request }, ctx) => {
    const q = rows(ctx, 'booking_requests').find((x) => x.id === p_request && x.user_id === ctx.uid && x.status === 'pending');
    if (!q) return false;
    Object.assign(q, { status: 'withdrawn', answered_at: nowTs(ctx) });
    return true;
  },
  // A client cancels in the app only where their trainer's booking rules allow it, up to cancel_minutes before the
  // start; otherwise the database says to message the trainer, by first name, business name, or "your trainer"
  // (round3.sql:2048-2095).
  cancel_my_session: ({ p_session }, ctx) => {
    signedIn(ctx);
    const s = rows(ctx, 'sessions').find((x) => x.id === p_session && myLinks(ctx).some((c) => c.id === x.client_id));
    if (!s) ctx.refuse('sessionNoLongerAvailable');
    if (s.status === 'cancelled') return false;
    const link = rows(ctx, 'clients').find((c) => c.id === s.client_id);
    const p = profileOf(ctx, s.trainer_id);
    const who = (p?.full_name ?? '').trim().split(' ')[0] || p?.business_name || null;
    const message = (key) => (who ? ctx.refuse(key, { args: { name: who } }) : ctx.refuse(`${key}NoName`));
    if (s.status !== 'scheduled') ctx.refuse('sessionMarkedAlready');
    const r = rows(ctx, 'booking_rules').find((b) => b.trainer_id === s.trainer_id);
    if (!r || !r.enabled || !link.self_booking || link.status !== 'active' || r.cancel_minutes === null || r.cancel_minutes === undefined) {
      message('messageCancel');
    }
    if (ms(ctx.now) > ms(s.starts_at) - r.cancel_minutes * 60000) message('tooLateCancelIn');
    Object.assign(s, { status: 'cancelled', cancelled_by: 'client', updated_at: nowTs(ctx) });
    return true;
  },
  my_health_form: (_a, ctx) => {
    const h = rows(ctx, 'health_forms').find((x) => x.user_id === ctx.uid);
    if (!h) return null;
    const { user_id: _drop, ...rest } = h;
    return rest;
  },
  save_health_form: ({ p_answers, p_details, p_emergency_name, p_emergency_phone, p_signed_name }, ctx) => {
    const list = rows(ctx, 'health_forms');
    const i = list.findIndex((h) => h.user_id === signedIn(ctx));
    if (i >= 0) list.splice(i, 1);
    const needsDoctor = Object.values(p_answers ?? {}).some((v) => v === true || v === 'yes');
    const h = ctx.db.withDefaults(
      'health_forms',
      {
        user_id: ctx.uid,
        answers: p_answers,
        details: p_details ?? null,
        emergency_name: p_emergency_name ?? null,
        emergency_phone: p_emergency_phone ?? null,
        signed_name: p_signed_name,
        needs_doctor: needsDoctor,
      },
      ctx,
    );
    list.push(h);
    const { user_id: _drop, ...rest } = h;
    return rest;
  },
  log_habit: ({ p_day, p_habit, p_amount, p_add }, ctx) => {
    const list = rows(ctx, 'habit_days');
    let d = list.find((h) => h.user_id === signedIn(ctx) && h.day === p_day);
    if (!d) {
      d = ctx.db.withDefaults('habit_days', { user_id: ctx.uid, day: p_day }, ctx);
      list.push(d);
    }
    const col = { water: 'water_ml', steps: 'steps', sleep: 'sleep_minutes' }[p_habit] ?? p_habit;
    d[col] = p_add === false ? p_amount : (d[col] ?? 0) + p_amount;
    // 20261217140000_health_steps.sql: steps typed or added are the person's own.
    if (p_habit === 'steps') d.steps_source = 'manual';
    return d;
  },
  finish_workout: ({ p_log }, ctx) => {
    const log = ctx.db.withDefaults(
      'workout_logs',
      {
        user_id: signedIn(ctx),
        plan_item_id: p_log?.plan_item_id ?? null,
        workout_name: p_log?.workout_name ?? null,
        day: p_log?.day ?? today(ctx),
        started_at: p_log?.started_at ?? nowTs(ctx),
        finished_at: nowTs(ctx),
        note: p_log?.note ?? null,
      },
      ctx,
    );
    rows(ctx, 'workout_logs').push(log);
    for (const [i, s] of (p_log?.sets ?? []).entries()) {
      rows(ctx, 'workout_sets').push(ctx.db.withDefaults('workout_sets', { ...s, log_id: log.id, user_id: ctx.uid, position: s.position ?? i }, ctx));
    }
    // The plan workout is ticked off for the log's day when it is the person's own and the day is within a day of
    // today (UTC), as the database does (training_progress_habits.sql:756-766); `ticked` says whether the tick is there.
    const utcToday = ts(ctx.now).slice(0, 10);
    let ticked = false;
    if (log.plan_item_id && log.day >= addDays(utcToday, -1) && log.day <= addDays(utcToday, 1) && isMyPlanItem(ctx, log.plan_item_id)) {
      const done = rows(ctx, 'plan_completions');
      if (!done.some((pc) => pc.plan_item_id === log.plan_item_id && pc.done_on === log.day)) {
        done.push(ctx.db.withDefaults('plan_completions', { plan_item_id: log.plan_item_id, done_on: log.day, user_id: ctx.uid }, ctx));
      }
      ticked = done.some((pc) => pc.plan_item_id === log.plan_item_id && pc.done_on === log.day && pc.user_id === ctx.uid);
    }
    return { log_id: log.id, ticked, records: [] };
  },
  delete_my_client_account: () => null,
};

// public.is_my_plan_item: a plan workout set for the signed-in person by the trainer of one of their links.
function isMyPlanItem(ctx, item) {
  const pi = rows(ctx, 'plan_items').find((x) => x.id === item);
  return Boolean(pi) && myLinks(ctx).some((c) => c.id === pi.client_id && c.trainer_id === pi.trainer_id);
}

function myChatIds(ctx) {
  return new Set(rows(ctx, 'clients').filter((c) => c.user_id === ctx.uid || c.trainer_id === ctx.uid).map((c) => c.id));
}

function myPlan(ctx, { p_from, p_to }) {
  const out = [];
  for (const c of myLinks(ctx)) {
    const t = profileOf(ctx, c.trainer_id);
    for (const pi of rows(ctx, 'plan_items').filter((x) => x.client_id === c.id && x.trainer_id === c.trainer_id)) {
      const a = rows(ctx, 'plan_assignments').find((x) => x.id === pi.assignment_id) ?? null;
      const ends = [pi.ends_on, a?.ends_on].filter(Boolean).sort()[0] ?? null;
      if (!runs(pi.starts_on, ends, p_from, p_to)) continue;
      const w = rows(ctx, 'workouts').find((x) => x.id === pi.workout_id);
      out.push({
        plan_item_id: pi.id,
        chat_id: c.id,
        trainer_id: c.trainer_id,
        trainer_name: t?.full_name ?? null,
        business_name: t?.business_name ?? null,
        trainer_avatar: t?.avatar_url ?? null,
        workout_id: pi.workout_id,
        workout_name: w?.name ?? null,
        workout_notes: w?.notes ?? null,
        workout_video_path: w?.video_path ?? null,
        weekdays: pi.weekdays ?? [],
        note: pi.note ?? null,
        position: pi.position ?? 0,
        exercise_count: rows(ctx, 'workout_exercises').filter((x) => x.workout_id === pi.workout_id).length,
        done_on: rows(ctx, 'plan_completions')
          .filter((pc) => pc.plan_item_id === pi.id && pc.user_id === ctx.uid && inRange(pc.done_on, p_from, p_to))
          .map((pc) => pc.done_on)
          .sort(),
        trainer_units: t?.preferences?.units === 'lb' ? 'lb' : 'kg',
        starts_on: pi.starts_on ?? null,
        ends_on: ends,
        assignment_id: pi.assignment_id ?? null,
        program_name: a?.name ?? null,
        program_starts_on: a?.starts_on ?? null,
        program_weeks: a?.weeks ?? null,
        program_ends_on: a?.ends_on ?? null,
      });
    }
  }
  return sortBy(out, (r) => r.trainer_name, (r) => r.position);
}

function myPlanWorkout(ctx, { p_item }) {
  const pi = rows(ctx, 'plan_items').find((x) => x.id === p_item && myLinks(ctx).some((c) => c.id === x.client_id));
  if (!pi) return [];
  return sortBy(rows(ctx, 'workout_exercises').filter((x) => x.workout_id === pi.workout_id), (x) => x.position).map((we) => {
    const e = rows(ctx, 'exercises').find((x) => x.id === we.exercise_id) ?? {};
    return {
      id: we.id,
      position: we.position,
      exercise_name: e.name ?? null,
      muscle_group: e.muscle_group ?? null,
      equipment: e.equipment ?? null,
      instructions: e.instructions ?? null,
      sets: we.sets ?? null,
      reps: we.reps ?? null,
      weight: we.weight ?? null,
      weight_unit: we.weight_unit ?? null,
      rest_seconds: we.rest_seconds ?? null,
      notes: we.notes ?? null,
      video_path: e.video_path || null,
    };
  });
}

function mySessions(ctx, { range_start, range_end }) {
  const links = myLinks(ctx);
  return sortBy(
    rows(ctx, 'sessions').filter(
      (s) => links.some((c) => c.id === s.client_id) && ms(s.starts_at) >= ms(range_start) && ms(s.starts_at) < ms(range_end),
    ),
    (s) => s.starts_at,
  ).map((s) => {
    const t = profileOf(ctx, s.trainer_id);
    const rules = rows(ctx, 'booking_rules').find((r) => r.trainer_id === s.trainer_id);
    return {
      id: s.id,
      starts_at: s.starts_at,
      duration_minutes: s.duration_minutes,
      location: s.location ?? null,
      status: s.status,
      trainer_name: t?.full_name ?? null,
      business_name: t?.business_name ?? null,
      online: s.online ?? false,
      client_id: s.client_id,
      trainer_avatar: t?.avatar_url ?? null,
      trainer_id: s.trainer_id,
      repeats: Boolean(s.series_id),
      booked_by_me: s.booked_by === ctx.uid,
      cancelled_by_me: s.status === 'cancelled' && s.cancelled_by === 'client',
      on_pack: Boolean(s.pack_id),
      cancel_until: ts(ms(s.starts_at) - (rules?.cancel_minutes ?? 1440) * 60000),
    };
  });
}

// public.training_request_check: why the signed-in person can't ask this trainer, or null.
function requestCheck(ctx, trainer) {
  if (trainer === ctx.uid) return 'self';
  const t = profileOf(ctx, trainer);
  if (!t || t.role !== 'trainer' || t.ghost || !coachAccess(ctx, trainer)) return 'unavailable';
  if (t.accepting_clients === false) return 'not_taking';
  const me = authUser(ctx, ctx.uid);
  if (me && me.email_confirmed_at === null) return 'unconfirmed';
  if (rows(ctx, 'clients').some((c) => c.user_id === ctx.uid && c.trainer_id === trainer && c.status !== 'archived')) return 'trainer';
  if (rows(ctx, 'clients').some((c) => c.user_id === ctx.uid && c.status !== 'archived')) return 'has_trainer';
  const mine = rows(ctx, 'training_requests').filter((q) => q.user_id === ctx.uid);
  if (mine.some((q) => q.trainer_id === trainer && q.status === 'pending' && ms(q.created_at) > ms(ctx.now) - 14 * DAY)) return 'pending';
  if (mine.some((q) => q.trainer_id !== trainer && q.status === 'pending' && ms(q.created_at) > ms(ctx.now) - 14 * DAY)) return 'waiting';
  if (mine.some((q) => q.trainer_id === trainer && q.status === 'declined' && ms(q.answered_at) > ms(ctx.now) - 30 * DAY)) return 'declined';
  return null;
}

// The trainers a person without one can find (list_trainers_v2): set up, open to clients or not, not hidden.
function listTrainers(ctx) {
  if (!ctx.uid || rows(ctx, 'clients').some((c) => c.user_id === ctx.uid && c.status !== 'archived')) return [];
  return sortBy(
    rows(ctx, 'profiles').filter(
      (p) =>
        p.role === 'trainer' &&
        p.business_name &&
        !p.ghost &&
        !banOf(ctx, p.id) &&
        !rows(ctx, 'private.trainer_flags').some((f) => f.trainer_id === p.id && f.hidden_at) &&
        coachAccess(ctx, p.id) &&
        !blockedWith(ctx, p.id),
    ),
    (p) => p.full_name,
    (p) => p.business_name,
    (p) => p.id,
  ).map((p) => ({
    id: p.id,
    full_name: p.full_name ?? null,
    business_name: p.business_name ?? null,
    avatar_url: p.avatar_url ?? null,
    specialties: p.specialties ?? [],
    bio: p.bio ?? null,
    city: p.city ?? null,
    years_experience: p.years_experience ?? null,
    accepting_clients: p.accepting_clients ?? true,
  }));
}
