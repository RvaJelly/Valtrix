// Home, Updates, Requests and Needs you of Voltrix Coach (PLAN C2): every reason a client needs the trainer, times
// and people asking, answered requests of every status, news of every kind on Home and the Updates page, sessions to
// mark, the account cards, a live video call, and what can go wrong. Ids start with `c0a2` (fixtures/ids.mjs).
//
// No RPC handlers: booking_requests_for_me, training_requests_for_me, answer_booking, clients_overview_v2,
// money_totals and the rest are the base fixture's. The hooks below make one of them fail, refuse or be unreachable
// for a state.
//
// The steps never throw: an element that does not show is reported on the page's console, so the sweep's console
// check fails that state with the reason, and the same states open on a build from before the change (english --base).
import { RestError } from '../fake/postgrest.mjs';
import { serverSentence } from '../fake/server.mjs';
import { unreachable } from '../lib/hooks.mjs';
import { ids as base, people } from './base.mjs';
import { rpc as baseRpc, TERMS } from './base/functions.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'coach-home';
const id = (n) => fixtureId('c0a2', n);

// The fixtures' clock is 2026-11-16T07:00:00Z (09:00 in Johannesburg, a Monday). Times are counted back from it or
// given as Johannesburg clock times of a day of November 2026 (`at`).
const CLOCK = Date.parse('2026-11-16T07:00:00.000Z');
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const before = (ms) => new Date(CLOCK - ms).toISOString();
const pad = (n) => String(n).padStart(2, '0');
const at = (day, time, month = 11) => new Date(`2026-${pad(month)}-${pad(day)}T${time}:00+02:00`).toISOString();
const dayOf = (iso) => iso.slice(0, 10);

export const ids = {
  // A trainer on the last day of her free trial, with one client who is not on the app yet, no price and no photo.
  zinhle: id(0x01),
  // Clients of Thandi's on the app.
  anele: id(0x11),
  bongani: id(0x12),
  gugu: id(0x13),
  hlengiwe: id(0x14),
  // People asking to train with Thandi.
  naledi: id(0x15),
  lwazi: id(0x16),
  nobody: id(0x1f), // an account that is gone: no profile
  // Thandi's client links.
  linkAnele: id(0x101),
  linkBongani: id(0x102),
  linkCharlize: id(0x103),
  linkDumisani: id(0x104),
  linkEsther: id(0x105),
  linkFarai: id(0x106),
  linkGugu: id(0x107),
  linkHlengiwe: id(0x108),
  // Zinhle's client.
  linkMpho: id(0x109),
  // Times asked for (booking_requests).
  askLayla: id(0x201), // today at 10:00, when Sipho already trains: clashes
  askSipho: id(0x202), // with a note
  askLerato: id(0x203), // on her pack
  askAnele: id(0x204), // with a long note
  askApproved: id(0x205),
  askDeclined: id(0x206),
  askWithdrawn: id(0x207),
  // People asking to train (training_requests).
  wantKagiso: id(0x211),
  wantNaledi: id(0x212),
  wantNobody: id(0x213),
  wantAccepted: id(0x214),
  wantDeclined: id(0x215),
  wantExpired: id(0x216),
  // News for Thandi.
  newsBooked: id(0x301),
  newsCancelledPaid: id(0x302),
  newsHealthNew: id(0x303),
  newsBookedLayla: id(0x304),
  newsCancelled: id(0x305),
  newsRequested: id(0x306),
  newsTraining: id(0x307),
  newsHealthChanged: id(0x308),
  newsHealthRemoved: id(0x309),
  newsOther: id(0x30a),
  newsOld: id(0x30b),
  // Live news for the toasts on Home (rows the steps add).
  liveBooked: id(0x311),
  liveRequested: id(0x312),
  liveCancelled: id(0x313),
  liveTraining: id(0x314),
  // Sessions.
  sessionToMarkA: id(0x401),
  sessionToMarkB: id(0x402),
  sessionJohanToMark: id(0x403),
  sessionJohanLive: id(0x404),
  sessionZinhleLive: id(0x405),
  // Packs.
  packDumisani: id(0x501),
  packEsther: id(0x502),
  // Plans.
  assignmentBongani: id(0x601),
  planItemBongani: id(0x602),
  logBongani: id(0x603),
  // Check-ins.
  checkInAnele1: id(0x701),
  checkInAnele2: id(0x702),
  checkInBongani: id(0x703),
  checkInGugu: id(0x704),
  checkInHlengiwe: id(0x705),
};

export const zinhle = 'zinhle@example.com';

// ---------- People ----------

const clientProfile = (key, fullName) => ({
  id: ids[key],
  role: 'client',
  full_name: fullName,
  created_at: '2026-10-20T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  preferences: {},
  terms_version: TERMS,
  terms_accepted_at: '2026-10-20T08:00:00.000Z',
});

// Thandi's client links, as the base fixture makes them (joined on 26 October unless said otherwise).
const link = (key, fields) => ({
  id: ids[key],
  trainer_id: base.thandi,
  status: 'active',
  created_at: '2026-10-25T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  invited_at: '2026-10-25T08:00:00.000Z',
  invite_status: 'joined',
  invite_answered_at: '2026-10-26T08:00:00.000Z',
  self_booking: true,
  ...fields,
});

// Every question of the health form (health_questions, version 1) answered no, except what `yes` names.
const HEALTH_KEYS = ['heart', 'chest_pain', 'dizzy', 'condition', 'medicine', 'joints', 'supervised', 'pregnant'];
const healthAnswers = (...yes) => Object.fromEntries(HEALTH_KEYS.map((k) => [k, yes.includes(k)]));

const session = (sid, fields) => ({
  id: sid,
  trainer_id: base.thandi,
  status: 'scheduled',
  duration_minutes: 60,
  price_cents: 45000,
  currency: 'ZAR',
  booked_by: 'trainer',
  ...fields,
});

// Sessions on a pack, done and marked: `n` of them a week apart from `firstDay` (a day of the month `month`).
function packSessions(from, clientId, packId, n, firstDay, month) {
  return Array.from({ length: n }, (_, i) => {
    const startsAt = new Date(Date.parse(at(firstDay, '08:00', month)) + i * 7 * DAY).toISOString();
    return session(id(from + i), {
      client_id: clientId,
      pack_id: packId,
      starts_at: startsAt,
      status: 'completed',
      marked_at: new Date(Date.parse(startsAt) + 65 * MIN).toISOString(),
    });
  });
}

const news = (key, kind, clientId, createdAt, payload, seen = false) => ({
  id: ids[key],
  person_id: base.thandi,
  kind,
  client_id: clientId,
  payload,
  created_at: createdAt,
  seen_at: seen ? createdAt : null,
});

// Johan's 50 seen updates over the last 25 days, two a day, for a first page that fills (news.tsx PAGE).
function johanNews() {
  const out = [];
  for (let i = 0; i < 50; i += 1) {
    const created = before((i + 1) * 12 * HOUR);
    const startsAt = new Date(Date.parse(created) + 3 * DAY).toISOString();
    out.push({
      id: id(0x800 + i),
      person_id: base.johan,
      kind: i % 2 ? 'cancelled' : 'booked',
      client_id: base.linkSiphoJohan,
      payload: { session_id: id(0x900 + i), starts_at: startsAt, minutes: 60, name: 'Sipho Ndlovu' },
      created_at: created,
      seen_at: created,
    });
  }
  return out;
}

// The booked, cancelled and requested payloads as the database writes them (round3.sql tell()).
let payloadIds = 0xa00;
const timePayload = (idKey, startsAt, minutes, name, more = {}) => ({ [idKey]: id(payloadIds++), starts_at: startsAt, minutes, name, ...more });

export const tables = {
  'auth.users': [{ id: ids.zinhle, email: zinhle, raw_user_meta_data: { full_name: 'Zinhle Mahlangu', role: 'trainer' }, created_at: '2026-11-02T08:00:00.000Z' }],
  profiles: [
    {
      id: ids.zinhle,
      role: 'trainer',
      full_name: 'Zinhle Mahlangu',
      business_name: 'Zinhle Moves',
      city: 'Durban',
      created_at: '2026-11-02T08:00:00.000Z',
      updated_at: '2026-11-10T08:00:00.000Z',
      // The trial ends tonight in Johannesburg: "Last day of your free trial".
      trial_ends_at: '2026-11-16T21:59:00.000Z',
      subscription_status: 'none',
      subscription_expires_at: null,
      preferences: {},
      country: 'ZA',
      currency: 'ZAR',
      session_price_cents: null,
      time_zone: 'Africa/Johannesburg',
      terms_version: TERMS,
      terms_accepted_at: '2026-11-02T08:00:00.000Z',
    },
    clientProfile('anele', 'Anele Nkosi'),
    clientProfile('bongani', 'Bongani Zulu'),
    clientProfile('gugu', 'Gugu Mkhize'),
    clientProfile('hlengiwe', 'Hlengiwe Dube'),
    clientProfile('naledi', 'Naledi Sithole'),
    clientProfile('lwazi', 'Lwazi Peters'),
  ],
  clients: [
    // Two check-ins waiting, and a yes on the health form.
    link('linkAnele', { first_name: 'Anele', last_name: 'Nkosi', email: 'anele@example.com', phone: '+27 82 555 0171', user_id: ids.anele, last_user_id: ids.anele }),
    // A plan, no workout logged for 12 days, and no check-in for a closed week.
    link('linkBongani', {
      first_name: 'Bongani',
      last_name: 'Zulu',
      email: 'bongani@example.com',
      user_id: ids.bongani,
      last_user_id: ids.bongani,
      created_at: '2026-10-18T08:00:00.000Z',
      invited_at: '2026-10-18T08:00:00.000Z',
      invite_answered_at: '2026-10-20T08:00:00.000Z',
    }),
    // Not on the app: two no-shows this month, and a session owed since October.
    link('linkCharlize', { first_name: 'Charlize', last_name: 'du Toit', email: 'charlize@example.com', phone: '+27 84 555 0133', invite_status: 'waiting', invite_answered_at: null, user_id: null, created_at: '2026-09-01T08:00:00.000Z', invited_at: '2026-09-01T08:00:00.000Z' }),
    // Not on the app: a pack used up, and a session owed since October.
    link('linkDumisani', { first_name: 'Dumi', last_name: 'Mthembu', email: 'dumi@example.com', invite_status: 'waiting', invite_answered_at: null, user_id: null, created_at: '2026-09-10T08:00:00.000Z', invited_at: '2026-09-10T08:00:00.000Z' }),
    // A pack that ends this week with sessions left.
    link('linkEsther', { first_name: 'Esther', last_name: 'Naidoo', email: 'esther@example.com', invite_status: 'waiting', invite_answered_at: null, user_id: null, created_at: '2026-10-01T08:00:00.000Z', invited_at: '2026-10-01T08:00:00.000Z' }),
    // Added last week with a phone number and no email: not invited yet.
    link('linkFarai', { first_name: 'Farai', last_name: 'Moyo', email: null, phone: '+27 71 555 0177', invite_status: 'waiting', invite_answered_at: null, user_id: null, created_at: '2026-11-10T08:00:00.000Z', invited_at: null }),
    // A check-in 20 minutes ago.
    link('linkGugu', { first_name: 'Gugu', last_name: 'Mkhize', email: 'gugu@example.com', user_id: ids.gugu, last_user_id: ids.gugu }),
    // A check-in three days ago.
    link('linkHlengiwe', { first_name: 'Hlengiwe', last_name: 'Dube', email: 'hlengiwe@example.com', user_id: ids.hlengiwe, last_user_id: ids.hlengiwe }),
    // Zinhle's client, invited yesterday, not on the app yet.
    link('linkMpho', { trainer_id: ids.zinhle, first_name: 'Mpho', last_name: 'Sibeko', email: 'mpho@example.com', phone: '+27 72 555 0188', invite_status: 'waiting', invite_answered_at: null, user_id: null, created_at: before(DAY), invited_at: before(DAY) }),
  ],
  sessions: [
    // Thandi: two booked sessions that ended without being marked ("2 sessions to mark").
    session(ids.sessionToMarkA, { client_id: ids.linkGugu, starts_at: at(13, '16:00') }),
    session(ids.sessionToMarkB, { client_id: ids.linkHlengiwe, starts_at: at(14, '09:00') }),
    // Charlize: two no-shows in the last 30 days, and a session she still owes.
    session(id(0x411), { client_id: ids.linkCharlize, starts_at: at(3, '07:00'), status: 'no_show', marked_at: at(3, '08:10') }),
    session(id(0x412), { client_id: ids.linkCharlize, starts_at: at(10, '07:00'), status: 'no_show', marked_at: at(10, '08:10') }),
    session(id(0x413), { client_id: ids.linkCharlize, starts_at: at(20, '07:00', 10), status: 'completed', marked_at: at(20, '08:05', 10) }),
    // Dumisani: his pack's five sessions, done, and one more since, not paid.
    ...packSessions(0x420, ids.linkDumisani, ids.packDumisani, 5, 15, 9),
    session(id(0x425), { client_id: ids.linkDumisani, starts_at: at(25, '09:00', 10), status: 'completed', marked_at: at(25, '10:05', 10) }),
    // Esther: five of her eight pack sessions done.
    ...packSessions(0x430, ids.linkEsther, ids.packEsther, 5, 12, 10),
    // Johan: a session to mark, and a video call on now with Sipho (08:30 to 09:30).
    session(ids.sessionJohanToMark, { trainer_id: base.johan, client_id: base.linkSiphoJohan, starts_at: at(12, '18:00'), price_cents: 52000 }),
    session(ids.sessionJohanLive, { trainer_id: base.johan, client_id: base.linkSiphoJohan, starts_at: at(16, '08:30'), online: true, price_cents: 52000 }),
    // Zinhle: a video call on now with Mpho, who is not on the app (08:45 to 09:45), with no price.
    session(ids.sessionZinhleLive, { trainer_id: ids.zinhle, client_id: ids.linkMpho, starts_at: at(16, '08:45'), online: true, price_cents: null }),
  ],
  session_packs: [
    { id: ids.packDumisani, trainer_id: base.thandi, client_id: ids.linkDumisani, sessions_total: 5, price_cents: 200000, currency: 'ZAR', sold_on: '2026-09-15', expires_on: null, paid_on: '2026-09-15', paid_method: 'eft', created_at: at(15, '08:00', 9) },
    { id: ids.packEsther, trainer_id: base.thandi, client_id: ids.linkEsther, sessions_total: 8, price_cents: 320000, currency: 'ZAR', sold_on: '2026-10-10', expires_on: '2026-11-20', paid_on: '2026-10-10', paid_method: 'card', created_at: at(10, '08:00', 10) },
  ],
  plan_assignments: [
    { id: ids.assignmentBongani, trainer_id: base.thandi, client_id: ids.linkBongani, program_id: base.program, name: 'Strong in 4 weeks', weeks: 8, starts_on: '2026-10-26', ends_on: '2026-12-20' },
  ],
  plan_items: [
    { id: ids.planItemBongani, trainer_id: base.thandi, client_id: ids.linkBongani, workout_id: base.workoutA, position: 0, weekdays: [2, 5], starts_on: '2026-10-26', ends_on: '2026-12-20', assignment_id: ids.assignmentBongani },
  ],
  workout_logs: [
    { id: ids.logBongani, user_id: ids.bongani, plan_item_id: ids.planItemBongani, workout_name: 'Full body A', day: '2026-11-04', started_at: at(4, '17:30'), finished_at: at(4, '18:20'), note: null },
  ],
  check_ins: [
    // Anele: two weeks unanswered.
    { id: ids.checkInAnele1, user_id: ids.anele, week_start: '2026-11-02', rating: 3, energy: 3, sleep: 2, stress: 3, wins: 'Kept to the plan', struggles: 'Sore knees', weight_kg: 66.2, created_at: at(10, '19:00'), updated_at: at(10, '19:00') },
    { id: ids.checkInAnele2, user_id: ids.anele, week_start: '2026-11-09', rating: 4, energy: 4, sleep: 3, stress: 2, wins: 'Two runs', struggles: null, weight_kg: 65.9, created_at: at(15, '19:00'), updated_at: at(15, '19:00') },
    // Bongani: answered, for a week before the closed one.
    { id: ids.checkInBongani, user_id: ids.bongani, week_start: '2026-10-26', rating: 4, energy: 3, sleep: 4, stress: 2, wins: null, struggles: null, weight_kg: 88.1, created_at: at(1, '18:00'), updated_at: at(1, '18:00') },
    // Gugu: 20 minutes ago. Hlengiwe: three days ago.
    { id: ids.checkInGugu, user_id: ids.gugu, week_start: '2026-11-09', rating: 5, energy: 4, sleep: 4, stress: 1, wins: 'New deadlift best', struggles: null, weight_kg: 59.5, created_at: before(20 * MIN), updated_at: before(20 * MIN) },
    { id: ids.checkInHlengiwe, user_id: ids.hlengiwe, week_start: '2026-11-09', rating: 2, energy: 2, sleep: 2, stress: 4, wins: null, struggles: 'Long hours at work', weight_kg: 72.3, created_at: before(3 * DAY), updated_at: before(3 * DAY) },
  ],
  check_in_replies: [{ id: id(0x711), check_in_id: ids.checkInBongani, trainer_id: base.thandi, body: 'Great week. Keep the sleep up.', created_at: at(2, '08:00'), updated_at: at(2, '08:00') }],
  health_forms: [
    {
      user_id: ids.anele,
      version: 1,
      answers: healthAnswers('joints'),
      details: 'Old knee injury from netball.',
      emergency_name: 'Thuli Nkosi',
      emergency_phone: '+27 82 555 0172',
      signed_name: 'Anele Nkosi',
      needs_doctor: true,
      signed_at: at(10, '18:00'),
      created_at: at(10, '18:00'),
      updated_at: at(10, '18:00'),
    },
  ],
  booking_requests: [
    { id: ids.askLayla, trainer_id: base.thandi, client_id: base.linkLayla, user_id: base.layla, starts_at: at(16, '10:00'), duration_minutes: 60, note: null, status: 'pending', created_at: before(25 * MIN) },
    { id: ids.askSipho, trainer_id: base.thandi, client_id: base.linkSipho, user_id: base.sipho, starts_at: at(18, '08:00'), duration_minutes: 60, note: 'Can we do the park again? My knee is better.', status: 'pending', created_at: before(2 * HOUR) },
    { id: ids.askLerato, trainer_id: base.thandi, client_id: base.linkLerato, user_id: base.lerato, starts_at: at(20, '17:00'), duration_minutes: 45, note: null, status: 'pending', created_at: at(15, '18:00') },
    {
      id: ids.askAnele,
      trainer_id: base.thandi,
      client_id: ids.linkAnele,
      user_id: ids.anele,
      starts_at: at(19, '06:00'),
      duration_minutes: 60,
      note: 'Early is the only time that works this week because of the school run. If 6 is too early for you, Friday at the same time is fine too.',
      status: 'pending',
      created_at: before(3 * DAY),
    },
    { id: ids.askApproved, trainer_id: base.thandi, client_id: base.linkSipho, user_id: base.sipho, starts_at: at(14, '10:00'), duration_minutes: 60, note: null, status: 'approved', created_at: at(12, '20:00'), answered_at: at(13, '07:30') },
    { id: ids.askDeclined, trainer_id: base.thandi, client_id: base.linkLerato, user_id: base.lerato, starts_at: at(15, '17:00'), duration_minutes: 45, note: 'Sunday evening?', status: 'declined', created_at: at(14, '12:00'), answered_at: at(15, '09:00') },
    { id: ids.askWithdrawn, trainer_id: base.thandi, client_id: base.linkLayla, user_id: base.layla, starts_at: at(13, '07:00'), duration_minutes: 60, note: null, status: 'withdrawn', created_at: at(11, '19:00'), answered_at: at(12, '21:00') },
  ],
  training_requests: [
    { id: ids.wantKagiso, user_id: base.kagiso, trainer_id: base.thandi, note: 'I want to get back into running after a long break.', phone: '+27 76 555 0155', status: 'pending', consented_at: before(HOUR), created_at: before(HOUR) },
    { id: ids.wantNaledi, user_id: ids.naledi, trainer_id: base.thandi, note: null, phone: null, status: 'pending', consented_at: before(2 * DAY), created_at: before(2 * DAY) },
    // An account that is gone since: no name.
    { id: ids.wantNobody, user_id: ids.nobody, trainer_id: base.thandi, note: 'Strength training twice a week.', phone: null, status: 'pending', consented_at: before(5 * DAY), created_at: before(5 * DAY) },
    { id: ids.wantAccepted, user_id: base.thabo, trainer_id: base.thandi, note: null, phone: null, status: 'accepted', consented_at: before(4 * DAY), created_at: before(4 * DAY), answered_at: before(2 * DAY) },
    { id: ids.wantDeclined, user_id: base.ayesha, trainer_id: base.thandi, note: 'Boxing fitness.', phone: null, status: 'declined', consented_at: before(6 * DAY), created_at: before(6 * DAY), answered_at: before(4 * DAY) },
    { id: ids.wantExpired, user_id: ids.lwazi, trainer_id: base.thandi, note: null, phone: null, status: 'expired', consented_at: before(12 * DAY), created_at: before(12 * DAY), answered_at: before(5 * DAY) },
  ],
  news: [
    // Unseen, on Home (booked, cancelled and health): three shown and "2 more updates".
    news('newsBooked', 'booked', base.linkSipho, before(30 * MIN), timePayload('session_id', at(19, '10:00'), 60, 'Sipho Ndlovu')),
    news('newsHealthNew', 'health', ids.linkAnele, before(50 * MIN), { change: 'create' }),
    news('newsCancelledPaid', 'cancelled', base.linkLerato, before(70 * MIN), timePayload('session_id', at(23, '17:30'), 45, 'Lerato Dlamini', { paid: true })),
    news('newsBookedLayla', 'booked', base.linkLayla, at(15, '20:15'), timePayload('session_id', at(21, '07:00'), 60, 'ليلى حسن')),
    news('newsCancelled', 'cancelled', base.linkSipho, at(15, '09:00'), timePayload('session_id', at(17, '10:00'), 60, 'Sipho Ndlovu')),
    // Unseen, on the Updates page only: a time asked for and someone asking to train.
    news('newsRequested', 'requested', base.linkLayla, before(25 * MIN), { request_id: ids.askLayla, starts_at: at(16, '10:00'), minutes: 60, name: 'ليلى حسن' }),
    news('newsTraining', 'training_request', null, before(HOUR), { request_id: ids.wantKagiso, name: 'Kagiso Molefe' }),
    // Seen, older.
    news('newsHealthChanged', 'health', ids.linkBongani, at(12, '07:40'), { change: 'update' }, true),
    news('newsHealthRemoved', 'health', base.linkLerato, at(3, '21:10'), { change: 'delete' }, true),
    // A kind Voltrix Coach has no words of its own for.
    news('newsOther', 'booking_answered', base.linkSipho, at(1, '10:00'), { request_id: ids.askApproved, approved: true }, true),
    // Older than the page's 30 days: never shown.
    news('newsOld', 'booked', base.linkSipho, at(10, '10:00', 10), timePayload('session_id', at(14, '10:00', 10), 60, 'Sipho Ndlovu'), true),
    ...johanNews(),
  ],
};

// ---------- Hooks ----------

// A function whose request never reaches the server (no signal), or several.
export function offline(...fns) {
  return {
    ...unreachable((method, path) => fns.some((fn) => path === `/rest/v1/rpc/${fn}`)),
    expectConsole: [/Failed to load resource: net::ERR_FAILED/],
  };
}

// A table that cannot be read (no signal).
export function tableOffline(table) {
  return {
    ...unreachable((method, path) => method === 'GET' && path === `/rest/v1/${table}`),
    expectConsole: [/Failed to load resource: net::ERR_FAILED/],
  };
}

// A change to a table that the database refuses with an error the app has no words of its own for (a 500).
export function refused(table, method) {
  return {
    table(req) {
      if (req.table !== table || req.method !== method) return;
      throw new RestError(500, { code: 'XX000', message: 'internal error', details: null, hint: null });
    },
    expectConsole: [/status of 500/],
  };
}

// Older updates (the second page of news) fail with a 500; the first page loads.
export const olderNewsFail = {
  table(req) {
    if (req.table !== 'news' || req.method !== 'GET' || !(Number(req.params.get('offset')) > 0)) return;
    throw new RestError(500, { code: 'XX000', message: 'internal error', details: null, hint: null });
  },
  expectConsole: [/status of 500/],
};

// answer_booking refused because the trainer has something else at that time now (round3.sql: hint 'busy').
export const timeFilled = {
  rpc(fn) {
    if (fn !== 'answer_booking') return;
    throw new RestError(400, { code: '22023', message: serverSentence('somethingElseTime'), details: null, hint: 'busy' });
  },
  expectConsole: [/status of 400/],
};

// answer_booking refused because the client withdrew the request meanwhile: the sentence that settles it.
export const requestWithdrawn = {
  rpc(fn, args, req) {
    if (fn === 'answer_booking') req.ctx.refuse('clientWithdrewRequest');
  },
  expectConsole: [/status of 400/],
};

// Approve answers with the new session's id. The fake sends a function's single text answer as it is, where PostgREST
// writes it as JSON ("…"), so the app could not read it (For the conductor in docs/worldwide/reports/c2.md). Until the
// fake does, this answers an approval itself: the base function does the work and the id goes out as JSON.
class JsonAnswer extends RestError {
  constructor(value) {
    super(200, { message: 'answer' });
    this.body = JSON.stringify(value);
  }
}
export const approveAnswersJson = {
  rpc(fn, args, req) {
    if (fn !== 'answer_booking' || !args.p_approve) return;
    throw new JsonAnswer(baseRpc.answer_booking(args, req.ctx));
  },
};

// answer_booking fails with an error the app has no words of its own for (a 500).
export const answerFailed = {
  rpc(fn) {
    if (fn !== 'answer_booking') return;
    throw new RestError(500, { code: 'XX000', message: 'internal error', details: null, hint: null });
  },
  expectConsole: [/status of 500/],
};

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

const byId = (page, testId) => page.locator(`[data-testid="${testId}"]`).first();

export async function click(page, testId) {
  const target = byId(page, testId);
  if (await shows(target)) await target.click();
  else await complain(page, `home: no ${testId} to press`);
}

// Waits for an element the state is about, and says so when it never shows.
export async function expect(page, testId, state = 'visible') {
  if (!(await shows(byId(page, testId), state))) await complain(page, `home: ${testId} is not ${state}`);
}

// The moment the sweep records a screen (lib/harness.mjs RECORD_AFTER_MS after the fixtures' clock).
const RECORDED = CLOCK + 20000;

// The page's clock paused a second before the sweep records it, so a toast raised now (shown for 2.5 s,
// components/toast.tsx) is on the screen then. A page already past that moment is reported.
export async function justBeforeRecording(page) {
  const at = RECORDED - 1000;
  const now = await page.evaluate(() => Date.now());
  if (now >= at) return complain(page, `home: the page's clock is ${now - at} ms past the moment a toast is raised`);
  await page.clock.pauseAt(new Date(at));
}

// The toast the app raised (components/toast.tsx), drawn.
export const toastShown = (page) => expect(page, 'toast');

// Scrolls the page's list to its end, so the Updates page asks for older updates.
export async function scrollToEnd(page) {
  const done = await page.evaluate(() => {
    const scrollers = [...document.querySelectorAll('*')].filter((el) => {
      const s = getComputedStyle(el);
      return /(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 10;
    });
    const el = scrollers.sort((a, b) => b.scrollHeight - a.scrollHeight)[0];
    if (!el) return false;
    el.scrollTop = el.scrollHeight;
    el.dispatchEvent(new Event('scroll', { bubbles: true }));
    return true;
  });
  if (!done) await complain(page, 'home: nothing to scroll');
}

// Waits until the fake's live connection has `topic` joined (the app subscribes once its screen is up).
async function joined(page, s, topic) {
  for (let i = 0; i < 100; i += 1) {
    if (s.fake.realtime.joined().some((j) => j.topic === topic)) return true;
    await page.waitForTimeout(100);
  }
  await complain(page, `home: nobody joined ${topic}`);
  return false;
}

// News from a client while Home is open, as the database tells it (round3.sql tell(): the row, then 'news' to the
// trainer's inbox with its id and kind): Home fetches the row and raises a toast. The clock stops a second before the
// recording moment first, so the toast is still on the screen then.
export async function liveNews(page, s, key, kind, clientId, payload) {
  const row = { id: ids[key], person_id: base.thandi, kind, client_id: clientId, payload, created_at: new Date(await page.evaluate(() => Date.now())).toISOString(), seen_at: null };
  if (!(await joined(page, s, `inbox:${base.thandi}`))) return;
  s.fake.db.rows('news').push(row);
  await justBeforeRecording(page);
  s.fake.realtime.broadcast(`inbox:${base.thandi}`, 'news', { id: row.id, kind, client_id: clientId });
  await toastShown(page);
}

// A request withdrawn while its sheet is open (round3.sql news_settled: 'news' with kind 'withdrawn').
export async function withdrawn(page, s, requestId) {
  if (!(await joined(page, s, `inbox:${base.thandi}`))) return;
  s.fake.realtime.broadcast(`inbox:${base.thandi}`, 'news', { kind: 'withdrawn', request_id: requestId });
}

export { at, before, dayOf, people };
