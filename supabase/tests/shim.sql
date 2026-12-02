-- What a Supabase project provides before its first migration, for the database harness
-- (docs/worldwide/DESIGN.md 12.3). supabase/tests/run.mjs applies this to a fresh PostgreSQL 16 cluster, in one
-- transaction, as the bootstrap superuser `postgres`, then the migrations in supabase/migrations.
--
-- Each object is shaped like Supabase's own (GoTrue's auth schema, Storage, Realtime, pg_cron, pg_net) as far
-- as the migrations and tests can tell: the same names, columns, types, defaults, grants and row security.
-- What it leaves out is listed in supabase/tests/README.md. Nothing here reaches outside the database:
-- net.http_post() only queues the request, and no cron job ever runs.

-- ---------------------------------------------------------------------------------------------------------
-- Roles. The API roles PostgREST switches to, the role it logs in as, and the service owners.
-- ---------------------------------------------------------------------------------------------------------

create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;
create role authenticator login noinherit;
grant anon, authenticated, service_role to authenticator;
-- GoTrue writes auth.users as this role (owner_guard_auth_user() checks session_user against it).
create role supabase_auth_admin login noinherit createrole;
create role supabase_storage_admin login noinherit createrole;
create role supabase_realtime_admin nologin noinherit;

-- ---------------------------------------------------------------------------------------------------------
-- public: every new table, function and sequence the migrations make (as postgres) is granted to the API
-- roles, as on live. "Live grants every new function in public to anon, authenticated and service_role by
-- default, so each one is narrowed here" (20261015090000_owner_centre.sql, section 15).
-- ---------------------------------------------------------------------------------------------------------

grant usage on schema public to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant all on sequences to anon, authenticated, service_role;

-- Extensions live in their own schema on Supabase (pg_net is created "with schema extensions").
create schema extensions;
grant usage on schema extensions to anon, authenticated, service_role;
create extension if not exists pgcrypto with schema extensions;
create extension if not exists "uuid-ossp" with schema extensions;

-- ---------------------------------------------------------------------------------------------------------
-- auth (GoTrue). Owned by supabase_auth_admin; the API roles may use the schema (for auth.uid() in
-- policies) but read none of its tables.
-- ---------------------------------------------------------------------------------------------------------

create schema auth authorization supabase_auth_admin;
grant usage on schema auth to anon, authenticated, service_role;

create type auth.aal_level as enum ('aal1', 'aal2', 'aal3');
alter type auth.aal_level owner to supabase_auth_admin;

-- GoTrue's users table, every column. GoTrue itself fills id, aud, role, the tokens and the times; so does
-- tests.new_user() in lib.sql.
create table auth.users (
  instance_id uuid,
  id uuid not null,
  aud character varying(255),
  role character varying(255),
  email character varying(255),
  encrypted_password character varying(255),
  email_confirmed_at timestamptz,
  invited_at timestamptz,
  confirmation_token character varying(255),
  confirmation_sent_at timestamptz,
  recovery_token character varying(255),
  recovery_sent_at timestamptz,
  email_change_token_new character varying(255),
  email_change character varying(255),
  email_change_sent_at timestamptz,
  last_sign_in_at timestamptz,
  raw_app_meta_data jsonb,
  raw_user_meta_data jsonb,
  is_super_admin boolean,
  created_at timestamptz,
  updated_at timestamptz,
  phone text default null,
  phone_confirmed_at timestamptz default null,
  phone_change text default '',
  phone_change_token character varying(255) default '',
  phone_change_sent_at timestamptz default null,
  confirmed_at timestamptz generated always as (least(email_confirmed_at, phone_confirmed_at)) stored,
  email_change_token_current character varying(255) default '',
  email_change_confirm_status smallint default 0
    constraint users_email_change_confirm_status_check check (email_change_confirm_status >= 0 and email_change_confirm_status <= 2),
  banned_until timestamptz,
  reauthentication_token character varying(255) default '',
  reauthentication_sent_at timestamptz default null,
  is_sso_user boolean not null default false,
  deleted_at timestamptz,
  is_anonymous boolean not null default false,
  constraint users_pkey primary key (id),
  constraint users_phone_key unique (phone)
);
create index users_instance_id_idx on auth.users (instance_id);
create index users_instance_id_email_idx on auth.users (instance_id, lower(email::text));
create unique index users_email_partial_key on auth.users (email) where is_sso_user = false;
create index users_is_anonymous_idx on auth.users (is_anonymous);
alter table auth.users owner to supabase_auth_admin;

-- One row per signed-in session (the session_id claim). refreshed_at is a timestamp without time zone on
-- GoTrue too (owner_centre.sql reads it "at time zone 'UTC'").
create table auth.sessions (
  id uuid not null,
  user_id uuid not null,
  created_at timestamptz,
  updated_at timestamptz,
  factor_id uuid,
  aal auth.aal_level,
  not_after timestamptz,
  refreshed_at timestamp without time zone,
  user_agent text,
  ip inet,
  tag text,
  constraint sessions_pkey primary key (id),
  constraint sessions_user_id_fkey foreign key (user_id) references auth.users (id) on delete cascade
);
create index user_id_created_at_idx on auth.sessions (user_id, created_at);
create index sessions_not_after_idx on auth.sessions (not_after desc);
alter table auth.sessions owner to supabase_auth_admin;

-- The request's claims, as PostgREST sets them (request.jwt.claims, a JSON object), with the older
-- one-claim settings first, exactly as GoTrue's functions read them.
create function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

create function auth.role()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )::text
$$;

create function auth.email()
returns text
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.email', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email')
  )::text
$$;

create function auth.jwt()
returns jsonb
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim', true), ''),
    nullif(current_setting('request.jwt.claims', true), '')
  )::jsonb
$$;

alter function auth.uid() owner to supabase_auth_admin;
alter function auth.role() owner to supabase_auth_admin;
alter function auth.email() owner to supabase_auth_admin;
alter function auth.jwt() owner to supabase_auth_admin;
grant execute on function auth.uid(), auth.role(), auth.email(), auth.jwt() to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------------
-- storage (the Storage API's tables). Row security on both; the API roles have every privilege and the
-- policies the migrations write decide.
-- ---------------------------------------------------------------------------------------------------------

create schema storage authorization supabase_storage_admin;
grant usage on schema storage to anon, authenticated, service_role;

create table storage.buckets (
  id text not null primary key,
  name text not null,
  owner uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  public boolean default false,
  avif_autodetection boolean default false,
  file_size_limit bigint,
  allowed_mime_types text[],
  owner_id text
);
create unique index bname on storage.buckets (name);

create table storage.objects (
  id uuid not null default gen_random_uuid() primary key,
  bucket_id text references storage.buckets (id),
  name text,
  owner uuid,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  last_accessed_at timestamptz default now(),
  metadata jsonb,
  path_tokens text[] generated always as (string_to_array(name, '/')) stored,
  version text,
  owner_id text,
  user_metadata jsonb
);
create unique index bucketid_objname on storage.objects (bucket_id, name);
create index name_prefix_search on storage.objects (name text_pattern_ops);

alter table storage.buckets enable row level security;
alter table storage.objects enable row level security;
alter table storage.buckets owner to supabase_storage_admin;
alter table storage.objects owner to supabase_storage_admin;
grant all on storage.buckets, storage.objects to anon, authenticated, service_role;

-- 'a/b/c.jpg' -> {a,b}
create function storage.foldername(name text)
returns text[]
language plpgsql
as $$
declare
  _parts text[];
begin
  select string_to_array(name, '/') into _parts;
  return _parts[1:array_length(_parts, 1) - 1];
end
$$;

-- 'a/b/c.jpg' -> 'c.jpg'
create function storage.filename(name text)
returns text
language plpgsql
as $$
declare
  _parts text[];
begin
  select string_to_array(name, '/') into _parts;
  return _parts[array_length(_parts, 1)];
end
$$;

-- 'a/b/c.jpg' -> 'jpg'
create function storage.extension(name text)
returns text
language plpgsql
as $$
declare
  _parts text[];
  _filename text;
begin
  select string_to_array(name, '/') into _parts;
  select _parts[array_length(_parts, 1)] into _filename;
  return reverse(split_part(reverse(_filename), '.', 1));
end
$$;

alter function storage.foldername(text) owner to supabase_storage_admin;
alter function storage.filename(text) owner to supabase_storage_admin;
alter function storage.extension(text) owner to supabase_storage_admin;
grant execute on function storage.foldername(text), storage.filename(text), storage.extension(text)
  to anon, authenticated, service_role;

-- ---------------------------------------------------------------------------------------------------------
-- realtime (Realtime's broadcast store). Realtime asks these policies as the subscriber, with the channel
-- name in the setting realtime.topic. realtime.send() stores a broadcast as the caller; Realtime would then
-- deliver it, which nothing does here.
-- ---------------------------------------------------------------------------------------------------------

create schema realtime;
alter schema realtime owner to supabase_realtime_admin;
grant usage on schema realtime to anon, authenticated, service_role;

-- On live it is partitioned by day (inserted_at, in UTC); one table here.
create table realtime.messages (
  topic text not null,
  extension text not null,
  payload jsonb,
  event text,
  private boolean default false,
  updated_at timestamp without time zone not null default now(),
  inserted_at timestamp without time zone not null default now(),
  id uuid not null default gen_random_uuid(),
  constraint messages_pkey primary key (id, inserted_at)
);
create index messages_inserted_at_topic_index on realtime.messages (inserted_at desc, topic)
  where extension = 'broadcast' and private is true;
alter table realtime.messages enable row level security;
alter table realtime.messages owner to supabase_realtime_admin;
grant select, insert, update, delete on realtime.messages to anon, authenticated, service_role;

create function realtime.topic()
returns text
language sql
stable
as $$
  select nullif(current_setting('realtime.topic', true), '')::text;
$$;

create function realtime.send(payload jsonb, event text, topic text, private boolean default true)
returns void
language plpgsql
as $$
begin
  begin
    -- Set the topic configuration
    execute format('SET LOCAL realtime.topic TO %L', topic);

    -- Attempt to insert the message
    insert into realtime.messages (payload, event, topic, private, extension)
    values (payload, event, topic, private, 'broadcast');
  exception
    when others then
      -- Capture and notify the error
      raise warning 'ErrorSendingBroadcastMessage: %', sqlerrm;
  end;
end;
$$;

alter function realtime.topic() owner to supabase_realtime_admin;
alter function realtime.send(jsonb, text, text, boolean) owner to supabase_realtime_admin;

-- ---------------------------------------------------------------------------------------------------------
-- cron (pg_cron). Jobs are kept, never run. The migrations guard their own scheduling with "if the pg_cron
-- extension is installed", which it is not here, so only 20261008170000_clean_expired_stories.sql
-- schedules a job.
-- ---------------------------------------------------------------------------------------------------------

create schema cron;

create table cron.job (
  jobid bigserial primary key,
  schedule text not null,
  command text not null,
  nodename text not null default 'localhost',
  nodeport integer not null default current_setting('port')::integer,
  database text not null default current_database(),
  username text not null default current_user,
  active boolean not null default true,
  jobname text
);
create unique index jobname_username_uniq on cron.job (jobname, username);

create table cron.job_run_details (
  jobid bigint,
  runid bigserial primary key,
  job_pid integer,
  database text,
  username text,
  command text,
  status text,
  return_message text,
  start_time timestamptz,
  end_time timestamptz
);

-- pg_cron's checks: five fields of numbers, names, '*', ',', '-', '/' (and '$' for the last day), an
-- '@' name, or 1 to 59 seconds.
create function cron.check_schedule(p_schedule text)
returns void
language plpgsql
as $$
declare
  v text := btrim(coalesce(p_schedule, ''));
begin
  if v ~* '^@(yearly|annually|monthly|weekly|daily|hourly|reboot)$'
     or v ~ '^([1-9]|[1-5][0-9]) seconds?$'
     or v ~ '^[0-9A-Za-z*,/$-]+( +[0-9A-Za-z*,/$-]+){4}$' then
    return;
  end if;
  raise exception 'invalid schedule: %', p_schedule using errcode = '22023';
end;
$$;

-- A named job: scheduling the same name again (for the same user) changes it.
create function cron.schedule(job_name text, schedule text, command text)
returns bigint
language plpgsql
as $$
declare
  v_id bigint;
begin
  perform cron.check_schedule(schedule);
  insert into cron.job (schedule, command, jobname)
  values (schedule, command, job_name)
  on conflict (jobname, username) do update
    set schedule = excluded.schedule, command = excluded.command, active = true
  returning jobid into v_id;
  return v_id;
end;
$$;

create function cron.schedule(schedule text, command text)
returns bigint
language plpgsql
as $$
declare
  v_id bigint;
begin
  perform cron.check_schedule(schedule);
  insert into cron.job (schedule, command) values (schedule, command) returning jobid into v_id;
  return v_id;
end;
$$;

create function cron.unschedule(job_name text)
returns boolean
language plpgsql
as $$
begin
  delete from cron.job j where j.jobname = job_name and j.username = current_user;
  if not found then
    raise exception 'could not find valid entry for job ''%''', job_name;
  end if;
  return true;
end;
$$;

create function cron.unschedule(job_id bigint)
returns boolean
language plpgsql
as $$
begin
  delete from cron.job j where j.jobid = job_id and j.username = current_user;
  if not found then
    raise exception 'could not find valid entry for job %', job_id;
  end if;
  return true;
end;
$$;

revoke all on schema cron from public;
revoke execute on all functions in schema cron from public;

-- ---------------------------------------------------------------------------------------------------------
-- net (pg_net). A request is queued and its id returned; nothing is ever sent.
-- ---------------------------------------------------------------------------------------------------------

create schema net;

create table net.http_request_queue (
  id bigserial primary key,
  method text not null,
  url text not null,
  headers jsonb not null,
  body bytea,
  timeout_milliseconds integer not null
);

create function net.http_post(
  url text,
  body jsonb default '{}'::jsonb,
  params jsonb default '{}'::jsonb,
  headers jsonb default '{"Content-Type": "application/json"}'::jsonb,
  timeout_milliseconds integer default 5000
)
returns bigint
language plpgsql
as $$
declare
  v_url text := url;
  v_query text;
  v_id bigint;
begin
  select string_agg(format('%s=%s', key, value), '&') into v_query
    from jsonb_each_text(coalesce(params, '{}'::jsonb));
  if v_query is not null then
    v_url := v_url || case when position('?' in v_url) > 0 then '&' else '?' end || v_query;
  end if;
  insert into net.http_request_queue (method, url, headers, body, timeout_milliseconds)
  values ('POST', v_url, coalesce(headers, '{}'::jsonb), convert_to(coalesce(body, '{}'::jsonb)::text, 'UTF8'),
          coalesce(timeout_milliseconds, 5000))
  returning id into v_id;
  return v_id;
end;
$$;

-- Only the database's own functions (security definer, as postgres) call it; the API roles get nothing, so
-- a test never passes here on a grant live might not have.
revoke all on schema net from public;
revoke execute on all functions in schema net from public;

-- ---------------------------------------------------------------------------------------------------------
-- supabase_migrations: run.mjs records each migration it applies here, as Supabase does, so a preflight
-- written for live can ask the same question.
-- ---------------------------------------------------------------------------------------------------------

create schema supabase_migrations;
create table supabase_migrations.schema_migrations (
  version text not null primary key,
  statements text[],
  name text
);
