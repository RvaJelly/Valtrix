-- The harness checks itself (docs/worldwide/PLAN.md F2b): the migrations went in, the shim behaves like
-- Supabase, every function the migrations grant or take away has exactly those grants, anon is refused
-- wherever today's grants refuse it, auth.uid() follows request.jwt.claims, a sign-up makes a profile
-- through on_auth_user_created, and a signed-in person reads their own profile and accepts the Terms
-- through record_terms(). Run by supabase/tests/run.mjs inside a transaction it rolls back.

-- ---------------------------------------------------------------------------------------------------------
-- 1. The migrations
-- ---------------------------------------------------------------------------------------------------------

select tests.ok((select count(*) from tests.migrations) >= 40,
                'every migration in supabase/migrations was applied (40 before Release C)');
select tests.is((select array_agg(s.version || '_' || s.name || '.sql' order by s.version) from supabase_migrations.schema_migrations s),
                (select array_agg(m.name order by m.name) from tests.migrations m),
                'each one is recorded in supabase_migrations.schema_migrations, in name order, as on live');
select tests.is((select count(*)::integer from regexp_matches(
                  (select m.sql from tests.migrations m where m.name = '20261008170000_clean_expired_stories.sql'),
                  '^-- \(dropped by supabase/tests/run\.mjs, the shim provides it\) create extension if not exists (pg_cron|pg_net) ', 'gn')),
                2,
                'its two create extension lines (pg_cron, pg_net) were dropped while applying, and nothing else');
select tests.ok(exists (select 1 from cron.job j where j.jobname = 'clean-expired-stories' and j.schedule = '0 * * * *'
                                                  and j.command like '%net.http_post(%clean-expired-stories%'),
                'that file scheduled its hourly job through the shim''s cron.schedule()');
select tests.ok(not exists (select 1 from pg_catalog.pg_extension e where e.extname in ('pg_cron', 'pg_net')),
                'pg_cron and pg_net are not installed, so the files that schedule only "where Supabase Cron is installed" skip it');
select tests.ok((select s.setconfig @> array['pgrst.db_pre_request=public.check_request']
                   from pg_catalog.pg_db_role_setting s join pg_catalog.pg_roles r on r.oid = s.setrole
                  where r.rolname = 'authenticator'),
                'the owner centre''s switch-on set the pre-request check on the shim''s authenticator role');

-- ---------------------------------------------------------------------------------------------------------
-- 2. The shim: roles and what a new object in public gets
-- ---------------------------------------------------------------------------------------------------------

select tests.ok((select bool_and(not r.rolcanlogin and not r.rolinherit and not r.rolsuper)
                   from pg_catalog.pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role'))
                and (select count(*) from pg_catalog.pg_roles r where r.rolname in ('anon', 'authenticated', 'service_role')) = 3,
                'anon, authenticated and service_role exist, cannot log in and inherit nothing');
select tests.ok((select r.rolbypassrls from pg_catalog.pg_roles r where r.rolname = 'service_role')
                and not (select r.rolbypassrls from pg_catalog.pg_roles r where r.rolname = 'authenticated'),
                'only service_role skips row level security');
select tests.ok(pg_has_role('authenticator', 'anon', 'member') and pg_has_role('authenticator', 'authenticated', 'member')
                and pg_has_role('authenticator', 'service_role', 'member')
                and (select r.rolcanlogin and not r.rolinherit from pg_catalog.pg_roles r where r.rolname = 'authenticator'),
                'authenticator logs in and may switch to each of the three');

create function public.tests_smoke_probe() returns integer language sql as 'select 1';
create table public.tests_smoke_probe (id integer);
create function private.tests_smoke_probe() returns integer language sql as 'select 1';
select tests.ok((select bool_and(has_function_privilege(r, 'public.tests_smoke_probe()', 'execute'))
                   from unnest(array['anon', 'authenticated', 'service_role']) r),
                'a new function in public may be run by anon, authenticated and service_role until a migration narrows it, as on live');
select tests.ok((select bool_and(has_table_privilege(r, 'public.tests_smoke_probe', p))
                   from unnest(array['anon', 'authenticated', 'service_role']) r,
                        unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) p),
                'a new table in public has every privilege for the three, as on live');
select tests.ok(not exists (select 1 from aclexplode((select p.proacl from pg_catalog.pg_proc p
                                                       where p.oid = 'private.tests_smoke_probe()'::regprocedure)) a
                             where a.grantee in ('anon'::regrole, 'authenticated'::regrole, 'service_role'::regrole)),
                'outside public a new function has no grant of its own for them');

-- ---------------------------------------------------------------------------------------------------------
-- 3. auth.uid(), auth.jwt() and auth.role() follow request.jwt.claims
-- ---------------------------------------------------------------------------------------------------------

select from set_config('request.jwt.claims', '', true);
select tests.is(auth.uid(), null::uuid, 'auth.uid() is null with no claims (the SQL editor)');
select tests.is(auth.jwt(), null::jsonb, 'auth.jwt() too');
select from set_config('request.jwt.claims',
                  '{"sub": "a0000000-0000-4000-8000-0000000000a1", "role": "authenticated", "aal": "aal2", "session_id": "a0000000-0000-4000-8000-0000000000a2"}',
                  true);
select tests.is(auth.uid(), 'a0000000-0000-4000-8000-0000000000a1'::uuid, 'auth.uid() is the sub claim of request.jwt.claims');
select tests.is(auth.role(), 'authenticated', 'auth.role() is its role claim');
select tests.is(auth.jwt() ->> 'aal', 'aal2', 'auth.jwt() is the whole object (aal)');
select tests.is(public.uuid_or_null(auth.jwt() ->> 'session_id'), 'a0000000-0000-4000-8000-0000000000a2'::uuid,
                'and its session_id, as the owner centre reads it');
select from set_config('request.jwt.claim.sub', 'a0000000-0000-4000-8000-0000000000a3', true);
select tests.is(auth.uid(), 'a0000000-0000-4000-8000-0000000000a3'::uuid,
                'the older one-claim setting request.jwt.claim.sub comes first, as in GoTrue''s auth.uid()');
select from set_config('request.jwt.claim.sub', '', true);
select from set_config('request.jwt.claims', '', true);

select tests.act_as('a0000000-0000-4000-8000-0000000000a1');
select tests.is(current_user::text, 'authenticated', 'tests.act_as() switches to authenticated');
select tests.is(auth.uid(), 'a0000000-0000-4000-8000-0000000000a1'::uuid, 'with that person''s claims');
select tests.act_as_anon();
select tests.is(current_user::text || ' ' || coalesce(auth.uid()::text, 'no one') || ' ' || auth.role(), 'anon no one anon',
                'tests.act_as_anon() is someone signed out');
select tests.act_as_service_role();
select tests.is(current_user::text || ' ' || auth.role(), 'service_role service_role', 'tests.act_as_service_role() is the service role');
select tests.act_as_postgres();
select tests.is(current_user::text || ' ' || coalesce(auth.jwt()::text, 'no claims'), 'postgres no claims',
                'tests.act_as_postgres() is the SQL editor again');

-- ---------------------------------------------------------------------------------------------------------
-- 4. Storage, Realtime, Cron and pg_net stand-ins
-- ---------------------------------------------------------------------------------------------------------

select tests.is(storage.foldername('a0000000-0000-4000-8000-0000000000a1/photos/me.jpg'),
                array['a0000000-0000-4000-8000-0000000000a1', 'photos'], 'storage.foldername() gives the folders');
select tests.is(storage.filename('x/y/me.jpg') || ' ' || storage.extension('x/y/me.jpg'), 'me.jpg jpg',
                'storage.filename() and storage.extension()');
select tests.ok((select array_agg(b.id order by b.id) from storage.buckets b)
                  @> array['avatars', 'chat', 'moderation-hold', 'posts', 'progress-photos', 'workout-videos'],
                'the migrations made their buckets in the shim''s storage.buckets (six before Release C)');

select from set_config('realtime.topic', 'chat:a0000000-0000-4000-8000-0000000000a4', true);
select tests.is(realtime.topic(), 'chat:a0000000-0000-4000-8000-0000000000a4', 'realtime.topic() reads the channel Realtime sets');
select from set_config('realtime.topic', '', true);
select from realtime.send('{"n": 1}', 'smoke', 'inbox:a0000000-0000-4000-8000-0000000000a1', true);
select tests.ok(exists (select 1 from realtime.messages m
                         where m.topic = 'inbox:a0000000-0000-4000-8000-0000000000a1' and m.event = 'smoke'
                           and m.extension = 'broadcast' and m.private and m.payload = '{"n": 1}'),
                'realtime.send() stores a private broadcast in realtime.messages');

select from cron.schedule('tests-smoke', '*/5 * * * *', 'select 1');
select from cron.schedule('tests-smoke', '10 * * * *', 'select 2');
select tests.is((select array_agg(j.schedule || ' ' || j.command) from cron.job j where j.jobname = 'tests-smoke'),
                array['10 * * * * select 2'], 'cron.schedule() with the same name changes that job');
select tests.ok(cron.unschedule('tests-smoke'), 'cron.unschedule() answers true');
select tests.ok(not exists (select 1 from cron.job j where j.jobname = 'tests-smoke'), 'and the job is gone');
select tests.throws($$select cron.schedule('tests-bad', 'every minute', 'select 1')$$, '22023', 'a schedule pg_cron cannot read is refused');

-- (A statement does not see what a function it calls writes, so the check is the next statement.)
select net.http_post('https://example.test/hook', '{"x": 1}'::jsonb, '{"a": "1"}'::jsonb) as smoke_request \gset
select tests.ok((select q.method = 'POST' and q.url = 'https://example.test/hook?a=1' and q.timeout_milliseconds = 5000
                        and convert_from(q.body, 'UTF8')::jsonb = '{"x": 1}'
                   from net.http_request_queue q where q.id = :smoke_request),
                'net.http_post() queues the request (nothing is sent) and answers its id');

-- ---------------------------------------------------------------------------------------------------------
-- 5. Grants: every function, table and schema the migrations grant or revoke for an API role has exactly
-- what the last statement about it says. tests.migration_grants is read from the migration files by run.mjs.
-- ---------------------------------------------------------------------------------------------------------

select tests.ok((select count(*) from tests.migration_grants g
                  where g.kind = 'function' and g.role = 'authenticated' and g.granted) >= 150,
                'the grants were read from the migrations (at least 150 functions for authenticated)');

select tests.ok(tests.function_named(g.object) is not null,
                format('%s exists (%s)', g.object, min(g.source)))
  from tests.migration_grants g
 where g.kind = 'function'
 group by g.object
 order by g.object;

select tests.ok(to_regclass(g.object) is not null, format('%s exists (%s)', g.object, min(g.source)))
  from tests.migration_grants g
 where g.kind in ('table', 'column')
 group by g.object
 order by g.object;

select tests.ok(
         case g.kind
           when 'function' then has_function_privilege(g.role, tests.function_named(g.object), g.privilege)
           when 'table' then has_table_privilege(g.role, to_regclass(g.object), g.privilege)
           when 'column' then has_column_privilege(g.role, to_regclass(g.object), g.column_name, g.privilege)
           when 'schema' then has_schema_privilege(g.role, to_regnamespace(g.object), g.privilege)
         end = g.granted,
         format('%s %s %s %s%s (%s)', g.role, case when g.granted then 'may' else 'may not' end, g.privilege,
                g.object, coalesce('.' || g.column_name, ''), g.source))
  from tests.migration_grants g
 order by g.kind, g.object, g.column_name, g.role, g.privilege;

-- And the other way round, so no statement was missed: in public every function and table starts with every
-- privilege for the three (section 2), so whatever one of them may not do there was taken away by a
-- statement the harness read.
with g as (
  select tests.function_named(m.object)::oid as fn, m.role from tests.migration_grants m where m.kind = 'function'
)
select tests.is(
         (select array_agg(format('%s for %s', p.oid::regprocedure, r) order by p.oid::regprocedure::text, r)
            from pg_catalog.pg_proc p
            join pg_catalog.pg_namespace n on n.oid = p.pronamespace
            cross join unnest(array['anon', 'authenticated', 'service_role']) r
           where n.nspname = 'public'
             and not has_function_privilege(r, p.oid, 'execute')
             and not exists (select 1 from g where g.fn = p.oid and g.role = r)),
         null::text[],
         'every function in public an API role may not run was narrowed by a statement the harness read');

with g as (
  select to_regclass(m.object)::oid as rel, m.role, m.privilege from tests.migration_grants m where m.kind = 'table'
)
select tests.is(
         (select array_agg(format('%s %s for %s', c.oid::regclass, pr, r) order by c.oid::regclass::text, pr, r)
            from pg_catalog.pg_class c
            join pg_catalog.pg_namespace n on n.oid = c.relnamespace
            cross join unnest(array['anon', 'authenticated', 'service_role']) r
            cross join unnest(array['select', 'insert', 'update', 'delete', 'truncate', 'references', 'trigger']) pr
           where n.nspname = 'public' and c.relkind in ('r', 'p', 'v', 'm', 'f')
             and not has_table_privilege(r, c.oid, pr)
             and not exists (select 1 from g where g.rel = c.oid and g.role = r and g.privilege = pr)),
         null::text[],
         'every table in public an API role may not use fully was narrowed by a statement the harness read');

-- Anon, the apps before sign-in: refused wherever today's grants refuse it. Each such function is called
-- (nulls for its arguments) and each such table read; the privilege check stops them before anything runs.
select tests.act_as_anon();

select tests.throws(tests.null_call(tests.function_named(g.object)), '42501',
                    format('anon is refused %s (%s)', g.object, g.source))
  from tests.migration_grants g
 where g.kind = 'function' and g.role = 'anon' and g.privilege = 'execute' and not g.granted
   and tests.null_call(tests.function_named(g.object)) is not null
 order by g.object;

select tests.throws(format('select 1 from %s limit 0', g.object), '42501',
                    format('anon is refused reading %s (%s)', g.object, g.source))
  from tests.migration_grants g
 where g.kind = 'table' and g.role = 'anon' and g.privilege = 'select' and not g.granted
 order by g.object;

select tests.throws('select 1 from private.settings limit 0', '42501', 'anon is refused the private schema');

select tests.is(public.current_terms_version(), '2026-10-11',
                'anon may still ask what it is granted: current_terms_version() (the acceptance screen comes before sign-up)');

select tests.act_as_postgres();

-- ---------------------------------------------------------------------------------------------------------
-- 6. Sign-up: GoTrue inserts into auth.users as supabase_auth_admin, and on_auth_user_created makes the
-- profile (with the Terms the app sent) in the same transaction.
-- ---------------------------------------------------------------------------------------------------------

set local session authorization supabase_auth_admin;
select tests.is(session_user::text, 'supabase_auth_admin', 'acting as GoTrue');
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, confirmation_token, recovery_token,
  email_change_token_new, email_change, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  is_sso_user, is_anonymous
) values (
  '00000000-0000-0000-0000-000000000000', 'c1000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
  'cara.smoke@example.test', '', now(), '', '', '', '',
  '{"provider": "email", "providers": ["email"]}',
  jsonb_build_object(
    'full_name', '  Cara Smoke  ',
    'role', 'client',
    'terms', jsonb_build_object('version', '2026-10-11', 'app', 'client',
                                'checks', jsonb_build_object('age', true, 'terms', true, 'health', true),
                                'platform', 'android', 'accepted_at', now() - interval '1 minute'),
    'device', jsonb_build_object('install', repeat('a', 64), 'hardware', repeat('b', 64))),
  now(), now(), false, false
);
reset session authorization;

select tests.is((select p.role || ' / ' || p.full_name from public.profiles p where p.id = 'c1000000-0000-4000-8000-000000000001'),
                'client / Cara Smoke', 'the sign-up made a client profile through on_auth_user_created, name trimmed');
select tests.is((select a.version || ' ' || a.app || ' ' || a.platform || ' ' || a.via from public.terms_acceptances a
                  where a.user_id = 'c1000000-0000-4000-8000-000000000001'),
                '2026-10-11 client android sign_up', 'and recorded the Terms the app sent (record_terms, via sign_up)');
select tests.is((select p.terms_version from public.profiles p where p.id = 'c1000000-0000-4000-8000-000000000001'),
                '2026-10-11', 'and the profile says which version');
select tests.ok((select not (u.raw_user_meta_data ? 'device') and u.raw_user_meta_data ->> 'role' = 'client'
                   from auth.users u where u.id = 'c1000000-0000-4000-8000-000000000001'),
                'owner_check_new_user took the device hashes out of the account''s metadata');

-- tests.new_user() signs up the same way; with no role the profile is a trainer's.
select tests.is(tests.new_user('tess.smoke@example.test', '{"full_name": "Tess Smoke"}', true, 'c1000000-0000-4000-8000-000000000002'),
                'c1000000-0000-4000-8000-000000000002'::uuid, 'tests.new_user() answers the new id');
select tests.is((select p.role || ' / ' || p.full_name from public.profiles p where p.id = 'c1000000-0000-4000-8000-000000000002'),
                'trainer / Tess Smoke', 'and signs up through the same triggers; with no role, a trainer');
select tests.throws($$select tests.new_user('cara.smoke@example.test')$$, '23505', 'an email address already used is refused');

-- ---------------------------------------------------------------------------------------------------------
-- 7. A signed-in person: their own profile, the Terms through record_terms(), a file in their folder, their
-- live inbox
-- ---------------------------------------------------------------------------------------------------------

select tests.act_as('c1000000-0000-4000-8000-000000000001',
                    jsonb_build_object('session_id', tests.new_session('c1000000-0000-4000-8000-000000000001')));
select tests.is((select p.full_name from public.profiles p where p.id = auth.uid()), 'Cara Smoke',
                'a signed-in person reads their own profile');
select tests.is((select count(*)::integer from public.profiles), 1, 'and no one else''s (row level security)');
select tests.throws($$update public.profiles set role = 'trainer' where id = auth.uid()$$, '42501',
                    'they cannot change their role (no update grant on role)');

select tests.throws($$select public.record_terms(auth.uid(), '{}'::jsonb, 'app')$$, '42501',
                    'record_terms() itself is not theirs to call (today''s grants)');
select tests.is((public.accept_terms(jsonb_build_object(
                   'version', '2026-10-11', 'app', 'client', 'platform', 'ios', 'accepted_at', now(),
                   'checks', jsonb_build_object('age', true, 'terms', true, 'health', true)))) ->> 'version',
                '2026-10-11', 'accept_terms() records their acceptance through record_terms()');
select tests.is((select array_agg(a.platform || ' ' || a.via order by a.id) from public.terms_acceptances a),
                array['android sign_up', 'ios app'], 'they read their own two records, the second made by record_terms()');
select tests.throws($$select public.accept_terms('{"version": "2026-10-11", "app": "client", "checks": {"age": true, "terms": false, "health": true}}')$$,
                    '22023', 'a box not ticked is refused');
select tests.throws($$select public.accept_terms('{"version": "2099-01-01", "app": "client", "checks": {"age": true, "terms": true, "health": true}}')$$,
                    'VT001', 'a version not published yet answers VT001');

select tests.lives($$insert into storage.objects (bucket_id, name, owner_id)
                     values ('avatars', 'c1000000-0000-4000-8000-000000000001/me.jpg', 'c1000000-0000-4000-8000-000000000001')$$,
                   'they may put a file in their own avatars folder (storage.foldername() in the policy)');
select tests.throws($$insert into storage.objects (bucket_id, name)
                      values ('avatars', 'c1000000-0000-4000-8000-000000000002/me.jpg')$$,
                    '42501', 'and not in someone else''s');

select tests.act_as_postgres();
select from public.send_to_inbox('c1000000-0000-4000-8000-000000000001', 'smoke', '{}');
select tests.act_as('c1000000-0000-4000-8000-000000000001');
select tests.is(public.my_inbox_since(60) -> 'kinds' -> 'smoke' ->> 'count', '1',
                'my_inbox_since() finds what send_to_inbox() sent them through realtime.send()');
select tests.act_as_postgres();
