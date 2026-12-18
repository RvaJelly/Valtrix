-- Release C, file 4: supabase/migrations/20261203130000_release_c_announcements.sql (docs/worldwide/DESIGN.md 7.6,
-- 12.3, 15.1; PLAN.md O1). The translations column and its check, owner_save_announcement_translations() (the owner
-- only), current_announcements_v2() (the caller's language when the owner wrote it, English otherwise, the rows of
-- current_announcements()), current_announcements() unchanged beside it, the grants and the guard. Run by
-- supabase/tests/run.mjs inside a transaction it rolls back.

select m.sql as announcements_file from tests.migrations m where m.name = '20261203130000_release_c_announcements.sql' \gset
select m.sql as owner_file from tests.migrations m where m.name = '20261015090000_owner_centre.sql' \gset
select from set_config('tests.announcements_file', :'announcements_file', true);

-- ---------------------------------------------------------------------------------------------------------
-- 1. The file: after Release C's first three, its guard first, nothing but additions
-- ---------------------------------------------------------------------------------------------------------

select tests.ok((select array_agg(m.name order by m.name) from tests.migrations m where m.name >= '20261203000000'
                    and m.name <= '20261203130000_release_c_announcements.sql')
                  @> array['20261203100000_release_c_language.sql', '20261203130000_release_c_announcements.sql']
                and (select max(m.name) from tests.migrations m where m.name <= '20261203130000_release_c_announcements.sql')
                  = '20261203130000_release_c_announcements.sql',
                'the file comes after Release C''s first file, which adds profiles.locale');
select tests.ok(ltrim(regexp_replace(:'announcements_file', '--[^\n]*', '', 'g'), E' \t\r\n') like 'do $$%public.current_announcements(text)%',
                'its first statement is the guard, so a stop leaves nothing of it behind');
select tests.ok(regexp_replace(regexp_replace(:'announcements_file', '\$\$.*?\$\$', '', 'g'), '--[^\n]*', '', 'g')
                  !~* '(^|;)\s*(insert|update|delete|truncate|drop)\s',
                'outside function bodies it only adds: no insert, update, delete, truncate or drop (DESIGN 15.2)');
select tests.ok(:'announcements_file' !~* 'create\s+or\s+replace', 'it re-creates nothing');
select tests.ok(regexp_replace(:'announcements_file', '--[^\n]*', '', 'g') !~* 'vt:', 'its refusals are the owner''s only: English, with no vt: hint (DESIGN 7.10)');

-- ---------------------------------------------------------------------------------------------------------
-- 2. The column and its check
-- ---------------------------------------------------------------------------------------------------------

select tests.is((select format('%s %s %s', c.data_type, c.is_nullable, c.column_default) from information_schema.columns c
                  where c.table_schema = 'private' and c.table_name = 'announcements' and c.column_name = 'translations'),
                'jsonb NO ''{}''::jsonb', 'private.announcements.translations is jsonb, not null, {} by default');
select tests.is((select array_agg(c.column_name::text order by c.ordinal_position) from information_schema.columns c
                  where c.table_schema = 'private' and c.table_name = 'announcements'),
                array['id', 'audience', 'title', 'body', 'starts_at', 'ends_at', 'stopped_at', 'created_at', 'created_by',
                      'updated_at', 'translations'],
                'the other columns are as they were');
select tests.ok(not has_table_privilege('authenticated', 'private.announcements', 'select')
                and not has_table_privilege('anon', 'private.announcements', 'select'),
                'nobody reads the table directly');

-- Rows for the rest of the file: one for each audience, one stopped, one ended, one not started, at fixed times.
insert into private.announcements (id, audience, title, body, starts_at, ends_at, stopped_at) values
  ('a0000000-0000-4000-8000-000000000001', 'everyone', 'Planned maintenance', 'Voltrix is down for an hour on Sunday.',
   now() - interval '1 day', now() + interval '6 days', null),
  ('a0000000-0000-4000-8000-000000000002', 'coach', 'Payments are moving', 'Subscriptions are paid through the app stores.',
   now() - interval '2 days', now() + interval '5 days', null),
  ('a0000000-0000-4000-8000-000000000003', 'client', 'Log food by barcode', 'Scan the barcode on a pack.',
   now() - interval '3 days', now() + interval '4 days', null),
  ('a0000000-0000-4000-8000-000000000004', 'everyone', 'Stopped one', 'Never shown.',
   now() - interval '1 day', now() + interval '6 days', now() - interval '1 hour'),
  ('a0000000-0000-4000-8000-000000000005', 'everyone', 'Ended one', 'Not any more.',
   now() - interval '10 days', now() - interval '1 day', null),
  ('a0000000-0000-4000-8000-000000000006', 'everyone', 'Later one', 'Not yet.',
   now() + interval '1 day', now() + interval '6 days', null);

select tests.is((select count(*)::integer from private.announcements a where a.translations = '{}'::jsonb), 6,
                'a row written without translations has none');

select tests.lives($$update private.announcements set translations = '{"zu": {"title": "Ukulungiswa", "body": "I-Voltrix ayitholakali."}, "pt-BR": {"title": "Manutenção", "body": "Fora do ar por uma hora."}}'
                    where id = 'a0000000-0000-4000-8000-000000000005'$$,
                   'the check takes well-formed translations');
select tests.throws($$update private.announcements set translations = '[]' where id = 'a0000000-0000-4000-8000-000000000005'$$,
                    '23514', 'the check refuses translations that are not an object');
select tests.throws($$update private.announcements set translations = '{"en": {"title": "A", "body": "B"}}' where id = 'a0000000-0000-4000-8000-000000000005'$$,
                    '23514', 'the check refuses English, which is the message itself');
select tests.throws($$update private.announcements set translations = '{"zulu": {"title": "A", "body": "B"}}' where id = 'a0000000-0000-4000-8000-000000000005'$$,
                    '23514', 'the check refuses a tag that is not well formed');
select tests.throws($$update private.announcements set translations = '{"zu": {"title": "A"}}' where id = 'a0000000-0000-4000-8000-000000000005'$$,
                    '23514', 'the check refuses a translation without a message');
select tests.throws($$update private.announcements set translations = '{"zu": {"title": "A", "body": "B", "extra": "C"}}' where id = 'a0000000-0000-4000-8000-000000000005'$$,
                    '23514', 'the check refuses words other than the title and the message');
select tests.throws(format($$update private.announcements set translations = '{"zu": {"title": "%s", "body": "B"}}' where id = 'a0000000-0000-4000-8000-000000000005'$$, repeat('x', 61)),
                    '23514', 'the check refuses a title over 60 characters');
select tests.throws(format($$update private.announcements set translations = '{"zu": {"title": "A", "body": "%s"}}' where id = 'a0000000-0000-4000-8000-000000000005'$$, repeat('x', 281)),
                    '23514', 'the check refuses a message over 280 characters');
select tests.throws($$update private.announcements set translations = '{"zu": {"title": " A", "body": "B"}}' where id = 'a0000000-0000-4000-8000-000000000005'$$,
                    '23514', 'the check refuses words with spaces at their ends');
select tests.throws($$update private.announcements set translations = '{"zu": {"title": "", "body": "B"}}' where id = 'a0000000-0000-4000-8000-000000000005'$$,
                    '23514', 'the check refuses an empty title');

-- ---------------------------------------------------------------------------------------------------------
-- 3. People: the owner, a trainer in isiZulu, a client in Portuguese (Portugal), one with no language
-- ---------------------------------------------------------------------------------------------------------

select tests.new_user('ryan@example.test', '{"full_name": "Ryan", "role": "trainer"}') as ryan \gset
select tests.new_user('thandi@example.test', '{"full_name": "Thandi", "role": "trainer"}') as thandi \gset
select tests.new_user('joana@example.test', '{"full_name": "Joana", "role": "client"}') as joana \gset
select tests.new_user('sipho@example.test', '{"full_name": "Sipho", "role": "client"}') as sipho \gset
update public.profiles set is_admin = true where id = :'ryan';
update public.profiles set locale = 'zu', locale_chosen_at = now() where id = :'thandi';
update public.profiles set locale = 'pt-PT', locale_chosen_at = now() where id = :'joana';
select tests.is((select array_agg(coalesce(p.locale, '-') order by p.full_name) from public.profiles p
                  where p.id in (:'ryan', :'thandi', :'joana', :'sipho')),
                array['pt-PT', '-', '-', 'zu'], 'the people are set up');

-- ---------------------------------------------------------------------------------------------------------
-- 4. owner_save_announcement_translations(): the owner only
-- ---------------------------------------------------------------------------------------------------------

select tests.act_as(:'thandi');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{}')$$,
                    '42501', 'a trainer may not save translations');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', null)$$,
                    '42501', 'nor read them');
select tests.act_as(:'sipho');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{}')$$,
                    '42501', 'a client may not save translations');
select tests.act_as_anon();
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', (select '{}'::jsonb))$$,
                    '42501', 'signed out, the function is refused');
select tests.act_as_service_role();
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', (select '{}'::jsonb))$$,
                    '42501', 'the service role may not run it either');

-- With the authenticator app required, the owner needs a login at aal2, as for owner_save_announcement().
select tests.act_as_postgres();
update private.app_controls set owner_requires_mfa = true;
select tests.act_as(:'ryan');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{}')$$,
                    '42501', 'the owner without the authenticator app is refused when it is required', 'mfa');
select tests.act_as(:'ryan', '{"aal": "aal2"}');
select tests.lives($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', null)$$,
                   'and may read them at aal2');
select tests.act_as_postgres();
update private.app_controls set owner_requires_mfa = false;

select tests.act_as(:'ryan');
select tests.is(public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', null),
                '{"id": "a0000000-0000-4000-8000-000000000001", "translations": {}}'::jsonb,
                'null reads: a message with no translations answers {}');
select tests.is(public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001',
                  '{"zu": {"title": "  Ukulungiswa okuhleliwe ", "body": "I-Voltrix ayitholakali ihora elilodwa ngeSonto.  "},
                    "pt-BR": {"title": "Manutenção planejada", "body": "O Voltrix fica fora do ar por uma hora no domingo."},
                    "ar": {"title": "صيانة مجدولة", "body": "سيتوقف Voltrix لمدة ساعة يوم الأحد."}}'),
                '{"id": "a0000000-0000-4000-8000-000000000001", "translations": {
                    "ar": {"body": "سيتوقف Voltrix لمدة ساعة يوم الأحد.", "title": "صيانة مجدولة"},
                    "zu": {"body": "I-Voltrix ayitholakali ihora elilodwa ngeSonto.", "title": "Ukulungiswa okuhleliwe"},
                    "pt-BR": {"body": "O Voltrix fica fora do ar por uma hora no domingo.", "title": "Manutenção planejada"}}}'::jsonb,
                'the owner saves translations, trimmed, and gets them back as stored');
select tests.act_as_postgres();
select tests.is((select a.translations ->> 'zu' from private.announcements a where a.id = 'a0000000-0000-4000-8000-000000000001')::jsonb,
                '{"title": "Ukulungiswa okuhleliwe", "body": "I-Voltrix ayitholakali ihora elilodwa ngeSonto."}'::jsonb,
                'they are stored on the announcement');
select tests.act_as(:'ryan');
select tests.act_as_postgres();
select tests.is((select format('%s|%s', a.title, a.body) from private.announcements a where a.id = 'a0000000-0000-4000-8000-000000000001'),
                'Planned maintenance|Voltrix is down for an hour on Sunday.', 'the English title and body are untouched');
select tests.act_as(:'ryan');
select tests.act_as_postgres();
select tests.is((select format('%s %s %s %s', l.action, l.target_kind, l.target_label, l.details) from private.owner_audit l
                  where l.target_id = 'a0000000-0000-4000-8000-000000000001' order by l.id desc limit 1),
                'announce_changed announcement Planned maintenance {"translations": ["ar", "pt-BR", "zu"]}',
                'the activity log says the message changed, and which languages it now has');
select tests.act_as(:'ryan');
select tests.is(public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', null) -> 'translations' ->> 'pt-BR',
                '{"body": "O Voltrix fica fora do ar por uma hora no domingo.", "title": "Manutenção planejada"}',
                'null reads them back unchanged');
select tests.is(public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000002',
                  '{"zu": {"title": "Ukukhokha kuyashintsha", "body": "Okubhaliselwe kukhokhelwa ezitolo zezinhlelo zokusebenza."}}')
                  -> 'translations' ->> 'zu' is not null, true,
                'a second message gets its own translation');

-- A language left out is removed; {} removes them all.
select tests.lives($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000003',
                     '{"zu": {"title": "Bhala ukudla", "body": "Skena ibhakhodi."}, "af": {"title": "Kos met strepieskode", "body": "Skandeer die strepieskode."}}')$$,
                   'two translations for the third message');
select tests.act_as_postgres();
select tests.is((select array_agg(k order by k) from private.announcements a, jsonb_object_keys(a.translations) k
                  where a.id = 'a0000000-0000-4000-8000-000000000003'), array['af', 'zu'], 'both stored');
select tests.act_as(:'ryan');
select tests.lives($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000003',
                     '{"af": {"title": "Kos met strepieskode", "body": "Skandeer die strepieskode."}}')$$,
                   'saved again without isiZulu');
select tests.act_as_postgres();
select tests.is((select array_agg(k order by k) from private.announcements a, jsonb_object_keys(a.translations) k
                  where a.id = 'a0000000-0000-4000-8000-000000000003'), array['af'], 'isiZulu is removed');
select tests.act_as(:'ryan');
select tests.is(public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000003', '{}') -> 'translations',
                '{}'::jsonb, '{} removes them all');

-- What it refuses, in English, as the owner's other refusals (DESIGN 7.10).
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000099', '{}')$$,
                    'P0002', 'a message that is not there');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000004', '{}')$$,
                    'P0002', 'a stopped message, as owner_save_announcement() refuses it');
select tests.is(public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000004', null) -> 'translations',
                '{}'::jsonb, 'a stopped message''s translations can still be read');
select tests.lives($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000005',
                     '{"zu": {"title": "Kuphelile", "body": "Akusekho."}}')$$,
                   'an ended message that was never stopped can change, as with owner_save_announcement()');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '["zu"]')$$,
                    '22023', 'translations that are not an object');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{"en": {"title": "A", "body": "B"}}')$$,
                    '22023', 'English, which is the message itself');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{"en-GB": {"title": "A", "body": "B"}}')$$,
                    '22023', 'or any English');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{"isiZulu": {"title": "A", "body": "B"}}')$$,
                    '22023', 'a language that is not a well-formed tag');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{"zu": "Ukulungiswa"}')$$,
                    '22023', 'words that are not a title and a message');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{"zu": {"title": "   ", "body": "B"}}')$$,
                    '22023', 'a blank title');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{"zu": {"title": 5, "body": "B"}}')$$,
                    '22023', 'a title that is not text');
select tests.throws(format($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{"zu": {"title": "%s", "body": "B"}}')$$, repeat('x', 61)),
                    '22023', 'a title over 60 characters');
select tests.lives(format($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000005', '{"zu": {"title": "%s", "body": "%s"}}')$$, repeat('x', 60), repeat('y', 280)),
                   'a title of 60 characters and a message of 280, the English row''s limits');
select tests.throws($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{"zu": {"title": "A"}}')$$,
                    '22023', 'a missing message');
select tests.throws(format($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', '{"zu": {"title": "A", "body": "%s"}}')$$, repeat('x', 281)),
                    '22023', 'a message over 280 characters');
select tests.throws(format($$select public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000001', %L)$$,
                      (select jsonb_object_agg('l' || lpad(i::text, 2, 'a'), '{"title": "A", "body": "B"}'::jsonb)
                         from generate_series(1, 121) i)),
                    '22023', 'more than 120 languages');
select tests.act_as_postgres();
select tests.is((select array_agg(k order by k) from private.announcements a, jsonb_object_keys(a.translations) k
                  where a.id = 'a0000000-0000-4000-8000-000000000001'), array['ar', 'pt-BR', 'zu'],
                'a refused save leaves the translations as they were');
select tests.act_as(:'ryan');
select tests.is((select owner_save_announcement_translations ->> 'id'
                   from public.owner_save_announcement_translations('a0000000-0000-4000-8000-000000000006', '{}')),
                'a0000000-0000-4000-8000-000000000006', 'a message that has not started yet can have translations');

-- owner_save_announcement() leaves them as they are when the English changes.
select tests.lives($$select public.owner_save_announcement('a0000000-0000-4000-8000-000000000001', 'everyone', 'Planned maintenance',
                     'Voltrix is down for an hour on Sunday night.', now() - interval '1 day', now() + interval '6 days')$$,
                   'the owner changes the English');
select tests.act_as_postgres();
select tests.is((select array_agg(k order by k) from private.announcements a, jsonb_object_keys(a.translations) k
                  where a.id = 'a0000000-0000-4000-8000-000000000001'), array['ar', 'pt-BR', 'zu'],
                'and the translations stay');
select tests.act_as(:'ryan');

-- ---------------------------------------------------------------------------------------------------------
-- 5. current_announcements_v2(): the caller's language when the owner wrote it, English otherwise
-- ---------------------------------------------------------------------------------------------------------

-- Thandi's account is in isiZulu: the two coach messages that have isiZulu come in isiZulu.
select tests.act_as(:'thandi');
select tests.is((select array_agg(format('%s|%s|%s|%s', a.id, a.title, a.body, a.locale)) from public.current_announcements_v2('coach') a),
                array['a0000000-0000-4000-8000-000000000001|Ukulungiswa okuhleliwe|I-Voltrix ayitholakali ihora elilodwa ngeSonto.|zu',
                      'a0000000-0000-4000-8000-000000000002|Ukukhokha kuyashintsha|Okubhaliselwe kukhokhelwa ezitolo zezinhlelo zokusebenza.|zu'],
                'a trainer in isiZulu gets the isiZulu, with its language');
select tests.is((select array_agg(format('%s|%s|%s|%s|%s', a.id, a.title, a.body, a.starts_at, a.ends_at)) from public.current_announcements('coach') a),
                array['a0000000-0000-4000-8000-000000000001|Planned maintenance|Voltrix is down for an hour on Sunday night.|'
                        || (now() - interval '1 day')::text || '|' || (now() + interval '6 days')::text,
                      'a0000000-0000-4000-8000-000000000002|Payments are moving|Subscriptions are paid through the app stores.|'
                        || (now() - interval '2 days')::text || '|' || (now() + interval '5 days')::text],
                'current_announcements() still answers the English to the same person');
select tests.is((select array_agg(format('%s|%s|%s', a.id, a.starts_at, a.ends_at)) from public.current_announcements_v2('coach') a),
                (select array_agg(format('%s|%s|%s', a.id, a.starts_at, a.ends_at)) from public.current_announcements('coach') a),
                'v2 answers the same rows as v1, in the same order, with the same times');

-- Joana's account is in Portuguese (Portugal): only Brazilian Portuguese was written, so she gets the English.
select tests.act_as(:'joana');
select tests.is((select array_agg(format('%s|%s|%s', a.id, a.title, a.locale)) from public.current_announcements_v2('client') a),
                array['a0000000-0000-4000-8000-000000000001|Planned maintenance|en',
                      'a0000000-0000-4000-8000-000000000003|Log food by barcode|en'],
                'no near language stands in for another (pt-PT gets the English, not pt-BR)');

-- Sipho has no language on his account (he used Voltrix before Release C): the English, as v1.
select tests.act_as(:'sipho');
select tests.is((select array_agg(format('%s|%s|%s|%s', a.id, a.title, a.body, a.locale)) from public.current_announcements_v2('client') a),
                (select array_agg(format('%s|%s|%s|en', a.id, a.title, a.body)) from public.current_announcements('client') a),
                'with no language on the account, v2 is v1 with locale en');
select tests.is((select count(*)::integer from public.current_announcements_v2('client')), 2,
                'stopped, ended and later messages are left out, as in v1');

-- The language changes: the next read follows it.
select tests.act_as_postgres();
update public.profiles set locale = 'ar' where id = :'sipho';
select tests.act_as(:'sipho');
select tests.is((select array_agg(format('%s|%s', a.title, a.locale)) from public.current_announcements_v2('client') a),
                array['صيانة مجدولة|ar', 'Log food by barcode|en'],
                'each row on its own: Arabic where it was written, English where not');
select tests.is((select array_agg(format('%s|%s', a.title, a.locale)) from public.current_announcements_v2('everyone') a),
                array['صيانة مجدولة|ar'], 'p_app picks the audience as in v1');

-- At most three, newest first, as v1.
select tests.act_as_postgres();
insert into private.announcements (id, audience, title, body, starts_at, ends_at) values
  ('a0000000-0000-4000-8000-000000000007', 'everyone', 'Fourth', 'Four.', now() - interval '4 hours', now() + interval '1 day'),
  ('a0000000-0000-4000-8000-000000000008', 'everyone', 'Fifth', 'Five.', now() - interval '5 hours', now() + interval '1 day');
select tests.act_as(:'thandi');
select tests.is((select array_agg(a.title order by ord) from public.current_announcements_v2('coach') with ordinality a(id, title, body, starts_at, ends_at, locale, ord)),
                array['Fourth', 'Fifth', 'Ukulungiswa okuhleliwe'], 'three at most, newest first');

-- Signed out: refused, as v1. As the database (no one signed in): nothing.
select tests.act_as_anon();
select tests.throws($$select * from public.current_announcements_v2('coach')$$, '42501', 'signed out, v2 is refused');
select tests.act_as_postgres();
select tests.is((select count(*)::integer from public.current_announcements_v2('coach')), 0,
                'with no one signed in it answers nothing');

-- ---------------------------------------------------------------------------------------------------------
-- 6. current_announcements() unchanged, and the grants
-- ---------------------------------------------------------------------------------------------------------

select tests.is(md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = 'public.current_announcements(text)'::regprocedure)),
                'b01d792a8ca584b9524fee24cbe11309', 'current_announcements() is the owner centre''s, unchanged');
select tests.is(pg_get_function_result('public.current_announcements_v2(text)'::regprocedure),
                'TABLE(id uuid, title text, body text, starts_at timestamp with time zone, ends_at timestamp with time zone, locale text)',
                'v2 answers v1''s columns and the language');
select tests.is((select array_agg(format('%s %s %s', r,
                   has_function_privilege(r, 'public.current_announcements_v2(text)', 'execute'),
                   has_function_privilege(r, 'public.owner_save_announcement_translations(uuid,jsonb)', 'execute')) order by r)
                   from unnest(array['anon', 'authenticated', 'service_role']) r),
                array['anon f f', 'authenticated t t', 'service_role f f'],
                'both functions: signed-in people only');
select tests.is((select array_agg(format('%s %s', r, has_function_privilege(r, 'public.current_announcements(text)', 'execute')) order by r)
                   from unnest(array['anon', 'authenticated', 'service_role']) r),
                array['anon f', 'authenticated t', 'service_role f'],
                'current_announcements() keeps its grants');
select tests.ok(not has_function_privilege('authenticated', 'private.announcement_translations_ok(jsonb)', 'execute'),
                'the check is never called directly');
select tests.is((select array_agg(p.prosecdef order by p.proname) from pg_catalog.pg_proc p
                  where p.oid in ('public.current_announcements_v2(text)'::regprocedure,
                                  'public.owner_save_announcement_translations(uuid,jsonb)'::regprocedure)),
                array[true, true], 'both run as their owner, like v1 and owner_save_announcement()');

-- ---------------------------------------------------------------------------------------------------------
-- 7. The guard
-- ---------------------------------------------------------------------------------------------------------

select tests.throws(current_setting('tests.announcements_file'), 'P0001',
                    'applied again, the file stops at its guard (the column exists already)');
select tests.throws($t$
  do $$
  begin
    alter table private.announcements drop column translations cascade;
    drop function public.current_announcements_v2(text);
    drop function public.owner_save_announcement_translations(uuid, jsonb);
    drop function private.announcement_translations_ok(jsonb);
    create or replace function public.current_announcements(p_app text)
    returns table (id uuid, title text, body text, starts_at timestamptz, ends_at timestamptz)
    language sql stable security definer set search_path = ''
    as $f$ select a.id, a.title, a.body, a.starts_at, a.ends_at from private.announcements a limit 1; $f$;
    execute current_setting('tests.announcements_file');
  end
  $$ $t$, 'P0001', 'the file stops when current_announcements() moved on');
select tests.ok(exists (select 1 from information_schema.columns c where c.table_schema = 'private'
                          and c.table_name = 'announcements' and c.column_name = 'translations'),
                'and what the test changed to get there is rolled back');
