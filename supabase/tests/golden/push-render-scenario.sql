-- The facts behind one notification of every kind push_render() words, and of every way it words one: each
-- notification kind, every branch that chooses a title, a message or a subtitle, the stand-ins for a missing name
-- ("Client", "Your trainer", "A client", "Someone"), a count of one and of more, a long chat text, a phone with its
-- own time zone and one without, Android and iPhone, and a few answers that skip. For
-- docs/worldwide/PLAN.md V1: supabase/tests/golden/push-render.mjs runs it on the migrations before Release C's push
-- file (20261203110000) and records push_render()'s answers in push-render.json; release-c-push-calendar.sql runs
-- it after that file and compares. Both run it inside a transaction they roll back.
--
-- It leaves pg_temp.push_case (name, outbox id), in the order of the golden file. Times are in 2099, so push_when()
-- and push_day() always add the year, whatever day the test runs, and nothing is in the past. Everything it needs
-- is made here with fixed ids; the triggers are off while it writes (session_replication_role = replica), so no
-- notification is queued by itself and nothing checks who may write what. Three checks are dropped for the branches
-- no row can reach today: a client with no first name ("Client", "A client") and a voice message (its kind, and its
-- need of a body or a file).

-- People, made the way GoTrue makes them (their profiles by on_auth_user_created).
select tests.new_user('thandi@v1.test', '{"full_name": "Thandi Nkosi", "role": "trainer"}', true, '0b1a0000-0000-4000-8000-000000000001');
select tests.new_user('noname@v1.test', '{"role": "trainer"}', true, '0b1a0000-0000-4000-8000-000000000002');
select tests.new_user('peak@v1.test', '{"role": "trainer"}', true, '0b1a0000-0000-4000-8000-000000000003');
select tests.new_user('bongani@v1.test', '{"full_name": "Bongani Zulu", "role": "trainer"}', true, '0b1a0000-0000-4000-8000-000000000004');
select tests.new_user('sipho@v1.test', '{"full_name": "Sipho Dlamini", "role": "client"}', true, '0b1a0000-0000-4000-8000-000000000011');
select tests.new_user('quiet@v1.test', '{"role": "client"}', true, '0b1a0000-0000-4000-8000-000000000012');
select tests.new_user('ayesha@v1.test', '{"full_name": "Ayesha Patel", "role": "client"}', true, '0b1a0000-0000-4000-8000-000000000013');
select tests.new_user('mia@v1.test', '{"full_name": "Mia van der Merwe", "role": "client"}', true, '0b1a0000-0000-4000-8000-000000000014');
select tests.new_user('ahmed@v1.test', '{"full_name": "أحمد حسن", "role": "client"}', true, '0b1a0000-0000-4000-8000-000000000015');
select tests.new_user('jinwoo@v1.test', '{"full_name": "Jin-woo Park", "role": "client"}', true, '0b1a0000-0000-4000-8000-000000000016');
select tests.new_user('zola@v1.test', '{"full_name": "Zola Mokoena", "role": "client"}', true, '0b1a0000-0000-4000-8000-000000000017');

set local session_replication_role = replica;

update public.profiles p set business_name = 'Peak Fitness' where p.id = '0b1a0000-0000-4000-8000-000000000003';
-- Thandi can answer calls in Voltrix Coach (a ring to a trainer who can't is skipped as lapsed).
update public.profiles p set free_access = true where p.id = '0b1a0000-0000-4000-8000-000000000001';

alter table public.clients drop constraint clients_first_name_check;
alter table public.messages drop constraint messages_kind_check;
alter table public.messages drop constraint messages_check;

-- Clients: each chat is a client row, so each message case has its own count of unread messages.
insert into public.clients (id, trainer_id, user_id, first_name, last_name, status, invite_status) values
  ('0b1c0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000011', 'Sipho', 'Dlamini', 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000011', 'Sipho', null, 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000011', 'Sipho', null, 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000014', 'Mia', 'van der Merwe', 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000005', '0b1a0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000015', 'أحمد', 'حسن', 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000006', '0b1a0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000016', 'Jin-woo', 'Park', 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000007', '0b1a0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000017', 'Zola', null, 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000008', '0b1a0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000012', ' ', null, 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000009', '0b1a0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000013', ' ', null, 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000010', '0b1a0000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000014', 'Mia', null, 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000011', '0b1a0000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000016', 'Jin-woo', null, 'active', 'joined'),
  ('0b1c0000-0000-4000-8000-000000000012', '0b1a0000-0000-4000-8000-000000000001', null, 'Ayesha', 'Patel', 'active', 'waiting'),
  ('0b1c0000-0000-4000-8000-000000000013', '0b1a0000-0000-4000-8000-000000000002', null, 'Ayesha', null, 'active', 'waiting'),
  ('0b1c0000-0000-4000-8000-000000000014', '0b1a0000-0000-4000-8000-000000000001', null, 'Lerato', null, 'active', 'declined'),
  ('0b1c0000-0000-4000-8000-000000000015', '0b1a0000-0000-4000-8000-000000000001', null, 'Kagiso', 'Molefe', 'active', 'left'),
  ('0b1c0000-0000-4000-8000-000000000016', '0b1a0000-0000-4000-8000-000000000003', null, 'Ayesha', null, 'active', 'waiting'),
  ('0b1c0000-0000-4000-8000-000000000018', '0b1a0000-0000-4000-8000-000000000004', null, 'Ayesha', null, 'active', 'waiting');

-- Bongani reads no message text in his notifications.
insert into public.notification_settings (person_id, app, message_text)
values ('0b1a0000-0000-4000-8000-000000000004', 'coach', false);

-- Messages, unread. A text longer than a notification shows (300 characters) and one of 301 with a pair of emoji at
-- the cut.
insert into public.messages (id, chat_id, sender_id, kind, body, media_path, shared_reel, created_at) values
  ('0b1e0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000011', 'text', 'Can we move Friday to 08:00?', null, false, now()),
  ('0b1e0000-0000-4000-8000-000000000002', '0b1c0000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000014', 'text', 'Morning!', null, false, now() - interval '3 minutes'),
  ('0b1e0000-0000-4000-8000-000000000003', '0b1c0000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000014', 'text', 'Running late', null, false, now() - interval '2 minutes'),
  ('0b1e0000-0000-4000-8000-000000000004', '0b1c0000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000014', 'text', E'Be there in   ten\nminutes', null, false, now() - interval '1 minute'),
  ('0b1e0000-0000-4000-8000-000000000005', '0b1c0000-0000-4000-8000-000000000005', '0b1a0000-0000-4000-8000-000000000015', 'image', null, 'chat/a/photo.jpg', false, now()),
  ('0b1e0000-0000-4000-8000-000000000006', '0b1c0000-0000-4000-8000-000000000006', '0b1a0000-0000-4000-8000-000000000016', 'image', 'My form on the last set', 'chat/b/photo.jpg', false, now()),
  ('0b1e0000-0000-4000-8000-000000000007', '0b1c0000-0000-4000-8000-000000000007', '0b1a0000-0000-4000-8000-000000000017', 'text', '🎬 Reel', null, true, now()),
  ('0b1e0000-0000-4000-8000-000000000008', '0b1c0000-0000-4000-8000-000000000008', '0b1a0000-0000-4000-8000-000000000012', 'voice', null, null, false, now()),
  ('0b1e0000-0000-4000-8000-000000000009', '0b1c0000-0000-4000-8000-000000000009', '0b1a0000-0000-4000-8000-000000000013', 'text', '   ', null, false, now()),
  ('0b1e0000-0000-4000-8000-000000000010', '0b1c0000-0000-4000-8000-000000000010', '0b1a0000-0000-4000-8000-000000000014', 'text', 'See you at six', null, false, now()),
  ('0b1e0000-0000-4000-8000-000000000011', '0b1c0000-0000-4000-8000-000000000011', '0b1a0000-0000-4000-8000-000000000016', 'text', 'One', null, false, now() - interval '2 minutes'),
  ('0b1e0000-0000-4000-8000-000000000012', '0b1c0000-0000-4000-8000-000000000011', '0b1a0000-0000-4000-8000-000000000016', 'text', 'Two', null, false, now() - interval '1 minute'),
  ('0b1e0000-0000-4000-8000-000000000013', '0b1c0000-0000-4000-8000-000000000011', '0b1a0000-0000-4000-8000-000000000016', 'text', 'Three', null, false, now()),
  ('0b1e0000-0000-4000-8000-000000000014', '0b1c0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', 'text', 'Great session today. Same time next week?', null, false, now()),
  ('0b1e0000-0000-4000-8000-000000000015', '0b1c0000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000002', 'text', 'Your plan is ready.', null, false, now()),
  ('0b1e0000-0000-4000-8000-000000000016', '0b1c0000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000003', 'image', null, 'chat/c/plan.jpg', false, now()),
  ('0b1e0000-0000-4000-8000-000000000017', '0b1c0000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000011', 'text',
   repeat('Thank you for the plan, ', 12) || 'it is great and I will follow it every day this week and the next. ' || repeat('x', 13), null, false, now()),
  ('0b1e0000-0000-4000-8000-000000000018', '0b1c0000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000011', 'text',
   repeat('a', 298) || '👍🏽 ok', null, false, now()),
  ('0b1e0000-0000-4000-8000-000000000019', '0b1c0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000011', 'text', 'Read already', null, false, now());
update public.messages m set read_at = now() where m.id = '0b1e0000-0000-4000-8000-000000000019';

-- Calls: ringing (one from a client to Thandi, one from Thandi to a client), missed, and answered or declined on
-- another phone.
insert into public.calls (id, chat_id, caller_id, callee_id, video, status, created_at) values
  ('0b1f0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000011', '0b1a0000-0000-4000-8000-000000000001', true, 'ringing', now()),
  ('0b1f0000-0000-4000-8000-000000000002', '0b1c0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000011', false, 'ringing', now()),
  ('0b1f0000-0000-4000-8000-000000000003', '0b1c0000-0000-4000-8000-000000000006', '0b1a0000-0000-4000-8000-000000000016', '0b1a0000-0000-4000-8000-000000000001', true, 'missed', now()),
  ('0b1f0000-0000-4000-8000-000000000004', '0b1c0000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000011', false, 'cancelled', now()),
  ('0b1f0000-0000-4000-8000-000000000005', '0b1c0000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000014', '0b1a0000-0000-4000-8000-000000000001', false, 'declined', now()),
  ('0b1f0000-0000-4000-8000-000000000006', '0b1c0000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000011', true, 'accepted', now());

-- News for Thandi (from clients) and for Sipho (answers from trainers). Payloads as tell() writes them.
insert into public.news (id, person_id, kind, client_id, payload) values
  ('0b1d0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', 'booked', '0b1c0000-0000-4000-8000-000000000001',
   '{"session_id": "0b150000-0000-4000-8000-000000000001", "starts_at": "2099-10-09T07:00:00+02:00", "minutes": 60, "name": "Sipho Dlamini"}'),
  ('0b1d0000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000001', 'booked', null,
   '{"session_id": "0b150000-0000-4000-8000-000000000001", "starts_at": "2099-10-09T07:00:00+02:00", "minutes": 60}'),
  ('0b1d0000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000001', 'requested', '0b1c0000-0000-4000-8000-000000000005',
   '{"request_id": "0b170000-0000-4000-8000-000000000001", "starts_at": "2099-12-31T18:30:00+02:00", "minutes": 45, "name": "أحمد حسن"}'),
  ('0b1d0000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000001', 'cancelled', '0b1c0000-0000-4000-8000-000000000006',
   '{"session_id": "0b150000-0000-4000-8000-000000000002", "starts_at": "2099-01-04T06:15:00+02:00", "minutes": 60, "name": "Jin-woo Park", "paid": false, "on_pack": false}'),
  ('0b1d0000-0000-4000-8000-000000000005', '0b1a0000-0000-4000-8000-000000000001', 'training_request', null,
   '{"request_id": "0b170000-0000-4000-8000-000000000002", "name": "Ayesha Patel"}'),
  ('0b1d0000-0000-4000-8000-000000000006', '0b1a0000-0000-4000-8000-000000000001', 'training_request', null,
   '{"request_id": "0b170000-0000-4000-8000-000000000003", "name": "Someone"}'),
  ('0b1d0000-0000-4000-8000-000000000007', '0b1a0000-0000-4000-8000-000000000001', 'health', '0b1c0000-0000-4000-8000-000000000001', '{"change": "new"}'),
  ('0b1d0000-0000-4000-8000-000000000008', '0b1a0000-0000-4000-8000-000000000001', 'health', '0b1c0000-0000-4000-8000-000000000004', '{"change": "update"}'),
  ('0b1d0000-0000-4000-8000-000000000009', '0b1a0000-0000-4000-8000-000000000001', 'health', '0b1c0000-0000-4000-8000-000000000007', '{"change": "delete"}'),
  ('0b1d0000-0000-4000-8000-000000000010', '0b1a0000-0000-4000-8000-000000000011', 'booking_answered', '0b1c0000-0000-4000-8000-000000000001',
   '{"request_id": "0b170000-0000-4000-8000-000000000004", "approved": true, "starts_at": "2099-10-09T07:00:00+02:00", "minutes": 60, "trainer_id": "0b1a0000-0000-4000-8000-000000000001", "trainer_name": "Thandi", "session_id": "0b150000-0000-4000-8000-000000000001"}'),
  ('0b1d0000-0000-4000-8000-000000000011', '0b1a0000-0000-4000-8000-000000000011', 'booking_answered', '0b1c0000-0000-4000-8000-000000000001',
   '{"request_id": "0b170000-0000-4000-8000-000000000005", "approved": false, "starts_at": "2099-10-10T17:00:00+02:00", "minutes": 60, "trainer_id": "0b1a0000-0000-4000-8000-000000000001", "trainer_name": "Thandi"}'),
  ('0b1d0000-0000-4000-8000-000000000012', '0b1a0000-0000-4000-8000-000000000011', 'booking_answered', '0b1c0000-0000-4000-8000-000000000002',
   '{"request_id": "0b170000-0000-4000-8000-000000000006", "approved": true, "starts_at": "2099-10-09T07:00:00+02:00", "minutes": 60, "trainer_id": "0b1a0000-0000-4000-8000-000000000002", "trainer_name": null}'),
  ('0b1d0000-0000-4000-8000-000000000013', '0b1a0000-0000-4000-8000-000000000011', 'booking_answered', '0b1c0000-0000-4000-8000-000000000003',
   '{"request_id": "0b170000-0000-4000-8000-000000000007", "approved": false, "starts_at": "2099-10-10T17:00:00+02:00", "minutes": 60, "trainer_id": "0b1a0000-0000-4000-8000-000000000003", "trainer_name": "Peak Fitness"}'),
  ('0b1d0000-0000-4000-8000-000000000014', '0b1a0000-0000-4000-8000-000000000011', 'training_answered', '0b1c0000-0000-4000-8000-000000000001',
   '{"request_id": "0b170000-0000-4000-8000-000000000008", "accepted": true, "trainer_id": "0b1a0000-0000-4000-8000-000000000001", "trainer_name": "Thandi"}'),
  ('0b1d0000-0000-4000-8000-000000000015', '0b1a0000-0000-4000-8000-000000000011', 'training_answered', null,
   '{"request_id": "0b170000-0000-4000-8000-000000000009", "accepted": false, "trainer_id": "0b1a0000-0000-4000-8000-000000000001", "trainer_name": "Thandi"}'),
  ('0b1d0000-0000-4000-8000-000000000016', '0b1a0000-0000-4000-8000-000000000011', 'training_answered', '0b1c0000-0000-4000-8000-000000000002',
   '{"request_id": "0b170000-0000-4000-8000-000000000010", "accepted": true, "trainer_id": "0b1a0000-0000-4000-8000-000000000002", "trainer_name": null}'),
  ('0b1d0000-0000-4000-8000-000000000017', '0b1a0000-0000-4000-8000-000000000011', 'training_answered', null,
   '{"request_id": "0b170000-0000-4000-8000-000000000011", "accepted": false, "trainer_id": "0b1a0000-0000-4000-8000-000000000002", "trainer_name": null}'),
  ('0b1d0000-0000-4000-8000-000000000018', '0b1a0000-0000-4000-8000-000000000001', 'requested', null,
   '{"request_id": "0b170000-0000-4000-8000-000000000012", "starts_at": "2099-10-09T07:00:00+02:00", "minutes": 60}'),
  ('0b1d0000-0000-4000-8000-000000000019', '0b1a0000-0000-4000-8000-000000000001', 'cancelled', null,
   '{"session_id": "0b150000-0000-4000-8000-000000000002", "starts_at": "2099-01-04T06:15:00+02:00", "minutes": 60, "name": ""}'),
  ('0b1d0000-0000-4000-8000-000000000020', '0b1a0000-0000-4000-8000-000000000001', 'health', '0b1c0000-0000-4000-8000-000000000009', '{"change": "update"}'),
  ('0b1d0000-0000-4000-8000-000000000021', '0b1a0000-0000-4000-8000-000000000001', 'booked', '0b1c0000-0000-4000-8000-000000000001',
   '{"session_id": "0b150000-0000-4000-8000-000000000001", "starts_at": "2026-01-01T07:00:00+02:00", "minutes": 60, "name": "Sipho Dlamini"}');

-- Sessions Thandi booked for Sipho, a series of Fridays and a cancelled one; one from the trainer with no name.
insert into public.session_series (id, trainer_id, client_id, weekday, start_time, duration_minutes, time_zone, starts_on, made_until) values
  ('0b140000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000001', 5, '07:00', 60, 'Africa/Johannesburg', '2099-10-09', '2099-12-31'),
  ('0b140000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000002', '0b1c0000-0000-4000-8000-000000000002', 1, '18:30', 45, 'Africa/Johannesburg', '2099-10-12', '2099-12-31');
insert into public.sessions (id, trainer_id, client_id, starts_at, duration_minutes, status, series_id) values
  ('0b150000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000001', '2099-10-09T07:00:00+02:00', 60, 'scheduled', null),
  ('0b150000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000001', '2099-01-04T06:15:00+02:00', 60, 'cancelled', null),
  ('0b150000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000001', '2099-10-16T07:00:00+02:00', 60, 'scheduled', '0b140000-0000-4000-8000-000000000001'),
  ('0b150000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000001', '2099-10-23T07:00:00+02:00', 60, 'scheduled', '0b140000-0000-4000-8000-000000000001'),
  ('0b150000-0000-4000-8000-000000000005', '0b1a0000-0000-4000-8000-000000000002', '0b1c0000-0000-4000-8000-000000000002', '2099-11-02T18:30:00+02:00', 45, 'scheduled', null),
  ('0b150000-0000-4000-8000-000000000006', '0b1a0000-0000-4000-8000-000000000002', '0b1c0000-0000-4000-8000-000000000002', '2099-10-12T18:30:00+02:00', 45, 'scheduled', '0b140000-0000-4000-8000-000000000002');

-- Packs: one of a single session, one of ten, and one from the trainer with no name.
insert into public.session_packs (id, trainer_id, client_id, sessions_total, price_cents, currency, sold_on) values
  ('0b160000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000001', 1, 45000, 'ZAR', '2099-10-01'),
  ('0b160000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000001', '0b1c0000-0000-4000-8000-000000000001', 10, 400000, 'ZAR', '2099-10-01'),
  ('0b160000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000002', '0b1c0000-0000-4000-8000-000000000002', 5, 200000, 'ZAR', '2099-10-01');

-- Check-ins from Sipho and from the client with no first name; replies from Thandi and the trainer with no name.
insert into public.check_ins (id, user_id, week_start, rating, energy, sleep, stress) values
  ('0b180000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000011', '2099-10-05', 4, 4, 3, 2),
  ('0b180000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000012', '2099-10-05', 3, 3, 3, 3);
insert into public.check_in_replies (id, check_in_id, trainer_id, body) values
  ('0b190000-0000-4000-8000-000000000001', '0b180000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', 'Well done this week.'),
  ('0b190000-0000-4000-8000-000000000002', '0b180000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000002', 'Keep going.');
-- The no-name trainer coaches the client with no first name too, for that check-in.
insert into public.clients (id, trainer_id, user_id, first_name, status, invite_status) values
  ('0b1c0000-0000-4000-8000-000000000017', '0b1a0000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000012', '', 'active', 'joined');

-- Phones: Thandi's Voltrix Coach on Android with no zone of its own (her profile's), Bongani's, Sipho's Voltrix on
-- Android in London and on an iPhone, Ayesha's Voltrix, the no-name trainer's Voltrix Coach and Peak Fitness's on
-- an iPhone.
insert into public.push_devices (id, person_id, app, platform, token, time_zone) values
  ('0b1b0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', 'coach', 'android', 'thandi-coach-android-token-0001', null),
  ('0b1b0000-0000-4000-8000-000000000002', '0b1a0000-0000-4000-8000-000000000004', 'coach', 'android', 'bongani-coach-android-token-0002', 'Africa/Johannesburg'),
  ('0b1b0000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000011', 'client', 'android', 'sipho-client-android-token-0003', 'Europe/London'),
  ('0b1b0000-0000-4000-8000-000000000004', '0b1a0000-0000-4000-8000-000000000011', 'client', 'ios', repeat('a1', 32), 'Africa/Johannesburg'),
  ('0b1b0000-0000-4000-8000-000000000005', '0b1a0000-0000-4000-8000-000000000013', 'client', 'android', 'ayesha-client-android-token-0005', null),
  ('0b1b0000-0000-4000-8000-000000000006', '0b1a0000-0000-4000-8000-000000000002', 'coach', 'android', 'noname-coach-android-token-0006', null),
  ('0b1b0000-0000-4000-8000-000000000007', '0b1a0000-0000-4000-8000-000000000003', 'coach', 'ios', repeat('b2', 32), null);

-- One notification per case: (case, device, person, app, kind, ref, payload). The tag is the case's own name, so
-- no two wait for the same thing.
create temp table push_case (ord integer generated always as identity, name text not null, id bigint);
create function pg_temp.push_case(p_name text, p_device text, p_kind text, p_ref text, p_payload jsonb default '{}')
returns void
language plpgsql
as $$
declare
  dv public.push_devices;
  made bigint;
begin
  select * into dv from public.push_devices d where d.id = ('0b1b0000-0000-4000-8000-00000000000' || p_device)::uuid;
  insert into private.push_outbox (device_id, person_id, app, kind, ref, payload, tag, expires_at)
  values (dv.id, dv.person_id, dv.app, p_kind, p_ref::uuid, p_payload, 'case:' || p_name, now() + interval '1 day')
  returning id into made;
  insert into pg_temp.push_case (name, id) values (p_name, made);
end;
$$;

-- Messages to Voltrix Coach (from clients) and to Voltrix (from trainers).
select pg_temp.push_case('message.text', '1', 'message', '0b1e0000-0000-4000-8000-000000000001');
select pg_temp.push_case('message.burst', '1', 'message', '0b1e0000-0000-4000-8000-000000000004');
select pg_temp.push_case('message.photo', '1', 'message', '0b1e0000-0000-4000-8000-000000000005');
select pg_temp.push_case('message.photoCaption', '1', 'message', '0b1e0000-0000-4000-8000-000000000006');
select pg_temp.push_case('message.reel', '1', 'message', '0b1e0000-0000-4000-8000-000000000007');
select pg_temp.push_case('message.voice', '1', 'message', '0b1e0000-0000-4000-8000-000000000008');
select pg_temp.push_case('message.blank', '1', 'message', '0b1e0000-0000-4000-8000-000000000009');
select pg_temp.push_case('message.textOff', '2', 'message', '0b1e0000-0000-4000-8000-000000000010');
select pg_temp.push_case('message.textOffMany', '2', 'message', '0b1e0000-0000-4000-8000-000000000013');
select pg_temp.push_case('message.fromTrainer', '3', 'message', '0b1e0000-0000-4000-8000-000000000014');
select pg_temp.push_case('message.fromNoName', '3', 'message', '0b1e0000-0000-4000-8000-000000000015');
select pg_temp.push_case('message.fromBusiness', '4', 'message', '0b1e0000-0000-4000-8000-000000000016');
select pg_temp.push_case('message.long', '7', 'message', '0b1e0000-0000-4000-8000-000000000017');
select pg_temp.push_case('message.read', '1', 'message', '0b1e0000-0000-4000-8000-000000000019');

-- A burst: the one before went out 5 seconds ago, so this one is quiet. Its text is cut inside a pair of emoji.
insert into private.push_outbox (device_id, person_id, app, kind, ref, tag, state, sent_at, expires_at)
values ('0b1b0000-0000-4000-8000-000000000006', '0b1a0000-0000-4000-8000-000000000002', 'coach', 'message',
        '0b1e0000-0000-4000-8000-000000000018', 'case:message.quiet', 'sent', now() - interval '5 seconds', now() + interval '1 day');
select pg_temp.push_case('message.quiet', '6', 'message', '0b1e0000-0000-4000-8000-000000000018');

-- Calls.
select pg_temp.push_case('call.video', '1', 'call', '0b1f0000-0000-4000-8000-000000000001');
select pg_temp.push_case('call.voice', '3', 'call', '0b1f0000-0000-4000-8000-000000000002');
select pg_temp.push_case('call.missedVideo', '1', 'missed_call', '0b1f0000-0000-4000-8000-000000000003');
select pg_temp.push_case('call.missedVoice', '3', 'missed_call', '0b1f0000-0000-4000-8000-000000000004');
insert into private.push_outbox (device_id, person_id, app, kind, ref, tag, state, sent_at, expires_at) values
  ('0b1b0000-0000-4000-8000-000000000001', '0b1a0000-0000-4000-8000-000000000001', 'coach', 'call',
   '0b1f0000-0000-4000-8000-000000000005', 'case:call.declinedElsewhere', 'sent', now() - interval '20 seconds', now() + interval '1 day'),
  ('0b1b0000-0000-4000-8000-000000000003', '0b1a0000-0000-4000-8000-000000000011', 'client', 'call',
   '0b1f0000-0000-4000-8000-000000000006', 'case:call.answeredElsewhere', 'sent', now() - interval '20 seconds', now() + interval '1 day');
select pg_temp.push_case('call.declinedElsewhere', '1', 'call_elsewhere', '0b1f0000-0000-4000-8000-000000000005');
select pg_temp.push_case('call.answeredElsewhere', '3', 'call_elsewhere', '0b1f0000-0000-4000-8000-000000000006');

-- News.
select pg_temp.push_case('booked', '1', 'booked', '0b1d0000-0000-4000-8000-000000000001');
select pg_temp.push_case('booked.noName', '1', 'booked', '0b1d0000-0000-4000-8000-000000000002');
select pg_temp.push_case('booked.past', '1', 'booked', '0b1d0000-0000-4000-8000-000000000021');
select pg_temp.push_case('requested', '1', 'requested', '0b1d0000-0000-4000-8000-000000000003');
select pg_temp.push_case('requested.noName', '1', 'requested', '0b1d0000-0000-4000-8000-000000000018');
select pg_temp.push_case('cancelled', '1', 'cancelled', '0b1d0000-0000-4000-8000-000000000004');
select pg_temp.push_case('cancelled.noName', '1', 'cancelled', '0b1d0000-0000-4000-8000-000000000019');
select pg_temp.push_case('trainingRequest', '1', 'training_request', '0b1d0000-0000-4000-8000-000000000005');
select pg_temp.push_case('trainingRequest.someone', '1', 'training_request', '0b1d0000-0000-4000-8000-000000000006');
select pg_temp.push_case('health.filled', '1', 'health', '0b1d0000-0000-4000-8000-000000000007');
select pg_temp.push_case('health.changed', '1', 'health', '0b1d0000-0000-4000-8000-000000000008');
select pg_temp.push_case('health.removed', '1', 'health', '0b1d0000-0000-4000-8000-000000000009');
select pg_temp.push_case('health.noName', '1', 'health', '0b1d0000-0000-4000-8000-000000000020');
select pg_temp.push_case('bookingApproved', '3', 'booking_answered', '0b1d0000-0000-4000-8000-000000000010');
select pg_temp.push_case('bookingDeclined', '3', 'booking_answered', '0b1d0000-0000-4000-8000-000000000011');
select pg_temp.push_case('bookingApproved.noName', '4', 'booking_answered', '0b1d0000-0000-4000-8000-000000000012');
select pg_temp.push_case('bookingDeclined.business', '4', 'booking_answered', '0b1d0000-0000-4000-8000-000000000013');
select pg_temp.push_case('requestAccepted', '3', 'training_answered', '0b1d0000-0000-4000-8000-000000000014');
select pg_temp.push_case('requestDeclined', '3', 'training_answered', '0b1d0000-0000-4000-8000-000000000015');
select pg_temp.push_case('requestAccepted.noName', '3', 'training_answered', '0b1d0000-0000-4000-8000-000000000016');
select pg_temp.push_case('requestDeclined.noName', '3', 'training_answered', '0b1d0000-0000-4000-8000-000000000017');

-- Sessions Thandi changed (to Sipho's phone in London) and one the trainer with no name booked.
select pg_temp.push_case('session.new', '3', 'session', '0b150000-0000-4000-8000-000000000001',
                         '{"change": "new", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 1}');
select pg_temp.push_case('session.moved', '3', 'session', '0b150000-0000-4000-8000-000000000001',
                         '{"change": "moved", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 1}');
select pg_temp.push_case('session.changed', '4', 'session', '0b150000-0000-4000-8000-000000000001',
                         '{"change": "changed", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 1}');
select pg_temp.push_case('session.cancelled', '3', 'session', '0b150000-0000-4000-8000-000000000002',
                         '{"change": "cancelled", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 1, "starts_at": "2099-01-04T06:15:00+02:00"}');
select pg_temp.push_case('session.series', '3', 'session', null,
                         '{"change": "series", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 2, "starts_at": "2099-10-16T07:00:00+02:00", "series_id": "0b140000-0000-4000-8000-000000000001"}');
select pg_temp.push_case('session.seriesMoved', '4', 'session', null,
                         '{"change": "series_moved", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 2, "starts_at": "2099-10-16T07:00:00+02:00", "series_id": "0b140000-0000-4000-8000-000000000001"}');
select pg_temp.push_case('session.newMany', '3', 'session', null,
                         '{"change": "new_many", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 4, "starts_at": "2099-10-16T07:00:00+02:00"}');
select pg_temp.push_case('session.cancelledMany', '3', 'session', null,
                         '{"change": "cancelled_many", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 3, "starts_at": "2099-01-04T06:15:00+02:00"}');
select pg_temp.push_case('session.changedMany', '3', 'session', null,
                         '{"change": "many", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 2, "starts_at": "2099-10-16T07:00:00+02:00"}');
-- A count of one under "many", which sessions_push() never sends (it sends one session by its own change).
select pg_temp.push_case('session.changedOne', '3', 'session', null,
                         '{"change": "many", "client_id": "0b1c0000-0000-4000-8000-000000000001", "n": 1, "starts_at": "2099-10-16T07:00:00+02:00"}');
select pg_temp.push_case('session.new.noName', '3', 'session', '0b150000-0000-4000-8000-000000000005',
                         '{"change": "new", "client_id": "0b1c0000-0000-4000-8000-000000000002", "n": 1}');
select pg_temp.push_case('session.series.noName', '3', 'session', null,
                         '{"change": "series", "client_id": "0b1c0000-0000-4000-8000-000000000002", "n": 1, "starts_at": "2099-10-12T18:30:00+02:00", "series_id": "0b140000-0000-4000-8000-000000000002"}');

-- Packs, plans, check-ins and replies, links and invites.
select pg_temp.push_case('pack.one', '3', 'pack', '0b160000-0000-4000-8000-000000000001');
select pg_temp.push_case('pack.many', '3', 'pack', '0b160000-0000-4000-8000-000000000002');
select pg_temp.push_case('pack.noName', '3', 'pack', '0b160000-0000-4000-8000-000000000003');
select pg_temp.push_case('plan', '3', 'plan', null, '{"client_id": "0b1c0000-0000-4000-8000-000000000001"}');
select pg_temp.push_case('plan.noName', '3', 'plan', null, '{"client_id": "0b1c0000-0000-4000-8000-000000000002"}');
select pg_temp.push_case('checkIn', '1', 'check_in', '0b180000-0000-4000-8000-000000000001', '{"client_id": "0b1c0000-0000-4000-8000-000000000001"}');
select pg_temp.push_case('checkIn.noName', '6', 'check_in', '0b180000-0000-4000-8000-000000000002', '{"client_id": "0b1c0000-0000-4000-8000-000000000017"}');
select pg_temp.push_case('checkInReply', '3', 'check_in_reply', '0b190000-0000-4000-8000-000000000001', '{"trainer_id": "0b1a0000-0000-4000-8000-000000000001"}');
select pg_temp.push_case('checkInReply.noName', '3', 'check_in_reply', '0b190000-0000-4000-8000-000000000002', '{"trainer_id": "0b1a0000-0000-4000-8000-000000000002"}');
select pg_temp.push_case('joined', '1', 'joined', '0b1c0000-0000-4000-8000-000000000004');
select pg_temp.push_case('joined.noName', '1', 'joined', '0b1c0000-0000-4000-8000-000000000009');
select pg_temp.push_case('declined', '1', 'declined', '0b1c0000-0000-4000-8000-000000000014');
select pg_temp.push_case('left', '1', 'left', '0b1c0000-0000-4000-8000-000000000015');
select pg_temp.push_case('invite', '5', 'invite', '0b1c0000-0000-4000-8000-000000000018', '{"trainer_id": "0b1a0000-0000-4000-8000-000000000004"}');
select pg_temp.push_case('invite.linked', '5', 'invite', '0b1c0000-0000-4000-8000-000000000012', '{"trainer_id": "0b1a0000-0000-4000-8000-000000000001"}');
select pg_temp.push_case('invite.noName', '5', 'invite', '0b1c0000-0000-4000-8000-000000000013', '{"trainer_id": "0b1a0000-0000-4000-8000-000000000002"}');
select pg_temp.push_case('invite.business', '5', 'invite', '0b1c0000-0000-4000-8000-000000000016', '{"trainer_id": "0b1a0000-0000-4000-8000-000000000003"}');
select pg_temp.push_case('unknownKind', '1', 'parcel', null);

set local session_replication_role = origin;
