// Row level security in the fake: who sees and changes which rows of each table, as the migrations' policies say
// (the newest `for select` policy of each public table, read on 2 December 2026; DESIGN 12.1). Without it, two
// trainers' rows would mix on every screen, because the apps rely on the database to scope a plain
// `.from('clients').select(...)` to the signed-in trainer (apps/coach/src/lib/clients.ts:88).
//
// Each entry is `read(row, ctx)` and, where it differs, `write(row, ctx)` (insert, update and delete; an insert is
// checked on the new row, an update on the row before and after). `ctx.uid` is the signed-in person, `ctx.db` the
// fake's tables. A table with no entry has row level security with no policy for people: nobody reads or writes it
// through the REST API (functions still can). The service role passes every check.

const own =
  (...cols) =>
  (row, ctx) =>
    !!ctx.uid && cols.some((c) => row[c] === ctx.uid);

const profileOf = (ctx) => ctx.db.rows('profiles').find((p) => p.id === ctx.uid) ?? null;
const isTrainer = (ctx) => profileOf(ctx)?.role === 'trainer';
const isAdmin = (ctx) => profileOf(ctx)?.is_admin === true;

// public.chat_role(): the trainer and the signed-up client of a link that is not archived.
export function chatRole(chatId, ctx) {
  const c = ctx.db.rows('clients').find((r) => r.id === chatId);
  if (!c || !c.user_id || c.status === 'archived') return null;
  if (c.trainer_id === ctx.uid) return 'trainer';
  if (c.user_id === ctx.uid) return 'client';
  return null;
}

const ownsWorkout = (id, ctx) => ctx.db.rows('workouts').some((w) => w.id === id && w.trainer_id === ctx.uid);
const ownsPlanItem = (id, ctx) => ctx.db.rows('plan_items').some((p) => p.id === id && p.trainer_id === ctx.uid);
const blocked = (author, ctx) =>
  ctx.db.rows('user_blocks').some(
    (b) => (b.blocker_id === ctx.uid && b.blocked_id === author) || (b.blocker_id === author && b.blocked_id === ctx.uid),
  );

export const POLICIES = {
  body_measurements: { read: own('user_id') },
  body_weights: { read: own('user_id') },
  booking_requests: { read: own('trainer_id', 'user_id') },
  booking_rules: { read: own('trainer_id') },
  calls: { read: own('caller_id', 'callee_id') },
  check_in_replies: { read: own('trainer_id') },
  check_ins: { read: own('user_id') },
  clients: { read: own('trainer_id') },
  comment_reports: { read: () => false, write: own('reporter_id') },
  custom_foods: { read: own('user_id') },
  exercises: {
    read: (row, ctx) => !!ctx.uid && (row.trainer_id == null || row.trainer_id === ctx.uid),
    write: own('trainer_id'),
  },
  food_diary: { read: own('user_id') },
  habit_days: { read: own('user_id') },
  habit_targets: { read: own('user_id') },
  health_forms: { read: own('user_id') },
  messages: {
    read: (row, ctx) => !!ctx.uid && chatRole(row.chat_id, ctx) !== null,
    write: (row, ctx) => !!ctx.uid && row.sender_id === ctx.uid && chatRole(row.chat_id, ctx) !== null,
  },
  news: { read: own('person_id') },
  notification_settings: { read: own('person_id') },
  nutrition_plans: { read: own('trainer_id') },
  plan_assignments: { read: own('trainer_id') },
  plan_completions: {
    read: (row, ctx) => !!ctx.uid && (row.user_id === ctx.uid || ownsPlanItem(row.plan_item_id, ctx)),
    write: own('user_id'),
  },
  plan_items: { read: own('trainer_id') },
  post_comments: {
    read: (row, ctx) =>
      !!ctx.uid &&
      (row.author_id === ctx.uid ||
        (ctx.db.rows('posts').some((p) => p.id === row.post_id && p.author_id === ctx.uid) &&
          !blocked(row.author_id, ctx)) ||
        isAdmin(ctx)),
    write: own('author_id'),
  },
  post_likes: { read: own('user_id') },
  post_reports: { read: () => false, write: own('reporter_id') },
  posts: { read: own('author_id') },
  profiles: { read: own('id') },
  program_slots: { read: own('trainer_id') },
  programs: { read: own('trainer_id') },
  progress_photos: { read: own('user_id') },
  session_packs: { read: own('trainer_id') },
  session_series: { read: own('trainer_id') },
  sessions: { read: own('trainer_id') },
  terms_acceptances: { read: own('user_id') },
  training_requests: { read: own('user_id') },
  user_blocks: { read: own('blocker_id') },
  voltrix_templates: { read: (row, ctx) => !!ctx.uid && isTrainer(ctx), write: () => false },
  workout_exercises: { read: (row, ctx) => !!ctx.uid && ownsWorkout(row.workout_id, ctx) },
  workout_logs: { read: own('user_id') },
  workout_sets: { read: own('user_id') },
  workouts: { read: own('trainer_id') },
};

export function canRead(table, row, ctx) {
  if (ctx.role === 'service_role') return true;
  const p = POLICIES[table];
  return !!p && p.read(row, ctx);
}

export function canWrite(table, row, ctx) {
  if (ctx.role === 'service_role') return true;
  const p = POLICIES[table];
  if (!p) return false;
  return (p.write ?? p.read)(row, ctx);
}
