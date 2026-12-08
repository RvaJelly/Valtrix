-- Release C, file 2 of 4: phone notifications and the calendar feed in each person's language
-- (docs/worldwide/DESIGN.md 4.1, 7.2, 7.4, 15.1).
--
--   * push_devices gains formats: the region formats the phone resolved (region, hour cycle, first day of
--     the week, digits), which the phone sends for its own row with set_push_device_formats(), after it
--     registers and after every change of language or formats. The server then writes each notification
--     as that phone would show a date or a time.
--   * push_render() is re-created. Every answer it gave keeps its `data` exactly: the English words that
--     older send-push functions send as they are. The answers it sends gain an `i18n` object for the new
--     send-push (supabase/functions/send-push/localize.ts), which words the notification in the person's
--     language: for the title, the message and the subtitle, the catalogue key (server.push.*, in
--     i18n/en/server/push.json) and its arguments, null where the words need no catalogue (a person's name
--     as the title); the person's language (profiles.locale); the formats of this phone, of the account
--     (profiles.formats) and the country (profiles.country); and the zone the words already use. Dates and
--     times go in the arguments as ISO timestamps with the zone's offset, weekdays as codes (mon to sun),
--     counts as numbers, a chat message's own text clipped to 1,000 characters (send-push cuts it to 300
--     graphemes). Where today's words use a stand-in for a missing name ("A client", "Your trainer",
--     "Someone"), the key is the sentence of its own for no name, with no name argument.
--   * calendar_feed_v2() answers what calendar_feed() does as facts instead of words (each event's client
--     first name and last initial, the session's title, the trainer's first name and business name,
--     whether it is online), with the owner's language, formats, country and zone, so calendar-feed words
--     the events itself (server.calendar.*). calendar_feed() stays for the function deployed before.
--
-- Builds on 20261203100000_release_c_language.sql (profiles.locale and profiles.formats). Additive: one
-- nullable column, new functions, and push_render() with its signature and grants unchanged.

-- ---------- 0. Nothing changed underneath ----------

-- push_render() is re-created in section 4 and must still be what Release B's notifications migration
-- (20261012090000_round4_notifications.sql) left. If anything changed it since, or this file was applied
-- already, this stops here, before anything else, instead of quietly undoing that change: start from its
-- current body, add the i18n object, and put the new checksum (md5 of pg_proc.prosrc) here. The words
-- section 4 keeps come from push_trainer_name(), push_when(), push_day() and push_clip(), and the i18n
-- object reads the language and formats Release C's first file added to profiles.
do $$
begin
  if md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = to_regprocedure('public.push_render(bigint)')))
     is distinct from '5b79c0f3ecfb05a61462f583f030336a' then
    raise exception 'Release C push: public.push_render(bigint) is not what this migration was written against. Start from its current body, add the i18n object, and update the checksum.';
  end if;
  if to_regprocedure('public.push_trainer_name(uuid,boolean)') is null or to_regprocedure('public.push_when(timestamptz,text)') is null
     or to_regprocedure('public.push_day(timestamptz,text)') is null or to_regprocedure('public.push_clip(text,integer)') is null then
    raise exception 'Release C push: a helper of push_render() is missing; this migration builds on 20261012090000_round4_notifications.sql.';
  end if;
  if not exists (select 1 from information_schema.columns c
                  where c.table_schema = 'public' and c.table_name = 'profiles' and c.column_name = 'formats') then
    raise exception 'Release C push: profiles.formats is missing; this migration builds on 20261203100000_release_c_language.sql.';
  end if;
end $$;

-- ---------- 1. The formats each phone resolved ----------

alter table public.push_devices
  add column formats jsonb
    constraint push_devices_formats_check check (
      formats is null
      or (jsonb_typeof(formats) = 'object'
          and octet_length(formats::text) <= 256
          and formats - array['region', 'hourCycle', 'firstDay', 'digits'] = '{}'::jsonb));

comment on column public.push_devices.formats is
  'The region formats this phone resolved, as it sent them with set_push_device_formats(): {region, hourCycle, '
  'firstDay, digits}. Null until it sends them; the server then uses the account''s (DESIGN 4.1, 7.2).';

-- ---------- 2. A phone sends its formats ----------

-- For the caller's own device row only: a device id that is not theirs (or no longer exists) changes nothing
-- and says nothing, so no one learns whose a device is. p_formats: null clears them; otherwise an object with
-- only region ("ZA", "US", or a three-digit area code), hourCycle ("h12" or "h23"), firstDay (1 to 7, Monday
-- first) and digits (a numbering system, "latn"), each also null. Anything else is refused, with the key of the
-- refusal for the apps (DESIGN 7.9).
create function public.set_push_device_formats(p_device uuid, p_formats jsonb)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501', hint = 'vt:errors.server.generic', detail = '{}';
  end if;
  if p_formats is not null and jsonb_typeof(p_formats) = 'null' then
    p_formats := null;
  end if;
  if p_formats is not null and not (
       jsonb_typeof(p_formats) = 'object'
       and octet_length(p_formats::text) <= 256
       and p_formats - array['region', 'hourCycle', 'firstDay', 'digits'] = '{}'::jsonb
       and coalesce(jsonb_typeof(p_formats -> 'region') = 'null'
                    or (jsonb_typeof(p_formats -> 'region') = 'string' and p_formats ->> 'region' ~ '^([A-Z]{2}|[0-9]{3})$'), true)
       and coalesce(jsonb_typeof(p_formats -> 'hourCycle') = 'null'
                    or (jsonb_typeof(p_formats -> 'hourCycle') = 'string' and p_formats ->> 'hourCycle' in ('h12', 'h23')), true)
       and coalesce(jsonb_typeof(p_formats -> 'firstDay') = 'null'
                    or (jsonb_typeof(p_formats -> 'firstDay') = 'number' and p_formats ->> 'firstDay' in ('1', '2', '3', '4', '5', '6', '7')), true)
       and coalesce(jsonb_typeof(p_formats -> 'digits') = 'null'
                    or (jsonb_typeof(p_formats -> 'digits') = 'string' and p_formats ->> 'digits' ~ '^[a-z]{4,8}$'), true)) then
    raise exception 'This app sent something unexpected. Update the app and try again.'
      using errcode = '22023', hint = 'vt:errors.server.appSentSomethingUnexpected', detail = '{}';
  end if;
  update public.push_devices d
     set formats = p_formats
   where d.id = p_device and d.person_id = me
     and d.formats is distinct from p_formats;
end;
$$;

revoke execute on function public.set_push_device_formats(uuid, jsonb) from public, anon, service_role;
grant execute on function public.set_push_device_formats(uuid, jsonb) to authenticated;

-- ---------- 3. Helpers for the i18n object ----------

-- A time as an ISO timestamp on a zone's clock, with that zone's offset: "2099-10-09T07:00:00+02:00".
create function public.push_iso(p_at timestamptz, p_zone text)
returns text
language sql
stable
set search_path = ''
as $$
  select to_char(l, 'YYYY-MM-DD"T"HH24:MI:SS')
         || case when o < interval '0' then '-' else '+' end
         || to_char(case when o < interval '0' then -o else o end, 'HH24:MI')
    from (select p_at at time zone z as l, (p_at at time zone z) - (p_at at time zone 'UTC') as o
            from (select coalesce(nullif(p_zone, ''), 'Africa/Johannesburg') as z) zz) x
   where p_at is not null;
$$;

revoke execute on function public.push_iso(timestamptz, text) from public, anon, authenticated;

-- A trainer's name as push_trainer_name() gives it, or null where it gives the stand-in "Your trainer".
create function public.push_trainer_named(p_trainer uuid, p_full boolean)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case when p_full
              then coalesce(nullif(btrim(p.full_name), ''), nullif(btrim(p.business_name), ''))
              else coalesce(nullif(split_part(btrim(coalesce(p.full_name, '')), ' ', 1), ''),
                            nullif(btrim(p.business_name), '')) end
    from (select 1) one
    left join public.profiles p on p.id = p_trainer;
$$;

revoke execute on function public.push_trainer_named(uuid, boolean) from public, anon, authenticated;

-- ---------- 4. push_render() with the i18n object ----------

-- As 20261012090000_round4_notifications.sql made it, with the key and arguments of each title, message and
-- subtitle beside the words (t_key, m_key, s_key and their arguments) and the i18n object in the answer. The
-- words, and every other part of the answer, are unchanged.
create or replace function public.push_render(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  o private.push_outbox;
  d public.push_devices;
  s public.notification_settings;
  pf public.profiles;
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
  -- The words' keys (relative to server.push) and arguments; a null key: no catalogue words (a name).
  t_key text;
  t_args jsonb := '{}';
  m_key text;
  m_args jsonb := '{}';
  s_key text;
  s_args jsonb := '{}';
  -- who and coach without their stand-ins: null where the words say "A client", "Someone" or "Your trainer".
  who_named text;
  coach_named text;
  pick text;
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
  select * into pf from public.profiles x where x.id = o.person_id;
  zone := coalesce(d.time_zone, pf.time_zone, 'Africa/Johannesburg');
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
    if o.app = 'coach' then
      if nullif(btrim(concat_ws(' ', m.first_name, m.last_name)), '') is null and m.person_name is null then
        t_key := 'title.client';
      end if;
    elsif public.push_trainer_named(m.trainer_id, true) is null then
      t_key := 'title.trainer';
    end if;
    select count(*) into n from public.messages x
     where x.chat_id = m.chat_id and x.sender_id = m.sender_id and x.read_at is null and x.kind <> 'call';
    if not coalesce(s.message_text, true) then
      msg := case when n > 1 then n || ' new messages' else 'New message' end;
      if n > 1 then
        m_key := 'chat.newMessages';
        m_args := jsonb_build_object('count', n);
      else
        m_key := 'chat.newMessage';
      end if;
    else
      -- Voice notes don't exist yet; when they come, the notification never carries the audio.
      msg := case when m.kind = 'image' and nullif(btrim(coalesce(m.body, '')), '') is null then 'Photo'
                  when m.kind = 'image' then 'Photo: ' || public.push_clip(m.body, 280)
                  when m.kind in ('voice', 'audio') then 'Voice message'
                  when coalesce(m.shared_reel, false) then 'Shared a reel'
                  when m.kind = 'text' and nullif(btrim(coalesce(m.body, '')), '') is not null
                    then public.push_clip(m.body, 300)
                  else 'New message' end;
      if m.kind = 'image' and nullif(btrim(coalesce(m.body, '')), '') is null then
        m_key := 'chat.photo';
      elsif m.kind = 'image' then
        m_key := 'chat.photoCaption';
        m_args := jsonb_build_object('caption', public.push_clip(m.body, 1000));
      elsif m.kind in ('voice', 'audio') then
        m_key := 'chat.voice';
      elsif coalesce(m.shared_reel, false) then
        m_key := 'chat.reel';
      elsif m.kind = 'text' and nullif(btrim(coalesce(m.body, '')), '') is not null then
        m_key := 'chat.text';
        m_args := jsonb_build_object('text', public.push_clip(m.body, 1000));
      else
        m_key := 'chat.newMessage';
      end if;
      if n > 1 then
        sub := n || ' new messages';
        s_key := 'chat.newMessages';
        s_args := jsonb_build_object('count', n);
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
    if k.caller_id = k.trainer_id then
      if public.push_trainer_named(k.trainer_id, true) is null then
        t_key := 'title.trainer';
      end if;
    elsif nullif(btrim(concat_ws(' ', k.first_name, k.last_name)), '') is null and k.person_name is null then
      t_key := 'title.client';
    end if;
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
      m_key := case when k.video then 'call.incomingVideo' else 'call.incomingVoice' end;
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
      m_key := case when k.video then 'call.missedVideo' else 'call.missedVoice' end;
      channel := 'missed_calls_v1';
    else
      if not exists (select 1 from private.push_outbox x
                      where x.device_id = o.device_id and x.tag = o.tag and x.kind = 'call' and x.state = 'sent') then
        return jsonb_build_object('id', p_id, 'skip', 'not_rung');
      end if;
      msg := case when k.status = 'declined' then 'Declined on another device' else 'Answered on another device' end;
      m_key := case when k.status = 'declined' then 'call.declinedElsewhere' else 'call.answeredElsewhere' end;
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
    -- ask_trainer() stores "Someone" as the name of a person who has none (round3.sql:2410).
    who_named := coalesce(nullif(btrim(nw.client_first), ''),
                          case when btrim(coalesce(nw.payload ->> 'name', '')) <> 'Someone'
                               then nullif(split_part(btrim(coalesce(nw.payload ->> 'name', '')), ' ', 1), '') end);
    coach := public.push_trainer_name(public.uuid_or_null(nw.payload ->> 'trainer_id'), false);
    coach_named := public.push_trainer_named(public.uuid_or_null(nw.payload ->> 'trainer_id'), false);
    starts := case when nw.payload ? 'starts_at' then (nw.payload ->> 'starts_at')::timestamptz end;
    -- About a time that has passed: no longer worth a notification.
    if nw.kind in ('booked', 'requested', 'cancelled', 'booking_answered') and starts <= now() then
      return jsonb_build_object('id', p_id, 'skip', 'expired');
    end if;
    m_args := jsonb_strip_nulls(jsonb_build_object('when', public.push_iso(starts, zone)));
    if nw.kind in ('booking_answered', 'training_answered') then
      pick := case when coach_named is null then 'noName' else 'named' end;
      if coach_named is not null then
        m_args := m_args || jsonb_build_object('name', coach_named);
      end if;
    else
      pick := case when who_named is null then 'noName' else 'named' end;
      if who_named is not null then
        m_args := m_args || jsonb_build_object('name', who_named);
      end if;
    end if;
    if nw.kind = 'booked' then
      title := 'New booking';
      msg := who || ' booked ' || public.push_when(starts, zone) || '.';
      url := '/sessions/' || (nw.payload ->> 'session_id');
      t_key := 'title.newBooking';
      m_key := 'booked.' || pick;
    elsif nw.kind = 'requested' then
      title := 'Time requested';
      msg := who || ' asked for ' || public.push_when(starts, zone) || '. Approve or decline.';
      url := '/requests';
      t_key := 'title.timeRequested';
      m_key := 'requested.' || pick;
    elsif nw.kind = 'cancelled' then
      title := 'Session cancelled';
      msg := who || ' cancelled ' || public.push_when(starts, zone) || '.';
      url := '/sessions/' || (nw.payload ->> 'session_id');
      t_key := 'title.sessionCancelled';
      m_key := 'cancelled.' || pick;
    elsif nw.kind = 'training_request' then
      title := 'Request to train';
      msg := who || ' asked to train with you.';
      url := '/requests';
      t_key := 'title.requestToTrain';
      m_key := 'trainingRequest.' || pick;
    elsif nw.kind = 'health' then
      title := 'Health form';
      msg := who || case nw.payload ->> 'change'
                      when 'delete' then ' removed their health form.'
                      when 'update' then ' changed their health form.'
                      else ' filled in their health form.' end;
      url := '/clients/' || nw.client_id || case when nw.payload ->> 'change' = 'delete' then '' else '/health' end;
      t_key := 'title.healthForm';
      m_key := case nw.payload ->> 'change' when 'delete' then 'health.removed.' when 'update' then 'health.changed.'
                    else 'health.filled.' end || pick;
    elsif nw.kind = 'booking_answered' then
      if coalesce((nw.payload ->> 'approved')::boolean, false) then
        title := 'Booking approved';
        msg := coach || ' approved ' || public.push_when(starts, zone) || '.';
        url := '/plan?view=sessions';
        t_key := 'title.bookingApproved';
        m_key := 'bookingApproved.' || pick;
      else
        title := 'Time not available';
        msg := coach || ' can’t do ' || public.push_when(starts, zone) || '. Pick another time.';
        url := '/book?trainer=' || (nw.payload ->> 'trainer_id');
        t_key := 'title.timeNotAvailable';
        m_key := 'bookingDeclined.' || pick;
      end if;
    else
      if coalesce((nw.payload ->> 'accepted')::boolean, false) then
        title := 'Request accepted';
        msg := coach || ' accepted your request. You’re connected.';
        url := case when nw.client_id is not null then '/chat/' || nw.client_id else '/' end;
        chat := nw.client_id;
        t_key := 'title.requestAccepted';
        m_key := 'requestAccepted.' || pick;
      else
        title := 'Request not accepted';
        msg := coach || ' can’t take you on right now. You can ask another trainer.';
        url := '/trainers';
        t_key := 'title.requestNotAccepted';
        m_key := 'requestDeclined.' || pick;
      end if;
    end if;

  elsif o.kind = 'session' then
    select * into cl from public.clients c where c.id = public.uuid_or_null(o.payload ->> 'client_id');
    if not found or cl.user_id is distinct from o.person_id or cl.status = 'archived' then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    coach := public.push_trainer_name(cl.trainer_id, false);
    coach_named := public.push_trainer_named(cl.trainer_id, false);
    pick := case when coach_named is null then 'noName' else 'named' end;
    m_args := jsonb_strip_nulls(jsonb_build_object('name', coach_named));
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
      m_args := m_args || jsonb_build_object('when', public.push_iso(se.starts_at, zone));
      if change = 'new' then
        title := 'New session';
        msg := coach || ' booked you in for ' || public.push_when(se.starts_at, zone) || '.';
        t_key := 'title.newSession';
        m_key := 'session.new.' || pick;
      elsif change = 'moved' then
        title := 'Session moved';
        msg := coach || ' moved your session to ' || public.push_when(se.starts_at, zone) || '.';
        t_key := 'title.sessionMoved';
        m_key := 'session.moved.' || pick;
      else
        title := 'Session updated';
        msg := coach || ' updated your session on ' || public.push_when(se.starts_at, zone) || '.';
        t_key := 'title.sessionUpdated';
        m_key := 'session.changed.' || pick;
      end if;
    elsif change = 'cancelled' then
      if exists (select 1 from public.sessions x where x.id = o.ref and x.status = 'scheduled' and x.client_id = cl.id) then
        return jsonb_build_object('id', p_id, 'skip', 'undone');
      end if;
      title := 'Session cancelled';
      msg := coach || ' cancelled your session on '
             || public.push_when((o.payload ->> 'starts_at')::timestamptz, zone) || '.';
      t_key := 'title.sessionCancelled';
      m_key := 'session.cancelled.' || pick;
      m_args := m_args || jsonb_strip_nulls(jsonb_build_object('when', public.push_iso((o.payload ->> 'starts_at')::timestamptz, zone)));
    elsif change in ('series', 'series_moved') then
      select * into sr from public.session_series x where x.id = public.uuid_or_null(o.payload ->> 'series_id');
      select min(x.starts_at) into first_at from public.sessions x
       where x.series_id = sr.id and x.client_id = cl.id and x.status = 'scheduled' and x.starts_at > now();
      if sr.id is null or first_at is null then
        return jsonb_build_object('id', p_id, 'skip', 'gone');
      end if;
      m_args := m_args || jsonb_build_object(
        'weekday', (array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'])[extract(isodow from first_at at time zone zone)::integer],
        'first', public.push_iso(first_at, zone));
      if change = 'series' then
        title := 'Weekly sessions';
        msg := coach || ' booked you in every ' || to_char(first_at at time zone zone, 'FMDay')
               || ' at ' || to_char(first_at at time zone zone, 'HH24:MI')
               || ', from ' || public.push_day(first_at, zone) || '.';
        t_key := 'title.weeklySessions';
        m_key := 'series.new.' || pick;
      else
        title := 'Weekly sessions moved';
        msg := coach || ' moved your weekly sessions to ' || to_char(first_at at time zone zone, 'FMDay')
               || ' at ' || to_char(first_at at time zone zone, 'HH24:MI')
               || ', from ' || public.push_day(first_at, zone) || '.';
        t_key := 'title.weeklySessionsMoved';
        m_key := 'series.moved.' || pick;
      end if;
    elsif change = 'new_many' then
      title := 'New sessions';
      msg := coach || ' booked you in for ' || n || ' sessions, from '
             || public.push_day((o.payload ->> 'starts_at')::timestamptz, zone) || '.';
      t_key := 'title.newSessions';
      m_key := 'sessions.new.' || pick;
      m_args := m_args || jsonb_strip_nulls(jsonb_build_object(
        'count', n, 'first', public.push_iso((o.payload ->> 'starts_at')::timestamptz, zone)));
    elsif change = 'cancelled_many' then
      title := 'Sessions cancelled';
      msg := coach || ' cancelled ' || n || ' sessions, from '
             || public.push_day((o.payload ->> 'starts_at')::timestamptz, zone) || '.';
      t_key := 'title.sessionsCancelled';
      m_key := 'sessions.cancelled.' || pick;
      m_args := m_args || jsonb_strip_nulls(jsonb_build_object(
        'count', n, 'first', public.push_iso((o.payload ->> 'starts_at')::timestamptz, zone)));
    else
      title := 'Sessions updated';
      msg := coach || ' changed ' || n || ' of your sessions.';
      t_key := 'title.sessionsUpdated';
      m_key := 'sessions.changed.' || pick;
      m_args := m_args || jsonb_build_object('count', n);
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
    coach_named := public.push_trainer_named(pk.trainer_id, false);
    t_key := 'title.newPack';
    m_key := case when coach_named is null then 'pack.noName' else 'pack.named' end;
    m_args := jsonb_strip_nulls(jsonb_build_object('name', coach_named, 'count', pk.sessions_total));

  elsif o.kind = 'plan' then
    select * into cl from public.clients c where c.id = public.uuid_or_null(o.payload ->> 'client_id');
    if not found or cl.user_id is distinct from o.person_id or cl.status = 'archived' then
      return jsonb_build_object('id', p_id, 'skip', 'unlinked');
    end if;
    title := 'Your plan';
    msg := public.push_trainer_name(cl.trainer_id, false) || ' updated your training plan.';
    url := '/plan';
    coach_named := public.push_trainer_named(cl.trainer_id, false);
    t_key := 'title.yourPlan';
    m_key := case when coach_named is null then 'plan.noName' else 'plan.named' end;
    m_args := jsonb_strip_nulls(jsonb_build_object('name', coach_named));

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
    who_named := nullif(btrim(cl.first_name), '');
    t_key := 'title.weeklyCheckIn';
    m_key := case when who_named is null then 'checkIn.noName' else 'checkIn.named' end;
    m_args := jsonb_strip_nulls(jsonb_build_object('name', who_named));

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
    coach_named := public.push_trainer_named(rp.trainer_id, false);
    t_key := 'title.checkInReply';
    m_key := case when coach_named is null then 'checkInReply.noName' else 'checkInReply.named' end;
    m_args := jsonb_strip_nulls(jsonb_build_object('name', coach_named));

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
    who_named := nullif(btrim(cl.first_name), '');
    t_key := case o.kind when 'joined' then 'title.newClient' when 'declined' then 'title.inviteDeclined'
                         else 'title.clientLeft' end;
    m_key := o.kind || case when who_named is null then '.noName' else '.named' end;
    m_args := jsonb_strip_nulls(jsonb_build_object('name', who_named));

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
    coach_named := public.push_trainer_named(cl.trainer_id, false);
    t_key := 'title.inviteToTrain';
    m_key := case when coach_named is null then 'invite.noName' else 'invite.named' end;
    m_args := jsonb_strip_nulls(jsonb_build_object('name', coach_named));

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
        'push', 1, 'app', o.app, 'kind', o.kind, 'url', url, 'chatId', chat, 'callId', call_ref))::text)),
    -- For the new send-push only (it drops this before sending): the same words by key, and whose they are.
    'i18n', jsonb_build_object(
      'title', case when t_key is not null then jsonb_build_array('server.push.' || t_key, t_args) end,
      'message', case when m_key is not null then jsonb_build_array('server.push.' || m_key, m_args) end,
      'subtitle', case when s_key is not null then jsonb_build_array('server.push.' || s_key, s_args) end,
      'locale', pf.locale,
      'device', d.formats,
      'account', pf.formats,
      'country', pf.country,
      'zone', zone));
end;
$$;

revoke execute on function public.push_render(bigint) from public, anon, authenticated;

-- ---------- 5. The calendar feed as facts ----------

-- As calendar_feed() (20261011120000_round3.sql), the same token rules and the same sessions, with facts where
-- it has words: calendar-feed words them in the owner's language (server.calendar.*). Per event: `as` is
-- "trainer" for the owner's own sessions (with client_first and client_initial when a client is booked, else the
-- session's title) and "client" for sessions with their trainer (trainer_first, business_name); online, and the
-- place the trainer typed. Service role only, like calendar_feed().
create function public.calendar_feed_v2(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  f private.calendar_feeds;
  p public.profiles;
  events jsonb;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return null;
  end if;
  select * into f from private.calendar_feeds x where x.token = p_token;
  if f.user_id is null then
    return null;
  end if;
  if f.last_used_at is null or f.last_used_at < now() - interval '1 hour' then
    update private.calendar_feeds x set last_used_at = now() where x.user_id = f.user_id;
  end if;
  select * into p from public.profiles x where x.id = f.user_id;
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', e.id,
           'starts_at', e.starts_at,
           'minutes', e.duration_minutes,
           'as', e.side,
           'client_first', e.client_first,
           'client_initial', e.client_initial,
           'title', e.title,
           'trainer_first', e.trainer_first,
           'business_name', e.business_name,
           'online', coalesce(e.online, false),
           'location', e.location,
           'updated_at', e.updated_at) order by e.starts_at, e.id), '[]'::jsonb)
    into events
    from (
      select x.*
        from (
          select s.id, s.starts_at, s.duration_minutes, s.online, s.location, s.updated_at, 'trainer' as side,
                 c.first_name as client_first,
                 case when c.id is not null then left(nullif(btrim(c.last_name), ''), 1) end as client_initial,
                 case when c.id is null then s.title end as title,
                 null::text as trainer_first, null::text as business_name
            from public.sessions s
            left join public.clients c on c.id = s.client_id
           where s.trainer_id = f.user_id
             and s.status <> 'cancelled'
             and s.starts_at >= now() - interval '60 days'
             and s.starts_at < now() + interval '400 days'
          union all
          select s.id, s.starts_at, s.duration_minutes, s.online, s.location, s.updated_at, 'client' as side,
                 null::text, null::text, null::text,
                 nullif(split_part(btrim(coalesce(tp.full_name, '')), ' ', 1), ''), tp.business_name
            from public.sessions s
            join public.clients c on c.id = s.client_id
            join public.profiles tp on tp.id = s.trainer_id
           where c.user_id = f.user_id
             and c.status <> 'archived'
             and s.trainer_id <> f.user_id
             and s.status <> 'cancelled'
             and s.starts_at >= now() - interval '60 days'
             and s.starts_at < now() + interval '400 days'
        ) x
       order by x.starts_at, x.id
       limit 2000
    ) e;
  return jsonb_build_object(
    'app', case when p.role = 'trainer' then 'coach' else 'client' end,
    'locale', p.locale,
    'formats', p.formats,
    'country', p.country,
    'time_zone', p.time_zone,
    'events', events);
end;
$$;

revoke execute on function public.calendar_feed_v2(text) from public, anon, authenticated;
grant execute on function public.calendar_feed_v2(text) to service_role;
