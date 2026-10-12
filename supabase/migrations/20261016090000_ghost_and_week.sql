-- Ghost mode and the trainer's week (Ryan, 2026-10-11).
--
--   * Ghost mode (profiles.ghost, off by default): a trainer who turns it on can't be found by anyone who
--     isn't already their client. They leave the Trainers list (list_trainers, list_trainers_v2), the
--     nearest-first order (trainer_distances), and every read of one trainer by id the client app makes
--     (it opens a trainer's profile from list_trainers). Nobody new can ask them to train
--     (training_request_check says 'unavailable', the same answer as for a trainer who isn't listed, so
--     ghost mode itself is never told apart). Booking was already for a trainer's own clients only
--     (booking_info, open_slots, book_slot), so nothing changes there. Their own clients (linked, not
--     archived) see and use everything as before; reels, stories and invite codes are not touched.
--   * The trainer's week (trainer_week): free and booked times for 7 days at a time, up to 4 weeks ahead,
--     for a trainer's linked clients and for anyone looking at a listed trainer's profile. Working hours
--     come from the trainer's booking hours; busy times are only from and to, merged where they touch or
--     overlap, never who, what, where or for how much. profiles.show_week (on by default) turns it off
--     for everyone.
--   * The trainer changes both with set_trainer_visibility(); the two columns can't be written directly.
--
-- Builds on the owner centre (20261015090000_owner_centre.sql), which re-created list_trainers and
-- trainer_distances, and on round 3 (20261011120000_round3.sql) for training_request_check. Those three
-- are re-created here with the same signature and body plus the ghost condition; a checksum guard stops
-- this migration if any of them changed since. list_trainers_v2 reads list_trainers, so it follows with
-- no change and keeps its own rules. Additive: no drops, truncates or deletes outside function bodies.

-- ---------- 0. Nothing changed underneath ----------

-- The three functions re-created in section 2 must still be what the owner centre (list_trainers,
-- trainer_distances) or round 3 (training_request_check) left: if anything changed one since, this stops
-- here, before anything else, instead of quietly undoing that change. Then start from its current body,
-- add the ghost condition, and put the new checksum (md5 of pg_proc.prosrc) here.
do $$
declare
  r record;
begin
  for r in select * from (values
      ('public.list_trainers()', 'e12aba5f43b621a6c27d094980f0f2a3'),
      ('public.trainer_distances(double precision,double precision)', '4d3b7e7f113287344721fdcd894e167c'),
      ('public.training_request_check(uuid)', 'bc059617ed8fa9e6a934ece35bbb65fb')) v(fn, sum) loop
    if md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = to_regprocedure(r.fn))) is distinct from r.sum then
      raise exception 'Ghost mode: % is not what this migration was written against. Start from its current body, add the ghost condition, and update the checksum.', r.fn;
    end if;
  end loop;
end $$;

-- ---------- 1. Two settings on the trainer's profile ----------

alter table public.profiles
  add column ghost boolean not null default false,
  add column show_week boolean not null default true;

comment on column public.profiles.ghost is
  'Ghost mode: only the trainer''s own clients can find them in Voltrix. '
  'Changed only through set_trainer_visibility().';
comment on column public.profiles.show_week is
  'Show my free and booked times: off, nobody else sees the trainer''s week. '
  'Changed only through set_trainer_visibility().';

-- The person reads their own row (the table's select grant and profiles_select_own already allow it).
-- No update grant: the columns change only through set_trainer_visibility().

-- ---------- 2. The three functions that find trainers ----------

-- Re-created, same signature and body as 20261015090000_owner_centre.sql (Release A's block rule with
-- its coaching exception, and private.listed()), plus: a trainer in ghost mode is listed only for their
-- own clients (linked, not archived). list_trainers_v2() reads this, so it follows; the client app opens
-- a trainer's profile, and tells which reel and story authors are trainers, from these two.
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
     and (not p.ghost
          or exists (select 1 from public.clients c
                      where c.user_id = auth.uid() and c.trainer_id = p.id and c.status <> 'archived'))
   order by p.full_name nulls last, p.business_name;
$$;

-- Re-created, same signature and body as 20261015090000_owner_centre.sql, plus the ghost condition.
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
           and (not p.ghost
                or exists (select 1 from public.clients c
                            where c.user_id = auth.uid() and c.trainer_id = p.id and c.status <> 'archived'))
      ) d
     order by d.km;
end;
$$;

-- Re-created, same signature and body as 20261011120000_round3.sql, plus: a trainer in ghost mode is
-- 'unavailable' to everyone but their own clients, the same answer as a trainer who isn't listed, so
-- trainer_request_state() and ask_trainer() follow with no change.
create or replace function public.training_request_check(p_trainer uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select case
           when not exists (select 1 from auth.users u where u.id = auth.uid() and u.email_confirmed_at is not null)
             then 'unconfirmed'
           when p_trainer = auth.uid() then 'self'
           when not exists (
                  select 1 from public.profiles p
                   where p.id = p_trainer and p.role = 'trainer' and p.business_name is not null
                     and public.coach_access_of(p.id))
                or exists (
                  select 1 from public.user_blocks b
                   where (b.blocker_id = auth.uid() and b.blocked_id = p_trainer)
                      or (b.blocker_id = p_trainer and b.blocked_id = auth.uid()))
                or exists (
                  select 1 from public.profiles p
                   where p.id = p_trainer and p.ghost
                     and not exists (select 1 from public.clients c
                                      where c.user_id = auth.uid() and c.trainer_id = p_trainer
                                        and c.status <> 'archived')) then 'unavailable'
           when not (select p.accepting_clients from public.profiles p where p.id = p_trainer)
                or (select count(*) from public.training_requests q
                     where q.trainer_id = p_trainer and q.status = 'pending'
                       and q.created_at > now() - interval '14 days') >= 30 then 'not_taking'
           when exists (select 1 from public.clients c where c.user_id = auth.uid() and c.status <> 'archived')
             then 'has_trainer'
           when exists (select 1 from public.training_requests q
                         where q.user_id = auth.uid() and q.status = 'pending'
                           and q.created_at > now() - interval '14 days') then 'waiting'
           when exists (
                  select 1 from public.training_requests q
                   where q.user_id = auth.uid() and q.trainer_id = p_trainer and q.status = 'declined'
                     and q.answered_at > now() - interval '30 days') then 'declined'
           when (select count(*) from public.training_requests q
                  where q.user_id = auth.uid() and q.created_at > now() - interval '24 hours') >= 3 then 'limit'
         end;
$$;

-- ---------- 3. The trainer's switches ----------

-- Turns ghost mode and "Show my free and booked times" on or off for the signed-in trainer. null leaves
-- that one as it is. Returns both as they are now: {"ghost": bool, "show_week": bool}.
create function public.set_trainer_visibility(p_ghost boolean default null, p_show_week boolean default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  p public.profiles;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select * into p from public.profiles x where x.id = me and x.role = 'trainer' for update;
  if p.id is null then
    raise exception 'Only a trainer can change this.' using errcode = '42501';
  end if;
  if p.ghost is distinct from coalesce(p_ghost, p.ghost)
     or p.show_week is distinct from coalesce(p_show_week, p.show_week) then
    update public.profiles x
       set ghost = coalesce(p_ghost, x.ghost), show_week = coalesce(p_show_week, x.show_week)
     where x.id = me
    returning * into p;
  end if;
  return jsonb_build_object('ghost', p.ghost, 'show_week', p.show_week);
end;
$$;

revoke execute on function public.set_trainer_visibility(boolean, boolean) from public, anon;
grant execute on function public.set_trainer_visibility(boolean, boolean) to authenticated;

-- ---------- 4. The trainer's week ----------

-- May the signed-in person see this trainer's week? The trainer themself always may (so the app can show
-- them what others see). Anyone else only while the trainer shows it (show_week), isn't suspended, and
-- neither has blocked the other, and then when they are the trainer's client (linked, not archived; ghost
-- mode doesn't matter) or the trainer is listed for them: list_trainers()'s rule for one trainer (a name
-- for the list, Voltrix Coach, not hidden by the owner, not in ghost mode).
create function private.week_allowed(p_trainer uuid)
returns boolean
language sql
stable
set search_path = ''
as $$
  select auth.uid() is not null
     and exists (
       select 1 from public.profiles p
        where p.id = p_trainer
          and p.role = 'trainer'
          and (p.id = auth.uid()
               or (p.show_week
                   and not private.ban_active(p.id)
                   and not exists (select 1 from public.user_blocks b
                                    where (b.blocker_id = auth.uid() and b.blocked_id = p.id)
                                       or (b.blocker_id = p.id and b.blocked_id = auth.uid()))
                   and (exists (select 1 from public.clients c
                                 where c.user_id = auth.uid() and c.trainer_id = p.id and c.status <> 'archived')
                        or (p.business_name is not null
                            and not p.ghost
                            and public.coach_access_of(p.id)
                            and private.listed(p.id))))));
$$;

revoke execute on function private.week_allowed(uuid) from public;

-- A moment as the apps read it: UTC, to the second ("2026-10-16T07:00:00Z").
create function private.utc_text(p_at timestamptz)
returns text
language sql
immutable
set search_path = ''
as $$
  select to_char(p_at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"');
$$;

revoke execute on function private.utc_text(timestamptz) from public;

-- A trainer's week, from p_from (a day on the trainer's clock; null or earlier: today) for p_days days
-- (1 to 7), up to 4 weeks ahead (p_from at most 21 days after today):
--   {"time_zone": the trainer's zone, "from": "YYYY-MM-DD",
--    "days": [{"date": "YYYY-MM-DD", "hours": [{"from", "to"}], "busy": [{"from", "to"}]}],
--    "can_book": the signed-in person can book this trainer now (booking_info())}
-- hours: the trainer's booking hours that day (none set: none). busy: sessions that aren't cancelled
-- (time the trainer blocked off too), booking requests still waiting, and the weeks of a repeat booking
-- not made yet, joined where they touch or overlap. Times are UTC; nothing before now. Never who,
-- what, where or for how much. Anyone who may not see it gets 42501 'Not available', the same whether or
-- not the trainer exists.
create function public.trainer_week(p_trainer uuid, p_from date default null, p_days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tz text;
  today date;
  d0 date;
  hrs jsonb;
  win_from timestamptz;
  win_to timestamptz;
  busy tstzmultirange;
  open_from timestamptz;
  day_from timestamptz;
  day_to timestamptz;
  d date;
  out_days jsonb := '[]';
begin
  if not private.week_allowed(p_trainer) then
    raise exception 'Not available' using errcode = '42501';
  end if;
  if p_days is null or p_days not between 1 and 7 then
    raise exception 'Show 1 to 7 days at a time.' using errcode = '22023';
  end if;
  select p.time_zone into tz from public.profiles p where p.id = p_trainer;
  today := (now() at time zone tz)::date;
  d0 := greatest(coalesce(p_from, today), today);
  if d0 > today + 21 then
    raise exception 'You can see up to 4 weeks ahead.' using errcode = '22023';
  end if;
  select b.hours into hrs from public.booking_rules b where b.trainer_id = p_trainer;
  -- From now, to the next whole minute.
  open_from := date_trunc('minute', now())
               + case when date_trunc('minute', now()) = now() then interval '0' else interval '1 minute' end;
  win_from := greatest(d0::timestamp at time zone tz, open_from);
  win_to := (d0 + p_days)::timestamp at time zone tz;
  select coalesce(range_agg(x.r), '{}'::tstzmultirange) into busy
    from (
      select tstzrange(s.starts_at, s.starts_at + make_interval(mins => s.duration_minutes)) as r
        from public.sessions s
       where s.trainer_id = p_trainer
         and s.status <> 'cancelled'
         and s.starts_at > win_from - interval '10 hours'
         and s.starts_at < win_to
         and s.starts_at + make_interval(mins => s.duration_minutes) > win_from
      union all
      select tstzrange(q.starts_at, q.starts_at + make_interval(mins => q.duration_minutes))
        from public.booking_requests q
       where q.trainer_id = p_trainer
         and q.status = 'pending'
         and q.starts_at > now()
         and q.starts_at < win_to
         and q.starts_at + make_interval(mins => q.duration_minutes) > win_from
      union all
      select tstzrange(w.at, w.at + make_interval(mins => ss.duration_minutes))
        from public.session_series ss
        left join public.clients c on c.id = ss.client_id
       cross join lateral (select d0 + k as day from generate_series(-1, p_days) k) g
       cross join lateral (select ((g.day + ss.start_time) at time zone ss.time_zone) as at) w
       where ss.trainer_id = p_trainer
         and (c.id is null or c.status <> 'archived')
         and extract(isodow from g.day) = ss.weekday
         and g.day > ss.made_until
         and g.day >= ss.starts_on
         and (ss.ends_on is null or g.day <= ss.ends_on)
         and w.at < win_to
         and w.at + make_interval(mins => ss.duration_minutes) > win_from
    ) x;
  for i in 0 .. p_days - 1 loop
    d := d0 + i;
    day_from := greatest(d::timestamp at time zone tz, open_from);
    day_to := (d + 1)::timestamp at time zone tz;
    out_days := out_days || jsonb_build_array(jsonb_build_object(
      'date', to_char(d, 'YYYY-MM-DD'),
      'hours', (
        select coalesce(jsonb_agg(jsonb_build_object('from', private.utc_text(lower(h)),
                                                     'to', private.utc_text(upper(h))) order by lower(h)), '[]')
          from unnest((
                 select range_agg(tstzrange(a.f, a.t))
                   from public.hours_on(coalesce(hrs, '[]'), extract(isodow from d)::int) x,
                        lateral (select (d + make_interval(mins => lower(x))) at time zone tz as f,
                                        (d + make_interval(mins => upper(x))) at time zone tz as t) a
                  where a.f < a.t
               ) * tstzmultirange(tstzrange(day_from, day_to))) h
         where day_from < day_to),
      'busy', (
        select coalesce(jsonb_agg(jsonb_build_object('from', private.utc_text(lower(b)),
                                                     'to', private.utc_text(upper(b))) order by lower(b)), '[]')
          from unnest(busy * tstzmultirange(tstzrange(day_from, day_to))) b
         where day_from < day_to)));
  end loop;
  return jsonb_build_object(
    'time_zone', tz,
    'from', to_char(d0, 'YYYY-MM-DD'),
    'days', out_days,
    'can_book', p_trainer <> auth.uid() and coalesce((public.booking_info(p_trainer) ->> 'can_book')::boolean, false));
end;
$$;

revoke execute on function public.trainer_week(uuid, date, integer) from public, anon;
grant execute on function public.trainer_week(uuid, date, integer) to authenticated;
