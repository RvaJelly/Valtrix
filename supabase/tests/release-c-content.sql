-- Release C, file 3: supabase/migrations/20261203120000_release_c_content.sql (docs/worldwide/DESIGN.md 7.7, 15.1,
-- 15.2; PLAN.md V2). exercises.key on the 50 rows of the built-in library and nowhere else, each the key of
-- i18n/en/content/exercises.json whose English is the row's name; the column's rules; the guard, which stops the
-- file with nothing changed when use_voltrix_template() changed or a library name is missing; and
-- use_voltrix_template_v2(): without texts the copy use_voltrix_template() makes, with texts each field replaced
-- by position and the English kept wherever a text is missing, for every one of the 12 templates; its cuts, its
-- refusals and its grants. Run by supabase/tests/run.mjs inside a transaction it rolls back.

-- What a statement raised, as '<SQLSTATE>: <message>' (null when it raised nothing). Its effects are rolled back
-- either way, like those of tests.throws().
create function pg_temp.error_of(p_sql text)
returns text
language plpgsql
as $$
declare
  v_state text;
  v_text text;
begin
  begin
    execute p_sql;
    raise exception using errcode = 'T0001', message = 'ran';
  exception when others then
    get stacked diagnostics v_state = returned_sqlstate, v_text = message_text;
  end;
  return case when v_state = 'T0001' and v_text = 'ran' then null else v_state || ': ' || v_text end;
end;
$$;

-- A copy of a template as rows, to compare two copies: a program with its workouts (by name), each workout's
-- exercises (by position) and its slots; or one workout. Ids of the rows themselves are left out.
create function pg_temp.workout_shape(p_workout uuid)
returns jsonb
language plpgsql
as $$
begin
  return (
    select jsonb_build_object(
      'name', w.name, 'notes', w.notes, 'program', w.program_id, 'client', w.client_id,
      'exercises', (select jsonb_agg(jsonb_build_object('position', we.position, 'exercise', we.exercise_id, 'sets', we.sets,
                                                        'reps', we.reps, 'weight', we.weight, 'rest', we.rest_seconds,
                                                        'notes', we.notes) order by we.position)
                      from public.workout_exercises we where we.workout_id = w.id),
      'slots', (select jsonb_agg(jsonb_build_object('from', s.week_from, 'to', s.week_to, 'weekdays', s.weekdays,
                                                    'position', s.position, 'note', s.note) order by s.position)
                  from public.program_slots s where s.workout_id = w.id))
      from public.workouts w where w.id = p_workout);
end;
$$;
-- (plpgsql, so each call reads the rows as they are when it runs, never inlined into a statement that is still
-- making them.)
create function pg_temp.shape(p_made uuid)
returns jsonb
language plpgsql
as $$
begin
  if p_made is null then
    raise exception 'pg_temp.shape: no copy';
  end if;
  return coalesce(
    (select jsonb_build_object('name', p.name, 'description', p.description, 'weeks', p.weeks, 'template', p.template_id,
                               'workouts', (select jsonb_agg(pg_temp.workout_shape(w.id) - 'program' order by w.name)
                                              from public.workouts w where w.program_id = p.id))
       from public.programs p where p.id = p_made),
    pg_temp.workout_shape(p_made));
end;
$$;

-- Texts for a template as the apps pass them, each one its English with "DE " in front: every field the template
-- has. With p_extra, also notes for every workout and exercise that has none in English (which must stay none).
create function pg_temp.de_texts(p_slug text, p_extra boolean default false)
returns jsonb
language sql
as $$
  select jsonb_build_object(
    'slug', t.slug, 'name', 'DE ' || t.name, 'summary', 'DE ' || t.summary,
    'workouts', (select jsonb_agg(
                          jsonb_build_object('name', 'DE ' || (w.value ->> 'name'))
                          || case when w.value ? 'notes' then jsonb_build_object('notes', 'DE ' || (w.value ->> 'notes'))
                                  when p_extra then jsonb_build_object('notes', 'DE extra') else '{}' end
                          || jsonb_build_object('exercises', (
                               select jsonb_agg(jsonb_build_object('reps', 'DE ' || (x.value ->> 'reps'))
                                                || case when x.value ? 'notes' then jsonb_build_object('notes', 'DE ' || (x.value ->> 'notes'))
                                                        when p_extra then jsonb_build_object('notes', 'DE extra') else '{}' end
                                                order by x.i)
                                 from jsonb_array_elements(w.value -> 'exercises') with ordinality as x(value, i)))
                          order by w.i)
                   from jsonb_array_elements(t.body -> 'workouts') with ordinality as w(value, i)))
    from public.voltrix_templates t where t.slug = p_slug;
$$;

-- How many fields a copy of the template takes from texts: the program's name and description, each workout's
-- name and notes (when it has some), each exercise's reps and notes (when it has some). A workout template's
-- name and description are its one workout's.
create function pg_temp.text_fields(p_slug text)
returns integer
language sql
as $$
  select (case when t.kind = 'program' then 2 else 0 end)
         + (select count(*) + count(w.value -> 'notes')
              + coalesce(sum((select count(*) + count(x.value -> 'notes') from jsonb_array_elements(w.value -> 'exercises') x)), 0)
              from jsonb_array_elements(t.body -> 'workouts') w)::integer
    from public.voltrix_templates t where t.slug = p_slug;
$$;

-- The migration as it was applied, round 2 (use_voltrix_template() as it made it, for the guard) and the
-- exercise catalogue.
select m.sql as content_file from tests.migrations m where m.name = '20261203120000_release_c_content.sql' \gset
select m.sql as round2_file from tests.migrations m where m.name = '20261010120000_round2.sql' \gset
\set exercises_catalogue `cat i18n/en/content/exercises.json`
create temp table catalogue as
  select e.key, e.value ->> 'text' as text, e.value ->> 'stored' as stored
    from jsonb_each(:'exercises_catalogue'::jsonb) e;

-- ---------------------------------------------------------------------------------------------------------
-- 1. The file: after Release C's first, its guard first, one column and one function
-- ---------------------------------------------------------------------------------------------------------

select tests.ok((select array_agg(m.name order by m.name) from tests.migrations m where m.name >= '20261203000000'
                    and m.name <= '20261203120000_release_c_content.sql')
                  @> array['20261203100000_release_c_language.sql', '20261203120000_release_c_content.sql']
                and (select max(m.name) from tests.migrations m where m.name <= '20261203120000_release_c_content.sql')
                  = '20261203120000_release_c_content.sql',
                'the file is applied after Release C''s first');
select tests.ok(ltrim(regexp_replace(:'content_file', '--[^\n]*', '', 'g'), E' \t\r\n')
                  ~ '^do \$\$.*public\.use_voltrix_template\(uuid,text,uuid\).*alter table public\.exercises',
                'its first statement is the guard, and it adds the column only after its checks');
select tests.ok(regexp_replace(regexp_replace(:'content_file', '\$\$.*?\$\$', '', 'g'), '--[^\n]*', '', 'g')
                  !~* '(^|;)\s*(insert|update|delete|truncate|drop|alter)\s',
                'outside the guard and the function bodies it only creates the function and grants');
select tests.is((select format('%s %s', c.data_type, c.is_nullable) from information_schema.columns c
                  where c.table_schema = 'public' and c.table_name = 'exercises' and c.column_name = 'key'),
                'text YES', 'exercises.key: text, nullable');
select tests.is((select array_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text) from pg_catalog.pg_proc p
                  where p.pronamespace = 'public'::regnamespace and p.proname like 'use_voltrix_template%'),
                array['use_voltrix_template(uuid,text,uuid)', 'use_voltrix_template_v2(uuid,text,uuid,jsonb)'],
                'use_voltrix_template() stays, beside use_voltrix_template_v2()');
select tests.is(md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = 'public.use_voltrix_template(uuid,text,uuid)'::regprocedure)),
                substring(:'content_file' from 'is distinct from ''([0-9a-f]{32})'''),
                'and use_voltrix_template() is untouched');
select tests.is((select p.prosecdef from pg_catalog.pg_proc p where p.oid = 'public.use_voltrix_template_v2(uuid,text,uuid,jsonb)'::regprocedure),
                false, 'use_voltrix_template_v2() runs as its caller (use_voltrix_template() makes the copy with its own rights)');
select tests.is((select p.proconfig from pg_catalog.pg_proc p where p.oid = 'public.use_voltrix_template_v2(uuid,text,uuid,jsonb)'::regprocedure),
                array['search_path=""'], 'with an empty search_path');

-- ---------------------------------------------------------------------------------------------------------
-- 2. The 50 keys: the library's rows only, each the catalogue's key for its English name
-- ---------------------------------------------------------------------------------------------------------

select tests.is((select count(*)::integer from catalogue), 50, '(the catalogue has the 50 exercises)');
select tests.is((select count(*)::integer from catalogue c where c.stored = c.key), 50, '(each stored as its own key)');
select tests.is((select count(*)::integer from public.exercises e where e.key is not null), 50, '50 exercises have a key');
select tests.is((select count(*)::integer from public.exercises e where e.key is not null and e.trainer_id is null), 50,
                'all of them in the built-in library (trainer_id is null)');
select tests.is((select count(*)::integer from public.exercises e where e.trainer_id is null and e.key is null), 0,
                'and every row of the library has one');
select tests.is((select count(*)::integer from public.exercises e join catalogue c on c.stored = e.key and c.text = e.name), 50,
                'each key is the catalogue''s for that name: content.exercises.<key> is the row''s English exactly');
select tests.is((select count(distinct e.key)::integer from public.exercises e), 50, 'the keys are all different');
select tests.is((select e.key from public.exercises e where e.trainer_id is null and e.name = 'Farmer''s Carry'), 'farmersCarry',
                'Farmer''s Carry, with its apostrophe, is farmersCarry');

-- What a trainer may do with the column.
select tests.new_user('thandi@example.test', '{"full_name": "Thandi Coach"}') as thandi \gset
select tests.new_user('lerato@example.test', '{"full_name": "Lerato Coach"}') as lerato \gset
select tests.new_user('zola@example.test', '{"full_name": "Zola Client", "role": "client"}') as zola \gset
-- Both trainers in their free trial, so they may add exercises and copy templates (has_coach_access()).
update public.profiles set trial_ends_at = now() + interval '3 days' where id in (:'thandi', :'lerato');
select tests.act_as(:'thandi');
select tests.is((select count(*)::integer from public.exercises e where e.key is not null), 50, 'a trainer reads the keys');
select tests.lives($$insert into public.exercises (name, muscle_group, equipment) values
                     ('Barbell squat', 'legs', 'barbell'), ('Back Squat', 'legs', 'barbell'), ('back squat ', 'legs', 'none')$$,
                   '(Thandi adds her own "Barbell squat", "Back Squat" and "back squat ")');
select tests.is((select array_agg(coalesce(e.key, 'null') order by e.name) from public.exercises e where e.trainer_id = :'thandi'),
                array['null', 'null', 'null'], 'a trainer''s own exercise has no key, even with a library name');
select tests.throws($$insert into public.exercises (name, muscle_group, equipment, key) values ('Squat', 'legs', 'none', 'squat')$$,
                    '42501', 'a trainer cannot give their exercise a key');
select tests.throws(format('update public.exercises set key = %L where trainer_id = %L', 'barbellSquat', :'thandi'),
                    '42501', 'or set one later');
select tests.act_as_postgres();
select tests.throws(format('update public.exercises set key = %L where trainer_id = %L and name = %L', 'barbellSquat', :'thandi', 'Barbell squat'),
                    '23514', 'whoever writes it, only a library row can have a key');
select tests.throws($$update public.exercises set key = 'Back squat' where key = 'backSquat'$$, '23514',
                    'and a key is a catalogue key segment');
select tests.throws($$update public.exercises set key = 'plank' where key = 'sidePlank'$$, '23505', 'used once');

-- ---------------------------------------------------------------------------------------------------------
-- 3. The guard: the file stops, with nothing changed, unless use_voltrix_template() is what it was written
--    against and each of the 50 names is in the library
-- ---------------------------------------------------------------------------------------------------------

select substring(:'round2_file' from '(create function public\.use_voltrix_template\(p_template uuid.*?\n\$\$;)') as v1_body \gset
select tests.ok(:'v1_body' like 'create function public.use_voltrix_template(p_template uuid, p_name text default null, p_program uuid default null)%',
                '(use_voltrix_template() as round 2 made it, read)');
select from set_config('tests.v1_body', :'v1_body', true);
do $t$
begin
  execute replace(current_setting('tests.v1_body'), 'function public.use_voltrix_template(', 'function pg_temp.v1_as_made(');
end
$t$;
select tests.is(md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = 'pg_temp.v1_as_made(uuid,text,uuid)'::regprocedure)),
                substring(:'content_file' from 'is distinct from ''([0-9a-f]{32})'''),
                'the guard''s checksum is that of use_voltrix_template() as 20261010120000_round2.sql made it');

-- Applied again, the file stops at its guard.
select tests.ok(pg_temp.error_of(:'content_file') = 'P0001: Release C content: exercises.key exists already; this migration was applied.',
                'applied again, the file stops: the column is there already');

-- Back to the database before the file (inside this test's transaction), with Thandi's own exercises in it.
alter table public.exercises drop column key;
drop function public.use_voltrix_template_v2(uuid, text, uuid, jsonb);

-- A library name missing: the file stops at its guard and nothing of it is left.
update public.exercises set name = 'Bench Press' where trainer_id is null and name = 'Barbell Bench Press';
select tests.is(pg_temp.error_of(:'content_file'),
                'P0001: Release C content: these exercises of the built-in library do not match exactly one row (rows found): Barbell Bench Press (0). Nothing was changed.',
                'with a library exercise renamed, the file stops at its guard and names it');
select tests.throws(:'content_file', 'P0001', '(the same, through tests.throws)');
select tests.is((select count(*)::integer from information_schema.columns c
                  where c.table_schema = 'public' and c.table_name = 'exercises' and c.column_name = 'key'), 0,
                'nothing changed: no key column');
select tests.ok(to_regprocedure('public.use_voltrix_template_v2(uuid,text,uuid,jsonb)') is null, 'and no use_voltrix_template_v2()');
-- Statement by statement, the stop is the file's first statement, so nothing after it runs either.
select tests.ok((select pg_temp.error_of(s) from (select substring(:'content_file' from '(do \$\$.*?\nend \$\$;)') s) f)
                  like 'P0001: Release C content: these exercises%',
                'its first statement alone stops, before the column is added');
select tests.is((select count(*)::integer from information_schema.columns c
                  where c.table_schema = 'public' and c.table_name = 'exercises' and c.column_name = 'key'), 0,
                'and has added nothing');
-- A library exercise gone altogether, and one only a trainer has: the same.
update public.exercises set name = 'Barbell Bench Press' where trainer_id is null and name = 'Bench Press';
delete from public.exercises where trainer_id is null and name = 'Jump Rope';
insert into public.exercises (trainer_id, name, muscle_group, equipment) values (:'lerato', 'Jump Rope', 'cardio', 'other');
select tests.is(pg_temp.error_of(:'content_file'),
                'P0001: Release C content: these exercises of the built-in library do not match exactly one row (rows found): Jump Rope (0). Nothing was changed.',
                'a name only a trainer''s exercise has does not count');
insert into public.exercises (trainer_id, name, muscle_group, equipment) values (null, 'jump rope', 'cardio', 'other');

-- A changed use_voltrix_template(), even only in a comment, stops the file too; then as round 2 made it, the file
-- goes through.
select tests.lives(replace(replace(:'v1_body', 'create function', 'create or replace function'),
                           'nullif(left(coalesce(w ->> ''notes'', ''''), 2000), '''')', 'nullif(left(coalesce(w ->> ''notes'', ''''), 1000), '''')'),
                   '(use_voltrix_template() changed since round 2)');
select tests.ok(pg_temp.error_of(:'content_file') like 'P0001: Release C content: public.use_voltrix_template(uuid,text,uuid) is not what%',
                'a use_voltrix_template() changed since round 2 stops the file at its guard');
alter function public.use_voltrix_template(uuid, text, uuid) rename to use_voltrix_template_gone;
select tests.ok(pg_temp.error_of(:'content_file') like 'P0001: Release C content: public.use_voltrix_template(uuid,text,uuid) is not what%',
                'and so does a missing one');
drop function public.use_voltrix_template_gone(uuid, text, uuid);
select tests.lives(:'v1_body', '(use_voltrix_template() put back as round 2 made it)');
revoke execute on function public.use_voltrix_template(uuid, text, uuid) from public, anon;
grant execute on function public.use_voltrix_template(uuid, text, uuid) to authenticated;

select tests.lives(:'content_file', 'with every name in the library and use_voltrix_template() as round 2 made it, the file applies');
select tests.is((select count(*)::integer from public.exercises e join catalogue c on c.stored = e.key and lower(c.text) = lower(e.name)
                  where e.trainer_id is null), 50, 'and sets the 50 keys again, by trainer_id is null and lower(name)');
select tests.is((select e.key from public.exercises e where e.trainer_id is null and e.name = 'jump rope'), 'jumpRope',
                '(the library''s "jump rope" found whatever its case)');
select tests.is((select count(*)::integer from public.exercises e where e.trainer_id is not null and e.key is not null), 0,
                'while the trainers'' "Barbell squat", "Back Squat", "back squat " and "Jump Rope" keep a null key');

-- ---------------------------------------------------------------------------------------------------------
-- 4. use_voltrix_template_v2(): without texts, use_voltrix_template()'s copy
-- ---------------------------------------------------------------------------------------------------------

select t.id as foundations from public.voltrix_templates t where t.slug = 'foundations' \gset
select t.id as strength from public.voltrix_templates t where t.slug = 'strength-base' \gset
select t.id as first_session from public.voltrix_templates t where t.slug = 'first-session' \gset

create temp table copies (slug text, kind text, v1 uuid, v2 uuid, v2_texts uuid, v2_extra uuid, v2_other uuid);
grant all on copies to authenticated;
select tests.act_as(:'thandi');
insert into copies (slug, kind, v1, v2, v2_texts, v2_extra, v2_other)
select t.slug, t.kind,
       public.use_voltrix_template(t.id),
       public.use_voltrix_template_v2(t.id),
       public.use_voltrix_template_v2(t.id, null, null, pg_temp.de_texts(t.slug)),
       public.use_voltrix_template_v2(t.id, null, null, pg_temp.de_texts(t.slug, true)),
       public.use_voltrix_template_v2(t.id, null, null, pg_temp.de_texts(case when t.slug = 'push' then 'pull' else 'push' end))
  from public.voltrix_templates t order by t.position;

select tests.is((select count(*)::integer from copies), 12, '(each of the 12 templates copied five ways)');
select tests.is((select count(*)::integer from copies c where c.kind = 'program' and (select p.template_id from public.programs p where p.id = c.v2) = (select t.id from public.voltrix_templates t where t.slug = c.slug)), 6,
                'like use_voltrix_template(), it returns the new program for a program template');
select tests.is((select count(*)::integer from copies c where c.kind = 'workout' and exists (select 1 from public.workouts w where w.id = c.v2 and w.program_id is null)), 6,
                'and the new library workout for a workout template');
select tests.is((select array_agg(c.slug order by c.slug) from copies c where pg_temp.shape(c.v2) is distinct from pg_temp.shape(c.v1)),
                null::text[], 'without texts, every template''s copy is use_voltrix_template()''s, row for row');
select tests.is((select array_agg(c.slug order by c.slug) from copies c where pg_temp.shape(c.v2_other) is distinct from pg_temp.shape(c.v1)),
                null::text[], 'texts made for another template change nothing');
select tests.is(pg_temp.shape(public.use_voltrix_template_v2(:'strength', null, null, pg_temp.de_texts('strength-base') - 'slug')),
                pg_temp.shape(public.use_voltrix_template(:'strength')), 'nor do texts that do not say which template they are for');
select tests.is(pg_temp.shape(public.use_voltrix_template_v2(:'strength', null, null, '{}')),
                pg_temp.shape(public.use_voltrix_template(:'strength')), 'or texts with nothing in them');
select tests.is(pg_temp.shape(public.use_voltrix_template_v2(:'strength', 'Thandi''s plan', null, null)),
                pg_temp.shape(public.use_voltrix_template(:'strength', 'Thandi''s plan', null)), 'a name given works as in use_voltrix_template()');
select tests.is((select array_agg(c.slug order by c.slug) from copies c, public.voltrix_templates t
                  where t.slug = c.slug and t.name is distinct from (select coalesce(p.name, w.name) from (select 1) one
                                                                       left join public.programs p on p.id = c.v1
                                                                       left join public.workouts w on w.id = c.v1)),
                null::text[], '(the English copies are named as the templates)');

-- ---------------------------------------------------------------------------------------------------------
-- 5. With texts: every field replaced by position, the English kept where a text is missing
-- ---------------------------------------------------------------------------------------------------------

select tests.is((select array_agg(c.slug order by c.slug) from copies c
                  where regexp_replace(pg_temp.shape(c.v2_texts)::text, '"DE ', '"', 'g')::jsonb is distinct from pg_temp.shape(c.v1)),
                null::text[], 'for every template, the copy with texts is the English copy with each text in its place');
select tests.is((select array_agg(c.slug order by c.slug) from copies c
                  where (length(pg_temp.shape(c.v2_texts)::text) - length(replace(pg_temp.shape(c.v2_texts)::text, '"DE ', ''))) / 4
                        <> pg_temp.text_fields(c.slug)),
                null::text[], 'and every field the template has took its text: the name, the description, each workout''s name and notes, each exercise''s reps and notes');
select tests.is((select sum(pg_temp.text_fields(c.slug))::integer from copies c), 213, '(213 fields across the 12 templates)');
select tests.is((select array_agg(c.slug order by c.slug) from copies c
                  where regexp_replace(pg_temp.shape(c.v2_extra)::text, '"DE ', '"', 'g')::jsonb is distinct from pg_temp.shape(c.v1)),
                null::text[], 'notes passed for a workout or an exercise that has none in English are not added');
select tests.is((select array_agg(we.exercise_id order by w.name, we.position) from copies c join public.workouts w on w.program_id = c.v2_texts or w.id = c.v2_texts
                   join public.workout_exercises we on we.workout_id = w.id where c.slug = 'strength-base'),
                (select array_agg(we.exercise_id order by w.name, we.position) from copies c join public.workouts w on w.program_id = c.v1 or w.id = c.v1
                   join public.workout_exercises we on we.workout_id = w.id where c.slug = 'strength-base'),
                'the exercises are the library''s, found by their English names');
select tests.is((select array_agg(w.name order by s.position) from copies c join public.program_slots s on s.program_id = c.v2_texts
                   join public.workouts w on w.id = s.workout_id where c.slug = 'strength-base'),
                array['DE Strength Base A', 'DE Strength Base B', 'DE Strength Base C',
                      'DE Strength Base A, heavy', 'DE Strength Base B, heavy', 'DE Strength Base C, heavy'],
                'and the schedule keeps each workout in its place');
select tests.is((select t.name || ' / ' || t.summary from public.voltrix_templates t where t.slug = 'strength-base'),
                'Strength Base / Squat, bench, deadlift and press three days a week. Weeks 5 to 8 go heavier with fewer reps.',
                'the template itself stays English');

-- Field by field.
select public.use_voltrix_template_v2(:'strength', null, null, jsonb_build_object(
  'slug', 'strength-base',
  'summary', '  Kniebeuge, Bankdrücken.  ',
  'workouts', jsonb_build_array(
    jsonb_build_object('name', 'Kraft A'),
    jsonb_build_object('exercises', jsonb_build_array('{}'::jsonb, '{}'::jsonb, jsonb_build_object('notes', 'Mit Band.'))),
    jsonb_build_object('exercises', jsonb_build_array(jsonb_build_object('reps', '8 Wdh.', 'notes', 'not added'), 'null'::jsonb, jsonb_build_object('reps', ''))),
    jsonb_build_object('notes', 'Schwerer.'),
    '"not an object"'::jsonb,
    jsonb_build_object('name', '   ', 'notes', 5, 'exercises', jsonb_build_array(jsonb_build_object('reps', 8)))
  ))) as partial \gset
select tests.is((select p.name || ' / ' || p.description from public.programs p where p.id = :'partial'),
                'Strength Base / Kniebeuge, Bankdrücken.', 'the program keeps its English name when none is passed, and takes the description, trimmed');
select tests.is((select jsonb_agg(jsonb_build_object('name', w.name, 'notes', w.notes,
                                                     'reps', (select jsonb_agg(we.reps order by we.position) from public.workout_exercises we where we.workout_id = w.id),
                                                     'exnotes', (select jsonb_agg(we.notes order by we.position) from public.workout_exercises we where we.workout_id = w.id))
                                  order by s.position)
                   from public.program_slots s join public.workouts w on w.id = s.workout_id where s.program_id = :'partial'),
                $j$[
                  {"name": "Kraft A", "notes": null, "reps": ["8", "8", "8", "15", "10"], "exnotes": [null, null, null, null, null]},
                  {"name": "Strength Base B", "notes": null, "reps": ["6", "8", "6–8", "8 each leg", "45 s"], "exnotes": [null, null, "Mit Band.", null, null]},
                  {"name": "Strength Base C", "notes": null, "reps": ["8 Wdh.", "10", "10", "10", "30 m"], "exnotes": [null, null, null, null, null]},
                  {"name": "Strength Base A, heavy", "notes": "Schwerer.", "reps": ["5", "5", "6", "15", "12"], "exnotes": [null, null, null, null, null]},
                  {"name": "Strength Base B, heavy", "notes": "Heavier than weeks 1 to 4. Keep every rep clean.", "reps": ["3–5", "5", "5–6", "6 each leg", "30 s each side"], "exnotes": [null, null, null, null, null]},
                  {"name": "Strength Base C, heavy", "notes": "Heavier than weeks 1 to 4. Keep every rep clean.", "reps": ["5", "8", "8 each side", "8", "30 m"], "exnotes": [null, null, null, null, null]}
                ]$j$::jsonb,
                'each workout and exercise takes the texts passed for it and keeps its English for the rest (missing, blank, not text, not an object)');

-- A name given by the trainer wins over the passed one, as in use_voltrix_template().
select public.use_voltrix_template_v2(:'strength', '  Thandi''s plan ', null, pg_temp.de_texts('strength-base')) as named_plan \gset
select tests.is((select p.name from public.programs p where p.id = :'named_plan'),
                'Thandi''s plan', 'a program the trainer names keeps their name');
select public.use_voltrix_template_v2(:'first_session', null, null, pg_temp.de_texts('first-session')) as first_de \gset
select tests.is((select w.name || ' / ' || w.notes from public.workouts w where w.id = :'first_de'),
                'DE First Session / DE Watch the form on every exercise and note what to work on.',
                'a workout template takes its one workout''s name and notes');
select public.use_voltrix_template_v2(:'first_session', 'Sipho, week 1', null, pg_temp.de_texts('first-session')) as named_workout \gset
select tests.is((select w.name from public.workouts w where w.id = :'named_workout'),
                'Sipho, week 1', 'unless the trainer names it');
select public.use_voltrix_template(:'foundations', 'Thandi''s program') as own_program \gset
select public.use_voltrix_template_v2(:'first_session', null, :'own_program', pg_temp.de_texts('first-session')) as into_program \gset
select tests.is((select w.program_id::text || ' ' || w.name from public.workouts w where w.id = :'into_program'),
                :'own_program' || ' DE First Session', 'into one of the trainer''s programs, the same, and it returns the new workout');
select tests.is((select count(*)::integer from public.workouts w where w.program_id = :'own_program' and w.name like 'DE %'), 1,
                'leaving the program''s other workouts as they were');

-- Cut to the columns' lengths, as use_voltrix_template() cuts the English.
select public.use_voltrix_template_v2(:'foundations', null, null, jsonb_build_object(
  'slug', 'foundations', 'name', repeat('n', 200), 'summary', repeat('s', 1500),
  'workouts', jsonb_build_array(jsonb_build_object('name', repeat('w', 200), 'notes', repeat('o', 2500),
    'exercises', jsonb_build_array(jsonb_build_object('reps', repeat('r', 40), 'notes', repeat('e', 600))))))) as long_texts \gset
select tests.is((select format('%s %s', char_length(p.name), char_length(p.description)) from public.programs p where p.id = :'long_texts'),
                '120 1000', 'a program''s name is cut to 120 characters and its description to 1000');
select tests.is((select format('%s %s %s %s', char_length(w.name), char_length(w.notes), char_length(we.reps), char_length(we.notes))
                   from public.workouts w join public.workout_exercises we on we.workout_id = w.id and we.position = 0
                  where w.program_id = :'long_texts' and w.name like 'www%'),
                '120 2000 30 500', 'a workout''s name to 120 and its notes to 2000, an exercise''s reps to 30 and its notes to 500');

-- A template whose rows can't be matched keeps its English there: two workouts with one name, a workout with an
-- exercise the library lacks (the template is changed inside this test's transaction only).
select tests.act_as_postgres();
update public.voltrix_templates t
   set body = jsonb_set(jsonb_set(t.body, '{workouts,1,name}', '"Foundations A"'),
                        '{workouts,2,exercises}', (t.body #> '{workouts,2,exercises}') || '[{"name": "Not in the library", "sets": 1, "reps": "1"}]')
 where t.slug = 'foundations';
select tests.act_as(:'thandi');
select public.use_voltrix_template_v2(:'foundations', null, null, pg_temp.de_texts('foundations')) as unmatched \gset
select tests.is((select array_agg(w.name || ': ' || coalesce(w.notes, '-') || ': '
                                  || (select string_agg(we.reps || coalesce(' ' || we.notes, ''), ', ' order by we.position)
                                        from public.workout_exercises we where we.workout_id = w.id)
                                  order by s.position)
                   from public.program_slots s join public.workouts w on w.id = s.workout_id where s.program_id = :'unmatched'),
                array['Foundations A: Leave two or three reps in the tank on every set.: 10 Sit down between your heels, chest up., 10, 10 Pull to the top of your chest., 12, 30 s',
                      'Foundations A: Leave two or three reps in the tank on every set.: 12, 10, 10, 12, 8 each side',
                      'DE Foundations C: DE Leave two or three reps in the tank on every set.: 10 Light. Push your hips back and feel the hamstrings., 10, 10 each side, 10 each leg, 20 s each side'],
                'two workouts with one name keep their English; a workout with fewer exercises than its template keeps its exercises'' English');

-- ---------------------------------------------------------------------------------------------------------
-- 6. Refusals and grants
-- ---------------------------------------------------------------------------------------------------------

select count(*)::integer as programs_before from public.programs p where p.trainer_id = :'thandi' \gset
select tests.throws(format('select public.use_voltrix_template_v2(%L, null, null, %L)', :'strength', '[]'), '22023',
                    'texts that are not an object are refused', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws(format('select public.use_voltrix_template_v2(%L, null, null, %L)', :'strength', '"Kraft"'), '22023',
                    'a string too', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws(format('select public.use_voltrix_template_v2(%L, null, null, %L)', :'strength', jsonb_build_object('slug', 'strength-base', 'name', repeat('x', 70000))), '22023',
                    'and texts over 64 KB', 'vt:errors.server.appSentSomethingUnexpected');
select tests.is(pg_temp.error_of(format('select public.use_voltrix_template_v2(%L, null, null, %L)', :'strength', '[]')),
                '22023: This app sent something unexpected. Update the app and try again.', 'with the English sentence older apps show');
select tests.is((select count(*)::integer from public.programs p where p.trainer_id = :'thandi'), :'programs_before'::integer,
                'before anything is copied');
select tests.is(pg_temp.error_of(format('select public.use_voltrix_template_v2(%L, null, null, %L)', gen_random_uuid(), pg_temp.de_texts('push'))),
                pg_temp.error_of(format('select public.use_voltrix_template(%L)', gen_random_uuid())),
                'use_voltrix_template()''s refusals stand: a template that is gone');
select tests.is(pg_temp.error_of(format('select public.use_voltrix_template_v2(%L, null, %L, %L)', :'first_session', gen_random_uuid(), pg_temp.de_texts('first-session'))),
                '22023: That program is no longer available.', 'a program that is not the trainer''s');
select tests.act_as(:'zola');
select tests.is(pg_temp.error_of(format('select public.use_voltrix_template_v2(%L, null, null, %L)', :'strength', pg_temp.de_texts('strength-base'))),
                pg_temp.error_of(format('select public.use_voltrix_template(%L)', :'strength')), 'someone who is not a trainer');
select tests.act_as_anon();
select tests.throws(format('select public.use_voltrix_template_v2(%L)', :'strength'), '42501', 'signed out, it can''t be called');
select tests.act_as_postgres();

select tests.is((select array_agg(format('%s %s', r, has_function_privilege(r, 'public.use_voltrix_template_v2(uuid,text,uuid,jsonb)', 'execute')) order by r)
                   from unnest(array['anon', 'authenticated', 'service_role']) r),
                (select array_agg(format('%s %s', r, has_function_privilege(r, 'public.use_voltrix_template(uuid,text,uuid)', 'execute')) order by r)
                   from unnest(array['anon', 'authenticated', 'service_role']) r),
                'its grants are use_voltrix_template()''s');
select tests.is((select array_agg(format('%s %s', g.role, g.granted::text) order by g.role) from tests.migration_grants g
                  where g.kind = 'function' and g.object = 'public.use_voltrix_template_v2(uuid, text, uuid, jsonb)'),
                array['anon false', 'authenticated true'], 'revoked from public and anon, granted to authenticated, as the migrations say');
select tests.is(has_function_privilege('authenticated', 'public.use_voltrix_template_v2(uuid,text,uuid,jsonb)', 'execute'), true,
                '(authenticated may call it)');
select tests.is((select count(*)::integer from tests.migration_grants g where g.kind = 'column' and g.object = 'public.exercises' and g.column_name = 'key'), 0,
                'no role is granted a write on exercises.key');
