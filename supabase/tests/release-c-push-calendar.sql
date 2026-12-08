-- Release C, file 2: supabase/migrations/20261203110000_release_c_push_calendar.sql (docs/worldwide/DESIGN.md 4.1,
-- 7.2, 7.4, 15.1; PLAN.md V1). push_render() against the golden answers recorded before the file
-- (golden/push-render.json, made by golden/push-render.mjs from golden/push-render-scenario.sql): `data` byte for
-- byte the same, the rest of each answer the same, and `i18n` added with the keys, the arguments and whose
-- language and formats they are; each whole answer the one in golden/push-render-i18n.json, which send-push's
-- tests (supabase/functions/send-push/localize.test.ts) word; set_push_device_formats() and its refusals;
-- calendar_feed_v2() beside calendar_feed(); the grants; and the guard. Run by supabase/tests/run.mjs inside a
-- transaction it rolls back.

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

-- The migration as it was applied, Release B's notifications migration (push_render() as it made it, for the
-- guard), the golden answers and the push catalogue.
select m.sql as push_file from tests.migrations m where m.name = '20261203110000_release_c_push_calendar.sql' \gset
select m.sql as round4_file from tests.migrations m where m.name = '20261012090000_round4_notifications.sql' \gset
\set golden `cat supabase/tests/golden/push-render.json`
\set golden_i18n `cat supabase/tests/golden/push-render-i18n.json`
\set catalogue `cat i18n/en/server/push.json`
create temp table golden as
  select g.ord::integer as ord, g.value ->> 'case' as name, g.value -> 'result' as result
    from jsonb_array_elements(:'golden'::jsonb) with ordinality g(value, ord);
create temp table golden_i18n as
  select g.value ->> 'case' as name, g.value -> 'result' as result from jsonb_array_elements(:'golden_i18n'::jsonb) g(value);
create temp table catalogue as select k as key from jsonb_object_keys(:'catalogue'::jsonb) k;

-- ---------------------------------------------------------------------------------------------------------
-- 1. The file: after Release C's first, its guard first, nothing but additions
-- ---------------------------------------------------------------------------------------------------------

select tests.is((select array_agg(m.name order by m.name) from tests.migrations m where m.name >= '20261203000000'
                    and m.name <= '20261203110000_release_c_push_calendar.sql'),
                array['20261203100000_release_c_language.sql', '20261203110000_release_c_push_calendar.sql'],
                'the file is the second of Release C');
select tests.ok(ltrim(regexp_replace(:'push_file', '--[^\n]*', '', 'g'), E' \t\r\n') like 'do $$%public.push_render(bigint)%',
                'its first statement is the guard, so a stop leaves nothing of it behind even applied statement by statement');
select tests.ok(regexp_replace(regexp_replace(:'push_file', '\$\$.*?\$\$', '', 'g'), '--[^\n]*', '', 'g')
                  !~* '(^|;)\s*(insert|update|delete|truncate|drop)\s',
                'outside function bodies it only adds: no insert, update, delete, truncate or drop (DESIGN 15.2)');
select tests.ok(regexp_replace(regexp_replace(:'push_file', '\$\$.*?\$\$', '', 'g'), '--[^\n]*', '', 'g')
                  !~* 'alter\s+table[^;]*\s(drop|rename|alter\s+column)\s',
                'and no column is dropped, renamed or changed');
select tests.is((select format('%s %s', c.data_type, c.is_nullable) from information_schema.columns c
                  where c.table_schema = 'public' and c.table_name = 'push_devices' and c.column_name = 'formats'),
                'jsonb YES', 'push_devices.formats: jsonb, nullable');
select tests.is((select count(*)::integer from public.push_devices d where d.formats is not null), 0,
                'no device row has formats until its phone sends them');
select tests.is((select array_agg(p.oid::regprocedure::text order by p.oid::regprocedure::text) from pg_catalog.pg_proc p
                  where p.pronamespace = 'public'::regnamespace
                    and p.proname in ('push_render', 'set_push_device_formats', 'calendar_feed', 'calendar_feed_v2', 'push_iso', 'push_trainer_named')),
                array['calendar_feed(text)', 'calendar_feed_v2(text)', 'push_iso(timestamp with time zone,text)',
                      'push_render(bigint)', 'push_trainer_named(uuid,boolean)', 'set_push_device_formats(uuid,jsonb)'],
                'one push_render(bigint) (re-created, not overloaded) beside the new functions; calendar_feed() stays');

-- ---------------------------------------------------------------------------------------------------------
-- 2. push_render() against the golden answers recorded before this file
-- ---------------------------------------------------------------------------------------------------------

\i supabase/tests/golden/push-render-scenario.sql

create temp table answer as
  select c.ord, c.name, public.push_render(c.id) - 'id' as result from pg_temp.push_case c;

select tests.is((select array_agg(c.name order by c.ord) from pg_temp.push_case c),
                (select array_agg(g.name order by g.ord) from pg_temp.golden g),
                'the scenario makes the cases the golden file recorded, in its order');
select tests.ok((select count(*) from pg_temp.golden) >= 70 and (select count(*) from pg_temp.golden g where not g.result ? 'skip') >= 60,
                'with every notification kind and its ways of wording it');
select tests.is((select array_agg(distinct x.kind order by x.kind) from private.push_outbox x
                  join pg_temp.push_case c on c.id = x.id
                  join pg_temp.answer a on a.name = c.name
                 where not a.result ? 'skip'),
                array['booked', 'booking_answered', 'call', 'call_elsewhere', 'cancelled', 'check_in', 'check_in_reply',
                      'declined', 'health', 'invite', 'joined', 'left', 'message', 'missed_call', 'pack', 'plan', 'requested',
                      'session', 'training_answered', 'training_request'],
                'every kind push_render() words is among them');
select tests.is((select array_agg(g.name order by g.ord) from pg_temp.golden g join pg_temp.answer a on a.name = g.name
                  where (a.result -> 'data')::text is distinct from (g.result -> 'data')::text),
                null::text[], 'data: byte for byte what push_render() answered before this file, for every case');
select tests.is((select array_agg(g.name order by g.ord) from pg_temp.golden g join pg_temp.answer a on a.name = g.name
                  where a.result - 'i18n' is distinct from g.result),
                null::text[], 'and the rest of each answer the same (platform, token, priority, ttl, collapse, every skip)');
select tests.is((select array_agg(a.name order by a.ord) from pg_temp.answer a
                  where (a.result ? 'skip') = (a.result ? 'i18n')),
                null::text[], 'i18n is added to every answer that is sent, and to no skip');
select tests.is((select array_agg(distinct k order by k) from pg_temp.answer a, jsonb_object_keys(a.result -> 'i18n') k),
                array['account', 'country', 'device', 'locale', 'message', 'subtitle', 'title', 'zone'],
                'i18n: title, message, subtitle, locale, device, account, country and zone');
select tests.is((select array_agg(a.name order by a.ord) from pg_temp.answer a
                  where a.result ? 'i18n'
                    and (jsonb_typeof(a.result -> 'i18n' -> 'message') <> 'array'
                         or (a.result -> 'i18n' -> 'subtitle' <> 'null'::jsonb) <> (a.result -> 'data' ? 'subtitle'))),
                null::text[], 'every message has its key, and a subtitle has one exactly when the words have a subtitle');
select tests.is((select array_agg(a.name order by a.ord) from pg_temp.answer a full join pg_temp.golden_i18n g on g.name = a.name
                  where a.result is distinct from g.result),
                null::text[], 'each whole answer is the one in golden/push-render-i18n.json, which send-push''s tests word');

-- Each key is in i18n/en/server/push.json, with its arguments as a JSON object.
select tests.is((select array_agg(distinct w ->> 0 order by w ->> 0) from pg_temp.answer a,
                        lateral (values (a.result -> 'i18n' -> 'title'), (a.result -> 'i18n' -> 'message'), (a.result -> 'i18n' -> 'subtitle')) v(w)
                  where jsonb_typeof(w) = 'array'
                    and (w ->> 0 not like 'server.push.%' or substr(w ->> 0, 13) not in (select key from pg_temp.catalogue)
                         or jsonb_typeof(w -> 1) <> 'object' or jsonb_array_length(w) <> 2)),
                null::text[], 'every key is a server.push key of the catalogue, with an object of arguments');
select tests.ok((select count(distinct w ->> 0) from pg_temp.answer a,
                        lateral (values (a.result -> 'i18n' -> 'title'), (a.result -> 'i18n' -> 'message'), (a.result -> 'i18n' -> 'subtitle')) v(w)
                  where jsonb_typeof(w) = 'array') >= 80,
                'and the scenario reaches most of the catalogue');

-- Dates and times as ISO timestamps with the zone's offset, the same moment as the words.
select tests.is((select array_agg(a.name || ' ' || e.key order by a.ord) from pg_temp.answer a,
                        jsonb_each(coalesce(a.result -> 'i18n' -> 'message' -> 1, '{}')) e
                  where e.key in ('when', 'first')
                    and (jsonb_typeof(e.value) <> 'string'
                         or e.value #>> '{}' !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$'
                         or to_char((e.value #>> '{}')::timestamptz at time zone (a.result -> 'i18n' ->> 'zone'), 'YYYY-MM-DD"T"HH24:MI:SS')
                            <> left(e.value #>> '{}', 19))),
                null::text[], 'every date in the arguments is an ISO timestamp on the zone''s clock, with its offset');

create function pg_temp.i18n_of(p_case text) returns jsonb language sql as $$
  select a.result -> 'i18n' from pg_temp.answer a where a.name = p_case;
$$;

-- Chat messages and calls.
select tests.is(pg_temp.i18n_of('message.text'),
                '{"title": null, "message": ["server.push.chat.text", {"text": "Can we move Friday to 08:00?"}], "subtitle": null,
                  "locale": null, "device": null, "account": null, "country": "ZA", "zone": "Africa/Johannesburg"}'::jsonb,
                'a chat text: the text itself, no key for a title that is the sender''s name; a phone with no zone takes the account''s');
select tests.is(pg_temp.i18n_of('message.burst') -> 'subtitle', '["server.push.chat.newMessages", {"count": 3}]',
                'three unread: the subtitle''s count as a number');
select tests.is(pg_temp.i18n_of('message.burst') -> 'message', '["server.push.chat.text", {"text": "Be there in ten minutes"}]',
                'on one line, as the words have it');
select tests.is(pg_temp.i18n_of('message.long') -> 'message' -> 1 ->> 'text',
                repeat('Thank you for the plan, ', 12) || 'it is great and I will follow it every day this week and the next. ' || repeat('x', 13),
                'a chat text longer than the words show goes whole (send-push cuts it to 300 graphemes)');
select tests.is(char_length(pg_temp.i18n_of('message.quiet') -> 'message' -> 1 ->> 'text'), 303,
                'the text cut inside a pair of emoji in the words goes whole');
select tests.is(pg_temp.i18n_of('message.photoCaption') -> 'message', '["server.push.chat.photoCaption", {"caption": "My form on the last set"}]',
                'a photo''s caption');
select tests.is(array[pg_temp.i18n_of('message.photo') ->> 'message', pg_temp.i18n_of('message.reel') ->> 'message',
                      pg_temp.i18n_of('message.voice') ->> 'message', pg_temp.i18n_of('message.blank') ->> 'message',
                      pg_temp.i18n_of('message.textOff') ->> 'message', pg_temp.i18n_of('message.textOffMany') ->> 'message'],
                array['["server.push.chat.photo", {}]', '["server.push.chat.reel", {}]', '["server.push.chat.voice", {}]',
                      '["server.push.chat.newMessage", {}]', '["server.push.chat.newMessage", {}]',
                      '["server.push.chat.newMessages", {"count": 3}]'],
                'a photo, a reel, a voice message, a blank text, and message text turned off (one, then three)');
select tests.is(array[pg_temp.i18n_of('message.voice') ->> 'title', pg_temp.i18n_of('message.fromNoName') ->> 'title',
                      pg_temp.i18n_of('call.missedVoice') ->> 'title', pg_temp.i18n_of('message.fromBusiness') ->> 'title'],
                array['["server.push.title.client", {}]', '["server.push.title.trainer", {}]',
                      '["server.push.title.trainer", {}]', null],
                'a title that is a stand-in ("Client", "Your trainer") has its key; a business name is a name');
select tests.is(array[pg_temp.i18n_of('call.video') ->> 'message', pg_temp.i18n_of('call.voice') ->> 'message',
                      pg_temp.i18n_of('call.missedVideo') ->> 'message', pg_temp.i18n_of('call.missedVoice') ->> 'message',
                      pg_temp.i18n_of('call.declinedElsewhere') ->> 'message', pg_temp.i18n_of('call.answeredElsewhere') ->> 'message'],
                array['["server.push.call.incomingVideo", {}]', '["server.push.call.incomingVoice", {}]',
                      '["server.push.call.missedVideo", {}]', '["server.push.call.missedVoice", {}]',
                      '["server.push.call.declinedElsewhere", {}]', '["server.push.call.answeredElsewhere", {}]'],
                'each kind of call');

-- News to a trainer: a name, or the sentence of its own without one.
select tests.is(pg_temp.i18n_of('booked') - 'locale' - 'device' - 'account',
                '{"title": ["server.push.title.newBooking", {}],
                  "message": ["server.push.booked.named", {"name": "Sipho", "when": "2099-10-09T07:00:00+02:00"}],
                  "subtitle": null, "country": "ZA", "zone": "Africa/Johannesburg"}'::jsonb,
                'a booking: its title, the client''s first name and the time');
select tests.is(pg_temp.i18n_of('booked.noName') -> 'message', '["server.push.booked.noName", {"when": "2099-10-09T07:00:00+02:00"}]',
                'no name: the no-name sentence, with no name argument ("A client" is never passed)');
select tests.is(pg_temp.i18n_of('requested') -> 'message',
                '["server.push.requested.named", {"name": "أحمد", "when": "2099-12-31T18:30:00+02:00"}]',
                'a time requested, with an Arabic name');
select tests.is(array[pg_temp.i18n_of('cancelled') ->> 'message', pg_temp.i18n_of('cancelled.noName') ->> 'message'],
                array['["server.push.cancelled.named", {"name": "Jin-woo", "when": "2099-01-04T06:15:00+02:00"}]',
                      '["server.push.cancelled.noName", {"when": "2099-01-04T06:15:00+02:00"}]'],
                'a cancelled session, with and without a name');
select tests.is(array[pg_temp.i18n_of('trainingRequest') ->> 'message', pg_temp.i18n_of('trainingRequest.someone') ->> 'message'],
                array['["server.push.trainingRequest.named", {"name": "Ayesha"}]', '["server.push.trainingRequest.noName", {}]'],
                'a request to train; the "Someone" ask_trainer() stores for no name is no name');
select tests.is(array[pg_temp.i18n_of('health.filled') ->> 'message', pg_temp.i18n_of('health.changed') ->> 'message',
                      pg_temp.i18n_of('health.removed') ->> 'message', pg_temp.i18n_of('health.noName') ->> 'message'],
                array['["server.push.health.filled.named", {"name": "Sipho"}]', '["server.push.health.changed.named", {"name": "Mia"}]',
                      '["server.push.health.removed.named", {"name": "Zola"}]', '["server.push.health.changed.noName", {}]'],
                'the health form: filled in, changed, removed, and without a name');

-- News to a client, in London: the trainer's first name or business name, or the sentence without one.
select tests.is(pg_temp.i18n_of('bookingApproved') - 'locale' - 'device' - 'account',
                '{"title": ["server.push.title.bookingApproved", {}],
                  "message": ["server.push.bookingApproved.named", {"name": "Thandi", "when": "2099-10-09T06:00:00+01:00"}],
                  "subtitle": null, "country": "ZA", "zone": "Europe/London"}'::jsonb,
                'a booking approved, on the London phone''s clock');
select tests.is(array[pg_temp.i18n_of('bookingDeclined') ->> 'message', pg_temp.i18n_of('bookingApproved.noName') ->> 'message',
                      pg_temp.i18n_of('bookingDeclined.business') ->> 'message'],
                array['["server.push.bookingDeclined.named", {"name": "Thandi", "when": "2099-10-10T16:00:00+01:00"}]',
                      '["server.push.bookingApproved.noName", {"when": "2099-10-09T07:00:00+02:00"}]',
                      '["server.push.bookingDeclined.named", {"name": "Peak Fitness", "when": "2099-10-10T17:00:00+02:00"}]'],
                'declined, no name (on the iPhone''s Johannesburg clock), and a business name');
select tests.is(array[pg_temp.i18n_of('requestAccepted') ->> 'message', pg_temp.i18n_of('requestDeclined') ->> 'message',
                      pg_temp.i18n_of('requestAccepted.noName') ->> 'message', pg_temp.i18n_of('requestDeclined.noName') ->> 'message'],
                array['["server.push.requestAccepted.named", {"name": "Thandi"}]', '["server.push.requestDeclined.named", {"name": "Thandi"}]',
                      '["server.push.requestAccepted.noName", {}]', '["server.push.requestDeclined.noName", {}]'],
                'a request answered');

-- Sessions.
select tests.is(array[pg_temp.i18n_of('session.new') ->> 'message', pg_temp.i18n_of('session.moved') ->> 'message',
                      pg_temp.i18n_of('session.changed') ->> 'message', pg_temp.i18n_of('session.cancelled') ->> 'message',
                      pg_temp.i18n_of('session.new.noName') ->> 'message'],
                array['["server.push.session.new.named", {"name": "Thandi", "when": "2099-10-09T06:00:00+01:00"}]',
                      '["server.push.session.moved.named", {"name": "Thandi", "when": "2099-10-09T06:00:00+01:00"}]',
                      '["server.push.session.changed.named", {"name": "Thandi", "when": "2099-10-09T07:00:00+02:00"}]',
                      '["server.push.session.cancelled.named", {"name": "Thandi", "when": "2099-01-04T04:15:00+00:00"}]',
                      '["server.push.session.new.noName", {"when": "2099-11-02T16:30:00+00:00"}]'],
                'one session: new, moved, changed, cancelled, and from a trainer with no name');
select tests.is(array[pg_temp.i18n_of('session.series') ->> 'message', pg_temp.i18n_of('session.seriesMoved') ->> 'message',
                      pg_temp.i18n_of('session.series.noName') ->> 'message'],
                array['["server.push.series.new.named", {"name": "Thandi", "first": "2099-10-16T06:00:00+01:00", "weekday": "fri"}]',
                      '["server.push.series.moved.named", {"name": "Thandi", "first": "2099-10-16T07:00:00+02:00", "weekday": "fri"}]',
                      '["server.push.series.new.noName", {"first": "2099-10-12T17:30:00+01:00", "weekday": "mon"}]'],
                'weekly sessions: the weekday as a code on the phone''s clock, and the first session''s time');
select tests.is(array[pg_temp.i18n_of('session.newMany') ->> 'message', pg_temp.i18n_of('session.cancelledMany') ->> 'message',
                      pg_temp.i18n_of('session.changedMany') ->> 'message', pg_temp.i18n_of('session.changedOne') ->> 'message'],
                array['["server.push.sessions.new.named", {"name": "Thandi", "count": 4, "first": "2099-10-16T06:00:00+01:00"}]',
                      '["server.push.sessions.cancelled.named", {"name": "Thandi", "count": 3, "first": "2099-01-04T04:15:00+00:00"}]',
                      '["server.push.sessions.changed.named", {"name": "Thandi", "count": 2}]',
                      '["server.push.sessions.changed.named", {"name": "Thandi", "count": 1}]'],
                'several sessions: counts as numbers');

-- Packs, plans, check-ins, links and invites.
select tests.is(array[pg_temp.i18n_of('pack.one') ->> 'message', pg_temp.i18n_of('pack.many') ->> 'message',
                      pg_temp.i18n_of('pack.noName') ->> 'message'],
                array['["server.push.pack.named", {"name": "Thandi", "count": 1}]', '["server.push.pack.named", {"name": "Thandi", "count": 10}]',
                      '["server.push.pack.noName", {"count": 5}]'],
                'a pack of one session and of ten: one key, the count chooses');
select tests.is(array[pg_temp.i18n_of('plan') ->> 'message', pg_temp.i18n_of('plan.noName') ->> 'message',
                      pg_temp.i18n_of('checkIn') ->> 'message', pg_temp.i18n_of('checkIn.noName') ->> 'message',
                      pg_temp.i18n_of('checkInReply') ->> 'message', pg_temp.i18n_of('checkInReply.noName') ->> 'message'],
                array['["server.push.plan.named", {"name": "Thandi"}]', '["server.push.plan.noName", {}]',
                      '["server.push.checkIn.named", {"name": "Sipho"}]', '["server.push.checkIn.noName", {}]',
                      '["server.push.checkInReply.named", {"name": "Thandi"}]', '["server.push.checkInReply.noName", {}]'],
                'a plan, a check-in and a reply');
select tests.is(array[pg_temp.i18n_of('joined') ->> 'message', pg_temp.i18n_of('joined.noName') ->> 'message',
                      pg_temp.i18n_of('declined') ->> 'message', pg_temp.i18n_of('left') ->> 'message',
                      pg_temp.i18n_of('invite') ->> 'message', pg_temp.i18n_of('invite.noName') ->> 'message',
                      pg_temp.i18n_of('invite.business') ->> 'message'],
                array['["server.push.joined.named", {"name": "Mia"}]', '["server.push.joined.noName", {}]',
                      '["server.push.declined.named", {"name": "Lerato"}]', '["server.push.left.named", {"name": "Kagiso"}]',
                      '["server.push.invite.named", {"name": "Bongani"}]', '["server.push.invite.noName", {}]',
                      '["server.push.invite.named", {"name": "Peak Fitness"}]'],
                'links and invites');
select tests.is(array[pg_temp.i18n_of('joined') ->> 'title', pg_temp.i18n_of('declined') ->> 'title', pg_temp.i18n_of('left') ->> 'title'],
                array['["server.push.title.newClient", {}]', '["server.push.title.inviteDeclined", {}]', '["server.push.title.clientLeft", {}]'],
                'their titles');

-- Whose language and formats: the person's language, this phone's formats, the account's and the country.
update public.profiles p set locale = 'zu', formats = '{"region": "ZA", "hourCycle": "h12", "firstDay": 7, "digits": "latn", "kept": true}', country = 'ZA'
 where p.id = '0b1a0000-0000-4000-8000-000000000011';
update public.profiles p set locale = 'en', country = 'US' where p.id = '0b1a0000-0000-4000-8000-000000000001';
update public.push_devices d set formats = '{"region": "GB", "hourCycle": "h23", "firstDay": 1, "digits": "latn"}'
 where d.id = '0b1b0000-0000-4000-8000-000000000003';
select tests.is((public.push_render((select c.id from pg_temp.push_case c where c.name = 'session.new')) -> 'i18n') - 'title' - 'message' - 'subtitle',
                '{"locale": "zu", "device": {"region": "GB", "hourCycle": "h23", "firstDay": 1, "digits": "latn"},
                  "account": {"region": "ZA", "hourCycle": "h12", "firstDay": 7, "digits": "latn", "kept": true},
                  "country": "ZA", "zone": "Europe/London"}'::jsonb,
                'the person''s language, the formats this phone sent, the account''s and the country');
select tests.is((public.push_render((select c.id from pg_temp.push_case c where c.name = 'session.changed')) -> 'i18n') -> 'device',
                'null'::jsonb, 'each phone its own formats: the iPhone has sent none');
select tests.is((public.push_render((select c.id from pg_temp.push_case c where c.name = 'booked')) -> 'i18n') - 'title' - 'message' - 'subtitle',
                '{"locale": "en", "device": null, "account": null, "country": "US", "zone": "Africa/Johannesburg"}'::jsonb,
                'a trainer in English with the country US');
select tests.is((select array_agg(g.name order by g.ord) from pg_temp.golden g
                  where (public.push_render((select c.id from pg_temp.push_case c where c.name = g.name)) - 'id' - 'i18n')
                        is distinct from g.result),
                null::text[], 'a language and formats change nothing but i18n: data stays today''s English for older send-push functions');

-- ---------------------------------------------------------------------------------------------------------
-- 3. set_push_device_formats(): the caller's own device only, a formats object of the right shape only
-- ---------------------------------------------------------------------------------------------------------

select tests.act_as('0b1a0000-0000-4000-8000-000000000011');
select tests.lives($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000004',
                     '{"region": "US", "hourCycle": "h12", "firstDay": 7, "digits": "latn"}')$$,
                   'Sipho sends his iPhone''s formats');
select tests.lives($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000001',
                     '{"region": "US", "hourCycle": "h12", "firstDay": 7, "digits": "latn"}')$$,
                   'and the same for Thandi''s phone, which is not his: no error, so no one learns whose a device is');
select tests.lives($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-0000000000ff', '{"region": "US"}')$$,
                   'nor for a device that does not exist');
select tests.throws($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000004', '{"region": "US", "units": "imperial"}')$$,
                    '22023', 'a key that is not one of the four is refused, with the key of its words',
                    'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000004', '["US"]')$$, '22023',
                    'so is an array', 'vt:errors.server.appSentSomethingUnexpected');
select tests.throws($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000004', '"US"')$$, '22023',
                    'and a string', 'vt:errors.server.appSentSomethingUnexpected');
select tests.is((select array_agg(v order by v) from (values
                   ('{"region": "us"}'), ('{"region": "USA"}'), ('{"region": 840}'), ('{"hourCycle": "h24"}'), ('{"hourCycle": 12}'),
                   ('{"firstDay": 0}'), ('{"firstDay": 8}'), ('{"firstDay": "1"}'), ('{"firstDay": 1.5}'), ('{"digits": "LATN"}'),
                   ('{"digits": "la"}'), ('{"digits": true}')) t(v)
                  where pg_temp.error_of(format('select public.set_push_device_formats(%L, %L)', '0b1b0000-0000-4000-8000-000000000004', v))
                        is distinct from '22023: This app sent something unexpected. Update the app and try again.'),
                null::text[], 'each field of the wrong shape is refused: region, hourCycle, firstDay and digits');
select tests.throws(format('select public.set_push_device_formats(%L, %L)', '0b1b0000-0000-4000-8000-000000000004',
                           jsonb_build_object('region', 'US', 'digits', repeat('a', 300))), '22023',
                    'and so is anything over 256 bytes', 'vt:errors.server.appSentSomethingUnexpected');
select tests.lives($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000003', '{"region": "419", "hourCycle": null}')$$,
                   'some fields, or null ones, are a right shape');
select tests.act_as_postgres();
select tests.is((select jsonb_object_agg(d.id, d.formats) from public.push_devices d
                  where d.id in ('0b1b0000-0000-4000-8000-000000000001', '0b1b0000-0000-4000-8000-000000000003', '0b1b0000-0000-4000-8000-000000000004')),
                '{"0b1b0000-0000-4000-8000-000000000001": null,
                  "0b1b0000-0000-4000-8000-000000000003": {"region": "419", "hourCycle": null},
                  "0b1b0000-0000-4000-8000-000000000004": {"region": "US", "hourCycle": "h12", "firstDay": 7, "digits": "latn"}}'::jsonb,
                'his two phones have what he sent; Thandi''s phone is untouched');
select tests.is((public.push_render((select c.id from pg_temp.push_case c where c.name = 'session.changed')) -> 'i18n') -> 'device',
                '{"region": "US", "hourCycle": "h12", "firstDay": 7, "digits": "latn"}'::jsonb,
                'and the iPhone''s next notification carries them');
select tests.act_as('0b1a0000-0000-4000-8000-000000000011');
select tests.lives($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000003', null)$$, 'null clears them');
select tests.lives($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000004', 'null')$$, 'and so does a JSON null');
select tests.act_as_postgres();
select tests.is((select count(*)::integer from public.push_devices d
                  where d.id in ('0b1b0000-0000-4000-8000-000000000003', '0b1b0000-0000-4000-8000-000000000004') and d.formats is null),
                2, 'both cleared');
select tests.throws($$update public.push_devices set formats = '{"units": "imperial"}' where id = '0b1b0000-0000-4000-8000-000000000003'$$,
                    '23514', 'the column holds only the four keys, whoever writes it');
select tests.throws($$update public.push_devices set formats = '[]' where id = '0b1b0000-0000-4000-8000-000000000003'$$,
                    '23514', 'and only an object');
select tests.act_as_anon();
select tests.throws($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000003', '{}')$$, '42501',
                    'signed out: not allowed');
select tests.act_as_postgres();
select tests.is(pg_temp.error_of($$select public.set_push_device_formats('0b1b0000-0000-4000-8000-000000000003', '{}')$$),
                '42501: Not signed in', 'with no person (the SQL editor), it refuses too');

-- ---------------------------------------------------------------------------------------------------------
-- 4. Grants: set_push_device_formats() for the apps, calendar_feed_v2() and push_render() for the service role
-- ---------------------------------------------------------------------------------------------------------

select tests.is((select array_agg(format('%s %s %s', f, r, has_function_privilege(r, f, 'execute')::text) order by f, r)
                   from unnest(array['public.set_push_device_formats(uuid,jsonb)', 'public.calendar_feed_v2(text)',
                                     'public.push_render(bigint)', 'public.push_iso(timestamptz,text)',
                                     'public.push_trainer_named(uuid,boolean)']) f,
                        unnest(array['anon', 'authenticated', 'service_role']) r),
                array['public.calendar_feed_v2(text) anon false', 'public.calendar_feed_v2(text) authenticated false',
                      'public.calendar_feed_v2(text) service_role true',
                      'public.push_iso(timestamptz,text) anon false', 'public.push_iso(timestamptz,text) authenticated false',
                      'public.push_iso(timestamptz,text) service_role true',
                      'public.push_render(bigint) anon false', 'public.push_render(bigint) authenticated false',
                      'public.push_render(bigint) service_role true',
                      'public.push_trainer_named(uuid,boolean) anon false', 'public.push_trainer_named(uuid,boolean) authenticated false',
                      'public.push_trainer_named(uuid,boolean) service_role true',
                      'public.set_push_device_formats(uuid,jsonb) anon false', 'public.set_push_device_formats(uuid,jsonb) authenticated true',
                      'public.set_push_device_formats(uuid,jsonb) service_role false'],
                'execute: set_push_device_formats for signed-in people only; calendar_feed_v2 and push_render (as before) for the service role');

-- ---------------------------------------------------------------------------------------------------------
-- 5. calendar_feed_v2(): facts where calendar_feed() has words
-- ---------------------------------------------------------------------------------------------------------

insert into private.calendar_feeds (user_id, token) values
  ('0b1a0000-0000-4000-8000-000000000001', repeat('1', 64)),
  ('0b1a0000-0000-4000-8000-000000000011', repeat('2', 64)),
  ('0b1a0000-0000-4000-8000-000000000002', repeat('3', 64));
update public.profiles p set formats = '{"region": "US", "hourCycle": "h12"}', time_zone = 'Europe/London', country = 'GB', locale = 'af'
 where p.id = '0b1a0000-0000-4000-8000-000000000001';
-- A session Thandi blocked out with a title, one online with a place typed, and one with Peak Fitness.
set local session_replication_role = replica;
insert into public.sessions (id, trainer_id, client_id, title, starts_at, duration_minutes, status, online, location) values
  ('0b150000-0000-4000-8000-000000000011', '0b1a0000-0000-4000-8000-000000000001', null, 'Admin', '2099-10-20T09:00:00+02:00', 30, 'scheduled', false, 'Office'),
  ('0b150000-0000-4000-8000-000000000012', '0b1a0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000004', null, '2099-10-21T09:00:00+02:00', 45, 'scheduled', true, 'Park'),
  ('0b150000-0000-4000-8000-000000000013', '0b1a0000-0000-4000-8000-000000000003', '0b1c0000-0000-4000-8000-000000000003', null, '2099-10-22T09:00:00+02:00', 60, 'scheduled', false, null);
-- Sessions within the feed's window, for the comparison with calendar_feed().
update public.sessions s set starts_at = now() + (s.starts_at - '2099-10-01'::timestamptz) / 1000 where s.id::text like '0b150000-%';
set local session_replication_role = origin;

select tests.act_as_service_role();
create temp table feeds as
  select t.token, public.calendar_feed(t.token) as v1, public.calendar_feed_v2(t.token) as v2
    from (values (repeat('1', 64)), (repeat('2', 64)), (repeat('3', 64))) t(token);
select tests.act_as_postgres();

select tests.is((select array_agg(f.v2 - 'events' order by f.token) from pg_temp.feeds f),
                array['{"app": "coach", "locale": "af", "formats": {"region": "US", "hourCycle": "h12"}, "country": "GB", "time_zone": "Europe/London"}',
                      '{"app": "client", "locale": "zu", "formats": {"region": "ZA", "hourCycle": "h12", "firstDay": 7, "digits": "latn", "kept": true}, "country": "ZA", "time_zone": "Africa/Johannesburg"}',
                      '{"app": "coach", "locale": null, "formats": null, "country": "ZA", "time_zone": "Africa/Johannesburg"}']::jsonb[],
                'the owner''s app, language, formats, country and zone');
select tests.is((select array_agg(e ->> 'id' order by f.token, e ->> 'id') from pg_temp.feeds f, jsonb_array_elements(f.v2 -> 'events') e),
                (select array_agg(e ->> 'id' order by f.token, e ->> 'id') from pg_temp.feeds f, jsonb_array_elements(f.v1 -> 'events') e),
                'the same sessions as calendar_feed()');
select tests.ok((select count(*) from pg_temp.feeds f, jsonb_array_elements(f.v1 -> 'events') e) >= 8, '(of each kind)');
-- Worded as calendar_feed() words them, the facts give calendar_feed()'s words.
select tests.is((select array_agg(e1 ->> 'id' order by e1 ->> 'id')
                   from pg_temp.feeds f, jsonb_array_elements(f.v1 -> 'events') e1, jsonb_array_elements(f.v2 -> 'events') e2
                  where e1 ->> 'id' = e2 ->> 'id'
                    and (row(e1 -> 'starts_at', e1 -> 'minutes', e1 -> 'updated_at')
                           is distinct from row(e2 -> 'starts_at', e2 -> 'minutes', e2 -> 'updated_at')
                         or e1 ->> 'summary' is distinct from
                            case when e2 ->> 'as' = 'trainer' and e2 ->> 'client_first' is not null
                                 then btrim((e2 ->> 'client_first') || coalesce(' ' || (e2 ->> 'client_initial') || '.', ''))
                                 when e2 ->> 'as' = 'trainer' then coalesce(e2 ->> 'title', 'Busy')
                                 else 'Training with ' || coalesce(e2 ->> 'trainer_first', e2 ->> 'business_name', 'your trainer') end
                         or e1 ->> 'location' is distinct from
                            case when (e2 ->> 'online')::boolean then 'Video call in Voltrix' else e2 ->> 'location' end)),
                null::text[], 'each event''s times, and its summary and place as calendar_feed() words them');
select tests.is((select array_agg(distinct k order by k) from pg_temp.feeds f, jsonb_array_elements(f.v2 -> 'events') e, jsonb_object_keys(e) k),
                array['as', 'business_name', 'client_first', 'client_initial', 'id', 'location', 'minutes', 'online', 'starts_at',
                      'title', 'trainer_first', 'updated_at'],
                'facts only: no summary, no words');
create function pg_temp.fact(p_token text, p_id text) returns jsonb language sql as $$
  select e - 'id' - 'starts_at' - 'minutes' - 'updated_at' from pg_temp.feeds f, jsonb_array_elements(f.v2 -> 'events') e
   where f.token = p_token and e ->> 'id' = p_id;
$$;
select tests.is(array[pg_temp.fact(repeat('1', 64), '0b150000-0000-4000-8000-000000000001'),
                      pg_temp.fact(repeat('1', 64), '0b150000-0000-4000-8000-000000000011'),
                      pg_temp.fact(repeat('1', 64), '0b150000-0000-4000-8000-000000000012')],
                array['{"as": "trainer", "client_first": "Sipho", "client_initial": "D", "title": null, "trainer_first": null, "business_name": null, "online": false, "location": null}',
                      '{"as": "trainer", "client_first": null, "client_initial": null, "title": "Admin", "trainer_first": null, "business_name": null, "online": false, "location": "Office"}',
                      '{"as": "trainer", "client_first": "Mia", "client_initial": "v", "title": null, "trainer_first": null, "business_name": null, "online": true, "location": "Park"}']::jsonb[],
                'a trainer''s events: the client''s first name and last initial, or the title; online beside the place typed');
select tests.is(array[pg_temp.fact(repeat('2', 64), '0b150000-0000-4000-8000-000000000001'),
                      pg_temp.fact(repeat('2', 64), '0b150000-0000-4000-8000-000000000005'),
                      pg_temp.fact(repeat('2', 64), '0b150000-0000-4000-8000-000000000013')],
                array['{"as": "client", "client_first": null, "client_initial": null, "title": null, "trainer_first": "Thandi", "business_name": null, "online": false, "location": null}',
                      '{"as": "client", "client_first": null, "client_initial": null, "title": null, "trainer_first": null, "business_name": null, "online": false, "location": null}',
                      '{"as": "client", "client_first": null, "client_initial": null, "title": null, "trainer_first": null, "business_name": "Peak Fitness", "online": false, "location": null}']::jsonb[],
                'a client''s events: the trainer''s first name, or their business name, or neither');
select tests.is((select array_agg(e ->> 'location') from pg_temp.feeds f, jsonb_array_elements(f.v1 -> 'events') e
                  where f.token = repeat('1', 64) and e ->> 'id' = '0b150000-0000-4000-8000-000000000012'),
                array['Video call in Voltrix'], '(where calendar_feed() says "Video call in Voltrix")');
select tests.act_as_service_role();
select tests.is(array[public.calendar_feed_v2(repeat('9', 64)), public.calendar_feed_v2('nope'), public.calendar_feed_v2(null)],
                array[null, null, null]::jsonb[], 'a token that opens nothing answers null, as calendar_feed() does');
select tests.act_as('0b1a0000-0000-4000-8000-000000000001');
select tests.throws(format('select public.calendar_feed_v2(%L)', repeat('1', 64)), '42501', 'signed in: not allowed (service role only)');
select tests.act_as_anon();
select tests.throws(format('select public.calendar_feed_v2(%L)', repeat('1', 64)), '42501', 'signed out: not allowed');
select tests.act_as_postgres();

-- ---------------------------------------------------------------------------------------------------------
-- 6. The guard: the file stops, with nothing changed, unless push_render() is what it was written against
-- ---------------------------------------------------------------------------------------------------------

-- push_render() exactly as 20261012090000_round4_notifications.sql made it, from the migration's own text.
select substring(:'round4_file' from '(create function public\.push_render\(p_id bigint\).*?\n\$\$;)') as push_render_b \gset
select tests.ok(:'push_render_b' like 'create function public.push_render(p_id bigint)%', '(push_render() as Release B made it, read)');
select from set_config('tests.push_render_b', :'push_render_b', true);
do $t$
begin
  execute replace(current_setting('tests.push_render_b'), 'function public.push_render(', 'function pg_temp.push_render_b(');
end
$t$;
select tests.is(md5((select p.prosrc from pg_catalog.pg_proc p where p.oid = 'pg_temp.push_render_b(bigint)'::regprocedure)),
                substring(:'push_file' from 'is distinct from ''([0-9a-f]{32})'''),
                'the guard''s checksum is that of push_render() as 20261012090000_round4_notifications.sql made it');
select tests.throws(:'push_file', 'P0001', 'applied again (push_render() is now this file''s), the file stops');
select tests.ok(pg_temp.error_of(:'push_file') like
                  'P0001: Release C push: public.push_render(bigint) is not what this migration was written against.%',
                'at its guard, which says what to do');
-- With push_render() as Release B left it, the guard lets the file through: it then stops at the first column it
-- added already, which shows the guard passed.
select tests.lives(replace(:'push_render_b', 'create function', 'create or replace function'), '(push_render() put back as Release B made it)');
select tests.ok(pg_temp.error_of(:'push_file') like '42701: column "formats" of relation "push_devices" already exists',
                'with push_render() as Release B made it, the guard lets the file through');
-- Changed in any way since, even only a comment in its body, and the file stops at the guard.
select tests.lives(replace(replace(:'push_render_b', 'create function', 'create or replace function'),
                           '-- A burst of messages makes one sound', '-- A burst makes one sound'),
                   '(push_render() changed after Release B)');
select tests.ok(pg_temp.error_of(:'push_file') like 'P0001: Release C push: public.push_render(bigint) is not what%',
                'a push_render() changed since Release B stops the file at its guard');
select tests.lives(replace(:'push_render_b', 'create function', 'create or replace function'), '(push_render() put back as Release B made it)');
alter function public.push_day(timestamptz, text) rename to push_day_gone;
select tests.ok(pg_temp.error_of(:'push_file') like 'P0001: Release C push: a helper of push_render() is missing%',
                'and without one of its helpers it stops at the guard too');
alter function public.push_day_gone(timestamptz, text) rename to push_day;
alter table public.profiles rename column formats to formats_gone;
select tests.ok(pg_temp.error_of(:'push_file') like 'P0001: Release C push: profiles.formats is missing%',
                'and without Release C''s first file');
alter table public.profiles rename column formats_gone to formats;
