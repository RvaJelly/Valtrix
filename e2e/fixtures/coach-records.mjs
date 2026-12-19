// The client records of Voltrix Coach (PLAN C3, area 4): a client's page (Overview, Plan, Progress), the health form,
// Check a food and the barcode page. Thandi's clients in every state the page draws: Naledi with everything logged
// (money owed, a pack, a weekly booking, sessions to mark, a program, single workouts, a nutrition
// plan with a meal saved under its default name, a food diary, weight, measurements, photos, check-ins with and
// without replies, workouts and personal bests, habits, a health form with yes answers); Mpho paused, with a doctor's
// OK, a pack used up and money owed only in another currency; Bongani, who can't book himself, whose account name is
// another one, whose program starts in three weeks and who signed his form again after the doctor's OK; and the clients
// not in Voltrix: invited with a shared code, invited through their account's email, declined, left, gone, and one
// with only a phone number and a free price. Ids start with `c0a4` (fixtures/ids.mjs).
//
// No RPC handlers: clients_overview_v2, client_* and the rest are the base fixture's (base.mjs has client_records
// answer nothing, so "New bests" never shows here; apps/coach/tests/records-bests.test.ts holds its words). The
// hooks below make a request fail, a function be missing, or a reload fail after the first load.
//
// The steps never throw: an element that does not show is reported on the page's console, so the sweep's console
// check fails that state with the reason, and the same states open on a build from before the change (english --base).
import { RestError } from '../fake/postgrest.mjs';
import { unreachable } from '../lib/hooks.mjs';
import { ids } from './base.mjs';
import { TERMS } from './base/functions.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'coach-records';
const id = (n) => fixtureId('c0a4', n);

// The fixtures' clock is 2026-11-16T07:00:00Z: Monday 09:00 in Johannesburg, where Thandi works.
const CLOCK = Date.parse('2026-11-16T07:00:00.000Z');
const local = (day, time) => new Date(`${day}T${time}:00+02:00`).toISOString();

export const recordIds = {
  naledi: id(0x01),
  mpho: id(0x02),
  bongani: id(0x03),
  gone: id(0x0f), // Sizwe's deleted account: no auth.users row
  linkNaledi: id(0x101),
  linkMpho: id(0x102), // paused
  linkBongani: id(0x103), // can't book himself
  linkAyanda: id(0x104), // invite code shared on WhatsApp three days ago
  linkKagiso: id(0x105), // invited through the email of his Voltrix account
  linkZodwa: id(0x106), // said no
  linkLwazi: id(0x107), // left
  linkSizwe: id(0x108), // deleted his account
  linkThulani: id(0x109), // not in Voltrix, no email, free sessions
  checkInWaiting: id(0x801), // Naledi's newest check-in, not answered
  checkInWaitingToo: id(0x802),
  checkInReplied: id(0x803),
  checkInOld: id(0x805), // the fifth: further down than the first four
  mealPlan: id(0x601),
};
const r = recordIds;

// ---------- People ----------

const users = [
  [r.naledi, 'naledi@example.com', 'Naledi Khoza'],
  [r.mpho, 'mpho@example.com', 'Mpho Sithebe'],
  // His account's name is not the one Thandi gave him: "Not who you expected?"
  [r.bongani, 'ben.dube@example.com', 'Ben Dube'],
];

const link = (key, fields) => ({
  id: r[key],
  trainer_id: ids.thandi,
  status: 'active',
  created_at: '2026-10-25T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  invited_at: '2026-10-25T08:00:00.000Z',
  invite_status: 'waiting',
  invite_answered_at: null,
  self_booking: true,
  user_id: null,
  ...fields,
});
const joined = (person) => ({ user_id: person, last_user_id: person, invite_status: 'joined', invite_answered_at: '2026-10-26T08:00:00.000Z' });

const clients = [
  link('linkNaledi', {
    ...joined(r.naledi),
    first_name: 'Naledi',
    last_name: 'Khoza',
    email: 'naledi@example.com',
    phone: '+27 72 555 0188',
    goal: 'Run my first half marathon in March',
    notes: 'Sprained her left ankle in August. Prefers early mornings.',
    session_price_cents: 50000,
    created_at: '2026-03-14T08:00:00.000Z',
    invited_at: '2026-03-14T08:00:00.000Z',
    invite_answered_at: '2026-03-15T08:00:00.000Z',
  }),
  link('linkMpho', {
    ...joined(r.mpho),
    first_name: 'Mpho',
    last_name: 'Sithebe',
    email: 'mpho@example.com',
    goal: 'Move more at the desk job',
    status: 'paused',
    doctor_ok_on: '2026-10-28',
  }),
  link('linkBongani', {
    ...joined(r.bongani),
    first_name: 'Bongani',
    last_name: 'Dube',
    email: 'ben.dube@example.com',
    phone: '+27 61 555 0123',
    self_booking: false,
    doctor_ok_on: '2026-10-30',
  }),
  link('linkAyanda', {
    first_name: 'Ayanda',
    last_name: 'Mokoena',
    email: 'ayanda@example.com',
    phone: '+27 76 555 0144',
    invite_code: 'R4TY8KQ2',
    invite_code_at: '2026-11-13T08:00:00.000Z',
    invite_shared_at: '2026-11-13T08:05:00.000Z',
  }),
  link('linkKagiso', { first_name: 'Kagiso', last_name: 'Molefe', email: 'kagiso@example.com' }),
  link('linkZodwa', {
    first_name: 'Zodwa',
    last_name: 'Nkosi',
    email: 'zodwa@example.com',
    invite_status: 'declined',
    invite_answered_at: '2026-11-08T08:00:00.000Z',
  }),
  link('linkLwazi', {
    first_name: 'Lwazi',
    last_name: 'Ngcobo',
    phone: '+27 74 555 0166',
    invite_status: 'left',
    invite_answered_at: '2026-11-05T09:00:00.000Z',
    doctor_ok_on: '2026-10-01',
  }),
  link('linkSizwe', {
    first_name: 'Sizwe',
    last_name: 'Mahlangu',
    phone: '+27 71 555 0177',
    // The database let go of his account (user_id null); the row still names it.
    last_user_id: r.gone,
  }),
  link('linkThulani', { first_name: 'Thulani', last_name: 'Zwane', phone: '+27 82 555 0190', session_price_cents: 0 }),
];

// ---------- Sessions, packs and the weekly booking ----------

const session = (n, client_id, day, time, fields) => ({
  id: id(0x200 + n),
  trainer_id: ids.thandi,
  client_id,
  starts_at: local(day, time),
  duration_minutes: 60,
  location: 'Emmarentia Dam',
  status: 'completed',
  price_cents: 50000,
  currency: 'ZAR',
  booked_by: null,
  ...fields,
});
const marked = (day, time) => ({ marked_at: local(day, time) });
const packNaledi = id(0x301);
const packMpho = id(0x302);
const seriesNaledi = id(0x311);

const sessions = [
  // Naledi: paid (one a video call), owed, a no-show, two from her pack, one still to mark, and her Wednesdays.
  session(1, r.linkNaledi, '2026-10-26', '07:00', { ...marked('2026-10-26', '08:05'), paid_on: '2026-10-26', paid_method: 'cash' }),
  session(2, r.linkNaledi, '2026-10-19', '07:00', { ...marked('2026-10-19', '08:05'), location: null, online: true, paid_on: '2026-10-19', paid_method: 'card' }),
  session(3, r.linkNaledi, '2026-11-02', '07:00', marked('2026-11-02', '08:05')),
  session(4, r.linkNaledi, '2026-11-06', '07:00', { ...marked('2026-11-06', '08:05'), status: 'no_show' }),
  session(5, r.linkNaledi, '2026-11-09', '07:00', { ...marked('2026-11-09', '08:05'), pack_id: packNaledi, price_cents: null }),
  session(6, r.linkNaledi, '2026-11-11', '07:00', { ...marked('2026-11-11', '08:05'), pack_id: packNaledi, price_cents: null }),
  session(7, r.linkNaledi, '2026-11-13', '07:00', { status: 'scheduled' }),
  session(8, r.linkNaledi, '2026-11-18', '07:00', { status: 'scheduled', series_id: seriesNaledi, pack_id: packNaledi, price_cents: null }),
  session(9, r.linkNaledi, '2026-11-25', '07:00', { status: 'scheduled', series_id: seriesNaledi }),
  session(10, r.linkNaledi, '2026-12-02', '07:00', { status: 'scheduled', series_id: seriesNaledi }),
  // Mpho: a pack of four, all used; a session in dollars not paid yet.
  ...['2026-09-07', '2026-09-14', '2026-09-21', '2026-09-28'].map((day, i) =>
    session(0x11 + i, r.linkMpho, day, '12:30', { ...marked(day, '13:30'), pack_id: packMpho, price_cents: null, location: 'Sandton office park' }),
  ),
  session(0x15, r.linkMpho, '2026-10-15', '12:30', { ...marked('2026-10-15', '13:30'), price_cents: 6000, currency: 'USD', location: 'Sandton office park' }),
  // Lwazi and Sizwe, before they left.
  session(0x21, r.linkLwazi, '2026-10-20', '18:00', { ...marked('2026-10-20', '19:05'), paid_on: '2026-10-20', paid_method: 'eft' }),
  session(0x22, r.linkSizwe, '2026-09-15', '18:00', { ...marked('2026-09-15', '19:05'), paid_on: '2026-09-15', paid_method: 'card' }),
];

const packs = [
  { id: packNaledi, trainer_id: ids.thandi, client_id: r.linkNaledi, sessions_total: 8, price_cents: 360000, currency: 'ZAR', sold_on: '2026-11-01', expires_on: '2026-12-31' },
  { id: packMpho, trainer_id: ids.thandi, client_id: r.linkMpho, sessions_total: 4, price_cents: 150000, currency: 'ZAR', sold_on: '2026-09-01', expires_on: '2027-03-01', paid_on: '2026-09-01', paid_method: 'eft' },
];

const series = [
  {
    id: seriesNaledi,
    trainer_id: ids.thandi,
    client_id: r.linkNaledi,
    weekday: 3,
    start_time: '07:00',
    duration_minutes: 60,
    time_zone: 'Africa/Johannesburg',
    location: 'Emmarentia Dam',
    price_cents: 50000,
    starts_on: '2026-11-18',
    made_until: '2026-12-02',
  },
];

// ---------- Plans ----------

const program = id(0x401);
const workout = (n, name, fields = {}) => ({ id: id(0x410 + n), trainer_id: ids.thandi, name, created_at: '2026-11-08T08:00:00.000Z', updated_at: '2026-11-08T08:00:00.000Z', ...fields });
const assignment = (n, client_id, name, weeks, starts_on, ends_on, program_id = null) => ({
  id: id(0x430 + n),
  trainer_id: ids.thandi,
  client_id,
  program_id,
  name,
  weeks,
  starts_on,
  ends_on,
  created_at: local(starts_on, '08:00'),
  updated_at: local(starts_on, '08:00'),
});
const aHalf = id(0x431);
const aMpho = id(0x434);
const aBongani = id(0x435);
const own = (a) => ({ client_id: a === aMpho ? r.linkMpho : r.linkNaledi, assignment_id: a });
const workouts = [
  workout(1, 'Strength for runners', own(aHalf)),
  workout(2, 'Easy run', own(aHalf)),
  workout(3, 'Long run', own(aHalf)),
  workout(4, 'Mobility flow'),
  workout(5, 'Core circuit'),
  workout(6, 'Desk stretch', own(aMpho)),
];
const w = (n) => id(0x410 + n);
const item = (n, client_id, workout_id, weekdays, fields) => ({
  id: id(0x450 + n),
  trainer_id: ids.thandi,
  client_id,
  workout_id,
  position: n,
  weekdays,
  note: null,
  created_at: '2026-11-08T08:00:00.000Z',
  updated_at: '2026-11-08T08:00:00.000Z',
  ...fields,
});
const inProgram = (a, starts_on, ends_on) => ({ assignment_id: a, starts_on, ends_on });
export const planIds = { strength: id(0x451), easy: id(0x452), long: id(0x453), mobility: id(0x454), core: id(0x455) };
const p = planIds;
const items = [
  item(1, r.linkNaledi, w(1), [1], inProgram(aHalf, '2026-11-09', '2026-12-20')),
  item(2, r.linkNaledi, w(2), [2, 4], inProgram(aHalf, '2026-11-09', '2026-12-20')),
  item(3, r.linkNaledi, w(3), [6], inProgram(aHalf, '2026-11-09', '2026-12-20')),
  // Two single workouts: any day with a note, and Wednesdays and Fridays.
  item(4, r.linkNaledi, w(4), [], { note: 'After each run', starts_on: '2026-10-19' }),
  item(5, r.linkNaledi, w(5), [3, 5], { starts_on: '2026-10-19' }),
  item(6, r.linkMpho, w(6), [1, 3, 5], inProgram(aMpho, '2026-11-09', '2026-11-22')),
  item(7, r.linkBongani, ids.workoutA, [1], inProgram(aBongani, '2026-12-07', '2027-01-03')),
  item(8, r.linkBongani, ids.workoutB, [4], inProgram(aBongani, '2026-12-07', '2027-01-03')),
  item(9, ids.linkPieter, w(4), [], { starts_on: '2026-11-14' }),
];
const tick = (plan_item_id, done_on) => ({ plan_item_id, done_on, user_id: r.naledi, created_at: local(done_on, '18:00') });

// ---------- Food ----------

const food = (n, day, meal, fields, time) => ({ id: id(0x700 + n), user_id: r.naledi, day, meal, created_at: local(day, time), ...fields });

// ---------- Progress ----------

const weight = (user_id, day, weight_kg) => ({ user_id, day, weight_kg, created_at: local(day, '07:00'), updated_at: local(day, '07:00') });
const photo = (n, day, pose) => ({
  id: id(0x900 + n),
  user_id: r.naledi,
  day,
  pose,
  path: `${r.naledi}/${day}-${pose}.png`,
  width: 600,
  height: 800,
  created_at: local(day, '07:10'),
  updated_at: local(day, '07:10'),
});
const photos = [photo(1, '2026-11-16', 'front'), photo(2, '2026-11-16', 'side'), photo(3, '2026-11-16', 'back'), photo(4, '2026-10-12', 'front')];
const checkIn = (n, user_id, week_start, answers, fields, sent) => ({
  id: id(0x800 + n),
  user_id,
  week_start,
  ...answers,
  wins: null,
  struggles: null,
  weight_kg: null,
  created_at: sent,
  updated_at: sent,
  ...fields,
});
const answers = (rating, energy, sleep, stress) => ({ rating, energy, sleep, stress });

// Each workout: its log, then its sets by exercise ([name, [[kg, reps], ...]]; null for a set just done).
const logs = [];
const sets = [];
function logged(n, day, name, from, to, plan_item_id, exercises = [], note = null) {
  const logId = id(0xa00 + n);
  logs.push({ id: logId, user_id: r.naledi, plan_item_id, workout_name: name, day, started_at: local(day, from), finished_at: local(day, to), note, created_at: local(day, to) });
  exercises.forEach(([exercise, done], position) =>
    done.forEach(([kg, reps], i) =>
      sets.push({ id: id(0xb00 + n * 0x20 + position * 8 + i), log_id: logId, user_id: r.naledi, position, exercise_name: exercise, set_number: i + 1, weight_kg: kg, reps }),
    ),
  );
}
const just = [null, null];
logged(1, '2026-11-16', 'Strength for runners', '06:30', '07:20', p.strength, [
  ['Goblet squat', [[20, 10], [22.5, 8], [22.5, 8]]],
  ['Romanian deadlift', [[40, 10], [45, 8]]],
  ['Plank', [just, just]],
], 'Legs felt heavy after the long run.');
logged(2, '2026-11-14', 'Long run', '07:00', '08:35', p.long, [], 'Ran 14 km at an easy pace.');
logged(3, '2026-11-12', 'Easy run', '06:00', '06:45', p.easy, [['Hill sprints', Array.from({ length: 6 }, () => [null, 1])]]);
logged(4, '2026-11-10', 'Easy run', '06:10', '06:52', p.easy, [['Walking lunge', [[12, 12], [12, 12]]]]);
logged(5, '2026-11-09', 'Strength for runners', '17:30', '18:30', p.strength, [
  ['Goblet squat', [[20, 10], [20, 10], [20, 10]]],
  ['Push-up', [[null, 15], [null, 12]]],
  ['Step-up', [[10, 10], [10, 10]]],
]);
logged(6, '2026-11-07', 'Park run', '08:00', '08:28', null);
logged(7, '2026-11-02', 'Strength for runners', '17:00', '18:05', null, [
  ['Goblet squat', [[18, 10], [18, 10]]],
  ['Dumbbell row', [[14, 10], [14, 10]]],
]);

const habit = (day, water_ml, steps, sleep_minutes = null) => ({ user_id: r.naledi, day, water_ml, steps, sleep_minutes, created_at: local(day, '21:00'), updated_at: local(day, '21:00') });

// ---------- Health forms ----------

const QUESTIONS = ['heart', 'chest_pain', 'dizzy', 'condition', 'medicine', 'joints', 'supervised', 'pregnant'];
// signed_name: the name the client typed to sign (not null in the database, 2 to 200 characters).
const form = (user_id, signed_name, yes, signed_at, fields = {}) => ({
  user_id,
  version: 1,
  answers: Object.fromEntries(QUESTIONS.map((q) => [q, yes.includes(q)])),
  details: null,
  emergency_name: null,
  emergency_phone: null,
  // A generated column in the database (health_needs_doctor): the fake reads it as stored.
  needs_doctor: yes.length > 0,
  signed_name,
  signed_at,
  created_at: signed_at,
  updated_at: signed_at,
  ...fields,
});

export const tables = {
  'auth.users': users.map(([uid, email, full_name]) => ({ id: uid, email, raw_user_meta_data: { full_name, role: 'client' }, created_at: '2026-03-15T08:00:00.000Z' })),
  profiles: users.map(([uid, , full_name]) => ({
    id: uid,
    role: 'client',
    full_name,
    created_at: '2026-03-15T08:00:00.000Z',
    updated_at: '2026-11-10T08:00:00.000Z',
    preferences: {},
    terms_version: TERMS,
    terms_accepted_at: '2026-03-15T08:00:00.000Z',
  })),
  clients,
  sessions,
  session_packs: packs,
  session_series: series,
  programs: [{ id: program, trainer_id: ids.thandi, name: '10K base', description: 'Six weeks of easy miles and strength.', weeks: 6, created_at: '2026-11-08T08:00:00.000Z', updated_at: '2026-11-08T08:00:00.000Z' }],
  plan_assignments: [
    assignment(1, r.linkNaledi, '10K base', 6, '2026-11-09', '2026-12-20', program),
    assignment(2, r.linkNaledi, 'Couch to 5K', 6, '2026-09-07', '2026-10-02'),
    assignment(3, r.linkNaledi, 'Winter strength', 5, '2026-06-01', '2026-07-03'),
    assignment(4, r.linkMpho, 'Desk reset', 2, '2026-11-09', '2026-11-22'),
    assignment(5, r.linkBongani, 'Lift', 4, '2026-12-07', '2027-01-03', ids.program),
  ],
  workouts,
  plan_items: items,
  plan_completions: [
    tick(p.strength, '2026-11-16'),
    tick(p.mobility, '2026-11-16'),
    tick(p.strength, '2026-11-09'),
    tick(p.easy, '2026-11-10'),
    tick(p.mobility, '2026-11-11'),
    tick(p.easy, '2026-11-12'),
    tick(p.long, '2026-11-14'),
  ],
  nutrition_plans: [
    {
      id: r.mealPlan,
      trainer_id: ids.thandi,
      client_id: r.linkNaledi,
      kcal: 2200,
      protein_g: 140,
      carbs_g: 180,
      fat_g: 70,
      // The second meal was saved without a name, under the app's default one (client-nutrition.tsx).
      meals: [
        { name: 'Breakfast', food: 'Oats with banana and peanut butter' },
        { name: 'Meal 2', food: 'Chicken wrap and an apple' },
        { name: 'Dinner', food: 'Salmon, brown rice and vegetables' },
      ],
      notes: 'Drink 2 litres of water a day.',
      created_at: '2026-11-02T08:00:00.000Z',
      updated_at: '2026-11-09T08:00:00.000Z',
    },
    // Only a protein target.
    { id: id(0x602), trainer_id: ids.thandi, client_id: r.linkBongani, kcal: null, protein_g: 180, carbs_g: null, fat_g: null, meals: [], notes: null, created_at: '2026-11-10T08:00:00.000Z', updated_at: '2026-11-10T08:00:00.000Z' },
    // A plan Pieter sees once he joins.
    { id: id(0x603), trainer_id: ids.thandi, client_id: ids.linkPieter, kcal: 1800, protein_g: null, carbs_g: null, fat_g: null, meals: [], notes: 'Less sugar in your coffee.', created_at: '2026-11-14T08:00:00.000Z', updated_at: '2026-11-14T08:00:00.000Z' },
  ],
  food_diary: [
    // Today: grams with a brand, a serving, millilitres; yesterday nothing; earlier days.
    food(1, '2026-11-16', 'breakfast', { name: 'Rolled oats', brand: 'Jungle', barcode: '6001052001234', amount: 80, unit: 'g', kcal: 300, protein: 10.4, carbs: 50.6, fat: 5.6 }, '06:00'),
    food(2, '2026-11-16', 'breakfast', { name: 'Banana', amount: 1, unit: 'serving', kcal: 105, protein: 1.3, carbs: 27, fat: 0.4 }, '06:01'),
    food(3, '2026-11-16', 'lunch', { name: 'Chicken wrap', amount: 1, unit: 'serving', kcal: 450, protein: 32, carbs: 45, fat: 14 }, '08:30'),
    food(4, '2026-11-16', 'snacks', { name: 'Rooibos iced tea', brand: 'Lipton', barcode: '6001087012345', amount: 330, unit: 'ml', kcal: 96, protein: 0, carbs: 24, fat: 0 }, '08:45'),
    food(5, '2026-11-14', 'dinner', { name: 'Grilled salmon', amount: 150, unit: 'g', kcal: 312, protein: 30, carbs: 0, fat: 21 }, '19:00'),
    food(6, '2026-11-14', 'dinner', { name: 'Brown rice', amount: 180, unit: 'g', kcal: 202, protein: 4.7, carbs: 42.3, fat: 1.6 }, '19:01'),
    food(7, '2026-11-12', 'lunch', { name: 'Greek salad', amount: 2, unit: 'serving', kcal: 560, protein: 14, carbs: 20, fat: 46 }, '12:30'),
    food(8, '2026-11-11', 'breakfast', { name: 'Rolled oats', brand: 'Jungle', amount: 60, unit: 'g', kcal: 225, protein: 7.8, carbs: 38, fat: 4.2 }, '06:00'),
  ],
  body_weights: [
    // Naledi: 1.8 kg down in 30 days (the weight closest to 30 days before the latest is 19 Oct's).
    ...[
      ['2026-10-12', 81],
      ['2026-10-19', 80.2],
      ['2026-10-26', 79.6],
      ['2026-11-02', 79],
      ['2026-11-09', 78.6],
      ['2026-11-16', 78.4],
    ].map(([day, kg]) => weight(r.naledi, day, kg)),
    // Bongani: the same as 30 days ago. Mpho: one weight only.
    weight(r.bongani, '2026-10-17', 90),
    weight(r.bongani, '2026-11-16', 90),
    weight(r.mpho, '2026-11-01', 64.5),
  ],
  body_measurements: [
    // The arm not measured on the latest day, the chest unchanged, the thigh measured once.
    { user_id: r.naledi, day: '2026-10-12', waist_cm: 82, hips_cm: 98, chest_cm: 92, arm_cm: 30, thigh_cm: 56, created_at: local('2026-10-12', '07:05'), updated_at: local('2026-10-12', '07:05') },
    { user_id: r.naledi, day: '2026-11-02', waist_cm: 80.5, hips_cm: 97, chest_cm: 92, arm_cm: 30.5, thigh_cm: null, created_at: local('2026-11-02', '07:05'), updated_at: local('2026-11-02', '07:05') },
    { user_id: r.naledi, day: '2026-11-16', waist_cm: 79, hips_cm: 96.5, chest_cm: 92, arm_cm: null, thigh_cm: null, created_at: local('2026-11-16', '07:05'), updated_at: local('2026-11-16', '07:05') },
  ],
  progress_photos: photos,
  check_ins: [
    // Naledi's six weeks, newest first: two waiting for a reply (a hard week, with the worrying answers), two replied.
    checkIn(1, r.naledi, '2026-11-09', answers(2, 2, 1, 5), { struggles: 'Work deadlines all week. I skipped the long run on Saturday.', weight_kg: 78.4 }, '2026-11-15T16:30:00.000Z'),
    checkIn(2, r.naledi, '2026-11-02', answers(4, 4, 4, 2), { wins: 'My first 10 km run without walking!', weight_kg: 79 }, '2026-11-08T15:00:00.000Z'),
    checkIn(3, r.naledi, '2026-10-26', answers(5, 5, 4, 1), { wins: 'Felt strong on every run.', struggles: 'Sore calves' }, '2026-11-01T15:00:00.000Z'),
    checkIn(4, r.naledi, '2026-10-19', answers(3, 3, 3, 3), { weight_kg: 80.2 }, '2026-10-25T15:00:00.000Z'),
    checkIn(5, r.naledi, '2026-10-12', answers(3, 3, 2, 4), { struggles: 'Slept badly most nights.' }, '2026-10-18T15:00:00.000Z'),
    checkIn(6, r.naledi, '2026-10-05', answers(4, 3, 4, 2), { wins: 'Started running again.' }, '2026-10-11T15:00:00.000Z'),
    // Sent nine days before the clock: a one-digit "9 days" under Last check-in. A two-digit count fits in English and
    // in en-XA (the message's max is 12), but ar-XB's plural marker ("[many] 23 days", 14 graphemes) is wider than the
    // strip's column at 360 px, and the web does not shrink the text as phones do (reports/c3.md, For the conductor).
    checkIn(7, r.mpho, '2026-11-02', answers(3, 3, 3, 3), {}, '2026-11-07T10:00:00.000Z'),
  ],
  check_in_replies: [
    { id: id(0x881), check_in_id: id(0x803), trainer_id: ids.thandi, body: 'Great week! Stretch your calves after each run.', created_at: '2026-11-02T06:00:00.000Z', updated_at: '2026-11-02T06:00:00.000Z' },
    { id: id(0x882), check_in_id: id(0x804), trainer_id: ids.thandi, body: 'Steady week. Keep the easy runs easy.', created_at: '2026-10-26T06:00:00.000Z', updated_at: '2026-10-26T06:00:00.000Z' },
  ],
  workout_logs: logs,
  workout_sets: sets,
  habit_targets: [{ user_id: r.naledi, water_ml: 3000, steps: 10000, sleep_minutes: 450, created_at: '2026-10-01T08:00:00.000Z', updated_at: '2026-10-01T08:00:00.000Z' }],
  // Water and steps on five of the last seven days; no sleep logged at all.
  habit_days: [habit('2026-11-10', 3200, 12034), habit('2026-11-11', 2100, 8000), habit('2026-11-13', 3000, 10500), habit('2026-11-15', 1500, 4300), habit('2026-11-16', 500, 1200)],
  health_forms: [
    // Naledi: two yes answers, details and an emergency contact, changed after she signed; no doctor's OK yet.
    form(r.naledi, 'Naledi Khoza', ['condition', 'joints'], '2026-11-03T05:30:00.000Z', {
      details: 'I sprained my left ankle in August. It is fine now but stiff in the morning.',
      emergency_name: 'Thabo Khoza',
      emergency_phone: '+27 82 555 0123',
      updated_at: '2026-11-10T14:00:00.000Z',
    }),
    // Mpho: a yes, and the doctor's OK on 28 Oct, after he signed.
    form(r.mpho, 'Mpho Sithebe', ['medicine'], '2026-10-20T06:00:00.000Z'),
    // Bongani: signed again on 12 Nov, after the doctor's OK of 30 Oct; only an emergency number.
    form(r.bongani, 'Bongani Dube', ['heart'], '2026-11-12T04:00:00.000Z', { emergency_phone: '+27 83 555 0199' }),
    // Sipho (base): every answer no.
    form(ids.sipho, 'Sipho Ndlovu', [], '2026-11-02T06:00:00.000Z', { emergency_name: 'Nandi Ndlovu', emergency_phone: '+27 82 555 0110' }),
  ],
};

// The progress photos (e2e/fixtures/files): one still for each.
export const storage = Object.fromEntries(photos.map((ph) => [`progress-photos/${ph.path}`, { file: 'story.png' }]));

// ---------- Hooks ----------

const failure = () => new RestError(500, { code: 'XX000', message: 'internal error', details: null, hint: null });

// A function the database doesn't have yet (an older database): PostgREST answers 404 with PGRST202.
export function missing(...fns) {
  return {
    rpc(name) {
      if (!fns.includes(name)) return;
      throw new RestError(404, { code: 'PGRST202', message: `Could not find the function public.${name} in the schema cache`, details: null, hint: null });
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

// Functions whose requests never reach the server (no signal).
export function offline(...fns) {
  return {
    ...unreachable((method, path) => fns.some((fn) => path === `/rest/v1/rpc/${fn}`)),
    expectConsole: [/Failed to load resource: net::ERR_FAILED/],
  };
}

// The stored files of the progress photos can't be fetched (no signal): their links are signed, the pictures don't come.
export const photosUnreachable = {
  ...unreachable((method, path) => method === 'GET' && path.startsWith('/storage/v1/object/sign/progress-photos/')),
  expectConsole: [/Failed to load resource: net::ERR_FAILED/],
};

// A request that works on the first load and fails once a step has called failFromNow(s): a reload that fails while
// the page shows what it loaded before. `match(req)` picks the table or function request.
export function failsLater(match) {
  const check = (req) => {
    if (req.ctx?.fake?.failLater && match(req)) throw failure();
  };
  return { table: check, rpc: (_fn, _args, req) => check(req), expectConsole: [/status of 500/] };
}
export const failFromNow = (s) => {
  s.fake.failLater = true;
};

// The reply refused by the database with its own words: the check-in is no longer one this trainer may answer (the
// client left meanwhile), as reply_to_check_in raises it.
export const replyRefused = {
  rpc(fn, _args, req) {
    if (fn === 'reply_to_check_in') req.ctx.refuse('checkInNoLonger', { code: '42501', status: 403 });
  },
  expectConsole: [/status of 403/],
};

// More workouts than the first five can't be loaded ("Show more" pressed without signal).
// Online booking turned off for Thandi before her booking rules are read: the client page then has no "Books in
// Voltrix" row.
export const bookingOff = {
  table(req) {
    if (req.table === 'booking_rules') for (const row of req.ctx.db.rows('booking_rules')) row.enabled = false;
  },
};

export const moreWorkoutsFail = {
  rpc(fn, args) {
    if (fn === 'client_workout_logs' && Number(args.p_limit) > 5) throw failure();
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

export async function press(page, locator, what) {
  if (await shows(locator)) await locator.click();
  else await complain(page, `records: no ${what} to press`);
}

export async function type(page, locator, text, what) {
  if (await shows(locator)) await locator.fill(text);
  else await complain(page, `records: no ${what} to type in`);
}

const byId = (page, testId) => page.locator(`[data-testid="${testId}"]`).first();
export const click = (page, testId) => press(page, byId(page, testId), testId);
export const fill = (page, testId, text) => type(page, byId(page, testId), text, testId);
// Something found by a fixture's own words (a workout's name, a phone number), which stay the same in every locale.
export const clickText = (page, text) => press(page, page.getByText(text, { exact: true }).first(), `"${text}"`);
// The n-th button after an element (1 is the next one): found by the page's shape, which the build from before
// Release C has too (english --base), in every locale.
export const buttonAfter = (locator, n = 1) => locator.locator(`xpath=following::*[@role="button"][${n}]`);
export const buttonBefore = (locator, n = 1) => locator.locator(`xpath=preceding::*[@role="button"][${n}]`);
export const afterText = (page, text, n = 1) => buttonAfter(page.getByText(text, { exact: true }).first(), n);
export const afterId = (page, testId, n = 1) => buttonAfter(byId(page, testId), n);
// The open sheet (components/sheet.tsx draws a modal dialog).
export const sheet = (page) => page.locator('[role="dialog"][aria-modal="true"]').last();

// Waits for an element the state is about, and says so when it never shows.
export async function expect(page, testId, state = 'visible') {
  if (!(await shows(byId(page, testId), state))) await complain(page, `records: ${testId} is not ${state}`);
}
export async function expectThere(page, locator, what) {
  if (!(await shows(locator))) await complain(page, `records: ${what} is not shown`);
}

// A dialog the app raised (window.confirm or window.alert on the web; the harness answers No and records it).
export async function dialogShown(page, s, what) {
  const deadline = Date.now() + 10000;
  while (Date.now() < deadline) {
    if (s.seen.dialogs.length) return;
    await page.waitForTimeout(100);
  }
  await complain(page, `records: no dialog ${what}`);
}

// The web's confirm() answered Yes, for a step that goes on past the question.
export async function answerYes(page) {
  await page.evaluate(() => {
    window.confirm = () => true;
  });
}

// The page's clock held 2 seconds before the sweep records the screen (lib/harness.mjs RECORD_AFTER_MS after the
// fixtures' clock), and moved on by hand from there (`run`), so a toast raised now is still showing when the screen is
// recorded and a sheet can still slide in and away.
const RECORDED = CLOCK + 20000;
export async function holdClock(page) {
  const at = RECORDED - 2000;
  const now = await page.evaluate(() => Date.now());
  if (now >= at) return complain(page, `records: the page's clock is ${now - at} ms past the moment a toast is raised`);
  await page.clock.pauseAt(new Date(at));
}
export const run = (page, ms = 400) => page.clock.runFor(ms);

// A toast the app raised (components/toast.tsx), drawn.
export async function toastShown(page) {
  await expect(page, 'toast');
}

// The app's header back button: the web header's arrow by its test id ((app)/_layout.tsx webBack; its spoken name is
// the language's coach.frame.backSpoken since C2, so /back/i would find it in English only), else React Navigation's
// own, named "Go back" by the library in every locale.
export async function goBack(page) {
  const back = page
    .locator('[data-testid="header-back"]')
    .or(page.getByRole('link', { name: /back/i }))
    .or(page.getByRole('button', { name: /back/i }))
    .first();
  await press(page, back, 'back button');
}

// A news broadcast to Thandi's phone about one of her clients (lib/chat-live.ts): the open page loads again a second
// later. The step waits that second out.
export async function news(page, s, payload) {
  s.fake.realtime.broadcast(`inbox:${ids.thandi}`, 'news', payload);
  await page.waitForTimeout(1600);
}

// Open Food Facts, answered on the page itself (nothing leaves the machine): a search gives `hits`, a product page
// answers 404 (not found). The app's fetch reads window.fetch when it searches, so this stands in for the network.
export async function foodFacts(page, hits) {
  await page.evaluate((found) => {
    const real = window.fetch.bind(window);
    window.fetch = (input, init) => {
      const url = String(typeof input === 'string' ? input : input?.url);
      if (!url.includes('openfoodfacts.org')) return real(input, init);
      const json = (body, status = 200) =>
        Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }));
      if (url.includes('/api/v2/product/')) return json({ status: 0, status_verbose: 'product not found' }, 404);
      if (url.includes('search.openfoodfacts.org')) return json({ hits: found, count: found.length, page: 1 });
      return json({ products: found, count: found.length });
    };
  }, hits);
}

// A database function's text answer read as PostgREST sends it, as JSON. The fake sends a handler's string answer as it
// is (e2e/fake/server.mjs:332-335 encodes only objects), which supabase-js can't parse; save_assignment_as_program
// answers the new program's id. The app's fetch reads window.fetch at each request.
export async function jsonAnswer(page, fn) {
  await page.evaluate((name) => {
    const real = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const res = await real(input, init);
      const url = String(typeof input === 'string' ? input : input?.url);
      if (!url.includes(`/rest/v1/rpc/${name}`) || !res.ok || /json/.test(res.headers.get('content-type') ?? '')) return res;
      const text = await res.text();
      return new Response(JSON.stringify(text), { status: res.status, headers: { 'content-type': 'application/json' } });
    };
  }, fn);
}

// The browser says it has no connection: the food lookups answer "no connection" without a request.
export async function noConnection(page) {
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => false });
  });
}

// Products as Search-a-licious answers them (lib/food.ts parseProduct): a South African one first, names only in
// English, energy in kcal or only in kJ, with and without a serving size.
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
  {
    code: '8410076470942',
    product_name: 'Oat drink',
    countries: 'en:spain',
    nutriments: { 'energy-kcal_100g': 46, proteins_100g: 1, carbohydrates_100g: 6.6, fat_100g: 1.5 },
  },
];
