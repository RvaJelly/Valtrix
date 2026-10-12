-- Owner centre: the Voltrix owner's control over every account, phone, email address, phone number and
-- public post, in both apps (Ryan, 2026-10-11: "I and only me must be fully in control and I can ban
-- anyone whenever I want").
--
-- Enforcement is the database's, not the apps':
--   * public.check_request() is PostgREST's pre-request function: it runs before every Data API call
--     (every table and every function, definer or not) and refuses a suspended account, a session that
--     was ended, everyone but the owner during maintenance, and app builds older than the owner's
--     minimum. Each refusal is a P0001 error with one plain sentence, so builds from before this change
--     show something true too. The next migration (20261015090100_owner_centre_switch_on) turns it on,
--     after this one has been checked on live;
--   * Storage and Realtime don't go through PostgREST, so restrictive policies on storage.objects and
--     realtime.messages ask public.access_blocked();
--   * signing in and refreshing a login are GoTrue's: the owner-actions Edge Function bans the account
--     there too (auth.admin.updateUserById with ban_duration) and ends its sessions through
--     owner_end_sessions(), which only the service role may run;
--   * sign-up and email or phone changes are checked by BEFORE triggers on auth.users against hashed
--     emails, phone numbers and phone identifiers. handle_new_user() and on_auth_user_created are not
--     touched (Release A's terms migration replaced handle_new_user; these triggers have their own names).
-- Owner safety: is_admin can only be changed in the SQL editor (never through the API, not even with
-- the service role), at most two accounts are owners, an owner account can't be suspended, blocked,
-- signed out or deleted through the API or GoTrue's admin API, every owner function checks is_admin
-- first (and the authenticator app, when the owner turns that on), and every owner action goes into an
-- append-only, hash-chained activity log.
-- Privacy (POPIA): the owner sees account details, devices, public content, reports and the content
-- reported. Nothing here reads chats, chat files, health forms, progress photos, food diaries,
-- measurements, workout logs or a trainer's client records, and no policy gives the owner new access to
-- them. Emails, phone numbers and phone identifiers are blocked by peppered SHA-256 hashes, never kept
-- in plain text for blocking. A nightly job de-identifies records once they are no longer needed.
--
-- Builds on round 3 (20261011120000_round3.sql), Release A (20261011130000_terms.sql and
-- 20261011140000_test_fixes.sql) and round 4 (20261012090000_round4_notifications.sql), and sorts after
-- all of them.
-- Additive: no table, column, policy or function is removed or renamed, and nothing removes rows or
-- objects. Six existing functions are re-created with the same signature and body plus one condition
-- each (section 2: is_admin; section 9: can_see_author, list_trainers, trainer_distances, coach_access_of,
-- reels_by_ids), each body as Release A left it (its test fixes changed list_trainers); a checksum guard
-- stops the migration if any of them changed since. Everything else
-- that must honour a suspension or a hidden trainer does so through coach_access_of() or its own new
-- trigger.

-- ============================================================================================
-- 0. Settings, the one-row app controls, and helpers
-- ============================================================================================

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- Live has this table already (20261008170000_clean_expired_stories.sql); a fresh local replica that
-- skips that migration does not.
create table if not exists private.settings (
  name text primary key,
  value text not null
);
alter table private.settings enable row level security;
revoke all on private.settings from public, anon, authenticated;
-- Release A's list of published Terms versions (20261011130000_terms.sql) has no grants either; with RLS
-- on too, every table in private follows the same rule (scenario M5). Only definer functions read it.
alter table if exists private.terms_versions enable row level security;

-- The pepper mixed into every hash of an email address, phone number or phone identifier. Made once,
-- here, from random UUIDs; it never leaves the database and must never change (every block would stop
-- matching).
insert into private.settings (name, value)
values ('id_pepper', encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text
                                              || clock_timestamp()::text, 'UTF8')), 'hex'))
on conflict (name) do nothing;

-- What the owner switches in Owner centre, App status. One row.
create table private.app_controls (
  id boolean primary key default true constraint app_controls_one_row check (id),
  -- Everyone but the owner sees "Voltrix is being updated" (503 voltrix_maintenance from check_request()).
  maintenance boolean not null default false,
  maintenance_message text
    constraint app_controls_message_check check (maintenance_message is null or char_length(maintenance_message) between 1 and 280),
  -- Shown as "Back by 14:00". Only words: maintenance ends when the owner turns it off.
  maintenance_until timestamptz,
  -- The oldest build allowed per app and phone system (Android: the GitHub run number). 0: any build.
  min_coach_android integer not null default 0 constraint app_controls_min_ca check (min_coach_android between 0 and 1000000),
  min_client_android integer not null default 0 constraint app_controls_min_la check (min_client_android between 0 and 1000000),
  min_coach_ios integer not null default 0 constraint app_controls_min_ci check (min_coach_ios between 0 and 1000000),
  min_client_ios integer not null default 0 constraint app_controls_min_li check (min_client_ios between 0 and 1000000),
  -- Also refuse builds that don't say which build they are (every build from before this migration).
  -- They can't show the update screen; their calls just fail. Off unless the owner turns it on.
  block_unknown_builds boolean not null default false,
  -- Owner functions also need the owner's authenticator app (a login at aal2).
  owner_requires_mfa boolean not null default false,
  -- The email address suspended people write to, shown on the suspended screens.
  appeal_contact text
    constraint app_controls_contact_check check (appeal_contact is null or (char_length(appeal_contact) <= 254
                                                  and appeal_contact ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$')),
  -- Where each app's update is downloaded, shown on the "Update Voltrix" screen. https only; empty: the
  -- screen says to ask Voltrix. Seeded with the GitHub release links .github/workflows/android-apps.yml
  -- publishes.
  update_url_coach text
    constraint app_controls_url_coach_check check (update_url_coach is null or (update_url_coach ~ '^https://[^[:space:]]{4,}$' and char_length(update_url_coach) <= 300)),
  update_url_client text
    constraint app_controls_url_client_check check (update_url_client is null or (update_url_client ~ '^https://[^[:space:]]{4,}$' and char_length(update_url_client) <= 300)),
  -- A token whose session no longer exists is refused. A safety valve for the SQL editor only.
  strict_sessions boolean not null default true,
  updated_at timestamptz not null default now(),
  updated_by uuid
);
alter table private.app_controls enable row level security;
revoke all on private.app_controls from public, anon, authenticated;
insert into private.app_controls (id, update_url_coach, update_url_client)
values (true, 'https://github.com/RvaJelly/valtrix/releases/latest/download/voltrix-coach.apk',
        'https://github.com/RvaJelly/valtrix/releases/latest/download/voltrix.apk')
on conflict (id) do nothing;

-- Email addresses are compared lower case and trimmed, without a "+tag", and for Gmail without dots
-- (gmail.com and googlemail.com are one). Null when it isn't an address.
create function private.norm_email(p_email text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  e text := lower(btrim(coalesce(p_email, '')));
  at_pos integer;
  local_part text;
  domain_part text;
begin
  if position('@' in e) = 0 then
    return null;
  end if;
  at_pos := char_length(e) - position('@' in reverse(e)) + 1;
  local_part := split_part(left(e, at_pos - 1), '+', 1);
  domain_part := substr(e, at_pos + 1);
  if domain_part in ('gmail.com', 'googlemail.com') then
    local_part := replace(local_part, '.', '');
    domain_part := 'gmail.com';
  end if;
  if local_part = '' or domain_part !~ '^[^@[:space:]]+\.[^@[:space:]]+$' then
    return null;
  end if;
  return local_part || '@' || domain_part;
end;
$$;

-- Phone numbers as E.164. A South African number typed as 082 123 4567, 27 82 123 4567 or 82 123 4567
-- becomes +27821234567; 00 becomes +, and a "(0)" after the country code goes ("+27 (0)82 ..." and
-- "+44 (0)7911 ..." are the same numbers without it). Null when it isn't a number. A national number
-- with no country code is still read as South African until the apps ask for the country.
create function private.norm_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  d text := regexp_replace(regexp_replace(coalesce(p_phone, ''), '\(\s*0\s*\)', '', 'g'), '[^0-9+]', '', 'g');
begin
  if d like '+%' then
    d := '+' || replace(substr(d, 2), '+', '');
  elsif d like '00%' then
    d := '+' || substr(d, 3);
  elsif d ~ '^0[0-9]{9}$' then
    d := '+27' || substr(d, 2);
  elsif d ~ '^27[0-9]{9}$' then
    d := '+' || d;
  elsif d ~ '^[6-8][0-9]{8}$' then
    d := '+27' || d;
  else
    return null;
  end if;
  if d !~ '^\+[1-9][0-9]{7,14}$' then
    return null;
  end if;
  return d;
end;
$$;

-- The hash kept for a blocked email address, phone number or phone identifier: SHA-256 of the pepper,
-- the kind and the normalised value. Null for a missing value.
create function private.id_hash(p_kind text, p_value text)
returns text
language sql
stable
set search_path = ''
as $$
  select case when p_value is null or p_value = '' then null
    else encode(sha256(convert_to((select s.value from private.settings s where s.name = 'id_pepper')
                                  || '|' || p_kind || '|' || p_value, 'UTF8')), 'hex') end;
$$;

-- What the owner sees instead of the address or number: "th•••@gmail.com", "+27 ••• ••• 4567".
create function private.mask_email(p_email text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when p_email is null or position('@' in p_email) = 0 then null
    else left(split_part(lower(btrim(p_email)), '@', 1), 2) || '•••@' || split_part(lower(btrim(p_email)), '@', 2) end;
$$;

create function private.mask_phone(p_phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when private.norm_phone(p_phone) is null then null
    else left(private.norm_phone(p_phone), 3) || ' ••• ••• ' || right(private.norm_phone(p_phone), 4) end;
$$;

-- An account is an owner when its profile says so. Nothing else makes an owner.
create function private.is_owner(p_person uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = p_person), false);
$$;

-- "Thandi Mokoena · th•••@gmail.com", for the owner's lists and the activity log.
create function private.person_label(p_person uuid)
returns text
language sql
stable
set search_path = ''
as $$
  select coalesce(nullif(btrim(p.full_name), ''), p.business_name, 'No name')
         || coalesce(' · ' || private.mask_email(u.email::text), '')
    from public.profiles p
    left join auth.users u on u.id = p.id
   where p.id = p_person;
$$;

-- The reasons the owner can give, for suspensions and for removed content (the apps show their own
-- words for each).
create function private.reason_ok(p_code text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_code in ('spam', 'nudity', 'sexual', 'violence', 'hate', 'bullying', 'harassment', 'scam',
                             'impersonation', 'underage', 'child_safety', 'privacy', 'copyright', 'safety', 'terms',
                             'legal', 'other'), false);
$$;

-- ============================================================================================
-- 1. The activity log: append-only and hash-chained
-- ============================================================================================

-- Every owner action, and every change to the owner flag made in the SQL editor. Nobody using the apps
-- or the API can read it except through owner_audit_list(), and nobody can change or remove a row (the
-- trigger below refuses, for the table's owner too). Each row carries the hash of the one before it, so
-- owner_audit_verify() notices a row changed or removed outside the apps.
create table private.owner_audit (
  id bigint generated always as identity primary key,
  at timestamptz not null default clock_timestamp(),
  -- Who: the owner, the person themselves (a sign-in on a blocked phone), the Edge Function on the
  -- owner's behalf ('system'), or the database itself (the SQL editor, a trigger).
  actor uuid,
  actor_kind text not null constraint owner_audit_actor_kind_check check (actor_kind in ('owner', 'person', 'system', 'database')),
  action text not null constraint owner_audit_action_check check (action ~ '^[a-z_]{2,40}$'),
  target_kind text constraint owner_audit_target_kind_check
    check (target_kind is null or target_kind in ('person', 'post', 'comment', 'report', 'announcement', 'settings',
                                                  'block', 'device')),
  target_id uuid,
  target_label text constraint owner_audit_label_check check (target_label is null or char_length(target_label) <= 200),
  reason text constraint owner_audit_reason_check check (reason is null or char_length(reason) <= 2000),
  details jsonb not null default '{}'::jsonb constraint owner_audit_details_check check (pg_column_size(details) <= 8192),
  prev_hash text not null,
  row_hash text not null,
  -- Set by tidy_owner_records() when, after three years, the row's name, reason and details were
  -- cleared (POPIA s14). Its stored hashes stay, so the chain still links.
  tidied_at timestamptz
);

create index owner_audit_target_idx on private.owner_audit (target_id, id desc);
alter table private.owner_audit enable row level security;
revoke all on private.owner_audit from public, anon, authenticated;

-- The one exception: the nightly tidy (outside any API request, with voltrix.tidy on for its own
-- transaction) may clear the name, reason and details of a row older than three years. Nothing else of
-- the row may change, and no row can ever be removed.
create function private.owner_audit_append_only()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and current_setting('voltrix.tidy', true) = 'on'
     and coalesce(nullif(current_setting('request.jwt.claims', true), ''), '') = ''
     and old.at < now() - interval '3 years'
     and new.id = old.id and new.at = old.at and new.actor is not distinct from old.actor
     and new.actor_kind = old.actor_kind and new.action = old.action
     and new.target_kind is not distinct from old.target_kind and new.target_id is not distinct from old.target_id
     and new.prev_hash = old.prev_hash and new.row_hash = old.row_hash
     and new.target_label is null and new.reason is null and new.details = '{}'::jsonb and new.tidied_at is not null then
    return new;
  end if;
  raise exception 'The activity log can''t be changed.' using errcode = '42501';
end;
$$;

create trigger owner_audit_append_only before update or delete on private.owner_audit
  for each row execute function private.owner_audit_append_only();

-- The text each row's hash is made from. Times in UTC to the microsecond, so the server's time zone
-- never changes a hash.
create function private.audit_row_hash(p_prev text, p_id bigint, p_at timestamptz, p_actor uuid, p_actor_kind text,
                                       p_action text, p_target_kind text, p_target_id uuid, p_label text,
                                       p_reason text, p_details jsonb)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(concat_ws('|', p_prev, p_id::text,
    to_char(p_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US'), coalesce(p_actor::text, ''), p_actor_kind, p_action,
    coalesce(p_target_kind, ''), coalesce(p_target_id::text, ''), coalesce(p_label, ''), coalesce(p_reason, ''),
    p_details::text), 'UTF8')), 'hex');
$$;

create function private.audit_as(p_actor uuid, p_actor_kind text, p_action text, p_target_kind text,
                                 p_target_id uuid, p_label text, p_reason text, p_details jsonb)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  v_id bigint;
  v_at timestamptz := clock_timestamp();
  v_prev text;
  v_details jsonb := coalesce(p_details, '{}'::jsonb);
begin
  -- One writer at a time, so the chain never forks.
  perform pg_advisory_xact_lock(hashtextextended('voltrix-owner-audit', 0));
  select a.row_hash into v_prev from private.owner_audit a order by a.id desc limit 1;
  v_prev := coalesce(v_prev, 'voltrix-owner-audit-start');
  v_id := nextval(pg_get_serial_sequence('private.owner_audit', 'id'));
  insert into private.owner_audit
    (id, at, actor, actor_kind, action, target_kind, target_id, target_label, reason, details, prev_hash, row_hash)
  overriding system value
  values (v_id, v_at, p_actor, p_actor_kind, p_action, p_target_kind, p_target_id, left(p_label, 200), left(p_reason, 2000),
          v_details, v_prev,
          private.audit_row_hash(v_prev, v_id, v_at, p_actor, p_actor_kind, p_action, p_target_kind, p_target_id,
                                 left(p_label, 200), left(p_reason, 2000), v_details));
  return v_id;
end;
$$;

-- The usual way in: the signed-in owner (or person) is the actor; no login is the database.
create function private.audit(p_action text, p_target_kind text, p_target_id uuid, p_label text, p_reason text,
                              p_details jsonb)
returns bigint
language plpgsql
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  return private.audit_as(me,
    case when me is null then 'database' when private.is_owner(me) then 'owner' else 'person' end,
    p_action, p_target_kind, p_target_id, p_label, p_reason, p_details);
end;
$$;

-- ============================================================================================
-- 2. Owner safety
-- ============================================================================================

-- Only the owner, and when the owner has turned it on, only with the authenticator app. Every owner
-- function starts with this. Answers the owner's id.
create function private.assert_owner()
returns uuid
language plpgsql
stable
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null or not private.is_owner(me) then
    raise exception 'Only the Voltrix owner can do that.' using errcode = '42501';
  end if;
  if (select c.owner_requires_mfa from private.app_controls c) and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    raise exception 'Confirm it''s you with your authenticator app first.' using errcode = '42501', hint = 'mfa';
  end if;
  return me;
end;
$$;

-- Release A's is_admin() still gives the owner its older powers through Release A's own policies and
-- functions (deleting anyone's post or comment, admin_list_trainers, admin_set_free_access). With the
-- authenticator app turned on, it too needs a login at aal2, so a password alone opens none of them.
-- Re-created with the same signature (its grants stay), after this guard: if it changed since Release A,
-- this stops here instead of quietly undoing that change.
do $$
begin
  if md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = to_regprocedure('public.is_admin()')))
     is distinct from '538f9c94850c907e82b2a31dfba6fefe' then
    raise exception 'Owner centre: public.is_admin() is not what this migration was written against. Start from its current body, add the authenticator condition, and update the checksum.';
  end if;
end $$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.is_admin from public.profiles p where p.id = auth.uid()), false)
         and (not coalesce((select c.owner_requires_mfa from private.app_controls c where c.id), false)
              or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2');
$$;

-- is_admin is set and cleared by hand in the SQL editor, never through the Data API (not even with the
-- service role key): any change made while a PostgREST request is running is refused. At most two
-- accounts are owners. An owner's profile can't be removed during a request at all (an owner account is
-- removed in the dashboard or the SQL editor). GoTrue's own admin calls carry no request, so the
-- owner-actions Edge Function refuses owner targets in its code as well.
create function public.profiles_guard_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  in_request boolean := coalesce(nullif(current_setting('request.jwt.claims', true), ''), '') <> '';
begin
  if tg_op = 'DELETE' then
    if old.is_admin and in_request then
      raise exception 'An owner account can''t be deleted in the app. Ask the person who looks after the database.'
        using errcode = '42501';
    end if;
    return old;
  end if;
  if tg_op = 'INSERT' then
    if not new.is_admin then
      return new;
    end if;
  elsif new.is_admin is not distinct from old.is_admin then
    return new;
  end if;
  if in_request then
    raise exception 'The owner is set by hand in the database, never through the app.' using errcode = '42501';
  end if;
  -- One change to the owner flag at a time, so two made at once can't both slip under the cap.
  perform pg_advisory_xact_lock(hashtextextended('voltrix-owner-flag', 0));
  if new.is_admin and (select count(*) from public.profiles p where p.is_admin and p.id <> new.id) >= 2 then
    raise exception 'Voltrix has two owner accounts already.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.profiles_guard_owner() from public, anon, authenticated;

create trigger profiles_guard_owner before insert or update of is_admin or delete on public.profiles
  for each row execute function public.profiles_guard_owner();

-- The activity log notes every change to the owner flag and to free access, however it was made.
create function public.profiles_owner_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.is_admin is distinct from old.is_admin then
    perform private.audit(case when new.is_admin then 'owner_added' else 'owner_removed' end, 'person', new.id,
                          private.person_label(new.id), null, '{}'::jsonb);
  end if;
  if new.free_access is distinct from old.free_access then
    perform private.audit(case when new.free_access then 'free_access_on' else 'free_access_off' end, 'person', new.id,
                          private.person_label(new.id), null, '{}'::jsonb);
  end if;
  return null;
end;
$$;

revoke execute on function public.profiles_owner_audit() from public, anon, authenticated;

create trigger profiles_owner_audit after update of is_admin, free_access on public.profiles
  for each row execute function public.profiles_owner_audit();

-- GoTrue's admin API (a leaked service key, or the dashboard's ban and delete buttons) can't ban,
-- soft-delete or delete an owner account either. GoTrue writes auth.users as supabase_auth_admin; a
-- change made during a Data API request (delete_my_account, for one) is refused the same way. An owner
-- account is removed in the SQL editor, after clearing is_admin there. Normal sign-ins rewrite these
-- columns with the same values, so only a real change is refused. (A leaked service key could still
-- change an owner's email address or password through GoTrue; that can't be stopped in the database.)
create function public.owner_guard_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  in_request boolean := coalesce(nullif(current_setting('request.jwt.claims', true), ''), '') <> '';
begin
  if not (session_user = 'supabase_auth_admin' or in_request) or not private.is_owner(old.id) then
    return case when tg_op = 'DELETE' then old else new end;
  end if;
  if tg_op = 'DELETE' then
    raise exception 'An owner account can''t be deleted this way.' using errcode = '42501';
  end if;
  if (new.banned_until is distinct from old.banned_until and new.banned_until is not null and new.banned_until > now())
     or (new.deleted_at is not null and old.deleted_at is null) then
    raise exception 'An owner account can''t be banned or deleted this way.' using errcode = '42501';
  end if;
  return new;
end;
$$;

revoke execute on function public.owner_guard_auth_user() from public, anon, authenticated, service_role;

create trigger owner_guard_auth_user before update of banned_until, deleted_at or delete on auth.users
  for each row execute function public.owner_guard_auth_user();

-- ============================================================================================
-- 3. Suspensions, blocked identifiers, phones, ended sessions
-- ============================================================================================

-- A suspension (until a time) or a closed account (until null). No foreign key on purpose: deleting the
-- account must not take the ban with it, so the person's id, a label and the hash of their email stay.
create table private.account_bans (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null,
  person_label text constraint account_bans_label_check check (person_label is null or char_length(person_label) <= 200),
  email_hash text,
  until timestamptz,
  reason_code text not null constraint account_bans_reason_code_check check (private.reason_ok(reason_code)),
  -- What the person sees on the suspended screen.
  reason text not null constraint account_bans_reason_check check (char_length(reason) between 1 and 500),
  -- Only the owner sees this.
  note text constraint account_bans_note_check check (note is null or char_length(note) <= 2000),
  created_at timestamptz not null default now(),
  created_by uuid,
  lifted_at timestamptz,
  lifted_by uuid,
  lift_note text constraint account_bans_lift_note_check check (lift_note is null or char_length(lift_note) <= 2000),
  -- The owner ticked "This is serious" (for a paying trainer: suspended at once, without notice first;
  -- CPA reg 44(3)(k) allows that only for a serious breach).
  serious boolean not null default false,
  -- When the owner-actions Edge Function finished the GoTrue steps.
  auth_banned_at timestamptz,
  auth_lifted_at timestamptz,
  sessions_ended_at timestamptz,
  -- Set by tidy_owner_records() three years after the suspension ended: the label, email hash, note and
  -- reason are cleared (POPIA s14).
  tidied_at timestamptz,
  constraint account_bans_until_check check (until is null or until > created_at)
);

-- One open ban per person. A timed ban that ran out stays open until the next ban or lift closes it
-- (its until has passed, so it no longer counts).
create unique index account_bans_one_open on private.account_bans (person_id) where lifted_at is null;
create index account_bans_created_idx on private.account_bans (created_at desc);
alter table private.account_bans enable row level security;
revoke all on private.account_bans from public, anon, authenticated;

create function private.ban_active(p_person uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from private.account_bans b
                  where b.person_id = p_person and b.lifted_at is null and (b.until is null or b.until > now()));
$$;

-- Blocked email addresses, phone numbers and phone identifiers, as hashes. A row comes from one
-- suspension (ban_id) or was added by hand (ban_id null), and each source keeps its own row: lifting a
-- suspension never lifts a block the owner added by hand, and the reverse. One thing the owner blocked
-- (a phone has two hashes: its install id and its hardware id) shares one group_id, so it is listed and
-- unblocked as one.
create table private.blocked_ids (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null default gen_random_uuid(),
  kind text not null constraint blocked_ids_kind_check check (kind in ('email', 'phone', 'device')),
  -- Null only after tidy_owner_records() de-identified a block that ended more than 30 days ago.
  hash text constraint blocked_ids_hash_check check (hash ~ '^[0-9a-f]{64}$' or (hash is null and tidied_at is not null)),
  -- What the owner sees: "th•••@gmail.com", "+27 ••• ••• 4567", "Samsung SM-A155F · Android".
  hint text not null constraint blocked_ids_hint_check check (char_length(hint) between 1 and 120),
  person_id uuid,
  ban_id uuid references private.account_bans (id),
  reason text constraint blocked_ids_reason_check check (reason is null or char_length(reason) <= 500),
  until timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid,
  lifted_at timestamptz,
  lifted_by uuid,
  tidied_at timestamptz
);

create unique index blocked_ids_one_open on private.blocked_ids
  (kind, hash, coalesce(ban_id, '00000000-0000-0000-0000-000000000000'::uuid)) where lifted_at is null;
create index blocked_ids_hash_idx on private.blocked_ids (hash) where lifted_at is null;
create index blocked_ids_group_idx on private.blocked_ids (group_id);
create index blocked_ids_ban_idx on private.blocked_ids (ban_id);
create index blocked_ids_person_idx on private.blocked_ids (person_id);
alter table private.blocked_ids enable row level security;
revoke all on private.blocked_ids from public, anon, authenticated;

create function private.is_blocked(p_kind text, p_hash text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_hash is not null and exists (
    select 1 from private.blocked_ids b
     where b.kind = p_kind and b.hash = p_hash and b.lifted_at is null and (b.until is null or b.until > now()));
$$;

-- The phones (and web browsers) each account used, as hashes of what the app sends. The app hashes the
-- install id and the Android ID / iOS identifier for vendor with SHA-256 before sending; the database
-- hashes again with the pepper. Removed with the account (POPIA: kept no longer than needed); a
-- suspension copies the hashes into blocked_ids so they outlive the account.
create table private.account_devices (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.profiles (id) on delete cascade,
  app text not null constraint account_devices_app_check check (app in ('coach', 'client')),
  platform text not null constraint account_devices_platform_check check (platform in ('android', 'ios', 'web')),
  install_hash text not null constraint account_devices_install_check check (install_hash ~ '^[0-9a-f]{64}$'),
  hardware_hash text constraint account_devices_hardware_check check (hardware_hash is null or hardware_hash ~ '^[0-9a-f]{64}$'),
  model text constraint account_devices_model_check check (model is null or char_length(model) <= 80),
  os_version text constraint account_devices_os_check check (os_version is null or char_length(os_version) <= 40),
  build integer constraint account_devices_build_check check (build is null or build between 0 and 1000000000),
  app_version text constraint account_devices_version_check check (app_version is null or char_length(app_version) <= 20),
  -- The login session that last checked in from this phone, so blocking the phone signs it out.
  last_session_id uuid,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint account_devices_once unique (person_id, app, install_hash)
);

create index account_devices_install_idx on private.account_devices (install_hash);
create index account_devices_hardware_idx on private.account_devices (hardware_hash) where hardware_hash is not null;
alter table private.account_devices enable row level security;
revoke all on private.account_devices from public, anon, authenticated;

-- Sessions the database refuses from now on: a phone that turned out to be blocked, or the owner
-- blocking a phone. (Ending every session of an account goes through the Edge Function.)
create table private.ended_sessions (
  session_id uuid primary key,
  person_id uuid,
  why text not null constraint ended_sessions_why_check check (why in ('device', 'email', 'owner')),
  ended_at timestamptz not null default now()
);
alter table private.ended_sessions enable row level security;
revoke all on private.ended_sessions from public, anon, authenticated;

create function private.session_ended(p_session uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (select 1 from private.ended_sessions e where e.session_id = p_session)
      or exists (select 1 from auth.sessions s where s.id = p_session and s.not_after is not null and s.not_after <= now())
      or ((select c.strict_sessions from private.app_controls c)
          and not exists (select 1 from auth.sessions s where s.id = p_session));
$$;

-- Does this hash belong to an owner (their email, phone number or one of their phones)? Then it is
-- never blocked.
create function private.hash_is_owners(p_kind text, p_hash text)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case p_kind
    when 'email' then exists (select 1 from public.profiles p join auth.users u on u.id = p.id
                               where p.is_admin and private.id_hash('email', private.norm_email(u.email::text)) = p_hash)
    when 'phone' then exists (select 1 from public.profiles p join auth.users u on u.id = p.id
                               where p.is_admin and u.phone is not null
                                 and private.id_hash('phone', private.norm_phone(u.phone::text)) = p_hash)
    when 'device' then exists (select 1 from private.account_devices d join public.profiles p on p.id = d.person_id
                                where p.is_admin and (d.install_hash = p_hash or d.hardware_hash = p_hash))
    else false end;
$$;

-- Adds a block for one source (a suspension, or the owner by hand when p_ban is null), or makes that
-- source's open block last at least as long. Another source's block on the same hash is never touched.
-- Answers 1, or 0 when the hash is empty or an owner's.
create function private.add_block(p_kind text, p_hash text, p_hint text, p_person uuid, p_ban uuid, p_reason text,
                                  p_until timestamptz, p_by uuid, p_group uuid default null)
returns integer
language plpgsql
set search_path = ''
as $$
begin
  if p_hash is null or private.hash_is_owners(p_kind, p_hash) then
    return 0;
  end if;
  -- A block of this source that ran out is closed first, so a new one can open.
  update private.blocked_ids b set lifted_at = b.until
   where b.kind = p_kind and b.hash = p_hash and b.ban_id is not distinct from p_ban
     and b.lifted_at is null and b.until is not null and b.until <= now();
  insert into private.blocked_ids as b (group_id, kind, hash, hint, person_id, ban_id, reason, until, created_by)
  values (coalesce(p_group, gen_random_uuid()), p_kind, p_hash, left(coalesce(p_hint, p_kind), 120), p_person, p_ban,
          left(p_reason, 500), p_until, p_by)
  on conflict (kind, hash, coalesce(ban_id, '00000000-0000-0000-0000-000000000000'::uuid)) where lifted_at is null do update
     set until = case when b.until is null or excluded.until is null then null else greatest(b.until, excluded.until) end,
         person_id = coalesce(b.person_id, excluded.person_id),
         reason = coalesce(excluded.reason, b.reason);
  return 1;
end;
$$;

-- A suspension can't name an owner, whoever writes it (the SQL editor included).
create function private.account_bans_no_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if private.is_owner(new.person_id) and new.lifted_at is null then
    raise exception 'An owner account can''t be suspended.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger account_bans_no_owner before insert or update on private.account_bans
  for each row execute function private.account_bans_no_owner();

create function private.blocked_ids_no_owner()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.lifted_at is null and private.hash_is_owners(new.kind, new.hash) then
    raise exception 'That belongs to an owner account, so it can''t be blocked.' using errcode = '42501';
  end if;
  return new;
end;
$$;

create trigger blocked_ids_no_owner before insert on private.blocked_ids
  for each row execute function private.blocked_ids_no_owner();

-- ============================================================================================
-- 4. The one enforcement point for the Data API, and the check Storage and Realtime use
-- ============================================================================================

-- Stops the request with PostgREST's own error shape. code is 'P0001' and message is one plain sentence,
-- so builds from before this change (whose plainError() shows a P0001 sentence as it is) say something
-- true; new builds read the marker in details ('voltrix_suspended', 'voltrix_signed_out',
-- 'voltrix_maintenance', 'voltrix_update') and show the matching screen.
create function private.refuse(p_marker text, p_status integer, p_sentence text)
returns void
language plpgsql
set search_path = ''
as $$
begin
  raise sqlstate 'PGRST' using
    message = json_build_object('code', 'P0001', 'message', p_sentence, 'details', p_marker, 'hint', null)::text,
    detail = json_build_object('status', p_status, 'headers', json_build_object())::text;
end;
$$;

-- PostgREST runs this before every Data API request (alter role authenticator set
-- pgrst.db_pre_request, in the next migration). It must stay small, fast and correct: a mistake here
-- stops every request for everyone. Undo in the SQL editor:
--   alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';
-- No login (anon) and the service role (no sub) pass straight through. my_account_status and service_status
-- always answer, so a refused app can say why. Refusals (see private.refuse):
--   403 voltrix_suspended   This account is suspended.
--   401 voltrix_signed_out  You were signed out. Sign in again.
--   503 voltrix_maintenance Voltrix is being updated. Try again soon.
--   403 voltrix_update      Update Voltrix to carry on.
create function public.check_request()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_path text;
  v_session uuid;
  c private.app_controls;
  v_info text;
  v_build text[];
  v_minimum integer;
begin
  if me is null then
    return;
  end if;
  v_path := coalesce(current_setting('request.path', true), '');
  if v_path in ('/rpc/my_account_status', '/rpc/service_status') then
    return;
  end if;
  -- 1. Suspended. Owners are never refused for this.
  if private.ban_active(me) and not private.is_owner(me) then
    perform private.refuse('voltrix_suspended', 403, 'This account is suspended.');
  end if;
  -- 2. A login whose session was ended (signed out everywhere, a blocked phone) or no longer exists.
  v_session := public.uuid_or_null(auth.jwt() ->> 'session_id');
  if v_session is not null and private.session_ended(v_session) then
    perform private.refuse('voltrix_signed_out', 401, 'You were signed out. Sign in again.');
  end if;
  select * into c from private.app_controls x where x.id;
  -- 3. Maintenance: everyone but the owner waits.
  if c.maintenance and not private.is_owner(me) then
    perform private.refuse('voltrix_maintenance', 503, 'Voltrix is being updated. Try again soon.');
  end if;
  -- 4. Builds older than the owner's minimum. The apps send "voltrix-coach/android/23 ..." in
  --    x-client-info (supabase-js already sends that header, so the web allows it); web builds are always
  --    current. Builds that don't say (every build before this one) are refused only when the owner
  --    turned on block_unknown_builds.
  if c.block_unknown_builds or greatest(c.min_coach_android, c.min_client_android, c.min_coach_ios, c.min_client_ios) > 0 then
    begin
      v_info := current_setting('request.headers', true)::json ->> 'x-client-info';
    exception when others then
      v_info := null;
    end;
    v_build := regexp_match(coalesce(v_info, ''), 'voltrix-(coach|client)/(android|ios|web)/([0-9]{1,9})');
    if v_build is null then
      if c.block_unknown_builds and not private.is_owner(me) then
        perform private.refuse('voltrix_update', 403, 'Update Voltrix to carry on.');
      end if;
    elsif v_build[2] <> 'web' then
      v_minimum := case v_build[1] || '_' || v_build[2]
                     when 'coach_android' then c.min_coach_android
                     when 'client_android' then c.min_client_android
                     when 'coach_ios' then c.min_coach_ios
                     when 'client_ios' then c.min_client_ios
                     else 0 end;
      if v_build[3]::integer < v_minimum and not private.is_owner(me) then
        perform private.refuse('voltrix_update', 403, 'Update Voltrix to carry on.');
      end if;
    end if;
  end if;
end;
$$;

-- Is the signed-in person's access stopped (suspended, or this session ended)? For the Storage and
-- Realtime policies, which PostgREST's pre-request doesn't reach. Maintenance doesn't stop files.
create function public.access_blocked()
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_session uuid;
begin
  if me is null then
    return false;
  end if;
  if private.ban_active(me) and not private.is_owner(me) then
    return true;
  end if;
  v_session := public.uuid_or_null(auth.jwt() ->> 'session_id');
  return v_session is not null and private.session_ended(v_session);
end;
$$;

-- Storage: a suspended person (or an ended session) can't upload, change, list, download or remove any
-- file (public bucket links skip policies anyway). Removing is stopped too, so files that were reported
-- stay until the owner decides. The service role (the Edge Functions) is not affected.
create policy voltrix_blocked_storage on storage.objects as restrictive
  for all to authenticated using (not (select public.access_blocked())) with check (not (select public.access_blocked()));

-- Realtime: a suspended person can't join or send on any private channel. A channel already joined runs
-- until its login expires (at most an hour); the 'account' message tells the open app at once.
create policy voltrix_blocked_realtime on realtime.messages as restrictive
  for all to authenticated using (not (select public.access_blocked())) with check (not (select public.access_blocked()));

-- ============================================================================================
-- 5. Sign-up, email changes and phone numbers
-- ============================================================================================

-- New accounts: refused when the email address, phone number or the phone the app is on is blocked.
-- GoTrue answers "Database error saving new user" (500); the apps turn that into one calm sentence that
-- doesn't say which detail was blocked. The device hashes the app sends with the sign-up
-- (options.data.device) are read here and never kept in the account's metadata.
create function public.owner_check_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_device jsonb := new.raw_user_meta_data -> 'device';
  v_install text;
  v_hardware text;
  v_hit text;
begin
  if private.is_blocked('email', private.id_hash('email', private.norm_email(new.email::text))) then
    v_hit := 'email';
  elsif new.phone is not null and private.is_blocked('phone', private.id_hash('phone', private.norm_phone(new.phone::text))) then
    v_hit := 'phone';
  elsif jsonb_typeof(v_device) = 'object' then
    v_install := lower(v_device ->> 'install');
    v_hardware := lower(v_device ->> 'hardware');
    if (v_install ~ '^[0-9a-f]{64}$' and private.is_blocked('device', private.id_hash('device', 'i:' || v_install)))
       or (v_hardware ~ '^[0-9a-f]{64}$' and private.is_blocked('device', private.id_hash('device', 'h:' || v_hardware))) then
      v_hit := 'device';
    end if;
  end if;
  if new.raw_user_meta_data ? 'device' then
    new.raw_user_meta_data := new.raw_user_meta_data - 'device';
  end if;
  if v_hit is not null then
    raise exception 'Voltrix can''t make an account with these details.' using errcode = 'P0001', detail = v_hit;
  end if;
  return new;
end;
$$;

revoke execute on function public.owner_check_new_user() from public, anon, authenticated, service_role;

create trigger owner_check_new_user before insert on auth.users
  for each row execute function public.owner_check_new_user();

-- Changing to a blocked email address or phone number is refused (never for an owner). Device hashes
-- sent later (updateUser) are taken out too.
create function public.owner_check_user_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data ? 'device' then
    new.raw_user_meta_data := new.raw_user_meta_data - 'device';
  end if;
  if private.is_owner(new.id) then
    return new;
  end if;
  if (new.email is distinct from old.email
      and private.is_blocked('email', private.id_hash('email', private.norm_email(new.email::text))))
     or (coalesce(new.email_change, '') <> '' and new.email_change is distinct from old.email_change
      and private.is_blocked('email', private.id_hash('email', private.norm_email(new.email_change::text)))) then
    raise exception 'That email address can''t be used on Voltrix.' using errcode = 'P0001', detail = 'email';
  end if;
  if (new.phone is not null and new.phone is distinct from old.phone
      and private.is_blocked('phone', private.id_hash('phone', private.norm_phone(new.phone::text))))
     or (coalesce(new.phone_change, '') <> '' and new.phone_change is distinct from old.phone_change
      and private.is_blocked('phone', private.id_hash('phone', private.norm_phone(new.phone_change::text)))) then
    raise exception 'That phone number can''t be used on Voltrix.' using errcode = 'P0001', detail = 'phone';
  end if;
  return new;
end;
$$;

revoke execute on function public.owner_check_user_change() from public, anon, authenticated, service_role;

create trigger owner_check_user_change
  before update of email, email_change, phone, phone_change, raw_user_meta_data on auth.users
  for each row execute function public.owner_check_user_change();

-- Requests to train (ask_trainer and training_request_check are unchanged; this trigger refuses the row
-- and ask_trainer's caller sees the sentence):
--   * nobody can ask a trainer the owner hid from the Trainers list (a suspended trainer already reads
--     as 'unavailable' through coach_access_of), with the sentence ask_trainer uses for 'unavailable';
--   * a request can't carry a blocked phone number.
create function public.training_requests_owner_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and exists (select 1 from private.trainer_flags f
                                   where f.trainer_id = new.trainer_id and f.hidden_at is not null) then
    raise exception 'This trainer isn''t taking requests on Voltrix.' using errcode = '22023';
  end if;
  if new.phone is null then
    return new;
  end if;
  if tg_op = 'UPDATE' then
    if new.phone is not distinct from old.phone then
      return new;
    end if;
  end if;
  if private.is_blocked('phone', private.id_hash('phone', private.norm_phone(new.phone))) then
    raise exception 'That phone number can''t be used on Voltrix. Leave it out, or use another number.'
      using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke execute on function public.training_requests_owner_check() from public, anon, authenticated;

-- Before sign-up: is this phone blocked? The app asks with its own two hashes only (never an email), so
-- nobody can use it to find out about anyone else. Answers 'ok' or 'blocked'.
create function public.signup_check(p_install text, p_hardware text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when (lower(p_install) ~ '^[0-9a-f]{64}$'
                    and private.is_blocked('device', private.id_hash('device', 'i:' || lower(p_install))))
                or (lower(p_hardware) ~ '^[0-9a-f]{64}$'
                    and private.is_blocked('device', private.id_hash('device', 'h:' || lower(p_hardware))))
              then 'blocked' else 'ok' end;
$$;

-- ============================================================================================
-- 6. What the apps ask: their status, the phone they're on, notices, announcements
-- ============================================================================================

-- The signed-in person's standing. Always answered (check_request lets it through), so a suspended app
-- can show why. status: 'active', 'suspended' (until a time, or permanent: until the owner lifts it),
-- 'device_blocked', 'email_blocked' or 'signed_out' (this session was ended).
create function public.my_account_status()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  b private.account_bans;
  v_contact text := (select c.appeal_contact from private.app_controls c where c.id);
  v_session uuid;
  v_why text;
begin
  if me is null then
    return jsonb_build_object('status', 'signed_out', 'contact', v_contact);
  end if;
  if not private.is_owner(me) then
    select * into b from private.account_bans x
     where x.person_id = me and x.lifted_at is null and (x.until is null or x.until > now());
    if b.id is not null then
      return jsonb_build_object('status', 'suspended', 'permanent', b.until is null,
                                'reason', b.reason, 'reason_code', b.reason_code, 'since', b.created_at,
                                'until', b.until, 'contact', v_contact);
    end if;
  end if;
  v_session := public.uuid_or_null(auth.jwt() ->> 'session_id');
  if v_session is not null and private.session_ended(v_session) then
    select e.why into v_why from private.ended_sessions e where e.session_id = v_session;
    return jsonb_build_object('status', case v_why when 'device' then 'device_blocked' when 'email' then 'email_blocked'
                                                   else 'signed_out' end, 'contact', v_contact);
  end if;
  return jsonb_build_object('status', 'active', 'owner', private.is_owner(me), 'contact', v_contact);
end;
$$;

-- Before and after sign-in: maintenance, the oldest build allowed for this app and phone system, and
-- the appeal contact. Nothing personal. p_build is the app's build number (null on the web).
create function public.service_status(p_app text default null, p_platform text default null, p_build integer default null)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
           'maintenance', c.maintenance,
           'message', c.maintenance_message,
           'back_by', c.maintenance_until,
           'min_build', m.min_build,
           'update_required', m.min_build > 0 and p_build is not null and p_build < m.min_build,
           'update_url', case p_app when 'coach' then c.update_url_coach when 'client' then c.update_url_client end,
           'contact', c.appeal_contact)
    from private.app_controls c
   cross join lateral (
     select case coalesce(p_app, '') || '_' || coalesce(p_platform, '')
              when 'coach_android' then c.min_coach_android
              when 'client_android' then c.min_client_android
              when 'coach_ios' then c.min_coach_ios
              when 'client_ios' then c.min_client_ios
              else 0 end as min_build) m
   where c.id;
$$;

-- The app checks in after sign-in and each time it opens: which app, which phone. When the phone or
-- the account's email address is blocked, this session is refused from now on and the answer is
-- 'blocked' (the app shows "This phone can't use Voltrix" and signs out). Owners are never blocked.
-- p_install and p_hardware are SHA-256 hex hashes made on the phone.
create function public.register_device(p_app text, p_platform text, p_install text, p_hardware text default null,
                                       p_model text default null, p_os text default null, p_build integer default null,
                                       p_app_version text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_session uuid := public.uuid_or_null(auth.jwt() ->> 'session_id');
  v_install text;
  v_hardware text;
  v_email text;
  v_hit text;
  v_report uuid;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_app not in ('coach', 'client') or p_platform not in ('android', 'ios', 'web')
     or lower(p_install) !~ '^[0-9a-f]{64}$' or (p_hardware is not null and lower(p_hardware) !~ '^[0-9a-f]{64}$') then
    raise exception 'This app sent something unexpected. Update the app and try again.' using errcode = '22023';
  end if;
  v_install := private.id_hash('device', 'i:' || lower(p_install));
  v_hardware := private.id_hash('device', 'h:' || lower(p_hardware));
  perform pg_advisory_xact_lock(hashtextextended('voltrix-owner-person:' || me::text, 0));

  insert into private.account_devices as d (person_id, app, platform, install_hash, hardware_hash, model, os_version, build,
                                            app_version, last_session_id)
  select me, p_app, p_platform, v_install, v_hardware, left(nullif(btrim(p_model), ''), 80), left(nullif(btrim(p_os), ''), 40),
         case when p_build between 0 and 1000000000 then p_build end, left(nullif(btrim(p_app_version), ''), 20), v_session
  -- Up to 50 phones and browsers per account; an account checking in from more is not recorded again.
  where (select count(*) from private.account_devices x where x.person_id = me) < 50
     or exists (select 1 from private.account_devices x where x.person_id = me and x.app = p_app and x.install_hash = v_install)
  on conflict (person_id, app, install_hash) do update
     set hardware_hash = coalesce(excluded.hardware_hash, d.hardware_hash),
         platform = excluded.platform,
         model = coalesce(excluded.model, d.model),
         os_version = coalesce(excluded.os_version, d.os_version),
         build = coalesce(excluded.build, d.build),
         app_version = coalesce(excluded.app_version, d.app_version),
         last_session_id = coalesce(excluded.last_session_id, d.last_session_id),
         last_seen_at = now();

  if private.is_owner(me) then
    return jsonb_build_object('status', 'ok');
  end if;
  if private.is_blocked('device', v_install) or private.is_blocked('device', v_hardware) then
    v_hit := 'device';
  else
    select u.email::text into v_email from auth.users u where u.id = me;
    if private.is_blocked('email', private.id_hash('email', private.norm_email(v_email))) then
      v_hit := 'email';
    end if;
  end if;
  if v_hit is null then
    return jsonb_build_object('status', 'ok');
  end if;

  if v_session is not null then
    insert into private.ended_sessions (session_id, person_id, why) values (v_session, me, v_hit)
    on conflict (session_id) do nothing;
    -- Its phone stops getting this account's notifications now (round 4).
    perform private.push_forget_session(v_session);
  end if;
  -- The owner hears about it in Reports, with one tap to suspend the account.
  v_report := private.queue_report('person', me, null, case v_hit when 'device' then 'blocked_device' else 'blocked_email' end,
                                   null);
  perform private.audit('blocked_sign_in', 'person', me, private.person_label(me), null,
                        jsonb_build_object('kind', v_hit, 'app', p_app, 'platform', p_platform, 'model', left(p_model, 80),
                                           'report_id', v_report));
  return jsonb_build_object('status', 'blocked', 'kind', v_hit);
end;
$$;

-- ============================================================================================
-- 7. Reports: one inbox for posts, comments and people
-- ============================================================================================

-- One row per thing reported (or removed without a report) and decision round. Reports already made
-- in post_reports and comment_reports keep working as before; their triggers add them here. No foreign
-- keys, so the record outlives the post, the story job and the account.
create table private.reports (
  id uuid primary key default gen_random_uuid(),
  target_kind text not null constraint reports_target_kind_check
    check (target_kind in ('post', 'comment', 'person', 'photo', 'profile')),
  target_id uuid not null,
  -- Whose post or comment, or the person reported.
  subject_id uuid,
  -- What it was when first reported (or removed): the post's kind, media and caption, the comment's
  -- words, the person's name and role, the profile text cleared.
  snapshot jsonb not null default '{}'::jsonb constraint reports_snapshot_check check (pg_column_size(snapshot) <= 16384),
  reasons text[] not null default '{}',
  report_count integer not null default 0,
  -- A report about a child, an intimate image shared without consent, a threat or self-harm: shown
  -- first, as the Community Rules promise ("we deal first with reports about children, intimate images
  -- and threats").
  urgent boolean not null default false,
  status text not null default 'open' constraint reports_status_check check (status in ('open', 'removed', 'banned', 'no_action')),
  first_at timestamptz not null default now(),
  last_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid,
  decision_note text constraint reports_decision_note_check check (decision_note is null or char_length(decision_note) <= 1000)
);

create unique index reports_one_open on private.reports (target_kind, target_id) where status = 'open';
create index reports_open_idx on private.reports (last_at desc) where status = 'open';
create index reports_decided_idx on private.reports (decided_at desc) where status <> 'open';
create index reports_subject_idx on private.reports (subject_id);
alter table private.reports enable row level security;
revoke all on private.reports from public, anon, authenticated;

-- Each person's report. reporter_id null: Voltrix itself (a sign-in on a blocked phone or email).
create table private.report_items (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references private.reports (id),
  reporter_id uuid,
  reason text not null constraint report_items_reason_check
    check (reason in ('spam', 'nudity', 'violence', 'hate', 'bullying', 'other', 'harassment', 'scam', 'impersonation',
                      'inappropriate', 'underage', 'blocked_device', 'blocked_email', 'child_safety', 'intimate_image',
                      'threat', 'false_claims', 'copyright', 'dangerous', 'self_harm')),
  note text constraint report_items_note_check check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create index report_items_report_idx on private.report_items (report_id);
create index report_items_reporter_idx on private.report_items (reporter_id, created_at desc);
alter table private.report_items enable row level security;
revoke all on private.report_items from public, anon, authenticated;

-- The reasons the Community Rules ask Voltrix to deal with first.
create function private.urgent_reason(p_reason text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(p_reason in ('child_safety', 'intimate_image', 'threat', 'self_harm'), false);
$$;

-- Adds a report to the open round for its target (or starts one), and tells the owner at once (the
-- Owner centre badge in an open app). Answers the report's id.
create function private.queue_report(p_kind text, p_target uuid, p_reporter uuid, p_reason text, p_note text)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_subject uuid;
  v_snapshot jsonb;
  v_id uuid;
  v_urgent boolean := private.urgent_reason(p_reason);
begin
  if p_kind = 'post' then
    select p.author_id,
           jsonb_build_object('kind', p.kind, 'media_type', p.media_type, 'media_path', p.media_path,
                              'caption', p.caption, 'created_at', p.created_at, 'expires_at', p.expires_at,
                              'author', coalesce(nullif(btrim(a.full_name), ''), a.business_name))
      into v_subject, v_snapshot
      from public.posts p left join public.profiles a on a.id = p.author_id
     where p.id = p_target;
  elsif p_kind = 'comment' then
    select c.author_id,
           jsonb_build_object('body', c.body, 'post_id', c.post_id, 'created_at', c.created_at,
                              'author', coalesce(nullif(btrim(a.full_name), ''), a.business_name))
      into v_subject, v_snapshot
      from public.post_comments c left join public.profiles a on a.id = c.author_id
     where c.id = p_target;
  else
    select a.id, jsonb_build_object('name', coalesce(nullif(btrim(a.full_name), ''), a.business_name), 'role', a.role,
                                    'business_name', a.business_name)
      into v_subject, v_snapshot
      from public.profiles a
     where a.id = p_target;
  end if;
  insert into private.reports as r (target_kind, target_id, subject_id, snapshot, reasons, report_count, urgent)
  values (p_kind, p_target, v_subject, coalesce(v_snapshot, '{}'::jsonb), array[p_reason], 1, v_urgent)
  on conflict (target_kind, target_id) where status = 'open' do update
     set report_count = r.report_count + 1,
         reasons = (select array_agg(distinct x order by x) from unnest(r.reasons || excluded.reasons) x),
         urgent = r.urgent or excluded.urgent,
         last_at = now()
  returning r.id into v_id;
  insert into private.report_items (report_id, reporter_id, reason, note) values (v_id, p_reporter, p_reason, p_note);
  -- Each owner account's open app updates its badge now (send_to_inbox never fails the report).
  perform public.send_to_inbox(o.id, 'owner', jsonb_build_object('report_id', v_id, 'kind', p_kind, 'urgent', v_urgent))
     from public.profiles o where o.is_admin;
  return v_id;
end;
$$;

-- After hide_reported_post() (trigger post_reports_hide, which runs first: AFTER triggers on one table
-- run in name order) has counted every report ever made: when the owner looked and decided "no action",
-- only reports made after that decision count, so the post shows again until three new ones arrive.
-- hide_reported_post() itself is not changed.
create function public.post_reports_owner_queue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kept timestamptz;
begin
  -- report_content() passes the reason the person chose (the Community Rules' list) and their note;
  -- post_reports itself only takes the six older reasons.
  perform private.queue_report('post', new.post_id, new.reporter_id,
                               coalesce(nullif(current_setting('voltrix.report_reason', true), ''), new.reason),
                               nullif(current_setting('voltrix.report_note', true), ''));
  select max(q.decided_at) into v_kept from private.reports q
   where q.target_kind = 'post' and q.target_id = new.post_id and q.status = 'no_action';
  -- Never when the owner removed it (its removal may still be waiting on Storage or a Try again).
  if v_kept is not null
     and (select count(*) from public.post_reports r where r.post_id = new.post_id and r.created_at > v_kept) < 3
     and not exists (select 1 from private.reports q2
                      where q2.target_kind = 'post' and q2.target_id = new.post_id and q2.status = 'removed') then
    update public.posts x set hidden = false where x.id = new.post_id and x.hidden;
  end if;
  return null;
end;
$$;

revoke execute on function public.post_reports_owner_queue() from public, anon, authenticated;

create trigger post_reports_owner_queue after insert on public.post_reports
  for each row execute function public.post_reports_owner_queue();

-- The same for comments, after hide_reported_comment() (trigger comment_reports_hide).
create function public.comment_reports_owner_queue()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_kept timestamptz;
begin
  -- report_content() passes the reason the person chose (the Community Rules' list) and their note;
  -- comment_reports itself only takes the six older reasons.
  perform private.queue_report('comment', new.comment_id, new.reporter_id,
                               coalesce(nullif(current_setting('voltrix.report_reason', true), ''), new.reason),
                               nullif(current_setting('voltrix.report_note', true), ''));
  select max(q.decided_at) into v_kept from private.reports q
   where q.target_kind = 'comment' and q.target_id = new.comment_id and q.status = 'no_action';
  -- Never when the owner removed it (its removal may still be waiting on a Try again).
  if v_kept is not null
     and (select count(*) from public.comment_reports r where r.comment_id = new.comment_id and r.created_at > v_kept) < 3
     and not exists (select 1 from private.reports q2
                      where q2.target_kind = 'comment' and q2.target_id = new.comment_id and q2.status = 'removed') then
    update public.post_comments x set hidden = false where x.id = new.comment_id and x.hidden;
  end if;
  return null;
end;
$$;

revoke execute on function public.comment_reports_owner_queue() from public, anon, authenticated;

create trigger comment_reports_owner_queue after insert on public.comment_reports
  for each row execute function public.comment_reports_owner_queue();

-- Reports made before this migration go into the inbox too, oldest first.
do $$
declare
  r record;
begin
  for r in select x.post_id, x.reporter_id, x.reason from public.post_reports x order by x.created_at loop
    perform private.queue_report('post', r.post_id, r.reporter_id, r.reason, null);
  end loop;
  for r in select x.comment_id, x.reporter_id, x.reason from public.comment_reports x order by x.created_at loop
    perform private.queue_report('comment', r.comment_id, r.reporter_id, r.reason, null);
  end loop;
end $$;

-- Report a person (from a chat, a trainer's profile, a comment). Private: the person isn't told who.
-- Ten reports a day at most; one open report per person and reporter (asking again changes nothing).
create function public.report_person(p_person uuid, p_reason text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_person is null or p_person = me then
    raise exception 'You can''t report yourself.' using errcode = '22023';
  end if;
  if coalesce(p_reason, '') not in ('child_safety', 'intimate_image', 'threat', 'harassment', 'false_claims', 'copyright',
                                    'dangerous', 'self_harm', 'impersonation', 'scam', 'underage', 'inappropriate', 'spam',
                                    'other') then
    raise exception 'Choose a reason.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles p where p.id = p_person) then
    raise exception 'That person isn''t on Voltrix any more.' using errcode = 'P0002';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('voltrix-report:' || me::text, 0));
  if exists (select 1 from private.report_items i join private.reports r on r.id = i.report_id
              where i.reporter_id = me and r.target_kind = 'person' and r.target_id = p_person and r.status = 'open') then
    return;
  end if;
  if (select count(*) from private.report_items i where i.reporter_id = me and i.created_at > now() - interval '1 day') >= 10 then
    raise exception 'You''ve sent a lot of reports today. Try again tomorrow.' using errcode = '22023';
  end if;
  perform private.queue_report('person', p_person, me, p_reason, v_note);
end;
$$;

-- Report a story, reel or comment with one of the Community Rules' reasons and an optional note (new
-- builds; older builds insert into post_reports or comment_reports, which still works). The report goes
-- into post_reports or comment_reports as before, under the nearest of their six reasons, so hiding
-- after several reports is unchanged; the inbox keeps the reason and note the person chose. Answers
-- reported: false when this person already reported it.
create function public.report_content(p_kind text, p_target uuid, p_reason text, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  v_note text := nullif(left(btrim(coalesce(p_note, '')), 500), '');
  v_old text;
  n integer;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  v_old := case p_reason
             when 'spam' then 'spam' when 'scam' then 'spam'
             when 'nudity' then 'nudity' when 'intimate_image' then 'nudity'
             when 'violence' then 'violence' when 'threat' then 'violence'
             when 'hate' then 'hate'
             when 'bullying' then 'bullying' when 'harassment' then 'bullying'
             when 'child_safety' then 'other' when 'false_claims' then 'other' when 'copyright' then 'other'
             when 'dangerous' then 'other' when 'self_harm' then 'other' when 'impersonation' then 'other'
             when 'underage' then 'other' when 'other' then 'other' end;
  if v_old is null then
    raise exception 'Choose a reason.' using errcode = '22023';
  end if;
  perform set_config('voltrix.report_reason', p_reason, true);
  perform set_config('voltrix.report_note', coalesce(v_note, ''), true);
  if p_kind = 'post' then
    if not public.can_report_post(p_target) then
      raise exception 'You can''t report that.' using errcode = '22023';
    end if;
    insert into public.post_reports (post_id, reporter_id, reason) values (p_target, me, v_old)
    on conflict (post_id, reporter_id) do nothing;
  elsif p_kind = 'comment' then
    if not public.can_report_comment(p_target) then
      raise exception 'You can''t report that.' using errcode = '22023';
    end if;
    insert into public.comment_reports (comment_id, reporter_id, reason) values (p_target, me, v_old)
    on conflict (comment_id, reporter_id) do nothing;
  else
    raise exception 'Choose what to report.' using errcode = '22023';
  end if;
  get diagnostics n = row_count;
  perform set_config('voltrix.report_reason', '', true);
  perform set_config('voltrix.report_note', '', true);
  return jsonb_build_object('reported', n > 0);
end;
$$;

-- ============================================================================================
-- 8. Messages from Voltrix to one person, and announcements to everyone
-- ============================================================================================

-- "We removed your reel", "Your account is active again", a warning. The person reads their own
-- through my_notices(); the open app hears 'notice' on its inbox channel.
create table private.owner_notices (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null constraint owner_notices_kind_check
    check (kind in ('content_removed', 'profile_changed', 'warning', 'ban_lifted', 'verified', 'unverified',
                    'trial_ended', 'free_access', 'listing_hidden', 'listing_restored', 'report_answered')),
  title text not null constraint owner_notices_title_check check (char_length(title) between 1 and 80),
  body text not null constraint owner_notices_body_check check (char_length(body) between 1 and 1000),
  ref jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  seen_at timestamptz
);

create index owner_notices_person_idx on private.owner_notices (person_id, created_at desc);
alter table private.owner_notices enable row level security;
revoke all on private.owner_notices from public, anon, authenticated;

create function private.send_notice(p_person uuid, p_kind text, p_title text, p_body text, p_ref jsonb)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  insert into private.owner_notices (person_id, kind, title, body, ref)
  values (p_person, p_kind, left(p_title, 80), left(p_body, 1000), coalesce(p_ref, '{}'::jsonb))
  returning id into v_id;
  perform public.send_to_inbox(p_person, 'notice', jsonb_build_object('id', v_id, 'kind', p_kind));
  return v_id;
end;
$$;

create function public.my_notices()
returns table (id uuid, kind text, title text, body text, ref jsonb, created_at timestamptz, seen_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select n.id, n.kind, n.title, n.body, n.ref, n.created_at, n.seen_at
    from private.owner_notices n
   where n.person_id = auth.uid()
     and n.created_at > now() - interval '180 days'
   order by n.created_at desc
   limit 50;
$$;

create function public.notices_seen(p_ids uuid[])
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  update private.owner_notices x set seen_at = now()
   where x.person_id = auth.uid() and x.id = any (p_ids[1:100]) and x.seen_at is null;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- A banner for every trainer (Voltrix Coach), every client (Voltrix) or both, between two times.
create table private.announcements (
  id uuid primary key default gen_random_uuid(),
  audience text not null constraint announcements_audience_check check (audience in ('coach', 'client', 'everyone')),
  title text not null constraint announcements_title_check check (char_length(title) between 1 and 60),
  body text not null constraint announcements_body_check check (char_length(body) between 1 and 280),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  stopped_at timestamptz,
  created_at timestamptz not null default now(),
  created_by uuid,
  updated_at timestamptz not null default now(),
  constraint announcements_times_check check (ends_at > starts_at and ends_at <= starts_at + interval '90 days')
);

create index announcements_live_idx on private.announcements (ends_at) where stopped_at is null;
alter table private.announcements enable row level security;
revoke all on private.announcements from public, anon, authenticated;

-- What this app shows now, newest first (the app shows the first and remembers on the phone which ones
-- the person closed).
create function public.current_announcements(p_app text)
returns table (id uuid, title text, body text, starts_at timestamptz, ends_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select a.id, a.title, a.body, a.starts_at, a.ends_at
    from private.announcements a
   where auth.uid() is not null
     and a.audience in (p_app, 'everyone')
     and a.stopped_at is null
     and a.starts_at <= now() and a.ends_at > now()
   order by a.starts_at desc
   limit 3;
$$;

-- ============================================================================================
-- 9. Trainers: hidden from the Trainers list, Verified; the directory and feeds honour bans
-- ============================================================================================

-- Five existing functions are re-created below (and nothing else existing is, but is_admin in section 2,
-- which has its own guard). Each must still be exactly what Release A left (20261011140000_test_fixes.sql
-- re-created list_trainers; the other four are as main left them, and round 4 changes none): if anything
-- changed one since, this stops here instead of quietly undoing that change. Then start from its current
-- body, add the owner condition, and put the new checksum (md5 of pg_proc.prosrc) here.
do $$
declare
  r record;
begin
  for r in select * from (values
      ('public.can_see_author(uuid)', '49d799d4d2d2aa6573d14d8b0e7380b7'),
      ('public.list_trainers()', '4e148f8f912479b29c41ad77b9fd1033'),
      ('public.trainer_distances(double precision,double precision)', 'b9303db4284b69c3db358bb152e3a39a'),
      ('public.coach_access_of(uuid)', 'b0c5f5c5ae014d9b39937eeb3c922fe2'),
      ('public.reels_by_ids(uuid[])', '8108210e71c4b488b6c39d0cb20b6b83')) v(fn, sum) loop
    if md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = to_regprocedure(r.fn))) is distinct from r.sum then
      raise exception 'Owner centre: % is not what this migration was written against. Start from its current body, add the owner condition, and update the checksum.', r.fn;
    end if;
  end loop;
end $$;

-- Owner-only facts about a trainer. Not on profiles, which the trainer can read in full.
create table private.trainer_flags (
  trainer_id uuid primary key references public.profiles (id) on delete cascade,
  hidden_at timestamptz,
  hidden_by uuid,
  hidden_reason text constraint trainer_flags_hidden_reason_check check (hidden_reason is null or char_length(hidden_reason) <= 500),
  -- Verified means Voltrix checked the trainer's ID and a current fitness qualification or
  -- registration (the Terms say exactly this; CPA s41). What was checked is kept.
  verified_at timestamptz,
  verified_by uuid,
  verified_checks text[] constraint trainer_flags_checks_check
    check (verified_checks is null or verified_checks <@ array['id', 'qualification', 'registration', 'insurance', 'first_aid']),
  verified_note text constraint trainer_flags_note_check check (verified_note is null or char_length(verified_note) <= 1000),
  -- The owner ended this trainer's free trial early (it was being misused, such as a second trial on a
  -- new account). The trainer can't start another one themselves (profiles_owner_trial_check).
  trial_ended_at timestamptz,
  -- Free access ends on this day (the trainer's own date), after the 30 days' notice the Terms promise.
  -- The nightly end-free-access job turns it off.
  free_access_ends_on date,
  free_access_end_reason text
    constraint trainer_flags_free_end_reason_check check (free_access_end_reason is null or char_length(free_access_end_reason) <= 500),
  updated_at timestamptz not null default now()
);
alter table private.trainer_flags enable row level security;
revoke all on private.trainer_flags from public, anon, authenticated;

create trigger training_requests_owner_check before insert or update of phone on public.training_requests
  for each row execute function public.training_requests_owner_check();

-- A trainer whose free trial the owner ended can't start another one: no request made by the trainer
-- may move trial_ends_at into the future again (a "start my free trial" function the trainer calls,
-- for one: Release A's start_my_trial()). The owner, the billing server (service role, no person) and the
-- SQL editor still can.
create function public.profiles_owner_trial_check()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.trial_ends_at is distinct from old.trial_ends_at and new.trial_ends_at > now()
     and auth.uid() = new.id
     and exists (select 1 from private.trainer_flags f where f.trainer_id = new.id and f.trial_ended_at is not null) then
    raise exception 'Your free trial has ended. Subscribe to carry on.' using errcode = '22023';
  end if;
  return new;
end;
$$;

revoke execute on function public.profiles_owner_trial_check() from public, anon, authenticated, service_role;

create trigger profiles_owner_trial_check before update of trial_ends_at on public.profiles
  for each row execute function public.profiles_owner_trial_check();

create function private.listed(p_trainer uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select not private.ban_active(p_trainer)
     and not exists (select 1 from private.trainer_flags f where f.trainer_id = p_trainer and f.hidden_at is not null);
$$;

-- Verified trainers that are not suspended, for the badge on the Trainers list, a trainer's profile,
-- stories and reels.
create function public.verified_trainers()
returns table (id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select f.trainer_id
    from private.trainer_flags f
   where auth.uid() is not null
     and f.verified_at is not null
     and not private.ban_active(f.trainer_id);
$$;

-- Which of these people (a trainer and their client, either way) is paused, so a chat can say messages
-- won't reach them for now. Only people the caller is linked to.
create function public.paused_people(p_ids uuid[])
returns table (id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select distinct x.id
    from unnest(p_ids[1:200]) x(id)
   where auth.uid() is not null
     and private.ban_active(x.id)
     and exists (select 1 from public.clients c
                  where (c.trainer_id = auth.uid() and c.user_id = x.id)
                     or (c.user_id = auth.uid() and c.trainer_id = x.id));
$$;

-- Re-created, same signature and body as 20261008110000_stories_and_reels.sql, plus: nothing by a
-- suspended account shows while the suspension lasts (feeds, comments, likers, shares, reports).
create or replace function public.can_see_author(p_author uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.user_blocks
     where (blocker_id = auth.uid() and blocked_id = p_author)
        or (blocker_id = p_author and blocked_id = auth.uid())
  )
  and not private.ban_active(p_author);
$$;

-- Re-created, same signature and body as 20261011140000_test_fixes.sql (Release A: a block either way
-- hides the trainer, unless the trainer still coaches the person), plus private.listed(): not suspended
-- and not hidden by the owner. list_trainers_v2() reads this, so it follows.
create or replace function public.list_trainers()
returns table (
  id uuid,
  full_name text,
  business_name text,
  avatar_url text,
  specialties text[],
  bio text,
  city text,
  years_experience int
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.full_name, p.business_name, p.avatar_url, p.specialties, p.bio, p.city, p.years_experience
    from public.profiles p
   where p.role = 'trainer'
     and p.business_name is not null
     and (
       p.free_access
       or p.is_admin
       or p.trial_ends_at > now()
       or (p.subscription_status in ('active', 'past_due', 'cancelled') and p.subscription_expires_at > now())
     )
     and (not exists (select 1 from public.user_blocks b
                       where (b.blocker_id = auth.uid() and b.blocked_id = p.id)
                          or (b.blocker_id = p.id and b.blocked_id = auth.uid()))
          or exists (select 1 from public.clients c
                      where c.user_id = auth.uid() and c.trainer_id = p.id and c.status <> 'archived'))
     and private.listed(p.id)
   order by p.full_name nulls last, p.business_name;
$$;

-- Re-created, same signature and body as 20261008160000_trainer_locations.sql, plus private.listed().
create or replace function public.trainer_distances(p_lat double precision, p_lng double precision)
returns table (id uuid, distance_km numeric)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_lat is null or p_lng is null or not (p_lat between -90 and 90) or not (p_lng between -180 and 180) then
    raise exception 'Invalid location' using errcode = '22023';
  end if;
  return query
    select d.id, round(d.km::numeric, 1)
      from (
        select p.id,
               -- Great-circle (haversine) distance on a 6371 km Earth.
               2 * 6371 * asin(least(1, sqrt(
                 power(sin(radians(p.latitude::double precision - p_lat) / 2), 2)
                 + cos(radians(p_lat)) * cos(radians(p.latitude::double precision))
                   * power(sin(radians(p.longitude::double precision - p_lng) / 2), 2)
               ))) as km
          from public.profiles p
         where p.role = 'trainer'
           and p.business_name is not null
           and p.latitude is not null
           and p.longitude is not null
           and (
             p.free_access
             or p.is_admin
             or p.trial_ends_at > now()
             or (p.subscription_status in ('active', 'past_due', 'cancelled') and p.subscription_expires_at > now())
           )
           and private.listed(p.id)
      ) d
     order by d.km;
end;
$$;

-- Re-created, same signature and body as 20261011120000_round3.sql, plus: a suspended trainer has no
-- Voltrix Coach while the suspension lasts. Everything round 3 built on it follows with no other change:
-- clients can't book them (self_booker, book_slot, open_slots) and see the "can't take bookings in the
-- app right now" sentence they see for a lapsed plan (booking_info 'lapsed'); nobody can ask them to
-- train (training_request_check 'unavailable'); their repeating sessions aren't extended
-- (extend_all_series), and resume when the suspension is lifted.
create or replace function public.coach_access_of(p_trainer uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
     where p.id = p_trainer
       and p.role = 'trainer'
       and (
         p.free_access
         or p.is_admin
         or p.trial_ends_at > now()
         or (p.subscription_status in ('active', 'past_due', 'cancelled') and p.subscription_expires_at > now())
       )
  )
  and not private.ban_active(p_trainer);
$$;

revoke execute on function public.coach_access_of(uuid) from public, anon, authenticated;

-- Re-created, same signature and body as 20261009154200_reels_calls_and_access_rules.sql, plus the
-- feed's rule: a reel opened by its id (a shared link, a reel sent in a chat) isn't shown when it is
-- hidden (reported or removed), its author is blocked either way or suspended, or the person reported it.
create or replace function public.reels_by_ids(p_ids uuid[])
returns table (id uuid, author_id uuid, author_name text, author_avatar text, media_path text, caption text,
               duration_seconds numeric, created_at timestamptz, like_count bigint, liked_by_me boolean, is_mine boolean,
               comment_count bigint)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, p.author_id, coalesce(a.full_name, a.business_name), a.avatar_url,
         p.media_path, p.caption, p.duration_seconds, p.created_at,
         k.like_count, k.liked_by_me, p.author_id = auth.uid(), k.comment_count
    from public.posts p
    join public.profiles a on a.id = p.author_id
    join public.post_counts(array[p.id]) k on k.post_id = p.id
   where auth.uid() is not null
     and p.kind = 'reel'
     and p.id = any (p_ids[1:100])
     and (p.author_id = auth.uid() or (
       not p.hidden
       and public.can_see_author(p.author_id)
       and not exists (select 1 from public.post_reports r where r.post_id = p.id and r.reporter_id = auth.uid())
     ));
$$;

-- Files kept for the police (child safety, serious crime): a private bucket with no policies, so only
-- the service role (the owner-actions Edge Function) can put files in or read them.
insert into storage.buckets (id, name, public, file_size_limit)
values ('moderation-hold', 'moderation-hold', false, 52428800)
on conflict (id) do nothing;

-- ============================================================================================
-- 10. Owner functions: who, numbers, everyone, one person
-- ============================================================================================

-- Is the caller the owner, and may they act now? The owner-actions Edge Function asks this with the
-- caller's own login before anything else. Anyone signed in may ask; it says nothing about others.
create function public.owner_whoami()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'user_id', auth.uid(),
    'owner', private.is_owner(auth.uid()),
    'mfa_required', c.owner_requires_mfa,
    'aal', coalesce(auth.jwt() ->> 'aal', 'aal1'),
    'ok', auth.uid() is not null and private.is_owner(auth.uid())
          and (not c.owner_requires_mfa or coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'))
    from private.app_controls c
   where c.id;
$$;

create function private.last_active(p_person uuid)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select greatest(
    (select u.last_sign_in_at from auth.users u where u.id = p_person),
    (select max(greatest(s.updated_at, s.refreshed_at at time zone 'UTC')) from auth.sessions s where s.user_id = p_person),
    (select max(d.last_seen_at) from private.account_devices d where d.person_id = p_person));
$$;

create function private.plan_of(p public.profiles)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p.role <> 'trainer' then null
    when p.is_admin then 'owner'
    when p.free_access then 'free'
    when p.subscription_status in ('active', 'past_due', 'cancelled') and p.subscription_expires_at > now() then 'paying'
    when p.trial_ends_at > now() then 'trial'
    when p.trial_ends_at is not null or p.subscription_expires_at is not null then 'lapsed'
    else 'none' end;
$$;

-- The numbers on Owner centre.
create function public.owner_numbers()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  answer jsonb;
begin
  perform private.assert_owner();
  with seen as (
    select u.id as person, u.last_sign_in_at as at from auth.users u
    union all
    select s.user_id, greatest(s.updated_at, s.refreshed_at at time zone 'UTC') from auth.sessions s
    union all
    select d.person_id, d.last_seen_at from private.account_devices d
  )
  select jsonb_build_object(
    'trainers', count(*) filter (where p.role = 'trainer'),
    'clients', count(*) filter (where p.role = 'client'),
    'client_records', (select count(*) from public.clients c where c.status <> 'archived'),
    'new_7d', count(*) filter (where p.created_at > now() - interval '7 days'),
    'new_30d', count(*) filter (where p.created_at > now() - interval '30 days'),
    'trial', count(*) filter (where private.plan_of(p) = 'trial'),
    'free', count(*) filter (where private.plan_of(p) = 'free'),
    'paying', count(*) filter (where private.plan_of(p) = 'paying'),
    'lapsed', count(*) filter (where private.plan_of(p) = 'lapsed'),
    'active_7d', (select count(distinct s.person) from seen s where s.at > now() - interval '7 days'),
    'active_30d', (select count(distinct s.person) from seen s where s.at > now() - interval '30 days'),
    'reels_7d', (select count(*) from public.posts x where x.kind = 'reel' and x.created_at > now() - interval '7 days'),
    'stories_live', (select count(*) from public.posts x where x.kind = 'story' and x.expires_at > now()),
    'comments_7d', (select count(*) from public.post_comments x where x.created_at > now() - interval '7 days'),
    'open_reports', (select count(*) from private.reports r where r.status = 'open'),
    'urgent_reports', (select count(*) from private.reports r where r.status = 'open' and r.urgent),
    'suspended', (select count(*) from private.account_bans b where b.lifted_at is null and (b.until is null or b.until > now())),
    'blocked', (select count(distinct b.group_id) from private.blocked_ids b
                 where b.lifted_at is null and (b.until is null or b.until > now())),
    'announcements_live', (select count(*) from private.announcements a
                            where a.stopped_at is null and a.starts_at <= now() and a.ends_at > now()),
    'maintenance', (select c.maintenance from private.app_controls c where c.id),
    'as_of', now())
    into answer
    from public.profiles p;
  return answer;
end;
$$;

-- Everyone on Voltrix, newest first, 50 at a time (pass the last row's joined_at and id for more).
-- p_filter: all, trainers, clients, suspended, reported, trial, free, paying, hidden, verified, new.
create function public.owner_people(p_search text default null, p_filter text default 'all', p_limit integer default 50,
                                    p_before_at timestamptz default null, p_before_id uuid default null)
returns table (id uuid, name text, business_name text, email text, role text, is_owner boolean, avatar_url text,
               joined_at timestamptz, last_active_at timestamptz, status text, suspended_until timestamptz,
               plan text, trial_ends_at timestamptz, hidden boolean, verified boolean, open_reports integer,
               link_count integer)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_term text := nullif(btrim(coalesce(p_search, '')), '');
  v_like text;
  v_id uuid := public.uuid_or_null(btrim(coalesce(p_search, '')));
begin
  perform private.assert_owner();
  if coalesce(p_filter, 'all') not in ('all', 'trainers', 'clients', 'suspended', 'reported', 'trial', 'free', 'paying',
                                       'hidden', 'verified', 'new') then
    raise exception 'Unknown filter' using errcode = '22023';
  end if;
  v_like := '%' || replace(replace(replace(coalesce(v_term, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%';
  return query
    select p.id, coalesce(nullif(btrim(p.full_name), ''), p.business_name), p.business_name, u.email::text, p.role,
           p.is_admin, p.avatar_url, p.created_at, private.last_active(p.id),
           case when b.id is null then 'active' else 'suspended' end,
           b.until, private.plan_of(p), p.trial_ends_at,
           coalesce(f.hidden_at is not null, false), coalesce(f.verified_at is not null, false),
           (select count(*)::integer from private.reports r where r.status = 'open' and r.subject_id = p.id),
           case when p.role = 'trainer'
                then (select count(*)::integer from public.clients c where c.trainer_id = p.id and c.status <> 'archived')
                else (select count(*)::integer from public.clients c where c.user_id = p.id and c.status <> 'archived') end
      from public.profiles p
      left join auth.users u on u.id = p.id
      left join private.account_bans b
        on b.person_id = p.id and b.lifted_at is null and (b.until is null or b.until > now())
      left join private.trainer_flags f on f.trainer_id = p.id
     where (v_term is null or p.id = v_id or p.full_name ilike v_like or p.business_name ilike v_like
            or u.email::text ilike v_like)
       and case coalesce(p_filter, 'all')
             when 'trainers' then p.role = 'trainer'
             when 'clients' then p.role = 'client'
             when 'suspended' then b.id is not null
             when 'reported' then exists (select 1 from private.reports r where r.status = 'open' and r.subject_id = p.id)
             when 'trial' then private.plan_of(p) = 'trial'
             when 'free' then private.plan_of(p) = 'free'
             when 'paying' then private.plan_of(p) = 'paying'
             when 'hidden' then f.hidden_at is not null
             when 'verified' then f.verified_at is not null
             when 'new' then p.created_at > now() - interval '7 days'
             else true end
       and (p_before_at is null or (p.created_at, p.id) < (p_before_at, coalesce(p_before_id, 'ffffffff-ffff-ffff-ffff-ffffffffffff'::uuid)))
     order by p.created_at desc, p.id desc
     limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

-- One person: account, standing, plan, trainer listing, devices (never the identifiers), public
-- content counts, reports, suspensions and notices. Nothing from chats, health, progress, food or a
-- trainer's client records.
create function public.owner_person(p_person uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.profiles;
  u auth.users;
  f private.trainer_flags;
  b private.account_bans;
begin
  perform private.assert_owner();
  select * into p from public.profiles x where x.id = p_person;
  if p.id is null then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;
  select * into u from auth.users x where x.id = p_person;
  select * into f from private.trainer_flags x where x.trainer_id = p_person;
  select * into b from private.account_bans x
   where x.person_id = p_person and x.lifted_at is null and (x.until is null or x.until > now());
  return jsonb_build_object(
    'id', p.id,
    'name', coalesce(nullif(btrim(p.full_name), ''), p.business_name),
    'full_name', p.full_name,
    'business_name', p.business_name,
    'email', u.email,
    'email_confirmed', u.email_confirmed_at is not null,
    'role', p.role,
    'is_owner', p.is_admin,
    'avatar_url', p.avatar_url,
    'joined_at', p.created_at,
    'last_active_at', private.last_active(p.id),
    'signed_in_sessions', (select count(*) from auth.sessions s where s.user_id = p.id and (s.not_after is null or s.not_after > now())),
    'status', case when b.id is null then 'active' else 'suspended' end,
    'ban', case when b.id is null then null else jsonb_build_object(
             'id', b.id, 'until', b.until, 'permanent', b.until is null, 'reason_code', b.reason_code, 'reason', b.reason,
             'note', b.note, 'serious', b.serious, 'since', b.created_at, 'auth_banned_at', b.auth_banned_at,
             'sessions_ended_at', b.sessions_ended_at,
             'finished', b.auth_banned_at is not null and b.sessions_ended_at is not null) end,
    'plan', private.plan_of(p),
    'trial_ends_at', p.trial_ends_at,
    'free_access', p.free_access,
    'subscription_status', p.subscription_status,
    'subscription_expires_at', p.subscription_expires_at,
    'trainer', case when p.role <> 'trainer' then null else jsonb_build_object(
                 'city', p.city, 'bio', p.bio, 'specialties', p.specialties, 'years_experience', p.years_experience,
                 'accepting_clients', p.accepting_clients,
                 'clients', (select count(*) from public.clients c where c.trainer_id = p.id and c.status <> 'archived'),
                 'hidden', f.hidden_at is not null, 'hidden_reason', f.hidden_reason,
                 'verified', f.verified_at is not null, 'verified_at', f.verified_at, 'verified_checks', f.verified_checks,
                 'verified_note', f.verified_note, 'trial_ended_by_owner', f.trial_ended_at is not null,
                 'free_access_ends_on', f.free_access_ends_on) end,
    -- How many trainers this client trains with, never who (POPIA s10: the owner doesn't need it).
    'trainer_count', (select count(*) from public.clients c where c.user_id = p.id and c.status <> 'archived'),
    -- Warnings sent with a date (the paying-trainer path): the latest one still running.
    'warning', (select jsonb_build_object('sent_at', n.created_at, 'notice_until', n.ref ->> 'notice_until')
                  from private.owner_notices n
                 where n.person_id = p.id and n.kind = 'warning' and (n.ref ->> 'notice_until') is not null
                 order by n.created_at desc limit 1),
    'devices', (select coalesce(jsonb_agg(jsonb_build_object(
                        'id', d.id, 'app', d.app, 'platform', d.platform, 'model', d.model, 'os_version', d.os_version,
                        'build', d.build, 'app_version', d.app_version, 'first_seen_at', d.first_seen_at,
                        'last_seen_at', d.last_seen_at,
                        'blocked', private.is_blocked('device', d.install_hash) or private.is_blocked('device', d.hardware_hash),
                        'shared_with', (select count(distinct o.person_id) from private.account_devices o
                                         where o.person_id <> d.person_id
                                           and (o.install_hash = d.install_hash or o.hardware_hash = d.hardware_hash)))
                        order by d.last_seen_at desc), '[]'::jsonb)
                  from private.account_devices d where d.person_id = p.id),
    'content', jsonb_build_object(
                 'reels', (select count(*) from public.posts x where x.author_id = p.id and x.kind = 'reel'),
                 'stories_live', (select count(*) from public.posts x where x.author_id = p.id and x.kind = 'story'
                                     and x.expires_at > now()),
                 'comments', (select count(*) from public.post_comments x where x.author_id = p.id)),
    'reports_against', (select coalesce(jsonb_agg(jsonb_build_object(
                                 'id', r.id, 'target_kind', r.target_kind, 'reasons', r.reasons, 'count', r.report_count,
                                 'status', r.status, 'last_at', r.last_at) order by r.last_at desc), '[]'::jsonb)
                          from (select * from private.reports r where r.subject_id = p.id
                                 order by r.last_at desc limit 20) r),
    'reports_made', (select count(*) from private.report_items i where i.reporter_id = p.id),
    'bans', (select coalesce(jsonb_agg(jsonb_build_object(
                      'id', x.id, 'since', x.created_at, 'until', x.until, 'reason_code', x.reason_code,
                      'reason', x.reason, 'lifted_at', x.lifted_at) order by x.created_at desc), '[]'::jsonb)
               from private.account_bans x where x.person_id = p.id),
    'blocks', (select coalesce(jsonb_agg(jsonb_build_object(
                        'id', k.id, 'kind', k.kind, 'hint', k.hint, 'until', k.until, 'created_at', k.created_at)
                        order by k.created_at desc), '[]'::jsonb)
                 from private.blocked_ids k
                where k.person_id = p.id and k.lifted_at is null and (k.until is null or k.until > now())),
    'notices', (select coalesce(jsonb_agg(jsonb_build_object(
                         'id', n.id, 'kind', n.kind, 'title', n.title, 'created_at', n.created_at, 'seen_at', n.seen_at)
                         order by n.created_at desc), '[]'::jsonb)
                  from (select * from private.owner_notices n where n.person_id = p.id
                         order by n.created_at desc limit 10) n));
end;
$$;

-- A person's public content, newest first, 30 at a time: p_kind 'reels', 'stories' (live ones) or
-- 'comments'. The owner can see what was posted publicly and remove it.
create function public.owner_person_content(p_person uuid, p_kind text, p_before timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  if p_kind in ('reels', 'stories') then
    return (select coalesce(jsonb_agg(jsonb_build_object(
                     'id', x.id, 'kind', x.kind, 'media_path', x.media_path, 'media_type', x.media_type,
                     'caption', x.caption, 'hidden', x.hidden, 'created_at', x.created_at, 'expires_at', x.expires_at)
                     order by x.created_at desc), '[]'::jsonb)
              from (select * from public.posts x
                     where x.author_id = p_person
                       and x.kind = case p_kind when 'reels' then 'reel' else 'story' end
                       and (p_kind = 'reels' or x.expires_at > now())
                       and (p_before is null or x.created_at < p_before)
                     order by x.created_at desc limit 30) x);
  elsif p_kind = 'comments' then
    return (select coalesce(jsonb_agg(jsonb_build_object(
                     'id', x.id, 'post_id', x.post_id, 'body', x.body, 'hidden', x.hidden, 'created_at', x.created_at)
                     order by x.created_at desc), '[]'::jsonb)
              from (select * from public.post_comments x
                     where x.author_id = p_person and (p_before is null or x.created_at < p_before)
                     order by x.created_at desc limit 30) x);
  end if;
  raise exception 'Unknown kind' using errcode = '22023';
end;
$$;

-- ============================================================================================
-- 11. Owner functions: suspend, lift, sign out, block
-- ============================================================================================

-- Suspends an account until p_until, or until the owner lifts it (p_until null), with the reason the
-- person will see. Optionally blocks the account's email address and phone number (p_block_email) and
-- every phone it used (p_block_devices), for as long. p_serious records that the owner judged it a
-- serious breach (for a paying trainer, the reason no notice was given first). From the moment this
-- commits the database refuses the account (check_request, access_blocked); the owner-actions Edge
-- Function then bans it in GoTrue and ends its sessions. Calling it again for someone already suspended
-- changes the length and reason. Answers the ban and the hours for GoTrue's ban_duration.
create function public.owner_ban(p_person uuid, p_until timestamptz, p_reason_code text, p_reason text,
                                 p_note text default null, p_block_devices boolean default true,
                                 p_block_email boolean default true, p_serious boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_who public.profiles;
  v_ban private.account_bans;
  v_email text;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
  v_note text := nullif(btrim(coalesce(p_note, '')), '');
  v_until timestamptz := p_until;
  v_label text;
  v_phone text;
  v_devices integer := 0;
  v_emails integer := 0;
  v_phones integer := 0;
  v_changed boolean := false;
  v_group uuid;
  v_told integer := 0;
  v_report uuid;
  d record;
begin
  if p_person is null then
    raise exception 'Choose who to suspend.' using errcode = '22023';
  end if;
  select * into v_who from public.profiles x where x.id = p_person;
  if v_who.id is null then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;
  if v_who.is_admin then
    raise exception 'An owner account can''t be suspended.' using errcode = '42501';
  end if;
  if not private.reason_ok(p_reason_code) then
    raise exception 'Choose a reason.' using errcode = '22023';
  end if;
  if v_reason is null then
    raise exception 'Write what they''ll see: a sentence or two about why.' using errcode = '22023';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'Keep what they''ll see under 500 characters.' using errcode = '22023';
  end if;
  if v_note is not null and char_length(v_note) > 2000 then
    raise exception 'Keep the private note under 2,000 characters.' using errcode = '22023';
  end if;
  if v_until is not null and v_until < now() + interval '1 hour' then
    raise exception 'Suspend for at least an hour, or for good.' using errcode = '22023';
  end if;
  if v_until > now() + interval '20 years' then
    v_until := null;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('voltrix-owner-person:' || p_person::text, 0));
  -- A timed suspension that already ran out is closed, so the new one can start.
  update private.account_bans x set lifted_at = x.until
   where x.person_id = p_person and x.lifted_at is null and x.until is not null and x.until <= now();
  select u.email::text, u.phone::text into v_email, v_phone from auth.users u where u.id = p_person;
  v_label := private.person_label(p_person);

  select * into v_ban from private.account_bans x where x.person_id = p_person and x.lifted_at is null for update;
  if v_ban.id is null then
    insert into private.account_bans (person_id, person_label, email_hash, until, reason_code, reason, note, serious,
                                      created_by)
    values (p_person, v_label, private.id_hash('email', private.norm_email(v_email)), v_until, p_reason_code, v_reason,
            v_note, coalesce(p_serious, false), me)
    returning * into v_ban;
  else
    update private.account_bans x
       set until = v_until, reason_code = p_reason_code, reason = v_reason, note = coalesce(v_note, x.note),
           serious = x.serious or coalesce(p_serious, false),
           -- The GoTrue ban must be set again for the new length.
           auth_banned_at = null
     where x.id = v_ban.id
    returning * into v_ban;
    v_changed := true;
    -- Blocks that came with this suspension last as long as it does.
    update private.blocked_ids k set until = v_until where k.ban_id = v_ban.id and k.lifted_at is null;
  end if;

  -- p_block_email blocks the account's sign-in details: its email address and, when it has one, its
  -- phone number.
  if coalesce(p_block_email, false) and v_email is not null then
    v_emails := private.add_block('email', private.id_hash('email', private.norm_email(v_email)),
                                  private.mask_email(v_email), p_person, v_ban.id, v_reason, v_until, me);
  end if;
  if coalesce(p_block_email, false) and private.norm_phone(v_phone) is not null then
    v_phones := private.add_block('phone', private.id_hash('phone', private.norm_phone(v_phone)),
                                  private.mask_phone(v_phone), p_person, v_ban.id, v_reason, v_until, me);
  end if;
  if coalesce(p_block_devices, false) then
    for d in select * from private.account_devices x where x.person_id = p_person loop
      -- A phone's two hashes are one block (one row in the Blocked list, unblocked together).
      select k.group_id into v_group from private.blocked_ids k
       where k.kind = 'device' and k.hash in (d.install_hash, d.hardware_hash) and k.ban_id = v_ban.id
         and k.lifted_at is null
       limit 1;
      v_group := coalesce(v_group, gen_random_uuid());
      v_devices := v_devices
        + private.add_block('device', d.install_hash,
                            concat_ws(' · ', d.model, initcap(d.platform), case d.app when 'coach' then 'Voltrix Coach' else 'Voltrix' end),
                            p_person, v_ban.id, v_reason, v_until, me, v_group)
        + private.add_block('device', d.hardware_hash,
                            concat_ws(' · ', d.model, initcap(d.platform), 'phone id'),
                            p_person, v_ban.id, v_reason, v_until, me, v_group);
      v_group := null;
    end loop;
  end if;

  -- Everything reported about them is settled by the suspension, and the people who reported it are told
  -- that action was taken.
  for v_report in
    update private.reports r
       set status = 'banned', decided_at = now(), decided_by = me, decision_note = left(v_reason, 1000)
     where r.status = 'open' and r.subject_id = p_person
    returning r.id
  loop
    v_told := v_told + private.tell_reporters(v_report, 'banned');
  end loop;

  perform private.audit(case when v_changed then 'ban_changed' else 'ban' end, 'person', p_person, v_label, v_reason,
                        jsonb_build_object('ban_id', v_ban.id, 'until', v_until, 'reason_code', p_reason_code,
                                           'note', v_note, 'serious', v_ban.serious, 'plan', private.plan_of(v_who),
                                           'blocked_email', v_emails, 'blocked_phone', v_phones,
                                           'blocked_devices', v_devices, 'reporters_told', v_told));
  perform public.send_to_inbox(p_person, 'account', jsonb_build_object('status', 'suspended'));
  return jsonb_build_object(
    'ban_id', v_ban.id, 'person_id', p_person, 'until', v_until, 'changed', v_changed,
    'hours', case when v_until is null then 876000 else ceil(extract(epoch from (v_until - now())) / 3600)::integer end,
    'blocked_email', v_emails, 'blocked_phone', v_phones, 'blocked_devices', v_devices);
end;
$$;

-- Lifts a suspension (and the blocks that came with it) straight away. Answers whether there was one;
-- the Edge Function then lifts the GoTrue ban either way.
create function public.owner_unban(p_person uuid, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_ban private.account_bans;
  v_active boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended('voltrix-owner-person:' || p_person::text, 0));
  select * into v_ban from private.account_bans x where x.person_id = p_person and x.lifted_at is null for update;
  if v_ban.id is null then
    return jsonb_build_object('person_id', p_person, 'was_suspended', false);
  end if;
  v_active := v_ban.until is null or v_ban.until > now();
  update private.account_bans x
     set lifted_at = now(), lifted_by = me, lift_note = nullif(left(btrim(coalesce(p_note, '')), 2000), '')
   where x.id = v_ban.id;
  update private.blocked_ids k set lifted_at = now(), lifted_by = me where k.ban_id = v_ban.id and k.lifted_at is null;
  if v_active and exists (select 1 from public.profiles x where x.id = p_person) then
    perform private.send_notice(p_person, 'ban_lifted', 'Your account is active again',
                                'You can use Voltrix Coach and Voltrix again. Thank you for your patience.',
                                jsonb_build_object('ban_id', v_ban.id));
  end if;
  perform private.audit('unban', 'person', p_person, coalesce(private.person_label(p_person), v_ban.person_label), p_note,
                        jsonb_build_object('ban_id', v_ban.id, 'was_active', v_active));
  perform public.send_to_inbox(p_person, 'account', jsonb_build_object('status', 'active'));
  return jsonb_build_object('person_id', p_person, 'ban_id', v_ban.id, 'was_suspended', v_active);
end;
$$;

-- For "Try again" after the GoTrue step didn't finish: the active ban and its hours, or none.
create function public.owner_ban_resync(p_person uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ban private.account_bans;
begin
  perform private.assert_owner();
  select * into v_ban from private.account_bans x
   where x.person_id = p_person and x.lifted_at is null and (x.until is null or x.until > now());
  if v_ban.id is null then
    return jsonb_build_object('person_id', p_person, 'active', false);
  end if;
  return jsonb_build_object('person_id', p_person, 'active', true, 'ban_id', v_ban.id,
    'hours', case when v_ban.until is null then 876000 else ceil(extract(epoch from (v_ban.until - now())) / 3600)::integer end);
end;
$$;

-- "Sign out everywhere" for someone who isn't suspended (a lost phone, a shared password). Records it;
-- the Edge Function ends the sessions.
create function public.owner_sign_out(p_person uuid, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  if not exists (select 1 from public.profiles x where x.id = p_person) then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;
  if private.is_owner(p_person) then
    raise exception 'An owner account can''t be signed out here.' using errcode = '42501';
  end if;
  perform private.audit('sign_out', 'person', p_person, private.person_label(p_person), p_reason, '{}'::jsonb);
  perform public.send_to_inbox(p_person, 'account', jsonb_build_object('status', 'signed_out'));
  return jsonb_build_object('person_id', p_person);
end;
$$;

-- Blocks an email address or phone number typed by the owner (no account needed). Answers the block,
-- its hint and the accounts that already use it (to suspend them too, if the owner wants).
create function public.owner_block(p_kind text, p_value text, p_reason text default null, p_until timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_norm text;
  v_hash text;
  v_hint text;
  v_id uuid;
begin
  if p_kind = 'email' then
    v_norm := private.norm_email(p_value);
    if v_norm is null then
      raise exception 'That doesn''t look like an email address.' using errcode = '22023';
    end if;
    v_hint := private.mask_email(p_value);
  elsif p_kind = 'phone' then
    v_norm := private.norm_phone(p_value);
    if v_norm is null then
      raise exception 'That doesn''t look like a phone number. Type it with + and the country code, like +27 82 123 4567.'
        using errcode = '22023';
    end if;
    v_hint := private.mask_phone(p_value);
  else
    raise exception 'Block an email address or a phone number.' using errcode = '22023';
  end if;
  if p_until is not null and p_until < now() + interval '1 hour' then
    raise exception 'Block for at least an hour, or for good.' using errcode = '22023';
  end if;
  v_hash := private.id_hash(p_kind, v_norm);
  if private.hash_is_owners(p_kind, v_hash) then
    raise exception 'That belongs to an owner account, so it can''t be blocked.' using errcode = '42501';
  end if;
  perform private.add_block(p_kind, v_hash, v_hint, null, null, nullif(btrim(coalesce(p_reason, '')), ''), p_until, me);
  select k.id into v_id from private.blocked_ids k
   where k.kind = p_kind and k.hash = v_hash and k.ban_id is null and k.lifted_at is null;
  perform private.audit('block_' || p_kind, 'block', v_id, v_hint, p_reason, jsonb_build_object('until', p_until));
  return jsonb_build_object(
    'id', v_id, 'hint', v_hint,
    'accounts', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'label', private.person_label(p.id))), '[]'::jsonb)
                   from public.profiles p join auth.users u on u.id = p.id
                  where (p_kind = 'email' and private.id_hash('email', private.norm_email(u.email::text)) = v_hash)
                     or (p_kind = 'phone' and u.phone is not null
                         and private.id_hash('phone', private.norm_phone(u.phone::text)) = v_hash)));
end;
$$;

-- Blocks one phone (or browser) from a person's device list, without suspending the account. The
-- session last used on it is refused from now on. Answers how many other accounts used it.
create function public.owner_block_device(p_device uuid, p_reason text default null, p_until timestamptz default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  d private.account_devices;
  v_hint text;
  v_count integer;
  v_group uuid;
begin
  select * into d from private.account_devices x where x.id = p_device;
  if d.id is null then
    raise exception 'That phone is no longer on the list.' using errcode = 'P0002';
  end if;
  if private.is_owner(d.person_id) or private.hash_is_owners('device', d.install_hash)
     or private.hash_is_owners('device', d.hardware_hash) then
    raise exception 'An owner uses that phone, so it can''t be blocked.' using errcode = '42501';
  end if;
  if p_until is not null and p_until < now() + interval '1 hour' then
    raise exception 'Block for at least an hour, or for good.' using errcode = '22023';
  end if;
  v_hint := concat_ws(' · ', d.model, initcap(d.platform), case d.app when 'coach' then 'Voltrix Coach' else 'Voltrix' end);
  select k.group_id into v_group from private.blocked_ids k
   where k.kind = 'device' and k.hash in (d.install_hash, d.hardware_hash) and k.ban_id is null and k.lifted_at is null
   limit 1;
  v_group := coalesce(v_group, gen_random_uuid());
  v_count := private.add_block('device', d.install_hash, v_hint, d.person_id, null, p_reason, p_until, me, v_group)
           + private.add_block('device', d.hardware_hash, concat_ws(' · ', d.model, initcap(d.platform), 'phone id'),
                               d.person_id, null, p_reason, p_until, me, v_group);
  if d.last_session_id is not null then
    insert into private.ended_sessions (session_id, person_id, why) values (d.last_session_id, d.person_id, 'device')
    on conflict (session_id) do nothing;
    -- The phone stops getting this account's notifications now, even with the app closed (round 4).
    perform private.push_forget_session(d.last_session_id);
  end if;
  perform private.audit('block_device', 'device', d.id, v_hint, p_reason,
                        jsonb_build_object('person_id', d.person_id, 'until', p_until, 'blocks', v_count));
  return jsonb_build_object('blocked', v_count,
    'other_accounts', (select count(distinct o.person_id) from private.account_devices o
                        where o.person_id <> d.person_id
                          and (o.install_hash = d.install_hash or o.hardware_hash = d.hardware_hash)));
end;
$$;

-- Unblocks one thing the owner blocked: every open row of its group (a phone's two hashes together).
-- Blocks from other sources on the same email, number or phone stay.
create function public.owner_unblock(p_block uuid, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  k private.blocked_ids;
  n integer;
begin
  select * into k from private.blocked_ids x where x.id = p_block;
  if k.id is null then
    return jsonb_build_object('id', p_block, 'was_blocked', false);
  end if;
  update private.blocked_ids x set lifted_at = now(), lifted_by = me
   where x.group_id = k.group_id and x.lifted_at is null;
  get diagnostics n = row_count;
  if n = 0 then
    return jsonb_build_object('id', p_block, 'was_blocked', false);
  end if;
  perform private.audit('unblock', 'block', k.id, k.hint, p_note,
                        jsonb_build_object('kind', k.kind, 'rows', n, 'ban_id', k.ban_id));
  return jsonb_build_object('id', k.id, 'was_blocked', true, 'rows', n);
end;
$$;

-- The blocked list, newest first. p_search: an email address or phone number typed by the owner,
-- compared by its hash (exact match after normalising).
create function public.owner_blocklist(p_kind text default null, p_search text default null)
returns table (id uuid, kind text, hint text, reason text, until timestamptz, active boolean, created_at timestamptz,
               person_id uuid, person_label text, ban_id uuid)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := private.id_hash('email', private.norm_email(p_search));
  v_phone text := private.id_hash('phone', private.norm_phone(p_search));
  v_searching boolean := nullif(btrim(coalesce(p_search, '')), '') is not null;
begin
  perform private.assert_owner();
  -- One row per thing blocked (a phone's two hashes are one group); the first row of the group speaks
  -- for it.
  return query
    select g.id, g.kind, g.hint, g.reason, g.until, g.active, g.created_at, g.person_id, g.person_label, g.ban_id
      from (
        select distinct on (k.group_id)
               k.id, k.kind, k.hint, k.reason, k.until, k.lifted_at is null and (k.until is null or k.until > now()) as active,
               k.created_at, k.person_id, coalesce(private.person_label(k.person_id), b.person_label) as person_label,
               k.ban_id, k.lifted_at
          from private.blocked_ids k
          left join private.account_bans b on b.id = k.ban_id
         where (p_kind is null or k.kind = p_kind)
           and k.tidied_at is null
           and (case when v_searching then k.hash in (v_email, v_phone)
                     else k.lifted_at is null or k.lifted_at > now() - interval '30 days' end)
         order by k.group_id, (k.hint like '%phone id'), k.created_at, k.id) g
     order by (g.lifted_at is null) desc, g.created_at desc
     limit 300;
end;
$$;

-- ============================================================================================
-- 12. Owner functions: reports, removing content, messages, trainers
-- ============================================================================================

-- The reports inbox: 'open' (urgent first, then the newest report) or 'done' (newest decision first).
create function public.owner_reports(p_status text default 'open', p_before timestamptz default null,
                                     p_limit integer default 50, p_subject uuid default null)
returns table (id uuid, target_kind text, target_id uuid, subject_id uuid, subject_name text, subject_status text,
               snapshot jsonb, reasons text[], report_count integer, status text, first_at timestamptz,
               last_at timestamptz, decided_at timestamptz, decision_note text, target_exists boolean,
               target_hidden boolean, urgent boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  return query
    select r.id, r.target_kind, r.target_id, r.subject_id,
           coalesce(nullif(btrim(s.full_name), ''), s.business_name, r.snapshot ->> 'author', r.snapshot ->> 'name'),
           case when s.id is null then 'gone' when private.ban_active(s.id) then 'suspended' else 'active' end,
           r.snapshot, r.reasons, r.report_count, r.status, r.first_at, r.last_at, r.decided_at, r.decision_note,
           case r.target_kind
             when 'post' then exists (select 1 from public.posts x where x.id = r.target_id)
             when 'comment' then exists (select 1 from public.post_comments x where x.id = r.target_id)
             else s.id is not null end,
           case r.target_kind
             when 'post' then coalesce((select x.hidden from public.posts x where x.id = r.target_id), false)
             when 'comment' then coalesce((select x.hidden from public.post_comments x where x.id = r.target_id), false)
             else false end,
           r.urgent
      from private.reports r
      left join public.profiles s on s.id = r.subject_id
     where case when p_status = 'open' then r.status = 'open' else r.status <> 'open' end
       -- One person's reports only ("Only Thandi" in the inbox), all of them, not just those in the first page.
       and (p_subject is null or r.subject_id = p_subject)
       and (p_before is null
            or (case when p_status = 'open' then r.last_at else r.decided_at end) < p_before)
     -- Open: urgent reports first (children, intimate images, threats, self-harm), then the newest.
     order by (p_status = 'open' and r.urgent) desc, case when p_status = 'open' then r.last_at else r.decided_at end desc
     limit least(greatest(coalesce(p_limit, 50), 1), 100);
end;
$$;

-- One report with each person's reason and note (who reported is shown to the owner, never to the
-- person reported).
create function public.owner_report(p_report uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r private.reports;
begin
  perform private.assert_owner();
  select * into r from private.reports x where x.id = p_report;
  if r.id is null then
    raise exception 'That report is no longer there.' using errcode = 'P0002';
  end if;
  return to_jsonb(r) || jsonb_build_object(
    'items', (select coalesce(jsonb_agg(jsonb_build_object(
                       'reason', i.reason, 'note', i.note, 'created_at', i.created_at, 'reporter_id', i.reporter_id,
                       'reporter', case when i.reporter_id is null then 'Voltrix'
                                        else coalesce(nullif(btrim(p.full_name), ''), p.business_name, 'Someone') end)
                       order by i.created_at desc), '[]'::jsonb)
                from private.report_items i left join public.profiles p on p.id = i.reporter_id
               where i.report_id = r.id),
    'subject_label', private.person_label(r.subject_id),
    -- Whether what was reported is still there, and hidden (as in the inbox's rows).
    'target_exists', case r.target_kind
                       when 'post' then exists (select 1 from public.posts x where x.id = r.target_id)
                       when 'comment' then exists (select 1 from public.post_comments x where x.id = r.target_id)
                       else exists (select 1 from public.profiles x where x.id = r.subject_id) end,
    'target_hidden', case r.target_kind
                       when 'post' then coalesce((select x.hidden from public.posts x where x.id = r.target_id), false)
                       when 'comment' then coalesce((select x.hidden from public.post_comments x where x.id = r.target_id), false)
                       else false end);
end;
$$;

-- "No action": the report round closes and a post or comment that reports hid shows again. Only
-- reports made after this count towards hiding it again.
create function public.owner_dismiss_report(p_report uuid, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  r private.reports;
begin
  update private.reports x
     set status = 'no_action', decided_at = now(), decided_by = me,
         decision_note = nullif(left(btrim(coalesce(p_note, '')), 1000), '')
   where x.id = p_report and x.status = 'open'
  returning * into r;
  if r.id is null then
    raise exception 'Someone already decided this one.' using errcode = 'P0002';
  end if;
  -- It shows again, unless the owner removed it in an earlier round (that removal may still be waiting).
  if r.target_kind = 'post' then
    update public.posts x set hidden = false
     where x.id = r.target_id and x.hidden
       and not exists (select 1 from private.reports q2
                        where q2.target_kind = r.target_kind and q2.target_id = r.target_id and q2.status = 'removed');
  elsif r.target_kind = 'comment' then
    update public.post_comments x set hidden = false
     where x.id = r.target_id and x.hidden
       and not exists (select 1 from private.reports q2
                        where q2.target_kind = r.target_kind and q2.target_id = r.target_id and q2.status = 'removed');
  end if;
  perform private.tell_reporters(r.id, 'no_action');
  perform private.audit('no_action', 'report', r.id, coalesce(r.snapshot ->> 'author', r.snapshot ->> 'name'), p_note,
                        jsonb_build_object('target_kind', r.target_kind, 'target_id', r.target_id));
  return jsonb_build_object('id', r.id, 'status', r.status);
end;
$$;

-- Tells each person who reported something in this round what happened, without saying anything about
-- the person reported beyond that ("We took action on the account you reported"). Answers how many
-- were told.
create function private.tell_reporters(p_report uuid, p_decision text)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  r private.reports;
  v_what text;
  v_words text;
  v_who uuid;
  n integer := 0;
begin
  select * into r from private.reports x where x.id = p_report;
  if r.id is null then
    return 0;
  end if;
  v_what := case r.target_kind when 'person' then 'account' when 'comment' then 'comment'
                               when 'post' then coalesce(r.snapshot ->> 'kind', 'post') else 'profile' end;
  v_words := case p_decision
    when 'removed' then 'We removed the ' || v_what || ' you reported. Thanks for helping keep Voltrix safe.'
    when 'banned' then 'We took action on the ' || v_what || ' you reported. Thanks for helping keep Voltrix safe.'
    else 'We looked at the ' || v_what || ' you reported. It doesn''t break the Community rules, so it stays up. '
         || 'You can block the person if you''d rather not see them.' end;
  for v_who in select distinct i.reporter_id from private.report_items i
                 where i.report_id = r.id and i.reporter_id is not null
                   and exists (select 1 from public.profiles p where p.id = i.reporter_id) loop
    perform private.send_notice(v_who, 'report_answered', 'About your report', v_words,
                                jsonb_build_object('report_id', r.id, 'decision', p_decision));
    n := n + 1;
  end loop;
  return n;
end;
$$;

-- Closes the open report round for a target with a decision (and tells the people who reported it), or
-- keeps a record of a removal nobody reported.
create function private.decide(p_kind text, p_target uuid, p_subject uuid, p_snapshot jsonb, p_status text, p_note text,
                               p_by uuid)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_id uuid;
begin
  update private.reports x
     set status = p_status, decided_at = now(), decided_by = p_by, decision_note = left(p_note, 1000)
   where x.status = 'open' and x.target_kind = p_kind and x.target_id = p_target
  returning x.id into v_id;
  if v_id is not null then
    perform private.tell_reporters(v_id, p_status);
  end if;
  if v_id is null then
    insert into private.reports (target_kind, target_id, subject_id, snapshot, report_count, status, decided_at, decided_by,
                                 decision_note)
    values (p_kind, p_target, p_subject, coalesce(p_snapshot, '{}'::jsonb), 0, p_status, now(), p_by, left(p_note, 1000))
    returning id into v_id;
  end if;
  return v_id;
end;
$$;

create function private.check_reason(p_code text, p_reason text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not private.reason_ok(p_code) then
    raise exception 'Choose a reason.' using errcode = '22023';
  end if;
  if v is null then
    raise exception 'Write what they''ll see: a sentence or two about why.' using errcode = '22023';
  end if;
  if char_length(v) > 500 then
    raise exception 'Keep what they''ll see under 500 characters.' using errcode = '22023';
  end if;
  return v;
end;
$$;

-- Removes a reel or story: hidden everywhere at once, a record kept (what it was, why), the author told
-- why. The owner-actions Edge Function then removes the file (or moves it to moderation-hold when
-- p_keep_copy, always for child_safety) and the row. Answers what the Edge Function needs.
create function public.owner_remove_post(p_post uuid, p_reason_code text, p_reason text, p_keep_copy boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  p public.posts;
  v_reason text := private.check_reason(p_reason_code, p_reason);
  v_record uuid;
begin
  select * into p from public.posts x where x.id = p_post for update;
  if p.id is null then
    raise exception 'That post is already gone.' using errcode = 'P0002';
  end if;
  if p.author_id <> me and private.is_owner(p.author_id) then
    raise exception 'That''s another owner''s post.' using errcode = '42501';
  end if;
  -- Asked again while the Edge Function's clean-up hadn't finished: nothing new is recorded or sent.
  if p.hidden and exists (select 1 from private.reports r where r.target_kind = 'post' and r.target_id = p.id
                            and r.status = 'removed') then
    return jsonb_build_object('post_id', p.id, 'kind', p.kind, 'media_path', p.media_path, 'author_id', p.author_id,
                              'keep_copy', exists (select 1 from private.owner_audit a where a.target_id = p.id
                                                     and a.action = 'remove_post' and (a.details ->> 'keep_copy')::boolean),
                              'again', true);
  end if;
  update public.posts x set hidden = true where x.id = p.id;
  v_record := private.decide('post', p.id, p.author_id,
                             jsonb_build_object('kind', p.kind, 'media_type', p.media_type, 'media_path', p.media_path,
                                                'caption', p.caption, 'created_at', p.created_at,
                                                'author', private.person_label(p.author_id)),
                             'removed', v_reason, me);
  if p.author_id <> me then
    perform private.send_notice(p.author_id, 'content_removed', 'We removed your ' || p.kind, v_reason,
                                jsonb_build_object('kind', p.kind, 'post_id', p.id, 'reason_code', p_reason_code));
  end if;
  perform private.audit('remove_post', 'post', p.id, private.person_label(p.author_id), v_reason,
                        jsonb_build_object('kind', p.kind, 'reason_code', p_reason_code, 'record_id', v_record,
                                           'keep_copy', coalesce(p_keep_copy, false) or p_reason_code = 'child_safety'));
  return jsonb_build_object('post_id', p.id, 'kind', p.kind, 'media_path', p.media_path, 'author_id', p.author_id,
                            'keep_copy', coalesce(p_keep_copy, false) or p_reason_code = 'child_safety', 'again', false);
end;
$$;

create function public.owner_remove_comment(p_comment uuid, p_reason_code text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  c public.post_comments;
  v_reason text := private.check_reason(p_reason_code, p_reason);
  v_record uuid;
begin
  select * into c from public.post_comments x where x.id = p_comment for update;
  if c.id is null then
    raise exception 'That comment is already gone.' using errcode = 'P0002';
  end if;
  if c.author_id <> me and private.is_owner(c.author_id) then
    raise exception 'That''s another owner''s comment.' using errcode = '42501';
  end if;
  if c.hidden and exists (select 1 from private.reports r where r.target_kind = 'comment' and r.target_id = c.id
                            and r.status = 'removed') then
    return jsonb_build_object('comment_id', c.id, 'author_id', c.author_id, 'again', true);
  end if;
  update public.post_comments x set hidden = true where x.id = c.id;
  v_record := private.decide('comment', c.id, c.author_id,
                             jsonb_build_object('body', c.body, 'post_id', c.post_id, 'created_at', c.created_at,
                                                'author', private.person_label(c.author_id)),
                             'removed', v_reason, me);
  if c.author_id <> me then
    perform private.send_notice(c.author_id, 'content_removed', 'We removed your comment', v_reason,
                                jsonb_build_object('kind', 'comment', 'comment_id', c.id, 'post_id', c.post_id,
                                                   'reason_code', p_reason_code));
  end if;
  perform private.audit('remove_comment', 'comment', c.id, private.person_label(c.author_id), v_reason,
                        jsonb_build_object('reason_code', p_reason_code, 'record_id', v_record));
  return jsonb_build_object('comment_id', c.id, 'author_id', c.author_id, 'again', false);
end;
$$;

-- Removes a profile photo: the profile stops pointing at it now; the Edge Function removes the files in
-- avatars/<person>/.
create function public.owner_remove_photo(p_person uuid, p_reason_code text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_reason text := private.check_reason(p_reason_code, p_reason);
  v_url text;
begin
  if p_person <> me and private.is_owner(p_person) then
    raise exception 'That''s another owner''s photo.' using errcode = '42501';
  end if;
  select x.avatar_url into v_url from public.profiles x where x.id = p_person for update;
  if v_url is null then
    -- Removed in the last day and the files not cleared yet: let the Edge Function finish.
    if exists (select 1 from private.reports r where r.target_kind = 'photo' and r.target_id = p_person
                 and r.status = 'removed' and r.decided_at > now() - interval '1 day') then
      return jsonb_build_object('person_id', p_person, 'folder', p_person::text, 'again', true);
    end if;
    raise exception 'There''s no profile photo to remove.' using errcode = 'P0002';
  end if;
  update public.profiles x set avatar_url = null where x.id = p_person;
  perform private.decide('photo', p_person, p_person, jsonb_build_object('avatar_url', v_url), 'removed', v_reason, me);
  if p_person <> me then
    perform private.send_notice(p_person, 'content_removed', 'We removed your profile photo', v_reason,
                                jsonb_build_object('kind', 'photo', 'reason_code', p_reason_code));
  end if;
  perform private.audit('remove_photo', 'person', p_person, private.person_label(p_person), v_reason,
                        jsonb_build_object('reason_code', p_reason_code));
  return jsonb_build_object('person_id', p_person, 'folder', p_person::text, 'again', false);
end;
$$;

-- Clears profile words that break the rules: 'bio', 'specialties', 'business_name' (the trainer then
-- chooses a new name in set-up) and 'full_name'. The old words are kept in the record.
create function public.owner_clear_profile_text(p_person uuid, p_fields text[], p_reason_code text, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_reason text := private.check_reason(p_reason_code, p_reason);
  p public.profiles;
begin
  if p_fields is null or cardinality(p_fields) = 0
     or not (p_fields <@ array['bio', 'specialties', 'business_name', 'full_name']) then
    raise exception 'Choose what to clear.' using errcode = '22023';
  end if;
  if p_person <> me and private.is_owner(p_person) then
    raise exception 'That''s another owner''s profile.' using errcode = '42501';
  end if;
  select * into p from public.profiles x where x.id = p_person for update;
  if p.id is null then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;
  update public.profiles x
     set bio = case when 'bio' = any (p_fields) then null else x.bio end,
         specialties = case when 'specialties' = any (p_fields) then '{}'::text[] else x.specialties end,
         business_name = case when 'business_name' = any (p_fields) then null else x.business_name end,
         full_name = case when 'full_name' = any (p_fields) then null else x.full_name end
   where x.id = p_person;
  perform private.decide('profile', p_person, p_person,
                         jsonb_build_object('fields', p_fields, 'bio', p.bio, 'specialties', p.specialties,
                                            'business_name', p.business_name, 'full_name', p.full_name),
                         'removed', v_reason, me);
  if p_person <> me then
    perform private.send_notice(p_person, 'profile_changed', 'We changed your profile', v_reason,
                                jsonb_build_object('fields', p_fields, 'reason_code', p_reason_code));
  end if;
  perform private.audit('clear_profile', 'person', p_person, private.person_label(p_person), v_reason,
                        jsonb_build_object('fields', p_fields, 'reason_code', p_reason_code));
  return jsonb_build_object('person_id', p_person, 'fields', p_fields);
end;
$$;

-- A message from Voltrix to one person (a warning before a suspension, for example).
create function public.owner_send_notice(p_person uuid, p_title text, p_body text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_id uuid;
begin
  perform private.assert_owner();
  if v_title is null or char_length(v_title) > 80 then
    raise exception 'Give the message a title of up to 80 characters.' using errcode = '22023';
  end if;
  if v_body is null or char_length(v_body) > 1000 then
    raise exception 'Write the message, up to 1,000 characters.' using errcode = '22023';
  end if;
  if not exists (select 1 from public.profiles x where x.id = p_person) then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;
  v_id := private.send_notice(p_person, 'warning', v_title, v_body, '{}'::jsonb);
  perform private.audit('message', 'person', p_person, private.person_label(p_person), v_body,
                        jsonb_build_object('title', v_title, 'notice_id', v_id));
  return jsonb_build_object('notice_id', v_id);
end;
$$;

-- "Send notice instead": a warning with a date, for a paying trainer whose breach isn't serious (CPA
-- reg 44(3)(k): reasonable notice before ending a paid service). The trainer reads "If this continues,
-- your account will be suspended from 25 October 2026." The owner can suspend from that day; Owner
-- centre shows the date on the person page.
create function public.owner_warn(p_person uuid, p_message text, p_notice_until date default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_words text := nullif(btrim(coalesce(p_message, '')), '');
  v_zone text;
  v_id uuid;
begin
  perform private.assert_owner();
  select x.time_zone into v_zone from public.profiles x where x.id = p_person;
  if not found then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;
  if private.is_owner(p_person) then
    raise exception 'An owner account can''t be warned.' using errcode = '42501';
  end if;
  if v_words is null or char_length(v_words) < 10 or char_length(v_words) > 600 then
    raise exception 'Write the warning in 10 to 600 characters.' using errcode = '22023';
  end if;
  if p_notice_until is not null
     and (p_notice_until <= (now() at time zone coalesce(v_zone, 'Africa/Johannesburg'))::date
          or p_notice_until > current_date + 365) then
    raise exception 'Pick a day after today, within a year.' using errcode = '22023';
  end if;
  v_id := private.send_notice(p_person, 'warning', 'A warning from Voltrix',
    v_words || case when p_notice_until is null then ''
                    else ' If this continues, your account will be suspended from '
                         || to_char(p_notice_until, 'FMDD FMMonth YYYY') || '.' end,
    case when p_notice_until is null then '{}'::jsonb else jsonb_build_object('notice_until', p_notice_until) end);
  perform private.audit('warn', 'person', p_person, private.person_label(p_person), v_words,
                        jsonb_build_object('notice_id', v_id, 'notice_until', p_notice_until));
  return jsonb_build_object('notice_id', v_id, 'notice_until', p_notice_until);
end;
$$;

create function private.assert_trainer(p_trainer uuid)
returns void
language plpgsql
stable
set search_path = ''
as $$
begin
  if not exists (select 1 from public.profiles x where x.id = p_trainer and x.role = 'trainer') then
    raise exception 'That isn''t a trainer account.' using errcode = '22023';
  end if;
end;
$$;

-- Hides a trainer from the Trainers list (and from being asked to train), or shows them again. The
-- trainer is told.
create function public.owner_set_hidden(p_trainer uuid, p_hidden boolean, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_reason text := nullif(left(btrim(coalesce(p_reason, '')), 500), '');
  v_was boolean;
begin
  perform private.assert_trainer(p_trainer);
  select f.hidden_at is not null into v_was from private.trainer_flags f where f.trainer_id = p_trainer;
  insert into private.trainer_flags as f (trainer_id, hidden_at, hidden_by, hidden_reason)
  values (p_trainer, case when p_hidden then now() end, case when p_hidden then me end, case when p_hidden then v_reason end)
  on conflict (trainer_id) do update
     set hidden_at = case when p_hidden then coalesce(f.hidden_at, now()) end,
         hidden_by = case when p_hidden then me end,
         hidden_reason = case when p_hidden then v_reason end,
         updated_at = now();
  if coalesce(v_was, false) is distinct from p_hidden then
    if p_hidden then
      perform private.send_notice(p_trainer, 'listing_hidden', 'You''re not in the Trainers list for now',
        coalesce(v_reason, 'Clients can''t find you in the Voltrix Trainers list for now. Your clients, sessions and chats carry on as normal.'),
        '{}'::jsonb);
    else
      perform private.send_notice(p_trainer, 'listing_restored', 'You''re back in the Trainers list',
        'Clients can find you in the Voltrix Trainers list again.', '{}'::jsonb);
    end if;
    perform private.audit(case when p_hidden then 'hide_trainer' else 'show_trainer' end, 'person', p_trainer,
                          private.person_label(p_trainer), v_reason, '{}'::jsonb);
  end if;
  return jsonb_build_object('trainer_id', p_trainer, 'hidden', p_hidden);
end;
$$;

-- Verified means Voltrix checked the trainer's ID and a current fitness qualification or registration
-- (the Terms say so). p_checks names what was checked and must include 'id' and 'qualification' or
-- 'registration'.
create function public.owner_set_verified(p_trainer uuid, p_verified boolean, p_checks text[] default null,
                                          p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_was boolean;
begin
  perform private.assert_trainer(p_trainer);
  if p_verified and (p_checks is null
                     or not (p_checks <@ array['id', 'qualification', 'registration', 'insurance', 'first_aid'])
                     or not ('id' = any (p_checks))
                     or not ('qualification' = any (p_checks) or 'registration' = any (p_checks))) then
    raise exception 'Verified needs their ID and a current qualification or registration, checked by you.'
      using errcode = '22023';
  end if;
  select f.verified_at is not null into v_was from private.trainer_flags f where f.trainer_id = p_trainer;
  insert into private.trainer_flags as f (trainer_id, verified_at, verified_by, verified_checks, verified_note)
  values (p_trainer, case when p_verified then now() end, case when p_verified then me end,
          case when p_verified then p_checks end, nullif(left(btrim(coalesce(p_note, '')), 1000), ''))
  on conflict (trainer_id) do update
     set verified_at = case when p_verified then now() end,
         verified_by = case when p_verified then me end,
         verified_checks = case when p_verified then p_checks end,
         verified_note = case when p_verified then excluded.verified_note else f.verified_note end,
         updated_at = now();
  if coalesce(v_was, false) is distinct from p_verified then
    if p_verified then
      perform private.send_notice(p_trainer, 'verified', 'Your profile is verified',
        'Voltrix checked your ID and qualification. Clients now see a Verified badge on your profile.', '{}'::jsonb);
    else
      perform private.send_notice(p_trainer, 'unverified', 'Your Verified badge was removed',
        'Your profile no longer shows the Verified badge. Reply to Voltrix if you''d like it checked again.', '{}'::jsonb);
    end if;
  end if;
  perform private.audit(case when p_verified then 'verify_trainer' else 'unverify_trainer' end, 'person', p_trainer,
                        private.person_label(p_trainer), p_note, jsonb_build_object('checks', p_checks));
  return jsonb_build_object('trainer_id', p_trainer, 'verified', p_verified);
end;
$$;

-- Ends a trainer's free trial now, when it is being misused (a second trial on a new account, for
-- one: the Terms promise 14 days otherwise), with the reason they'll read. They can't start another
-- trial themselves (profiles_owner_trial_check). Their app moves to Subscribe at its next check.
create function public.owner_end_trial(p_trainer uuid, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_reason text := nullif(left(btrim(coalesce(p_reason, '')), 500), '');
  v_ended integer;
begin
  perform private.assert_trainer(p_trainer);
  if private.is_owner(p_trainer) then
    raise exception 'Owner accounts always have Voltrix Coach.' using errcode = '22023';
  end if;
  if v_reason is null then
    raise exception 'Say why: they''ll read it (for example "This business already had a free trial").'
      using errcode = '22023';
  end if;
  update public.profiles x set trial_ends_at = now() where x.id = p_trainer and x.trial_ends_at > now();
  get diagnostics v_ended = row_count;
  if v_ended = 0 then
    raise exception 'They aren''t on a free trial.' using errcode = '22023';
  end if;
  insert into private.trainer_flags as f (trainer_id, trial_ended_at) values (p_trainer, now())
  on conflict (trainer_id) do update set trial_ended_at = now(), updated_at = now();
  perform private.send_notice(p_trainer, 'trial_ended', 'Your free trial has ended',
    v_reason || ' Subscribe to keep adding clients, workouts and sessions.', '{}'::jsonb);
  perform private.audit('end_trial', 'person', p_trainer, private.person_label(p_trainer), v_reason,
                        jsonb_build_object('by', me));
  return jsonb_build_object('trainer_id', p_trainer, 'trial_ends_at', now());
end;
$$;

-- Free access for a trainer, with the owner's reason in the activity log. admin_set_free_access() (old
-- builds' Trainers page) is left exactly as it is; the profiles_owner_audit trigger logs its changes too.
create function public.owner_set_free_access(p_trainer uuid, p_on boolean, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
begin
  perform private.assert_trainer(p_trainer);
  if private.is_owner(p_trainer) then
    raise exception 'Owner accounts always have Voltrix Coach.' using errcode = '22023';
  end if;
  if p_on is null then
    raise exception 'Choose on or off.' using errcode = '22023';
  end if;
  update public.profiles x set free_access = p_on where x.id = p_trainer and x.free_access is distinct from p_on;
  if found and nullif(btrim(coalesce(p_reason, '')), '') is not null then
    perform private.audit('free_access_reason', 'person', p_trainer, private.person_label(p_trainer),
                          left(btrim(p_reason), 2000), jsonb_build_object('on', p_on, 'by', me));
  end if;
  -- Turned on or off by hand: a planned end no longer applies.
  update private.trainer_flags f set free_access_ends_on = null, free_access_end_reason = null, updated_at = now()
   where f.trainer_id = p_trainer and f.free_access_ends_on is not null;
  return jsonb_build_object('trainer_id', p_trainer, 'free_access', p_on);
end;
$$;

-- Ends a trainer's free access on a day at least 30 days away, as the Terms promise, and tells them now
-- ("Your free access ends on 10 November 2026"). The nightly end-free-access job turns it off that day.
-- p_on null cancels a planned end. (To end it at once, when they broke the Terms or asked, the owner
-- turns it off with owner_set_free_access.)
create function public.owner_end_free_access(p_trainer uuid, p_on date, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_reason text := nullif(left(btrim(coalesce(p_reason, '')), 500), '');
  v_today date;
  v_had date;
begin
  perform private.assert_trainer(p_trainer);
  if private.is_owner(p_trainer) then
    raise exception 'Owner accounts always have Voltrix Coach.' using errcode = '22023';
  end if;
  select (now() at time zone coalesce(x.time_zone, 'Africa/Johannesburg'))::date into v_today
    from public.profiles x where x.id = p_trainer;
  select f.free_access_ends_on into v_had from private.trainer_flags f where f.trainer_id = p_trainer;
  if p_on is null then
    update private.trainer_flags f set free_access_ends_on = null, free_access_end_reason = null, updated_at = now()
     where f.trainer_id = p_trainer and f.free_access_ends_on is not null;
    if v_had is not null then
      perform private.send_notice(p_trainer, 'free_access', 'Your free access carries on',
        'Voltrix Coach stays free for you, with everything in it, until Voltrix tells you otherwise.', '{}'::jsonb);
      perform private.audit('free_access_end_cancelled', 'person', p_trainer, private.person_label(p_trainer), null,
                            jsonb_build_object('was', v_had));
    end if;
    return jsonb_build_object('trainer_id', p_trainer, 'free_access_ends_on', null);
  end if;
  if not exists (select 1 from public.profiles x where x.id = p_trainer and x.free_access) then
    raise exception 'They don''t have free access.' using errcode = '22023';
  end if;
  if p_on < v_today + 30 then
    raise exception 'Give at least 30 days'' notice, as the Terms promise. To end it now, turn free access off.'
      using errcode = '22023';
  end if;
  if p_on > v_today + 365 then
    raise exception 'Pick a day within a year.' using errcode = '22023';
  end if;
  insert into private.trainer_flags as f (trainer_id, free_access_ends_on, free_access_end_reason)
  values (p_trainer, p_on, v_reason)
  on conflict (trainer_id) do update
     set free_access_ends_on = p_on, free_access_end_reason = v_reason, updated_at = now();
  perform private.send_notice(p_trainer, 'free_access',
    'Your free access ends on ' || to_char(p_on, 'FMDD FMMonth YYYY'),
    coalesce(v_reason || ' ', '') || 'After that, subscribe to keep using Voltrix Coach. Your clients, sessions and '
      || 'records stay.',
    jsonb_build_object('ends_on', p_on));
  perform private.audit('free_access_end_planned', 'person', p_trainer, private.person_label(p_trainer), v_reason,
                        jsonb_build_object('ends_on', p_on, 'by', me));
  return jsonb_build_object('trainer_id', p_trainer, 'free_access_ends_on', p_on);
end;
$$;

-- Every night (Supabase Cron, 01:55): free access whose planned end has come (in the trainer's own time
-- zone) is turned off, and the trainer is told. The profiles_owner_audit trigger logs it.
create function private.end_due_free_access()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
  n integer := 0;
begin
  for r in select f.trainer_id from private.trainer_flags f join public.profiles p on p.id = f.trainer_id
            where f.free_access_ends_on is not null
              and f.free_access_ends_on <= (now() at time zone coalesce(p.time_zone, 'Africa/Johannesburg'))::date
  loop
    update private.trainer_flags f set free_access_ends_on = null, free_access_end_reason = null, updated_at = now()
     where f.trainer_id = r.trainer_id;
    update public.profiles p set free_access = false where p.id = r.trainer_id and p.free_access;
    if found then
      perform private.send_notice(r.trainer_id, 'free_access', 'Your free access has ended',
        'Subscribe to keep using Voltrix Coach. Your clients, sessions and records stay.', '{}'::jsonb);
      n := n + 1;
    end if;
  end loop;
  return n;
end;
$$;

-- ============================================================================================
-- 13. Owner functions: announcements, app status, the activity log, deleting an account
-- ============================================================================================

create function public.owner_announcements()
returns table (id uuid, audience text, title text, body text, starts_at timestamptz, ends_at timestamptz,
               stopped_at timestamptz, created_at timestamptz, state text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  return query
    select a.id, a.audience, a.title, a.body, a.starts_at, a.ends_at, a.stopped_at, a.created_at,
           case when a.stopped_at is not null or a.ends_at <= now() then 'ended'
                when a.starts_at > now() then 'scheduled' else 'live' end
      from private.announcements a
     where a.stopped_at is null and a.ends_at > now()
        or coalesce(a.stopped_at, a.ends_at) > now() - interval '60 days'
     order by (a.stopped_at is null and a.ends_at > now()) desc, a.starts_at desc
     limit 100;
end;
$$;

-- New (p_id null) or changed. Times are checked here: it ends after it starts, within 90 days, and
-- not in the past.
create function public.owner_save_announcement(p_id uuid, p_audience text, p_title text, p_body text,
                                               p_starts_at timestamptz, p_ends_at timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  v_title text := nullif(btrim(coalesce(p_title, '')), '');
  v_body text := nullif(btrim(coalesce(p_body, '')), '');
  v_starts timestamptz := greatest(coalesce(p_starts_at, now()), now());
  v_id uuid;
begin
  if coalesce(p_audience, '') not in ('coach', 'client', 'everyone') then
    raise exception 'Choose who sees it.' using errcode = '22023';
  end if;
  if v_title is null or char_length(v_title) > 60 then
    raise exception 'Give it a title of up to 60 characters.' using errcode = '22023';
  end if;
  if v_body is null or char_length(v_body) > 280 then
    raise exception 'Write the message, up to 280 characters.' using errcode = '22023';
  end if;
  if p_ends_at is null or p_ends_at <= v_starts then
    raise exception 'Choose when it stops showing, after it starts.' using errcode = '22023';
  end if;
  if p_ends_at > v_starts + interval '90 days' then
    raise exception 'Show it for 90 days at most.' using errcode = '22023';
  end if;
  if p_id is null then
    insert into private.announcements (audience, title, body, starts_at, ends_at, created_by)
    values (p_audience, v_title, v_body, v_starts, p_ends_at, me)
    returning id into v_id;
  else
    update private.announcements a
       set audience = p_audience, title = v_title, body = v_body,
           starts_at = case when a.starts_at <= now() then a.starts_at else v_starts end,
           ends_at = p_ends_at, updated_at = now()
     where a.id = p_id and a.stopped_at is null
    returning a.id into v_id;
    if v_id is null then
      raise exception 'That message has been stopped. Make a new one.' using errcode = 'P0002';
    end if;
  end if;
  perform private.audit(case when p_id is null then 'announce' else 'announce_changed' end, 'announcement', v_id, v_title,
                        v_body, jsonb_build_object('audience', p_audience, 'starts_at', v_starts, 'ends_at', p_ends_at));
  return jsonb_build_object('id', v_id);
end;
$$;

create function public.owner_stop_announcement(p_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_title text;
begin
  perform private.assert_owner();
  update private.announcements a set stopped_at = now(), updated_at = now()
   where a.id = p_id and a.stopped_at is null
  returning a.title into v_title;
  if v_title is not null then
    perform private.audit('announce_stopped', 'announcement', p_id, v_title, null, '{}'::jsonb);
  end if;
  return jsonb_build_object('id', p_id, 'stopped', v_title is not null);
end;
$$;

-- Everything on Controls, with what helps choose a minimum build: the newest build each app and phone
-- system checked in from, how many people used each build in the last 30 days, and how many people
-- used Voltrix in the last 7 days without checking in at all (builds from before this one, which a
-- minimum can't reach; only block_unknown_builds stops them).
create function public.owner_app_controls()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  return (select to_jsonb(c) - 'id' - 'strict_sessions'
                 || jsonb_build_object(
                      'latest_builds',
                      (select coalesce(jsonb_object_agg(x.k, x.b), '{}'::jsonb)
                         from (select d.app || '_' || d.platform as k, max(d.build) as b
                                 from private.account_devices d where d.build is not null and d.platform <> 'web'
                                group by 1) x),
                      'builds_30d',
                      (select coalesce(jsonb_object_agg(y.k, y.v), '{}'::jsonb)
                         from (select x.k, jsonb_object_agg(x.build::text, x.people) as v
                                 from (select d.app || '_' || d.platform as k, d.build, count(distinct d.person_id) as people
                                         from private.account_devices d
                                        where d.build is not null and d.platform <> 'web'
                                          and d.last_seen_at > now() - interval '30 days'
                                        group by 1, 2) x
                                group by x.k) y),
                      'unknown_build_people_7d',
                      (select count(distinct s.user_id) from auth.sessions s
                        where greatest(s.updated_at, s.refreshed_at at time zone 'UTC') > now() - interval '7 days'
                          and not exists (select 1 from private.account_devices d
                                           where d.person_id = s.user_id and d.platform <> 'web'
                                             and d.last_seen_at > now() - interval '7 days')),
                      'aal', coalesce(auth.jwt() ->> 'aal', 'aal1'))
            from private.app_controls c where c.id);
end;
$$;

-- Changes the keys given in p_changes and nothing else: maintenance, maintenance_message,
-- maintenance_until, min_coach_android, min_client_android, min_coach_ios, min_client_ios,
-- block_unknown_builds, owner_requires_mfa, appeal_contact, update_url_coach, update_url_client.
-- Each change goes into the activity log.
create function public.owner_set_app_controls(p_changes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := private.assert_owner();
  c private.app_controls;
  k text;
  v jsonb;
  v_old jsonb;
begin
  if jsonb_typeof(p_changes) is distinct from 'object' then
    raise exception 'Nothing to change.' using errcode = '22023';
  end if;
  select * into c from private.app_controls x where x.id for update;
  v_old := to_jsonb(c);
  for k, v in select * from jsonb_each(p_changes) loop
    begin
      case k
        when 'maintenance' then c.maintenance := (v #>> '{}')::boolean;
        when 'maintenance_message' then c.maintenance_message := nullif(btrim(coalesce(v #>> '{}', '')), '');
        when 'maintenance_until' then c.maintenance_until := (v #>> '{}')::timestamptz;
        when 'min_coach_android' then c.min_coach_android := coalesce((v #>> '{}')::integer, 0);
        when 'min_client_android' then c.min_client_android := coalesce((v #>> '{}')::integer, 0);
        when 'min_coach_ios' then c.min_coach_ios := coalesce((v #>> '{}')::integer, 0);
        when 'min_client_ios' then c.min_client_ios := coalesce((v #>> '{}')::integer, 0);
        when 'block_unknown_builds' then c.block_unknown_builds := (v #>> '{}')::boolean;
        when 'owner_requires_mfa' then c.owner_requires_mfa := (v #>> '{}')::boolean;
        when 'appeal_contact' then c.appeal_contact := nullif(lower(btrim(coalesce(v #>> '{}', ''))), '');
        when 'update_url_coach' then c.update_url_coach := nullif(btrim(coalesce(v #>> '{}', '')), '');
        when 'update_url_client' then c.update_url_client := nullif(btrim(coalesce(v #>> '{}', '')), '');
        else raise exception 'Unknown setting: %', k using errcode = '22023';
      end case;
    exception when invalid_text_representation or datetime_field_overflow or invalid_datetime_format
                   or numeric_value_out_of_range then
      raise exception 'Check the value for %.', k using errcode = '22023';
    end;
  end loop;
  if c.appeal_contact is not null and (char_length(c.appeal_contact) > 254
     or c.appeal_contact !~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$') then
    raise exception 'That doesn''t look like an email address.' using errcode = '22023';
  end if;
  if char_length(c.maintenance_message) > 280 then
    raise exception 'Keep the message under 280 characters.' using errcode = '22023';
  end if;
  if c.update_url_coach !~ '^https://[^[:space:]]{4,}$' or c.update_url_client !~ '^https://[^[:space:]]{4,}$'
     or char_length(c.update_url_coach) > 300 or char_length(c.update_url_client) > 300 then
    raise exception 'Use a link that starts with https://.' using errcode = '22023';
  end if;
  if least(c.min_coach_android, c.min_client_android, c.min_coach_ios, c.min_client_ios) < 0
     or greatest(c.min_coach_android, c.min_client_android, c.min_coach_ios, c.min_client_ios) > 1000000 then
    raise exception 'Use a build number between 0 and 1,000,000.' using errcode = '22023';
  end if;
  if c.owner_requires_mfa and not (v_old ->> 'owner_requires_mfa')::boolean
     and coalesce(auth.jwt() ->> 'aal', 'aal1') <> 'aal2' then
    raise exception 'Set up your authenticator app and sign in with it first, so you can''t lock yourself out.'
      using errcode = '22023';
  end if;
  update private.app_controls x
     set maintenance = c.maintenance, maintenance_message = c.maintenance_message,
         maintenance_until = case when c.maintenance then c.maintenance_until end,
         min_coach_android = c.min_coach_android, min_client_android = c.min_client_android,
         min_coach_ios = c.min_coach_ios, min_client_ios = c.min_client_ios,
         block_unknown_builds = c.block_unknown_builds, owner_requires_mfa = c.owner_requires_mfa,
         appeal_contact = c.appeal_contact, update_url_coach = c.update_url_coach,
         update_url_client = c.update_url_client, updated_at = now(), updated_by = me
   where x.id;
  perform private.audit('app_settings', 'settings', null, 'App status', null,
                        jsonb_build_object('before', (select jsonb_object_agg(e.key, e.value) from jsonb_each(v_old) e
                                                       where p_changes ? e.key),
                                           'after', p_changes));
  return public.owner_app_controls();
end;
$$;

-- The activity log, newest first, 50 at a time (pass the last id for more), for everyone or one
-- target.
create function public.owner_audit_list(p_before bigint default null, p_limit integer default 50, p_target uuid default null)
returns table (id bigint, at timestamptz, actor_kind text, actor_name text, action text, target_kind text, target_id uuid,
               target_label text, reason text, details jsonb)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.assert_owner();
  return query
    select a.id, a.at, a.actor_kind,
           case a.actor_kind when 'database' then 'Database' when 'system' then 'Voltrix'
                else coalesce(nullif(btrim(p.full_name), ''), p.business_name, 'Someone') end,
           a.action, a.target_kind, a.target_id, a.target_label, a.reason, a.details
      from private.owner_audit a
      left join public.profiles p on p.id = a.actor
     where (p_before is null or a.id < p_before)
       and (p_target is null or a.target_id = p_target)
     order by a.id desc
     limit least(greatest(coalesce(p_limit, 50), 1), 200);
end;
$$;

-- Walks the whole chain: every row's hash must follow from the row before. Answers ok, the number of
-- rows, the last hash (the "seal") and the first row that doesn't match.
create function public.owner_audit_verify()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  a private.owner_audit;
  v_prev text := 'voltrix-owner-audit-start';
  v_rows bigint := 0;
  v_bad bigint;
begin
  perform private.assert_owner();
  for a in select * from private.owner_audit x order by x.id loop
    v_rows := v_rows + 1;
    -- A tidied row can't be hashed again (its words are gone), but it must still link to the one before,
    -- be more than three years old and really be empty.
    if a.prev_hash <> v_prev
       or (a.tidied_at is null
           and a.row_hash <> private.audit_row_hash(a.prev_hash, a.id, a.at, a.actor, a.actor_kind, a.action, a.target_kind,
                                                    a.target_id, a.target_label, a.reason, a.details))
       or (a.tidied_at is not null
           and (a.at >= now() - interval '3 years' or a.target_label is not null or a.reason is not null
                or a.details <> '{}'::jsonb)) then
      v_bad := a.id;
      exit;
    end if;
    v_prev := a.row_hash;
  end loop;
  return jsonb_build_object('ok', v_bad is null, 'rows', v_rows, 'seal', left(v_prev, 12), 'first_bad_id', v_bad);
end;
$$;

-- Deleting an account on request (POPIA s24), or a closed account the owner wants gone. Records it and
-- answers what the Edge Function needs; the function removes the files and the account
-- (auth.admin.deleteUser). A suspension (and its blocks) outlives the account.
create function public.owner_delete_account(p_person uuid, p_reason text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  p public.profiles;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  perform private.assert_owner();
  select * into p from public.profiles x where x.id = p_person;
  if p.id is null then
    raise exception 'That account no longer exists.' using errcode = 'P0002';
  end if;
  if p.is_admin then
    raise exception 'An owner account can''t be deleted here.' using errcode = '42501';
  end if;
  if v_reason is null then
    raise exception 'Say why, for the activity log (for example "Asked by email on 12 October").' using errcode = '22023';
  end if;
  perform private.audit('delete_account', 'person', p_person, private.person_label(p_person), v_reason,
                        jsonb_build_object('role', p.role));
  return jsonb_build_object('person_id', p_person, 'role', p.role);
end;
$$;

-- Keeping records only as long as needed (POPIA s14). Every night (Supabase Cron, 01:50):
--   * a block that ended more than 30 days ago loses its hash, hint, reason and person;
--   * a suspension that ended more than 3 years ago loses its name, email hash, reason and notes;
--   * a report decided more than a year ago loses its copy of the content and its notes, and each
--     person's note on it;
--   * a session ended more than 30 days ago loses whose it was;
--   * a message from Voltrix older than a year loses its words;
--   * activity older than 3 years loses its name, reason and details (its hashes stay, so the log
--     still verifies).
-- The rows stay as de-identified counts (POPIA s14(4) allows de-identifying instead of destroying).
-- A suspension with no end, never lifted, is kept as it is: it is still in force.
create function private.tidy_owner_records()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  a integer;
  b integer;
  c integer;
  d integer;
  e integer;
  f integer;
  g integer;
begin
  update private.blocked_ids k
     set hash = null, hint = 'Ended', reason = null, person_id = null, tidied_at = now()
   where k.tidied_at is null
     and coalesce(k.lifted_at, k.until) < now() - interval '30 days';
  get diagnostics a = row_count;
  update private.account_bans x
     set person_label = null, email_hash = null, reason = 'Ended', note = null, lift_note = null, tidied_at = now()
   where x.tidied_at is null
     and coalesce(x.lifted_at, x.until) < now() - interval '3 years';
  get diagnostics b = row_count;
  update private.reports r set snapshot = '{}'::jsonb, decision_note = null
   where r.status <> 'open' and r.decided_at < now() - interval '1 year'
     and (r.snapshot <> '{}'::jsonb or r.decision_note is not null);
  get diagnostics c = row_count;
  update private.report_items i set note = null
   where i.note is not null and i.created_at < now() - interval '1 year'
     and exists (select 1 from private.reports r where r.id = i.report_id and r.status <> 'open');
  get diagnostics d = row_count;
  update private.ended_sessions s set person_id = null
   where s.person_id is not null and s.ended_at < now() - interval '30 days';
  get diagnostics e = row_count;
  update private.owner_notices n set title = 'Message', body = 'This message was removed after a year.', ref = '{}'::jsonb
   where n.created_at < now() - interval '1 year' and n.body <> 'This message was removed after a year.';
  get diagnostics f = row_count;
  perform set_config('voltrix.tidy', 'on', true);
  update private.owner_audit x set target_label = null, reason = null, details = '{}'::jsonb, tidied_at = now()
   where x.tidied_at is null and x.at < now() - interval '3 years';
  get diagnostics g = row_count;
  perform set_config('voltrix.tidy', 'off', true);
  if a + b + c + d + e + f + g > 0 then
    perform private.audit_as(null, 'database', 'tidy', 'settings', null, 'Records tidied', null,
                             jsonb_build_object('blocks', a, 'suspensions', b, 'reports', c, 'report_notes', d,
                                                'sessions', e, 'messages', f, 'activity', g));
  end if;
  return jsonb_build_object('blocks', a, 'suspensions', b, 'reports', c, 'report_notes', d, 'sessions', e,
                            'messages', f, 'activity', g);
end;
$$;

do $$
begin
  if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then
    perform cron.schedule('tidy-owner-records', '50 1 * * *', 'select private.tidy_owner_records()');
    perform cron.schedule('end-free-access', '55 1 * * *', 'select private.end_due_free_access()');
  end if;
end $$;

-- ============================================================================================
-- 14. For the Edge Functions only (service role)
-- ============================================================================================

-- Ends every session of an account (or one session): GoTrue won't renew them, and check_request refuses
-- their logins at once. Never an owner's.
create function public.owner_end_sessions(p_person uuid, p_session uuid default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if private.is_owner(p_person) then
    raise exception 'An owner account''s sessions can''t be ended here.' using errcode = '42501';
  end if;
  update auth.sessions s set not_after = now()
   where s.user_id = p_person and (p_session is null or s.id = p_session) and (s.not_after is null or s.not_after > now());
  get diagnostics n = row_count;
  update private.account_bans b set sessions_ended_at = now() where b.person_id = p_person and b.lifted_at is null;
  return n;
end;
$$;

-- The Edge Function reports a GoTrue step done: 'auth_banned', 'auth_lifted' or 'sessions_ended'.
create function public.owner_ban_synced(p_ban uuid, p_step text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update private.account_bans b
     set auth_banned_at = case when p_step = 'auth_banned' then now() else b.auth_banned_at end,
         auth_lifted_at = case when p_step = 'auth_lifted' then now() else b.auth_lifted_at end,
         sessions_ended_at = case when p_step = 'sessions_ended' then now() else b.sessions_ended_at end
   where b.id = p_ban;
end;
$$;

-- An Edge Function step for the activity log, on the owner's behalf (p_actor must be an owner).
create function public.owner_log(p_actor uuid, p_action text, p_target_kind text, p_target_id uuid, p_reason text,
                                 p_details jsonb)
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not private.is_owner(p_actor) then
    raise exception 'Only for the Voltrix owner' using errcode = '42501';
  end if;
  return private.audit_as(p_actor, 'system', p_action, p_target_kind, p_target_id,
                          case when p_target_kind = 'person' then private.person_label(p_target_id) end, p_reason, p_details);
end;
$$;

-- Chat photos that go with an account when it is deleted (paths in the private chat bucket): the ones
-- the person sent, and for a trainer every photo in their clients' chats (those chats go too). Only
-- the paths, for removing the files; nobody reads the photos.
create function public.owner_chat_files_of(p_person uuid)
returns table (media_path text)
language sql
stable
security definer
set search_path = ''
as $$
  select m.media_path from public.messages m
   where m.media_path is not null
     and (m.sender_id = p_person or m.chat_id in (select c.id from public.clients c where c.trainer_id = p_person))
   limit 10000;
$$;

-- Stories that someone reported and the owner hasn't decided on yet (up to 30 days): the hourly story
-- job leaves them for the owner to see.
create function public.reported_story_ids()
returns table (id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select r.target_id from private.reports r
   where r.status = 'open' and r.target_kind = 'post' and r.snapshot ->> 'kind' = 'story'
     and r.first_at > now() - interval '30 days';
$$;

-- ============================================================================================
-- 15. Who may run what
-- ============================================================================================

-- Live grants every new function in public to anon, authenticated and service_role by default, so each
-- one is narrowed here.
revoke execute on all functions in schema private from public;

revoke execute on function
  public.check_request(), public.access_blocked(), public.signup_check(text, text), public.my_account_status(),
  public.service_status(text, text, integer),
  public.register_device(text, text, text, text, text, text, integer, text), public.report_person(uuid, text, text),
  public.report_content(text, uuid, text, text),
  public.my_notices(), public.notices_seen(uuid[]), public.current_announcements(text), public.verified_trainers(),
  public.paused_people(uuid[]), public.owner_whoami(), public.owner_numbers(),
  public.owner_people(text, text, integer, timestamptz, uuid), public.owner_person(uuid),
  public.owner_person_content(uuid, text, timestamptz),
  public.owner_ban(uuid, timestamptz, text, text, text, boolean, boolean, boolean), public.owner_unban(uuid, text),
  public.owner_ban_resync(uuid), public.owner_sign_out(uuid, text), public.owner_block(text, text, text, timestamptz),
  public.owner_block_device(uuid, text, timestamptz), public.owner_unblock(uuid, text),
  public.owner_blocklist(text, text), public.owner_reports(text, timestamptz, integer, uuid), public.owner_report(uuid),
  public.owner_dismiss_report(uuid, text), public.owner_remove_post(uuid, text, text, boolean),
  public.owner_remove_comment(uuid, text, text), public.owner_remove_photo(uuid, text, text),
  public.owner_clear_profile_text(uuid, text[], text, text), public.owner_send_notice(uuid, text, text),
  public.owner_warn(uuid, text, date), public.owner_set_free_access(uuid, boolean, text),
  public.owner_end_free_access(uuid, date, text),
  public.owner_set_hidden(uuid, boolean, text), public.owner_set_verified(uuid, boolean, text[], text),
  public.owner_end_trial(uuid, text), public.owner_announcements(),
  public.owner_save_announcement(uuid, text, text, text, timestamptz, timestamptz), public.owner_stop_announcement(uuid),
  public.owner_app_controls(), public.owner_set_app_controls(jsonb),
  public.owner_audit_list(bigint, integer, uuid), public.owner_audit_verify(), public.owner_delete_account(uuid, text),
  public.owner_end_sessions(uuid, uuid), public.owner_ban_synced(uuid, text),
  public.owner_log(uuid, text, text, uuid, text, jsonb), public.owner_chat_files_of(uuid), public.reported_story_ids()
from public, anon, authenticated, service_role;

-- PostgREST calls the pre-request as whichever role the request has.
grant execute on function public.check_request() to anon, authenticated, service_role;
-- Before sign-in.
grant execute on function public.service_status(text, text, integer), public.signup_check(text, text) to anon, authenticated;
-- Signed-in people. The owner functions check is_admin themselves (private.assert_owner).
grant execute on function
  public.access_blocked(), public.my_account_status(),
  public.register_device(text, text, text, text, text, text, integer, text), public.report_person(uuid, text, text),
  public.report_content(text, uuid, text, text),
  public.my_notices(), public.notices_seen(uuid[]), public.current_announcements(text), public.verified_trainers(),
  public.paused_people(uuid[]), public.owner_whoami(), public.owner_numbers(),
  public.owner_people(text, text, integer, timestamptz, uuid), public.owner_person(uuid),
  public.owner_person_content(uuid, text, timestamptz),
  public.owner_ban(uuid, timestamptz, text, text, text, boolean, boolean, boolean), public.owner_unban(uuid, text),
  public.owner_ban_resync(uuid), public.owner_sign_out(uuid, text), public.owner_block(text, text, text, timestamptz),
  public.owner_block_device(uuid, text, timestamptz), public.owner_unblock(uuid, text),
  public.owner_blocklist(text, text), public.owner_reports(text, timestamptz, integer, uuid), public.owner_report(uuid),
  public.owner_dismiss_report(uuid, text), public.owner_remove_post(uuid, text, text, boolean),
  public.owner_remove_comment(uuid, text, text), public.owner_remove_photo(uuid, text, text),
  public.owner_clear_profile_text(uuid, text[], text, text), public.owner_send_notice(uuid, text, text),
  public.owner_warn(uuid, text, date), public.owner_set_free_access(uuid, boolean, text),
  public.owner_end_free_access(uuid, date, text),
  public.owner_set_hidden(uuid, boolean, text), public.owner_set_verified(uuid, boolean, text[], text),
  public.owner_end_trial(uuid, text), public.owner_announcements(),
  public.owner_save_announcement(uuid, text, text, text, timestamptz, timestamptz), public.owner_stop_announcement(uuid),
  public.owner_app_controls(), public.owner_set_app_controls(jsonb),
  public.owner_audit_list(bigint, integer, uuid), public.owner_audit_verify(), public.owner_delete_account(uuid, text)
to authenticated;
-- The owner-actions and clean-expired-stories Edge Functions.
grant execute on function
  public.owner_end_sessions(uuid, uuid), public.owner_ban_synced(uuid, text),
  public.owner_log(uuid, text, text, uuid, text, jsonb), public.owner_chat_files_of(uuid), public.reported_story_ids()
to service_role;

-- The re-created functions keep the grants they had (create or replace keeps them).

-- The trigger functions are never called directly.
revoke execute on function
  public.profiles_guard_owner(), public.profiles_owner_audit(), public.profiles_owner_trial_check(),
  public.owner_guard_auth_user(),
  public.owner_check_new_user(), public.owner_check_user_change(), public.training_requests_owner_check(),
  public.post_reports_owner_queue(), public.comment_reports_owner_queue()
from public, anon, authenticated, service_role;
