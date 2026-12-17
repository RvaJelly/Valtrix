-- Steps counted by the phone: supabase/migrations/20261217140000_health_steps.sql (docs/worldwide/PLAN.md H1,
-- decisions 5 and 11). habit_days.steps_source and steps_synced_at; sync_health_steps() saving the phone's daily
-- totals (the upsert, a typed day kept, a forced day taken back, the bounds and the window refused with their keys,
-- only the caller's own rows); log_habit() marking typed or added steps as typed and still working for water and
-- sleep; client_habits() giving the new columns to a linked trainer and nothing to anyone else; the grants. The rows
-- the scenario ends with are golden/health-steps.json. Run by supabase/tests/run.mjs inside a transaction it rolls
-- back.

select tests.begin('health-steps.sql');

\set golden `cat supabase/tests/golden/health-steps.json`

-- People: Thandi trains Sipho (joined); Johan has invited him but he has not joined; Lerato is another client.
select tests.new_user('thandi@h1.test', '{"full_name": "Thandi Nkosi", "role": "trainer"}', true, 'c1a70000-0000-4000-8000-000000000001');
select tests.new_user('johan@h1.test', '{"full_name": "Johan Botha", "role": "trainer"}', true, 'c1a70000-0000-4000-8000-000000000002');
select tests.new_user('sipho@h1.test', '{"full_name": "Sipho Ndlovu", "role": "client"}', true, 'c1a70000-0000-4000-8000-000000000011');
select tests.new_user('lerato@h1.test', '{"full_name": "Lerato Mokoena", "role": "client"}', true, 'c1a70000-0000-4000-8000-000000000012');

set local session_replication_role = replica;
insert into public.clients (id, trainer_id, user_id, last_user_id, first_name, status, invite_status) values
  ('c1a70000-0000-4000-8000-000000000101', 'c1a70000-0000-4000-8000-000000000001', 'c1a70000-0000-4000-8000-000000000011',
   'c1a70000-0000-4000-8000-000000000011', 'Sipho', 'active', 'joined'),
  ('c1a70000-0000-4000-8000-000000000102', 'c1a70000-0000-4000-8000-000000000002', null, null, 'Sipho', 'active', 'waiting');
set local session_replication_role = origin;

-- The days the scenario uses, from the database's own UTC day, as the function counts them.
create temp table d as
  select (now() at time zone 'utc')::date as today;
grant select on d to authenticated;

-- ---------- The columns ----------

select tests.is(
  (select column_default from information_schema.columns
    where table_schema = 'public' and table_name = 'habit_days' and column_name = 'steps_source'),
  '''manual''::text', 'habit_days.steps_source defaults to manual');
select tests.is(
  (select is_nullable from information_schema.columns
    where table_schema = 'public' and table_name = 'habit_days' and column_name = 'steps_source'),
  'NO', 'habit_days.steps_source is never null');
select tests.is(
  (select data_type from information_schema.columns
    where table_schema = 'public' and table_name = 'habit_days' and column_name = 'steps_synced_at'),
  'timestamp with time zone', 'habit_days.steps_synced_at is a time');
select tests.throws(
  $$insert into public.habit_days (user_id, day, steps_source) values ('c1a70000-0000-4000-8000-000000000012', current_date, 'watch')$$,
  '23514', 'steps_source takes only manual or health');
select tests.ok(not has_column_privilege('authenticated', 'public.habit_days', 'steps_source', 'UPDATE'),
  'a person cannot mark steps as the phone''s with a plain update');
select tests.ok(not has_column_privilege('authenticated', 'public.habit_days', 'steps_source', 'INSERT'),
  'a person cannot mark steps as the phone''s with a plain insert');

-- ---------- Typing: log_habit() ----------

select tests.act_as('c1a70000-0000-4000-8000-000000000011');

-- Water and sleep first make the rows; their steps stay 0 and count as nothing typed.
select tests.lives($$select public.log_habit((select today from d) - 2, 'water', 500)$$, 'log_habit still adds water');
select tests.lives($$select public.log_habit((select today from d) - 2, 'water', 250)$$, 'log_habit adds water again');
select tests.is((select water_ml from public.habit_days where day = (select today from d) - 2), 750, 'two waters add up');
select tests.lives($$select public.log_habit((select today from d) - 1, 'sleep', 420, false)$$, 'log_habit still sets sleep');
select tests.is((select sleep_minutes from public.habit_days where day = (select today from d) - 1), 420, 'sleep is set');
select tests.is((select steps_source from public.habit_days where day = (select today from d) - 1), 'manual',
  'a row made by sleep starts as typed, with 0 steps');
-- Steps typed three days ago, and added to four days ago.
select tests.lives($$select public.log_habit((select today from d) - 3, 'steps', 5000, false)$$, 'log_habit sets steps');
select tests.lives($$select public.log_habit((select today from d) - 4, 'steps', 1000)$$, 'log_habit adds steps');
select tests.is((select steps from public.habit_days where day = (select today from d) - 4), 1000, 'added steps are kept');
select tests.throws($$select public.log_habit((select today from d), 'weight', 70)$$, '22023',
  'log_habit refuses a habit it does not know, with its key', 'vt:errors.server.habitCantSaved');
select tests.throws($$select public.log_habit((select today from d) - 40, 'water', 250)$$, '22023',
  'log_habit refuses a day before the window, with its key', 'vt:errors.server.habitsLoggedLastMonth');

-- ---------- The phone's count: sync_health_steps() ----------

-- Six days from the phone: four days ago (added by hand), three days ago (typed), two days ago (water only), one
-- day ago (sleep only), today (no row yet) and tomorrow's early count.
select tests.lives($$
  select count(*) from public.sync_health_steps(jsonb_build_array(
    jsonb_build_object('day', (select today from d) - 4, 'steps', 8200),
    jsonb_build_object('day', (select today from d) - 3, 'steps', 9100),
    jsonb_build_object('day', (select today from d) - 2, 'steps', 6400),
    jsonb_build_object('day', (select today from d) - 1, 'steps', 11000),
    jsonb_build_object('day', (select today from d), 'steps', 4210),
    jsonb_build_object('day', (select today from d) + 1, 'steps', 0)))
$$, 'sync_health_steps saves six days');

select tests.is((select steps from public.habit_days where day = (select today from d) - 3), 5000,
  'a typed day keeps its steps');
select tests.is((select steps_source from public.habit_days where day = (select today from d) - 3), 'manual',
  'a typed day stays typed');
select tests.is((select steps from public.habit_days where day = (select today from d) - 4), 1000,
  'a day with steps added by hand keeps them');
select tests.is((select steps from public.habit_days where day = (select today from d) - 2), 6400,
  'a row with only water takes the phone''s count');
select tests.is((select water_ml from public.habit_days where day = (select today from d) - 2), 750,
  'the phone''s count leaves the water as it was');
select tests.is((select sleep_minutes from public.habit_days where day = (select today from d) - 1), 420,
  'the phone''s count leaves the sleep as it was');
select tests.is((select steps_source from public.habit_days where day = (select today from d)), 'health',
  'a new day is marked as the phone''s');
select tests.is((select steps_synced_at from public.habit_days where day = (select today from d)), now(),
  'a day from the phone carries when it was saved');
select tests.is((select steps_synced_at from public.habit_days where day = (select today from d) - 3), null::timestamptz,
  'a kept typed day carries no sync time');

-- The answer: the rows of the days sent, oldest first, as saved.
select tests.is(
  (select jsonb_agg(jsonb_build_object('day', r.day - (select today from d), 'steps', r.steps, 'source', r.steps_source) order by r.day)
     from public.sync_health_steps(jsonb_build_array(
       jsonb_build_object('day', (select today from d), 'steps', 4300),
       jsonb_build_object('day', (select today from d) - 3, 'steps', 9100))) r),
  '[{"day": -3, "steps": 5000, "source": "manual"}, {"day": 0, "steps": 4300, "source": "health"}]'::jsonb,
  'it answers the days sent, oldest first, as saved');

-- A newer count of a day from the phone replaces it.
select tests.is((select steps from public.habit_days where day = (select today from d)), 4300, 'a newer count replaces the phone''s day');

-- "Use my phone's count": a forced day takes the phone's count back.
select tests.lives($$
  select count(*) from public.sync_health_steps(
    jsonb_build_array(jsonb_build_object('day', (select today from d) - 3, 'steps', 9100)),
    array[(select today from d) - 3])
$$, 'a forced day is saved');
select tests.is((select steps from public.habit_days where day = (select today from d) - 3), 9100, 'a forced day takes the phone''s count');
select tests.is((select steps_source from public.habit_days where day = (select today from d) - 3), 'health', 'a forced day is the phone''s again');

-- "Correct today's steps": typing after the phone's count makes the day typed.
select tests.lives($$select public.log_habit((select today from d), 'steps', 5200, false)$$, 'today corrected by hand');
select tests.is((select steps_source from public.habit_days where day = (select today from d)), 'manual', 'typed steps mark the day typed');
select tests.lives($$select count(*) from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d), 'steps', 4500)))$$,
  'the phone''s next count of a corrected day');
select tests.is((select steps from public.habit_days where day = (select today from d)), 5200, 'the correction is kept');
-- Water logged on a day from the phone leaves its steps the phone's.
select tests.lives($$select public.log_habit((select today from d) - 2, 'water', 250)$$, 'water on a day from the phone');
select tests.is((select steps_source from public.habit_days where day = (select today from d) - 2), 'health',
  'water leaves the phone''s steps the phone''s');

-- The rows the scenario ends with, against the golden file (days counted from today).
select tests.is(
  (select jsonb_agg(jsonb_build_object('day', h.day - (select today from d), 'water_ml', h.water_ml, 'steps', h.steps,
                                       'sleep_minutes', h.sleep_minutes, 'steps_source', h.steps_source,
                                       'synced', h.steps_synced_at is not null) order by h.day)
     from public.habit_days h where h.user_id = 'c1a70000-0000-4000-8000-000000000011'),
  :'golden'::jsonb,
  'the rows match golden/health-steps.json');

-- ---------- Refusals: nothing saved ----------

select tests.throws($$select * from public.sync_health_steps('[]'::jsonb)$$, '22023',
  'no days is refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(null)$$, '22023',
  'a missing list is refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps('{"day": "2026-12-17", "steps": 1}'::jsonb)$$, '22023',
  'an object in place of a list is refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(
    (select jsonb_agg(jsonb_build_object('day', (select today from d) - n, 'steps', 100)) from generate_series(0, 31) n))$$,
  '22023', '32 days at once are refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d), 'steps', 200001)))$$,
  '22023', 'more than 200 000 steps are refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d), 'steps', -1)))$$,
  '22023', 'fewer than 0 steps are refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d), 'steps', 12.5)))$$,
  '22023', 'a step count that is not whole is refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d), 'steps', '100')))$$,
  '22023', 'a step count as text is refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', '2026-02-30', 'steps', 100)))$$,
  '22023', 'a day that does not exist is refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(jsonb_build_object('steps', 100)))$$,
  '22023', 'an entry with no day is refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(
    jsonb_build_object('day', (select today from d), 'steps', 1), jsonb_build_object('day', (select today from d), 'steps', 2)))$$,
  '22023', 'the same day twice is refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d) - 32, 'steps', 100)))$$,
  '22023', 'a day before the window is refused, with its key', 'vt:errors.server.habitsLoggedLastMonth');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d) + 2, 'steps', 100)))$$,
  '22023', 'a day after tomorrow is refused, with its key', 'vt:errors.server.habitsLoggedLastMonth');
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(
    jsonb_build_object('day', (select today from d) - 6, 'steps', 100), jsonb_build_object('day', (select today from d) - 40, 'steps', 100)))$$,
  '22023', 'one bad day refuses the whole list', 'vt:errors.server.habitsLoggedLastMonth');
select tests.is((select count(*)::int from public.habit_days where day = (select today from d) - 6), 0, 'and nothing of it is saved');

-- ---------- Only the caller's own rows ----------

-- Lerato saves the same days: Sipho's rows are untouched, and she sees only her own.
select tests.act_as('c1a70000-0000-4000-8000-000000000012');
select tests.is(
  (select count(*)::int from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d) - 2, 'steps', 3)))),
  1, 'another client saves her own day');
select tests.is((select count(*)::int from public.habit_days), 1, 'she sees only her own rows');
select tests.act_as_postgres();
select tests.is(
  (select steps from public.habit_days where user_id = 'c1a70000-0000-4000-8000-000000000011' and day = (select today from d) - 2),
  6400, 'another client''s save leaves Sipho''s day as it was');
select tests.is(
  (select steps from public.habit_days where user_id = 'c1a70000-0000-4000-8000-000000000012' and day = (select today from d) - 2),
  3, 'her day is hers');

-- Signed out: refused.
select tests.act_as_anon();
select tests.throws($$select * from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', current_date, 'steps', 1)))$$,
  '42501', 'someone signed out cannot call it');

-- ---------- The trainer's read: client_habits() ----------

select tests.act_as('c1a70000-0000-4000-8000-000000000001');
select tests.is(
  (select jsonb_agg(jsonb_build_object('day', c.day - (select today from d), 'steps', c.steps, 'source', c.steps_source,
                                       'synced', c.steps_synced_at is not null) order by c.day)
     from public.client_habits('c1a70000-0000-4000-8000-000000000101', (select today from d) - 4, (select today from d) - 2) c),
  '[{"day": -4, "steps": 1000, "source": "manual", "synced": false},
    {"day": -3, "steps": 9100, "source": "health", "synced": true},
    {"day": -2, "steps": 6400, "source": "health", "synced": true}]'::jsonb,
  'a linked trainer reads the steps with where they came from and when');
select tests.is(
  (select array_to_string(proargnames, ',') from pg_proc where oid = 'public.client_habits(uuid,date,date)'::regprocedure),
  'p_client,p_from,p_to,day,water_ml,steps,sleep_minutes,steps_source,steps_synced_at',
  'client_habits keeps its arguments and adds the two columns last');

select tests.act_as('c1a70000-0000-4000-8000-000000000002');
select tests.is(
  (select count(*)::int from public.client_habits('c1a70000-0000-4000-8000-000000000102', (select today from d) - 30, (select today from d))),
  0, 'a trainer the client has not joined reads nothing');
select tests.is(
  (select count(*)::int from public.client_habits('c1a70000-0000-4000-8000-000000000101', (select today from d) - 30, (select today from d))),
  0, 'another trainer''s client reads nothing');

select tests.act_as('c1a70000-0000-4000-8000-000000000012');
select tests.is(
  (select count(*)::int from public.client_habits('c1a70000-0000-4000-8000-000000000101', (select today from d) - 30, (select today from d))),
  0, 'a client reads nothing of another client');

-- ---------- The edges that are taken ----------

select tests.act_as('c1a70000-0000-4000-8000-000000000011');
select tests.lives($$select count(*) from public.sync_health_steps(
    (select jsonb_agg(jsonb_build_object('day', (select today from d) - n, 'steps', 100)) from generate_series(0, 30) n))$$,
  '31 days at once are taken');
select tests.lives($$select count(*) from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d) - 5, 'steps', 200000)))$$,
  '200 000 steps are taken');
select tests.lives($$select count(*) from public.sync_health_steps(jsonb_build_array(jsonb_build_object('day', (select today from d) - 31, 'steps', 100)))$$,
  'a day 31 days ago is taken');

-- ---------- Grants ----------

select tests.act_as_postgres();
select tests.ok(has_function_privilege('authenticated', 'public.sync_health_steps(jsonb,date[])', 'execute'),
  'signed-in people may call sync_health_steps');
select tests.ok(not has_function_privilege('anon', 'public.sync_health_steps(jsonb,date[])', 'execute'),
  'someone signed out may not call sync_health_steps');
select tests.ok(has_function_privilege('authenticated', 'public.log_habit(date,text,integer,boolean)', 'execute'),
  'signed-in people may still call log_habit');
select tests.ok(not has_function_privilege('anon', 'public.log_habit(date,text,integer,boolean)', 'execute'),
  'someone signed out still may not call log_habit');
select tests.ok(has_function_privilege('authenticated', 'public.client_habits(uuid,date,date)', 'execute'),
  'signed-in people may still call client_habits');
select tests.ok(not has_function_privilege('anon', 'public.client_habits(uuid,date,date)', 'execute'),
  'someone signed out still may not call client_habits');

select tests.end();
