-- Test helpers for supabase/tests/*.sql (docs/worldwide/DESIGN.md 12.3). supabase/tests/run.mjs applies this
-- once, after the migrations, and wraps each test file like this:
--
--   begin;
--   select tests.begin('<file>');
--   \i supabase/tests/<file>
--   select tests.end();
--   rollback;
--
-- A test asserts with tests.ok(condition, message) and the helpers below, each of which counts as one
-- assertion, prints "ok <n> - <message>" (the value of the select) and, when it fails, a warning with what
-- it got. It acts as a person with tests.act_as(<id>), which sets the role and request.jwt.claims the way
-- PostgREST does (the same as "set local role authenticated; set local request.jwt.claims = ..."). Every
-- function here runs as its caller, so it works whatever role a test has switched to; only new_user() and
-- new_session() run as supabase_auth_admin, the role GoTrue writes auth.users with.

create schema tests;
grant usage on schema tests to public;

-- ---------------------------------------------------------------------------------------------------------
-- Filled by run.mjs after this file
-- ---------------------------------------------------------------------------------------------------------

-- What the migrations give and take from the API roles (anon, authenticated, service_role): the last GRANT
-- or REVOKE in migration order for each privilege, read from the migration files (readGrants() in run.mjs).
--   kind       function | table | column | schema
--   object     public.f(uuid, text) | public.t | private
--   privilege  execute | select, insert, update, delete, truncate, references, trigger | usage, create
--   granted    true when the last word was a grant
--   source     <migration file>:<line> of that statement
-- A column row is a column-level grant (granted is then always true). Revoking a table privilege takes it
-- off the columns too, so those rows are gone.
create table tests.migration_grants (
  kind text not null check (kind in ('function', 'table', 'column', 'schema')),
  object text not null,
  column_name text,
  role text not null check (role in ('anon', 'authenticated', 'service_role')),
  privilege text not null,
  granted boolean not null,
  source text not null
);

-- Each migration applied, with the text as it was applied (the two create extension lines dropped), so a
-- test can apply one again: select tests.throws((select sql from tests.migrations where name like '2026...%'), ...).
create table tests.migrations (
  name text primary key,
  sql text not null
);

grant select on tests.migration_grants, tests.migrations to public;

-- A function by its signature as written in a GRANT ('public.f(uuid, text)'), or null when there is no such
-- function or the text is not a signature to_regprocedure() can read (it raises on argument names).
create function tests.function_named(p_signature text)
returns regprocedure
language plpgsql
stable
as $$
begin
  return to_regprocedure(p_signature);
exception when others then
  return null;
end;
$$;

-- A call of the function with every argument null, written so nothing folds it away before the privilege
-- check: a strict function called with a constant null is replaced by null when the query is planned, without
-- asking whether the caller may run it, so each null comes from a subquery. Null for a trigger function or
-- anything that is not a plain function.
create function tests.null_call(p_function regprocedure)
returns text
language sql
stable
as $$
  select format('select %I.%I(%s)', n.nspname, p.proname,
                coalesce((select string_agg(case when p.provariadic <> 0 and a.i = p.pronargs then 'variadic ' else '' end
                                              || format('(select null::%s)', format_type(a.t, null)), ', ' order by a.i)
                            from unnest(p.proargtypes::oid[]) with ordinality as a(t, i)), ''))
    from pg_catalog.pg_proc p
    join pg_catalog.pg_namespace n on n.oid = p.pronamespace
   where p.oid = p_function
     and p.prokind = 'f'
     and p.prorettype not in ('pg_catalog.trigger'::regtype, 'pg_catalog.event_trigger'::regtype);
$$;

-- ---------------------------------------------------------------------------------------------------------
-- Counting
-- ---------------------------------------------------------------------------------------------------------

-- The count and the failures live in transaction-local settings, which any role may set, so assertions
-- work as anon or authenticated too.
create function tests.begin(p_file text)
returns void
language plpgsql
as $$
begin
  perform set_config('tests.file', p_file, true);
  perform set_config('tests.count', '0', true);
  perform set_config('tests.failures', '[]', true);
end;
$$;

-- What run.mjs reads at the end: { file, count, failures: [{ n, message, diag }], error }.
create function tests.end()
returns text
language sql
as $$
  select jsonb_build_object(
    'file', nullif(current_setting('tests.file', true), ''),
    'count', coalesce(nullif(current_setting('tests.count', true), ''), '0')::integer,
    'failures', coalesce(nullif(current_setting('tests.failures', true), ''), '[]')::jsonb,
    'error', case when coalesce(current_setting('tests.file', true), '') = ''
                  then 'the test ended its own transaction (commit or rollback); leave that to run.mjs, which rolls it back' end
  )::text;
$$;

-- One assertion: counted, and on failure kept with its diagnostic and shown as a warning.
create function tests.record(p_ok boolean, p_message text, p_diag text default null)
returns text
language plpgsql
as $$
declare
  n integer := coalesce(nullif(current_setting('tests.count', true), ''), '0')::integer + 1;
  v_message text := coalesce(p_message, '') || case when p_ok is null then ' (the condition was null)' else '' end;
begin
  perform set_config('tests.count', n::text, true);
  if p_ok then
    return format('ok %s - %s', n, v_message);
  end if;
  perform set_config(
    'tests.failures',
    (coalesce(nullif(current_setting('tests.failures', true), ''), '[]')::jsonb
      || jsonb_build_array(jsonb_build_object('n', n, 'message', v_message, 'diag', p_diag)))::text,
    true);
  raise warning '%', format('not ok %s - %s', n, v_message) || coalesce(E'\n' || p_diag, '');
  return format('not ok %s - %s', n, v_message);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- Assertions
-- ---------------------------------------------------------------------------------------------------------

-- Passes when the condition is true (not false, not null).
create function tests.ok(p_condition boolean, p_message text)
returns text
language sql
as $$
  select tests.record(p_condition, p_message);
$$;

-- Passes when got and want are equal (null equals null). Shows both when they are not.
create function tests.is(p_got anycompatible, p_want anycompatible, p_message text)
returns text
language sql
as $$
  select tests.record(
    p_got is not distinct from p_want,
    p_message,
    format(E'    got:  %s\n    want: %s', coalesce(p_got::text, 'null'), coalesce(p_want::text, 'null')));
$$;

-- Passes when running p_sql raises an error with SQLSTATE p_errcode (any error when null) and, when p_hint
-- is given, exactly that hint (the vt:<key> of a refusal, DESIGN 7.9). p_sql runs as the current role, in
-- a subtransaction that the error rolls back. When nothing is raised its effects stay, and it fails.
create function tests.throws(p_sql text, p_errcode text, p_message text, p_hint text default null)
returns text
language plpgsql
as $$
declare
  v_state text;
  v_text text;
  v_hint text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_text = message_text, v_hint = pg_exception_hint;
  end;
  if v_state is null then
    return tests.record(false, p_message,
      format('    raised nothing; wanted %s%s', coalesce(p_errcode, 'an error'), coalesce(' with hint ' || p_hint, '')));
  end if;
  return tests.record(
    (p_errcode is null or v_state = p_errcode) and (p_hint is null or v_hint is not distinct from p_hint),
    p_message,
    format(E'    raised %s: %s%s\n    wanted %s%s', v_state, v_text, coalesce(' (hint ' || nullif(v_hint, '') || ')', ''),
           coalesce(p_errcode, 'any error'), coalesce(' with hint ' || p_hint, '')));
end;
$$;

-- Passes when running p_sql raises nothing. Its effects stay.
create function tests.lives(p_sql text, p_message text)
returns text
language plpgsql
as $$
declare
  v_state text;
  v_text text;
begin
  begin
    execute p_sql;
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_text = message_text;
  end;
  return tests.record(v_state is null, p_message, format('    raised %s: %s', v_state, v_text));
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- Acting as someone. Each sets, until the end of the transaction or the next call, the role and the claims
-- PostgREST would set for that request (request.jwt.claims; auth.uid(), auth.jwt() and auth.role() read
-- them).
-- ---------------------------------------------------------------------------------------------------------

-- A signed-in person, with GoTrue's usual claims. p_claims adds or replaces claims, for example
-- '{"session_id": "...", "aal": "aal2"}'; a "role" claim also picks the database role.
create function tests.act_as(p_person uuid, p_claims jsonb default '{}'::jsonb)
returns void
language plpgsql
as $$
declare
  v_claims jsonb := jsonb_build_object(
    'sub', p_person,
    'role', 'authenticated',
    'aud', 'authenticated',
    'aal', 'aal1',
    'amr', jsonb_build_array(jsonb_build_object('method', 'password', 'timestamp', floor(extract(epoch from now()))::bigint)),
    'is_anonymous', false,
    'iat', floor(extract(epoch from now()))::bigint,
    'exp', floor(extract(epoch from now() + interval '1 hour'))::bigint
  ) || coalesce(p_claims, '{}'::jsonb);
begin
  if p_person is null then
    raise exception 'tests.act_as: no person (use tests.act_as_anon() for someone signed out)';
  end if;
  perform set_config('request.jwt.claims', v_claims::text, true);
  perform set_config('role', v_claims ->> 'role', true);
end;
$$;

-- Signed out (the apps' anon key).
create function tests.act_as_anon()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', '{"role": "anon"}', true);
  perform set_config('role', 'anon', true);
end;
$$;

-- The service role (Edge Functions).
create function tests.act_as_service_role()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', '{"role": "service_role"}', true);
  perform set_config('role', 'service_role', true);
end;
$$;

-- Back to the database owner with no request (the SQL editor): no role switch, no claims.
create function tests.act_as_postgres()
returns void
language plpgsql
as $$
begin
  perform set_config('request.jwt.claims', '', true);
  perform set_config('role', 'none', true);
end;
$$;

-- ---------------------------------------------------------------------------------------------------------
-- People. Made the way GoTrue makes them, as supabase_auth_admin, so the triggers on auth.users run as
-- they do on live (on_auth_user_created makes the profile). Returns the new id.
--   p_meta       raw_user_meta_data (the app's sign-up data: full_name, role, terms, device, ...)
--   p_confirmed  email confirmed (several functions need a confirmed email)
-- ---------------------------------------------------------------------------------------------------------

create function tests.new_user(
  p_email text default null,
  p_meta jsonb default '{}'::jsonb,
  p_confirmed boolean default true,
  p_id uuid default null,
  p_phone text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := coalesce(p_id, gen_random_uuid());
begin
  insert into auth.users (
    instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, confirmation_token,
    confirmation_sent_at, recovery_token, email_change_token_new, email_change, raw_app_meta_data,
    raw_user_meta_data, is_super_admin, created_at, updated_at, phone, is_sso_user, is_anonymous
  ) values (
    '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
    lower(coalesce(p_email, 'person-' || left(replace(v_id::text, '-', ''), 12) || '@example.test')),
    '', case when p_confirmed then now() end, '', case when not p_confirmed then now() end, '', '', '',
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email')),
    coalesce(p_meta, '{}'::jsonb), null, now(), now(), p_phone, false, false
  );
  return v_id;
end;
$$;

-- A signed-in session of that person (the session_id claim to pass to tests.act_as).
create function tests.new_session(p_person uuid, p_aal text default 'aal1')
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := gen_random_uuid();
begin
  insert into auth.sessions (id, user_id, created_at, updated_at, aal, refreshed_at)
  values (v_id, p_person, now(), now(), p_aal::auth.aal_level, (now() at time zone 'UTC'));
  return v_id;
end;
$$;

alter function tests.new_user(text, jsonb, boolean, uuid, text) owner to supabase_auth_admin;
alter function tests.new_session(uuid, text) owner to supabase_auth_admin;
grant usage on schema tests to supabase_auth_admin;
