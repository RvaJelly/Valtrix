-- Steps counted by the phone (docs/worldwide/PLAN.md, Train H, H1). On an Android phone Voltrix reads each day's
-- step total from Health Connect and saves it here, so the steps habit fills in by itself; typing stays, as the
-- fallback and as a correction.
--
--   * habit_days gains steps_source ('manual', the default, or 'health': where the day's steps came from) and
--     steps_synced_at (when the phone last saved them). Every existing row reads 'manual', as it was typed.
--   * sync_health_steps(p_days, p_force_days) saves the phone's daily totals: [{ "day": "2026-12-17", "steps":
--     6420 }, ...], 1 to 31 days, each from 31 days ago to tomorrow (the same window as log_habit and the row rules),
--     0 to 200 000 steps. A day whose steps were typed (steps_source 'manual' with more than 0 steps) keeps them
--     unless that day is in p_force_days ("Use my phone's count"). A row with 0 steps (one made by logging water or
--     sleep, or nothing typed yet) takes the phone's count. Answers the rows of the days sent, oldest first.
--   * log_habit() is re-created with the same signature, the same answers and the same refusals (now with their
--     vt: hints, DESIGN 7.9), and one change: a steps value typed or added sets steps_source to 'manual'. It runs as
--     its owner now (the person's update grant does not name steps_source) and writes only the caller's row.
--   * client_habits() is re-created with the same arguments and rules, and returns the two new columns after the
--     old ones (a build from before ignores them, DESIGN 15.4). The client's own reads are plain selects, which see
--     the columns through the existing grant.
--
-- Whether a phone is connected lives on the phone, not here. Additive (DESIGN 15.2): two defaulted or nullable
-- columns, one new function, two re-created under the guard below. No data changes.

-- ---------- 0. Nothing changed underneath ----------

-- log_habit() and client_habits() must still be what 20261009220000_training_progress_habits.sql made: if anything
-- changed one since, this stops here, with nothing changed, instead of quietly undoing that change. Then start from
-- its current body, add what section 2 adds, and put the new checksum (md5 of pg_proc.prosrc) here.
do $$
declare
  r record;
begin
  for r in select * from (values
      ('public.log_habit(date,text,integer,boolean)', '03ba9a3ef780a115085f15cc1d9701a6'),
      ('public.client_habits(uuid,date,date)', '5b18c10f54dc4db0481474f0f04adf67')) v(fn, sum) loop
    if md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = to_regprocedure(r.fn))) is distinct from r.sum then
      raise exception 'Health steps: % is not what this migration was written against. Start from its current body, add steps_source, and update the checksum.', r.fn;
    end if;
  end loop;
end $$;

-- ---------- 1. Where a day's steps came from ----------

alter table public.habit_days
  add column steps_source text not null default 'manual' check (steps_source in ('manual', 'health')),
  add column steps_synced_at timestamptz;

comment on column public.habit_days.steps_source is
  'Where the day''s steps came from: manual (typed in the app, the default) or health (the phone''s count from Health Connect, saved by sync_health_steps).';
comment on column public.habit_days.steps_synced_at is
  'When the phone last saved the day''s steps from Health Connect; null when it never did.';

-- The apps write habit rows through the functions below; the plain insert and update grants keep their columns, so a
-- person cannot mark typed steps as the phone's.

-- ---------- 2. Typing and the phone's count ----------

-- As 20261009220000_training_progress_habits.sql made it, with steps_source set to 'manual' when steps are typed or
-- added, and the refusals' vt: hints. It runs as its owner now, because the person's own update grant does not
-- name steps_source; so it writes the caller's row by auth.uid() itself, and checks the window the row rules check.
create or replace function public.log_habit(p_day date, p_habit text, p_amount int, p_add boolean default true)
returns public.habit_days
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  saved public.habit_days;
  amount int;
begin
  if me is null then
    raise exception 'Not signed in' using errcode = '42501', hint = 'vt:errors.server.generic', detail = '{}';
  end if;
  if p_day is null or p_habit is null or p_habit not in ('water', 'steps', 'sleep') or p_amount is null then
    raise exception 'That habit can''t be saved.' using errcode = '22023', hint = 'vt:errors.server.habitCantSaved', detail = '{}';
  end if;
  if p_day not between (now() at time zone 'utc')::date - 31 and (now() at time zone 'utc')::date + 1 then
    raise exception 'Habits can be logged for the last month only.'
      using errcode = '22023', hint = 'vt:errors.server.habitsLoggedLastMonth', detail = '{}';
  end if;
  -- Kept within the habit's range first, so adding can't overflow.
  amount := least(greatest(p_amount, -200000), 200000);
  insert into public.habit_days as h (user_id, day, water_ml, steps, sleep_minutes, steps_source)
  values (
    me,
    p_day,
    case when p_habit = 'water' then least(greatest(amount, 0), 20000) else 0 end,
    case when p_habit = 'steps' then least(greatest(amount, 0), 200000) else 0 end,
    case when p_habit = 'sleep' then least(greatest(amount, 0), 1440) end,
    'manual'
  )
  on conflict (user_id, day) do update set
    water_ml = case
      when p_habit <> 'water' then h.water_ml
      when p_add then least(greatest(h.water_ml + amount, 0), 20000)
      else least(greatest(amount, 0), 20000)
    end,
    steps = case
      when p_habit <> 'steps' then h.steps
      when p_add then least(greatest(h.steps + amount, 0), 200000)
      else least(greatest(amount, 0), 200000)
    end,
    sleep_minutes = case
      when p_habit <> 'sleep' then h.sleep_minutes
      when p_add then least(greatest(coalesce(h.sleep_minutes, 0) + amount, 0), 1440)
      else least(greatest(amount, 0), 1440)
    end,
    steps_source = case when p_habit = 'steps' then 'manual' else h.steps_source end
  returning h.* into saved;
  return saved;
end;
$$;

revoke execute on function public.log_habit(date, text, int, boolean) from public, anon;
grant execute on function public.log_habit(date, text, int, boolean) to authenticated;

-- The phone's daily step totals from Health Connect, for the signed-in person. Refuses the whole list, with nothing
-- saved, when anything in it is out of shape or out of range.
create function public.sync_health_steps(p_days jsonb, p_force_days date[] default '{}')
returns setof public.habit_days
language plpgsql
security definer
set search_path = ''
as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  e jsonb;
  v_day date;
  v_steps int;
  seen date[] := '{}';
begin
  -- Only signed-in people may call it (the grants below); without a person there is nothing to save.
  if me is null then
    return;
  end if;
  if p_days is null or jsonb_typeof(p_days) <> 'array' or jsonb_array_length(p_days) not between 1 and 31 then
    raise exception 'This app sent something unexpected. Update the app and try again.'
      using errcode = '22023', hint = 'vt:errors.server.appSentSomethingUnexpected', detail = '{}';
  end if;
  for e in select value from jsonb_array_elements(p_days) loop
    if jsonb_typeof(e) <> 'object'
       or jsonb_typeof(e -> 'day') is distinct from 'string'
       or (e ->> 'day') !~ '^\d{4}-\d{2}-\d{2}$'
       or jsonb_typeof(e -> 'steps') is distinct from 'number'
       or (e ->> 'steps') !~ '^\d{1,6}$' then
      raise exception 'This app sent something unexpected. Update the app and try again.'
        using errcode = '22023', hint = 'vt:errors.server.appSentSomethingUnexpected', detail = '{}';
    end if;
    begin
      v_day := (e ->> 'day')::date;
    exception when others then
      raise exception 'This app sent something unexpected. Update the app and try again.'
        using errcode = '22023', hint = 'vt:errors.server.appSentSomethingUnexpected', detail = '{}';
    end;
    v_steps := (e ->> 'steps')::int;
    if v_steps not between 0 and 200000 or v_day = any (seen) then
      raise exception 'This app sent something unexpected. Update the app and try again.'
        using errcode = '22023', hint = 'vt:errors.server.appSentSomethingUnexpected', detail = '{}';
    end if;
    if v_day not between today - 31 and today + 1 then
      raise exception 'Habits can be logged for the last month only.'
        using errcode = '22023', hint = 'vt:errors.server.habitsLoggedLastMonth', detail = '{}';
    end if;
    seen := seen || v_day;
  end loop;

  insert into public.habit_days as h (user_id, day, steps, steps_source, steps_synced_at)
  select me, (x ->> 'day')::date, (x ->> 'steps')::int, 'health', now()
    from jsonb_array_elements(p_days) x
  on conflict (user_id, day) do update set
    steps = excluded.steps,
    steps_source = 'health',
    steps_synced_at = excluded.steps_synced_at
  where not (h.steps_source = 'manual' and h.steps > 0)
     or h.day = any (coalesce(p_force_days, '{}'));

  return query
    select h.* from public.habit_days h
     where h.user_id = me and h.day = any (seen)
     order by h.day;
end;
$$;

revoke execute on function public.sync_health_steps(jsonb, date[]) from public, anon;
grant execute on function public.sync_health_steps(jsonb, date[]) to authenticated;

-- ---------- 3. The trainer's read (Voltrix Coach) ----------

-- As 20261009220000_training_progress_habits.sql made it, with the two new columns last. A new return type needs
-- the function dropped first; the same grants follow.
drop function public.client_habits(uuid, date, date);
create function public.client_habits(p_client uuid, p_from date, p_to date)
returns table (
  day date,
  water_ml int,
  steps int,
  sleep_minutes int,
  steps_source text,
  steps_synced_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select h.day, h.water_ml, h.steps, h.sleep_minutes, h.steps_source, h.steps_synced_at
    from public.habit_days h
   where h.user_id = (select public.coached_user(p_client))
     and p_to >= p_from
     and p_to - p_from <= 92
     and h.day between p_from and p_to
   order by h.day;
$$;

revoke execute on function public.client_habits(uuid, date, date) from public, anon;
grant execute on function public.client_habits(uuid, date, date) to authenticated;
