-- Release C, file 1: supabase/migrations/20261203100000_release_c_language.sql (docs/worldwide/DESIGN.md 2.5, 8.3,
-- 12.3, 15.1; PLAN.md F3). The language on the account and set_my_language(), the language copied at sign-up, the
-- Terms proof's locale and shown, save_health_form_v2() and the trigger that clears a health form's locale, the
-- grants, the old functions answering as before beside the new ones, and the guard. Run by supabase/tests/run.mjs
-- inside a transaction it rolls back.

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

-- The migration as it was applied, and Release A's terms migration, for the guard and for record_terms() as it
-- was before (sections 4 and 7). DO blocks read them through settings.
select m.sql as release_c from tests.migrations m where m.name = '20261203100000_release_c_language.sql' \gset
select m.sql as terms_file from tests.migrations m where m.name = '20261011130000_terms.sql' \gset
select from set_config('tests.terms_file', :'terms_file', true);

-- record_terms() exactly as 20261011130000_terms.sql made it, for comparing (section 4) and for the guard
-- (section 7): its create statement, from the migration's own text.
select substring(:'terms_file' from '(create or replace function public\.record_terms\(.*?\n\$\$;)') as record_terms_a \gset
select from set_config('tests.record_terms_a', :'record_terms_a', true);
do $t$
begin
  execute replace(current_setting('tests.record_terms_a'), 'function public.record_terms(', 'function pg_temp.record_terms_a(');
end
$t$;

-- ---------------------------------------------------------------------------------------------------------
-- 1. The file: applied after the 40, its guard first, nothing but additions
-- ---------------------------------------------------------------------------------------------------------

select tests.is((select array_agg(m.name order by m.name) from tests.migrations m where m.name >= '20261203000000'
                    and m.name <= '20261203100000_release_c_language.sql'),
                array['20261203100000_release_c_language.sql'],
                'the file is the first of Release C');
select tests.is((select count(*)::integer from tests.migrations m where m.name < '20261203000000'), 40,
                'and applied after the 40 migrations of Releases A and B');
select tests.ok(ltrim(regexp_replace(:'release_c', '--[^\n]*', '', 'g'), E' \t\r\n') like 'do $$%public.record_terms(uuid,jsonb,text)%',
                'its first statement is the guard, so a stop leaves nothing of it behind even applied statement by statement');
select tests.ok(regexp_replace(regexp_replace(:'release_c', '\$\$.*?\$\$', '', 'g'), '--[^\n]*', '', 'g')
                  !~* '(^|;)\s*(insert|update|delete|truncate|drop)\s',
                'outside function bodies it only adds: no insert, update, delete, truncate or drop (DESIGN 15.2)');
select tests.ok(:'release_c' !~* '(insert\s+into|update|delete\s+from)\s+auth\.users',
                'nothing in it writes auth.users (DESIGN 7.3)');
select tests.is((select array_agg(format('%s.%s %s %s', c.table_name, c.column_name, c.data_type, c.is_nullable)
                                  order by c.table_name, c.column_name)
                   from information_schema.columns c
                  where c.table_schema = 'public'
                    and (c.table_name, c.column_name) in (('profiles', 'locale'), ('profiles', 'locale_chosen_at'),
                                                          ('profiles', 'formats'), ('terms_acceptances', 'locale'),
                                                          ('terms_acceptances', 'shown'), ('health_forms', 'locale'))),
                array['health_forms.locale text YES', 'profiles.formats jsonb YES',
                      'profiles.locale text YES', 'profiles.locale_chosen_at timestamp with time zone YES',
                      'terms_acceptances.locale text YES', 'terms_acceptances.shown text YES'],
                'profiles gains locale, locale_chosen_at and formats, terms_acceptances locale and shown, health_forms locale, all nullable');
select tests.is((select count(*)::integer from information_schema.columns c
                  where c.table_schema = 'public'
                    and (c.table_name, c.column_name) in (('profiles', 'locale'), ('profiles', 'locale_chosen_at'),
                                                          ('profiles', 'formats'), ('terms_acceptances', 'locale'),
                                                          ('terms_acceptances', 'shown'), ('health_forms', 'locale'))
                    and c.column_default is not null),
                0, 'with no default, so existing rows keep nulls (the apps keep today''s look for them, DESIGN 2.8)');

-- ---------------------------------------------------------------------------------------------------------
-- 2. set_my_language(): the newest choice wins, any well-formed tag, only the caller's row
-- ---------------------------------------------------------------------------------------------------------

select tests.new_user('zola@example.test', '{"full_name": "Zola Dlamini", "role": "client"}') as zola \gset
select tests.new_user('sipho@example.test', '{"full_name": "Sipho Nkosi", "role": "client"}') as sipho \gset
select tests.is((select (p.locale, p.locale_chosen_at, p.formats)::text from public.profiles p where p.id = :'zola'),
                '(,,)', 'a sign-up without a language leaves locale, locale_chosen_at and formats null');

select tests.act_as(:'zola');
select public.set_my_language('zu', '{"region": "ZA", "hourCycle": "h23", "firstDay": 1, "digits": "latn"}',
                              now() - interval '60 minutes') as answer \gset
select tests.is(:'answer'::jsonb,
                jsonb_build_object('locale', 'zu', 'locale_chosen_at', now() - interval '60 minutes',
                                   'formats', '{"region": "ZA", "hourCycle": "h23", "firstDay": 1, "digits": "latn"}'::jsonb),
                'set_my_language() stores the choice and answers what is stored: {locale, locale_chosen_at, formats}');
select tests.is(array(select jsonb_object_keys(:'answer'::jsonb) order by 1), array['formats', 'locale', 'locale_chosen_at'],
                'the answer has exactly those three keys');
select tests.is((select (p.locale, p.locale_chosen_at = now() - interval '60 minutes', p.formats ->> 'hourCycle')::text
                   from public.profiles p where p.id = :'zola'),
                '(zu,t,h23)', 'the profile holds it');

select tests.is(public.set_my_language('af', '{"region": "NA"}', now() - interval '120 minutes'),
                jsonb_build_object('locale', 'zu', 'locale_chosen_at', now() - interval '60 minutes',
                                   'formats', '{"region": "ZA", "hourCycle": "h23", "firstDay": 1, "digits": "latn"}'::jsonb),
                'an older choice (a phone that chose earlier) changes nothing, not even the formats, and answers what is stored');
select tests.is(public.set_my_language('af', '{"region": "NA"}', now() - interval '60 minutes') ->> 'locale', 'zu',
                'nor does a choice made at the very moment of the stored one: it must be after');
select tests.is(public.set_my_language('af', null, now() - interval '50 minutes'),
                jsonb_build_object('locale', 'af', 'locale_chosen_at', now() - interval '50 minutes',
                                   'formats', '{"region": "ZA", "hourCycle": "h23", "firstDay": 1, "digits": "latn"}'::jsonb),
                'a newer choice wins, and a null p_formats leaves the stored formats as they are');

-- Any well-formed tag is taken, with or without a script and a region, including tags no list in this file or
-- in the apps names (a newer build's language, a tester build's pseudo-locale).
do $$
declare
  tags text[] := array['fil', 'sr-Latn', 'es-419', 'zh-Hant-TW', 'pt-BR', 'xx', 'qaa-Qaaa-QM', 'en-XA', 'ar-XB', 'ckb'];
  i integer;
begin
  for i in 1 .. array_length(tags, 1) loop
    perform public.set_my_language(tags[i], null, now() - interval '40 minutes' + make_interval(secs => i));
    perform tests.is((select p.locale from public.profiles p where p.id = auth.uid()), tags[i],
                     format('a well-formed tag is taken: %s', tags[i]));
  end loop;
end
$$;

-- A tag that isn't well formed is refused with its key, and changes nothing.
select tests.throws(format('select public.set_my_language(%L, null, now() - interval ''35 minutes'')', t), '22023',
                    format('a malformed tag is refused with vt:errors.server.language.invalid: %s',
                           coalesce('"' || t || '"', 'null')),
                    'vt:errors.server.language.invalid')
  from unnest(array['', 'ZU', 'Zu', 'zu_ZA', 'zu-za', 'zu-ZAF', 'sr-latn', 'sr-LATN', 'english', 'z', 'zulu',
                    'zu-ZA-x', 'zu-', ' zu', 'zu ', 'zü', 'é', 'zu-Latn-za', '12', 'zu-ZA ', 'zu-Latn-ZA-ZA', null]) t;
select tests.is((select (p.locale, p.locale_chosen_at = now() - interval '40 minutes' + interval '10 seconds',
                         p.formats ->> 'region')::text
                   from public.profiles p where p.id = :'zola'),
                '(ckb,t,ZA)', 'and none of those refusals changed anything');

-- Formats: only the keys of DESIGN 2.4 are kept, and formats are never a reason to refuse a choice.
select tests.is(public.set_my_language('zu', '{"region": "ZA"}', now() - interval '30 minutes') -> 'formats',
                '{"region": "ZA"}'::jsonb, 'formats with some keys only are stored as sent');
select tests.is(public.set_my_language('ha', '{"region": "NG", "kept": true, "newKey": 1, "units": {"weight": "kg"}}',
                                       now() - interval '25 minutes'),
                jsonb_build_object('locale', 'ha', 'locale_chosen_at', now() - interval '25 minutes',
                                   'formats', '{"region": "NG", "kept": true}'::jsonb),
                'keys DESIGN 2.4 doesn''t name (a newer build''s) are left out, and the choice is made');
select tests.is(public.set_my_language('yo', '"automatic"', now() - interval '20 minutes'),
                jsonb_build_object('locale', 'yo', 'locale_chosen_at', now() - interval '20 minutes',
                                   'formats', '{"region": "NG", "kept": true}'::jsonb),
                'formats that are not an object leave the stored formats, and the language is still chosen');
select tests.is(public.set_my_language('ig', jsonb_build_object('region', repeat('x', 600)), now() - interval '15 minutes'),
                jsonb_build_object('locale', 'ig', 'locale_chosen_at', now() - interval '15 minutes',
                                   'formats', '{"region": "NG", "kept": true}'::jsonb),
                'formats over 512 bytes leave the stored formats too, and the language is still chosen');
select tests.is(public.set_my_language('so', 'null', now() - interval '10 minutes') -> 'formats',
                '{"region": "NG", "kept": true}'::jsonb, 'a JSON null is the same as no formats');
select tests.is(public.set_my_language('om', '{"region": null, "hourCycle": null, "firstDay": null, "digits": null}',
                                       now() - interval '5 minutes') -> 'formats',
                '{"region": null, "hourCycle": null, "firstDay": null, "digits": null}'::jsonb,
                'every field null (automatic) is stored as sent');

-- A phone whose clock runs ahead cannot claim the future.
select tests.is(public.set_my_language('xh', '{}', now() + interval '1 day'),
                jsonb_build_object('locale', 'xh', 'locale_chosen_at', now(), 'formats', '{}'::jsonb),
                'a time after now() is taken as now(), and {} stores automatic formats');
select tests.is(public.set_my_language('st', null, now() + interval '2 days') ->> 'locale', 'xh',
                'so a second "future" choice is now() again, not after the first, and any choice made later wins');

-- Only the caller's row.
select tests.is((select (p.locale, p.locale_chosen_at, p.formats)::text from public.profiles p where p.id = :'sipho'),
                null, 'the person cannot read anyone else''s row (profiles_select_own)');
select tests.act_as(:'sipho');
select tests.is(public.set_my_language('nso', null, null),
                jsonb_build_object('locale', 'nso', 'locale_chosen_at', now(), 'formats', null),
                'another person chooses for their own row; a null time is taken as now()');
select tests.act_as_postgres();
select tests.is((select string_agg(format('%s=%s/%s', p.full_name, p.locale, coalesce(p.formats::text, '<NULL>')), ', ' order by p.full_name)
                   from public.profiles p where p.id in (:'zola', :'sipho')),
                'Sipho Nkosi=nso/<NULL>, Zola Dlamini=xh/{}', 'each row holds its own person''s choice, nothing else''s');

-- Signed out, or a sign-in whose account is gone.
select tests.act_as(gen_random_uuid());
select tests.throws($$select public.set_my_language('zu', null, null)$$, '42501',
                    'a sign-in whose account is gone (no profile) is refused like signed out, with the generic key',
                    'vt:errors.server.generic');
select tests.act_as_anon();
select tests.throws($$select public.set_my_language('zu', null, null)$$, '42501', 'anon may not call it');
select tests.act_as_service_role();
select tests.throws($$select public.set_my_language('zu', null, null)$$, '42501',
                    'nor the service role: execute is for authenticated only');

-- The columns change only through set_my_language(), and hold only what DESIGN 15.1 allows.
select tests.act_as(:'zola');
select tests.throws(format('update public.profiles set %s where id = auth.uid()', s), '42501',
                    format('the person cannot write %s directly (no update grant)', split_part(s, ' ', 1)))
  from unnest(array['locale = ''de''', 'locale_chosen_at = now()', 'formats = ''{}''']) s;
select tests.lives($$update public.profiles set full_name = 'Zola D.' where id = auth.uid()$$,
                   'what the person could write before still works (the new checks pass on their row)');
select tests.act_as_postgres();
select tests.throws(format('update public.profiles set %s where id = %L', s, :'zola'), '23514',
                    format('the table refuses %s', s))
  from unnest(array['locale = ''ZU''', 'locale = ''zu-Latn-ZA-ZA''', 'locale = ''''',
                    'formats = ''[]''', 'formats = ''"x"''', 'formats = ''{"region": "ZA", "units": "metric"}''',
                    format('formats = %L', jsonb_build_object('digits', repeat('x', 520))::text)]) s;
select tests.lives(format('update public.profiles set formats = %L where id = %L',
                          '{"region": "ZA", "hourCycle": "h12", "firstDay": 7, "digits": "arab", "kept": true}', :'zola'),
                   'and takes an object with every key of DESIGN 2.4');

-- ---------------------------------------------------------------------------------------------------------
-- 3. The language chosen before signing up
-- ---------------------------------------------------------------------------------------------------------

select tests.new_user('thabo@example.test', '{"full_name": "Thabo", "role": "client", "locale": "zu"}') as thabo \gset
select tests.is((select (p.full_name, p.role, p.locale, p.locale_chosen_at = now(), p.formats)::text
                   from public.profiles p where p.id = :'thabo'),
                '(Thabo,client,zu,t,)', 'a well-formed locale in the sign-up metadata is copied, as a choice made now');
select tests.new_user('anele@example.test', '{"full_name": "Anele", "locale": "sr-Latn-RS"}') as anele \gset
select tests.is((select (p.full_name, p.role, p.locale)::text from public.profiles p where p.id = :'anele'),
                '(Anele,trainer,sr-Latn-RS)', 'a trainer''s too, with a script and a region; the rest as handle_new_user() makes it');

select count(tests.new_user(v.email, v.meta::jsonb))
  from (values ('a@example.test', '{"full_name": "A", "role": "client", "locale": "ZU-za"}'),
               ('b@example.test', '{"full_name": "B", "role": "client", "locale": 7}'),
               ('c@example.test', '{"full_name": "C", "role": "client", "locale": {"code": "zu"}}'),
               ('d@example.test', '{"full_name": "D", "role": "client", "locale": ""}'),
               ('e@example.test', '{"full_name": "E", "role": "client", "locale": null}'),
               ('f@example.test', '{"full_name": "F", "role": "client", "locale": "zu-ZA-extra-long-tag"}'),
               ('g@example.test', '{"full_name": "G", "role": "client"}')) v (email, meta);
select tests.is((select string_agg(format('%s:%s:%s:%s', p.full_name, p.role, coalesce(p.locale, '-'),
                                          coalesce(p.locale_chosen_at::text, '-')), ' ' order by p.full_name)
                   from public.profiles p join auth.users u on u.id = p.id
                  where u.email in ('a@example.test', 'b@example.test', 'c@example.test', 'd@example.test',
                                    'e@example.test', 'f@example.test', 'g@example.test')),
                'A:client:-:- B:client:-:- C:client:-:- D:client:-:- E:client:-:- F:client:-:- G:client:-:-',
                'a malformed, non-text, empty, null or missing locale is ignored, and every profile is still made');
select tests.new_user('pseudo@example.test', '{"full_name": "P", "role": "client", "locale": "ar-XB"}') as pseudo \gset
select tests.is((select p.locale from public.profiles p where p.id = :'pseudo'), 'ar-XB',
                'any well-formed tag is copied: the database checks only the shape (the apps never send a pseudo-locale)');

-- It runs on every insert into profiles, and only when the row has no language yet.
delete from public.profiles where id = :'thabo';
insert into public.profiles (id, full_name, role, locale) values (:'thabo', 'Thabo', 'client', 'af');
select tests.is((select p.locale from public.profiles p where p.id = :'thabo'), 'af',
                'a profile inserted with a language keeps it (the trigger''s condition: new.locale is null)');
delete from public.profiles where id = :'thabo';
insert into public.profiles (id, full_name, role) values (:'thabo', 'Thabo', 'client');
select tests.is((select p.locale from public.profiles p where p.id = :'thabo'), 'zu',
                'one inserted without a language takes the sign-up metadata''s');

-- A fault while copying never stops an account from being made: here the function may not read auth.users.
create role tests_no_auth nologin;
alter function private.profiles_signup_locale() owner to tests_no_auth;
select tests.new_user('h@example.test', '{"full_name": "H", "role": "client", "locale": "zu"}') as h \gset
select tests.is((select (p.full_name, p.locale)::text from public.profiles p where p.id = :'h'), '(H,)',
                'a fault while copying is only a warning: the account and its profile are made, without the language');
alter function private.profiles_signup_locale() owner to postgres;

-- handle_new_user() and auth.users are not touched.
select tests.is(md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = 'public.handle_new_user()'::regprocedure)),
                'dfbc34c933b8f8c2d247f845a3c12f92', 'handle_new_user() is unchanged (Release A''s body)');
select tests.is((select array_agg(t.tgname::text order by t.tgname) from pg_catalog.pg_trigger t
                  where t.tgrelid = 'auth.users'::regclass and not t.tgisinternal),
                array['on_auth_user_created', 'on_auth_user_deleted', 'owner_check_new_user', 'owner_check_user_change',
                      'owner_guard_auth_user'],
                'no trigger is added to auth.users');
select tests.is((select format('%s %s %s', t.tgfoid::regprocedure, (t.tgtype & 2) = 2, (t.tgtype & 4) = 4)
                   from pg_catalog.pg_trigger t
                  where t.tgrelid = 'public.profiles'::regclass and t.tgname = 'profiles_signup_locale'),
                'private.profiles_signup_locale() t t',
                'the copy is profiles_signup_locale, a before-insert row trigger on public.profiles');

-- ---------------------------------------------------------------------------------------------------------
-- 4. The Terms proof: record_terms() with and without locale and shown
-- ---------------------------------------------------------------------------------------------------------

-- Old payloads answer exactly as before: the same payloads through Release A's record_terms() (for one person)
-- and Release C's (for another) give the same answers, the same records and the same profile columns.
select tests.new_user('old@example.test', '{"full_name": "Old", "role": "client"}') as old_way \gset
select tests.new_user('new@example.test', '{"full_name": "New", "role": "client"}') as new_way \gset
create temporary table terms_payloads (n integer primary key, terms jsonb, via text);
insert into terms_payloads (n, terms, via) values
  (1, jsonb_build_object('version', '2026-10-11', 'app', 'client', 'checks', '{"age": true, "terms": true, "health": true}'::jsonb,
                         'platform', 'android', 'accepted_at', now() - interval '1 minute'), 'sign_up'),
  (2, null, 'app'),
  (3, '[1, 2]', 'app'),
  (4, '"2026-10-11"', 'app'),
  (5, '{"version": "2026-1-1", "app": "client", "checks": {"age": true, "terms": true, "health": true}}', 'app'),
  (6, '{"version": "2099-01-01", "app": "client", "checks": {"age": true, "terms": true, "health": true}}', 'app'),
  (7, '{"version": "2026-10-11", "app": "web", "checks": {"age": true, "terms": true, "health": true}}', 'app'),
  (8, '{"version": "2026-10-11", "app": "client", "checks": {"age": true, "terms": true}}', 'app'),
  (9, '{"version": "2026-10-11", "app": "client", "checks": {"age": "true", "terms": true, "health": true}}', 'app'),
  (10, '{"version": "2026-10-11", "app": "client", "checks": {"age": true, "terms": true, "health": true}, "platform": "windows", "accepted_at": "soon"}', 'app'),
  (11, jsonb_build_object('version', '2026-10-11', 'app', 'coach', 'checks', '{"age": true, "terms": true, "health": true}'::jsonb,
                          'platform', 'ios', 'accepted_at', now() - interval '2 years'), 'app'),
  (12, jsonb_build_object('version', '2026-10-11', 'app', 'coach', 'checks', '{"age": true, "terms": true, "health": true}'::jsonb,
                          'platform', 'web', 'accepted_at', now() + interval '1 hour'), 'app'),
  (13, '{"version": "2026-10-11", "app": "client", "checks": {"age": true, "terms": true, "health": true}, "platform": "android"}', 'app');
select tests.is((select array_agg(format('%s %s', t.n, pg_temp.record_terms_a(:'old_way', t.terms, t.via)) order by t.n)
                   from terms_payloads t),
                (select array_agg(format('%s %s', t.n, public.record_terms(:'new_way', t.terms, t.via)) order by t.n)
                   from terms_payloads t),
                'record_terms() answers every old payload (good, malformed, incomplete, unpublished, repeated) as before');
select tests.is((select array_agg(format('%s %s %s %s %s %s', a.version, a.app, a.checks, a.platform, a.via, a.device_time)
                                  order by a.app, a.platform)
                   from public.terms_acceptances a where a.user_id = :'new_way'),
                (select array_agg(format('%s %s %s %s %s %s', a.version, a.app, a.checks, a.platform, a.via, a.device_time)
                                  order by a.app, a.platform)
                   from public.terms_acceptances a where a.user_id = :'old_way'),
                'and records exactly the same rows');
select tests.ok((select count(*) = 4 and bool_and(a.locale is null and a.shown is null)
                   from public.terms_acceptances a where a.user_id = :'new_way'),
                'with locale and shown left empty, since none was sent (four records: client android, other; coach ios, web)');
select tests.is((select (p.terms_version, p.terms_accepted_at = now())::text from public.profiles p where p.id = :'new_way'),
                (select (p.terms_version, p.terms_accepted_at = now())::text from public.profiles p where p.id = :'old_way'),
                'and the profile''s terms_version and terms_accepted_at alike');

-- New payloads: the language and how the short legal texts were shown.
select tests.ok(public.record_terms(:'new_way', jsonb_build_object('version', '2026-10-11', 'app', 'client',
                  'checks', '{"age": true, "terms": true, "health": true}'::jsonb, 'platform', 'ios',
                  'accepted_at', now(), 'locale', 'af', 'shown', 'summary'), 'app'),
                'a payload with locale and shown is recorded');
select tests.ok(public.record_terms(:'new_way', jsonb_build_object('version', '2026-10-11', 'app', 'client',
                  'checks', '{"age": true, "terms": true, "health": true}'::jsonb, 'platform', 'web',
                  'locale', 'AF', 'shown', 'full'), 'app'),
                'one with a malformed locale and an unknown shown is recorded too: never refused for them');
select tests.ok(public.record_terms(:'new_way', jsonb_build_object('version', '2026-10-11', 'app', 'coach',
                  'checks', '{"age": true, "terms": true, "health": true}'::jsonb, 'platform', 'android',
                  'locale', 'zu', 'shown', 'english'), 'app'),
                'and one with zu shown in English');
select tests.is((select array_agg(format('%s/%s %s %s', a.app, a.platform, coalesce(a.locale, '-'), coalesce(a.shown, '-'))
                                  order by a.app, a.platform)
                   from public.terms_acceptances a where a.user_id = :'new_way'),
                array['client/android - -', 'client/ios af summary', 'client/other - -', 'client/web - -',
                      'coach/android zu english', 'coach/ios - -', 'coach/web - -'],
                'record_terms() stores a well-formed locale and english or summary, and null for anything else');
select tests.ok(not public.record_terms(:'new_way', '{"version": "2026-10-11", "app": "client", "locale": "zu", "shown": "english"}', 'app'),
                'locale and shown never make a payload good that wasn''t (no ticks: false, as before)');

-- Through the apps' calls: accept_terms() and the sign-up.
select tests.new_user('signup@example.test', jsonb_build_object('full_name', 'Ayesha', 'role', 'client', 'locale', 'ur',
         'terms', jsonb_build_object('version', '2026-10-11', 'app', 'client', 'checks', '{"age": true, "terms": true, "health": true}'::jsonb,
                                     'platform', 'android', 'accepted_at', now(), 'locale', 'ur', 'shown', 'english'))) as ayesha \gset
select tests.is((select format('%s %s %s', a.via, a.locale, a.shown) from public.terms_acceptances a where a.user_id = :'ayesha'),
                'sign_up ur english', 'the Terms sent with a sign-up keep their locale and shown');
select tests.act_as(:'ayesha');
select public.accept_terms(jsonb_build_object('version', '2026-10-11', 'app', 'coach',
         'checks', '{"age": true, "terms": true, "health": true}'::jsonb, 'platform', 'ios', 'accepted_at', now())) as accepted \gset
select tests.is(:'accepted'::jsonb, jsonb_build_object('version', '2026-10-11', 'accepted_at', now()),
                'accept_terms() with an old payload answers as before');
select public.accept_terms(jsonb_build_object('version', '2026-10-11', 'app', 'coach',
         'checks', '{"age": true, "terms": true, "health": true}'::jsonb, 'platform', 'web', 'accepted_at', now(),
         'locale', 'ur', 'shown', 'summary')) as accepted \gset
select tests.is(:'accepted'::jsonb, jsonb_build_object('version', '2026-10-11', 'accepted_at', now()),
                'and with a new one the same');
select tests.is((select array_agg(format('%s/%s %s %s', a.app, a.platform, coalesce(a.locale, '-'), coalesce(a.shown, '-'))
                                  order by a.app, a.platform)
                   from public.terms_acceptances a where a.user_id = auth.uid()),
                array['client/android ur english', 'coach/ios - -', 'coach/web ur summary'],
                'the person reads their own records with locale and shown (terms_acceptances_select_own)');
select tests.throws($$select public.accept_terms('{"version": "2026-10-11", "app": "coach", "locale": "zu"}')$$, '22023',
                    'accept_terms() refuses an incomplete payload as before, locale or not');
select tests.act_as_postgres();
select tests.throws(format('update public.terms_acceptances set %s where user_id = %L', s, :'ayesha'), '23514',
                    format('terms_acceptances refuses %s', s))
  from unnest(array['locale = ''UR''', 'shown = ''full''', 'shown = ''''']) s;

-- ---------------------------------------------------------------------------------------------------------
-- 5. The health form: save_health_form_v2(), and v1 clearing the language
-- ---------------------------------------------------------------------------------------------------------

select from set_config('tests.answers',
  '{"heart": false, "chest_pain": false, "dizzy": false, "condition": false, "medicine": false, "joints": true, "supervised": false, "pregnant": false}',
  true);
select tests.new_user('lindiwe@example.test', '{"full_name": "Lindiwe Mokoena", "role": "client"}') as lindiwe \gset
select tests.new_user('pieter@example.test', '{"full_name": "Pieter van Wyk", "role": "client"}') as pieter \gset

select tests.act_as(:'lindiwe');
select public.save_health_form_v2(current_setting('tests.answers')::jsonb, 'Knee operation in 2024', 'Thandeka Mokoena',
                                  '+27 82 555 0101', 'Lindiwe Mokoena', 'zu') as form \gset
select tests.is(:'form'::jsonb ->> 'locale', 'zu', 'save_health_form_v2() saves the form with the language of its questions');
select tests.is(:'form'::jsonb, public.my_health_form(), 'and answers the form as my_health_form() gives it, as v1 does');
select tests.is((select (h.answers -> 'joints', h.details, h.emergency_name, h.signed_name, h.needs_doctor, h.signed_at = now(), h.locale)::text
                   from public.health_forms h where h.user_id = auth.uid()),
                '(true,"Knee operation in 2024","Thandeka Mokoena","Lindiwe Mokoena",t,t,zu)',
                'the row holds what v1 saves, signed now, and the locale');

select tests.act_as(:'pieter');
select public.save_health_form(current_setting('tests.answers')::jsonb, null, null, null, 'Pieter van Wyk') as v1_form \gset
select tests.is(array(select jsonb_object_keys(:'v1_form'::jsonb) order by 1), array(select jsonb_object_keys(:'form'::jsonb) order by 1),
                'v1 and v2 answer with the same keys (v1''s answer now includes locale, null)');
select tests.is(:'v1_form'::jsonb -> 'locale', 'null'::jsonb, 'a form saved only with v1 (an older build) has no language');

-- v2 refuses what v1 refuses, with v1's words, and one thing more: a malformed tag (nothing is saved then).
select tests.is(pg_temp.error_of(format('select public.save_health_form_v2(%L, null, null, null, %L, ''af'')', a, n)),
                pg_temp.error_of(format('select public.save_health_form(%L, null, null, null, %L)', a, n)),
                format('v2 answers as v1: %s', w))
  from (values ('{"heart": true}', 'Pieter van Wyk', 'an answer missing'),
               (null, 'Pieter van Wyk', 'no answers'),
               (current_setting('tests.answers'), 'P', 'a name too short to sign')) v (a, n, w);
select tests.throws(format('select public.save_health_form_v2(%L, null, null, null, ''Pieter van Wyk'', ''ZU'')',
                           current_setting('tests.answers')), '22023',
                    'a malformed language is refused with vt:errors.server.language.invalid', 'vt:errors.server.language.invalid');
select tests.is((select h.locale from public.health_forms h where h.user_id = auth.uid()), null,
                'and the form is left as it was');
select tests.act_as(gen_random_uuid());
select tests.is(pg_temp.error_of(format('select public.save_health_form_v2(%L, null, null, null, ''No One'', ''en'')',
                                        current_setting('tests.answers'))),
                '42501: Not signed in', 'a sign-in with no account is refused by v1''s own check, as with v1');
select tests.act_as(:'pieter');
select tests.is(public.save_health_form_v2(current_setting('tests.answers')::jsonb, null, null, null, 'Pieter van Wyk', null) -> 'locale',
                'null'::jsonb, 'a null language saves the form with none');
select tests.is(public.save_health_form_v2(current_setting('tests.answers')::jsonb, null, null, null, 'Pieter van Wyk', 'af') ->> 'locale',
                'af', 'and a language given later is saved with the form');

-- Signed with v2 in isiZulu, then again with v1 (an older build, whose questions were in English): no language.
select tests.act_as_postgres();
update public.health_forms set signed_at = signed_at - interval '1 day' where user_id = :'lindiwe';
select tests.is((select h.locale from public.health_forms h where h.user_id = :'lindiwe'), null,
                'a change of signed_at that leaves the locale as it was clears it (health_forms_clear_locale)');
update public.health_forms set locale = 'zu' where user_id = :'lindiwe';
select tests.is((select h.locale from public.health_forms h where h.user_id = :'lindiwe'), 'zu',
                'a change of the locale alone (v2''s second statement) keeps it');
update public.health_forms set signed_at = signed_at - interval '1 hour', locale = 'xh' where user_id = :'lindiwe';
select tests.is((select h.locale from public.health_forms h where h.user_id = :'lindiwe'), 'xh',
                'and so does a statement that changes both');
update public.health_forms set locale = 'zu', details = 'Knee operation in 2024 (left)' where user_id = :'lindiwe';
select tests.act_as(:'lindiwe');
select public.save_health_form(current_setting('tests.answers')::jsonb, 'Knee operation in 2024', 'Thandeka Mokoena',
                               '+27 82 555 0101', 'Lindiwe Mokoena') as v1_form \gset
select tests.is(:'v1_form'::jsonb -> 'locale', 'null'::jsonb,
                'a form signed with v2 in zu and then with v1 ends with locale null, and v1 answers so');
select tests.is((select (h.locale, h.signed_at = now(), h.details)::text from public.health_forms h where h.user_id = auth.uid()),
                '(,t,"Knee operation in 2024")', 'the row too: signed again now, with v1''s answers and no language');
select tests.is(public.save_health_form_v2(current_setting('tests.answers')::jsonb, 'Knee operation in 2024', 'Thandeka Mokoena',
                                           '+27 82 555 0101', 'Lindiwe Mokoena', 'en') ->> 'locale',
                'en', 'signed again with v2 (questions shown in English): en');

-- The trainer's copy shows it too, and v1's other readers answer as before with one key more.
select tests.ok((select public.my_health_form() ? 'locale'), 'my_health_form() includes the locale');

-- ---------------------------------------------------------------------------------------------------------
-- 6. Grants
-- ---------------------------------------------------------------------------------------------------------

select tests.act_as_postgres();
select tests.is((select string_agg(format('%s:%s', r, has_function_privilege(r, f::regprocedure, 'execute')), ' ' order by r)
                   from unnest(array['anon', 'authenticated', 'service_role']) r),
                w, format('%s: %s', f, w))
  from (values ('public.set_my_language(text,jsonb,timestamp with time zone)', 'anon:f authenticated:t service_role:f'),
               ('public.save_health_form_v2(jsonb,text,text,text,text,text)', 'anon:f authenticated:t service_role:t'),
               ('public.save_health_form(jsonb,text,text,text,text)', 'anon:f authenticated:t service_role:t'),
               ('public.record_terms(uuid,jsonb,text)', 'anon:f authenticated:f service_role:t'),
               ('private.profiles_signup_locale()', 'anon:f authenticated:f service_role:f'),
               ('private.health_forms_clear_locale()', 'anon:f authenticated:f service_role:f')) v (f, w);
select tests.ok(not exists (select 1 from pg_catalog.pg_proc p, aclexplode(p.proacl) a
                             where p.oid in ('public.set_my_language(text,jsonb,timestamp with time zone)'::regprocedure,
                                             'public.save_health_form_v2(jsonb,text,text,text,text,text)'::regprocedure,
                                             'public.record_terms(uuid,jsonb,text)'::regprocedure,
                                             'private.profiles_signup_locale()'::regprocedure,
                                             'private.health_forms_clear_locale()'::regprocedure)
                               and a.grantee = 0),
                'none of them is open to PUBLIC');
select tests.ok((select p.proacl is not distinct from (select q.proacl from pg_catalog.pg_proc q
                                                         where q.oid = 'public.save_health_form(jsonb,text,text,text,text)'::regprocedure)
                   from pg_catalog.pg_proc p where p.oid = 'public.save_health_form_v2(jsonb,text,text,text,text,text)'::regprocedure),
                'save_health_form_v2() has exactly save_health_form()''s grants');
select tests.ok((select bool_and(p.prosecdef and p.proconfig = array['search_path=""'])
                   from pg_catalog.pg_proc p
                  where p.oid in ('public.set_my_language(text,jsonb,timestamp with time zone)'::regprocedure,
                                  'public.save_health_form_v2(jsonb,text,text,text,text,text)'::regprocedure,
                                  'public.record_terms(uuid,jsonb,text)'::regprocedure,
                                  'private.profiles_signup_locale()'::regprocedure)),
                'the functions that write for the person are security definer with an empty search_path');
select tests.is((select string_agg(format('%s:%s', r, has_column_privilege(r, 'public.terms_acceptances', c, 'select')), ' ' order by c, r)
                   from unnest(array['anon', 'authenticated']) r, unnest(array['locale', 'shown']) c),
                'anon:f authenticated:t anon:f authenticated:t',
                'the person may read locale and shown of their Terms records; anon may not');
select tests.is((select string_agg(format('%s:%s', c, has_column_privilege('authenticated', 'public.profiles', c, 'update')), ' ' order by c)
                   from unnest(array['formats', 'locale', 'locale_chosen_at']) c),
                'formats:f locale:f locale_chosen_at:f', 'and may not update the language columns');

-- ---------------------------------------------------------------------------------------------------------
-- 7. The guard: the file stops, with nothing changed, unless record_terms() is what it was written against
-- ---------------------------------------------------------------------------------------------------------

select tests.is(md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = 'pg_temp.record_terms_a(uuid,jsonb,text)'::regprocedure)),
                substring(:'release_c' from 'is distinct from ''([0-9a-f]{32})'''),
                'the guard''s checksum is that of record_terms() as 20261011130000_terms.sql made it');
select tests.throws(:'release_c', 'P0001', 'applied again (record_terms() is now Release C''s), the file stops');
select tests.ok(pg_temp.error_of(:'release_c') like
                  'P0001: Release C language: public.record_terms(uuid,jsonb,text) is not what this migration was written against.%',
                'at its guard, which says what to do');

-- With record_terms() as Release A left it, the guard lets the file through: it then stops at the first column
-- it added already, which shows the guard passed.
select tests.lives(:'record_terms_a', '(record_terms() put back as Release A made it)');
select tests.ok(pg_temp.error_of(:'release_c') like '42701: column "locale" of relation "profiles" already exists',
                'with record_terms() as Release A made it, the guard lets the file through');
-- Changed in any way since, even only a comment in its body, and the file stops at the guard.
select tests.lives(replace(:'record_terms_a', '-- All three boxes, each exactly true.', '-- All three boxes.'),
                   '(record_terms() changed after Release A)');
select tests.ok(pg_temp.error_of(:'release_c') like 'P0001: Release C language: public.record_terms(uuid,jsonb,text) is not what%',
                'a record_terms() changed since Release A stops the file at its guard');
select tests.lives(:'record_terms_a', '(record_terms() put back as Release A made it)');
alter function public.save_health_form(jsonb, text, text, text, text) rename to save_health_form_gone;
select tests.ok(pg_temp.error_of(:'release_c') like 'P0001: Release C language: public.save_health_form(jsonb,text,text,text,text) is missing%',
                'and without save_health_form(), which v2 calls, it stops at the guard too');
