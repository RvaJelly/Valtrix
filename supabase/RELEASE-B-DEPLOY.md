# Release B: deploy to live

Release B adds, on top of Release A (`20261011130000_terms.sql` and `20261011140000_test_fixes.sql`, live):

- **Round 4, phone notifications** when the app is closed: `20261012090000_round4_notifications.sql` and the
  `send-push` Edge Function. Inert until phones register (which needs Firebase in the app builds).
- **Owner centre**: `20261015090000_owner_centre.sql` (everything, the gate off), the `owner-actions` Edge
  Function, a new `clean-expired-stories`, and `20261015090100_owner_centre_switch_on.sql` (the gate on).
- **Ghost mode and the trainer's week**: `20261016090000_ghost_and_week.sql`.

Nothing in this file has been run on live. Every step below is Ryan's, with his go-ahead, one at a time, and
each is harmless on its own. Run them in this order. Stop at the first check that doesn't match.

## The files

Check each file before applying it: `md5sum supabase/migrations/<file>` must give exactly this.

| Order | File | md5 | Apply as (connector name) |
|---|---|---|---|
| 1 | `20261012090000_round4_notifications.sql` | `78d04fcb927ac2c1c52f318aa2ede3dc` | `round4_notifications` |
| 2 | `20261015090000_owner_centre.sql` | `db181f8f69b48d5811e27a5658c2a5eb` | `owner_centre` |
| 3 | `20261016090000_ghost_and_week.sql` | `a0fa063f4430a2242ca5d43eb1105cc5` | `ghost_and_week` |
| 4, last | `20261015090100_owner_centre_switch_on.sql` | `05cc94cca439f5fe752389d78bda337f` | `owner_centre_switch_on` |

- Apply each file **whole, as one transaction**, exactly as committed: the Supabase connector's
  `apply_migration` (as for every earlier release) does both. The owner centre's checksum guard sits in the
  middle of its file, so applying it statement by statement and stopping halfway would leave half of it
  behind. The ghost file's guard runs first, before anything else.
- The switch-on file is older by name than the ghost file but is applied **last**, on its own go-ahead. The
  connector records each migration under the time it is applied, so this is fine. Don't use
  `supabase db push` for this release: it would apply all four in file order at once, gate included.
- The guards stop a migration, with nothing changed, if a function it re-creates isn't what it was written
  against. If one stops, don't edit the checksum by hand: rebase the file on what live has.

Edge Functions (`supabase functions deploy <name>` reads `supabase/config.toml`):

| Function | JWT check | Note |
|---|---|---|
| `send-push` | off (`verify_jwt = false`) | The database wakes it with its private cron key. Deployed any other way, turn JWT verification off by hand. |
| `owner-actions` | on (`verify_jwt = true`) | Only a signed-in person reaches it; it then asks the database whether they are the owner. |
| `turn-credentials` | on (`verify_jwt = true`) | New: the calls relay. Hands a short-lived Cloudflare relay pass only to someone on a call that is ringing or going. Until the secrets `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` exist it answers `{iceServers: []}` and calls connect exactly as before. The secrets are not added with Release B (see What needs Ryan). |
| `clean-expired-stories` | off, unchanged | New code: keeps stories that were reported and not decided on yet (`reported_story_ids`). Deploy after the owner centre migration (before it, the new code still works and holds nothing). |

## 0. Read-only preflight on live (right before step 1)

SELECT only (the SQL editor, or `execute_sql`). Run again if anything was deployed since.

**0.1** Release A is the last thing applied:

```sql
select version, name from supabase_migrations.schema_migrations order by version desc limit 3;
select jobname from cron.job order by 1;
```

The newest two are Release A's terms and test fixes. Jobs: `clean-expired-stories` and
`extend-repeat-bookings`, and none of `push-sweep`, `tidy-owner-records`, `end-free-access`.

**0.2** What Release B was written against. Every line must end in `ok`:

```sql
-- Read-only. What Release B was written against; every line must end in "ok".
with expected(fn, sum) as (values
  ('public.can_see_author(uuid)', '49d799d4d2d2aa6573d14d8b0e7380b7'),
  ('public.list_trainers()', '4e148f8f912479b29c41ad77b9fd1033'),
  ('public.trainer_distances(double precision,double precision)', 'b9303db4284b69c3db358bb152e3a39a'),
  ('public.coach_access_of(uuid)', 'b0c5f5c5ae014d9b39937eeb3c922fe2'),
  ('public.reels_by_ids(uuid[])', '8108210e71c4b488b6c39d0cb20b6b83'),
  ('public.training_request_check(uuid)', 'bc059617ed8fa9e6a934ece35bbb65fb'),
  ('public.handle_new_user()', 'dfbc34c933b8f8c2d247f845a3c12f92'),
  ('public.is_admin()', '538f9c94850c907e82b2a31dfba6fefe'))
select 'checksum ' || e.fn || ': '
       || case when md5(p.prosrc) = e.sum then 'ok'
               when md5(replace(p.prosrc, E'\r\n', E'\n')) = e.sum then 'DIFFERENT (only its line endings: CRLF)'
               else 'DIFFERENT (' || coalesce(md5(p.prosrc), 'missing') || ')' end
  from expected e left join pg_proc p on p.oid = to_regprocedure(e.fn)
union all
select 'Release A is in (private.terms_versions, profiles.terms_version): '
       || case when to_regclass('private.terms_versions') is not null
                and exists (select 1 from pg_attribute where attrelid = 'public.profiles'::regclass and attname = 'terms_version')
               then 'ok' else 'MISSING' end
union all
select 'cron key is 64 hex (its value is not shown): '
       || case when (select value ~ '^[0-9a-f]{64}$' from private.settings where name = 'cron_key') then 'ok' else 'MISSING' end
union all
select 'no pre-request function set yet: '
       || case when not exists (select 1 from pg_db_role_setting s join pg_roles r on r.oid = s.setrole
                                 where r.rolname = 'authenticator' and array_to_string(s.setconfig, ',') like '%db_pre_request%')
               then 'ok' else 'SET ALREADY' end
union all
select 'owner accounts (1 or 2): ' || case when (select count(*) from public.profiles where is_admin) between 1 and 2 then 'ok' else 'CHECK (' || (select count(*) from public.profiles where is_admin) || ')' end
union all
select 'pg_net and pg_cron installed: '
       || case when (select count(*) from pg_extension where extname in ('pg_net', 'pg_cron')) = 2 then 'ok' else 'MISSING' end;
-- And, on live only (Supabase's own tables):
-- select version, name from supabase_migrations.schema_migrations order by version desc limit 3;
--   the newest two are Release A's terms and test fixes
-- select jobname from cron.job order by 1;
--   clean-expired-stories, extend-repeat-bookings (no push-sweep, tidy-owner-records or end-free-access yet)
```

The checksums are the functions Release B re-creates (round 4 re-creates none): the owner centre's six
(`is_admin` and the five in its section 9) and `training_request_check`, plus Release A's `handle_new_user`,
which nothing here touches. `list_trainers`
must be Release A's (`4e148f8f…`): it was taken from a replica of the Release A chain, not read on live.
A `DIFFERENT` line means live moved: stop.

**0.3** Nothing Release B creates exists yet. Every line must end in `none`:

<details>
<summary>The query (129 functions, 14 tables, 2 columns, 27 triggers, 3 policies, 27 indexes)</summary>

```sql
-- Read-only. Anything Release B creates that already exists; every line must end in "none".
select 'functions already there: ' || coalesce(string_agg(n, ', '), 'none') from (values
    ('private.account_bans_no_owner'), ('private.add_block'), ('private.assert_owner'),
    ('private.assert_trainer'), ('private.audit'), ('private.audit_as'), ('private.audit_row_hash'),
    ('private.ban_active'), ('private.blocked_ids_no_owner'), ('private.check_reason'),
    ('private.decide'), ('private.end_due_free_access'), ('private.hash_is_owners'), ('private.id_hash'),
    ('private.is_blocked'), ('private.is_owner'), ('private.last_active'), ('private.listed'),
    ('private.mask_email'), ('private.mask_phone'), ('private.norm_email'), ('private.norm_phone'),
    ('private.owner_audit_append_only'), ('private.person_label'), ('private.plan_of'), ('private.push_forget_session'),
    ('private.queue_report'), ('private.reason_ok'), ('private.refuse'), ('private.send_notice'),
    ('private.session_ended'), ('private.tell_reporters'), ('private.tidy_owner_records'),
    ('private.urgent_reason'), ('private.utc_text'), ('private.week_allowed'), ('public.access_blocked'),
    ('public.calls_push_end'), ('public.calls_push_ring'), ('public.check_in_replies_push'),
    ('public.check_ins_push'), ('public.check_request'), ('public.clients_push'),
    ('public.comment_reports_owner_queue'), ('public.current_announcements'),
    ('public.forget_push_device'), ('public.messages_push'), ('public.my_account_status'),
    ('public.my_notices'), ('public.my_notification_settings'), ('public.news_push'),
    ('public.notices_seen'), ('public.owner_announcements'), ('public.owner_app_controls'),
    ('public.owner_audit_list'), ('public.owner_audit_verify'), ('public.owner_ban'),
    ('public.owner_ban_resync'), ('public.owner_ban_synced'), ('public.owner_block'),
    ('public.owner_block_device'), ('public.owner_blocklist'), ('public.owner_chat_files_of'),
    ('public.owner_check_new_user'), ('public.owner_check_user_change'),
    ('public.owner_clear_profile_text'), ('public.owner_delete_account'),
    ('public.owner_dismiss_report'), ('public.owner_end_free_access'), ('public.owner_end_sessions'),
    ('public.owner_end_trial'), ('public.owner_guard_auth_user'), ('public.owner_log'),
    ('public.owner_numbers'), ('public.owner_people'), ('public.owner_person'),
    ('public.owner_person_content'), ('public.owner_remove_comment'), ('public.owner_remove_photo'),
    ('public.owner_remove_post'), ('public.owner_report'), ('public.owner_reports'),
    ('public.owner_save_announcement'), ('public.owner_send_notice'), ('public.owner_set_app_controls'),
    ('public.owner_set_free_access'), ('public.owner_set_hidden'), ('public.owner_set_verified'),
    ('public.owner_sign_out'), ('public.owner_stop_announcement'), ('public.owner_unban'),
    ('public.owner_unblock'), ('public.owner_warn'), ('public.owner_whoami'), ('public.paused_people'),
    ('public.plan_push'), ('public.post_reports_owner_queue'), ('public.profiles_guard_owner'),
    ('public.profiles_owner_audit'), ('public.profiles_owner_trial_check'), ('public.push_call_app'),
    ('public.push_category'), ('public.push_claim'), ('public.push_clip'), ('public.push_day'),
    ('public.push_done'), ('public.push_in_quiet'), ('public.push_key_ok'), ('public.push_kick'),
    ('public.push_queue'), ('public.push_render'), ('public.push_sweep'), ('public.push_trainer_name'),
    ('public.push_wanted'), ('public.push_when'), ('public.register_device'),
    ('public.register_push_device'), ('public.report_content'), ('public.report_person'),
    ('public.reported_story_ids'), ('public.save_notification_settings'), ('public.service_status'),
    ('public.session_packs_push'), ('public.sessions_push'), ('public.set_trainer_visibility'),
    ('public.signup_check'), ('public.trainer_week'), ('public.training_requests_owner_check'),
    ('public.verified_trainers')
  ) v(n) where exists (select 1 from pg_proc p where p.pronamespace::regnamespace::text || '.' || p.proname = v.n)
union all
select 'tables already there: ' || coalesce(string_agg(n, ', '), 'none') from (values
    ('private.account_bans'), ('private.account_devices'), ('private.announcements'),
    ('private.app_controls'), ('private.blocked_ids'), ('private.ended_sessions'),
    ('private.owner_audit'), ('private.owner_notices'), ('private.push_outbox'),
    ('private.report_items'), ('private.reports'), ('private.trainer_flags'),
    ('public.notification_settings'), ('public.push_devices')
  ) v(n) where to_regclass(v.n) is not null
union all
select 'columns already there: ' || coalesce(string_agg(t || '.' || c, ', '), 'none') from (values
    ('public.profiles', 'ghost'), ('public.profiles', 'show_week')
  ) v(t, c) where exists (select 1 from pg_attribute a where a.attrelid = to_regclass(v.t) and a.attname = v.c and not a.attisdropped)
union all
select 'triggers already there: ' || coalesce(string_agg(n, ', '), 'none') from (values
    ('account_bans_no_owner', 'private.account_bans'), ('blocked_ids_no_owner', 'private.blocked_ids'),
    ('calls_push_end', 'public.calls'), ('calls_push_ring', 'public.calls'),
    ('check_in_replies_push', 'public.check_in_replies'), ('check_ins_push', 'public.check_ins'),
    ('clients_push', 'public.clients'), ('comment_reports_owner_queue', 'public.comment_reports'),
    ('messages_push', 'public.messages'), ('news_push', 'public.news'),
    ('owner_audit_append_only', 'private.owner_audit'), ('owner_check_new_user', 'auth.users'),
    ('owner_check_user_change', 'auth.users'), ('owner_guard_auth_user', 'auth.users'),
    ('plan_assignments_push_update', 'public.plan_assignments'),
    ('plan_items_push_delete', 'public.plan_items'), ('plan_items_push_insert', 'public.plan_items'),
    ('plan_items_push_update', 'public.plan_items'), ('post_reports_owner_queue', 'public.post_reports'),
    ('profiles_guard_owner', 'public.profiles'), ('profiles_owner_audit', 'public.profiles'),
    ('profiles_owner_trial_check', 'public.profiles'), ('session_packs_push', 'public.session_packs'),
    ('sessions_push_delete', 'public.sessions'), ('sessions_push_insert', 'public.sessions'),
    ('sessions_push_update', 'public.sessions'),
    ('training_requests_owner_check', 'public.training_requests')
  ) v(n, t) where exists (select 1 from pg_trigger g where g.tgname = v.n and g.tgrelid = to_regclass(v.t))
union all
select 'policies already there: ' || coalesce(string_agg(n, ', '), 'none') from (values
    ('notification_settings_select_own', 'public.notification_settings'),
    ('voltrix_blocked_realtime', 'realtime.messages'), ('voltrix_blocked_storage', 'storage.objects')
  ) v(n, t) where exists (select 1 from pg_policies p where p.policyname = v.n and p.schemaname || '.' || p.tablename = v.t)
union all
select 'indexes already there: ' || coalesce(string_agg(n, ', '), 'none') from (values
    ('account_bans_created_idx', 'private'), ('account_bans_one_open', 'private'),
    ('account_devices_hardware_idx', 'private'), ('account_devices_install_idx', 'private'),
    ('announcements_live_idx', 'private'), ('blocked_ids_ban_idx', 'private'),
    ('blocked_ids_group_idx', 'private'), ('blocked_ids_hash_idx', 'private'),
    ('blocked_ids_one_open', 'private'), ('blocked_ids_person_idx', 'private'),
    ('owner_audit_target_idx', 'private'), ('owner_notices_person_idx', 'private'),
    ('push_devices_person_idx', 'public'), ('push_devices_seen_idx', 'public'),
    ('push_outbox_created_idx', 'private'), ('push_outbox_device_idx', 'private'),
    ('push_outbox_device_sent_idx', 'private'), ('push_outbox_due_idx', 'private'),
    ('push_outbox_recent_idx', 'private'), ('push_outbox_sending_idx', 'private'),
    ('push_outbox_waiting_idx', 'private'), ('report_items_report_idx', 'private'),
    ('report_items_reporter_idx', 'private'), ('reports_decided_idx', 'private'),
    ('reports_one_open', 'private'), ('reports_open_idx', 'private'), ('reports_subject_idx', 'private')
  ) v(n, sch) where to_regclass(v.sch || '.' || v.n) is not null;
```

</details>

Both queries were checked on local replicas: on Release A alone every line says `ok` (checksums) and `none`
(names); on the whole Release B chain every name is found (129, 14, 2, 27, 3, 27).

## 1. Round 4 migration

Apply `20261012090000_round4_notifications.sql`. It is inert: no phones, nothing queued.

```sql
select count(*) from public.push_devices;                              -- 0
select jobname from cron.job where jobname = 'push-sweep';             -- one row
select name from private.settings where name in ('cron_key', 'push_url') order by 1;  -- both
```

## 2. Deploy `send-push`

`supabase functions deploy send-push` (JWT check off). A POST without the key is refused:

```sh
curl -s -o /dev/null -w '%{http_code}\n' -X POST https://jmnmqxhkcpcdnwlcoiuq.supabase.co/functions/v1/send-push   # 401
```

Without the `FCM_SERVICE_ACCOUNT` secret (step 8) it sends nothing.

## 3. Owner centre migration (the gate stays off)

Apply `20261015090000_owner_centre.sql`. Then, with a normal account's id:

```sql
begin;
select set_config('request.jwt.claims', '{"sub":"<a normal account id>","role":"authenticated"}', true);
select public.check_request();   -- returns without error
rollback;
select jobname from cron.job where jobname in ('tidy-owner-records', 'end-free-access') order by 1;  -- both
select id from storage.buckets where id = 'moderation-hold';                                       -- one row
select md5(prosrc) from pg_proc where oid = 'public.list_trainers()'::regprocedure;  -- e12aba5f43b621a6c27d094980f0f2a3
```

## 4. Deploy `owner-actions` and `clean-expired-stories`

`supabase functions deploy owner-actions` (JWT check on), `supabase functions deploy turn-credentials` (JWT check
on) and `supabase functions deploy clean-expired-stories` (settings unchanged). Called with a normal account's login, `owner-actions` answers 403 "Only the Voltrix
owner can do that." Called with a normal account's login and a made-up call id,
`turn-credentials` answers 403 (not on that call); the apps then simply use the free servers. The next hourly
story clean-up answers 200:
`select status_code, content from net._http_response order by created desc limit 5;`

## 5. The owner's own settings (SQL editor)

1. Check the owner: `select p.id, p.full_name, p.role from public.profiles p where p.is_admin;` Exactly
   Ryan's account(s). Only to add a second account of his own:
   `update public.profiles set is_admin = true where id = (select u.id from auth.users u where lower(u.email) = lower('<his other sign-in email>'));`
2. **The appeal email (needs Ryan, required before step 9):** the address suspended and blocked people are
   told to write to, the same as the Terms' Business details. Until it is set, the hold screens can only say
   "Tap Check again", and the Terms promise a way to ask for a decision to be looked at again. Don't switch
   the gate on (step 9) before this is set:
   `update private.app_controls set appeal_contact = '<appeal email>' where id;`
   Check: `select appeal_contact from private.app_controls;`
3. Take his own trainer listing out of the Trainers list:
   `insert into private.trainer_flags (trainer_id, hidden_at, hidden_reason) select p.id, now(), 'Owner account' from public.profiles p where p.is_admin and p.role = 'trainer' on conflict (trainer_id) do update set hidden_at = coalesce(private.trainer_flags.hidden_at, now()), updated_at = now();`
   Check: his id isn't in `select id from public.list_trainers();`

(Tested together on a replica, rolled back: owner added, contact set, his listing hidden and another
trainer's not, the log shows it.)

## 6. Ghost mode and the trainer's week migration

Right before: `select count(*) from public.list_trainers();` and note the number.
Apply `20261016090000_ghost_and_week.sql`. Then:

```sql
select count(*) from public.list_trainers();                  -- the same number (nobody is in ghost mode yet)
select count(*) from public.profiles where ghost or not show_week;   -- 0
select p.oid::regprocedure::text || ' ' || md5(p.prosrc) from pg_proc p
 where p.oid in ('public.list_trainers()'::regprocedure,
                 'public.trainer_distances(double precision,double precision)'::regprocedure,
                 'public.training_request_check(uuid)'::regprocedure,
                 'public.set_trainer_visibility(boolean,boolean)'::regprocedure,
                 'public.trainer_week(uuid,date,integer)'::regprocedure,
                 'private.week_allowed(uuid)'::regprocedure,
                 'private.utc_text(timestamp with time zone)'::regprocedure)
 order by 1;
```

Expected, exactly (the SQL editor has `public` on its search path, so those names show without `public.`):

```
list_trainers() 93d7297434579dfa5ad614565eff4bb8
private.utc_text(timestamp with time zone) 4fa0daed805346a70181ea1a9b0fa66b
private.week_allowed(uuid) 31e9f4d6c4e4f8aec923cc11e659b9cb
set_trainer_visibility(boolean,boolean) 3fe61f0e774ec6b33812ea690d5b0be2
trainer_distances(double precision,double precision) 1747d74abe869e1227d6782761ac7eed
trainer_week(uuid,date,integer) 1d1d13152256b7c101b77ecbdf84fe72
training_request_check(uuid) e25025b55538225ba3b542b0add48bc4
```

## 7. Smoke test, the gate still off

With the new web builds (preview), Ryan's own accounts only, never a real person:

- Owner centre opens and Numbers load. Suspend a test account of his own, see its sign-in refused, lift it,
  check the log. Every step answers `pending: []`.
- A test trainer turns on ghost mode in Settings: a test client who isn't theirs no longer finds them in the
  Trainers list, and an old link shows the calm "not taking new people" state; a linked test client still
  sees them. Turn it off again.
- The trainer's week shows on the test trainer's profile; turn "Show my free and booked times" off and it
  goes, for everyone; on again.

## 8. The Firebase secret (needs Ryan)

Any time after step 2, before the builds in step 10. Ryan's steps are in round 4's design (section 15, "Ryan's
Firebase steps"): he makes the Firebase project, sends `google-services.json` (not secret; it goes into both
apps), and pastes the service account key himself as the secret **`FCM_SERVICE_ACCOUNT`** at
supabase.com/dashboard/project/jmnmqxhkcpcdnwlcoiuq/functions/secrets. The key never passes through a chat.
Nothing is sent until phones with the new builds register.

## 9. Last, on its own go-ahead: switch the gate on

Apply `20261015090100_owner_centre_switch_on.sql`. A normal account loads Home; the test account, suspended
for the check, gets "This account is suspended." Undo is the first roll-back line below.

## 10. Ship the builds, then

Web, then the Android release (the GitHub workflow, from `main`). Then on two Android phones: round 4's phone
checks. A week later: Controls' numbers in the Owner centre, and decide on minimum builds.

## Roll-back

Each line on its own, from the SQL editor, no deploy, nothing lost. The tables stay; removing objects is never
needed (and would need DROP, which no migration here contains). The apps keep working with any line applied.

| Undo | SQL | Tested on a replica |
|---|---|---|
| The gate | `alter role authenticator reset pgrst.db_pre_request; notify pgrst, 'reload config';` | PostgREST 12.2.3 test |
| Files and Realtime blocks | `alter policy voltrix_blocked_storage on storage.objects using (true) with check (true);` and `alter policy voltrix_blocked_realtime on realtime.messages using (true) with check (true);` | owner deploy check |
| Sign-up, contact-change and owner guards | `alter table auth.users disable trigger owner_check_new_user;` (and `owner_check_user_change`, `owner_guard_auth_user`) | owner deploy check |
| Owner jobs | `select cron.unschedule('tidy-owner-records'); select cron.unschedule('end-free-access');` | Supabase's documented call |
| Ryan locked out by the authenticator setting | `update private.app_controls set owner_requires_mfa = false where id;` | owner deploy check |
| Maintenance left on | `update private.app_controls set maintenance = false where id;` | owner deploy check |
| Strict sessions | `update private.app_controls set strict_sessions = false where id;` | owner deploy check |
| Notifications: sending | remove the `FCM_SERVICE_ACCOUNT` secret (sending stops at once) | round 4 sender test |
| Notifications: retries and missed calls | `select cron.unschedule('push-sweep');` | Supabase's documented call |
| Notifications: phones registering | release a build without `google-services.json` | |
| Ghost mode | `update public.profiles set ghost = false where ghost;` (everyone listed again) and `revoke execute on function public.set_trainer_visibility(boolean, boolean) from authenticated;` (nobody can turn it on) | ghost scenarios H1, H3 |
| The trainer's week | `revoke execute on function public.trainer_week(uuid, date, integer) from authenticated;` (the same 42501 as "Not available", so the apps hide the week) | ghost scenarios H2 |

Undo a revoke with the matching `grant execute ... to authenticated;` (H4).

If nothing arrives on phones after step 10: read-only
`select kind, state, last_error, attempts from private.push_outbox order by id desc limit 20;`
`PERMISSION_DENIED` means the "Firebase Cloud Messaging API (V1)" is off in the Firebase project (Project
settings, Cloud Messaging, Manage API in Google Cloud Console, Enable); `SENDER_ID_MISMATCH` means
`google-services.json` and the key come from different Firebase projects.

## What needs Ryan

- A go-ahead for each step, and step 9 (the gate) on its own.
- **The appeal email address** (step 5.2), before the gate goes on (step 9).
- **Firebase** (step 8): the project, `google-services.json` sent over, and the `FCM_SERVICE_ACCOUNT` secret
  pasted by him in the dashboard.
- His own test accounts for the smoke test (step 7); optionally a second owner account (step 5.1).
- **The calls relay: not with Release B.** Release B's Privacy Policy and Terms say calls go straight between
  the two phones and name no relay. So `turn-credentials` is deployed in step 4 but stays off (it answers
  `{iceServers: []}` and calls connect exactly as before) until all three of these are true: the B+1 builds
  are out, getvoltrix.app/privacy shows the B+1 Privacy Policy, and a Terms version that no longer says calls
  always connect directly between the two phones is live (the B+1 release notes have this step). Only then: a
  TURN key in Cloudflare (Realtime, TURN Server), its key ID and API token pasted by him as the secrets
  `TURN_KEY_ID` and `TURN_KEY_API_TOKEN` in the same Secrets page. US$0.05 per GB, only for calls that can't
  connect directly.

## Checked locally before this was written

Fresh replicas built from every migration on `release-b` in order (Supabase stand-ins, no live service):

- Round 4: its scenarios, extra checks, real concurrency and the sender test (33 of 33) on the whole chain
  match the recorded outputs but for one random id, timings and a database name.
- Owner centre: its scenarios through the owner centre and on the whole chain (the same 358 lines; against
  the recording only a date that counts from today), Terms side by side, the gate on real PostgREST 12.2.3,
  two sessions at once, speed, the checksum guard, the Edge Function on both chains (all passed), the
  deploy steps and roll-back lines above, and rounds 2 and 3's own scenarios unchanged (round 3 but for a
  timestamp and which of two packs sold in the same moment comes first).
- Release A: its scenarios on the whole chain match their recordings but for one random id, run times and
  the owner centre's three extra triggers on `auth.users`.
- Ghost mode and the week: rolled-back scenarios trying to find a ghost trainer every way the client app can,
  blocks, owner-hidden, suspended and lapsed trainers, the week's contents, time zones across the end of
  summer time, the 4-week limit, the switches and the roll-back lines; the guard (one transaction and
  statement by statement); timing (a week in about 3 to 4 ms with 2,400 sessions).
