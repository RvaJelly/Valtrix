// The base fixtures (DESIGN 12.1): the world every screen state starts from. Two trainers with their clients,
// sessions, programs and chats, and one person for each of the start-up gates, on the fixtures' clock (Monday
// 16 November 2026, 09:00 in Johannesburg). People are a woman and a man, vowel-final and consonant-final names,
// and one name in a non-Latin script (DESIGN 1.9).
//
// A screen state loads this file and its own area's fixture only (PLAN rule 9). Ids start with `ba5e`
// (fixtures/ids.mjs). RPC handlers answer what the real function answers for these rows, with the same keys and
// types (F2c's contract test compares them with the real functions on the database harness).
import { computed as computedFields, rpc as databaseFunctions, TERMS } from './base/functions.mjs';
import { fixtureId } from './ids.mjs';

export const name = 'base';
const id = (n) => fixtureId('ba5e', n);

// ---------- People ----------

export const ids = {
  // Trainers (Voltrix Coach).
  thandi: id(0x01), // the main trainer: set up, paying, with clients
  johan: id(0x02), // a second trainer, who also trains Sipho
  // Clients (Voltrix).
  sipho: id(0x11), // trains with Thandi and Johan
  lerato: id(0x12), // trains with Thandi
  layla: id(0x13), // trains with Thandi; her name is in Arabic script
  kagiso: id(0x14), // signed up, no trainer yet
  // One person per start-up gate.
  nomsa: id(0x21), // a trainer who hasn't set up (no business name): Set up
  david: id(0x22), // a trainer whose trial has ended: the paywall
  ruan: id(0x23), // a suspended trainer: the hold screen
  zanele: id(0x24), // a trainer who accepted an older version of the Terms: the Terms screen
  ayesha: id(0x25), // a suspended client: the hold screen in Voltrix
  thabo: id(0x26), // a client who accepted an older version of the Terms: the Terms screen in Voltrix
  lindiwe: id(0x27), // a trainer in her free trial, set up: the plan she can subscribe to
  // Thandi's client list (clients rows; a chat is the link's id).
  linkSipho: id(0x101),
  linkLerato: id(0x102),
  linkLayla: id(0x103),
  linkPieter: id(0x104), // invited, not signed up; his invite code is K7QM2XJ9
  linkKaren: id(0x105), // archived
  linkSiphoJohan: id(0x106), // Sipho with Johan
  // Thandi's work.
  sessionToday: id(0x201),
  sessionTodayOnline: id(0x202),
  sessionTomorrow: id(0x203),
  sessionLastWeek: id(0x204),
  sessionCancelled: id(0x205),
  sessionNoShow: id(0x206),
  sessionJohan: id(0x207),
  program: id(0x301),
  workoutA: id(0x311),
  workoutB: id(0x312),
  assignment: id(0x321),
  planItemA: id(0x331),
  planItemB: id(0x332),
  exerciseSquat: id(0x401),
  exercisePushUp: id(0x402),
  exerciseRow: id(0x403),
  exerciseOwn: id(0x404), // Thandi's own exercise
  template: id(0x501),
  templateWorkout: id(0x502),
  reel: id(0x601),
  story: id(0x602),
  reelJohan: id(0x603),
  call: id(0x701), // a missed call, yesterday
  pack: id(0x801),
  nutrition: id(0x901),
  checkIn: id(0xa01),
  log: id(0xb01),
};

const at = (day, time) => new Date(`2026-11-${String(day).padStart(2, '0')}T${time}:00+02:00`).toISOString();

export const people = {
  thandi: 'thandi@example.com',
  johan: 'johan@example.com',
  sipho: 'sipho@example.com',
  lerato: 'lerato@example.com',
  layla: 'layla@example.com',
  kagiso: 'kagiso@example.com',
  nomsa: 'nomsa@example.com',
  david: 'david@example.com',
  ruan: 'ruan@example.com',
  zanele: 'zanele@example.com',
  ayesha: 'ayesha@example.com',
  thabo: 'thabo@example.com',
  lindiwe: 'lindiwe@example.com',
};

const user = (key, meta) => ({
  id: ids[key],
  email: people[key],
  raw_user_meta_data: meta,
  created_at: '2026-10-20T08:00:00.000Z',
});

const trainer = (key, fields) => ({
  id: ids[key],
  role: 'trainer',
  created_at: '2026-10-20T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  trial_ends_at: '2026-11-03T08:00:00.000Z',
  subscription_status: 'active',
  subscription_expires_at: '2026-12-20T08:00:00.000Z',
  preferences: {},
  country: 'ZA',
  currency: 'ZAR',
  session_price_cents: 45000,
  time_zone: 'Africa/Johannesburg',
  terms_version: TERMS,
  terms_accepted_at: '2026-10-20T08:00:00.000Z',
  ...fields,
});

const client = (key, fields) => ({
  id: ids[key],
  role: 'client',
  created_at: '2026-10-22T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  preferences: {},
  terms_version: TERMS,
  terms_accepted_at: '2026-10-22T08:00:00.000Z',
  ...fields,
});

const link = (key, fields) => ({
  id: ids[key],
  trainer_id: ids.thandi,
  status: 'active',
  created_at: '2026-10-25T08:00:00.000Z',
  updated_at: '2026-11-10T08:00:00.000Z',
  invited_at: '2026-10-25T08:00:00.000Z',
  invite_status: 'joined',
  invite_answered_at: '2026-10-26T08:00:00.000Z',
  self_booking: true,
  ...fields,
});

// ---------- Tables ----------

export const tables = {
  'auth.users': [
    user('thandi', { full_name: 'Thandi Mokoena', role: 'trainer' }),
    user('johan', { full_name: 'Johan van Wyk', role: 'trainer' }),
    user('sipho', { full_name: 'Sipho Ndlovu', role: 'client' }),
    user('lerato', { full_name: 'Lerato Dlamini', role: 'client' }),
    user('layla', { full_name: 'ليلى حسن', role: 'client' }),
    user('kagiso', { full_name: 'Kagiso Molefe', role: 'client' }),
    user('nomsa', { full_name: 'Nomsa Khumalo', role: 'trainer' }),
    user('david', { full_name: 'David Naidoo', role: 'trainer' }),
    user('ruan', { full_name: 'Ruan Pretorius', role: 'trainer' }),
    user('zanele', { full_name: 'Zanele Mthembu', role: 'trainer' }),
    user('ayesha', { full_name: 'Ayesha Patel', role: 'client' }),
    user('thabo', { full_name: 'Thabo Sithole', role: 'client' }),
    user('lindiwe', { full_name: 'Lindiwe Zulu', role: 'trainer' }),
  ],
  profiles: [
    trainer('thandi', {
      full_name: 'Thandi Mokoena',
      business_name: 'Thandi Fitness',
      bio: 'Strength and conditioning for busy people. Small groups and one-on-one.',
      city: 'Johannesburg',
      years_experience: 6,
      // Stored as the app stores a picked one: its English name (`stored`, i18n/en/content/specialties.json; DESIGN 7.7).
      specialties: ['Strength', 'Weight loss'],
      latitude: -26.15,
      longitude: 28.03,
    }),
    trainer('johan', {
      full_name: 'Johan van Wyk',
      business_name: 'Johan Strength',
      bio: 'Powerlifting coach in Cape Town.',
      city: 'Cape Town',
      years_experience: 12,
      specialties: ['Strength'],
      latitude: -33.93,
      longitude: 18.42,
      session_price_cents: 52000,
    }),
    client('sipho', { full_name: 'Sipho Ndlovu' }),
    client('lerato', { full_name: 'Lerato Dlamini' }),
    client('layla', { full_name: 'ليلى حسن' }),
    client('kagiso', { full_name: 'Kagiso Molefe' }),
    trainer('nomsa', {
      full_name: 'Nomsa Khumalo',
      business_name: null,
      subscription_status: 'none',
      subscription_expires_at: null,
      trial_ends_at: '2026-11-30T08:00:00.000Z',
      session_price_cents: null,
    }),
    trainer('david', {
      full_name: 'David Naidoo',
      business_name: 'Naidoo Fit',
      subscription_status: 'none',
      subscription_expires_at: null,
      trial_ends_at: '2026-11-10T08:00:00.000Z',
    }),
    trainer('ruan', { full_name: 'Ruan Pretorius', business_name: 'Ruan PT' }),
    trainer('zanele', { full_name: 'Zanele Mthembu', business_name: 'Zanele Moves', terms_version: '2026-10-11' }),
    client('ayesha', { full_name: 'Ayesha Patel' }),
    client('thabo', { full_name: 'Thabo Sithole', terms_version: '2026-10-11' }),
    trainer('lindiwe', {
      full_name: 'Lindiwe Zulu',
      business_name: 'Lindiwe Active',
      subscription_status: 'none',
      subscription_expires_at: null,
      trial_ends_at: '2026-11-27T08:00:00.000Z',
    }),
  ],
  clients: [
    link('linkSipho', {
      first_name: 'Sipho',
      last_name: 'Ndlovu',
      email: people.sipho,
      phone: '+27 82 555 0142',
      goal: 'Run a 10 km race in March',
      user_id: ids.sipho,
      last_user_id: ids.sipho,
    }),
    link('linkLerato', {
      first_name: 'Lerato',
      last_name: 'Dlamini',
      email: people.lerato,
      phone: '+27 73 555 0199',
      goal: 'Get stronger after my knee healed',
      user_id: ids.lerato,
      last_user_id: ids.lerato,
    }),
    link('linkLayla', {
      first_name: 'ليلى',
      last_name: 'حسن',
      email: people.layla,
      goal: 'Feel fitter',
      user_id: ids.layla,
      last_user_id: ids.layla,
    }),
    link('linkPieter', {
      first_name: 'Pieter',
      last_name: 'Botha',
      email: 'pieter@example.com',
      phone: '+27 83 555 0101',
      goal: 'Lose 5 kg',
      invite_code: 'K7QM2XJ9',
      invite_code_at: '2026-11-14T08:00:00.000Z',
      invite_status: 'waiting',
      invite_answered_at: null,
      user_id: null,
    }),
    link('linkKaren', {
      first_name: 'Karen',
      last_name: 'Smit',
      email: 'karen@example.com',
      status: 'archived',
      invite_status: 'waiting',
      invite_answered_at: null,
      user_id: null,
    }),
    link('linkSiphoJohan', {
      trainer_id: ids.johan,
      first_name: 'Sipho',
      last_name: 'Ndlovu',
      email: people.sipho,
      user_id: ids.sipho,
      last_user_id: ids.sipho,
    }),
  ],
  // booked_by: the person who booked the session in Voltrix (a profile id), or null when the trainer booked it
  // (20261011120000_round3.sql:296-305), as answer_booking and book_slot write it.
  sessions: [
    {
      id: ids.sessionToday,
      trainer_id: ids.thandi,
      client_id: ids.linkSipho,
      starts_at: at(16, '10:00'),
      duration_minutes: 60,
      location: 'Zoo Lake park',
      status: 'scheduled',
      price_cents: 45000,
      currency: 'ZAR',
      booked_by: null,
    },
    {
      id: ids.sessionTodayOnline,
      trainer_id: ids.thandi,
      client_id: ids.linkLerato,
      starts_at: at(16, '17:30'),
      duration_minutes: 45,
      online: true,
      status: 'scheduled',
      price_cents: 35000,
      currency: 'ZAR',
      booked_by: ids.lerato,
    },
    {
      id: ids.sessionTomorrow,
      trainer_id: ids.thandi,
      client_id: ids.linkLayla,
      starts_at: at(17, '07:00'),
      duration_minutes: 60,
      location: 'Thandi Fitness studio',
      status: 'scheduled',
      price_cents: 45000,
      currency: 'ZAR',
      booked_by: null,
    },
    {
      id: ids.sessionLastWeek,
      trainer_id: ids.thandi,
      client_id: ids.linkSipho,
      starts_at: at(9, '10:00'),
      duration_minutes: 60,
      location: 'Zoo Lake park',
      status: 'completed',
      price_cents: 45000,
      currency: 'ZAR',
      marked_at: at(9, '11:05'),
      paid_on: '2026-11-09',
      paid_method: 'eft',
      booked_by: null,
    },
    {
      id: ids.sessionCancelled,
      trainer_id: ids.thandi,
      client_id: ids.linkLerato,
      starts_at: at(11, '18:00'),
      duration_minutes: 45,
      status: 'cancelled',
      price_cents: 35000,
      currency: 'ZAR',
      cancelled_by: 'client',
      booked_by: ids.lerato,
    },
    {
      id: ids.sessionNoShow,
      trainer_id: ids.thandi,
      client_id: ids.linkLayla,
      starts_at: at(12, '07:00'),
      duration_minutes: 60,
      status: 'no_show',
      price_cents: 45000,
      currency: 'ZAR',
      marked_at: at(12, '08:10'),
      booked_by: null,
    },
    {
      id: ids.sessionJohan,
      trainer_id: ids.johan,
      client_id: ids.linkSiphoJohan,
      starts_at: at(18, '18:00'),
      duration_minutes: 60,
      location: 'Sea Point gym',
      status: 'scheduled',
      price_cents: 52000,
      currency: 'ZAR',
      booked_by: null,
    },
  ],
  exercises: [
    { id: ids.exerciseSquat, trainer_id: null, name: 'Goblet squat', muscle_group: 'legs', equipment: 'dumbbell', video_path: null },
    { id: ids.exercisePushUp, trainer_id: null, name: 'Push-up', muscle_group: 'chest', equipment: 'none', video_path: null },
    { id: ids.exerciseRow, trainer_id: null, name: 'Dumbbell row', muscle_group: 'back', equipment: 'dumbbell', video_path: null },
    {
      id: ids.exerciseOwn,
      trainer_id: ids.thandi,
      name: 'Hill sprints',
      muscle_group: 'full_body',
      equipment: 'none',
      instructions: 'Sprint up the hill for 20 seconds, walk back down.',
      video_path: null,
    },
  ],
  programs: [
    {
      id: ids.program,
      trainer_id: ids.thandi,
      name: 'Strong in 4 weeks',
      description: 'Two full-body workouts a week.',
      weeks: 4,
      created_at: '2026-10-28T08:00:00.000Z',
      updated_at: '2026-10-28T08:00:00.000Z',
    },
  ],
  workouts: [
    { id: ids.workoutA, trainer_id: ids.thandi, name: 'Full body A', program_id: ids.program, created_at: '2026-10-28T08:00:00.000Z', updated_at: '2026-10-28T08:00:00.000Z' },
    { id: ids.workoutB, trainer_id: ids.thandi, name: 'Full body B', program_id: ids.program, created_at: '2026-10-28T08:00:00.000Z', updated_at: '2026-10-28T08:00:00.000Z' },
  ],
  workout_exercises: [
    { id: id(0x351), workout_id: ids.workoutA, exercise_id: ids.exerciseSquat, position: 0, sets: 3, reps: '10', weight: '12', rest_seconds: 90, weight_unit: 'kg' },
    { id: id(0x352), workout_id: ids.workoutA, exercise_id: ids.exercisePushUp, position: 1, sets: 3, reps: '12', rest_seconds: 60 },
    { id: id(0x353), workout_id: ids.workoutB, exercise_id: ids.exerciseRow, position: 0, sets: 4, reps: '8', weight: '16', rest_seconds: 90, weight_unit: 'kg' },
    { id: id(0x354), workout_id: ids.workoutB, exercise_id: ids.exerciseOwn, position: 1, sets: 6, reps: '1', rest_seconds: 60 },
  ],
  program_slots: [
    { id: id(0x361), trainer_id: ids.thandi, program_id: ids.program, workout_id: ids.workoutA, week_from: 1, week_to: 4, weekdays: [1], position: 0 },
    { id: id(0x362), trainer_id: ids.thandi, program_id: ids.program, workout_id: ids.workoutB, week_from: 1, week_to: 4, weekdays: [4], position: 1 },
  ],
  plan_assignments: [
    {
      id: ids.assignment,
      trainer_id: ids.thandi,
      client_id: ids.linkSipho,
      program_id: ids.program,
      name: 'Strong in 4 weeks',
      weeks: 4,
      starts_on: '2026-11-09',
      ends_on: '2026-12-06',
    },
  ],
  plan_items: [
    { id: ids.planItemA, trainer_id: ids.thandi, client_id: ids.linkSipho, workout_id: ids.workoutA, position: 0, weekdays: [1], starts_on: '2026-11-09', ends_on: '2026-12-06', assignment_id: ids.assignment },
    { id: ids.planItemB, trainer_id: ids.thandi, client_id: ids.linkSipho, workout_id: ids.workoutB, position: 1, weekdays: [4], starts_on: '2026-11-09', ends_on: '2026-12-06', assignment_id: ids.assignment },
  ],
  plan_completions: [{ plan_item_id: ids.planItemB, done_on: '2026-11-12', user_id: ids.sipho, created_at: at(12, '18:30') }],
  workout_logs: [
    {
      id: ids.log,
      user_id: ids.sipho,
      plan_item_id: ids.planItemB,
      workout_name: 'Full body B',
      day: '2026-11-12',
      started_at: at(12, '17:45'),
      finished_at: at(12, '18:30'),
      note: 'Felt good',
    },
  ],
  workout_sets: [
    { id: id(0xb11), log_id: ids.log, user_id: ids.sipho, position: 0, exercise_name: 'Dumbbell row', set_number: 1, weight_kg: 16, reps: 8 },
    { id: id(0xb12), log_id: ids.log, user_id: ids.sipho, position: 0, exercise_name: 'Dumbbell row', set_number: 2, weight_kg: 16, reps: 8 },
  ],
  messages: [
    { id: id(0xc00), chat_id: ids.linkSipho, sender_id: ids.sipho, kind: 'call', call_id: ids.call, created_at: at(15, '18:02'), read_at: at(15, '19:00') },
    { id: id(0xc01), chat_id: ids.linkSipho, sender_id: ids.sipho, kind: 'text', body: 'Morning! See you at 10 at the park?', created_at: at(16, '07:40') },
    { id: id(0xc02), chat_id: ids.linkSipho, sender_id: ids.thandi, kind: 'text', body: 'Yes, by the boathouse. Bring water.', created_at: at(16, '07:45'), read_at: at(16, '07:50') },
    { id: id(0xc03), chat_id: ids.linkLerato, sender_id: ids.lerato, kind: 'text', body: 'Can we move Thursday to 6?', created_at: at(15, '19:12') },
    { id: id(0xc04), chat_id: ids.linkSiphoJohan, sender_id: ids.johan, kind: 'text', body: 'Wednesday at 18:00 works.', created_at: at(14, '12:00'), read_at: at(14, '12:30') },
  ],
  voltrix_templates: [
    {
      id: ids.template,
      slug: 'beginner-full-body',
      kind: 'program',
      name: 'Beginner full body',
      summary: 'Three short full-body workouts a week for people starting out.',
      level: 'beginner',
      equipment: 'dumbbells',
      weeks: 4,
      days_per_week: 3,
      minutes: 40,
      position: 0,
      body: {
        workouts: [
          { name: 'Day 1', exercises: [{ name: 'Goblet squat', sets: 3, reps: '10' }] },
          { name: 'Day 2', exercises: [{ name: 'Push-up', sets: 3, reps: '8' }] },
        ],
      },
    },
    {
      id: ids.templateWorkout,
      slug: 'quick-core',
      kind: 'workout',
      name: 'Quick core',
      summary: 'Fifteen minutes for the middle.',
      level: 'all',
      equipment: 'none',
      weeks: 1,
      days_per_week: 1,
      minutes: 15,
      position: 1,
      body: { workouts: [{ name: 'Quick core', exercises: [{ name: 'Plank', sets: 3, reps: '30 s' }] }] },
    },
  ],
  posts: [
    { id: ids.reel, author_id: ids.thandi, kind: 'reel', media_path: `${ids.thandi}/reel.mp4`, media_type: 'video', caption: 'Three moves for stronger knees', duration_seconds: 24, created_at: at(14, '09:00') },
    { id: ids.story, author_id: ids.thandi, kind: 'story', media_path: `${ids.thandi}/story.png`, media_type: 'image', caption: 'Park session today', created_at: at(16, '06:30'), expires_at: at(17, '06:30') },
    { id: ids.reelJohan, author_id: ids.johan, kind: 'reel', media_path: `${ids.johan}/reel.mp4`, media_type: 'video', caption: 'Deadlift set-up in 30 seconds', duration_seconds: 30, created_at: at(13, '09:00') },
  ],
  news: [],
  session_packs: [
    {
      id: ids.pack,
      trainer_id: ids.thandi,
      client_id: ids.linkLerato,
      sessions_total: 10,
      price_cents: 320000,
      currency: 'ZAR',
      sold_on: '2026-11-01',
      expires_on: '2027-01-31',
      paid_on: '2026-11-01',
      paid_method: 'card',
    },
  ],
  booking_rules: [
    {
      trainer_id: ids.thandi,
      enabled: true,
      mode: 'approve',
      hours: [
        { day: 1, from: '06:00', to: '12:00' },
        { day: 1, from: '16:00', to: '19:00' },
        { day: 2, from: '06:00', to: '12:00' },
        { day: 3, from: '06:00', to: '12:00' },
        { day: 3, from: '16:00', to: '19:00' },
        { day: 4, from: '06:00', to: '12:00' },
        { day: 5, from: '06:00', to: '10:00' },
      ],
      lengths: [45, 60],
      location: 'Zoo Lake park',
    },
  ],
  nutrition_plans: [
    { id: ids.nutrition, trainer_id: ids.thandi, client_id: ids.linkSipho, kcal: 2400, protein_g: 150, carbs_g: 260, fat_g: 80, meals: [], notes: 'Protein with every meal.' },
  ],
  check_ins: [
    { id: ids.checkIn, user_id: ids.sipho, week_start: '2026-11-09', rating: 4, energy: 4, sleep: 3, stress: 2, wins: 'Ran 6 km without stopping', struggles: 'Late nights', weight_kg: 78.4, created_at: at(15, '20:10'), updated_at: at(15, '20:10') },
  ],
  body_weights: [
    { user_id: ids.sipho, day: '2026-11-02', weight_kg: 79.1 },
    { user_id: ids.sipho, day: '2026-11-09', weight_kg: 78.4 },
    { user_id: ids.sipho, day: '2026-11-16', weight_kg: 78 },
  ],
  habit_targets: [{ user_id: ids.sipho, water_ml: 2500, steps: 8000, sleep_minutes: 480 }],
  habit_days: [{ user_id: ids.sipho, day: '2026-11-15', water_ml: 2000, steps: 9120, sleep_minutes: 430 }],
  food_diary: [
    { id: id(0xd01), user_id: ids.sipho, day: '2026-11-16', meal: 'breakfast', name: 'Oats with banana', amount: 1, unit: 'serving', kcal: 380, protein: 12, carbs: 64, fat: 8 },
  ],
  health_forms: [],
  notification_settings: [],
  // Ruan and Ayesha are suspended for a week (the hold screen); Thandi is a verified trainer.
  'private.account_bans': [
    { id: id(0xe01), person_id: ids.ruan, until: '2026-11-21T10:00:00.000Z', reason_code: 'harassment', reason: 'Repeated rude messages to other people.', created_at: '2026-11-14T10:00:00.000Z' },
    { id: id(0xe02), person_id: ids.ayesha, until: '2026-11-21T10:00:00.000Z', reason_code: 'harassment', reason: 'Repeated rude messages to other people.', created_at: '2026-11-14T10:00:00.000Z' },
  ],
  'private.trainer_flags': [{ trainer_id: ids.thandi, verified_at: '2026-10-25T08:00:00.000Z', verified_checks: ['id', 'qualification'] }],
  calls: [
    // Yesterday evening Sipho called and Thandi missed it (a call ringing now is fixtures/call-ringing.mjs).
    { id: ids.call, chat_id: ids.linkSipho, caller_id: ids.sipho, callee_id: ids.thandi, video: false, status: 'missed', created_at: at(15, '18:02'), ended_at: at(15, '18:03') },
  ],
};

// ---------- Stored files ----------

// The posts' media (e2e/fixtures/files): a two-second clip (VP9 in WebM, which Playwright's Chromium plays; the
// path keeps the app's .mp4 name) and a still for the story.
export const storage = {
  [`posts/${ids.thandi}/reel.mp4`]: { file: 'reel.webm', type: 'video/webm' },
  [`posts/${ids.johan}/reel.mp4`]: { file: 'reel.webm', type: 'video/webm' },
  [`posts/${ids.thandi}/story.png`]: { file: 'story.png' },
};

// ---------- Functions ----------

export const rpc = {
  ...databaseFunctions,
  current_terms_version: () => TERMS,
  service_status: () => ({
    maintenance: false,
    message: null,
    back_by: null,
    min_build: 0,
    update_required: false,
    update_url: null,
    contact: 'support@getvoltrix.app',
    email_mode: 'code',
    early_access: false,
  }),
  register_device: () => ({ status: 'ok' }),
  signup_check: () => 'ok',
  has_coach_access: (_args, ctx) => ctx.profile?.role === 'trainer',
};

// Computed fields of the tables (public.app_status for clients), worked out as the database does.
export const computed = computedFields;

// ---------- Edge Functions ----------

// The apps call one Edge Function outside the owner centre: turn-credentials, just before a call connects
// (lib/calls.ts). It answers as it does while the relay's secrets are not set (supabase/functions/turn-credentials):
// no relay, so the call uses STUN only and nothing leaves the machine.
export const functions = {
  'turn-credentials': () => ({ iceServers: [] }),
};
