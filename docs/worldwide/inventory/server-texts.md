# Server-side texts (`supabase/`)

Inventory of every human-readable text the server makes, for the Release C decision "Server texts (push
notifications, emails, calendar feed, database error sentences) rendered in each person's language: the server keeps a
catalogue; database errors carry a stable code and hint the apps map to their own text" (docs/worldwide/DECISIONS.md,
"Engineering choices from the first build"). Source: branch `worldwide`, commit a372cae. Written 2 December 2026. The
apps' own texts are in `docs/worldwide/inventory/coach-texts.md` and `docs/worldwide/inventory/client-texts.md`.

All paths below are from the repository root. Migration files are named in full where a section starts; inside a
section a bare line number belongs to the file named at the top of that section or table.

## How this was made

- **Migrations.** All 40 files in `supabase/migrations` (17,395 lines) were parsed by a script: every
  `create [or replace] function` body, every `raise` statement and every string literal, with its line and the function
  around it. A function's live body is its last definition. No function name has two argument lists and no migration
  drops a function, so "last definition by name" is exact. The script found 310 `raise exception` statements: 290 in
  live bodies, 13 in bodies a later migration replaced, 7 in `do` blocks that check the migration itself (section 1.5).
  It also found one `raise sqlstate 'PGRST'` (`supabase/migrations/20261015090000_owner_centre.sql:761`, section 2).
  The 5,116 literals outside `raise` statements were filtered to the 529 that contain words and read one by one
  (sections 3 to 8).
- **Edge Functions.** Every file in `supabase/functions` was read in full: `calendar-feed/index.ts`, `feed.ts`;
  `clean-expired-stories/index.ts`; `owner-actions/index.ts`, `handler.ts`; `send-email/index.ts`, `handler.ts` (and
  `handler.test.ts` for what it asserts); `send-push/index.ts`, `send.ts`, `apns.ts` (and `apns.test.ts`);
  `turn-credentials/index.ts`, `handler.ts` (and `handler.test.ts`).
- **Dashboard templates.** `supabase/EMAIL-CODES.md` read in full (section 10.2).
- **Apps.** `apps/coach/src/lib/errors.ts` and `apps/client/src/lib/errors.ts` read in full. Then both apps' `src` were
  searched for every raised sentence (first 40 characters, straight and curly apostrophe), for `.hint`, `.details`,
  `.code ===`, `VT001`, the `voltrix_` markers, and for regular expressions run on error messages. Callers of each
  raising function were found by searching for its name in quotes; triggers were traced to the table writes that fire
  them.
- **Counting.** A "string" is one text as the server holds it, with `%`, `{name}` or `${...}` standing for a value. A
  "sentence" is a string cut at `.`, `?` or `!` followed by a space; a string with no full stop counts as one. Identical
  strings in two places count once.
- **Not in scope:** Supabase Auth's (GoTrue's) own English, except where `lib/errors.ts` maps it (section 1.1);
  `site/`, `store/`, `scripts/legal`; texts the apps write into the database (see the two app inventories).

## Summary

| # | Family | Made in | Shown | Language known when it is made? | Strings | Sentences |
|---|---|---|---|---|---|---|
| 1 | Database refusals people can meet | `raise exception` in 66 live functions (201 statements) | Through `plainError` and friends, as they come (1.1) | The person is signed in (`auth.uid()`), but no language is stored anywhere (see below) | 146 | 172 |
| 1 | Database refusals only the owner meets | `raise exception` in 37 functions (87 statements) | Owner centre (stays English, decision 19) | As above | 71 | 75 |
| 1 | Refusals for the push sender | `push_claim`, `push_done` (2 statements) | Never (service role) | n/a | 1 | 1 |
| 2 | Request gate | `public.check_request`, `private.refuse` | Old builds show the sentence; new builds read the marker | Person known; no language | 4 | 6 |
| 3 | Phone notifications | `public.push_render` (round 4) | The phone's tray, drawn by Android and iOS from the server's words | Person and phone known at claim time; the phone row has a time zone, no language | 25 titles, 41 bodies, 3 stand-in names, 3 date shapes | 73 |
| 4 | Messages from Voltrix (owner notices) | `private.send_notice` callers (owner centre), `private.end_due_free_access`, `private.tidy_owner_records` | Home and the messages list in both apps | Person known when written and when read; stored already rendered in English | 17 titles, 14 body texts, 6 inserted nouns, 2 date shapes | 39 |
| 5 | Owner-written text | Announcements, maintenance message, suspension reason, removal reasons, warnings | Banners, hold screens, notices | Written once by the owner, in English | free text | n/a |
| 6 | Words inside answers and stored rows | `my_chats`, `call_payload`, `my_nutrition_plans`, `my_check_ins`, `series_clashes`, `ask_trainer` (news payload), `messages_check_shared_reel` (message body) | Chat list, call screen, nutrition, check-ins, clash list, news, chat | Caller known; one word (`🎬 Reel`) is stored in the row for both people | 6 | 6 |
| 7 | Health questions | `public.health_questions` | Health form in the client app; the trainer's copy | Caller known | 8 | 8 |
| 8 | Built-in exercises and Voltrix templates | Seed rows (`20261007170000`, `20261010120000`) | Exercise library, template pages, and every copy made from them | Rows are shared by everyone; copies are made in English | 132: 50 exercise names, 35 template and workout names, 12 summaries, 17 notes, 18 rep texts | 138 |
| 9 | Calendar feed | `public.calendar_feed`, `calendar-feed/feed.ts` | The person's calendar app | Token owner known; no language | 4 phrases, 2 names, 3 HTTP texts | 9 |
| 10 | Emails | `send-email/handler.ts` (built, off) and the dashboard templates in `supabase/EMAIL-CODES.md` (live) | Inbox | The hook gets the user record; the dashboard templates are one per project | 40 (hook), 25 (dashboard) | 41, 26 |
| 11 | Edge Function replies | `send-email`, `owner-actions`, `send-push`, `calendar-feed`, `clean-expired-stories`, `turn-credentials` | Owner centre (owner-actions) or nobody | Caller known (owner-actions) | 20, plus codes | 22 |

People-facing total, outside the owner centre, owner-written text and the dashboard templates (which the hook
replaces): 451 strings (146 + 4 + 69 + 37 + 6 + 8 + 132 + 9 + 40). Families 1, 3, 4 and 10 are the ones DECISIONS.md
names; family 8 is the largest and is content rather than interface text.

## What the server knows about a person's language today

Nothing stores a language, a locale or a region format. Each place a text could be chosen from:

- `public.profiles` (the row every person has): `id`, `role`, `full_name`, `business_name`, `created_at`, `updated_at`
  (`supabase/migrations/20261007160000_trainers_and_clients.sql:4-11`); `trial_ends_at`, `subscription_status`,
  `subscription_expires_at` (`20261007180000_trainer_subscription.sql:5-8`); `is_admin`, `free_access`
  (`20261007190000_owner_admin_and_free_access.sql:5-6`); `preferences` jsonb, "theme, colour, units, reminder time"
  (`20261008080000_profile_preferences.sql:1-3`); `avatar_url`, `specialties`, `bio`, `city`, `years_experience`
  (`20261008100000_trainer_profiles.sql:4-9`); `latitude`, `longitude` (`20261008160000_trainer_locations.sql:5-6`);
  `country` default `'ZA'`, `currency` default `'ZAR'`, `session_price_cents` (`20261010120000_round2.sql:40-44`);
  `time_zone` default `'Africa/Johannesburg'`, `accepting_clients`, `charge_no_shows`
  (`20261011120000_round3.sql:44-47`); `terms_version`, `terms_accepted_at` (`20261011130000_terms.sql:34-36`); `ghost`,
  `show_week` (`20261016090000_ghost_and_week.sql:47-48`). `country` is a trainer's pricing country (`ZA` has eleven
  official languages), not a language.
- `public.push_devices` (one row per app per phone): `app`, `platform`, `token`, `time_zone`, `session_id`
  (`20261012090000_round4_notifications.sql:42-57`). The phone's time zone is sent by `register_push_device`
  (`:1071-1072`, from `lib/push.ts:188` in both apps); a language could travel the same way.
- `private.account_devices`: `app`, `platform`, `model`, `os_version`, `build`, `app_version`
  (`20261015090000_owner_centre.sql:621-637`). No language.
- `public.notification_settings`: switches and quiet hours only (`20261012090000_round4_notifications.sql:70-89`).
- Sign-up metadata: `full_name`, `role` (client app), `terms`, `device` (`apps/coach/src/app/(auth)/sign-up.tsx:77`,
  `apps/client/src/app/(auth)/sign-up.tsx:77`). This is the only per-person data that exists before the profile row,
  and the only data the Send Email Hook gets besides the address (section 10).
- Request headers: every app request carries `X-Client-Info: voltrix-coach/android/23 ...`
  (`apps/coach/src/lib/supabase.ts:107`, built by `apps/coach/src/lib/device.ts:65-68`), and the database already reads
  it (`20261015090000_owner_centre.sql:820-822`). No language is in it.

So at every moment in the table above the person (or the phone, or the calendar token) is known, and a language column
on `profiles` (and on `push_devices`, for a phone set to another language than the account) would be enough to choose a
text. The exceptions: a sign-up refused before the profile exists (only the metadata is there), the dashboard email
templates (one text per project), and the shared seed rows (sections 7 and 8).

## 1. Database refusals (`raise exception`)

### 1.1 How a refusal reaches the screen

- supabase-js hands the app PostgREST's `{code, message, details, hint}`. `plainError`
  (`apps/coach/src/lib/errors.ts:89-116`, `apps/client/src/lib/errors.ts:77-104`) shows `message` as it comes when the
  code is `P0001`, `P0002`, `22023` or `42501` and the words match neither its "technical" pattern (`:55-57` in both)
  nor its gateway pattern (`:58-60`), after turning straight apostrophes into `’` (coach `:111`, client `:99` through
  `curly`, `:72-75`). Every one of the 290 live refusals uses one of those four codes or `VT001`; none of their words
  matches the technical or gateway pattern (checked by script), so all of them can reach a screen word for word.
- In a coach store build, four of those sentences are swapped by exact English match for plainer words
  (`apps/coach/src/lib/errors.ts:62-77`).
- Other paths that show the database's words: client `saveError` (`apps/client/src/lib/errors.ts:113-126`, codes
  22023 and 42501); coach `replyErrorMessage` (`apps/coach/src/lib/progress.ts:220-232`, the same codes, apostrophes
  left straight); coach `addFailure` (`apps/coach/src/lib/save-error.ts:52-59`), which keeps the sentence for 42501 only
  while the trainer still has access; the owner centre's `call` (`apps/coach/src/lib/owner.ts:25-33`, both apps).
- Supabase Auth's own English is matched by pattern and replaced with the app's words (`lib/errors.ts:12-37` in both
  apps). One of those patterns, "database error saving new user" (`:36`), is what Auth answers when the sign-up trigger
  `owner_check_new_user` refuses; it maps to `CANT_MAKE_ACCOUNT` (`:10`), the same sentence the trigger raises.
- Database codes without a sentence of their own get the app's words: `CODES` (`lib/errors.ts:41-53` in both apps).

### 1.2 Codes, hints and details today

- Codes: 188 statements use `22023`, 82 use `42501`, 16 `P0002`, 3 `P0001`, 1 `VT001`. A code says what kind of
  refusal it is, not which sentence, so the apps cannot pick their own text from it.
- Only six statements carry anything else, and three of those reach an app: hint `busy` (`20261011120000_round3.sql:1993`, read by
  `apps/coach/src/lib/requests.ts:169`); hint `mfa` (`20261015090000_owner_centre.sql:386`, read by
  `apps/coach/src/lib/owner.ts:29-30` and `components/owner/parts.tsx:61`, both apps); code `VT001`
  (`20261011130000_terms.sql:271`, read by `lib/terms.tsx:80`, `:166`, both apps); detail `v_hit`, `email`, `phone`
  on the three `auth.users` triggers (`20261015090000_owner_centre.sql:915`, `:945`, `:951`), which Auth does not pass
  on.
- App code that reads the English itself, and so changes behaviour if the sentence is translated or reworded:
  - coach `components/request-sheet.tsx:22-28` (five sentences, used at `:59`, `:69`, `:117`) and
    `components/person-sheet.tsx:22-28` (five sentences, used at `:74`): turn the buttons off when the request is
    settled;
  - coach `components/invite-sheet.tsx:32`, `:123`: "This client is already connected to you.";
  - coach `app/(app)/sessions/[id].tsx:92`, `:384`: `startsWith` "Pick a day in the same week to move every session
    to.";
  - client `lib/booking.ts:219-223`: three regular expressions sort ten `book_slot` and `self_booker` sentences into
    "times", "limit" and "info";
  - `components/share-sheet.tsx:73` (`/can.t be shared/`) and `app/(app)/call.tsx:573` (`/yourself/`), both apps;
  - coach `lib/errors.ts:67-72` (store build swap) and `lib/notices.tsx:61-66` in both apps (section 4);
  - owner centre: `lib/owner.ts:10` with `components/owner/parts.tsx:62` ("Only the Voltrix owner can do that."),
    `components/owner/reports.tsx:60`, `:348` ("Someone already decided this one."), both apps.
- Values inside sentences: six statements put a value into the sentence with `%` (marked "value inside" below). Two
  put a count before "sessions" with no plural choice (`20261011120000_round3.sql:566`, `:1875`); two put the trainer's
  first name, business name or the stand-in "your trainer" into the sentence (`:2083`, `:2086`, stand-in at `:2076`);
  one puts the trainer's first name or business name (`:2402`, from `:2399-2400`; when both are empty PL/pgSQL prints
  `<NULL>`); one puts the call action name (`20261016220000_hang_up_ends_answered_call.sql:60`).
- "Developer wording" below marks 15 terse sentences (58 statements, 42 of them "Not signed in") that guard against
  calls the app's screens never make. They still reach a screen through `plainError` if they happen.

### 1.3 Refusals people can meet

Per function: where it is defined, how the apps reach it, then each statement. "matched" means app code compares the
English (1.2).

#### `supabase/migrations/20261007193000_delete_my_account.sql`

`public.delete_my_account` (defined at line 5), RPC from coach `components/delete-account.tsx:36`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 15 | 42501 | Not signed in | developer wording |


#### `supabase/migrations/20261008140000_rename_to_voltrix.sql`

`public.delete_my_client_account` (defined at line 54), RPC from client `components/delete-account.tsx:44`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 62 | 42501 | Not signed in | developer wording |
| 65 | 42501 | This is a Voltrix Coach account. Delete it in Voltrix Coach. |  |


#### `supabase/migrations/20261008150000_chat_and_calls.sql`

`public.mark_chat_read` (defined at line 243), RPC from coach `lib/chat.ts:136`, client `lib/chat.ts:136`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 255 | 42501 | You are not in this chat | developer wording |

`public.start_call` (defined at line 406), RPC from coach `lib/calls.ts:125`, client `lib/calls.ts:125`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 420 | 42501 | Not signed in | developer wording |
| 426 | 42501 | You can only call people you chat with | developer wording |
| 429 | 22023 | You can't call yourself | matched by `/yourself/`: `app/(app)/call.tsx:573` (both apps), which shows its own sentence |


#### `supabase/migrations/20261008190000_comments_shares_story_likes.sql`

`public.messages_check_shared_reel` (defined at line 350), trigger before insert on `public.messages`: sharing a reel, `lib/social.ts:125` (both apps).

| Line | Code | Sentence | Note |
|---|---|---|---|
| 362 | 22023 | A reel can only be sent as a text message | developer wording |
| 374 | 42501 | This reel can't be shared | matched by `/can.t be shared/`: `components/share-sheet.tsx:73` (both apps), which shows its own sentence |


#### `supabase/migrations/20261008210000_plans_videos_online.sql`

`public.workout_exercises_check_video` (defined at line 50), trigger on `public.workout_exercises` (video_path, workout_id): coach `app/(app)/workouts/[id].tsx:139`, `:146`, `app/(app)/exercises/index.tsx:80`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 60 | 42501 | Videos must be in the trainer's own folder | developer wording |


#### `supabase/migrations/20261009173917_client_accepts_trainer.sql`

`public.claim_my_invites` (defined at line 166), no caller in either app or in SQL.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 174 | 42501 | Not signed in | developer wording |

`public.accept_trainer_invite` (defined at line 229), RPC from client `lib/trainers.ts:164`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 242 | 42501 | Not signed in | developer wording |
| 258 | 22023 | This invite is no longer available. |  |

`public.decline_trainer_invite` (defined at line 278), RPC from client `lib/trainers.ts:171`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 291 | 42501 | Not signed in | developer wording |

`public.leave_trainer` (defined at line 327), RPC from client `lib/trainers.ts:178`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 340 | 42501 | Not signed in | developer wording |

`public.invite_client_again` (defined at line 452), RPC from coach `lib/clients.ts:80`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 460 | 42501 | Not signed in | developer wording |


#### `supabase/migrations/20261009220000_training_progress_habits.sql`

`public.finish_workout` (defined at line 670), RPC from client `lib/workout-log.ts:281`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 692 | 42501 | Not signed in | developer wording |
| 698 | 22023 | Send the workout to save. | developer wording |
| 702 | 22023 | The workout needs an id. | developer wording |
| 707 | 42501 | This workout can't be saved. |  |
| 717 | 22023 | The workout needs a name. |  |
| 732 | 22023 | Workouts can be saved up to a week after they were done. |  |
| 735 | 22023 | The workout's start time doesn't look right. |  |
| 738 | 22023 | Tick off at least one set to save the workout. | the same words in client `lib/active-workout.ts:437` |
| 742 | 22023 | That's more sets than one workout can save. |  |
| 746 | 22023 | That's a lot of workouts for one day. Try again tomorrow. |  |

`public.log_habit` (defined at line 929), RPC from client `lib/habits.ts:73`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 939 | 42501 | Not signed in | developer wording |
| 942 | 22023 | That habit can't be saved. |  |
| 945 | 22023 | Habits can be logged for the last month only. |  |

`public.reply_to_check_in` (defined at line 1165), RPC from coach `lib/progress.ts:426`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1178 | 42501 | Not signed in | developer wording |
| 1182 | 42501 | This check-in is no longer available. |  |
| 1185 | 22023 | Write a reply of up to 2000 characters. |  |


#### `supabase/migrations/20261010120000_round2.sql`

`public.fill_session_prices` (defined at line 128), RPC from coach `lib/earnings.ts:86`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 137 | 42501 | Not signed in | developer wording |
| 140 | 22023 | Pick up to a year of sessions. |  |

`public.invite_code` (defined at line 234), RPC from coach `components/invite-sheet.tsx:114`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 247 | 42501 | Not signed in | developer wording |
| 253 | 22023 | This client can't be invited. |  |
| 256 | 22023 | This client is already connected to you. | matched: coach `components/invite-sheet.tsx:32`, `:123` |
| 261 | 22023 | The person who joined as this client deleted their Voltrix account. Add them again as a new client. |  |

`public.invite_shared` (defined at line 290), RPC from coach `components/invite-sheet.tsx:155`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 301 | 42501 | Not signed in | developer wording |

`public.invite_code_client` (defined at line 330), helper, called by `invite_by_code` and `accept_invite_code` (`20261010120000_round2.sql:397`, `:439`): client `components/invite-code-sheet.tsx:104`, `components/invite-card.tsx:129`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 344 | 42501 | Not signed in | developer wording |
| 347 | 22023 | Confirm your email first, then enter the code. |  |
| 359 | 22023 | Too many tries. Wait an hour, then try again. |  |

`public.coach_adding` (defined at line 807), helper, called first by `copy_workout`, `assign_workout`, `assign_program`, `save_assignment_as_program`, `copy_program`, `use_voltrix_template` (`20261010120000_round2.sql:866`, `:894`, `:946`, `:1039`, `:1091`, `:1141`), `book_series`, `sell_pack` (`20261011120000_round3.sql:745`, `:1061`).

| Line | Code | Sentence | Note |
|---|---|---|---|
| 815 | 42501 | Not signed in | developer wording |
| 818 | 42501 | Your Voltrix Coach plan isn't active. | swapped by exact match in a store build: coach `lib/errors.ts:68` |

`public.copy_workout` (defined at line 859), RPC from coach `lib/programs.ts:79`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 869 | 22023 | That workout is no longer available. |  |
| 872 | 22023 | That program is no longer available. |  |
| 875 | 22023 | That workout is too long to copy. |  |

`public.assign_workout` (defined at line 887), RPC from coach `lib/programs.ts:60`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 902 | 22023 | That workout is no longer available. |  |
| 905 | 22023 | This client can't get a plan now. |  |
| 908 | 22023 | Pick days from Monday to Sunday. |  |
| 911 | 22023 | That workout is too long to copy. |  |

`public.assign_program` (defined at line 939), RPC from coach `lib/programs.ts:50`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 960 | 22023 | That program is no longer available. |  |
| 963 | 22023 | This client can't get a plan now. |  |
| 966 | 22023 | Start a program on a Monday. |  |
| 970 | 22023 | Pick a Monday from this week to a year ahead. |  |
| 973 | 22023 | Add a workout to the program's weeks first. |  |
| 979 | 22023 | That program is too big to give to a client. Split it into two programs. |  |

`public.save_assignment_as_program` (defined at line 1032), RPC from coach `lib/programs.ts:70`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1047 | 22023 | That program is no longer on this client's plan. |  |
| 1050 | 22023 | You have 200 programs. Remove some you no longer use first. |  |
| 1055 | 22023 | That program is too big to copy. |  |

`public.copy_program` (defined at line 1084), RPC from coach `lib/programs.ts:74`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1099 | 22023 | That program is no longer available. |  |
| 1102 | 22023 | You have 200 programs. Remove some you no longer use first. |  |
| 1107 | 22023 | That program is too big to copy. |  |

`public.use_voltrix_template` (defined at line 1134), RPC from coach `lib/templates.ts:68`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1151 | 22023 | That template is no longer available. |  |
| 1155 | 22023 | You have 200 programs. Remove some you no longer use first. |  |
| 1162 | 22023 | That program is no longer available. |  |

`public.plan_completions_on_plan_day` (defined at line 1348), trigger before insert on `public.plan_completions`: client `lib/plan.ts:271`; also `finish_workout` (`20261009220000_training_progress_habits.sql:767`).

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1358 | 22023 | This workout isn't on your plan that day. |  |


#### `supabase/migrations/20261011120000_round3.sql`

`public.profiles_check_time_zone` (defined at line 52), trigger on `public.profiles` (time_zone): coach `app/(app)/settings/booking.tsx:204`, which shows its own sentence for 22023 (`:208-211`).

| Line | Code | Sentence | Note |
|---|---|---|---|
| 59 | 22023 | That time zone isn't known. Pick one from the list. | coach `app/(app)/settings/booking.tsx:208-211` shows its own copy instead |

`public.sessions_before_write` (defined at line 391), trigger on `public.sessions`: coach `app/(app)/sessions/new.tsx:60`, `app/(app)/sessions/[id].tsx:227`, `:314`, `:341`, `:940`, `components/to-mark-sheet.tsx:60`, `app/(app)/clients/[id]/money.tsx:174`; and the booking functions that insert sessions.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 461 | 22023 | That pack is for another client. |  |
| 464 | 22023 | That pack ends before this session. |  |
| 468 | 22023 | That pack has no sessions left. |  |
| 475 | 22023 | This session is paid for with its pack. Mark the pack as paid instead. |  |
| 477 | 22023 | This session is marked paid. Mark it unpaid before putting it on a pack. |  |
| 482 | 22023 | Pick the day it was paid. |  |
| 518 | 22023 | A session can be marked done or as a no-show once it has started. |  |

`public.session_packs_before_write` (defined at line 535), trigger on `public.session_packs`: coach `lib/packs.ts:74`; `sell_pack`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 566 | 22023 | This pack has % sessions booked or done. Pick % or more. | value inside, twice; plural not chosen; coach `components/pack-sheet.tsx:183` has the first sentence |
| 576 | 22023 | Sessions on this pack run past that day. Pick a later day. |  |
| 581 | 22023 | Pick the day it was paid. |  |

`public.book_series` (defined at line 727), RPC from coach `lib/repeats.ts:40`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 760 | 22023 | This client can't be booked now. |  |
| 763 | 22023 | Give this time a name, like "Group class". |  |
| 766 | 22023 | Pick a start time and a length from 5 minutes to 10 hours. |  |
| 769 | 22023 | Start a repeat booking at a time still to come. |  |
| 772 | 22023 | Enter a price up to 100 000. |  |
| 777 | 22023 | Pick a first day within the next year. |  |
| 780 | 22023 | Pick a last day after the first and within a year of it. |  |
| 783 | 22023 | Skip up to 53 weeks. |  |
| 788 | 22023 | You have 100 repeat bookings. Stop some you no longer use first. |  |

`public.change_series` (defined at line 812), RPC from coach `lib/repeats.ts:86`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 834 | 42501 | Not signed in | developer wording |
| 838 | 22023 | This session doesn't repeat. |  |
| 841 | 22023 | Pick a start time and a length from 5 minutes to 10 hours. |  |
| 844 | 22023 | Pick a time still to come. |  |
| 851 | 22023 | Pick a day in the same week to move every session to. | matched (startsWith): coach `app/(app)/sessions/[id].tsx:92`, `:384` |

`public.set_series_end` (defined at line 885), RPC from coach `lib/repeats.ts:99`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 897 | 42501 | Not signed in | developer wording |
| 902 | 22023 | That repeat booking is no longer available. |  |
| 905 | 22023 | Pick a last day within a year of the first. |  |

`public.extend_series` (defined at line 934), RPC from coach `lib/repeats.ts:148`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 946 | 42501 | Not signed in | developer wording |

`public.sell_pack` (defined at line 1044), RPC from coach `lib/packs.ts:55`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1074 | 22023 | This client can't get a pack now. |  |
| 1077 | 22023 | A pack holds 1 to 200 sessions. |  |
| 1080 | 22023 | Enter the price of the whole pack, up to 1 000 000. |  |
| 1083 | 22023 | Enter a pack price up to 100 000 a session. |  |
| 1086 | 22023 | Pick an end date from today, within 3 years. |  |
| 1089 | 22023 | Pick how it was paid. | the same words in coach `components/pack-sheet.tsx:124`, `components/sell-pack-sheet.tsx:170` |

`public.set_paid` (defined at line 1135), RPC from coach `lib/paid.ts:59`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1147 | 42501 | Not signed in | developer wording |
| 1150 | 22023 | Pick how it was paid. | the same words in coach `components/pack-sheet.tsx:124`, `components/sell-pack-sheet.tsx:170` |
| 1153 | 22023 | Mark up to 500 at a time. |  |

`public.self_booker` (defined at line 1636), helper, called by `book_slot` (`20261011120000_round3.sql:1839`) and `open_slots` (`:1790`, which swallows 22023).

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1648 | 42501 | Not signed in | developer wording |
| 1655 | 22023 | You can book with your own trainer only. | matched by regex: client `lib/booking.ts:222`; the same words in client `app/(app)/book.tsx:288` |
| 1658 | 22023 | Your trainer has paused your sessions. Message them to book. | matched by regex: client `lib/booking.ts:222` |
| 1662 | 22023 | Your trainer doesn't take bookings in the app. Message them to book. | matched by regex: client `lib/booking.ts:222` |
| 1665 | 22023 | Your trainer can't take bookings in the app right now. Message them to book. | matched by regex: client `lib/booking.ts:222` |

`public.booking_info` (defined at line 1723), RPC from client `lib/booking.ts:86`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1738 | 42501 | Not signed in | developer wording |

`public.book_slot` (defined at line 1831), RPC from client `lib/booking.ts:176`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1851 | 22023 | Pick one of the session lengths your trainer offers. |  |
| 1854 | 22023 | Pick a time. |  |
| 1858 | 22023 | That time is too soon to book. Pick a later time. | matched by regex: client `lib/booking.ts:220` |
| 1861 | 22023 | That day is too far ahead to book. Pick an earlier day. | matched by regex: client `lib/booking.ts:220` |
| 1864 | 22023 | That time isn't open for booking. Pick another time. | matched by regex: client `lib/booking.ts:220` |
| 1867 | 22023 | That time was just taken. Pick another time. | matched by regex: client `lib/booking.ts:220` |
| 1875 | 22023 | You have % sessions booked already. Book more after the next one. | value inside; plural not chosen; matched by regex: client `lib/booking.ts:221` |
| 1884 | 22023 | You've booked a lot today. Try again tomorrow. | matched by regex: client `lib/booking.ts:221` |

`public.answer_booking` (defined at line 1952), RPC from coach `lib/requests.ts:148`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1966 | 42501 | Not signed in | developer wording |
| 1970 | 22023 | This request is no longer available. | matched: coach `components/request-sheet.tsx:22-28`, `components/person-sheet.tsx:22-28` |
| 1977 | 22023 | The client withdrew this request. | matched word for word: coach `components/request-sheet.tsx:22-28` |
| 1979 | 22023 | You've answered this request already. | matched: coach `components/request-sheet.tsx:22-28`, `components/person-sheet.tsx:22-28` |
| 1984 | 22023 | This request has expired: its time has passed. | matched: coach `components/request-sheet.tsx:22-28` |
| 1987 | 22023 | This client is archived. Restore them first. | matched: coach `components/request-sheet.tsx:22-28` |
| 1993 | 22023, hint busy | You have something else at that time now. | hint `busy`, read by coach `lib/requests.ts:169`; coach `components/request-sheet.tsx:163` has the same sentence |

`public.withdraw_booking` (defined at line 2016), RPC from client `lib/booking.ts:196`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 2027 | 42501 | Not signed in | developer wording |

`public.cancel_my_session` (defined at line 2048), RPC from client `lib/sessions.ts:64`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 2062 | 42501 | Not signed in | developer wording |
| 2070 | 22023 | This session is no longer available. |  |
| 2079 | 22023 | This session has been marked already. |  |
| 2083 | 22023 | Message % to cancel. | value inside: trainer's first name, business name or "your trainer" (`20261011120000_round3.sql:2076`) |
| 2086 | 22023 | It's too late to cancel in the app. Message % instead. | value inside, as above |

`public.ask_trainer` (defined at line 2364), RPC from client `lib/trainers.ts:229`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 2378 | 42501 | Not signed in | developer wording |
| 2389 | 22023 | Confirm your email first, then send your request. | one of eight in the `case` of the `raise` at 2388, chosen by `training_request_check` |
| 2390 | 22023 | This is your own profile. | one of eight in the `case` of the `raise` at 2388, chosen by `training_request_check` |
| 2391 | 22023 | This trainer isn't taking requests on Voltrix. | one of eight in the `case` of the `raise` at 2388, chosen by `training_request_check` |
| 2392 | 22023 | This trainer isn't taking new clients right now. | the same words in client `app/(app)/trainers/[id].tsx:215`; one of eight in the `case` of the `raise` at 2388, chosen by `training_request_check` |
| 2393 | 22023 | You already have a trainer. To change, leave your trainer in Settings first. | one of eight in the `case` of the `raise` at 2388, chosen by `training_request_check` |
| 2394 | 22023 | You've asked a trainer already. Wait for an answer, or withdraw that request first. | one of eight in the `case` of the `raise` at 2388, chosen by `training_request_check` |
| 2395 | 22023 | This trainer said no to your last request. You can ask again 30 days after their answer. | one of eight in the `case` of the `raise` at 2388, chosen by `training_request_check` |
| 2396 | 22023 | You've sent 3 requests today. Try again tomorrow. | the same words in client `app/(app)/trainers/[id].tsx:535`; one of eight in the `case` of the `raise` at 2388, chosen by `training_request_check` |
| 2402 | 22023 | Agree to what % will see first. | value inside: trainer's first name or business name (`20261011120000_round3.sql:2399-2400`) |

`public.withdraw_request` (defined at line 2420), RPC from client `lib/trainers.ts:241`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 2431 | 42501 | Not signed in | developer wording |

`public.answer_request` (defined at line 2529), RPC from coach `lib/requests.ts:159`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 2544 | 42501 | Not signed in | developer wording |
| 2548 | 22023 | This request is no longer available. | matched: coach `components/request-sheet.tsx:22-28`, `components/person-sheet.tsx:22-28` |
| 2555 | 22023 | This request was withdrawn. | matched: coach `components/person-sheet.tsx:22-28` |
| 2557 | 22023 | You've answered this request already. | matched: coach `components/request-sheet.tsx:22-28`, `components/person-sheet.tsx:22-28` |
| 2559 | 22023 | This request is no longer available. | matched: coach `components/request-sheet.tsx:22-28`, `components/person-sheet.tsx:22-28` |
| 2566 | 22023 | This person has joined another trainer. | matched: coach `components/person-sheet.tsx:22-28` |
| 2572 | 22023 | This person's Voltrix account is no longer available. | matched: coach `components/person-sheet.tsx:22-28` |

`public.save_health_form` (defined at line 2839), RPC from client `lib/my-health.ts:37`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 2856 | 42501 | Not signed in | developer wording |
| 2859 | 22023 | Answer every question with yes or no. |  |
| 2862 | 22023 | Type your full name to sign. |  |

`public.calendar_link` (defined at line 2983), RPC from coach `components/calendar-link-page.tsx:45`, coach `components/calendar-link-page.tsx:73`, coach `app/(app)/settings/index.tsx:57`, client `components/calendar-link-page.tsx:45`, client `components/calendar-link-page.tsx:73`, client `app/(app)/settings/index.tsx:59`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 2995 | 42501 | Not signed in | developer wording |

`public.reset_calendar_link` (defined at line 3011), RPC from coach `components/calendar-link-page.tsx:75`, client `components/calendar-link-page.tsx:75`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 3023 | 42501 | Not signed in | developer wording |

`public.calendar_link_off` (defined at line 3036), RPC from coach `components/calendar-link-page.tsx:76`, client `components/calendar-link-page.tsx:76`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 3046 | 42501 | Not signed in | developer wording |


#### `supabase/migrations/20261011130000_terms.sql`

`public.accept_terms` (defined at line 251), RPC from coach `lib/terms.tsx:163`, client `lib/terms.tsx:163`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 262 | 42501 | Not signed in | developer wording |
| 265 | P0002 | Your account isn't ready yet. Try again in a moment. | code P0002 |
| 271 | VT001 | That version of the Terms isn't published yet. | code `VT001`, read by `lib/terms.tsx:80`, `:166` (both apps) |
| 274 | 22023 | Tick all three boxes to accept the Terms. |  |


#### `supabase/migrations/20261011140000_test_fixes.sql`

`public.start_my_trial` (defined at line 21), RPC from coach `lib/access.ts:71`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 33 | 42501 | Not signed in | developer wording |
| 37 | 42501 | Only a Voltrix Coach account has a free trial. | swapped by exact match in a store build: coach `lib/errors.ts:71` |
| 40 | 22023 | Name your business first. |  |
| 49 | 22023 | Your plan has ended. Subscribe again to carry on. | swapped by exact match in a store build: coach `lib/errors.ts:69` |


#### `supabase/migrations/20261012090000_round4_notifications.sql`

`public.register_push_device` (defined at line 1071), RPC from coach `lib/push.ts:188`, client `lib/push.ts:188`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1086 | 42501 | Not signed in | developer wording |
| 1089 | 22023 | Unknown app. | developer wording |
| 1092 | 22023 | Unknown phone type. | developer wording |
| 1095 | 22023 | This phone’s notification address isn’t valid. |  |
| 1099 | 42501 | Voltrix Coach notifications are for trainers. |  |

`public.forget_push_device` (defined at line 1142), RPC from coach `lib/push.ts:252`, client `lib/push.ts:252`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1152 | 42501 | Not signed in | developer wording |

`public.my_notification_settings` (defined at line 1186), RPC from coach `lib/push-choices.ts:9`, client `lib/push-choices.ts:9`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1198 | 42501 | Not signed in | developer wording |
| 1201 | 22023 | Unknown app. | developer wording |

`public.save_notification_settings` (defined at line 1223), RPC from coach `lib/push-choices.ts:16`, client `lib/push-choices.ts:16`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1237 | 42501 | Not signed in | developer wording |
| 1240 | 22023 | Unknown app. | developer wording |
| 1243 | 22023 | Nothing to save. |  |
| 1248 | 22023 | Choose on or off. |  |
| 1253 | 22023 | Pick a time on the quarter hour. |  |
| 1256 | 22023 | Unknown setting. | developer wording |
| 1264 | 22023 | Quiet hours need to start and end at different times. |  |
| 1291 | 22023 | Quiet hours need to start and end at different times. |  |


#### `supabase/migrations/20261015090000_owner_centre.sql`

`public.owner_check_new_user` (defined at line 887), trigger before insert on `auth.users`: sign-up, `app/(auth)/sign-up.tsx:71` (both apps). GoTrue answers with its own words for a failed trigger; `lib/errors.ts:36` maps "database error saving new user" to the same sentence.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 915 | P0001, detail `v_hit` | Voltrix can't make an account with these details. | `lib/errors.ts:10` has the same sentence (CANT_MAKE_ACCOUNT) |

`public.owner_check_user_change` (defined at line 928), trigger on `auth.users` (email, phone): changing email, `components/change-email.tsx:91` (both apps); the reply is GoTrue's, read by `changeProblem` (`components/change-email.tsx:225-233`).

| Line | Code | Sentence | Note |
|---|---|---|---|
| 945 | P0001, detail email | That email address can't be used on Voltrix. |  |
| 951 | P0001, detail phone | That phone number can't be used on Voltrix. |  |

`public.training_requests_owner_check` (defined at line 968), trigger on `public.training_requests`: reached through `ask_trainer`, client `lib/trainers.ts:229`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 977 | 22023 | This trainer isn't taking requests on Voltrix. |  |
| 988 | 22023 | That phone number can't be used on Voltrix. Leave it out, or use another number. |  |

`public.register_device` (defined at line 1088), RPC from coach `lib/account-status.tsx:207`, client `lib/account-status.tsx:207`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1106 | 42501 | Not signed in | developer wording |
| 1110 | 22023 | This app sent something unexpected. Update the app and try again. |  |

`public.report_person` (defined at line 1365), RPC from coach `components/report-sheet.tsx:50`, client `components/report-sheet.tsx:50`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1376 | 42501 | Not signed in | developer wording |
| 1379 | 22023 | You can't report yourself. |  |
| 1384 | 22023 | Choose a reason. |  |
| 1387 | P0002 | That person isn't on Voltrix any more. |  |
| 1395 | 22023 | You've sent a lot of reports today. Try again tomorrow. |  |

`public.report_content` (defined at line 1406), RPC from coach `components/report-sheet.tsx:55`, client `components/report-sheet.tsx:55`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1419 | 42501 | Not signed in | developer wording |
| 1431 | 22023 | Choose a reason. |  |
| 1437 | 22023 | You can't report that. |  |
| 1443 | 22023 | You can't report that. |  |
| 1448 | 22023 | Choose what to report. |  |

`public.profiles_owner_trial_check` (defined at line 1623), trigger on `public.profiles` (trial_ends_at): reached through `start_my_trial`, coach `lib/access.ts:71`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 1633 | 22023 | Your free trial has ended. Subscribe to carry on. | swapped by exact match in a store build: coach `lib/errors.ts:70` |


#### `supabase/migrations/20261016090000_ghost_and_week.sql`

`public.trainer_distances` (defined at line 105), RPC from client `lib/trainers.ts:55`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 114 | 22023 | Invalid location | developer wording |

`public.set_trainer_visibility` (defined at line 196), RPC from coach `lib/visibility.ts:109`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 207 | 42501 | Not signed in | developer wording |
| 211 | 42501 | Only a trainer can change this. |  |

`public.trainer_week` (defined at line 283), RPC from client `lib/trainers.ts:282`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 305 | 42501 | Not available | developer wording |
| 308 | 22023 | Show 1 to 7 days at a time. |  |
| 314 | 22023 | You can see up to 4 weeks ahead. |  |


#### `supabase/migrations/20261016201000_inbox_since.sql`

`public.my_inbox_since` (defined at line 20), RPC from coach `lib/chat-live.tsx:116`, client `lib/chat-live.tsx:120`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 40 | 42501 | Sign in first. |  |
| 43 | 22023 | p_seconds must be 0 or more. | developer wording |


#### `supabase/migrations/20261016220000_hang_up_ends_answered_call.sql`

`public.update_call` (defined at line 15), RPC from coach `lib/calls.ts:131`, client `lib/calls.ts:131`.

| Line | Code | Sentence | Note |
|---|---|---|---|
| 28 | 42501 | Call not found | developer wording |
| 60 | 22023 | Unknown call action % | value inside (the action name); developer wording |

### 1.4 Refusals only the owner meets

The owner centre stays in English (DECISIONS.md, decision 19). Listed so the catalogue work can leave them out on
purpose. They reach the owner through `lib/owner.ts:25-33` (database calls) or through the `owner-actions` Edge Function
(`supabase/functions/owner-actions/handler.ts:222-239`, which passes the database's sentence on, and
`apps/coach/src/lib/owner.ts:483-499`, both apps). 87 statements in 37 functions, 71 strings, 75 sentences. Two strings
also occur in people-facing functions: "Choose a reason." (`report_person`, `report_content`) and "Choose on or off."
(`save_notification_settings`).

`supabase/migrations/20261008140000_rename_to_voltrix.sql`:

- `public.admin_list_trainers`: 27 "Only the Voltrix owner can see all trainers" (42501)
- `public.admin_set_free_access`: 48 "Only the Voltrix owner can change free access" (42501)

`supabase/migrations/20261011130000_terms.sql`:

- `public.hold_terms_proof`: 397 "Name the account or its email address." (22023)

`supabase/migrations/20261015090000_owner_centre.sql`:

- `private.owner_audit_append_only`: 300 "The activity log can't be changed." (42501)
- `private.assert_owner`: 383 "Only the Voltrix owner can do that." (42501); 386 "Confirm it's you with your authenticator app first." (42501, hint mfa)
- `public.profiles_guard_owner`: 433 "An owner account can't be deleted in the app. Ask the person who looks after the database." (42501); 446 "The owner is set by hand in the database, never through the app." (42501); 451 "Voltrix has two owner accounts already." (42501)
- `public.owner_guard_auth_user`: 506 "An owner account can't be deleted this way." (42501); 510 "An owner account can't be banned or deleted this way." (42501)
- `private.account_bans_no_owner`: 722 "An owner account can't be suspended." (42501)
- `private.blocked_ids_no_owner`: 738 "That belongs to an owner account, so it can't be blocked." (42501)
- `public.owner_people`: 1966 "Unknown filter" (22023)
- `public.owner_person`: 2023 "That account no longer exists." (P0002)
- `public.owner_person_content`: 2136 "Unknown kind" (22023)
- `public.owner_ban`: 2179 "Choose who to suspend." (22023); 2183 "That account no longer exists." (P0002); 2186 "An owner account can't be suspended." (42501); 2189 "Choose a reason." (22023); 2192 "Write what they'll see: a sentence or two about why." (22023); 2195 "Keep what they'll see under 500 characters." (22023); 2198 "Keep the private note under 2,000 characters." (22023); 2201 "Suspend for at least an hour, or for good." (22023)
- `public.owner_sign_out`: 2355 "That account no longer exists." (P0002); 2358 "An owner account can't be signed out here." (42501)
- `public.owner_block`: 2384 "That doesn't look like an email address." (22023); 2390 "That doesn't look like a phone number. Type it with + and the country code, like +27 82 123 4567." (22023); 2395 "Block an email address or a phone number." (22023); 2398 "Block for at least an hour, or for good." (22023); 2402 "That belongs to an owner account, so it can't be blocked." (42501)
- `public.owner_block_device`: 2435 "That phone is no longer on the list." (P0002); 2439 "An owner uses that phone, so it can't be blocked." (42501); 2442 "Block for at least an hour, or for good." (22023)
- `public.owner_report`: 2593 "That report is no longer there." (P0002)
- `public.owner_dismiss_report`: 2634 "Someone already decided this one." (P0002)
- `private.check_reason`: 2730 "Choose a reason." (22023); 2733 "Write what they'll see: a sentence or two about why." (22023); 2736 "Keep what they'll see under 500 characters." (22023)
- `public.owner_remove_post`: 2759 "That post is already gone." (P0002); 2762 "That's another owner's post." (42501)
- `public.owner_remove_comment`: 2804 "That comment is already gone." (P0002); 2807 "That's another owner's comment." (42501)
- `public.owner_remove_photo`: 2843 "That's another owner's photo." (42501); 2852 "There's no profile photo to remove." (P0002)
- `public.owner_clear_profile_text`: 2881 "Choose what to clear." (22023); 2884 "That's another owner's profile." (42501); 2888 "That account no longer exists." (P0002)
- `public.owner_send_notice`: 2924 "Give the message a title of up to 80 characters." (22023); 2927 "Write the message, up to 1,000 characters." (22023); 2930 "That account no longer exists." (P0002)
- `public.owner_warn`: 2957 "That account no longer exists." (P0002); 2960 "An owner account can't be warned." (42501); 2963 "Write the warning in 10 to 600 characters." (22023); 2968 "Pick a day after today, within a year." (22023)
- `private.assert_trainer`: 2989 "That isn't a trainer account." (22023)
- `public.owner_set_verified`: 3051 "Verified needs their ID and a current qualification or registration, checked by you." (22023)
- `public.owner_end_trial`: 3095 "Owner accounts always have Voltrix Coach." (22023); 3098 "Say why: they'll read it (for example "This business already had a free trial")." (22023); 3104 "They aren't on a free trial." (22023)
- `public.owner_set_free_access`: 3129 "Owner accounts always have Voltrix Coach." (22023); 3132 "Choose on or off." (22023)
- `public.owner_end_free_access`: 3164 "Owner accounts always have Voltrix Coach." (22023); 3181 "They don't have free access." (22023); 3184 "Give at least 30 days' notice, as the Terms promise. To end it now, turn free access off." (22023); 3188 "Pick a day within a year." (22023)
- `public.owner_save_announcement`: 3277 "Choose who sees it." (22023); 3280 "Give it a title of up to 60 characters." (22023); 3283 "Write the message, up to 280 characters." (22023); 3286 "Choose when it stops showing, after it starts." (22023); 3289 "Show it for 90 days at most." (22023); 3303 "That message has been stopped. Make a new one." (P0002)
- `public.owner_set_app_controls`: 3390 "Nothing to change." (22023); 3409 "Unknown setting: %" (22023); 3413 "Check the value for %." (22023); 3418 "That doesn't look like an email address." (22023); 3421 "Keep the message under 280 characters." (22023); 3425 "Use a link that starts with https://." (22023); 3429 "Use a build number between 0 and 1,000,000." (22023); 3433 "Set up your authenticator app and sign in with it first, so you can't lock yourself out." (22023)
- `public.owner_delete_account`: 3531 "That account no longer exists." (P0002); 3534 "An owner account can't be deleted here." (42501); 3537 "Say why, for the activity log (for example "Asked by email on 12 October")." (22023)
- `public.owner_end_sessions`: 3634 "An owner account's sessions can't be ended here." (42501)
- `public.owner_log`: 3670 "Only for the Voltrix owner" (42501)

`supabase/migrations/20261016210000_email_codes.sql`:

- `public.owner_set_email_mode`: 96 "Choose Link, Both or Code." (22023)
- `public.owner_set_early_access`: 121 "Choose on or off." (22023)


### 1.5 Not counted

- 13 statements in bodies replaced later, so no longer live: `20261007190000_owner_admin_and_free_access.sql:62`, `:84`
  (replaced at `20261008140000_rename_to_voltrix.sql:6`, `:40`); `20261008090000_client_app.sql:18` and
  `20261008120000_trainers_in_client_app.sql:18` (replaced at `20261009173917_client_accepts_trainer.sql:166`);
  `20261008130000_delete_my_client_account.sql:12`, `:15` (replaced at `20261008140000_rename_to_voltrix.sql:54`);
  `20261008150000_chat_and_calls.sql:482`, `:509` and `20261009154200_reels_calls_and_access_rules.sql:130`, `:159`
  (replaced at `20261016220000_hang_up_ends_answered_call.sql:15`); `20261008160000_trainer_locations.sql:27` and
  `20261015090000_owner_centre.sql:1753` (replaced at `20261016090000_ghost_and_week.sql:105`);
  `20261010120000_round2.sql:109` (replaced at `20261011120000_round3.sql:391`).
- 7 statements in `do` blocks that stop a migration that meets an unexpected database, read only by whoever applies it:
  `20261010120000_round2.sql:1908`, `:1920`, `:1928`; `20261015090000_owner_centre.sql:401`, `:1585`;
  `20261016090000_ghost_and_week.sql:39`; `20261016210000_email_codes.sql:35`.
- 18 `raise warning` statements (logs only): one each in `20261008150000_chat_and_calls.sql`,
  `20261011120000_round3.sql`, `20261011130000_terms.sql`, `20261016210000_email_codes.sql`, and 14 in
  `20261012090000_round4_notifications.sql`.
- Check constraints (code 23514) and other database codes carry Postgres's own English, which the apps never show
  (`lib/errors.ts:41-57` in both apps; `apps/coach/src/lib/save-error.ts:15`).

## 2. The request gate (`check_request`)

Made in `supabase/migrations/20261015090000_owner_centre.sql`. PostgREST runs `public.check_request` (`:777`) before
every Data API request (switched on in `20261015090100_owner_centre_switch_on.sql:8`). A refusal goes through
`private.refuse` (`:755-764`), which answers in PostgREST's error shape with code `P0001`, a sentence as `message` and a
marker as `details`.

| Line | Status | Marker | Sentence |
|---|---|---|---|
| 802 | 403 | `voltrix_suspended` | This account is suspended. |
| 807 | 401 | `voltrix_signed_out` | You were signed out. Sign in again. |
| 812 | 503 | `voltrix_maintenance` | Voltrix is being updated. Try again soon. |
| 827, 837 | 403 | `voltrix_update` | Update Voltrix to carry on. |

- Shown: builds older than the owner centre show the sentence through `plainError` (the comment at `:751-754` says
  so). Current builds read the marker (`lib/gate-events.ts:19-29`, both apps) and show their own hold screens. The
  `owner-actions` function reads the first two markers too (`supabase/functions/owner-actions/handler.ts:28`,
  `:278-280`). The sentences in `lib/errors.ts:8-9` ("You were signed out. Sign in again.", "This account is
  suspended.") are the apps' own copies of two of them.
- Language: the person is known (`me`, `:792`), and the function already reads request headers (`:820-822`). Since
  current builds show their own words, these four sentences only need translating if old builds matter.

## 3. Phone notifications (`push_render`)

Made in `supabase/migrations/20261012090000_round4_notifications.sql`. Triggers queue facts only (ids, kinds, a count)
in `private.push_outbox` (`:127-148`; the design note at `:13-15`). The words are made when the `send-push` Edge
Function claims them: `push_claim` (`:864-930`) calls `public.push_render` (`:418-837`) for each one, and the result's
`data` carries `title`, `message`, `subtitle`, `channelId`, `tag` and `body` (`:821-835`). `send-push` only delivers
them (`supabase/functions/send-push/send.ts:5`, `:158-172`). On Android the data message is drawn by expo-notifications
itself while the app is closed (comment at `:410-416`); on an iPhone the alert is built from the same `title`,
`subtitle` and `message` (`supabase/functions/send-push/apns.ts:143-145`). So the app cannot reword a notification:
the phone shows the server's words. The channel names a person sees in Android settings are the app's
(`apps/coach/src/lib/push-app.ts:9-16`).

Language at that moment: the outbox row has the person and the app, and `push_render` reads the phone row (`:460`) and
the person's notification settings (`:476`). It already picks the phone's time zone, falling back to the profile's
(`:477`). Neither row has a language.

### 3.1 Titles

| Line | Title | Kind |
|---|---|---|
| 506-508 | the client's name, or `Client`; to a client, the trainer's full name or `Your trainer` | message |
| 551-553 | the same names | call, missed_call, call_elsewhere |
| 611 | New booking | booked |
| 615 | Time requested | requested |
| 619, 687 | Session cancelled | cancelled (news), session cancelled |
| 623 | Request to train | training_request |
| 627 | Health form | health |
| 635 | Booking approved | booking_answered |
| 639 | Time not available | booking_answered |
| 645 | Request accepted | training_answered |
| 650 | Request not accepted | training_answered |
| 674 | New session | session new |
| 677 | Session moved | session moved |
| 680 | Session updated | session changed |
| 698 | Weekly sessions | session series |
| 703 | Weekly sessions moved | session series_moved |
| 709 | New sessions | session new_many |
| 713 | Sessions cancelled | session cancelled_many |
| 717 | Sessions updated | session (other) |
| 730 | New pack | pack |
| 740 | Your plan | plan |
| 754 | Weekly check-in | check_in |
| 771 | Check-in reply | check_in_reply |
| 787 | New client / Invite declined / Client left | joined / declined / left |
| 802 | Invite to train | invite |

25 distinct fixed titles.

### 3.2 Messages and subtitles

`{who}` is the client's first name, else the first word of the name in the news, else `A client` (`:602-603`, `:755`,
`:786`). `{coach}` is the trainer's first name, else the business name, else `Your trainer`
(`public.push_trainer_name`, `:263-280`). `{when}` is `push_when` (`:205-216`): `Fri 9 Oct at 07:00`, with the year when
it is another year. `{day}` is `push_day` (`:221-232`): `12 Oct`. `{weekday}` is `to_char(..., 'FMDay')` (`:699`,
`:704`): `Friday`.

| Line | Text |
|---|---|
| 512 | `{n} new messages` (n > 1) or `New message`, when message text is off |
| 515 | Photo |
| 516 | Photo: {the message's caption} |
| 517 | Voice message |
| 518 | Shared a reel |
| 520 | {the message text itself, cut to 300 characters with `…`} |
| 521 | New message |
| 523 | subtitle: `{n} new messages` |
| 563 | Incoming video call / Incoming voice call |
| 575 | Missed video call / Missed voice call |
| 582 | Declined on another device / Answered on another device |
| 612 | {who} booked {when}. |
| 616 | {who} asked for {when}. Approve or decline. |
| 620 | {who} cancelled {when}. |
| 624 | {who} asked to train with you. |
| 628-631 | {who} removed their health form. / {who} changed their health form. / {who} filled in their health form. |
| 636 | {coach} approved {when}. |
| 640 | {coach} can’t do {when}. Pick another time. |
| 646 | {coach} accepted your request. You’re connected. |
| 651 | {coach} can’t take you on right now. You can ask another trainer. |
| 675 | {coach} booked you in for {when}. |
| 678 | {coach} moved your session to {when}. |
| 681 | {coach} updated your session on {when}. |
| 688-689 | {coach} cancelled your session on {when}. |
| 699-701 | {coach} booked you in every {weekday} at {HH:MM}, from {day}. |
| 704-706 | {coach} moved your weekly sessions to {weekday} at {HH:MM}, from {day}. |
| 710-711 | {coach} booked you in for {n} sessions, from {day}. |
| 714-715 | {coach} cancelled {n} sessions, from {day}. |
| 718 | {coach} changed {n} of your sessions. |
| 731-732 | {coach} added a pack of {n} session. / {coach} added a pack of {n} sessions. |
| 741 | {coach} updated your training plan. |
| 755 | {first name, or A client} sent their check-in. |
| 772 | {coach} replied to your check-in. |
| 788-790 | {who} accepted your invite. / {who} declined your invite. / {who} stopped training with you. |
| 803 | {coach} invited you to train with them. |

41 distinct texts (45 sentences), plus 3 stand-in names (`Client`, `Your trainer`, `A client`).

What the catalogue has to handle here:

- Every message is built from pieces with `||`. Names, stand-ins and dates go in at fixed places; `A client`,
  `Your trainer` and `Client` are stand-ins inside sentences, which DECISIONS.md rules out.
- Plurals chosen in SQL: `:512`, `:523` (`n > 1`), `:731-732` (`= 1`). `:710`, `:714`, `:718` put a count before
  "sessions" with no choice.
- Dates and times are English and fixed in shape: `to_char` with `Dy`, `Mon` and `FMDay` gives English names (no `TM`
  prefix), the order is day-month, the clock is 24-hour (`HH24:MI`), and the word "at" is in `push_when` (`:213`). The
  year rule (`:212`, `:228`) compares with the current year on the same clock.
- The same events are worded a second time, in English, by the apps for their own lists (coach
  `lib/update-words.ts:14` and `lib/news.ts`; client `lib/news.ts` and `components/answer-notice.tsx`), so a catalogue
  key per event would serve both.
- `public.news` itself stores no sentence: `kind` and a `payload` of facts (`20261011120000_round3.sql:109-119`), written
  only by `public.tell` (`:143-165`). One payload value is English: `ask_trainer` stores `name` = `Someone` when the
  person has no name (`:2410`), which `push_render` then uses as `{who}` ("Someone asked to train with you.").

## 4. Messages from Voltrix (owner notices)

Made in `supabase/migrations/20261015090000_owner_centre.sql`. `private.send_notice` (`:1480-1494`) stores `title` (at
most 80 characters) and `body` (at most 1,000) in `private.owner_notices` (`:1463-1474`), already in English, and tells
the open app. `public.my_notices` (`:1496-1509`) returns them for 180 days. Shown by `lib/notices.tsx` and
`components/notices-list.tsx` (both apps); Home says "You have a message from Voltrix" for an unseen warning or removal
(`apps/coach/src/lib/notices.tsx:45`, `:54`).

| Line | Kind | Title | Body |
|---|---|---|---|
| 2311-2312 | ban_lifted | Your account is active again | You can use Voltrix Coach and Voltrix again. Thank you for your patience. |
| 2675-2684 | report_answered | About your report | removed: We removed the {what} you reported. Thanks for helping keep Voltrix safe. |
| 2678 | report_answered | About your report | banned: We took action on the {what} you reported. Thanks for helping keep Voltrix safe. |
| 2679-2680 | report_answered | About your report | otherwise: We looked at the {what} you reported. It doesn't break the Community rules, so it stays up. You can block the person if you'd rather not see them. |
| 2779 | content_removed | We removed your {post kind} | the owner's reason |
| 2819 | content_removed | We removed your comment | the owner's reason |
| 2857 | content_removed | We removed your profile photo | the owner's reason |
| 2901 | profile_changed | We changed your profile | the owner's reason |
| 2932 | warning | the owner's title | the owner's message |
| 2970-2973 | warning | A warning from Voltrix | the owner's message, then ` If this continues, your account will be suspended from {25 October 2026}.` when a date is given |
| 3018-3019 | listing_hidden | You're not in the Trainers list for now | the owner's reason, else: Clients can't find you in the Voltrix Trainers list for now. Your clients, sessions and chats carry on as normal. |
| 3022-3023 | listing_restored | You're back in the Trainers list | Clients can find you in the Voltrix Trainers list again. |
| 3066-3067 | verified | Your profile is verified | Voltrix checked your ID and qualification. Clients now see a Verified badge on your profile. |
| 3069-3070 | unverified | Your Verified badge was removed | Your profile no longer shows the Verified badge. Reply to Voltrix if you'd like it checked again. |
| 3108-3109 | trial_ended | Your free trial has ended | the owner's reason, then ` Subscribe to keep adding clients, workouts and sessions.` |
| 3173-3174 | free_access | Your free access carries on | Voltrix Coach stays free for you, with everything in it, until Voltrix tells you otherwise. |
| 3194-3197 | free_access | Your free access ends on {25 October 2026} | the owner's reason (if any), then `After that, subscribe to keep using Voltrix Coach. Your clients, sessions and records stay.` |
| 3225-3226 | free_access | Your free access has ended | Subscribe to keep using Voltrix Coach. Your clients, sessions and records stay. (nightly job, `private.end_due_free_access`, `:3207`) |
| 3592 | (any, after a year) | Message | This message was removed after a year. (`private.tidy_owner_records`, `:3556`) |

17 distinct titles, 14 fixed body texts (22 sentences). `{what}` is one of six English nouns: `account`, `comment`,
the post's `kind` (`reel` or `story`), `post`, `profile` (`:2675-2676`); `{post kind}` in the title at `:2779` is the
database's own value `reel` or `story`. Dates are `to_char(..., 'FMDD FMMonth YYYY')` (`:2973`, `:3195`): English month
names, day first.

- Language: the person is known when the notice is written (`p_person`) and when it is read (`my_notices` runs as
  them), but the text is stored rendered, so a language change later does not change it. `ref` already holds facts for
  most kinds (`ban_id`, `report_id` and `decision`, `kind`, `reason_code`, `ends_on`, `notice_until`), enough to render
  at read time from a catalogue key.
- App code that matches this English: in a coach store build, `lib/notices.tsx:56-75` (both apps; only the coach app
  sets `storeBuild`) replaces four English pieces of the `trial_ended` and `free_access` texts by exact match.
- The yearly tidy (`:3592-3593`) overwrites old notices with English and checks for that English to avoid doing it
  twice.

## 5. Text the owner writes

Free text in English from the owner, stored and shown as written. The owner centre stays English (decision 19);
announcements are "English, with optional translations" (decision 20). All in
`supabase/migrations/20261015090000_owner_centre.sql` unless named.

| What | Stored | Shown to | Limit |
|---|---|---|---|
| Announcement title and body | `private.announcements` (`:1527-1539`), saved by `owner_save_announcement` (`:3262`); read by `current_announcements(p_app)` (`:1548-1565`) | everyone in one app or both: `components/announcement-banner.tsx:41` (both apps) | 60 and 280 characters |
| Maintenance message | `private.app_controls.maintenance_message` (`:74-75`); answered by `service_status` (`20261016210000_email_codes.sql:62`) before sign-in | everyone during maintenance | 280 |
| Suspension reason | `private.account_bans.reason` (`:535`), with `reason_code` (`:533`); answered by `my_account_status` (`:1042`) | the suspended person: `components/hold-screen.tsx:112` (both apps) | 500 |
| Removal and profile reasons | `private.check_reason` (`:2720-2739`) checks them; they become notice bodies (`:2779`, `:2819`, `:2857`, `:2901`) | the author | 500 |
| A message or a warning | `owner_send_notice` (`:2911`), `owner_warn` (`:2943`) | the person | 80 and 1,000; 600 |
| Hiding, trial and free access reasons | `:3019`, `:3109`, `:3196` | the trainer | 500 |

- `current_announcements` runs as the signed-in person (`auth.uid()` at `:1556`), so it could pick a translation if
  the table had one. It has only `title` and `body` today.
- Bans and removals carry a `reason_code` (`:533`, and in the notice `ref` at `:2780`, `:2821`, `:2858`, `:2902`), so
  a translated standard sentence per code could stand above the owner's own words. The owner's suggested reasons are
  app text (`apps/coach/src/lib/owner-rules.ts:41-189`, per `docs/worldwide/inventory/coach-texts.md`).

## 6. Words inside answers and stored rows

| Word | Made at | Shown |
|---|---|---|
| `Client` | `supabase/migrations/20261008150000_chat_and_calls.sql:305` (`my_chats`), `:342`, `:346` (`call_payload`) | chat list (`lib/chat.ts:72`, both apps); call screen and the call event, for example "`{callee_name}` is on another call." (`app/(app)/call.tsx:585`) |
| `Your trainer` | `20261008150000_chat_and_calls.sql:306`, `:341`, `:345`; `20261009143721_block_keeps_coaching_and_weight_units.sql:37` (`my_nutrition_plans`); `20261009220000_training_progress_habits.sql:906` (`my_check_ins`) | client chat list and calls; client nutrition (`apps/client/src/lib/nutrition.ts:210`); client check-ins (`apps/client/src/lib/progress.ts:398`) |
| `your trainer` | `20261011120000_round3.sql:2076` | inside "Message % to cancel." and "It's too late to cancel in the app. Message % instead." (`:2083`, `:2086`) |
| `Session` | `20261011120000_round3.sql:1020` (`series_clashes`) | coach repeat booking clashes (`apps/coach/src/lib/repeats.ts:63`) |
| `Someone` | `20261011120000_round3.sql:2410`, stored in `public.news.payload` | trainer's news and the notification (section 3) |
| `🎬 Reel` | `20261008190000_comments_shares_story_likes.sql:376`, stored in `public.messages.body` for every shared reel | chat list preview (`lib/chat.ts:250`, both apps); the apps keep the same constant (`lib/social.ts:32`) |

- All but `🎬 Reel` are made per request for a known caller. `🎬 Reel` is written once into a row both people read, so
  it cannot be in two languages; the app already knows a shared reel by `shared_reel` (`lib/social.ts:37-38`) and could
  word it itself.
- Owner centre only (stays English): `No name` (`20261015090000_owner_centre.sql:226`;
  `20261016210000_email_codes.sql:153`, `:157`); `Someone` (`20261015090000_owner_centre.sql:2599`, `:3468`); `Database`
  and `Voltrix` as actor names (`:3467`); activity-log labels `App status` (`:3445`), `Records tidied` (`:3601`),
  `Email mode` and `Early access` (`20261016210000_email_codes.sql:101`, `:126`), `Early access was on when they signed
  up.` (`:158`); `Ended` written over tidied blocks and bans (`20261015090000_owner_centre.sql:3572`, `:3577`).

## 7. Health questions

`public.health_questions(p_version)` (`supabase/migrations/20261011120000_round3.sql:2731-2750`) returns version 1's
eight questions as `key`, `position`, `question`:

| Line | Key | Question |
|---|---|---|
| 2739 | heart | Has a doctor ever told you that you have a heart condition or high blood pressure? |
| 2740 | chest_pain | Do you feel pain, tightness or pressure in your chest, at rest or when you are active? |
| 2741 | dizzy | In the last 12 months, have you fainted, or lost your balance because you felt dizzy? |
| 2742 | condition | Do you have another long-term medical condition, such as diabetes, asthma, epilepsy, or a lung or kidney condition? |
| 2743 | medicine | Do you take prescribed medicine for a long-term condition? |
| 2744 | joints | Do you have a bone, joint or muscle problem (your back, knees, hips or shoulders, for example) that exercise could make worse? |
| 2745 | supervised | Has a doctor told you to limit how active you are, or to exercise only with medical supervision? |
| 2746 | pregnant | Are you pregnant, or have you given birth in the last 6 months? |

- Shown: the client's health form (`apps/client/src/lib/my-health.ts`) and the trainer's copy
  (`apps/coach/src/lib/client-health.ts:10`, `app/(app)/clients/[id]/health.tsx:58`).
- Language: the caller is signed in (execute is granted to `authenticated`, `:2753`), but the function takes only the
  version. Answers are kept by key and version (`save_health_form`, insert at `:2864`) and no language is stored with
  the signed form, so the record does not show which wording the person read. DECISIONS.md decision 12 puts these
  questions first for native checking.

## 8. Built-in exercise library and Voltrix templates

- **Exercises**: 50 names in `supabase/migrations/20261007170000_exercises_and_workouts.sql:117-167` (for example
  "Farmer's Carry", `:162`). `muscle_group` and `equipment` are keys the apps word (`:8-9`); the library has no
  `instructions`. Shared by everyone (`trainer_id` null). The name is unique by `lower(name)` (`:16`), the coach library
  sorts by it (`apps/coach/src/app/(app)/exercises/index.tsx:54`), and templates find exercises by English name (below).
- **Templates**: 12 rows in `supabase/migrations/20261010120000_round2.sql:1621-1890`, each with `name` and `summary`
  columns (`:1623-1624`, `:1650-1651`, `:1698-1699`, `:1734-1735`, `:1764-1765`, `:1792-1793`, `:1819-1820`,
  `:1831-1832`, `:1842-1843`, `:1854-1855`, `:1866-1867`, `:1878-1879`) and a JSON `body` holding 29 workout names, 5
  workout notes, 12 exercise notes and rep texts with words (18 distinct, such as `30 s each side`, `250 m`,
  `Max, good form`). With the 6 workout templates whose single workout shares their name, that is 35 distinct names; 132
  strings and 138 sentences with the exercise names. Shown in the coach app (`apps/coach/src/lib/templates.ts:50-57`,
  `app/(app)/templates/[slug].tsx`).
- **Copies**: `use_voltrix_template` (`:1134-1201`) copies the template's name and summary into `programs` (`:1157-1158`),
  workout names and notes into `workouts` (`:1167-1171`) and rep texts and notes into `workout_exercises`
  (`:1175-1182`), as the trainer's own rows. It joins exercises on `lower(e.name) = lower(x.ex ->> 'name')` (`:1182`),
  and a check at the end of the migration (`:1900-1930`) stops if a template names an exercise the library lacks. Once
  copied, the text is the trainer's, in the language it was copied in. Clients' workout logs keep the workout and
  exercise names they were saved with (`20261009220000_training_progress_habits.sql:754-758`).
- Language: the seed rows are shared, so a per-person choice needs either translated columns or keys the app words;
  renaming the English names would break the join at `:1182`.

## 9. Calendar feed

Made in `supabase/migrations/20261011120000_round3.sql` (`public.calendar_feed`, `:3069-3127`) and turned into an
`.ics` file by `supabase/functions/calendar-feed/feed.ts`. Calendar apps fetch it without signing in; the token in the
link is the key (`supabase/functions/calendar-feed/index.ts:1-7`).

| Where | Text |
|---|---|
| `round3.sql:3123` | Calendar name: `Voltrix Coach` for a trainer, `Voltrix` for a client (`X-WR-CALNAME`, `feed.ts:150`) |
| `round3.sql:3096-3098` | Trainer's event: the client's first name and last initial with a full stop, else the session's title, else `Busy` |
| `round3.sql:3107-3108` | Client's event: `Training with {trainer's first name, else business name, else "your trainer"}` |
| `round3.sql:3089` | Place of an online session: `Video call in Voltrix` |
| `feed.ts:23-24` | 404 text: This calendar link no longer works. Open Voltrix or Voltrix Coach, go to Settings, Calendar link, and add the new link. |
| `feed.ts:25` | 503 text: Your calendar is not available right now. Your calendar app will try again later. |
| `feed.ts:46` | 405 text: Use GET. |

- `PRODID:-//Voltrix//Calendar link//EN` (`feed.ts:147`) names English as the file's language; times are UTC
  (`feed.ts:140-143`), so the calendar app formats them.
- Language: the token's owner is known (`round3.sql:3080-3087`, profile read at `:3086`), so a profile language could
  choose the words; the fetch itself comes from the calendar service, not the phone. Calendar apps cache the file
  (`Cache-Control` `feed.ts:84`, refresh hint `PT1H` at `:152-153`), so a change of language shows within hours, not at
  once. The 404 and 503 texts are seldom shown by calendar apps.

## 10. Emails

### 10.1 The Send Email Hook (`supabase/functions/send-email/handler.ts`, built, off)

Writes the sign-in emails itself when Ryan turns the hook on (`:1-13`; `supabase/EMAIL-CODES.md:238-259`). English
only (`:3`).

| Lines | Texts |
|---|---|
| 244 | Subject with a code: `Your Voltrix code: {code}`; heading `Your Voltrix code` (`:434`) |
| 245-246 | It works for 10 minutes. / The link works once, for a short time. |
| 336-344 | Sign-up: Enter this code in the Voltrix app to finish signing up: / Confirm your email here / Confirm your email for Voltrix / Confirm your email / Open this link to finish signing up for Voltrix. / Confirm your email / If you didn’t sign up for Voltrix, you can ignore this email. |
| 345-353 | New password: Enter this code in the Voltrix app to choose a new password: / Choose a new password here / Choose a new Voltrix password / Choose a new password / Open this link to choose a new password for Voltrix. / Choose a new password / If you didn’t ask for it, your password hasn’t changed and you can ignore this email. |
| 354-362 | Sign in: Enter this code in the Voltrix app to sign in: / Sign in here / Sign in to Voltrix / Sign in to Voltrix / Open this link to sign in to Voltrix. / Sign in / If you didn’t ask for it, you can ignore this email. |
| 363-371 | Confirm it's you: Enter this code in the Voltrix app to confirm it’s you: / If you didn’t ask for it, sign in to Voltrix and change your password. |
| 372-380 | Invite: You’re invited to Voltrix (subject and heading) / Open this link to set up your Voltrix account. / Set up your account / If you weren’t expecting this, you can ignore this email. |
| 381-389 | Any other code: Enter this code in the Voltrix app: / If you didn’t ask for it, you can ignore this email. |
| 393-403 | New address: Enter this code in the Voltrix app to confirm {new email} as your new email address: / Confirm it here / Confirm your new email for Voltrix / Confirm your new email / Open this link to confirm {new email} as your new email address for Voltrix. / Confirm your new email / If you didn’t ask for this, you can ignore this email. |
| 404-412 | Current address: Enter this code in the Voltrix app to confirm you’re changing your email to {new email}: / Confirm it here / Confirm your new email for Voltrix / Confirm the change / Open this link to confirm you’re changing your Voltrix email to {new email}. / Confirm the change / If you didn’t ask for this, sign in to Voltrix and change your password. |
| 463, 466, 468 | `{button}: {link}` in the plain text; `Using an older version of the app? {link text} instead.` |
| 477, 483 | `<html lang="en">`; the brand line `VOLTRIX` |

40 distinct strings, 41 sentences. The address goes inside two sentences as a value (`:396`, `:400`, `:405`, `:409`).

- Language: the hook gets Supabase's user record with each call; the handler reads only `user.email` and
  `user.new_email` (`:223-234`). The apps' sign-up metadata has no language (`app/(auth)/sign-up.tsx:77`, both apps), so
  even a sign-up email, sent before the profile row can be read, would need the language in that metadata. `lang="en"`
  is fixed (`:477`) and the code is already marked left-to-right (`dir="ltr"`, `:456`).
- `supabase/functions/send-email/handler.test.ts` asserts the English words (for example `:105`, `:187-205`), so
  translations change the tests.

### 10.2 Dashboard templates (`supabase/EMAIL-CODES.md`, live)

Until the hook is on, Supabase's own templates write the emails, and Ryan pastes the texts below into the dashboard
(`:68-165`). One set per project, so one language for everyone; the file says "English only, until the Send Email Hook
writes each person's language (release C)" (`:73-74`).

| Lines | Set | Texts |
|---|---|---|
| 78-87 | Both, Confirm sign up | Subject `Your Voltrix code: {{ .Token }}`; Your Voltrix code; Enter this code in the Voltrix app to finish signing up:; It works for 10 minutes.; Using an older version of the app? Confirm your email here instead.; If you didn't sign up for Voltrix, you can ignore this email. |
| 89-98 | Both, Reset password | the same frame; Enter this code in the Voltrix app to choose a new password:; Choose a new password here; If you didn't ask for it, your password hasn't changed and you can ignore this email. |
| 100-109 | Both, Change email address | Enter this code in the Voltrix app to confirm your new email address, {{ .NewEmail }}:; Confirm it here; If you didn't ask for this, sign in to Voltrix and change your password. |
| 111-119 | Both, Reauthentication | Enter this code in the Voltrix app to confirm it's you: (no "ignore" line) |
| 121-131 | Code | the same four without the "older version" line |
| 137-145 | Link, Confirm sign up | Subject Confirm your email for Voltrix; Confirm your email; Open this link to finish signing up for Voltrix:; The link works once, for a short time. |
| 147-155 | Link, Reset password | Subject Choose a new Voltrix password; Choose a new password; Open this link to choose a new password for Voltrix: |
| 157-165 | Link, Change email address | Subject Confirm your new email for Voltrix; Confirm your new email; Open this link to confirm {{ .NewEmail }} as your new email address for Voltrix:; Confirm the change |

25 distinct strings, 26 sentences. They differ from the hook's: the link intros end with `:` here and `.` in the hook;
the change-of-address code intro is worded differently (`:104` against `handler.ts:396`); one template serves both
addresses here (`:100`) where the hook has separate words for the current address (`handler.ts:404-412`); the
reauthentication template has no "ignore" line; apostrophes are straight here and curly in the hook. "Magic link",
"Invite user" and the security notices stay Supabase's own English defaults (`:71`).

## 11. Edge Function replies

| Function | Texts | Read by |
|---|---|---|
| `send-email/handler.ts` | Not allowed. (`:82`, `:100`); Email sending isn’t set up yet. (`:88`); Bad request. (`:95`, `:97`, `:107`); We couldn’t send the email. (`:114`); Too many emails right now. Try again in a minute. (`:129`); We couldn’t send the email. Try again in a minute. (`:130`) | Supabase Auth, as the hook's `{error: {http_code, message}}` (`:133-138`). If Auth passes a message on, the apps' `plainError` gives its fallback: an Auth error's code is none of the four it passes through (`lib/errors.ts:100-112`, coach) |
| `owner-actions/handler.ts` | Use POST. (`:253`); Sign in first. (`:255`); Send a JSON body. (`:261`, `:263`); Sign in again. (`:279`); Confirm it's you with your authenticator app first. (`:285`); Only the Voltrix owner can do that. (`:287`); Choose who to suspend. (`:312`); Choose whose suspension to lift. (`:343`); Choose who. (`:364`); Choose who to sign out. (`:388`); Choose what to remove. (`:398`, `:428`); Choose whose photo to remove. (`:443`); Choose whose account to delete. (`:459`); Unknown action. (`:502`); and the database's own sentence for a refused step (`:222-239`) | Owner centre (`apps/coach/src/lib/owner.ts:483-499`, both apps). Stays English |
| `send-push/send.ts` | `Use POST` (`:249`), `Not allowed` (`:252`, `:255`) and codes (`:258`, `:268`, `:277`, `:340`) | The database's wake-up call; nobody reads them |
| `clean-expired-stories/index.ts` | `Use POST` (`:30`), `Not allowed` (`:34`), database messages passed on (`:33`, `:40`, `:50`, `:56`, `:69`) | The hourly job; nobody reads them |
| `turn-credentials/handler.ts` | codes only: `method`, `not_signed_in`, `call`, `database`, `not_on_call`, `call_over`, `too_many`, `relay` (`:169-218`) | The apps' call code (`lib/calls.ts:59`), which words problems itself |
| `calendar-feed/feed.ts` | section 9 | Calendar apps |

20 strings (22 sentences) in `send-email` and `owner-actions`; the rest are codes.

## 12. What the catalogue design has to handle

1. **No stable key on database refusals.** 287 of 290 live `raise` statements give the app only a generic SQLSTATE (1.2), and
   188 share `22023`. DECISIONS.md asks for "a stable code and hint the apps map to their own text": that is 146
   people-facing strings to key (fewer if duplicates such as "Not signed in", 42 statements, share one key), each
   with its values passed separately (six statements put values in with `%`).
2. **App code compares the server's English** (1.2): two settled-request lists, the invite sheet, the session sheet's
   `startsWith`, the booking regular expressions, the share and call regular expressions, the store-build swaps in
   `lib/errors.ts` and `lib/notices.tsx`, and the owner centre's two comparisons. Each must move to a key before the
   server's words change, or it stops working without a visible error.
3. **Notifications must be rendered on the server in the person's language** (section 3): the phone draws them from the
   server's data while the app is closed. That needs a language per person or per phone at claim time
   (`push_devices` already carries the phone's time zone the same way), a catalogue the database or `send-push` can
   read, CLDR plurals for four counts, and dates that are not `to_char` English (`Dy`, `Mon`, `FMDay`, `FMMonth`, the
   word "at", 24-hour clock, day-month order). Rendering could move from `push_render` to `send-push`, which has
   JavaScript and could carry the same CLDR data as the apps.
4. **Owner notices are stored rendered** (section 4). Keeping `kind` plus facts and rendering in `my_notices` (or in the
   app) lets a notice follow the person's language; the yearly tidy and the coach store-build swap read the English
   today.
5. **Stand-in names inside sentences**: `Client`, `Your trainer`, `your trainer`, `A client`, `Someone`, `Session`,
   `Busy` (sections 3, 6, 9). DECISIONS.md rules these out; each needs its own whole sentence for the no-name case, and
   `Someone` should stop being stored in `news.payload`.
6. **Words stored once for two people**: `🎬 Reel` in `messages.body` (section 6), the owner-written texts (section 5),
   and template copies (section 8). These cannot follow each reader's language unless the app words them from a flag or
   a key.
7. **Shared content rows**: 50 exercise names, 12 templates and 8 health questions are rows or functions shared by
   everyone, with English used as a key (the template join on exercise name; the unique index on `lower(name)`) and
   English sorting.
8. **Emails**: the hook is ready for a language but receives none; the sign-up metadata is the only place one can
   travel before the profile exists. The dashboard templates are one language for everyone and already differ from the
   hook's wording.
9. **The calendar feed** can follow a profile language but is cached by calendar services for hours.
10. **What stays English**: 71 owner-only refusal strings, the owner-actions replies, the owner centre's activity-log
    words (decision 19), and owner-written text unless translations are added (decision 20). The developer-wording
    guards (15 strings) still reach screens through `plainError` and are cheaper to replace with one generic app
    sentence than to translate.
