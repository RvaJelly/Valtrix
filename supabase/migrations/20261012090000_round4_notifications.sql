-- Round 4: phone notifications when the app is closed (Ryan, 2026-10-11).
--
--   * Each phone that allows notifications registers its Firebase address (push_devices), one row
--     per app on the phone, so a trainer with two phones, or with both apps on one phone, gets each
--     notification once per app it belongs to. Signing out removes the phone's row; a phone that
--     Firebase says is gone (UNREGISTERED) is removed when that comes back.
--   * What each person wants, per app (notification_settings): four switches (Messages, Calls,
--     Bookings, Updates), whether message text shows, and quiet hours. No row means the defaults.
--   * Triggers on what already happens (messages, calls, news from tell(), sessions the trainer
--     changes, packs, invites, check-ins, check-in replies, plan changes) put one row per phone in
--     private.push_outbox. Nothing is put there for a person with no phone registered, so until the
--     apps register (which needs Firebase in the build), this whole file does nothing.
--   * The outbox keeps facts (ids and kinds of change), never message text or health answers. The
--     words are made at sending time by push_render(), from what is true then: a message deleted or
--     read before it went out, a request already answered, a call already over, are not sent.
--   * The send-push Edge Function sends them to Firebase Cloud Messaging (HTTP v1). The database
--     wakes it with pg_net (the same private cron key as clean-expired-stories) once per
--     transaction, and a job every minute retries, tidies and marks unanswered calls as missed.
--     Without the FCM_SERVICE_ACCOUNT secret the function sends nothing. The functions the sender
--     uses (push_claim, push_done) belong to the service role and check the cron key themselves.
--   * One phone, one tray item: a notification about the same thing (a chat, a call, a session)
--     is never sent while the one before it is still on its way, so a "missed call" can't
--     overtake the ring it replaces. A phone gets at most 60 in 10 minutes (calls ending are
--     always sent), and a chat's text updates at most every 15 seconds.
--
-- Builds on Release A (20261011130000_terms.sql, 20261011140000_test_fixes.sql). It re-creates no
-- existing function, trigger or policy, so Release A's handle_new_user, sessions_news, list_trainers and
-- the block trigger on user_blocks stay exactly as they are. That trigger tells a person a trainer turned
-- down through tell(), so news_push sends it like any other answer to a request to train.
--
-- No drops, truncates or deletes outside function bodies. Re-running a create is an error, as for
-- every migration here; the cron job and the settings rows can safely run twice.

-- ---------- 1. Phones ----------

-- One row per app per phone that may get notifications. token: the Firebase registration token
-- (Android) or APNs device token (iPhone, later), unique, so a phone that changes hands moves to
-- the person signed in now. time_zone: the phone's zone, for times in the words and quiet hours.
-- session_id: the login it was registered under; when that login ends (signed out elsewhere, or
-- the password changed), nothing more is sent to it. seen_at: the last time the app said hello.
-- Read and written only through the functions below.
create table public.push_devices (
  id uuid primary key default gen_random_uuid(),
  person_id uuid not null references public.profiles (id) on delete cascade,
  app text not null
    constraint push_devices_app_check check (app in ('coach', 'client')),
  platform text not null
    constraint push_devices_platform_check check (platform in ('android', 'ios')),
  token text not null
    constraint push_devices_token_check check (char_length(token) between 20 and 4096 and token ~ '^[A-Za-z0-9:_.-]+$'),
  time_zone text
    constraint push_devices_time_zone_check check (time_zone is null or char_length(time_zone) between 1 and 64),
  session_id uuid,
  created_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  constraint push_devices_token_key unique (token)
);

create index push_devices_person_idx on public.push_devices (person_id, app);
create index push_devices_seen_idx on public.push_devices (seen_at);

alter table public.push_devices enable row level security;
revoke all on public.push_devices from anon, authenticated;

-- ---------- 2. What each person wants ----------

-- Per person per app (a trainer who also trains with someone has one row for each app). No row:
-- everything on, message text shown, no quiet hours. Quiet hours are on the phone's clock, in
-- quarter hours; calls still ring in them unless ring_in_quiet is off.
create table public.notification_settings (
  person_id uuid not null references public.profiles (id) on delete cascade,
  app text not null
    constraint notification_settings_app_check check (app in ('coach', 'client')),
  messages boolean not null default true,
  calls boolean not null default true,
  bookings boolean not null default true,
  updates boolean not null default true,
  message_text boolean not null default true,
  quiet boolean not null default false,
  quiet_from time not null default '22:00',
  quiet_to time not null default '06:00',
  ring_in_quiet boolean not null default true,
  updated_at timestamptz not null default now(),
  primary key (person_id, app),
  constraint notification_settings_quarter_check check (
    extract(second from quiet_from) = 0 and extract(second from quiet_to) = 0
    and extract(minute from quiet_from)::int % 15 = 0 and extract(minute from quiet_to)::int % 15 = 0),
  constraint notification_settings_quiet_check check (quiet_from <> quiet_to)
);

alter table public.notification_settings enable row level security;
revoke all on public.notification_settings from anon, authenticated;
grant select (person_id, app, messages, calls, bookings, updates, message_text, quiet, quiet_from, quiet_to,
              ring_in_quiet, updated_at)
  on public.notification_settings to authenticated;

create policy notification_settings_select_own on public.notification_settings
  for select to authenticated using (person_id = (select auth.uid()));

-- ---------- 3. The outbox ----------

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (
  name text primary key,
  value text not null
);
revoke all on private.settings from public, anon, authenticated;

-- The key already exists on the live project (clean-expired-stories made it); this only makes
-- one on a database that never had it.
insert into private.settings (name, value)
values ('cron_key', replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (name) do nothing;

insert into private.settings (name, value)
values ('push_url', 'https://jmnmqxhkcpcdnwlcoiuq.supabase.co/functions/v1/send-push')
on conflict (name) do nothing;

-- One notification for one phone. kind: what happened; ref: the row it is about (a message, a
-- call, a piece of news, a session, a pack, a check-in, a reply or a client row); payload: facts
-- only (ids, the kind of change, a count, a time). tag: what it replaces on the phone (a chat, a
-- call, a session): while one is waiting, a newer one with the same tag takes its place, and on
-- the phone it replaces the one in the tray. state: queued, sending (taken by the sender),
-- sent, skipped (no longer true or wanted: last_error says why) or failed. Kept two days.
create table private.push_outbox (
  id bigint generated always as identity primary key,
  device_id uuid not null references public.push_devices (id) on delete cascade,
  person_id uuid not null references public.profiles (id) on delete cascade,
  app text not null,
  kind text not null,
  ref uuid,
  payload jsonb not null default '{}'
    constraint push_outbox_payload_check check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 2000),
  tag text not null
    constraint push_outbox_tag_check check (char_length(tag) between 1 and 100),
  state text not null default 'queued'
    constraint push_outbox_state_check check (state in ('queued', 'sending', 'sent', 'skipped', 'failed')),
  attempts smallint not null default 0,
  next_at timestamptz not null default now(),
  expires_at timestamptz not null,
  claimed_at timestamptz,
  sent_at timestamptz,
  last_error text
    constraint push_outbox_error_check check (last_error is null or char_length(last_error) <= 60),
  created_at timestamptz not null default now()
);

create unique index push_outbox_waiting_idx on private.push_outbox (device_id, tag) where state = 'queued';
create index push_outbox_due_idx on private.push_outbox (next_at) where state = 'queued';
create index push_outbox_sending_idx on private.push_outbox (claimed_at) where state = 'sending';
create index push_outbox_device_idx on private.push_outbox (device_id, tag, sent_at desc);
create index push_outbox_device_sent_idx on private.push_outbox (device_id, sent_at) where state = 'sent';
create index push_outbox_recent_idx on private.push_outbox (person_id, app, tag, created_at desc);
create index push_outbox_created_idx on private.push_outbox (created_at);

alter table private.push_outbox enable row level security;
revoke all on private.push_outbox from public, anon, authenticated;

-- ---------- 4. Small helpers ----------

-- Which switch a kind of notification belongs to.
create function public.push_category(p_kind text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p_kind = 'message' then 'messages'
    when p_kind in ('call', 'missed_call', 'call_elsewhere') then 'calls'
    when p_kind in ('booked', 'requested', 'cancelled', 'training_request', 'booking_answered', 'session', 'pack')
      then 'bookings'
    when p_kind in ('health', 'check_in', 'joined', 'declined', 'left', 'training_answered', 'plan', 'check_in_reply',
                    'invite')
      then 'updates'
  end;
$$;

revoke execute on function public.push_category(text) from public, anon, authenticated;

-- Whether the person has this kind switched on in this app (no row: on).
create function public.push_wanted(p_person uuid, p_app text, p_kind text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.push_category(p_kind) is not null
     and coalesce((select case public.push_category(p_kind)
                            when 'messages' then s.messages
                            when 'calls' then s.calls
                            when 'bookings' then s.bookings
                            when 'updates' then s.updates
                          end
                     from public.notification_settings s
                    where s.person_id = p_person and s.app = p_app), true);
$$;

revoke execute on function public.push_wanted(uuid, text, text) from public, anon, authenticated;

-- "Fri 9 Oct at 07:00" on a zone's clock ("Fri 8 Jan 2027 at 07:00" in another year).
create function public.push_when(p_at timestamptz, p_zone text)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(l, 'Dy FMDD Mon')
         || case when extract(year from l) <> extract(year from now() at time zone z) then to_char(l, ' YYYY') else '' end
         || ' at ' || to_char(l, 'HH24:MI')
    from (select z, p_at at time zone z as l
            from (select coalesce(nullif(p_zone, ''), 'Africa/Johannesburg') as z) zz) x;
$$;

revoke execute on function public.push_when(timestamptz, text) from public, anon, authenticated;

-- "12 Oct" ("8 Jan 2027" in another year).
create function public.push_day(p_at timestamptz, p_zone text)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(l, 'FMDD Mon')
         || case when extract(year from l) <> extract(year from now() at time zone z) then to_char(l, ' YYYY') else '' end
    from (select z, p_at at time zone z as l
            from (select coalesce(nullif(p_zone, ''), 'Africa/Johannesburg') as z) zz) x;
$$;

revoke execute on function public.push_day(timestamptz, text) from public, anon, authenticated;

-- Is it quiet time on this clock? From 22:00 to 06:00 runs over midnight.
create function public.push_in_quiet(p_at timestamptz, p_zone text, p_from time, p_to time)
returns boolean
language sql
stable
set search_path = ''
as $$
  select case when p_from < p_to then t >= p_from and t < p_to else t >= p_from or t < p_to end
    from (select (p_at at time zone coalesce(nullif(p_zone, ''), 'Africa/Johannesburg'))::time as t) x;
$$;

revoke execute on function public.push_in_quiet(timestamptz, text, time, time) from public, anon, authenticated;

-- Text on one line, cut to p_len characters with an ellipsis.
create function public.push_clip(p_text text, p_len integer)
returns text
language sql
immutable
set search_path = ''
as $$
  select case when char_length(t) > p_len then rtrim(left(t, p_len - 1)) || '…' else t end
    from (select regexp_replace(btrim(coalesce(p_text, '')), '\s+', ' ', 'g') as t) x;
$$;

revoke execute on function public.push_clip(text, integer) from public, anon, authenticated;

-- A trainer as their clients see them: the full name for a chat ("Thabo Nkosi"), the first word
-- in a sentence ("Thabo"), else the business name.
create function public.push_trainer_name(p_trainer uuid, p_full boolean)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_full
              then coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.business_name), ''), 'Your trainer')
              else coalesce(nullif(split_part(btrim(coalesce(p.full_name, '')), ' ', 1), ''),
                            nullif(btrim(p.business_name), ''), 'Your trainer') end
    from (select 1) one
    left join public.profiles p on p.id = p_trainer;
$$;

revoke execute on function public.push_trainer_name(uuid, boolean) from public, anon, authenticated;

-- ---------- 5. Queueing ----------

-- Wakes the send-push function, at most once per transaction (pg_net sends it after commit, and
-- not at all if the transaction is rolled back). Best effort: the minute job catches up.
create function public.push_kick()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_url text;
  v_key text;
begin
  if current_setting('voltrix.push_kicked', true) = 'yes' then
    return;
  end if;
  perform set_config('voltrix.push_kicked', 'yes', true);
  if to_regnamespace('net') is null then
    return;
  end if;
  select s.value into v_url from private.settings s where s.name = 'push_url';
  select s.value into v_key from private.settings s where s.name = 'cron_key';
  if v_url is null or v_key is null then
    return;
  end if;
  perform net.http_post(
    url := v_url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-key', v_key),
    body := '{}'::jsonb,
    timeout_milliseconds := 10000
  );
exception when others then
  raise warning 'Could not wake the push sender: %', sqlerrm;
end;
$$;

revoke execute on function public.push_kick() from public, anon, authenticated;

-- Queues one notification for each of the person's phones with this app. Nothing for:
-- the person who did it (except "answered on another device"), a switch that's off, a phone
-- that isn't registered, or (p_gap) the same tag sent within that time. p_mode, when one with
-- the same tag is still waiting for that phone: 'replace' (the new one takes its place, as soon
-- as the earlier was due), 'later' (and waits p_delay again: for plans and sessions being
-- edited), 'keep' (the waiting one stays). A session that was new and is moved before it went
-- stays "new"; one that was new and is then cancelled sends nothing; a ring answered before it
-- went sends nothing. Returns how many were queued. Best effort: what was saved stays saved.
create function public.push_queue(p_person uuid, p_app text, p_kind text, p_ref uuid, p_payload jsonb, p_tag text,
                                  p_mode text default 'replace',
                                  p_delay interval default interval '0 seconds',
                                  p_ttl interval default interval '1 day',
                                  p_gap interval default null)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  my_session uuid := public.uuid_or_null(auth.jwt() ->> 'session_id');
  wait interval := coalesce(p_delay, interval '0 seconds');
  queued integer := 0;
begin
  if p_person is null or p_app is null or p_tag is null or public.push_category(p_kind) is null then
    return 0;
  end if;
  if p_person = me and p_kind <> 'call_elsewhere' then
    return 0;
  end if;
  if not exists (select 1 from public.push_devices d where d.person_id = p_person and d.app = p_app) then
    return 0;
  end if;
  if not public.push_wanted(p_person, p_app, p_kind) then
    return 0;
  end if;
  if p_gap is not null and exists (
       select 1 from private.push_outbox o
        where o.person_id = p_person and o.app = p_app and o.tag = p_tag
          and o.state in ('sending', 'sent') and o.created_at > now() - p_gap) then
    return 0;
  end if;

  -- A chat's text changes on the phone at most every 15 seconds: a burst waits and goes as one
  -- (the minute job sends it, quietly; see push_render).
  insert into private.push_outbox as o (device_id, person_id, app, kind, ref, payload, tag, next_at, expires_at)
  select d.id, p_person, p_app, p_kind, p_ref, coalesce(p_payload, '{}'::jsonb), p_tag,
         greatest(now() + wait,
                  case when p_kind = 'message'
                       then (select max(x.sent_at) from private.push_outbox x
                              where x.device_id = d.id and x.tag = p_tag and x.state = 'sent') + interval '15 seconds'
                  end),
         now() + wait + coalesce(p_ttl, interval '1 day')
    from public.push_devices d
   where d.person_id = p_person
     and d.app = p_app
     and (p_kind <> 'call_elsewhere' or (my_session is not null and d.session_id is distinct from my_session))
  on conflict (device_id, tag) where state = 'queued' do update
     set kind = excluded.kind,
         ref = excluded.ref,
         payload = case when o.kind = 'session' and excluded.kind = 'session'
                             and o.payload ->> 'change' = 'new' and excluded.payload ->> 'change' in ('moved', 'changed')
                        then excluded.payload || '{"change": "new"}'::jsonb
                        else excluded.payload end,
         next_at = case when p_mode = 'later' then excluded.next_at else least(o.next_at, excluded.next_at) end,
         expires_at = greatest(o.expires_at, excluded.expires_at),
         state = case when (o.kind = 'call' and excluded.kind = 'call_elsewhere')
                        or (o.kind = 'session' and excluded.kind = 'session'
                            and o.payload ->> 'change' = 'new' and excluded.payload ->> 'change' = 'cancelled')
                      then 'skipped' else 'queued' end,
         last_error = case when (o.kind = 'call' and excluded.kind = 'call_elsewhere')
                             or (o.kind = 'session' and excluded.kind = 'session'
                                 and o.payload ->> 'change' = 'new' and excluded.payload ->> 'change' = 'cancelled')
                           then 'undone' end
   where p_mode <> 'keep';
  get diagnostics queued = row_count;
  if queued > 0 and wait <= interval '0 seconds' then
    perform public.push_kick();
  end if;
  return queued;
exception when others then
  raise warning 'Could not queue a % notification: %', p_kind, sqlerrm;
  return 0;
end;
$$;

revoke execute on function public.push_queue(uuid, text, text, uuid, jsonb, text, text, interval, interval, interval)
  from public, anon, authenticated;

-- ---------- 6. The words, made at sending time ----------

-- One queued notification as Firebase gets it, or {"skip": why} when it is no longer true or
-- wanted: gone (removed), moved (the phone is someone else's now), expired, signed_out, off,
-- read, seen, answered, not_ringing, not_rung, lapsed (a ring to a trainer who can't answer),
-- unlinked, undone (push_claim adds too_many and error). The data keys are the ones
-- expo-notifications shows by itself when the app is closed: title, message, subtitle,
-- channelId, tag (a newer one with the same tag replaces it in the tray) and body (what the app
-- gets on a tap: where to go). Never a place, a note, a price, paid or pack status, health or
-- check-in answers, a phone number or an email.
create function public.push_render(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o private.push_outbox;
  d public.push_devices;
  s public.notification_settings;
  zone text;
  quiet boolean := false;
  cat text;
  title text;
  msg text;
  sub text;
  url text;
  channel text;
  prio text := 'high';
  ttl integer;
  chat uuid;
  call_ref uuid;
  m record;
  k record;
  nw record;
  cl public.clients;
  se public.sessions;
  sr public.session_series;
  pk public.session_packs;
  ci public.check_ins;
  rp public.check_in_replies;
  n integer;
  who text;
  coach text;
  change text;
  first_at timestamptz;
  starts timestamptz;
begin
  select * into o from private.push_outbox x where x.id = p_id;
  if not found then
    return jsonb_build_object('id', p_id, 'skip', 'gone');
  end if;
  select * into d from public.push_devices x where x.id = o.device_id;
  if not found then
    return jsonb_build_object('id', p_id, 'skip', 'gone');
  end if;
  if d.person_id <> o.person_id or d.app <> o.app then
    return jsonb_build_object('id', p_id, 'skip', 'moved');
  end if;
  if o.expires_at <= now() then
    return jsonb_build_object('id', p_id, 'skip', 'expired');
  end if;
  if d.session_id is not null and not exists (select 1 from auth.sessions x where x.id = d.session_id) then
    return jsonb_build_object('id', p_id, 'skip', 'signed_out');
  end if;
  if not public.push_wanted(o.person_id, o.app, o.kind) then
    return jsonb_build_object('id', p_id, 'skip', 'off');
  end if;
  select * into s from public.notification_settings x where x.person_id = o.person_id and x.app = o.app;
  zone := coalesce(d.time_zone, (select p.time_zone from public.profiles p where p.id = o.person_id), 'Africa/Johannesburg');
  quiet := coalesce(s.quiet, false) and public.push_in_quiet(now(), zone, s.quiet_from, s.quiet_to);
  cat := public.push_category(o.kind);
  channel := case cat when 'messages' then 'messages_v1' when 'calls' then 'calls_v1'
                      when 'bookings' then 'bookings_v1' else 'updates_v1' end;
  if cat = 'updates' then
    prio := 'normal';
  end if;

  if o.kind = 'message' then
    select x.id, x.kind, x.body, x.shared_reel, x.read_at, x.chat_id, x.sender_id,
           c.trainer_id, c.user_id, c.status, c.first_name, c.last_name, cp.full_name as person_name
      into m
      from public.messages x
      join public.clients c on c.id = x.chat_id
      left join public.profiles cp on cp.id = c.user_id
     where x.id = o.ref;
    if not found then
      return jsonb_build_object('id', p_id, 'skip', 'gone');
    end if;
    if m.read_at is not null then
      return jsonb_build_object('id', p_id, 'skip', 'read');
    end if;
    if m.status = 'archived' or m.user_id is null
       or (o.app = 'coach' and (m.trainer_id <> o.person_id or m.sender_id <> m.user_id))
       or (o.app = 'client' and (m.user_id <> o.person_id or m.sender_id <> m.trainer_id)) then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    chat := m.chat_id;
    title := case when o.app = 'coach'
                  then coalesce(nullif(btrim(concat_ws(' ', m.first_name, m.last_name)), ''), m.person_name, 'Client')
                  else public.push_trainer_name(m.trainer_id, true) end;
    select count(*) into n from public.messages x
     where x.chat_id = m.chat_id and x.sender_id = m.sender_id and x.read_at is null and x.kind <> 'call';
    if not coalesce(s.message_text, true) then
      msg := case when n > 1 then n || ' new messages' else 'New message' end;
    else
      -- Voice notes don't exist yet; when they come, the notification never carries the audio.
      msg := case when m.kind = 'image' and nullif(btrim(coalesce(m.body, '')), '') is null then 'Photo'
                  when m.kind = 'image' then 'Photo: ' || public.push_clip(m.body, 280)
                  when m.kind in ('voice', 'audio') then 'Voice message'
                  when coalesce(m.shared_reel, false) then 'Shared a reel'
                  when m.kind = 'text' and nullif(btrim(coalesce(m.body, '')), '') is not null
                    then public.push_clip(m.body, 300)
                  else 'New message' end;
      if n > 1 then
        sub := n || ' new messages';
      end if;
    end if;
    -- A burst of messages makes one sound: the next one within 20 seconds replaces it quietly.
    if exists (select 1 from private.push_outbox x
                where x.device_id = o.device_id and x.tag = o.tag and x.state = 'sent'
                  and x.sent_at > now() - interval '20 seconds') then
      channel := 'quiet_v1';
    end if;
    url := '/chat/' || chat;

  elsif o.kind in ('call', 'missed_call', 'call_elsewhere') then
    select x.id, x.chat_id, x.caller_id, x.callee_id, x.video, x.status, x.created_at,
           c.trainer_id, c.first_name, c.last_name, cp.full_name as person_name
      into k
      from public.calls x
      join public.clients c on c.id = x.chat_id
      left join public.profiles cp on cp.id = c.user_id
     where x.id = o.ref;
    if not found then
      return jsonb_build_object('id', p_id, 'skip', 'gone');
    end if;
    if k.callee_id <> o.person_id then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    chat := k.chat_id;
    call_ref := k.id;
    url := '/chat/' || chat;
    title := case when k.caller_id = k.trainer_id
                  then public.push_trainer_name(k.trainer_id, true)
                  else coalesce(nullif(btrim(concat_ws(' ', k.first_name, k.last_name)), ''), k.person_name, 'Client') end;
    if o.kind = 'call' then
      if k.status <> 'ringing' or k.created_at <= now() - interval '45 seconds' then
        return jsonb_build_object('id', p_id, 'skip', 'not_ringing');
      end if;
      -- A trainer whose trial or subscription has ended can't answer in Voltrix Coach: no ring,
      -- only the missed call afterwards.
      if o.app = 'coach' and not public.coach_access_of(o.person_id) then
        return jsonb_build_object('id', p_id, 'skip', 'lapsed');
      end if;
      msg := case when k.video then 'Incoming video call' else 'Incoming voice call' end;
      ttl := greatest(1, 45 - extract(epoch from now() - k.created_at)::integer);
      if quiet and not coalesce(s.ring_in_quiet, true) then
        channel := 'quiet_v1';
      end if;
    elsif o.kind = 'missed_call' then
      if k.status not in ('missed', 'cancelled', 'busy') then
        return jsonb_build_object('id', p_id, 'skip', 'answered');
      end if;
      if exists (select 1 from public.messages x where x.call_id = k.id and x.read_at is not null) then
        return jsonb_build_object('id', p_id, 'skip', 'read');
      end if;
      msg := case when k.video then 'Missed video call' else 'Missed voice call' end;
      channel := 'missed_calls_v1';
    else
      if not exists (select 1 from private.push_outbox x
                      where x.device_id = o.device_id and x.tag = o.tag and x.kind = 'call' and x.state = 'sent') then
        return jsonb_build_object('id', p_id, 'skip', 'not_rung');
      end if;
      msg := case when k.status = 'declined' then 'Declined on another device' else 'Answered on another device' end;
      channel := 'quiet_v1';
    end if;

  elsif o.kind in ('booked', 'requested', 'cancelled', 'training_request', 'health', 'booking_answered',
                   'training_answered') then
    select x.id, x.person_id, x.kind, x.client_id, x.payload, x.seen_at, c.first_name as client_first
      into nw
      from public.news x
      left join public.clients c on c.id = x.client_id
     where x.id = o.ref;
    if not found then
      return jsonb_build_object('id', p_id, 'skip', 'gone');
    end if;
    if nw.seen_at is not null then
      return jsonb_build_object('id', p_id, 'skip', 'seen');
    end if;
    if nw.person_id <> o.person_id then
      return jsonb_build_object('id', p_id, 'skip', 'moved');
    end if;
    who := coalesce(nullif(btrim(nw.client_first), ''),
                    nullif(split_part(btrim(coalesce(nw.payload ->> 'name', '')), ' ', 1), ''), 'A client');
    coach := public.push_trainer_name(public.uuid_or_null(nw.payload ->> 'trainer_id'), false);
    starts := case when nw.payload ? 'starts_at' then (nw.payload ->> 'starts_at')::timestamptz end;
    -- About a time that has passed: no longer worth a notification.
    if nw.kind in ('booked', 'requested', 'cancelled', 'booking_answered') and starts <= now() then
      return jsonb_build_object('id', p_id, 'skip', 'expired');
    end if;
    if nw.kind = 'booked' then
      title := 'New booking';
      msg := who || ' booked ' || public.push_when(starts, zone) || '.';
      url := '/sessions/' || (nw.payload ->> 'session_id');
    elsif nw.kind = 'requested' then
      title := 'Time requested';
      msg := who || ' asked for ' || public.push_when(starts, zone) || '. Approve or decline.';
      url := '/requests';
    elsif nw.kind = 'cancelled' then
      title := 'Session cancelled';
      msg := who || ' cancelled ' || public.push_when(starts, zone) || '.';
      url := '/sessions/' || (nw.payload ->> 'session_id');
    elsif nw.kind = 'training_request' then
      title := 'Request to train';
      msg := who || ' asked to train with you.';
      url := '/requests';
    elsif nw.kind = 'health' then
      title := 'Health form';
      msg := who || case nw.payload ->> 'change'
                      when 'delete' then ' removed their health form.'
                      when 'update' then ' changed their health form.'
                      else ' filled in their health form.' end;
      url := '/clients/' || nw.client_id || case when nw.payload ->> 'change' = 'delete' then '' else '/health' end;
    elsif nw.kind = 'booking_answered' then
      if coalesce((nw.payload ->> 'approved')::boolean, false) then
        title := 'Booking approved';
        msg := coach || ' approved ' || public.push_when(starts, zone) || '.';
        url := '/plan?view=sessions';
      else
        title := 'Time not available';
        msg := coach || ' can’t do ' || public.push_when(starts, zone) || '. Pick another time.';
        url := '/book?trainer=' || (nw.payload ->> 'trainer_id');
      end if;
    else
      if coalesce((nw.payload ->> 'accepted')::boolean, false) then
        title := 'Request accepted';
        msg := coach || ' accepted your request. You’re connected.';
        url := case when nw.client_id is not null then '/chat/' || nw.client_id else '/' end;
        chat := nw.client_id;
      else
        title := 'Request not accepted';
        msg := coach || ' can’t take you on right now. You can ask another trainer.';
        url := '/trainers';
      end if;
    end if;

  elsif o.kind = 'session' then
    select * into cl from public.clients c where c.id = public.uuid_or_null(o.payload ->> 'client_id');
    if not found or cl.user_id is distinct from o.person_id or cl.status = 'archived' then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    coach := public.push_trainer_name(cl.trainer_id, false);
    change := o.payload ->> 'change';
    n := coalesce((o.payload ->> 'n')::integer, 1);
    url := '/plan?view=sessions';
    if change in ('new', 'moved', 'changed') then
      select * into se from public.sessions x where x.id = o.ref;
      if not found or se.status <> 'scheduled' or se.client_id is distinct from cl.id then
        return jsonb_build_object('id', p_id, 'skip', 'gone');
      end if;
      if se.starts_at <= now() then
        return jsonb_build_object('id', p_id, 'skip', 'expired');
      end if;
      if change = 'new' then
        title := 'New session';
        msg := coach || ' booked you in for ' || public.push_when(se.starts_at, zone) || '.';
      elsif change = 'moved' then
        title := 'Session moved';
        msg := coach || ' moved your session to ' || public.push_when(se.starts_at, zone) || '.';
      else
        title := 'Session updated';
        msg := coach || ' updated your session on ' || public.push_when(se.starts_at, zone) || '.';
      end if;
    elsif change = 'cancelled' then
      if exists (select 1 from public.sessions x where x.id = o.ref and x.status = 'scheduled' and x.client_id = cl.id) then
        return jsonb_build_object('id', p_id, 'skip', 'undone');
      end if;
      title := 'Session cancelled';
      msg := coach || ' cancelled your session on '
             || public.push_when((o.payload ->> 'starts_at')::timestamptz, zone) || '.';
    elsif change in ('series', 'series_moved') then
      select * into sr from public.session_series x where x.id = public.uuid_or_null(o.payload ->> 'series_id');
      select min(x.starts_at) into first_at from public.sessions x
       where x.series_id = sr.id and x.client_id = cl.id and x.status = 'scheduled' and x.starts_at > now();
      if sr.id is null or first_at is null then
        return jsonb_build_object('id', p_id, 'skip', 'gone');
      end if;
      if change = 'series' then
        title := 'Weekly sessions';
        msg := coach || ' booked you in every ' || to_char(first_at at time zone zone, 'FMDay')
               || ' at ' || to_char(first_at at time zone zone, 'HH24:MI')
               || ', from ' || public.push_day(first_at, zone) || '.';
      else
        title := 'Weekly sessions moved';
        msg := coach || ' moved your weekly sessions to ' || to_char(first_at at time zone zone, 'FMDay')
               || ' at ' || to_char(first_at at time zone zone, 'HH24:MI')
               || ', from ' || public.push_day(first_at, zone) || '.';
      end if;
    elsif change = 'new_many' then
      title := 'New sessions';
      msg := coach || ' booked you in for ' || n || ' sessions, from '
             || public.push_day((o.payload ->> 'starts_at')::timestamptz, zone) || '.';
    elsif change = 'cancelled_many' then
      title := 'Sessions cancelled';
      msg := coach || ' cancelled ' || n || ' sessions, from '
             || public.push_day((o.payload ->> 'starts_at')::timestamptz, zone) || '.';
    else
      title := 'Sessions updated';
      msg := coach || ' changed ' || n || ' of your sessions.';
    end if;

  elsif o.kind = 'pack' then
    select * into pk from public.session_packs x where x.id = o.ref;
    if not found then
      return jsonb_build_object('id', p_id, 'skip', 'gone');
    end if;
    select * into cl from public.clients c where c.id = pk.client_id;
    if cl.user_id is distinct from o.person_id or cl.status = 'archived' then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    title := 'New pack';
    msg := public.push_trainer_name(pk.trainer_id, false) || ' added a pack of ' || pk.sessions_total
           || case when pk.sessions_total = 1 then ' session.' else ' sessions.' end;
    url := '/settings/trainer/' || pk.trainer_id;

  elsif o.kind = 'plan' then
    select * into cl from public.clients c where c.id = public.uuid_or_null(o.payload ->> 'client_id');
    if not found or cl.user_id is distinct from o.person_id or cl.status = 'archived' then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    title := 'Your plan';
    msg := public.push_trainer_name(cl.trainer_id, false) || ' updated your training plan.';
    url := '/plan';

  elsif o.kind = 'check_in' then
    select * into ci from public.check_ins x where x.id = o.ref;
    select * into cl from public.clients c where c.id = public.uuid_or_null(o.payload ->> 'client_id');
    if ci.id is null or cl.id is null then
      return jsonb_build_object('id', p_id, 'skip', 'gone');
    end if;
    if cl.trainer_id <> o.person_id or cl.user_id is distinct from ci.user_id or cl.status = 'archived'
       or cl.invite_status <> 'joined' then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    title := 'Weekly check-in';
    msg := coalesce(nullif(btrim(cl.first_name), ''), 'A client') || ' sent their check-in.';
    url := '/clients/' || cl.id || '?tab=progress&checkIn=' || ci.id;

  elsif o.kind = 'check_in_reply' then
    select * into rp from public.check_in_replies x where x.id = o.ref;
    select * into ci from public.check_ins x where x.id = rp.check_in_id;
    if rp.id is null or ci.id is null then
      return jsonb_build_object('id', p_id, 'skip', 'gone');
    end if;
    if ci.user_id <> o.person_id
       or not exists (select 1 from public.clients c
                       where c.trainer_id = rp.trainer_id and c.user_id = ci.user_id
                         and c.status <> 'archived' and c.invite_status = 'joined') then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    -- Never the reply itself: it may be about the person's health.
    title := 'Check-in reply';
    msg := public.push_trainer_name(rp.trainer_id, false) || ' replied to your check-in.';
    url := '/progress/check-in';

  elsif o.kind in ('joined', 'declined', 'left') then
    select * into cl from public.clients c where c.id = o.ref;
    if not found then
      return jsonb_build_object('id', p_id, 'skip', 'gone');
    end if;
    if cl.trainer_id <> o.person_id then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    if o.kind = 'joined' and cl.invite_status <> 'joined' then
      return jsonb_build_object('id', p_id, 'skip', 'undone');
    end if;
    who := coalesce(nullif(btrim(cl.first_name), ''), 'A client');
    title := case o.kind when 'joined' then 'New client' when 'declined' then 'Invite declined' else 'Client left' end;
    msg := who || case o.kind when 'joined' then ' accepted your invite.'
                              when 'declined' then ' declined your invite.'
                              else ' stopped training with you.' end;
    url := '/clients/' || cl.id;

  elsif o.kind = 'invite' then
    select * into cl from public.clients c where c.id = o.ref;
    if not found or cl.user_id is not null or cl.invite_status <> 'waiting' or cl.status = 'archived' then
      return jsonb_build_object('id', p_id, 'skip', 'answered');
    end if;
    if exists (select 1 from public.clients l
                where l.trainer_id = cl.trainer_id and l.user_id = o.person_id and l.status <> 'archived') then
      return jsonb_build_object('id', p_id, 'skip', 'answered');
    end if;
    title := 'Invite to train';
    msg := public.push_trainer_name(cl.trainer_id, false) || ' invited you to train with them.';
    url := '/';

  else
    return jsonb_build_object('id', p_id, 'skip', 'gone');
  end if;

  -- Quiet hours: still in the tray, without a sound (a call rings unless that is off too).
  if quiet and o.kind <> 'call' then
    channel := 'quiet_v1';
  end if;
  if channel = 'quiet_v1' and o.kind <> 'call_elsewhere' then
    prio := 'normal';
  end if;
  if ttl is null then
    ttl := greatest(1, least(2419200, extract(epoch from o.expires_at - now())::integer));
  end if;

  return jsonb_build_object(
    'id', o.id,
    'platform', d.platform,
    'token', d.token,
    'priority', prio,
    'ttl', ttl,
    'collapse', case when cat = 'calls' then 'call' end,
    'data', jsonb_strip_nulls(jsonb_build_object(
      'title', title,
      'message', msg,
      'subtitle', sub,
      'channelId', channel,
      'tag', o.tag,
      'body', jsonb_strip_nulls(jsonb_build_object(
        'push', 1, 'app', o.app, 'kind', o.kind, 'url', url, 'chatId', chat, 'callId', call_ref))::text)));
end;
$$;

revoke execute on function public.push_render(bigint) from public, anon, authenticated;

-- ---------- 7. For the send-push function (service role only) ----------

-- The private cron key, as the database sends it when it wakes the function. Both sender
-- functions check it themselves too, so the service role alone isn't enough to use them.
create function public.push_key_ok(p_key text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_key is not null
     and exists (select 1 from private.settings s where s.name = 'cron_key' and s.value = p_key);
$$;

revoke execute on function public.push_key_ok(text) from public, anon, authenticated;

-- Takes up to p_limit notifications that are due (calls first) and returns them ready to send.
-- Ones no longer true or wanted are marked skipped here and not returned. Before that, phones whose
-- login has ended (signed out somewhere the app couldn't tell us, or "sign out everywhere") are
-- forgotten. A notification waits while an earlier one about the same thing is still on its way to
-- that phone (so "missed call" never overtakes its ring), and a phone that already had 60 in the
-- last 10 minutes gets no more for now (calls ending excepted).
create function public.push_claim(p_key text, p_limit integer default 50)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  ids bigint[];
  one bigint;
  r jsonb;
  ready jsonb := '[]'::jsonb;
begin
  if not public.push_key_ok(p_key) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  delete from public.push_devices d
   where d.session_id is not null
     and exists (select 1 from private.push_outbox o where o.device_id = d.id and o.state = 'queued')
     and not exists (select 1 from auth.sessions a where a.id = d.session_id);

  with due as (
    select o.id
      from private.push_outbox o
     where o.state = 'queued' and o.next_at <= now()
       and not exists (select 1 from private.push_outbox s
                        where s.device_id = o.device_id and s.tag = o.tag and s.state = 'sending')
     order by (o.kind = 'call') desc, o.next_at, o.id
     limit greatest(1, least(coalesce(p_limit, 50), 200))
       for update of o skip locked
  ), taken as (
    update private.push_outbox o
       set state = 'sending', claimed_at = now(), attempts = o.attempts + 1
      from due
     where o.id = due.id
    returning o.id
  )
  select coalesce(array_agg(t.id order by t.id), '{}') into ids from taken t;

  foreach one in array ids loop
    begin
      if exists (select 1 from private.push_outbox o
                  where o.id = one and o.kind not in ('missed_call', 'call_elsewhere')
                    and (select count(*) from private.push_outbox x
                          where x.device_id = o.device_id and x.state = 'sent'
                            and x.sent_at > now() - interval '10 minutes') >= 60) then
        r := jsonb_build_object('id', one, 'skip', 'too_many');
      else
        r := public.push_render(one);
      end if;
    exception when others then
      raise warning 'Could not make notification %: %', one, sqlerrm;
      r := jsonb_build_object('id', one, 'skip', 'error');
    end;
    if r ? 'skip' then
      update private.push_outbox o set state = 'skipped', last_error = left(r ->> 'skip', 60) where o.id = one;
    else
      ready := ready || jsonb_build_array(r);
    end if;
  end loop;
  return ready;
end;
$$;

revoke execute on function public.push_claim(text, integer) from public, anon, authenticated;
grant execute on function public.push_claim(text, integer) to service_role;

-- What happened to each one sent: [{"id": 1, "result": "sent" | "gone" | "retry" | "failed",
-- "code": "UNREGISTERED", "retry_after": 30}]. gone: Firebase no longer knows the phone, so the
-- phone is removed (and anything else waiting for it). retry: again after 30 s, 2, 10, 30 and 60
-- minutes (or when Firebase says, at most an hour), at most 6 tries and never after it expires;
-- dropped when a newer one with the same tag is already waiting. Only rows still "sending" change.
-- Returns how many were recorded.
create function public.push_done(p_key text, p_results jsonb)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  item record;
  o private.push_outbox;
  wait interval;
  done integer := 0;
begin
  if not public.push_key_ok(p_key) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if jsonb_typeof(p_results) is distinct from 'array' then
    return 0;
  end if;
  for item in
    select x.id, x.result, x.code, x.retry_after
      from jsonb_to_recordset(p_results) as x(id bigint, result text, code text, retry_after integer)
  loop
    select * into o from private.push_outbox x where x.id = item.id and x.state = 'sending' for update;
    if not found then
      continue;
    end if;
    done := done + 1;
    if item.result = 'sent' then
      update private.push_outbox x set state = 'sent', sent_at = now(), last_error = null where x.id = o.id;
    elsif item.result = 'gone' then
      delete from public.push_devices dv where dv.id = o.device_id;
    elsif item.result = 'retry' and o.attempts < 6 then
      wait := greatest(
        case o.attempts when 1 then interval '30 seconds' when 2 then interval '2 minutes'
                        when 3 then interval '10 minutes' when 4 then interval '30 minutes' else interval '1 hour' end,
        make_interval(secs => least(greatest(coalesce(item.retry_after, 0), 0), 3600)));
      if now() + wait >= o.expires_at then
        update private.push_outbox x set state = 'failed', last_error = left(coalesce(item.code, 'retry'), 60)
         where x.id = o.id;
      elsif exists (select 1 from private.push_outbox x
                     where x.device_id = o.device_id and x.tag = o.tag and x.state = 'queued') then
        update private.push_outbox x set state = 'skipped', last_error = 'replaced' where x.id = o.id;
      else
        update private.push_outbox x
           set state = 'queued', next_at = now() + wait, claimed_at = null, last_error = left(coalesce(item.code, 'retry'), 60)
         where x.id = o.id;
      end if;
    else
      update private.push_outbox x set state = 'failed', last_error = left(coalesce(item.code, 'failed'), 60)
       where x.id = o.id;
    end if;
  end loop;
  return done;
end;
$$;

revoke execute on function public.push_done(text, jsonb) from public, anon, authenticated;
grant execute on function public.push_done(text, jsonb) to service_role;

-- Every minute: calls nobody answered within a minute (the caller's app closed while ringing)
-- end as missed, so the person called is told; sends that never came back are tried again;
-- what can't be sent in time is dropped; two days of history are kept; phones not seen for 270
-- days (Firebase forgets them then) are removed; the job's own run log is kept for a day; and the
-- sender is woken if anything is due.
create function public.push_sweep()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  k record;
  r record;
begin
  for k in
    select x.id from public.calls x
     where x.status = 'ringing' and x.created_at < now() - interval '60 seconds'
     order by x.created_at
     limit 100
  loop
    begin
      perform public.finish_call(k.id, 'missed');
    exception when others then
      raise warning 'Could not end call %: %', k.id, sqlerrm;
    end;
  end loop;

  for r in
    select x.id, x.attempts, x.device_id, x.tag from private.push_outbox x
     where x.state = 'sending' and x.claimed_at < now() - interval '2 minutes'
     limit 500
  loop
    if r.attempts >= 6 then
      update private.push_outbox x set state = 'failed', claimed_at = null, last_error = 'no_answer' where x.id = r.id;
    elsif exists (select 1 from private.push_outbox q
                   where q.device_id = r.device_id and q.tag = r.tag and q.state = 'queued') then
      update private.push_outbox x set state = 'skipped', last_error = 'replaced' where x.id = r.id;
    else
      update private.push_outbox x
         set state = 'queued', next_at = now(), claimed_at = null, last_error = 'no_answer'
       where x.id = r.id;
    end if;
  end loop;

  update private.push_outbox x set state = 'skipped', last_error = 'expired'
   where x.state = 'queued' and x.expires_at <= now();

  delete from private.push_outbox x
   where x.created_at < now() - interval '2 days' and x.state not in ('queued', 'sending');

  delete from public.push_devices x where x.seen_at < now() - interval '270 days';

  begin
    delete from cron.job_run_details j
     where j.jobid in (select c.jobid from cron.job c where c.jobname = 'push-sweep')
       and j.end_time < now() - interval '1 day';
  exception when others then
    null;
  end;

  if exists (select 1 from private.push_outbox x where x.state = 'queued' and x.next_at <= now()) then
    perform public.push_kick();
  end if;
end;
$$;

revoke execute on function public.push_sweep() from public, anon, authenticated;

-- ---------- 8. For the apps ----------

-- The signed-in person's phone says hello: registers (or refreshes) its token for one app, and
-- returns the phone's id. The same token signed in as someone else moves to them, and anything
-- still waiting for the person before is dropped. p_replaces: the token this phone had before,
-- when Firebase gave it a new one. At most 10 phones per person per app (the oldest go).
create function public.register_push_device(p_app text, p_platform text, p_token text,
                                            p_time_zone text default null, p_replaces text default null)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  sid uuid := public.uuid_or_null(auth.jwt() ->> 'session_id');
  tz text := nullif(btrim(coalesce(p_time_zone, '')), '');
  before uuid;
  made uuid;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_app is null or p_app not in ('coach', 'client') then
    raise exception 'Unknown app.' using errcode = '22023';
  end if;
  if p_platform is null or p_platform not in ('android', 'ios') then
    raise exception 'Unknown phone type.' using errcode = '22023';
  end if;
  if p_token is null or char_length(p_token) not between 20 and 4096 or p_token !~ '^[A-Za-z0-9:_.-]+$' then
    raise exception 'This phone’s notification address isn’t valid.' using errcode = '22023';
  end if;
  -- Voltrix Coach notifications are a trainer's; anyone may use Voltrix.
  if p_app = 'coach' and not exists (select 1 from public.profiles p where p.id = me and p.role = 'trainer') then
    raise exception 'Voltrix Coach notifications are for trainers.' using errcode = '42501';
  end if;
  if tz is not null and (char_length(tz) > 64 or not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = tz)) then
    tz := null;
  end if;

  if p_replaces is not null and p_replaces <> p_token then
    delete from public.push_devices x where x.token = p_replaces and x.person_id = me;
  end if;

  select x.person_id into before from public.push_devices x where x.token = p_token;

  insert into public.push_devices as x (person_id, app, platform, token, time_zone, session_id)
  values (me, p_app, p_platform, p_token, tz, sid)
  on conflict (token) do update
     set person_id = excluded.person_id,
         app = excluded.app,
         platform = excluded.platform,
         time_zone = coalesce(excluded.time_zone, x.time_zone),
         session_id = coalesce(excluded.session_id, x.session_id),
         created_at = case when x.person_id = excluded.person_id then x.created_at else now() end,
         seen_at = now()
  returning x.id into made;

  if before is not null and before <> me then
    update private.push_outbox o set state = 'skipped', last_error = 'moved'
     where o.device_id = made and o.state = 'queued';
  end if;

  delete from public.push_devices x
   where x.id in (select y.id from public.push_devices y
                   where y.person_id = me and y.app = p_app
                   order by y.seen_at desc, y.created_at desc
                  offset 10);
  return made;
end;
$$;

revoke execute on function public.register_push_device(text, text, text, text, text) from public, anon;
grant execute on function public.register_push_device(text, text, text, text, text) to authenticated;

-- This phone stops getting the signed-in person's notifications (signing out, or turning
-- notifications off on the phone). True when it was registered.
create function public.forget_push_device(p_token text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from public.push_devices x where x.token = p_token and x.person_id = me;
  return found;
end;
$$;

revoke execute on function public.forget_push_device(text) from public, anon;
grant execute on function public.forget_push_device(text) to authenticated;

-- A login that was ended in the database (the owner centre blocks a phone or an email address): the
-- phones registered under it stop getting this account's notifications now, even while the app is
-- closed, and anything waiting for them goes too. Answers how many phones were forgotten. Only other
-- functions call it.
create function private.push_forget_session(p_session uuid)
returns integer
language plpgsql
set search_path = ''
as $$
declare
  n integer;
begin
  if p_session is null then
    return 0;
  end if;
  delete from public.push_devices x where x.session_id = p_session;
  get diagnostics n = row_count;
  return n;
end;
$$;

revoke execute on function private.push_forget_session(uuid) from public, anon, authenticated;

-- The signed-in person's choices for one app, with the defaults filled in. Times are "22:00".
create function public.my_notification_settings(p_app text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  s public.notification_settings;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_app is null or p_app not in ('coach', 'client') then
    raise exception 'Unknown app.' using errcode = '22023';
  end if;
  select * into s from public.notification_settings x where x.person_id = me and x.app = p_app;
  return jsonb_build_object(
    'messages', coalesce(s.messages, true),
    'calls', coalesce(s.calls, true),
    'bookings', coalesce(s.bookings, true),
    'updates', coalesce(s.updates, true),
    'message_text', coalesce(s.message_text, true),
    'quiet', coalesce(s.quiet, false),
    'quiet_from', to_char(coalesce(s.quiet_from, time '22:00'), 'HH24:MI'),
    'quiet_to', to_char(coalesce(s.quiet_to, time '06:00'), 'HH24:MI'),
    'ring_in_quiet', coalesce(s.ring_in_quiet, true));
end;
$$;

revoke execute on function public.my_notification_settings(text) from public, anon;
grant execute on function public.my_notification_settings(text) to authenticated;

-- Changes some of the signed-in person's choices for one app ({"messages": false} or
-- {"quiet": true, "quiet_from": "21:30"}) and returns them all. Each key changes on its own,
-- so two phones changing different switches at once both count.
create function public.save_notification_settings(p_app text, p_changes jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  key text;
  cur jsonb;
  t_from time;
  t_to time;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_app is null or p_app not in ('coach', 'client') then
    raise exception 'Unknown app.' using errcode = '22023';
  end if;
  if jsonb_typeof(p_changes) is distinct from 'object' then
    raise exception 'Nothing to save.' using errcode = '22023';
  end if;
  for key in select jsonb_object_keys(p_changes) loop
    if key in ('messages', 'calls', 'bookings', 'updates', 'message_text', 'quiet', 'ring_in_quiet') then
      if jsonb_typeof(p_changes -> key) <> 'boolean' then
        raise exception 'Choose on or off.' using errcode = '22023';
      end if;
    elsif key in ('quiet_from', 'quiet_to') then
      if jsonb_typeof(p_changes -> key) <> 'string'
         or (p_changes ->> key) !~ '^([01][0-9]|2[0-3]):(00|15|30|45)$' then
        raise exception 'Pick a time on the quarter hour.' using errcode = '22023';
      end if;
    else
      raise exception 'Unknown setting.' using errcode = '22023';
    end if;
  end loop;

  cur := public.my_notification_settings(p_app);
  t_from := coalesce(p_changes ->> 'quiet_from', cur ->> 'quiet_from')::time;
  t_to := coalesce(p_changes ->> 'quiet_to', cur ->> 'quiet_to')::time;
  if t_from = t_to then
    raise exception 'Quiet hours need to start and end at different times.' using errcode = '22023';
  end if;

  insert into public.notification_settings as x (person_id, app, messages, calls, bookings, updates, message_text,
                                                 quiet, quiet_from, quiet_to, ring_in_quiet)
  values (me, p_app,
          coalesce((p_changes ->> 'messages')::boolean, true),
          coalesce((p_changes ->> 'calls')::boolean, true),
          coalesce((p_changes ->> 'bookings')::boolean, true),
          coalesce((p_changes ->> 'updates')::boolean, true),
          coalesce((p_changes ->> 'message_text')::boolean, true),
          coalesce((p_changes ->> 'quiet')::boolean, false),
          t_from, t_to,
          coalesce((p_changes ->> 'ring_in_quiet')::boolean, true))
  on conflict (person_id, app) do update
     set messages = coalesce((p_changes ->> 'messages')::boolean, x.messages),
         calls = coalesce((p_changes ->> 'calls')::boolean, x.calls),
         bookings = coalesce((p_changes ->> 'bookings')::boolean, x.bookings),
         updates = coalesce((p_changes ->> 'updates')::boolean, x.updates),
         message_text = coalesce((p_changes ->> 'message_text')::boolean, x.message_text),
         quiet = coalesce((p_changes ->> 'quiet')::boolean, x.quiet),
         quiet_from = coalesce((p_changes ->> 'quiet_from')::time, x.quiet_from),
         quiet_to = coalesce((p_changes ->> 'quiet_to')::time, x.quiet_to),
         ring_in_quiet = coalesce((p_changes ->> 'ring_in_quiet')::boolean, x.ring_in_quiet),
         updated_at = now();
  return public.my_notification_settings(p_app);
exception when check_violation then
  raise exception 'Quiet hours need to start and end at different times.' using errcode = '22023';
end;
$$;

revoke execute on function public.save_notification_settings(text, jsonb) from public, anon;
grant execute on function public.save_notification_settings(text, jsonb) to authenticated;

-- ---------- 9. What queues them ----------

-- Every trigger below is best effort: a problem with a notification raises a warning and never
-- stops the message, call, booking or answer that caused it.

-- Messages (text and photos): the other person in the chat, in the app they use for it.
create function public.messages_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  link record;
begin
  if new.kind = 'call' then
    return null;
  end if;
  select c.trainer_id, c.user_id, c.status into link from public.clients c where c.id = new.chat_id;
  if not found or link.user_id is null or link.status = 'archived' or link.user_id = link.trainer_id then
    return null;
  end if;
  if new.sender_id = link.trainer_id then
    perform public.push_queue(link.user_id, 'client', 'message', new.id,
                              jsonb_build_object('chat_id', new.chat_id), 'chat:' || new.chat_id);
  elsif new.sender_id = link.user_id then
    perform public.push_queue(link.trainer_id, 'coach', 'message', new.id,
                              jsonb_build_object('chat_id', new.chat_id), 'chat:' || new.chat_id);
  end if;
  return null;
exception when others then
  raise warning 'Could not queue a message notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.messages_push() from public, anon, authenticated;

create trigger messages_push after insert on public.messages
  for each row execute function public.messages_push();

-- Which app the person called answers in: the trainer in Voltrix Coach, the client in Voltrix.
create function public.push_call_app(p_chat uuid, p_callee uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when c.trainer_id = p_callee then 'coach' else 'client' end
    from public.clients c where c.id = p_chat;
$$;

revoke execute on function public.push_call_app(uuid, uuid) from public, anon, authenticated;

-- A call starts ringing: the person called, for 45 seconds. Checked when the transaction that
-- started it commits, so a call that was busy at once (start_call finishes it in the same
-- transaction) never rings.
create function public.calls_push_ring()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  k public.calls;
begin
  select * into k from public.calls x where x.id = new.id;
  if not found or k.status <> 'ringing' or k.callee_id = k.caller_id then
    return null;
  end if;
  perform public.push_queue(k.callee_id, public.push_call_app(k.chat_id, k.callee_id), 'call', k.id,
                            jsonb_build_object('chat_id', k.chat_id), 'call:' || k.id,
                            'replace', interval '0 seconds', interval '45 seconds');
  return null;
exception when others then
  raise warning 'Could not queue a call notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.calls_push_ring() from public, anon, authenticated;

create constraint trigger calls_push_ring after insert on public.calls
  deferrable initially deferred
  for each row execute function public.calls_push_ring();

-- A call stops ringing. Missed, cancelled by the caller or busy: "Missed call" for the person
-- called, which replaces the ring on their phones (and stops its sound). Answered or declined on
-- one of their phones: their other phones quietly replace the ring with "Answered on another
-- device" (only phones it rang on; see push_render).
create function public.calls_push_end()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  app text;
begin
  if old.status <> 'ringing' or new.status = 'ringing' or new.callee_id = new.caller_id then
    return null;
  end if;
  app := public.push_call_app(new.chat_id, new.callee_id);
  if new.status in ('missed', 'cancelled', 'busy') then
    perform public.push_queue(new.callee_id, app, 'missed_call', new.id, jsonb_build_object('chat_id', new.chat_id),
                              'call:' || new.id, 'replace', interval '0 seconds', interval '1 day');
  elsif new.status in ('accepted', 'declined') then
    perform public.push_queue(new.callee_id, app, 'call_elsewhere', new.id, jsonb_build_object('chat_id', new.chat_id),
                              'call:' || new.id, 'replace', interval '0 seconds', interval '10 minutes');
  end if;
  return null;
exception when others then
  raise warning 'Could not queue a call notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.calls_push_end() from public, anon, authenticated;

create trigger calls_push_end after update of status on public.calls
  for each row execute function public.calls_push_end();

-- News from tell() (round 3): booked, asked for a time, cancelled, asked to train, health form
-- (trainers); the answers (clients). One per session, request or client's health form.
create function public.news_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.push_queue(
    new.person_id,
    case when new.kind in ('booking_answered', 'training_answered') then 'client' else 'coach' end,
    new.kind, new.id, '{}'::jsonb,
    case when new.kind in ('booked', 'cancelled') then 'session:' || coalesce(new.payload ->> 'session_id', new.id::text)
         when new.kind = 'health' then 'health:' || coalesce(new.client_id::text, new.id::text)
         else 'request:' || coalesce(new.payload ->> 'request_id', new.id::text) end,
    'replace', interval '0 seconds', interval '2 days');
  return null;
exception when others then
  raise warning 'Could not queue a news notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.news_push() from public, anon, authenticated;

create trigger news_push after insert on public.news
  for each row execute function public.news_push();

-- Sessions the trainer adds, moves, changes (length, place, online), cancels or removes, for
-- each linked client, one notification per save: the one session, or a summary of many (a new
-- weekly booking, a weekly booking moved, several new, several cancelled, several changed).
-- Only what the trainer did (a client's own booking or cancelling is not sent back to them, and
-- the nightly top-up of weekly bookings and new sessions added to an existing weekly booking
-- are quiet), only future sessions, and after a minute, so a few quick edits send one.
create function public.sessions_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ev jsonb;
  g record;
  person uuid;
  change text;
begin
  if me is null or not exists (select 1 from public.profiles p where p.id = me) then
    return null;
  end if;
  if tg_op = 'INSERT' then
    select jsonb_agg(jsonb_build_object('client', n.client_id, 'id', n.id, 'change', 'new', 'at', n.starts_at,
                                        'series', n.series_id))
      into ev
      from new_rows n
     where n.trainer_id = me and n.client_id is not null and n.status = 'scheduled' and n.starts_at > now()
       and (n.booked_by is null or n.booked_by = me)
       and (n.series_id is null
            or exists (select 1 from public.session_series ss where ss.id = n.series_id and ss.created_at = now()));
  elsif tg_op = 'DELETE' then
    select jsonb_agg(jsonb_build_object('client', o.client_id, 'id', o.id, 'change', 'cancelled', 'at', o.starts_at,
                                        'series', o.series_id))
      into ev
      from old_rows o
     where o.trainer_id = me and o.client_id is not null and o.status = 'scheduled' and o.starts_at > now();
  else
    select jsonb_agg(e) into ev from (
      select jsonb_build_object('client', o.client_id, 'id', o.id, 'change', 'cancelled', 'at', o.starts_at,
                                'series', o.series_id) as e
        from new_rows n join old_rows o on o.id = n.id
       where n.trainer_id = me and o.client_id is not null and o.client_id is distinct from n.client_id
         and o.status = 'scheduled' and o.starts_at > now()
      union all
      select jsonb_build_object('client', n.client_id, 'id', n.id, 'change', 'new', 'at', n.starts_at,
                                'series', n.series_id)
        from new_rows n join old_rows o on o.id = n.id
       where n.trainer_id = me and n.client_id is not null and n.client_id is distinct from o.client_id
         and n.status = 'scheduled' and n.starts_at > now()
      union all
      select jsonb_build_object('client', n.client_id, 'id', n.id,
               'change', case when n.status = 'cancelled' then 'cancelled'
                              when o.status = 'cancelled' then 'new'
                              when n.starts_at is distinct from o.starts_at then 'moved'
                              else 'changed' end,
               'at', case when n.status = 'cancelled' then o.starts_at else n.starts_at end,
               'series', n.series_id)
        from new_rows n join old_rows o on o.id = n.id
       where n.trainer_id = me and n.client_id is not null and n.client_id = o.client_id
         and (   (o.status = 'scheduled' and n.status = 'cancelled' and o.starts_at > now())
              or (o.status = 'cancelled' and n.status = 'scheduled' and n.starts_at > now())
              or (o.status = 'scheduled' and n.status = 'scheduled' and n.starts_at > now()
                  and (n.starts_at, n.duration_minutes, n.location, n.online)
                      is distinct from (o.starts_at, o.duration_minutes, o.location, o.online)))
    ) x;
  end if;
  if ev is null then
    return null;
  end if;

  for g in
    select public.uuid_or_null(e ->> 'client') as client_id,
           count(*)::integer as n,
           min((e ->> 'at')::timestamptz) as first_at,
           min(e ->> 'id') as one_id,
           min(e ->> 'change') as one_change,
           bool_and(e ->> 'change' = 'new') as all_new,
           bool_and(e ->> 'change' = 'moved') as all_moved,
           bool_and(e ->> 'change' = 'cancelled') as all_cancelled,
           bool_and(e ->> 'series' is not null) as all_series,
           count(distinct e ->> 'series')::integer as series_count,
           min(e ->> 'series') as series_id
      from jsonb_array_elements(ev) e
     group by 1
  loop
    select c.user_id into person from public.clients c
     where c.id = g.client_id and c.trainer_id = me and c.user_id is not null
       and c.status <> 'archived' and c.invite_status = 'joined';
    if person is null then
      continue;
    end if;
    if g.n = 1 then
      perform public.push_queue(person, 'client', 'session', public.uuid_or_null(g.one_id),
        jsonb_build_object('change', g.one_change, 'client_id', g.client_id, 'n', 1, 'starts_at', g.first_at),
        'session:' || g.one_id, 'later', interval '1 minute', interval '1 day');
    else
      change := case when g.all_new and g.all_series and g.series_count = 1 and tg_op = 'INSERT' then 'series'
                     when g.all_moved and g.all_series and g.series_count = 1 then 'series_moved'
                     when g.all_new then 'new_many'
                     when g.all_cancelled then 'cancelled_many'
                     else 'many' end;
      perform public.push_queue(person, 'client', 'session', null,
        jsonb_build_object('change', change, 'client_id', g.client_id, 'n', g.n, 'starts_at', g.first_at,
                           'series_id', g.series_id),
        'sessions:' || g.client_id, 'later', interval '1 minute', interval '1 day');
    end if;
    person := null;
  end loop;
  return null;
exception when others then
  raise warning 'Could not queue a session notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.sessions_push() from public, anon, authenticated;

create trigger sessions_push_insert after insert on public.sessions
  referencing new table as new_rows for each statement execute function public.sessions_push();
create trigger sessions_push_update after update on public.sessions
  referencing old table as old_rows new table as new_rows for each statement execute function public.sessions_push();
create trigger sessions_push_delete after delete on public.sessions
  referencing old table as old_rows for each statement execute function public.sessions_push();

-- A pack the trainer adds for a linked client.
create function public.session_packs_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid;
begin
  select c.user_id into person from public.clients c
   where c.id = new.client_id and c.trainer_id = new.trainer_id and c.user_id is not null
     and c.status <> 'archived' and c.invite_status = 'joined';
  if person is not null and new.trainer_id = auth.uid() then
    perform public.push_queue(person, 'client', 'pack', new.id, '{}'::jsonb, 'pack:' || new.id,
                              'replace', interval '0 seconds', interval '2 days');
  end if;
  return null;
exception when others then
  raise warning 'Could not queue a pack notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.session_packs_push() from public, anon, authenticated;

create trigger session_packs_push after insert on public.session_packs
  for each row execute function public.session_packs_push();

-- Invites: to someone who already uses Voltrix with that email (or, on a row someone left, only
-- that person), when an invite starts waiting; at most one a day from the same trainer, and never
-- between people where either has blocked the other. Answers: to the trainer, when the person
-- accepts, declines or leaves, only when the person did it (not a deleted account). Leaving also
-- declines that trainer's other waiting invites: one notification says they left.
create function public.clients_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  person uuid;
  kind text;
begin
  if new.invite_status = 'waiting' and new.user_id is null and new.status <> 'archived'
     and (tg_op = 'INSERT' or new.invited_at is distinct from old.invited_at) then
    for person in
      select new.last_user_id where new.last_user_id is not null
      union
      select u.id from auth.users u
       where new.last_user_id is null and new.email is not null
         and lower(u.email) = lower(new.email) and u.email_confirmed_at is not null
    loop
      if person <> new.trainer_id
         and not exists (select 1 from public.clients l
                          where l.trainer_id = new.trainer_id and l.user_id = person and l.status <> 'archived')
         and not exists (select 1 from public.user_blocks b
                          where (b.blocker_id = person and b.blocked_id = new.trainer_id)
                             or (b.blocker_id = new.trainer_id and b.blocked_id = person)) then
        perform public.push_queue(person, 'client', 'invite', new.id, jsonb_build_object('trainer_id', new.trainer_id),
                                  'invite:' || new.trainer_id, 'keep', interval '0 seconds', interval '3 days',
                                  interval '1 day');
      end if;
    end loop;
  end if;

  if tg_op = 'UPDATE' and new.invite_status is distinct from old.invite_status and me is not null
     and me <> new.trainer_id and exists (select 1 from public.profiles p where p.id = me) then
    kind := case when new.invite_status = 'joined' and me = new.user_id then 'joined'
                 when old.invite_status = 'waiting' and new.invite_status = 'declined' then 'declined'
                 when old.user_id is not null and new.user_id is null and new.invite_status = 'left'
                      and me = old.user_id then 'left'
            end;
    -- The decline that leaving makes (leave_trainer marks the linked row left first).
    if kind = 'declined'
       and exists (select 1 from public.clients l
                    where l.trainer_id = new.trainer_id and l.id <> new.id and l.last_user_id = me
                      and l.invite_status = 'left' and l.invite_answered_at = now()) then
      kind := null;
    end if;
    if kind is not null then
      perform public.push_queue(new.trainer_id, 'coach', kind, new.id, '{}'::jsonb, 'link:' || me, 'replace',
                                interval '0 seconds', interval '3 days');
    end if;
  end if;
  return null;
exception when others then
  raise warning 'Could not queue an invite notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.clients_push() from public, anon, authenticated;

create trigger clients_push after insert or update on public.clients
  for each row execute function public.clients_push();

-- A new weekly check-in (not changes to it): each trainer coaching the person.
create function public.check_ins_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  link record;
begin
  for link in
    select c.id, c.trainer_id from public.clients c
     where c.user_id = new.user_id and c.status <> 'archived' and c.invite_status = 'joined'
       and c.last_user_id = new.user_id
  loop
    perform public.push_queue(link.trainer_id, 'coach', 'check_in', new.id, jsonb_build_object('client_id', link.id),
                              'check_in:' || link.id, 'replace', interval '0 seconds', interval '3 days');
  end loop;
  return null;
exception when others then
  raise warning 'Could not queue a check-in notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.check_ins_push() from public, anon, authenticated;

create trigger check_ins_push after insert on public.check_ins
  for each row execute function public.check_ins_push();

-- A trainer's first reply to a check-in (not changes to it): the person.
create function public.check_in_replies_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  person uuid;
begin
  select ci.user_id into person from public.check_ins ci where ci.id = new.check_in_id;
  perform public.push_queue(person, 'client', 'check_in_reply', new.id, jsonb_build_object('trainer_id', new.trainer_id),
                            'reply:' || new.check_in_id, 'replace', interval '0 seconds', interval '3 days');
  return null;
exception when others then
  raise warning 'Could not queue a check-in reply notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.check_in_replies_push() from public, anon, authenticated;

create trigger check_in_replies_push after insert on public.check_in_replies
  for each row execute function public.check_in_replies_push();

-- The trainer changes a linked client's plan: one notification 10 minutes after the last change,
-- and at most one an hour.
create function public.plan_push()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  ids uuid[];
  link record;
begin
  if me is null then
    return null;
  end if;
  if tg_op = 'DELETE' then
    select array_agg(distinct o.client_id) into ids from old_rows o where o.trainer_id = me;
  else
    select array_agg(distinct n.client_id) into ids from new_rows n where n.trainer_id = me;
  end if;
  if ids is null then
    return null;
  end if;
  for link in
    select c.id, c.user_id from public.clients c
     where c.id = any(ids) and c.trainer_id = me and c.user_id is not null
       and c.status <> 'archived' and c.invite_status = 'joined'
  loop
    perform public.push_queue(link.user_id, 'client', 'plan', null, jsonb_build_object('client_id', link.id),
                              'plan:' || link.id, 'later', interval '10 minutes', interval '1 day', interval '1 hour');
  end loop;
  return null;
exception when others then
  raise warning 'Could not queue a plan notification: %', sqlerrm;
  return null;
end;
$$;

revoke execute on function public.plan_push() from public, anon, authenticated;

create trigger plan_items_push_insert after insert on public.plan_items
  referencing new table as new_rows for each statement execute function public.plan_push();
create trigger plan_items_push_update after update on public.plan_items
  referencing old table as old_rows new table as new_rows for each statement execute function public.plan_push();
create trigger plan_items_push_delete after delete on public.plan_items
  referencing old table as old_rows for each statement execute function public.plan_push();
create trigger plan_assignments_push_update after update on public.plan_assignments
  referencing old table as old_rows new table as new_rows for each statement execute function public.plan_push();

-- ---------- 10. The minute job ----------

-- Only where Supabase Cron is installed (the live project), so the file also builds on a plain
-- Postgres. Scheduling a job with the same name again updates it.
do $$
begin
  if exists (select 1 from pg_catalog.pg_extension where extname = 'pg_cron') then
    perform cron.schedule('push-sweep', '* * * * *', 'select public.push_sweep()');
  end if;
end;
$$;
