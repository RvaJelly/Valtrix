-- Release C, file 3 of 4: content shown by key (docs/worldwide/DESIGN.md 7.7, 15.1).
--
--   * exercises gains key: the catalogue key (content.exercises.<key>, i18n/en/content/exercises.json) of each of
--     the 50 exercises of the built-in library, so the apps show the library in the reader's language. It is set
--     here for those 50 rows only, each found by trainer_id is null and its English name, the way the library's
--     unique index finds it (20261007170000_exercises_and_workouts.sql:16). A trainer's own exercise keeps no key,
--     whatever its name: a trainer may call their own exercise "Barbell squat" or even "Back Squat" (:57), and it
--     shows as they typed it. The English names never change, and the Voltrix templates still find their exercises
--     by them. Nobody but this file writes the column: the apps' insert and update grants name their columns, and
--     key is not one of them.
--   * use_voltrix_template_v2() copies a Voltrix template as use_voltrix_template() does (round2.sql:1134-1201),
--     by calling it, and then writes the texts the app passes in the trainer's language (p_texts, which the apps
--     build from content.templates.* with lib/content.ts templateTexts()) over the English copy, field by field:
--     the program's name and description, each workout's name and notes, and each exercise's reps and notes,
--     matched by position. A field the app does not pass, or passes blank or not as text, keeps its English.
--     Texts made for another template, or for a template whose shape the app no longer matches, change nothing.
--     Without p_texts it is use_voltrix_template() exactly: the same rows, the same answer, the same refusals.
--     The exercise join stays on the English names. Once copied, the program and its workouts are the trainer's
--     own text, in the language they were copied in (DESIGN 7.7).
--
-- Builds on Release C's first file (20261203100000_release_c_language.sql). Additive: one nullable column, one
-- new function; the only data written is exercises.key on the 50 library rows (DESIGN 15.2).

-- ---------- 1. The guard, then the library's keys ----------

-- One statement, so a stop leaves nothing behind however the file is applied. It stops, with nothing changed:
--   * when use_voltrix_template() is not what this file was written against (md5 of pg_proc.prosrc), since
--     use_voltrix_template_v2() relies on the rows it makes (start from its current body, check section 2 still
--     matches it, and put the new checksum here);
--   * when exercises.key exists already (this file was applied);
--   * unless each of the 50 names below matches exactly one row of the built-in library.
-- Then it adds the column and sets the 50 keys.
do $$
declare
  library jsonb := '{
    "barbellBenchPress": "Barbell Bench Press",
    "inclineDumbbellPress": "Incline Dumbbell Press",
    "dumbbellFly": "Dumbbell Fly",
    "pushUp": "Push-Up",
    "cableCrossover": "Cable Crossover",
    "chestPressMachine": "Chest Press Machine",
    "pullUp": "Pull-Up",
    "latPulldown": "Lat Pulldown",
    "barbellRow": "Barbell Row",
    "oneArmDumbbellRow": "One-Arm Dumbbell Row",
    "seatedCableRow": "Seated Cable Row",
    "deadlift": "Deadlift",
    "overheadPress": "Overhead Press",
    "seatedDumbbellShoulderPress": "Seated Dumbbell Shoulder Press",
    "lateralRaise": "Lateral Raise",
    "facePull": "Face Pull",
    "rearDeltFly": "Rear Delt Fly",
    "barbellCurl": "Barbell Curl",
    "dumbbellHammerCurl": "Dumbbell Hammer Curl",
    "tricepPushdown": "Tricep Pushdown",
    "overheadTricepExtension": "Overhead Tricep Extension",
    "benchDip": "Bench Dip",
    "backSquat": "Back Squat",
    "frontSquat": "Front Squat",
    "gobletSquat": "Goblet Squat",
    "legPress": "Leg Press",
    "walkingLunge": "Walking Lunge",
    "bulgarianSplitSquat": "Bulgarian Split Squat",
    "legExtension": "Leg Extension",
    "lyingLegCurl": "Lying Leg Curl",
    "standingCalfRaise": "Standing Calf Raise",
    "romanianDeadlift": "Romanian Deadlift",
    "hipThrust": "Hip Thrust",
    "gluteBridge": "Glute Bridge",
    "cableKickback": "Cable Kickback",
    "plank": "Plank",
    "sidePlank": "Side Plank",
    "hangingLegRaise": "Hanging Leg Raise",
    "cableCrunch": "Cable Crunch",
    "russianTwist": "Russian Twist",
    "deadBug": "Dead Bug",
    "kettlebellSwing": "Kettlebell Swing",
    "burpee": "Burpee",
    "thruster": "Thruster",
    "farmersCarry": "Farmer''s Carry",
    "treadmillRun": "Treadmill Run",
    "rowingMachine": "Rowing Machine",
    "stationaryBike": "Stationary Bike",
    "jumpRope": "Jump Rope",
    "mountainClimber": "Mountain Climber"
  }';
  problem text;
  done integer;
begin
  if md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = to_regprocedure('public.use_voltrix_template(uuid,text,uuid)')))
     is distinct from 'c062770ae04d9d73b5feec0f286929a4' then
    raise exception 'Release C content: public.use_voltrix_template(uuid,text,uuid) is not what this migration was written against. Check that use_voltrix_template_v2() still matches the rows it makes, and update the checksum.';
  end if;
  if exists (select 1 from information_schema.columns c
              where c.table_schema = 'public' and c.table_name = 'exercises' and c.column_name = 'key') then
    raise exception 'Release C content: exercises.key exists already; this migration was applied.';
  end if;
  if (select count(*) from jsonb_object_keys(library)) <> 50 then
    raise exception 'Release C content: the library list does not hold 50 exercises.';
  end if;
  select string_agg(format('%s (%s)', l.value, (select count(*) from public.exercises e
                                                   where e.trainer_id is null and lower(e.name) = lower(l.value))),
                    ', ' order by l.key)
    into problem
    from jsonb_each_text(library) l
   where (select count(*) from public.exercises e where e.trainer_id is null and lower(e.name) = lower(l.value)) <> 1;
  if problem is not null then
    raise exception 'Release C content: these exercises of the built-in library do not match exactly one row (rows found): %. Nothing was changed.', problem;
  end if;

  alter table public.exercises
    add column key text
      constraint exercises_key_key unique
      constraint exercises_key_check check (key is null or (trainer_id is null and key ~ '^[a-z][a-zA-Z0-9]{0,63}$'));
  comment on column public.exercises.key is
    'The catalogue key (content.exercises.<key>) of an exercise of the built-in library, which the apps show in the reader''s language; null for every other exercise, which shows its name as typed. Set by 20261203120000_release_c_content.sql only.';

  update public.exercises e
     set key = l.key
    from jsonb_each_text(library) l
   where e.trainer_id is null and lower(e.name) = lower(l.value);
  get diagnostics done = row_count;
  if done <> 50 then
    raise exception 'Release C content: % library rows took a key, not 50. Nothing was changed.', done;
  end if;
end $$;

-- ---------- 2. Copying a Voltrix template in the trainer's language ----------

-- p_texts, built by the apps' templateTexts() (lib/content.ts); every field may be left out:
--   { "slug": "strength-base",                    the template the texts are for; others change nothing
--     "name": "...",                              the program's name, when p_name is blank (programs only)
--     "summary": "...",                           the program's description (programs only)
--     "workouts": [                               in the template's order (voltrix_templates.body.workouts)
--       { "name": "...",                          the workout's name (a workout template's: when p_name is blank)
--         "notes": "...",                         its notes, where the template has some
--         "exercises": [ { "reps": "...", "notes": "..." } ] } ] }
--                                                 in the workout's order; notes where the template has some
-- Each text is trimmed and cut to its column's length (names 120, a description 1000, a workout's notes 2000,
-- reps 30, an exercise's notes 500), as use_voltrix_template() cuts the English. The app never passes exercise
-- names: the exercises stay the library's, shown by key.
--
-- Which rows use_voltrix_template() made of each workout of the template: for a workout template, the one it
-- returns; for a program, the program's workout with that workout's English name (each template's names differ;
-- a name found twice keeps its English). Its exercises are matched by position when there are as many as in the
-- template, as use_voltrix_template() numbers them from 0 in the template's order.
--
-- Security invoker: it writes only rows the caller may write themselves (their own program, workouts and workout
-- exercises, under their row level security), and use_voltrix_template() makes the copy with its own rights.
create function public.use_voltrix_template_v2(
  p_template uuid,
  p_name text default null,
  p_program uuid default null,
  p_texts jsonb default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  made uuid;
  t public.voltrix_templates;
  named boolean := nullif(btrim(coalesce(p_name, '')), '') is not null;
  given jsonb;
  w record;
  tw jsonb;
  workout uuid;
  v_name text;
  v_notes text;
begin
  if p_texts is not null and (jsonb_typeof(p_texts) <> 'object' or octet_length(p_texts::text) > 65536) then
    raise exception 'This app sent something unexpected. Update the app and try again.'
      using errcode = '22023', hint = 'vt:errors.server.appSentSomethingUnexpected', detail = '{}';
  end if;

  made := public.use_voltrix_template(p_template, p_name, p_program);
  if p_texts is null then
    return made;
  end if;
  select * into t from public.voltrix_templates vt where vt.id = p_template;
  if t.id is null or jsonb_typeof(p_texts -> 'slug') is distinct from 'string' or p_texts ->> 'slug' <> t.slug then
    return made;
  end if;

  -- The program: its name (unless the trainer named it) and its description.
  if t.kind = 'program' then
    v_name := case when not named and jsonb_typeof(p_texts -> 'name') = 'string'
                   then left(nullif(btrim(p_texts ->> 'name'), ''), 120) end;
    v_notes := case when jsonb_typeof(p_texts -> 'summary') = 'string'
                    then left(nullif(btrim(p_texts ->> 'summary'), ''), 1000) end;
    if v_name is not null or v_notes is not null then
      update public.programs p
         set name = coalesce(v_name, p.name),
             description = case when p.description is null then null else coalesce(v_notes, p.description) end
       where p.id = made;
    end if;
  end if;

  given := case when jsonb_typeof(p_texts -> 'workouts') = 'array' then p_texts -> 'workouts' end;
  if given is null then
    return made;
  end if;
  for w in
    select x.value as body, x.i::integer - 1 as pos
      from jsonb_array_elements(t.body -> 'workouts') with ordinality as x(value, i)
  loop
    tw := given -> w.pos;
    continue when jsonb_typeof(tw) is distinct from 'object';
    if t.kind = 'workout' then
      workout := made;
    else
      select case when count(*) = 1 then min(wk.id::text)::uuid end into workout
        from public.workouts wk
       where wk.program_id = made and wk.name = left(w.body ->> 'name', 120);
    end if;
    continue when workout is null;

    v_name := case when not (t.kind = 'workout' and named) and jsonb_typeof(tw -> 'name') = 'string'
                   then left(nullif(btrim(tw ->> 'name'), ''), 120) end;
    v_notes := case when jsonb_typeof(tw -> 'notes') = 'string'
                    then left(nullif(btrim(tw ->> 'notes'), ''), 2000) end;
    if v_name is not null or v_notes is not null then
      update public.workouts wk
         set name = coalesce(v_name, wk.name),
             notes = case when wk.notes is null then null else coalesce(v_notes, wk.notes) end
       where wk.id = workout;
    end if;

    if jsonb_typeof(tw -> 'exercises') = 'array'
       and (select count(*) from public.workout_exercises we where we.workout_id = workout)
           = jsonb_array_length(coalesce(w.body -> 'exercises', '[]'::jsonb)) then
      update public.workout_exercises we
         set reps = coalesce(case when jsonb_typeof(e.value -> 'reps') = 'string'
                                  then left(nullif(btrim(e.value ->> 'reps'), ''), 30) end,
                             we.reps),
             notes = case when we.notes is null then null
                          else coalesce(case when jsonb_typeof(e.value -> 'notes') = 'string'
                                             then left(nullif(btrim(e.value ->> 'notes'), ''), 500) end,
                                        we.notes) end
        from jsonb_array_elements(tw -> 'exercises') with ordinality as e(value, i)
       where we.workout_id = workout
         and we.position = e.i::integer - 1
         and jsonb_typeof(e.value) = 'object'
         and ((jsonb_typeof(e.value -> 'reps') = 'string' and btrim(e.value ->> 'reps') <> '')
              or (we.notes is not null and jsonb_typeof(e.value -> 'notes') = 'string' and btrim(e.value ->> 'notes') <> ''));
    end if;
  end loop;
  return made;
end;
$$;

revoke execute on function public.use_voltrix_template_v2(uuid, text, uuid, jsonb) from public, anon;
grant execute on function public.use_voltrix_template_v2(uuid, text, uuid, jsonb) to authenticated;
