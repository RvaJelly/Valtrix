# Client app user-visible texts (`apps/client/src`)

Inventory of every text a person can see or hear in the client app ("Voltrix"), for the Release C catalogues
(docs/worldwide/DECISIONS.md, "One English source catalogue per area of each app"). Source: branch `worldwide`,
commit a372cae. Written 2 December 2026. The coach app's inventory is `docs/worldwide/inventory/coach-texts.md`.

## How this was made

- Every one of the 252 files under `apps/client/src` was parsed with the TypeScript compiler
  (`apps/client/node_modules/typescript`). Every string literal, template literal and JSX text was listed with its
  line and the code around it (JSX prop, object key, function call, return). A JSX element that mixes text and
  `{values}` is shown as one sentence, so `Use {name} to open Voltrix.` appears whole. Each file's list was then
  checked by hand against the code, keeping what reaches the screen, a screen reader, a toast, an alert, the phone's
  own prompts, a shared link or a saved file name.
- Left out: imports, types, style values, colours, routes, icon names, storage keys, database column lists, RPC and
  event names, test ids, developer-only errors (for example `useAuth must be used inside AuthProvider`,
  `lib/auth.tsx:301`), and errors that are caught and never shown (`lib/booking.ts:108`, `lib/booking.ts:113`,
  `lib/location.ts:30`, `lib/habits.ts:81`, `lib/progress.ts:277`, `lib/progress.ts:392`, `lib/supabase.ts:42`,
  `lib/supabase.ts:75`).
- Text is shown as written in the code. `${…}` and `{…}` are the values put into the sentence. Where a line holds
  a longer sentence and its pieces, only the longer one is listed.
- **Where** says how the text is used: a JSX prop name (`title`, `label`, `placeholder`, `accessibilityLabel`,
  `accessibilityHint`, `message`, `intro`, `subtitle` …), `text` for words inside a `<Text>`, `key:` for an object
  field, `fn()` for an argument to that function (`toast()`, `confirm()`, `setError()`, `plainError()` fallback,
  `Alert.alert()`), `NAME =` for a constant, `returned by fn()`. "plural in code" marks a line that picks singular or
  plural with a comparison such as `=== 1 ?`.
- Status of each file against the coach app: "identical to" (byte for byte, checked with `cmp`), "differs from" (with
  how many changed lines `diff` reports, and how many of this file's texts appear word for word somewhere in the
  coach file), or "client only".

## Summary

- 252 files: 133 identical to the coach app, 57 with the same path but different content, 62 only in the client app. Each file is placed in one area (two owner files appear twice: their user-facing lines under Social, the whole file under Owner centre).
- Strings listed below, outside the owner centre and the long legal documents: 2364.

| Area | Files | Identical to coach | Differ from coach | Client only | Strings listed |
|---|---|---|---|---|---|
| 1. First run and sign-in | 28 | 9 | 10 | 9 | 127 |
| 2. Home | 11 | 3 | 3 | 5 | 159 |
| 3. Plan | 3 | 0 | 1 | 2 | 111 |
| 4. Workouts and live workout | 16 | 1 | 2 | 13 | 200 |
| 5. Sessions and booking | 14 | 1 | 3 | 10 | 227 |
| 6. Trainers and profiles | 12 | 2 | 1 | 9 | 166 |
| 7. Food and nutrition | 10 | 4 | 2 | 4 | 214 |
| 8. Habits and progress | 11 | 1 | 3 | 7 | 224 |
| 9. Chat and calls | 15 | 11 | 3 | 1 | 151 |
| 10. Social | 21 | 15 | 6 | 0 | 220 |
| 11. Settings | 17 | 4 | 13 | 0 | 183 |
| 12. Health form | 3 | 1 | 0 | 2 | 32 |
| 13. Legal and terms gate | 13 | 13 | 0 | 0 | 99 |
| 14. Notifications | 16 | 13 | 3 | 0 | 108 |
| 15. Errors, holds and confirmations | 12 | 9 | 3 | 0 | 66 |
| 16. Shared building blocks and formats | 20 | 17 | 3 | 0 | 77 |
| 17. Owner centre (stays English) | 32 | 31 | 1 | 0 | 903 (automatic count, not reviewed one by one) |
| **All areas** (252 files; 2 owner files also appear under Social) | 254 | 135 | 57 | 62 | 2364 listed, 903 counted |

### What the catalogue design has to handle

1. **Dates, times and numbers are built by hand in English, the South African way.** `lib/format.ts:1-3` says so:
   24-hour times (`time24`, `lib/format.ts:25`), day before month with English names (`WEEKDAYS` and `MONTHS`,
   `lib/format.ts:5-19`), relative words (`relative`, `lib/format.ts:72-82`: "now", "in 25 min", "tomorrow";
   `ago`, `lib/format.ts:84-95`: "just now", "3 hours ago", "on 12 Oct"). Other copies of the month and weekday
   names: `lib/book-times.ts:5-6`, `lib/trainer-week.ts:43-44`, `lib/terms.tsx:81-94`, `lib/plan.ts:79-87`. Other
   hand-made formats: `lib/posts.ts:68-75` ("5m", "3h", "2d"), `lib/social.ts:42-46` ("1.2K", "3M"),
   `lib/units.ts:37-42` and `lib/food.ts:191-193` (two number formatters, both with a space for thousands and `.`
   for decimals), `lib/units.ts:61-139` (kg, lb, cm, in, ml, oz, L, h, min, s), `lib/food.ts:195-217` (kcal, g,
   servings), `lib/trainers.ts:61-67` (km only, no miles), `lib/workout-log.ts:138-144`, `lib/trainer-week.ts:257-311`,
   `lib/chat.ts:201-207` (call lengths), `lib/days.ts:27-29` (a weekday's first English letter for a chart),
   `lib/plan.ts:129-134` ("Mon, Wed and Fri", a list joined with English "and"). The only `Intl` uses are for time
   zone arithmetic with `en-GB` (`lib/zones.ts:41`, `lib/trainer-week.ts:142`), not for display. Time zone city
   names come from the IANA id in English (`lib/zones.ts:85-88`, `lib/trainer-week.ts:348-350`) and appear in
   sentences such as `Times are in {zoneCity(info.time_zone!)} time` (`app/(app)/book.tsx:382`).
2. **Plurals are chosen in code.** 38 lines outside the owner centre use `=== 1 ?` or `!== 1 ?`
   (`grep -nE "(===|!==) ?1 \?"`), for example `app/(app)/(tabs)/index.tsx:785`, `lib/format.ts:91`,
   `lib/trainer-week.ts:274-275`, `components/comments-sheet.tsx:433`, `lib/food.ts:210`. Some of these choose
   between a name and "your trainers" (`app/(app)/(tabs)/index.tsx:541`, `:556`, `:802`, `:859`), which is a
   different sentence, not a plural. Each table marks such lines "plural in code". Other plurals are chosen by
   other comparisons and are not marked: `lib/book-times.ts:43-48`, `lib/reminders.ts:33-37`,
   `components/day-strip.tsx:46`, `app/(app)/(tabs)/chats.tsx:60`, `:63`.
3. **Sentences built from pieces.** Lists joined with `' · '` after `.filter(Boolean)` (`app/(app)/(tabs)/index.tsx:782-789`,
   `app/(app)/(tabs)/plan.tsx:569-574` and `:861-865`, `app/(app)/trainers/index.tsx:246-248` and `:339-345`,
   `components/session-row.tsx:50-61`, `lib/reminders.ts:48-50`, `components/food-sheet.tsx:151-155`);
   screen-reader labels glued from parts (`app/(app)/(tabs)/plan.tsx:656`, `app/(app)/chat/[id].tsx:680-701`,
   `components/trainer-week.tsx:261`, `components/invite-card.tsx:55`); words changed in case by code
   (`.toLowerCase()` in `components/plan-video.tsx:48`, `:63`, `app/(app)/progress/index.tsx:611`,
   `app/(app)/progress/photos.tsx:194`, `:277`, `:337-338`, `components/scale-choice.tsx:31`,
   `app/(app)/(tabs)/plan.tsx:656`); a word put into a sentence: `${Kind} declined` (`lib/chat.ts:214-227`),
   `${open ? 'Hides' : 'Shows'} the ${more}` (`app/(app)/(tabs)/nutrition.tsx:420`, `:446`),
   `${what} couldn’t be loaded.` (`components/settings-parts.tsx:93`), `Use {name} to open Voltrix.` with
   `name` = "Face ID", "face unlock", "Touch ID", "fingerprint" or "biometrics" (`components/app-lock.tsx:62`,
   `lib/biometrics.ts:13-16`), `Report this ${target.kind}` with kind "post" or "comment"
   (`components/report-sheet.tsx:102`, `:157`).
4. **Stand-in names inside sentences** (the first build's rule was "no stand-in names inside sentences"): "your
   trainer", "Your trainer", "Trainer", "Voltrix member" are put where a name goes, for example
   `app/(app)/(tabs)/index.tsx:731`, `:734`, `:872`, `app/(app)/(tabs)/plan.tsx:405`, `:788`, `:791`,
   `app/(app)/workouts/live.tsx:690`, `:772`, `app/(app)/book.tsx:264-265`, `app/(app)/health.tsx:152`,
   `lib/plan.ts:137`, `lib/sessions.ts:79`, `lib/trainers.ts:143`, `:184`, `lib/book-times.ts:98`,
   `lib/posts.ts:64`, `components/settings-parts.tsx:473`, `:501`.
5. **Texts that come from the server and are shown as they arrive** (they need the server catalogue):
   Voltrix's messages to the person, title and body (`components/notices-list.tsx:90`, `:95`); owner announcements
   (`components/announcement-banner.tsx:81-83`; decision 20: English with optional translations); the health form
   questions (`app/(app)/health.tsx:232`, from `public.health_questions()` in
   `supabase/migrations/20261011120000_round3.sql:2731`); the maintenance message (`components/hold-screen.tsx:96`);
   the suspension reason under "Why" (`components/hold-screen.tsx:112`, `:136-139`); database refusals passed
   through word for word for codes P0001, P0002, 22023 and 42501 (`lib/errors.ts:89-100`, `lib/errors.ts:113-122`,
   with only `'` changed to `’`); food names and brands from Open Food Facts, asked for in English
   (`lib/food.ts:256` asks for `product_name_en`, `lib/food.ts:404` sends `langs=en`, `lib/food.ts:425` limits the
   older search to South Africa). Push notifications, emails and the calendar feed are written on the server and
   are not in this inventory.
6. **Code that reads English text.** `lib/notices.tsx:56-75` swaps English database sentences for a store build
   (coach only; no effect in the client, but it breaks when the server sends another language);
   `lib/errors.ts:12-32` matches English Supabase messages to choose a sentence (fine, it reads the server, not the
   catalogue); `lib/chat.ts:274-279` compares its own output with `'Today'` and `'Yesterday'` and looks for a digit;
   `components/legal/legal-document.tsx:23-27` finds parts and summaries by the English titles "Part A.", "In short"
   and "The short version"; `components/community-rules.tsx:10` finds the block titled "The short version".
7. **South Africa written into the text.** Emergency and crisis numbers shown when the phone's zone is
   `Africa/Johannesburg` (`components/report-sheet.tsx:101`, `:163-178`); the WhatsApp placeholder `082 555 0303`
   (`components/ask-sheet.tsx:115`) and phone check that adds +27 (`lib/trainers.ts:294-317`); example foods
   "Woolworths" and "Weet-Bix" (`app/(app)/nutrition/custom.tsx:194`, `app/(app)/nutrition/search.tsx:168`);
   "South African products show first" (`app/(app)/nutrition/search.tsx:207`); the barcode example `6001234567890`
   (a South African 600 prefix, `components/barcode-scanner.tsx:295`); the legal texts (R1,000, POPIA, South African
   law) in `components/legal/legal-content.ts`.
8. **Menu paths inside sentences** must follow the translated screen titles: "Settings › Notifications"
   (`components/reminder-offer.tsx:28`), "Settings, Notifications" (`components/push-ask.tsx:81`), "Settings ›
   Profile" (`app/(app)/trainers/[id].tsx:372`), "Settings › Calendar link" (`app/(app)/settings/calendar.tsx:25`),
   "Open Settings" and "leave … in Settings" (`app/(app)/trainers/index.tsx:200-202`, `app/(app)/trainers/[id].tsx:540`).
9. **Owner centre stays English** (decision 19), with exceptions other users see: the report reasons
   `REPORT_REASONS` in `lib/owner-rules.ts:203-232`, shown in the report sheet (`components/report-sheet.tsx:15`,
   `:95`), and `NOT_READY` in `lib/owner.ts:9` (`components/report-sheet.tsx:14`, `:52`), both listed under Social;
   and the "This page isn’t available" screen for someone who opens an owner link without being the owner
   (`app/(app)/owner/_layout.tsx:46-48`), quoted under Owner centre.
10. **Legal texts.** `components/legal/legal-content.ts` is identical in both apps and generated from
    `scripts/legal` (`components/legal/legal-content.ts:4-5`). The binding English documents do not change wording
    in this release (DECISIONS.md). The short texts on the acceptance screen (`ACCEPT_SCREEN`, `WHATS_CHANGED`) are
    listed in full under Legal; the long documents are listed by section.
11. **Apostrophes and possessives.** Most text uses `’`, but 10 JSX lines write `&apos;`, which shows a straight
    `'` (`app/(app)/(tabs)/index.tsx:647`, `app/(app)/progress/index.tsx:638`, `app/(app)/posts/new.tsx:166`,
    `app/(app)/settings/index.tsx:125`, `app/(app)/settings/trainer/[id].tsx:128`, `:129`,
    `app/(app)/workouts/live.tsx:661`, `:731`, `components/share-sheet.tsx:109`, `components/today-card.tsx:155`;
    shown here as `'`). English possessives are built around a name in code: `${name}'s` with a straight `'`
    (`app/(app)/stories/[author].tsx:287`, `components/comments-sheet.tsx:622`, `:659`, `components/reel-view.tsx:133`,
    `components/stories-row.tsx:75`) and `{first}’s` (`app/(app)/book.tsx:389`, `components/trainer-week.tsx:187`,
    `components/invite-card.tsx:98`).
12. **Text that leaves the app or is stored.** The message a client copies for a trainer
    (`app/(app)/trainers/[id].tsx:248`), the text shared with a reel link (`lib/share-reel.ts:59`, `:66`), the email
    subjects sent to Voltrix (`components/hold-screen.tsx:159`, `:215`), saved file names
    (`lib/workout-videos.ts:27-28`), and `REEL_MESSAGE` (`lib/social.ts:32`), which is written into the chat
    message in the database (`lib/social.ts:126`) and so is read in the sender's words by the other person.
13. **User-visible text outside `apps/client/src`** (not inventoried line by line): the phone permission prompts in
    `apps/client/app.json:35`, `:49-51`, `:59`, `:65`, `:72-73`, `:80-81`; the app name `apps/client/app.json:3`; the
    web app name and description in `apps/client/public/manifest.webmanifest:3-5`; the web page title placeholder in
    `apps/client/public/index.html:7`.

## Files identical to `apps/coach/src`

133 files are byte-for-byte the same in `apps/coach/src` (checked with `cmp`). They can share one catalogue between the apps. Folder: files.

- `app/(app)/`: `call.tsx`, `rules.tsx`
- `app/(app)/chat/`: `[id].tsx`
- `app/(app)/owner/`: `_layout.tsx`, `activity.tsx`, `announcements.tsx`, `blocked.tsx`, `index.tsx`, `numbers.tsx`, `people.tsx`, `reports.tsx`
- `app/(app)/owner/content/`: `[id].tsx`
- `app/(app)/owner/person/`: `[id].tsx`
- `app/(app)/owner/report/`: `[id].tsx`
- `app/(app)/settings/legal/`: `[doc].tsx`
- `app/(app)/settings/`: `messages.tsx`, `notifications.tsx`, `privacy-policy.tsx`
- `app/(auth)/`: `_layout.tsx`
- `app/`: `+not-found.tsx`, `hold.tsx`, `terms.tsx`
- `components/`: `announcement-banner.tsx`, `avatar.tsx`, `barcode-scanner.tsx`, `calendar-link-page.tsx`, `call-view.tsx`, `call-view.web.tsx`, `change-email.tsx`, `chat-list.tsx`, `chips.tsx`, `comments-sheet.tsx`, `community-rules.tsx`, `count-badge.tsx`, `day-summary.tsx`, `email-code.tsx`, `food-sheet.tsx`, `hold-screen.tsx`, `likers-sheet.tsx`, `line-chart.tsx`, `notices-list.tsx`, `notification-settings.tsx`, `on-video-button.tsx`, `owner-entry.tsx`, `post-menu.tsx`, `privacy-policy.tsx`, `push-ask.tsx`, `reel-card.tsx`, `reel-view.tsx`, `reminder-offer.tsx`, `report-sheet.tsx`, `share-sheet.tsx`, `sheet.tsx`, `sign-out-others.tsx`, `sticky-footer.tsx`, `stories-row.tsx`, `toast.tsx`, `ui.tsx`, `v-mark.tsx`, `verified-badge.tsx`, `video-viewer.tsx`
- `components/legal/`: `legal-content.ts`, `legal-document.tsx`, `legal-reader.tsx`, `terms-gate.tsx`, `terms-notes.tsx`, `update-app.tsx`
- `components/owner/`: `activity.tsx`, `announcements.tsx`, `blocked.tsx`, `content-list.tsx`, `controls.tsx`, `home.tsx`, `numbers.tsx`, `parts.tsx`, `people-list.tsx`, `person-sheets.tsx`, `person-view.tsx`, `remove-sheet.tsx`, `reports.tsx`, `suspend-sheet.tsx`
- `constants/`: `fonts.ts`, `fonts.web.ts`, `motion.ts`
- `lib/`: `account-status.tsx`, `app-active.ts`, `auth-links.ts`, `biometrics.ts`, `biometrics.web.ts`, `calendar-link.ts`, `call-page.ts`, `calls.ts`, `chat-photo.ts`, `chat.ts`, `confirm.ts`, `device.ts`, `device.web.ts`, `email-mode.ts`, `food.ts`, `format.ts`, `fresh-rule.ts`, `gate-events.ts`, `haptics.ts`, `haptics.web.ts`, `health.ts`, `invite-code.ts`, `ionicons.ts`, `ionicons.web.ts`, `leave-guard.ts`, `links.ts`, `media-cache.ts`, `nav.ts`, `news.ts`, `notices.tsx`, `owner-alerts.tsx`, `owner-confirm.ts`, `owner-confirm.web.ts`, `owner-rules.ts`, `owner.ts`, `profile-copy.ts`, `push-choices.ts`, `push-rules.ts`, `push.ts`, `push.web.ts`, `ring.ts`, `sha256.ts`, `share-reel.ts`, `social.ts`, `start-rules.ts`, `terms.tsx`, `web-splash.ts`, `web-splash.web.ts`, `zones.ts`

57 files have the same path in both apps but differ (changed lines from `diff`): `app/(app)/(tabs)/_layout.tsx` (83), `app/(app)/(tabs)/index.tsx` (1843), `app/(app)/(tabs)/reels.tsx` (67), `app/(app)/_layout.tsx` (106), `app/(app)/nutrition/scan.tsx` (43), `app/(app)/owner/controls.tsx` (4), `app/(app)/posts/new.tsx` (9), `app/(app)/reel/[id].tsx` (37), `app/(app)/settings/account.tsx` (15), `app/(app)/settings/appearance.tsx` (2), `app/(app)/settings/calendar.tsx` (31), `app/(app)/settings/help.tsx` (4), `app/(app)/settings/index.tsx` (171), `app/(app)/settings/privacy.tsx` (41), `app/(app)/settings/profile.tsx` (29), `app/(app)/settings/units.tsx` (2), `app/(app)/stories/[author].tsx` (20), `app/(app)/workouts/[id].tsx` (949), `app/(auth)/forgot-password.tsx` (29), `app/(auth)/index.tsx` (228), `app/(auth)/sign-in.tsx` (101), `app/(auth)/sign-up.tsx` (138), `app/_layout.tsx` (47), `app/new-password.tsx` (15), `components/app-lock.tsx` (56), `components/auth-page.tsx` (57), `components/delete-account.tsx` (26), `components/join-call.tsx` (80), `components/logo.tsx` (10), `components/photo-viewer.tsx` (210), `components/session-row.tsx` (201), `components/settings-parts.tsx` (430), `constants/theme.ts` (47), `lib/auth.tsx` (148), `lib/chat-live.tsx` (52), `lib/chat-role.ts` (5), `lib/days.ts` (26), `lib/errors.ts` (48), `lib/location.ts` (16), `lib/media.ts` (4), `lib/notify.ts` (49), `lib/notify.web.ts` (12), `lib/nutrition.ts` (241), `lib/photo.ts` (2), `lib/plan-dates.ts` (142), `lib/posts.ts` (21), `lib/progress.ts` (606), `lib/push-app.ts` (49), `lib/reminders.ts` (17), `lib/root-gates.ts` (74), `lib/rpc.ts` (27), `lib/sessions.ts` (151), `lib/settings-rows.ts` (134), `lib/settings.tsx` (28), `lib/supabase.ts` (4), `lib/units.ts` (28), `lib/workout-videos.ts` (159).

62 files exist only in the client app; each is marked "client only" in its area.

## 1. First run and sign-in

Welcome screen, sign-up, sign-in, password reset, email codes, invite links and codes before sign-in, and the app
lock. Notes: `app/(auth)/sign-in.tsx:129` and `app/(auth)/sign-up.tsx:145` put the email address inside the
sentence; `components/email-code.tsx:308` puts a countdown (`minutesSeconds`, `lib/format.ts:98-101`) inside one;
`lib/errors.ts:19` puts a number into "Use a password of at least $1 characters."; `components/app-lock.tsx:26`,
`:62` and `:66` put the biometric name into sentences (see summary item 3).

#### `apps/client/src/app/_layout.tsx`

differs from `apps/coach/src/app/_layout.tsx` (47 changed lines); texts also in the coach file: 0 of 1. 1 string.

| Line | Text | Where |
|---|---|---|
| 105 | Loading | accessibilityLabel |

#### `apps/client/src/app/(auth)/_layout.tsx`

identical to `apps/coach/src/app/(auth)/_layout.tsx`. No user-visible text.

#### `apps/client/src/app/(auth)/index.tsx`

differs from `apps/coach/src/app/(auth)/index.tsx` (228 changed lines); texts also in the coach file: 1 of 17. 17 strings.

| Line | Text | Where |
|---|---|---|
| 16 | Every booking, with a reminder. | text: |
| 16 | Your sessions | title: |
| 17 | Workouts from your trainer. | text: |
| 17 | Your training | title: |
| 18 | Watch the work add up, week after week. | text: |
| 18 | Your progress | title: |
| 80 | With your personal trainer | text |
| 87 | Rise with your trainer. | text |
| 93 | Your sessions, workouts and food from your trainer, in one calm place. | text |
| 128 | Your trainer’s invite is ready | text |
| 130 | Create your account or sign in, and it opens on Home. | text |
| 136 | Invite code | text |
| 145 | OK | label: |
| 150 | Create your account | title |
| 151 | I already have an account | title |
| 162 | Personal trainer? | lead |
| 163 | Sign in with your Coach login | label |

#### `apps/client/src/app/(auth)/sign-up.tsx`

differs from `apps/coach/src/app/(auth)/sign-up.tsx` (138 changed lines); texts also in the coach file: 18 of 23. 23 strings.

| Line | Text | Where |
|---|---|---|
| 47 | Enter your name. | text: |
| 48 | Enter your email. | text: |
| 49 | Use at least 8 characters. | text: |
| 98 | This email already has a Voltrix account. Sign in with it instead, including a Voltrix Coach login. | text: |
| 135 | Use a different email | label: |
| 143 | Check your email | title |
| 145 | We sent a link to ${email.trim()}. Open it to confirm your account, then sign in. | intro |
| 148 | Sign in | label |
| 148 | Confirmed it? | lead |
| 160 | It’s been more than 15 minutes, so please tick the boxes again. | notice |
| 172 | Create your account | title |
| 177 | Your trainer’s invite is ready. Sign up with any email, and it opens on Home. | text |
| 180 | Use the email your personal trainer has for you, so we can connect you to them. | intro |
| 185 | Create account | title |
| 186 | Sign in | label |
| 186 | Already have an account? | lead |
| 190 | Your name | label |
| 195 | First and last name | placeholder |
| 199 | Email | label |
| 206 | you@example.com | placeholder |
| 212 | Got an invite code from your trainer? Sign up with any email, then enter the code on Home. | text |
| 217 | Password | label |
| 222 | At least 8 characters | placeholder |

#### `apps/client/src/app/(auth)/sign-in.tsx`

differs from `apps/coach/src/app/(auth)/sign-in.tsx` (101 changed lines); texts also in the coach file: 13 of 16. 16 strings.

| Line | Text | Where |
|---|---|---|
| 29 | Confirm your email first. We’ll send you a code to do it. | CONFIRM_BY_CODE = |
| 44 | Enter your email. | text: |
| 45 | Enter your password. | text: |
| 110 | Back to sign in | label: |
| 122 | Welcome back | title |
| 123 | Sign in to your Voltrix account. | intro |
| 129 | We sent a new link to {problem.unconfirmed}. Open it to confirm your account, then sign in. | text |
| 135 | Send a code | label: |
| 135 | Send it again | label: |
| 146 | Sign in | title |
| 147 | Create an account | label |
| 147 | New here? | lead |
| 151 | Email | label |
| 162 | you@example.com | placeholder |
| 171 | Password | label |
| 183 | Forgot password? | label |

#### `apps/client/src/app/(auth)/forgot-password.tsx`

differs from `apps/coach/src/app/(auth)/forgot-password.tsx` (29 changed lines); texts also in the coach file: 12 of 14. 14 strings.

| Line | Text | Where |
|---|---|---|
| 41 | Enter the email you signed up with. | setError() |
| 67 | If ${to} has a Voltrix account, we sent it an 8-digit code. It works for 10 minutes. | intro |
| 72 | Use a different email | label: |
| 80 | Check your email | title |
| 82 | If ${email.trim()} has a Voltrix account, we’ve sent it a link to choose a new password. | intro |
| 85 | Back to sign in | label |
| 94 | Reset your password | title |
| 97 | Enter your email and we’ll send you a link to choose a new password. | intro |
| 98 | Enter your email and we’ll send you a code to choose a new password. | intro |
| 102 | Send code | title |
| 102 | Send reset link | title |
| 103 | Back to sign in | label |
| 107 | Email | label |
| 114 | you@example.com | placeholder |

#### `apps/client/src/app/new-password.tsx`

differs from `apps/coach/src/app/new-password.tsx` (15 changed lines); texts also in the coach file: 7 of 7. 7 strings.

| Line | Text | Where |
|---|---|---|
| 18 | Use at least 8 characters. | setError() |
| 29 | Choose a new password | title |
| 31 | You’ll use it the next time you sign in. | intro |
| 34 | Save password | title |
| 35 | Cancel | title |
| 40 | New password | label |
| 44 | At least 8 characters | placeholder |

#### `apps/client/src/components/auth-page.tsx`

differs from `apps/coach/src/components/auth-page.tsx` (57 changed lines); texts also in the coach file: 0 of 3. 3 strings.

| Line | Text | Where |
|---|---|---|
| 69 | Open mail app | title |
| 72 | Send it again | title |
| 72 | Sent again | title |

#### `apps/client/src/components/email-code.tsx`

identical to `apps/coach/src/components/email-code.tsx`. 19 strings.

| Line | Text | Where |
|---|---|---|
| 23 | That code doesn’t match. Check the 8 digits, or ask for a new one. | WRONG = |
| 24 | That code doesn’t match. Use the code in the newest email. | WRONG_AFTER_NEW = |
| 25 | This code has expired. Ask for a new one. | EXPIRED = |
| 26 | Too many tries. Wait a few minutes, then try again. | TOO_MANY = |
| 27 | Wait a minute, then ask for another code. | WAIT = |
| 28 | Enter all 8 digits from the email. | SHORT = |
| 29 | There’s no code on your clipboard. Copy it from the email first. | EMPTY_CLIPBOARD = |
| 30 | We sent a new code. The one before it no longer works. | NEW_CODE = |
| 245 | 8-digit code | text |
| 286 | 8-digit code from the email | accessibilityLabel |
| 302 | Sending a new code… | text |
| 308 | You can ask again in ${minutesSeconds(entry.secondsLeft)} | text |
| 313 | Send a new code | label |
| 318 | Paste | label |
| 324 | Open mail app | label |
| 329 | Got a link instead? Open it on this phone. | text |
| 356 | Check your email | title |
| 361 | Confirm | title |
| 371 | We sent an 8-digit code to ${email}. It works for 10 minutes. | returned by sentTo() |

#### `apps/client/src/lib/auth-links.ts`

identical to `apps/coach/src/lib/auth-links.ts`. 7 strings.

| Line | Text | Where |
|---|---|---|
| 51 | Links in our emails work once, for a short time. Go to Sign in to get a new one. | notice() |
| 51 | This link has expired | notice() |
| 70 | Sign in as the account in this link? | confirm() |
| 71 | You’re signed in as ${current.user.email ?? 'someone else'}. This link is for ${checked.user.email ?? 'another account'}. Switch only if you asked for this email yourself. | confirm() |
| 72 | Switch account | confirm() |
| 105 | It may have expired or been used already. Go to Sign in to get a new one. | notice() |
| 105 | This link didn’t work | notice() |

#### `apps/client/src/app/+native-intent.ts`

client only. No user-visible text.

#### `apps/client/src/app/i/[...code].tsx`

client only. No user-visible text.

#### `apps/client/src/app/i/index.tsx`

client only. No user-visible text.

#### `apps/client/src/components/invite-paste.tsx`

client only. 4 strings.

| Line | Text | Where |
|---|---|---|
| 28 | No invite code on your clipboard. Copy it from your trainer’s message, then tap Paste. | NOTHING_TO_PASTE = |
| 86 | Have an invite? | text |
| 103 | Paste | label |
| 103 | Have an invite? | lead |

#### `apps/client/src/components/link-invite.tsx`

client only. 1 string.

| Line | Text | Where |
|---|---|---|
| 47 | OK | label: |

#### `apps/client/src/lib/invite-link.ts`

client only. 1 string.

| Line | Text | Where |
|---|---|---|
| 12 | This invite link isn’t complete. Ask your trainer to send it again. | BROKEN_INVITE = |

#### `apps/client/src/lib/invite-code.ts`

identical to `apps/coach/src/lib/invite-code.ts`. No user-visible text.

#### `apps/client/src/lib/pending-invite.ts`

client only. No user-visible text.

#### `apps/client/src/lib/install-referrer.ts`

client only. No user-visible text.

#### `apps/client/src/lib/install-referrer.web.ts`

client only. No user-visible text.

#### `apps/client/src/lib/auth.tsx`

differs from `apps/coach/src/lib/auth.tsx` (148 changed lines). No user-visible text.

#### `apps/client/src/lib/email-mode.ts`

identical to `apps/coach/src/lib/email-mode.ts`. No user-visible text.

#### `apps/client/src/lib/root-gates.ts`

differs from `apps/coach/src/lib/root-gates.ts` (74 changed lines). `lib/root-gates.ts:68` already plans the language picker as the first gate ("WP0b"). No user-visible text.

#### `apps/client/src/lib/start-rules.ts`

identical to `apps/coach/src/lib/start-rules.ts`. No user-visible text.

#### `apps/client/src/lib/profile-copy.ts`

identical to `apps/coach/src/lib/profile-copy.ts`. No user-visible text.

#### `apps/client/src/components/app-lock.tsx`

differs from `apps/coach/src/components/app-lock.tsx` (56 changed lines); texts also in the coach file: 3 of 8. 8 strings.

| Line | Text | Where |
|---|---|---|
| 26 | Face ID or fingerprint | useState() |
| 44 | Unlock Voltrix | confirmIdentity() |
| 50 | Unlock Voltrix | confirmIdentity() |
| 59 | Locked | text |
| 62 | Use {name} to open Voltrix. | text |
| 66 | Unlock with ${name} | accessibilityLabel |
| 66 | Unlock | title |
| 67 | Sign in with password instead | title |

#### `apps/client/src/lib/biometrics.ts`

identical to `apps/coach/src/lib/biometrics.ts`. The names are put into sentences in `components/app-lock.tsx` and `components/settings-parts.tsx`. 6 strings.

| Line | Text | Where |
|---|---|---|
| 13 | Face ID | returned by biometricName() |
| 13 | face unlock | returned by biometricName() |
| 15 | Touch ID | returned by biometricName() |
| 15 | fingerprint | returned by biometricName() |
| 16 | biometrics | returned by biometricName() |
| 21 | Cancel | cancelLabel: |

#### `apps/client/src/lib/biometrics.web.ts`

identical to `apps/coach/src/lib/biometrics.web.ts`. No user-visible text.


## 2. Home

The tab bar, the screen titles of the app's stack, the Home tab and its cards. Notes: the greeting
(`app/(app)/(tabs)/index.tsx:94-96`) is joined to the first name with a comma (`:599`); the book card subtitle is
built from pieces (`:782-789`); the next-session card's screen-reader label is glued from five values (`:956`).

#### `apps/client/src/app/(app)/(tabs)/_layout.tsx`

differs from `apps/coach/src/app/(app)/(tabs)/_layout.tsx` (83 changed lines); texts also in the coach file: 2 of 5. 5 strings.

| Line | Text | Where |
|---|---|---|
| 128 | Home | title: |
| 129 | Plan | title: |
| 130 | Nutrition | title: |
| 134 | Chats | title: |
| 142 | Reels | title: |

#### `apps/client/src/app/(app)/_layout.tsx`

differs from `apps/coach/src/app/(app)/_layout.tsx` (106 changed lines); texts also in the coach file: 19 of 26. Screen titles of the stack, shown in the header and read by screen readers. 26 strings.

| Line | Text | Where |
|---|---|---|
| 48 | Back | headerBackTitle: |
| 61 | Back | title: |
| 63 | Trainers | title: |
| 64 | Trainer | title: |
| 65 | Settings | title: |
| 66 | Profile | title: |
| 67 | Notifications | title: |
| 68 | Workouts and units | title: |
| 69 | Appearance | title: |
| 70 | Privacy and blocked people | title: |
| 71 | Account and password | title: |
| 72 | Messages from Voltrix | title: |
| 73 | Help | title: |
| 74 | Calendar link | title: |
| 75 | Book a session | title: |
| 76 | Health form | title: |
| 78 | Workout | title: |
| 80 | Workout | title: |
| 81 | History | title: |
| 82 | Workout | title: |
| 83 | Progress | title: |
| 84 | Progress photos | title: |
| 85 | Weekly check-in | title: |
| 86 | Habits | title: |
| 100 | New post | title: |
| 101 | Community Rules | title: |

#### `apps/client/src/app/(app)/(tabs)/index.tsx`

differs from `apps/coach/src/app/(app)/(tabs)/index.tsx` (1843 changed lines); texts also in the coach file: 13 of 69. 69 strings.

| Line | Text | Where |
|---|---|---|
| 94 | Good morning | returned by greeting() |
| 95 | Good afternoon | returned by greeting() |
| 96 | Good evening | returned by greeting() |
| 337 | Could not load everything. Check your internet connection. | failed = |
| 568 | The trainer | firstOf() |
| 570 | Withdraw your request? | confirm() |
| 571 | ${who} won’t see it any more. You can ask again later. | confirm() |
| 572 | Withdraw | confirm() |
| 577 | ${who} has answered already. | toast() |
| 577 | Request withdrawn. | toast() |
| 581 | Couldn’t withdraw. Check your connection and try again. | plainError() |
| 599 | ${greeting()}${firstName ? `, ${firstName}` : ''} | title |
| 600 | Settings | label |
| 619 | Try again | label: |
| 627 | Try again | label: |
| 628 | Your account details could not be loaded. Check your connection. | text |
| 645 | Trainer account | text |
| 647 | You're in with your trainer account | text |
| 649 | Post stories and reels, and see Voltrix the way your clients do. Your clients and calendar stay in Voltrix Coach. | text |
| 653 | Training with someone yourself? When a trainer adds you as a client with {session?.user.email}, their invite shows up here for you to accept. | text |
| 658 | Check again | title |
| 668 | Request sent to {trainerTitle(data.ask)} | text |
| 670 | {firstOf(data.ask, 'Your trainer')} sees it in Voltrix Coach. You’ll see the answer here. | text |
| 674 | Withdraw | label |
| 686 | Get started | text |
| 688 | Connect with your trainer | text |
| 690 | Your trainer can send you an invite code on WhatsApp, or add you in Voltrix Coach with this email. Their invite shows up here. | text |
| 696 | Check again | title |
| 715 | Try again | label: |
| 716 | Your sessions could not be loaded. | text |
| 728 | No session booked | title |
| 731 | Book a time with ${bookFirst ?? 'your trainer'}. | message |
| 733 | Your next session shows here. | message |
| 734 | ${soleFirst ?? 'Your trainer'} books your sessions. | message |
| 738 | Book | title |
| 748 | Coming up | title |
| 750 | See all | label: |
| 775 | Book another session${bookFirst ? ` with ${bookFirst}` : ''} | accessibilityLabel |
| 780 | Book another session | text |
| 783 | with ${bookFirst} | part of a list joined in code |
| 783 | with your trainers | part of a list joined in code |
| 785 | ${bookPack.sessions_left} ${bookPack.sessions_left === 1 ? 'session' : 'sessions'} left on your pack | part of a list joined in code · plural in code |
| 802 | Waiting for ${[...waitingFirsts][0]} | title · plural in code |
| 802 | Waiting for an answer | title · plural in code |
| 810 | ${shortDate(start)} · ${timeRange(start, end)} | title |
| 812 | Waiting for ${firstOf(r)} · asked ${ago(new Date(r.created_at))} | subtitle |
| 814 | Opens the request | accessibilityHint |
| 832 | Tell ${healthWho} about your health | text |
| 832 | Tell your trainers about your health | text |
| 834 | Not now | label |
| 837 | 8 questions, about 2 minutes. It helps {healthWho ?? 'them'} plan your training safely. | text |
| 840 | Fill in | title |
| 853 | Done this month | label: |
| 854 | Booked ahead | label: |
| 859 | Your trainer | title · plural in code |
| 859 | Your trainers | title · plural in code |
| 867 | Paused | label |
| 872 | Message ${t.trainer_name \|\| t.business_name \|\| 'your trainer'} | label |
| 892 | Trainers on Voltrix | title |
| 892 | See all | label: |
| 925 | I have an invite code | title |
| 946 | Video call | place = |
| 956 | Next session, ${when}, ${timeRange(start, end)} with ${name}${place ? `, ${place}` : ''} | accessibilityLabel |
| 957 | Opens your sessions | accessibilityHint |
| 961 | Next session | text |
| 1040 | Copied | title |
| 1040 | Copy | title |
| 1044 | Copy your email | accessibilityLabel |
| 1044 | Email copied | accessibilityLabel |

#### `apps/client/src/components/today-card.tsx`

client only. 52 strings.

| Line | Text | Where |
|---|---|---|
| 93 | Couldn’t add water. Check your connection. | setWaterError() |
| 97 | – | water = |
| 98 | ${formatNumber(waterValue(targets.water_ml, unit))} ${waterUnit(unit)} | waterGoal = |
| 99 | – | steps = |
| 102 | – | sleep = |
| 105 |  of ${goal} | returned by of() |
| 106 | 250 ml | stepLabel = |
| 106 | 8 oz | stepLabel = |
| 110 | Water | title |
| 114 | Water, ${water}${of(waterGoal)} | label |
| 116 | +${stepLabel} | title |
| 121 | Add ${stepLabel} of water | accessibilityLabel |
| 129 | Steps | title |
| 133 | Steps, ${steps}${of(stepsGoal)} | label |
| 139 | Sleep | title |
| 143 | Sleep, ${sleepMinutes !== null ? sleep : 'not logged'}${of(sleepGoal)} | label |
| 151 | Today | title |
| 155 | Couldn't load today's workouts. | text |
| 170 | See all ${due.length} workouts | title |
| 179 | Nothing planned for today. | message |
| 179 | Rest day | title |
| 210 | Weekly check-in | title |
| 211 | How did your week go? | subtitle |
| 219 | New reply from ${reply.trainer_name} | title |
| 220 | On your weekly check-in | subtitle |
| 232 | Progress | label: |
| 233 | Habits | label: |
| 234 | History | label: |
| 257 | Workout saved | text |
| 264 | Discard workout? | confirm() |
| 265 | It’s too old to save, so it will be removed from this phone. | confirm() |
| 266 | Discard | confirm() |
| 292 | Too old to save | text |
| 294 | This workout from {weekdayDayMonth(workout.day)} is too old to save. | text |
| 296 | Discard | title |
| 304 | Workout not saved yet | text |
| 306 | {workout.name} · {done === 1 ? '1 set' : `${done} sets`} | text · plural in code |
| 309 | Save now | title |
| 323 | Continue | title |
| 325 | Workout in progress | text |
| 331 | {done} of {total} sets | text |
| 358 | ${item.workout_name}, from ${trainerLabel(item)}${done ? ', done today' : ''} | accessibilityLabel |
| 367 | From {trainerLabel(item)} | text |
| 371 | In progress | label |
| 373 | Done | label |
| 376 | Start | title |
| 379 | Start ${item.workout_name} | accessibilityLabel |
| 393 | ${formatNumber(-left)} kcal over | text = |
| 393 | ${formatNumber(left)} kcal left | text = |
| 397 | Calories: ${text} of ${formatNumber(target)} | accessibilityLabel |
| 407 | of {formatNumber(target)} | text |
| 456 | / {goal} | text |

#### `apps/client/src/components/answer-notice.tsx`

client only. 6 strings.

| Line | Text | Where |
|---|---|---|
| 94 | Your trainer | first = |
| 97 | ${shortDate(at)} at ${time24(at)} | when = |
| 97 | that time | when = |
| 109 | See sessions | label: |
| 117 | Book | label: |
| 126 | Trainers | label: |

#### `apps/client/src/components/to-start.tsx`

client only. No user-visible text.

#### `apps/client/src/components/count-badge.tsx`

identical to `apps/coach/src/components/count-badge.tsx`. "99+" is a number format. 1 string.

| Line | Text | Where |
|---|---|---|
| 17 | 99+ | text |

#### `apps/client/src/lib/today.ts`

client only. No user-visible text.

#### `apps/client/src/lib/news.ts`

identical to `apps/coach/src/lib/news.ts`. No user-visible text.

#### `apps/client/src/lib/visits.ts`

client only. No user-visible text.

#### `apps/client/src/lib/nav.ts`

identical to `apps/coach/src/lib/nav.ts`. No user-visible text.


## 3. Plan

The Plan tab (workouts and sessions views), programs and the plan's weekday and muscle-group words. Notes:
`lib/plan.ts:79-87` has its own weekday names; `lib/plan.ts:129-134` joins day names with "and";
`app/(app)/(tabs)/plan.tsx:829` swaps spaces for no-break spaces and puts word joiners around the dash in code.

#### `apps/client/src/app/(app)/(tabs)/plan.tsx`

client only. 75 strings.

| Line | Text | Where |
|---|---|---|
| 68 | Past | past: |
| 68 | Upcoming | upcoming: |
| 188 | Could not load your plan. Check your internet connection. | setError() |
| 190 | Could not load everything. Check your internet connection. | setError() |
| 270 | Plan | title |
| 273 | Workouts | label: |
| 274 | Sessions | label: |
| 282 | Try again | label: |
| 329 | Workout history | label: |
| 340 | Find a trainer | title |
| 343 | Message your trainers | title |
| 349 | Message ${firstName(name)} | title |
| 371 | Nothing planned this week | title |
| 371 | Rest week | title |
| 374 | ${item.program_name \|\| 'Your program'} carries on ${when}. | message |
| 375 | ${item.program_name \|\| item.workout_name} starts ${when}. | message |
| 404 | No workouts yet | title |
| 405 | When ${single ?? 'your trainer'} adds workouts to your plan, they show up here, day by day. | message |
| 412 | Your workouts and personal bests | subtitle |
| 438 | Today | day: |
| 455 | Any | day: |
| 461 | Until ${shortDate(dateOf(item.ends_on))} | until: |
| 475 | Today · ${dayMonth(today)} | title |
| 492 | Rest day | title |
| 493 | Nothing planned for today. Enjoy your rest day. | message |
| 501 | This week | text |
| 504 | ${progress.done} of ${progress.planned} done | text |
| 525 | Last week | where = |
| 525 | Week ${week} of ${weeks} | where = |
| 530 | Program${from ? ` from ${from}` : ''}: ${program.name}. ${where}, ends ${longDate(ends)}. | accessibilityLabel |
| 533 | Program | text |
| 533 | Program · From ${from} | text |
| 539 | ${where} · ends ${shortDate(ends)} | text |
| 554 | ${item.program_name} · Week ${week} | returned by programLine() |
| 569 | ${item.exercise_count} exercises | part of a list joined in code · plural in code |
| 569 | 1 exercise | part of a list joined in code · plural in code |
| 570 | With ${trainerLabel(item)} | part of a list joined in code |
| 578 | ${item.workout_name}${done ? ', done today' : ''} | accessibilityLabel |
| 582 | Start | title |
| 586 | Start ${item.workout_name} | accessibilityLabel |
| 600 | Done | label |
| 605 | “{item.note}” | text |
| 648 | Rest | title |
| 656 | ${day === 'Today' ? 'Today' : `${day} ${date}`}: ${item.workout_name}${until ? `, ${until.toLowerCase()}` : ''}${done ? ', done' : ''} | accessibilityLabel |
| 739 | Book a session | text |
| 739 | Book with ${bookFirst} | text |
| 741 | Pick a time that suits you. | text |
| 741 | Pick a trainer and a time that suits you. | text |
| 743 | Book a session | title |
| 750 | Waiting for an answer | title |
| 765 | Not booked | title |
| 783 | Nothing booked | title |
| 786 | Your sessions with ${single} are paused. Sessions ${single} books for you show here. | message |
| 788 | Sessions you book, or ${single ?? 'your trainer'} books for you, show here. | message |
| 790 | Your booked sessions show here. | message |
| 791 | Sessions ${single ?? 'your trainer'} books for you show here. | message |
| 795 | Book a session | title |
| 803 | Finished sessions show up here. | message |
| 803 | No past sessions | title |
| 826 | asked ${ago(new Date(request.created_at))} | asked = |
| 827 | With ${firstOf(request)} · ${asked} | subtitle = |
| 829 | ${shortDate(start).replace(/ /g, '\u00a0')} · ${timeRange(start, end).replace('–', '\u2060–\u2060')} | title = |
| 830 | Declined | pill = |
| 830 | Expired | pill = |
| 830 | Waiting | pill = |
| 840 | ${title}, ${subtitle}, ${pill} | accessibilityLabel |
| 841 | Opens the request | accessibilityHint |
| 856 | Pack ended ${dayMonth(ends)} | title = |
| 858 | Pack used up | title = |
| 859 | Your pack · ${p.sessions_left} of ${p.sessions_total} left | title = |
| 861 | ${p.used} of ${p.sessions_total} used | part of a list joined in code |
| 861 | ends ${dayMonth(ends)} | part of a list joined in code |
| 861 | no end date | part of a list joined in code |
| 862 | with ${firstOf(p)} | part of a list joined in code |
| 887 | ${title}, ${details} | accessibilityLabel |

#### `apps/client/src/lib/plan.ts`

client only. 36 strings.

| Line | Text | Where |
|---|---|---|
| 80 | Monday | long: |
| 80 | Mon | short: |
| 81 | Tuesday | long: |
| 81 | Tue | short: |
| 82 | Wednesday | long: |
| 82 | Wed | short: |
| 83 | Thursday | long: |
| 83 | Thu | short: |
| 84 | Friday | long: |
| 84 | Fri | short: |
| 85 | Saturday | long: |
| 85 | Sat | short: |
| 86 | Sunday | long: |
| 86 | Sun | short: |
| 90 | Chest | chest: |
| 91 | Back | back: |
| 92 | Shoulders | shoulders: |
| 93 | Arms | arms: |
| 94 | Legs | legs: |
| 95 | Glutes | glutes: |
| 96 | Core | core: |
| 97 | Full body | full_body: |
| 98 | Cardio | cardio: |
| 102 | Bodyweight | none: |
| 103 | Barbell | barbell: |
| 104 | Dumbbell | dumbbell: |
| 105 | Kettlebell | kettlebell: |
| 106 | Machine | machine: |
| 107 | Cable | cable: |
| 108 | Band | band: |
| 109 | Other | other: |
| 130 | Any day | returned by daysLabel() |
| 131 | Every day | returned by daysLabel() |
| 133 | ${names.slice(0, -1).join(', ')} and ${names.at(-1)} | returned by daysLabel() · plural in code |
| 137 | Your trainer | returned by trainerLabel() |
| 197 | Program | name: |

#### `apps/client/src/lib/plan-dates.ts`

differs from `apps/coach/src/lib/plan-dates.ts` (142 changed lines). No user-visible text.


## 4. Workouts and live workout

A workout's page, the live workout, saving, history and personal bests, a logged workout, the rest timer and
workout videos. Notes: set and rep lines use `×` and `·` (`components/exercise-card.tsx:39-56`,
`app/(app)/workouts/[id].tsx:293-299`); the trainer's own weight text is parsed for "kg"/"lb" in English
(`lib/active-workout.ts:240-246`); the saved video's file name is `Voltrix - {name}.mp4` (`lib/workout-videos.ts:27-28`).

#### `apps/client/src/app/(app)/workouts/[id].tsx`

differs from `apps/coach/src/app/(app)/workouts/[id].tsx` (949 changed lines); texts also in the coach file: 2 of 30. 30 strings.

| Line | Text | Where |
|---|---|---|
| 91 | This workout is no longer in your plan. | setError() |
| 100 | Could not load this workout. | plainError() |
| 137 | Undo | confirm() |
| 137 | Undo done today? | confirm() |
| 137 | Your logged workout stays in your history. | confirm() |
| 152 | That didn’t save. Check your connection and try again. | saveError() |
| 164 | Workout unavailable | title |
| 166 | Back to your plan | title |
| 169 | Loading | accessibilityLabel |
| 185 | ${exercises.length} exercises | count = · plural in code |
| 185 | 1 exercise | count = · plural in code |
| 198 | From ${trainer} · ${daysLabel(item.weekdays)}${item.weekdays.length ? '' : ', once a week'} | text |
| 206 | From {first} | text |
| 215 | Workout video | label |
| 224 | No exercises yet | title |
| 225 | ${first} hasn’t added exercises to this workout yet. | message |
| 249 | Continue workout | title |
| 257 | Done today | text |
| 259 | Nice work. {first} can see it. | text |
| 262 | Undo | title |
| 267 | Start workout | title |
| 272 | Start ${item.workout_name} | accessibilityLabel |
| 274 | Just tick it off | title |
| 278 | Log your sets | title |
| 293 | ${ex.sets} sets | parts = · plural in code |
| 293 | ${ex.sets} × ${ex.reps} | parts = · plural in code |
| 293 | 1 set | parts = · plural in code |
| 296 | ${w.value} (${w.also}) | parts.push() |
| 298 | ${restLabel(ex.rest_seconds)} rest | parts.push() |
| 343 | Demo video | label |

#### `apps/client/src/app/(app)/workouts/live.tsx`

client only. 54 strings.

| Line | Text | Where |
|---|---|---|
| 386 | Check your connection and try again. | setProblem() |
| 476 | Rest over | AccessibilityInfo.announceForAccessibility() |
| 486 | Discard | confirm() |
| 486 | Discard workout? | confirm() |
| 486 | The sets you ticked won’t be saved. | confirm() |
| 498 | Discard | confirm() |
| 498 | Discard workout? | confirm() |
| 498 | The sets you ticked in ${stored.name} won’t be saved. | confirm() |
| 508 | Workout | title: |
| 524 | Workout saved | text |
| 530 | Ticked off in your plan | text |
| 538 | Minute | label: · plural in code |
| 538 | Minutes | label: · plural in code |
| 540 | ${Math.floor(saved.minutes / 60)}:${String(saved.minutes % 60).padStart(2, '0')} | value: |
| 541 | Hours | label: |
| 544 | Set | label: · plural in code |
| 544 | Sets | label: · plural in code |
| 549 | ${unit} lifted | label: |
| 550 | ${formatNumber(volume)} ${unit} lifted | spoken: |
| 557 | New bests | title |
| 575 | Done | title |
| 596 | No workout in progress | title |
| 597 | Start one from your plan. | message |
| 598 | Go to your plan | title |
| 604 | Couldn’t load this workout | title |
| 605 | Check your connection and try again. | message |
| 608 | Try again | title |
| 621 | Not in your plan any more | title |
| 622 | Your trainer has taken this workout out of your plan. | message |
| 623 | Go to your plan | title |
| 629 | No exercises yet | title |
| 630 | Your trainer hasn’t added exercises to this workout yet. | message |
| 636 | Workout in progress | text |
| 639 | Finish or discard it before you start another one. | text |
| 641 | Continue it | title |
| 643 | Discard it and start ${phase.nextName ?? 'this workout'} | title |
| 659 | Too old to save | text |
| 661 | This workout from {weekdayDayMonth(workout.day)} is more than a week old, so it can't be saved. | text |
| 663 | Discard | title |
| 684 | Using the copy of this workout saved on this phone. | text |
| 690 | Note from {workout.trainerName ?? 'your trainer'} | text |
| 709 | Discard workout | title |
| 731 | Your workout isn't saved yet. | text |
| 734 | Save workout | title |
| 741 | Keep logging | title |
| 753 | Finish workout | title |
| 767 | Finish workout | title |
| 769 | {done} of {total} sets ticked · {soFar} | text |
| 772 | Note for ${workout.trainerName?.trim().split(' ')[0] \|\| 'your trainer'} (optional) | label |
| 783 | 1 set isn’t ticked off. It won’t be saved. | text |
| 784 | ${unticked} sets aren’t ticked off. They won’t be saved. | text |
| 788 | Save workout | title |
| 791 | Tick all and save | title |
| 808 | Loading | accessibilityLabel |

#### `apps/client/src/app/(app)/workouts/history.tsx`

client only. 21 strings.

| Line | Text | Where |
|---|---|---|
| 41 | Workouts | label: |
| 42 | Personal bests | label: |
| 79 | Couldn’t load your workouts. Check your connection and try again. | setError() |
| 113 | Couldn’t load older workouts. Check your connection and try again. | setError() |
| 129 | Try again | label: |
| 142 | No workouts yet | title |
| 143 | Start one from your plan and it shows up here. | message |
| 152 | Load more | title |
| 162 | No personal bests yet | title |
| 163 | Finish a workout and your bests show up here. | message |
| 168 | Recent new bests | title |
| 192 | Every exercise | title |
| 203 | Heaviest {formatWeight(b.best_weight_kg, unit)} {b.best_weight_reps ? ` × ${b.best_weight_reps}` : ''} {b.best_weight_on ? ` · ${dayMonth(b.best_weight_on)}` : ''} | text |
| 210 | Best one-rep max (estimated) {formatEstimate(b.best_e1rm_kg, unit)} | text |
| 214 | Most reps {formatNumber(b.most_reps)} | text |
| 217 | Done {b.times_done === 1 ? 'once' : `${b.times_done} times`} {b.last_done_on ? ` · last ${dayMonth(b.last_done_on)}` : ''} | text · plural in code |
| 227 | The one-rep max is what you could likely lift once, worked out from your sets. | text |
| 254 | ${sets} sets | ?.map() · plural in code |
| 254 | 1 set | ?.map() · plural in code |
| 262 | ${newBests} new bests | label · plural in code |
| 262 | 1 new best | label · plural in code |

#### `apps/client/src/app/(app)/workouts/log/[id].tsx`

client only. 22 strings.

| Line | Text | Where |
|---|---|---|
| 42 | ${weight} × ${formatNumber(set.reps)} | returned by setText() |
| 44 | ${formatNumber(set.reps)} reps | returned by setText() · plural in code |
| 44 | 1 rep | returned by setText() · plural in code |
| 81 | Delete this workout? | confirm() |
| 82 | It’s removed from your history and personal bests. The tick on your plan stays; untick it there if you want. | confirm() |
| 83 | Delete | confirm() |
| 92 | That didn’t delete. Check your connection and try again. | saveError() |
| 100 | Workout | title: |
| 104 | Couldn’t load this workout | title |
| 105 | Check your connection and try again. | message |
| 106 | Try again | title |
| 111 | Workout not found | title |
| 112 | It may have been deleted. Your other workouts are in your history. | message |
| 133 | Workout | title: |
| 139 | {weekdayDayMonth(log.day)} · {clockTime(log.started_at)}–{clockTime(log.finished_at)} · {durationLabel(log.started_at, log.finished_at)} | text |
| 146 | Your note | text |
| 152 | New bests | title |
| 170 | Sets | title |
| 177 | New best | label |
| 193 | Set {set.set_number} ✓ | text |
| 203 | Delete workout | title |
| 214 | Loading | accessibilityLabel |

#### `apps/client/src/components/exercise-card.tsx`

client only. 35 strings.

| Line | Text | Where |
|---|---|---|
| 39 | ${weight} × ${s.reps} | returned |
| 42 | ✓ | returned |
| 44 |  reps | suffix = |
| 44 |  ${unit} | suffix = |
| 45 | Last time (${dayMonth(last.day)}): ${sets.join(' · ')}${suffix} | returned by lastTimeLine() |
| 50 | ${target.sets} × ${target.reps} | parts = |
| 53 | ${weight.value} (${weight.also}) | parts.push() |
| 55 | No rest | parts.push() |
| 55 | Rest ${restLabel(exercise.restSeconds)} | parts.push() |
| 83 | – | repsPlaceholder = |
| 130 | How to do ${exercise.name} | label |
| 144 | Last time’s numbers couldn’t be loaded. | text |
| 145 | First time: today sets your baseline. | text |
| 185 | Add set | title |
| 189 | Add a set to ${exercise.name} | accessibilityLabel |
| 196 | Remove set | title |
| 200 | Remove the last set of ${exercise.name} | accessibilityLabel |
| 210 | Demo video | label |
| 221 | Set | text |
| 228 | Reps | text |
| 261 | – | placeholder: |
| 264 | ${name}, set ${number} weight in ${unit} | accessibilityLabel: |
| 274 | ${name}, set ${number} reps | accessibilityLabel: |
| 293 | Set {number} of {of} | text |
| 296 | Weight | label |
| 298 | Less weight for set ${number} | less |
| 299 | More weight for set ${number} | more |
| 310 | Reps | label |
| 312 | One rep fewer for set ${number} | less |
| 313 | One rep more for set ${number} | more |
| 325 | Log set | title |
| 327 | Log set ${number} of ${name} | accessibilityLabel |
| 420 | × | text |
| 434 | ${name}, set ${number} done | accessibilityLabel |
| 450 | New best | label |

#### `apps/client/src/components/rest-timer.tsx`

client only. 8 strings.

| Line | Text | Where |
|---|---|---|
| 24 | ${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} | returned by clock() |
| 57 | Rest over | text |
| 62 | Rest | text |
| 72 | +15 s | title |
| 75 | Add 15 seconds | accessibilityLabel |
| 80 | Skip | title |
| 83 | Skip rest | accessibilityLabel |
| 91 | Rest sound | accessibilityLabel |

#### `apps/client/src/components/elapsed-clock.tsx`

client only. 3 strings.

| Line | Text | Where |
|---|---|---|
| 12 | ${hours}:${String(minutes).padStart(2, '0')}:${seconds} | returned by elapsed() |
| 13 | ${String(minutes).padStart(2, '0')}:${seconds} | returned by elapsed() |
| 29 | Time so far | accessibilityLabel |

#### `apps/client/src/components/plan-video.tsx`

client only. 11 strings.

| Line | Text | Where |
|---|---|---|
| 12 | Voltrix needs permission to add videos to your phone. Allow it in your phone settings, then try again. | DENIED = |
| 35 | Saved to your downloads | text: |
| 35 | Saved to your phone | text: |
| 38 | The video could not be saved. Check your connection and try again. | text: |
| 48 | Play ${label.toLowerCase()} | accessibilityLabel |
| 63 | Download ${label.toLowerCase()} | accessibilityLabel |
| 63 | Save ${label.toLowerCase()} to phone | accessibilityLabel |
| 78 | Download | text |
| 78 | Downloading… | text |
| 78 | Save to phone | text |
| 78 | Saving… | text |

#### `apps/client/src/components/video-viewer.tsx`

identical to `apps/coach/src/components/video-viewer.tsx`. 3 strings.

| Line | Text | Where |
|---|---|---|
| 60 | Close video | accessibilityLabel |
| 64 | Video | text |
| 88 | Workout video | accessibilityLabel |

#### `apps/client/src/lib/active-workout.ts`

client only. 2 strings.

| Line | Text | Where |
|---|---|---|
| 412 | Check the weight and reps in the sets you ticked. | CHECK_SETS = |
| 437 | Tick off at least one set to save the workout. | new FinishError() |

#### `apps/client/src/lib/workout-log.ts`

client only. 8 strings.

| Line | Text | Where |
|---|---|---|
| 113 |  × ${record.reps} | reps = |
| 114 | Heaviest: ${formatWeight(record.value, unit)}${reps} (was ${formatWeight(record.previous, unit)}) | returned by recordLabel() |
| 117 | Best one-rep max (estimated): ${formatEstimate(record.value, unit)} (was ${formatEstimate(record.previous, unit)}) | returned by recordLabel() |
| 119 | Most reps: ${formatNumber(record.value)} (was ${formatNumber(record.previous)}) | returned by recordLabel() |
| 140 | – | returned by durationLabel() |
| 141 | ${minutes} min | returned by durationLabel() |
| 143 | ${Math.floor(minutes / 60)} h ${String(rest).padStart(2, '0')} min | returned by durationLabel() |
| 143 | ${minutes / 60} h | returned by durationLabel() |

#### `apps/client/src/lib/rest-timer.ts`

client only. No user-visible text.

#### `apps/client/src/lib/workout-videos.ts`

differs from `apps/coach/src/lib/workout-videos.ts` (159 changed lines); texts also in the coach file: 1 of 3. 3 strings.

| Line | Text | Where |
|---|---|---|
| 15 | This video could not be loaded. Try again in a moment. | new Error() |
| 27 | Workout video | clean = |
| 28 | Voltrix - ${clean}.${extension} | returned by videoFileName() |

#### `apps/client/src/lib/save-video.ts`

client only. No user-visible text.

#### `apps/client/src/lib/save-video.web.ts`

client only. No user-visible text.

#### `apps/client/src/lib/serial.ts`

client only. No user-visible text.


## 5. Sessions and booking

Booking a session, the trainer's week, open times, requests waiting for an answer, session rows and the session
sheet, cancelled sessions, reminders and time zones. Notes: `lib/book-times.ts:5-6` and `lib/trainer-week.ts:43-44`
have their own weekday and month names; `lib/trainer-week.ts:356-370` builds "… trains in London time, 1 hour
behind you" from pieces; `lib/reminders.ts:16-22` and `:33-37` write lead times by hand.

#### `apps/client/src/app/(app)/book.tsx`

client only. 45 strings.

| Line | Text | Where |
|---|---|---|
| 214 |  your time | yours = |
| 215 | Booked. See you ${shortDate(at)} at ${time24(at)}${yours}. | toast() |
| 219 | Request sent. ${first} will answer soon. | toast() |
| 225 | That didn’t book. Check your connection and try again. | plainError() |
| 245 | Try again | label: |
| 246 | Couldn’t load your trainer’s open times. | text |
| 256 | This isn’t available yet | title |
| 257 | Booking in the app arrives with the next update of Voltrix. Message your trainer to book. | message |
| 264 | Your trainer | name = |
| 265 | your trainer | firstOf() |
| 265 | your trainer | first = |
| 278 | Message ${first} to book. | message: |
| 278 | ${first} has paused your sessions | title: |
| 280 | Message ${first} to book. | message: |
| 280 | ${first} doesn’t take bookings in the app | title: |
| 282 | Message ${first} to book. | message: |
| 282 | ${first} can’t take bookings in the app right now | title: |
| 285 | Find a trainer to book with | title: |
| 286 | Once you train with someone on Voltrix, book their open times here. | message: |
| 288 | You can book with your own trainer only. | message: |
| 288 | Book with your own trainer | title: |
| 300 | Trainers | title |
| 304 | Message ${first} | title |
| 325 | To cancel, message ${first}. | cancelWords = |
| 327 | You can cancel in the app until it starts. | cancelWords = |
| 328 | You can cancel in the app until ${cancelLabel(info.cancel_minutes)} before. | cancelWords = |
| 329 | ${first} approves it in Voltrix Coach. You’ll see the answer here. | after = |
| 333 | That’s ${shortDate(new Date(chosenTime.starts_at))} at ${time24(new Date(chosenTime.starts_at))} your time. | yourTime = |
| 338 | Trainer | firstOf() |
| 348 | with {name} | text |
| 368 | ${n} min | returned |
| 382 | Times are in {zoneCity(info.time_zone!)} time, where {first} trains. | text |
| 388 | Try again | label: |
| 389 | Couldn’t load {first}’s open times. | text |
| 427 | No open times in the next week | title |
| 428 | No open times in the next ${searchedWeeks} weeks | title |
| 430 | Try later days, or message ${first}. | message |
| 433 | Message ${first} | title |
| 439 | Couldn’t load more open times. Check your connection. | text |
| 445 | Note for ${first} | label |
| 449 | Anything to know for this session | placeholder |
| 457 | Uses your pack · {pack.sessions_left} left | text |
| 474 | Pick a time | title |
| 475 | Pick a time to ask ${first} | title |
| 501 | Loading | accessibilityLabel |

#### `apps/client/src/app/(app)/sessions.tsx`

client only. No user-visible text.

#### `apps/client/src/components/session-row.tsx`

differs from `apps/coach/src/components/session-row.tsx` (201 changed lines); texts also in the coach file: 2 of 9. 9 strings.

| Line | Text | Where |
|---|---|---|
| 45 | ${formatTime(start)}–${formatTime(endOf(session))} | range = |
| 48 | ${session.duration_minutes} min | where = |
| 48 | Video call | where = |
| 50 | ${first} cancelled | by = |
| 50 | You cancelled | by = |
| 54 | ${weekdayShort(start)} ${start.getDate()} | part of a list joined in code |
| 57 | repeats every week | part of a list joined in code |
| 96 | Repeats every week | accessibilityLabel |
| 104 | Opens the session | accessibilityHint |

#### `apps/client/src/components/session-sheet.tsx`

client only. 26 strings.

| Line | Text | Where |
|---|---|---|
| 29 | Couldn’t cancel. Check your connection and try again. | CANCEL_FAILED = |
| 42 | ${first} cancelled this | words: |
| 42 | You cancelled this | words: |
| 44 | Cancelled | pill: |
| 47 | Done | pill: |
| 47 | ${first} marked it done | words: |
| 49 | Missed | pill: |
| 49 | ${first} marked it missed | words: |
| 54 | Waiting for ${first} to mark it | words: |
| 56 | Not marked yet | pill: |
| 61 | ${first} booked this | words: |
| 61 | You booked this | words: |
| 63 | Booked | pill: |
| 108 | ${first} will see that you cancelled. | confirm() |
| 108 | Cancel session | confirm() |
| 108 | Cancel this session? | confirm() |
| 115 | Session cancelled. ${first} can see it. | toast() |
| 115 | This session was cancelled already. | toast() |
| 134 | ${shortDate(start)} · ${timeRange(start, endOf(s))} | title |
| 138 | With ${name} | title |
| 156 | Repeats every week | title |
| 158 | On your pack | title |
| 172 | You can cancel in the app until {shortDate(until)}, {time24(until)}. | text |
| 177 | Cancel session | title |
| 188 | To change or cancel, message {first}. | text |
| 194 | Message ${first} | title |

#### `apps/client/src/components/waiting-sheet.tsx`

client only. 17 strings.

| Line | Text | Where |
|---|---|---|
| 53 | ${first} won’t see it any more. | confirm() |
| 53 | Withdraw | confirm() |
| 53 | Withdraw this request? | confirm() |
| 59 | Request withdrawn. | toast() |
| 65 | Couldn’t withdraw. Check your connection and try again. | plainError() |
| 75 | Not booked | title |
| 75 | Time passed | title |
| 75 | Waiting for ${first} | title |
| 79 | ${shortDate(start)} · ${timeRange(start, end)} | text |
| 82 | Asked {ago(new Date(r.created_at))} | text |
| 88 | “{r.note}” | text |
| 94 | ${first} has answered already. | text |
| 94 | You withdrew this request. | text |
| 98 | {expired ? `The time passed before ${first} answered.` : `${first} couldn’t take this time.`} Pick another time that suits you. | text |
| 103 | {first} approves times in Voltrix Coach. You’ll see the answer here. | text |
| 109 | Book another time | title |
| 119 | Withdraw request | title |

#### `apps/client/src/components/cancelled-notice.tsx`

client only. 5 strings.

| Line | Text | Where |
|---|---|---|
| 57 | ${shortDate(at)} at ${time24(at)} | when = |
| 59 | Your trainers | who = · plural in code |
| 62 | ${who} cancelled your session on ${when}. | words = |
| 63 | ${who} cancelled ${shown.length} of your sessions, the first on ${when}. | words = |
| 70 | See sessions | label: |

#### `apps/client/src/components/day-strip.tsx`

client only. 1 string.

| Line | Text | Where |
|---|---|---|
| 46 | ${weekdayLong(date)} ${dayMonth(date)}, ${d.count == null ? 'loading times' : d.count === 0 ? 'no times' : d.count === 1 ? '1 time' : `${d.count} times`} | accessibilityLabel · plural in code |

#### `apps/client/src/components/trainer-week.tsx`

client only. 18 strings.

| Line | Text | Where |
|---|---|---|
| 168 | Their week | title |
| 175 | Their week | title |
| 179 | Try again | label: |
| 187 | Couldn’t load {first}’s week. | text |
| 217 | Their week | title |
| 226 | ${longDate(dayFromKey(days[0]))} to ${longDate(dayFromKey(days[days.length - 1]))} | accessibilityLabel |
| 233 | Earlier week | label |
| 241 | Next week | label |
| 261 | ${key === today ? 'Today, ' : ''}${weekdayLong(date)} ${dayMonth(date)}, ${summary} | accessibilityLabel |
| 302 | Try again | label: |
| 310 | Couldn’t load this week. Check your connection. | text |
| 318 | Today | text |
| 347 | {first} hasn’t added working hours, so only booked times show. | text |
| 387 | Booked | text |
| 387 | Free | text |
| 402 | Book | text |
| 420 | Opens booking on this day | accessibilityHint |
| 434 | Loading | accessibilityLabel |

#### `apps/client/src/lib/booking.ts`

client only. No user-visible text.

#### `apps/client/src/lib/book-times.ts`

client only. 37 strings.

| Line | Text | Where |
|---|---|---|
| 5 | Fri | WEEKDAYS = |
| 5 | Mon | WEEKDAYS = |
| 5 | Sat | WEEKDAYS = |
| 5 | Sun | WEEKDAYS = |
| 5 | Thu | WEEKDAYS = |
| 5 | Tue | WEEKDAYS = |
| 5 | Wed | WEEKDAYS = |
| 6 | Apr | MONTHS = |
| 6 | Aug | MONTHS = |
| 6 | Dec | MONTHS = |
| 6 | Feb | MONTHS = |
| 6 | Jan | MONTHS = |
| 6 | Jul | MONTHS = |
| 6 | Jun | MONTHS = |
| 6 | Mar | MONTHS = |
| 6 | May | MONTHS = |
| 6 | Nov | MONTHS = |
| 6 | Oct | MONTHS = |
| 6 | Sep | MONTHS = |
| 14 | ${WEEKDAYS[date.getUTCDay()]} ${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} | returned by dayWords() |
| 23 | Morning | label: |
| 24 | Afternoon | label: |
| 25 | Evening | label: |
| 37 | ${dayWords(day)} · ${time.slice(0, 5)} | when = |
| 38 | Ask ${first} for ${when} | returned by bookLabel() |
| 38 | Book ${when} | returned by bookLabel() |
| 45 | ${minutes / 1440} days | returned by cancelLabel() |
| 45 | 1 day | returned by cancelLabel() |
| 46 | ${minutes / 60} hours | returned by cancelLabel() |
| 46 | 1 hour | returned by cancelLabel() |
| 47 | ${minutes} minutes | returned by cancelLabel() · plural in code |
| 47 | 1 minute | returned by cancelLabel() · plural in code |
| 90 | ${first} approved ${when}. | returned by answerLine() |
| 90 | ${first} can’t do ${when}. Pick another time. | returned by answerLine() |
| 93 | ${first} accepted your request. You’re connected. | returned by answerLine() |
| 94 | ${first} can’t take you on right now. You can ask another trainer. | returned by answerLine() |
| 98 | Your trainer | default fallback |

#### `apps/client/src/lib/sessions.ts`

differs from `apps/coach/src/lib/sessions.ts` (151 changed lines); texts also in the coach file: 6 of 8. 8 strings.

| Line | Text | Where |
|---|---|---|
| 40 | Online · Video call | ONLINE_LABEL = |
| 72 | Booked | scheduled: |
| 73 | Done | completed: |
| 74 | Cancelled | cancelled: |
| 75 | Missed | no_show: |
| 79 | Your trainer | returned by trainerName() |
| 110 | Today | returned by formatDay() |
| 111 | Tomorrow | returned by formatDay() |

#### `apps/client/src/lib/trainer-week.ts`

client only. 46 strings.

| Line | Text | Where |
|---|---|---|
| 43 | Friday | WEEKDAYS = |
| 43 | Monday | WEEKDAYS = |
| 43 | Saturday | WEEKDAYS = |
| 43 | Sunday | WEEKDAYS = |
| 43 | Thursday | WEEKDAYS = |
| 43 | Tuesday | WEEKDAYS = |
| 43 | Wednesday | WEEKDAYS = |
| 44 | Apr | MONTHS = |
| 44 | Aug | MONTHS = |
| 44 | Dec | MONTHS = |
| 44 | Feb | MONTHS = |
| 44 | Jan | MONTHS = |
| 44 | Jul | MONTHS = |
| 44 | Jun | MONTHS = |
| 44 | Mar | MONTHS = |
| 44 | May | MONTHS = |
| 44 | Nov | MONTHS = |
| 44 | Oct | MONTHS = |
| 44 | Sep | MONTHS = |
| 259 | ${two(d.getHours())}:${two(d.getMinutes())} | returned by clock() |
| 266 | ${m}${NB}min | returned by durationWords() |
| 267 | ${h}${NB}h | returned by durationWords() |
| 267 | ${h}${NB}h ${m}${NB}min | returned by durationWords() |
| 274 | ${h} hours | hours = · plural in code |
| 274 | 1 hour | hours = · plural in code |
| 275 | ${m} minutes | mins = · plural in code |
| 275 | 1 minute | mins = · plural in code |
| 276 | ${hours} ${mins} | returned by spokenDuration() |
| 281 | Now | returned by startWords() |
| 292 | Until ${clock(block.to)} | returned by blockLine() |
| 297 | Booked | what = |
| 297 | Free | what = |
| 298 | ${what} now, until ${clock(block.to)} | returned by spokenBlock() |
| 299 | ${what} from ${clock(block.from)} to ${clock(block.to)}, ${spokenDuration(block.minutes)} | returned by spokenBlock() |
| 309 | ${free} free · ${booked} booked | returned by daySummary() |
| 310 | ${free} free | returned by daySummary() |
| 311 | ${booked} booked | returned by daySummary() |
| 311 | Fully booked | returned by daySummary() |
| 334 | Nothing booked for the rest of today. | returned by emptyWords() |
| 334 | Nothing more today. | returned by emptyWords() |
| 336 | No working hours on ${weekday}. | returned by emptyWords() |
| 336 | Nothing booked on ${weekday}. | returned by emptyWords() |
| 343 | ${a.getDate()}–${b.getDate()}${NB}${MONTHS[b.getMonth()]} | returned by rangeWords() |
| 344 | ${a.getDate()}${NB}${MONTHS[a.getMonth()]} – ${b.getDate()}${NB}${MONTHS[b.getMonth()]} | returned by rangeWords() |
| 367 | Times are in your time zone. ${first} trains in ${city} time. | returned by zoneNote() |
| 369 | Times are in your time zone. ${first} trains in ${city} time, ${amount} ${diffs[0] > 0 ? 'ahead of' : 'behind'} you. | returned by zoneNote() |

#### `apps/client/src/lib/reminders.ts`

differs from `apps/coach/src/lib/reminders.ts` (17 changed lines); texts also in the coach file: 14 of 15. 15 strings.

| Line | Text | Where |
|---|---|---|
| 16 | Off | 0: |
| 17 | 10 min | 10: |
| 18 | 15 min | 15: |
| 19 | 30 min | 30: |
| 20 | 1 hour | 60: |
| 21 | 2 hours | 120: |
| 22 | 1 day | 1440: |
| 34 | ${minutes / 1440} days | returned by leadLabel() |
| 34 | 1 day | returned by leadLabel() |
| 35 | ${minutes / 60} hours | returned by leadLabel() |
| 35 | 1 hour | returned by leadLabel() |
| 36 | ${minutes} min | returned by leadLabel() |
| 47 | Training with ${trainerName(s)} in ${leadLabel(minutes)} | title: |
| 48 | Online video call | part of a list joined in code |
| 48 | Session at ${formatTime(start)} | part of a list joined in code |

#### `apps/client/src/lib/zones.ts`

identical to `apps/coach/src/lib/zones.ts`. No text of its own, but `zoneCity` (`lib/zones.ts:85-88`) turns zone ids into English city names that appear in sentences, and `HOME_ZONE` (`lib/zones.ts:6`) decides whether South African helplines show (`components/report-sheet.tsx:101`). No user-visible text.


## 6. Trainers and profiles

Finding a trainer, a trainer's profile, asking to train, invites and invite codes, a trainer in Settings, leaving
a trainer, and the Verified badge.

#### `apps/client/src/app/(app)/trainers/index.tsx`

client only. 41 strings.

| Line | Text | Where |
|---|---|---|
| 30 | By name | detail: |
| 30 | A to Z | label: |
| 31 | Uses your location | detail: |
| 31 | Nearest to me | label: |
| 32 | Most years as a trainer first | detail: |
| 32 | Most experience | label: |
| 36 | A to Z | default: |
| 36 | Experience | experience: |
| 36 | Nearest | nearest: |
| 40 | Your browser didn’t share your location, so trainers are shown A to Z. | DENIED = |
| 41 | Voltrix can’t see your location, so trainers are shown A to Z. You can allow it in your phone’s settings. | DENIED = |
| 42 | We couldn’t work out how far away trainers are, so they’re shown A to Z. Try again in a moment. | NOT_FOUND = |
| 88 | Could not load trainers. | plainError() |
| 161 | All towns | label: |
| 165 | ${t.count} trainers | detail: · plural in code |
| 165 | 1 trainer | detail: · plural in code |
| 199 | You have a trainer | title |
| 200 | You train with ${ownTrainer}. To find someone new, leave ${ownTrainer} in Settings first. | message |
| 202 | Open Settings | title |
| 219 | Name, city or specialty | placeholder |
| 220 | Search trainers | accessibilityLabel |
| 227 | Sort: ${sortLabel} | accessibilityLabel |
| 235 | Town: ${activeTown?.name ?? 'All towns'} | accessibilityLabel |
| 242 | All | all |
| 246 | ${SORT_BUTTON[sort]} first | part of a list joined in code |
| 246 | In ${activeTown.name} | part of a list joined in code |
| 252 | Finding trainers near you… | text |
| 253 | These trainers haven’t added their location yet. | text |
| 257 | Loading | accessibilityLabel |
| 275 | No trainers match | title |
| 275 | No trainers yet | title |
| 276 | Trainers who join Voltrix show up here. | message |
| 276 | Try another name, town or specialty. | message |
| 280 | Clear | title |
| 308 | Sort trainers | title |
| 316 | Trainers in | title |
| 339 | verified trainer | part of a list joined in code |
| 340 | your trainer | part of a list joined in code |
| 341 | not taking new clients | part of a list joined in code |
| 365 | Your trainer | label |
| 369 | Not taking new clients | label |

#### `apps/client/src/app/(app)/trainers/[id].tsx`

client only. 46 strings.

| Line | Text | Where |
|---|---|---|
| 178 | Try again | label: |
| 186 | Couldn’t load this trainer. Check your connection. | text |
| 196 | Loading | accessibilityLabel |
| 214 | Not taking new clients | title |
| 215 | This trainer isn’t taking new clients right now. | message |
| 221 | See all trainers | title |
| 242 | ${yearsLabel(trainer.years_experience)} experience | part of a list joined in code |
| 248 | Hi ${firstName}, I’d like to train with you. Please add me in Voltrix Coach with ${email}. | message = |
| 256 | Email copied. Send it to ${firstName}. | toast() |
| 257 | Send ${firstName} your email: ${email} | toast() |
| 271 | More for ${name} | label |
| 300 | Your trainer | label |
| 311 | Message | title |
| 323 | Call | title |
| 343 | Ask to train with ${firstName} | title |
| 348 | {firstName} adds you in Voltrix Coach with your email{email ? `, ${email}` : ''}. Their invite then shows up here for you to accept. | text |
| 372 | This is how clients see you. Change it in Voltrix Coach under Settings › Profile. | text |
| 372 | Settings › Profile | text |
| 380 | Specialises in | title |
| 394 | About ${firstName} | title |
| 400 | Reels | title |
| 406 | Reel | accessibilityLabel |
| 406 | Reel: ${r.caption} | accessibilityLabel |
| 459 | Try again | label: |
| 460 | Couldn’t check whether you can ask {first}. Check your connection. | text |
| 468 | Withdraw your request? | confirm() |
| 469 | ${first} won’t see it any more. You can ask again later. | confirm() |
| 470 | Withdraw | confirm() |
| 476 | ${first} has answered already. | toast() |
| 476 | Request withdrawn. | toast() |
| 480 | Couldn’t withdraw. Check your connection and try again. | plainError() |
| 490 | Request sent {ago(new Date(request.created_at))} | text |
| 492 | {first} sees it in Voltrix Coach. | text |
| 496 | Withdraw request | label |
| 503 | Ask to train with ${first} | title |
| 511 | You’ve asked ${ask.waiting_with}. Withdraw that request to ask ${first}. | text |
| 512 | You’ve asked another trainer. Withdraw that request to ask ${first}. | text |
| 519 | ${first} can’t take you on right now. You can ask again from ${dayMonth(dayFromKey(ask.ask_again_on))}. | text |
| 520 | ${first} can’t take you on right now. | text |
| 526 | Not taking new clients | label |
| 527 | {first} isn’t taking new clients right now. | text |
| 531 | Confirm your email, then you can ask {first} to train you. | text |
| 533 | {first} isn’t taking new clients right now. | text |
| 535 | You’ve sent 3 requests today. Try again tomorrow. | text |
| 537 | your trainer | name = |
| 540 | You train with {name}. To ask someone new, leave {name} in Settings first. | text |

#### `apps/client/src/app/(app)/settings/trainer/[id].tsx`

client only. 23 strings.

| Line | Text | Where |
|---|---|---|
| 65 | Your trainers could not be loaded. Check your connection. | text |
| 76 | You’re no longer linked to this trainer. | message |
| 76 | Not your trainer | title |
| 87 | Leave ${name}? | confirm() |
| 88 | ${first} will no longer see your food diary, workouts, progress (weight, measurements and photos), check-ins, habits, health form, chat or calls, and you won’t see the plans and sessions they set for you. ${first} keeps their own notes. You can join again if they send you a new invite. | confirm() |
| 89 | Leave | confirm() |
| 102 | Could not leave. Check your connection and try again. | plainError() |
| 122 | Archived you | label |
| 122 | Paused | label |
| 122 | Your trainer | label |
| 128 | {first} archived you for now, so they don't see your food diary, workouts, progress, check-ins, habits, health form or chat. They will again if they make you active. Leave if you don't want that. | text |
| 132 | ${first} sees | title |
| 134 | Your food diary, workouts, progress (including photos), check-ins, habits, your health form if you filled it in, your sessions with them and your chats with them. | text |
| 142 | View profile | title |
| 149 | Message ${first} | title |
| 162 | Book a session | title |
| 176 | Pack · ${p.sessions_left} of ${p.sessions_total} left | title |
| 177 | Ends ${dayMonth(dayFromKey(p.expires_on))} | subtitle |
| 177 | No end date | subtitle |
| 193 | Leave ${first} | title |
| 193 | Leaving… | title |
| 197 | Leave ${name} | accessibilityLabel |
| 203 | You can join again if {first} sends you a new invite. | text |

#### `apps/client/src/components/trainer-circle.tsx`

client only. 1 string.

| Line | Text | Where |
|---|---|---|
| 36 | ${name}, ${extra.text} | accessibilityLabel |

#### `apps/client/src/components/invite-card.tsx`

client only. 16 strings.

| Line | Text | Where |
|---|---|---|
| 16 | Could not accept. Check your connection and try again. | ACCEPT_FAILED = |
| 55 | ${name}${business ? ` (${business})` : ''} wants to be your trainer${invitedAs ? `, invited as ${invitedAs}` : ''} | accessibilityLabel |
| 59 | Wants to be your trainer | text |
| 72 | Invited as {invitedAs} | text |
| 79 | If you accept, {firstName} can see your food diary, workouts, progress (weight, measurements and photos), check-ins and habits, including what you logged before, your health form if you filled it in, your sessions with them and your chats. You can message and call each other. You can leave any time in Settings. | text |
| 98 | ${firstName}’s invite is no longer available | notice() |
| 99 | It may have been withdrawn, or answered on another device. | notice() |
| 138 | Someone may have used it, or it expired. Ask ${firstName} for a new one. | notice() |
| 138 | That code no longer works | notice() |
| 150 | Decline ${firstName}? | confirm() |
| 151 | ${firstName} won’t be linked to you and won’t see anything of yours. They can send you an invite again later. | confirm() |
| 152 | Decline | confirm() |
| 164 | Could not decline. Check your connection and try again. | setError() |
| 173 | Accept | title |
| 183 | Not now | title |
| 193 | Decline | title |

#### `apps/client/src/components/invite-code-sheet.tsx`

client only. 13 strings.

| Line | Text | Where |
|---|---|---|
| 21 | That code didn’t work. Check it in your trainer’s message. Codes work once and last 30 days. | NO_MATCH = |
| 22 | Invite codes don’t work yet. Ask your trainer to add you with your email. | OLD_DATABASE = |
| 23 | There’s no code on your clipboard. Copy it from the message first. | EMPTY_CLIPBOARD = |
| 24 | You’re already connected to this trainer. | ALREADY = |
| 132 | You’re connected with ${first} | toast() |
| 142 | Enter your invite code | title |
| 142 | Your trainer’s invite | title |
| 156 | The code from your trainer’s invite. | text |
| 157 | It’s in the WhatsApp message from your trainer: 8 letters and numbers. | text |
| 163 | Invite code | label |
| 166 | XXXX-XXXX | placeholder |
| 181 | Paste | label |
| 188 | Continue | title |

#### `apps/client/src/components/ask-sheet.tsx`

client only. 10 strings.

| Line | Text | Where |
|---|---|---|
| 43 | Check the number and try again. | setPhoneError() |
| 52 | Request sent to ${first}. | toast() |
| 67 | Couldn’t send your request. Check your connection and try again. | plainError() |
| 83 | Ask ${first} to train you | title |
| 87 | If {first} accepts, {first} can see your food diary, workouts, progress (weight, measurements and photos), check-ins and habits, including what you logged before, your health form if you filled it in, your sessions with them and your chats. You can message and call each other. You can leave any time in Settings. | text |
| 92 | {first} sees your name, photo and this note, and your number if you add it. Your email is shared only if {first} accepts. | text |
| 97 | Note for ${first} | label |
| 101 | Your goal, and the days that suit you | placeholder |
| 108 | WhatsApp number | label |
| 125 | Send request | title |

#### `apps/client/src/components/verified-badge.tsx`

identical to `apps/coach/src/components/verified-badge.tsx`. 7 strings.

| Line | Text | Where |
|---|---|---|
| 17 | Verified trainer | LABEL = |
| 109 | Says what Voltrix checked | accessibilityHint |
| 119 | Verified | text |
| 122 | Verified by Voltrix | title |
| 124 | Voltrix saw this trainer’s ID and a current fitness qualification or registration. It doesn’t mean Voltrix checked anything else or recommends them. | text |
| 127 | Done | title |
| 137 | Trainers write their own profiles. Unless you see Verified, Voltrix hasn’t checked their qualifications or insurance. Ask to see them before you train. | text |

#### `apps/client/src/components/avatar.tsx`

identical to `apps/coach/src/components/avatar.tsx`. Initials fall back to "V" when there is no name (`components/avatar.tsx:9`). 3 strings.

| Line | Text | Where |
|---|---|---|
| 9 | V | returned by initialsOf() |
| 29 | Photo of ${name} | accessibilityLabel |
| 29 | Profile photo | accessibilityLabel |

#### `apps/client/src/components/picker-sheet.tsx`

client only. No user-visible text.

#### `apps/client/src/lib/trainers.ts`

client only. 6 strings.

| Line | Text | Where |
|---|---|---|
| 62 | ${Math.round(km)} km away | returned by distanceLabel() |
| 62 | Under 1 km away | returned by distanceLabel() |
| 66 | ${years} years | returned by yearsLabel() · plural in code |
| 66 | 1 year | returned by yearsLabel() · plural in code |
| 143 | Trainer | returned by displayName() |
| 184 | Your trainer | returned by trainerTitle() |

#### `apps/client/src/lib/location.ts`

differs from `apps/coach/src/lib/location.ts` (16 changed lines). No user-visible text.


## 7. Food and nutrition

The Food diary tab, adding food (search, scan, enter it yourself), the food sheet, the day summary and the
trainer's nutrition plan. Notes: macros are abbreviated "P", "C", "F" (`app/(app)/(tabs)/nutrition.tsx:415-417`);
kJ to kcal uses 4.184 (`app/(app)/nutrition/custom.tsx:251`); food search asks Open Food Facts for English names
(summary item 5).

#### `apps/client/src/app/(app)/(tabs)/nutrition.tsx`

client only. 36 strings.

| Line | Text | Where |
|---|---|---|
| 48 | Point your camera at the pack | detail: |
| 48 | Scan a barcode | label: |
| 49 | Find a food by its name | detail: |
| 49 | Search | label: |
| 50 | Foods you had before | detail: |
| 50 | Recent foods | label: |
| 51 | Type in the calories | detail: |
| 51 | Enter it yourself | label: |
| 204 | ${title}. Go to today | titleAccessibilityLabel |
| 210 | Day before | label |
| 216 | Day after | label |
| 225 | Back to today | title |
| 236 | Try again | label: |
| 237 | Could not refresh your food diary. | text |
| 244 | Try again | label: |
| 249 | Your daily targets couldn’t be loaded. | text |
| 257 | Your food diary could not be loaded | title |
| 258 | Check your internet connection and try again. | message |
| 259 | Try again | title |
| 301 | Your trainer can see what you log here. | text |
| 314 | Add to ${mealLabel(adding?.meal)} | title |
| 335 | Save | actionLabel |
| 381 | {formatNumber(entry.kcal)} kcal | text |
| 387 | ${entry.name}, ${formatAmount(entry.amount, entry.unit)}, ${formatKcal(entry.kcal)} | accessibilityLabel |
| 388 | Change the amount or remove it | accessibilityHint |
| 393 | Add food to ${label} | accessibilityLabel |
| 402 | Add food | text |
| 415 | P ${plan.protein_g} g | part of a list joined in code |
| 416 | C ${plan.carbs_g} g | part of a list joined in code |
| 417 | F ${plan.fat_g} g | part of a list joined in code |
| 420 | meals and notes | more = |
| 420 | meals | more = |
| 420 | notes | more = |
| 423 | Notes | name: |
| 428 | Plan from ${plan.trainer_name} | title |
| 446 | ${open ? 'Hides' : 'Shows'} the ${more} | accessibilityHint |

#### `apps/client/src/app/(app)/nutrition/search.tsx`

client only. 21 strings.

| Line | Text | Where |
|---|---|---|
| 82 | Couldn’t search right now. Try again. | setError() |
| 104 | Couldn’t open that one. Try again. | setError() |
| 111 | Recent foods | title: |
| 112 | Your foods | title: |
| 125 | Try again | label: |
| 132 | Your recent foods couldn’t be loaded. | text |
| 136 | Recent foods | title |
| 163 | Recent foods | title: |
| 163 | Search foods | title: |
| 168 | Search foods, like Weet-Bix | placeholder |
| 169 | Search foods | accessibilityLabel |
| 176 | Scan a barcode | title |
| 182 | Enter it yourself | title |
| 197 | Products | title |
| 207 | {FOOD_CREDIT}. South African products show first. | text |
| 214 | Nothing found for “${results.query}” | title |
| 215 | Try other words, scan the barcode, or enter it yourself. | message |
| 224 | No recent foods | title |
| 225 | Foods you add show here, so you can add them again in one tap. | message |
| 233 | Search for “${query.trim()}” | title |
| 244 | Add to ${mealLabel(meal)} | actionLabel |

#### `apps/client/src/app/(app)/nutrition/scan.tsx`

differs from `apps/coach/src/app/(app)/nutrition/scan.tsx` (43 changed lines); texts also in the coach file: 1 of 2. 2 strings.

| Line | Text | Where |
|---|---|---|
| 46 | Couldn’t look that up right now. Try again. | setMessage() |
| 62 | Add to ${mealLabel(meal)} | actionLabel |

#### `apps/client/src/app/(app)/nutrition/custom.tsx`

client only. 38 strings.

| Line | Text | Where |
|---|---|---|
| 16 | 100 g | label: |
| 17 | 100 ml | label: |
| 18 | 1 serving | label: |
| 22 | kcal | label: |
| 23 | kJ | label: |
| 83 | g | measure = |
| 83 | ml | measure = |
| 113 | Give the food a name. | bad() |
| 114 | Barcodes have 6 to 14 numbers. Check it, or leave it empty. | bad() |
| 115 | Enter the calories from the label. | bad() |
| 118 | That is more calories than any food has in 100 g. Check the number. | bad() |
| 119 | That is a lot of calories. Check the number. | bad() |
| 124 | Protein, carbs and fat must be numbers, or left empty. | bad() |
| 127 | Enter the serving size in ${measure}, or leave it empty. | bad() |
| 150 | Could not save your food. Try again. | plainError() |
| 162 | Enter it yourself | title: |
| 166 | <Text> {params.name ? 'No calories listed for this one yet. ' : 'We don’t know this barcode yet. '} </Text> Add it from the label once. Next time you scan {scanned}, Voltrix finds it. | text |
| 174 | Food | title |
| 178 | Name | label |
| 185 | For example: Chicken curry | placeholder |
| 190 | Brand | label |
| 194 | For example: Woolworths | placeholder |
| 199 | Barcode | label |
| 210 | The numbers under the barcode | placeholder |
| 217 | From the label | title |
| 221 | The numbers are for | text |
| 230 | Energy | label |
| 238 | For example 250 | placeholder |
| 251 | That’s {Math.round(kj / 4.184)} kcal. | text |
| 259 | Protein (g) | label |
| 274 | Carbs (g) | label |
| 289 | Fat (g) | label |
| 310 | One serving in ${measure} | label |
| 319 | For example 250 | placeholder |
| 319 | For example 30 | placeholder |
| 327 | It’s saved to your foods, so you can find it in Search next time. | text |
| 334 | Save and add | title |
| 341 | Add to ${mealLabel(meal)} | actionLabel |

#### `apps/client/src/components/food-sheet.tsx`

identical to `apps/coach/src/components/food-sheet.tsx`. 36 strings.

| Line | Text | Where |
|---|---|---|
| 74 | Grams | returned by unitName() |
| 74 | Servings | returned by unitName() |
| 74 | ml | returned by unitName() |
| 120 | Enter an amount above 0. | setError() |
| 128 | Could not save that. Try again. | plainError() |
| 140 | Could not remove that. Try again. | plainError() |
| 151 | ${label}: ${keep(formatKcal(n.kcal))} | part of a list joined in code |
| 152 | Protein ${formatGrams(n.protein)} | keep() |
| 153 | Carbs ${formatGrams(n.carbs)} | keep() |
| 154 | Fat ${formatGrams(n.fat)} | keep() |
| 157 | Per 100 ${baseUnit(food)} | line() |
| 193 | How much? | text |
| 193 | Work out an amount | text |
| 203 | Less | label |
| 206 | Amount | accessibilityLabel |
| 218 | serving | text · plural in code |
| 218 | servings | text · plural in code |
| 220 | More | label |
| 231 | Adds up to ${formatKcal(totals.kcal)} | accessibilityLabel |
| 231 | Enter an amount | accessibilityLabel |
| 233 | – | text |
| 237 | Enter an amount | text |
| 244 | Protein | label: |
| 245 | Carbs | label: |
| 246 | Fat | label: |
| 255 | No calories are listed for this one yet. | text |
| 263 | Add | title |
| 263 | Save | title |
| 272 | Remove from diary | title |
| 280 | Cancel | title |
| 280 | Done | title |
| 289 | One of your own foods | text |
| 313 | ${formatKcal(food.per100.kcal)} per 100 ${baseUnit(food)} | detail = |
| 315 | ${formatKcal(serving.kcal)} per serving | detail = |
| 316 | No calories listed | detail = |
| 331 | ${food.name}${food.brand ? `, ${food.brand}` : ''}. ${detail} | accessibilityLabel |

#### `apps/client/src/components/barcode-scanner.tsx`

identical to `apps/coach/src/components/barcode-scanner.tsx`. 31 strings.

| Line | Text | Where |
|---|---|---|
| 14 | Voltrix | APP_NAME = |
| 104 | Line up the barcode inside the box | text |
| 109 | Close | label |
| 111 | Scan a barcode | text |
| 116 | Turn the light off | label |
| 116 | Turn the light on | label |
| 128 | Looking it up… | text |
| 138 | Type the barcode number | text |
| 156 | No camera here. Type the number under the barcode instead. | note |
| 164 | The camera didn’t start | title |
| 165 | Close any other app using the camera and try again, or type the number under the barcode. | text |
| 166 | Try again | title |
| 167 | Type the barcode number | title |
| 174 | Your camera is off | title |
| 177 | This browser is not letting ${APP_NAME} use the camera. Allow the camera for this site in your browser settings, or type the number under the barcode. | text |
| 178 | ${APP_NAME} is not allowed to use your camera. Turn it on in your phone’s Settings, or type the number under the barcode. | text |
| 180 | Open Settings | title |
| 182 | Type the barcode number | title |
| 192 | Scan food barcodes | title |
| 193 | Point your camera at the barcode on the pack to see its calories. ${APP_NAME} only uses the camera while this screen is open. | text |
| 194 | Turn on camera | title |
| 195 | Type the barcode number | title |
| 203 | Close | label |
| 204 | Scan a barcode | text |
| 204 | Type a barcode | text |
| 277 | Barcodes have 6 to 14 numbers. Check the number and try again. | setProblem() |
| 286 | Type the row of numbers printed under the bars. | text |
| 288 | Barcode number | label |
| 295 | For example 6001234567890 | placeholder |
| 300 | Look it up | title |
| 301 | Use the camera | title |

#### `apps/client/src/components/day-summary.tsx`

identical to `apps/coach/src/components/day-summary.tsx`. 16 strings.

| Line | Text | Where |
|---|---|---|
| 28 | ${formatKcal(totals.kcal)} eaten. | summary = |
| 30 | ${formatKcal(totals.kcal)} eaten. No daily target set. | summary = |
| 31 | ${formatKcal(totals.kcal)} eaten of ${formatKcal(target)}. ${formatKcal(Math.abs(left!))} ${over ? 'over' : 'left'}. | summary = |
| 47 | kcal eaten | text |
| 47 | kcal left | text |
| 47 | kcal over | text |
| 54 | Eaten | text |
| 63 | Target | text |
| 71 | – | text |
| 75 | Not set yet | text |
| 86 | Protein | label |
| 87 | Carbs | label |
| 88 | Fat | label |
| 111 | ${label}: ${formatGrams(grams)}${target ? ` of ${target} g` : ''} | accessibilityLabel |
| 121 | / ${target} g | text |
| 121 | g | text |

#### `apps/client/src/components/day-switcher.tsx`

client only. 2 strings.

| Line | Text | Where |
|---|---|---|
| 29 | Day before | label |
| 39 | Day after | label |

#### `apps/client/src/lib/food.ts`

identical to `apps/coach/src/lib/food.ts`. 26 strings.

| Line | Text | Where |
|---|---|---|
| 30 | Breakfast | label: |
| 31 | Lunch | label: |
| 32 | Dinner | label: |
| 33 | Snacks | label: |
| 37 | Snacks | returned by mealLabel() |
| 127 | g | returned by baseUnit() |
| 127 | ml | returned by baseUnit() |
| 196 | ${formatNumber(n)} kcal | returned by formatKcal() |
| 201 | – | returned by formatGrams() |
| 202 | ${Math.round(n * 10) / 10} g | returned by formatGrams() |
| 202 | ${Math.round(n)} g | returned by formatGrams() |
| 210 | ${tidy(amount)} ${amount === 1 ? 'serving' : 'servings'} | returned by formatAmount() · plural in code |
| 211 | ${tidy(amount)} ${unit} | returned by formatAmount() |
| 216 | 1 serving (${tidy(size)} ${baseUnit(food)}) | returned by servingLabel() |
| 217 | 1 serving | returned by servingLabel() |
| 217 | 1 serving (${food.serving.label}) | returned by servingLabel() |
| 244 | Today | returned by dayTitle() |
| 245 | Yesterday | returned by dayTitle() |
| 246 | Tomorrow | returned by dayTitle() |
| 262 | Food facts from Open Food Facts | FOOD_CREDIT = |
| 267 | You’re offline. Check your internet connection and try again. | OFFLINE = |
| 268 | Food search is slow right now. Try again in a moment. | SLOW = |
| 269 | Food search is busy. Try again in a minute. | BUSY = |
| 270 | Couldn’t look that up right now. Try again. | TROUBLE = |
| 355 | Unnamed product | name: |
| 370 | Barcodes have 6 to 14 numbers. Check the number and try again. | new FoodError() |

#### `apps/client/src/lib/nutrition.ts`

differs from `apps/coach/src/lib/nutrition.ts` (241 changed lines); texts also in the coach file: 0 of 6. 6 strings.

| Line | Text | Where |
|---|---|---|
| 28 | This food has no calories to add. | new Error() |
| 46 | Could not add it. Check your internet connection and try again. | new Error() |
| 53 | Enter an amount above 0. | new Error() |
| 66 | Could not change the amount. Try again. | new Error() |
| 72 | Could not remove it. Try again. | new Error() |
| 162 | Could not save your food. Check your internet connection and try again. | SAVE_FAILED = |


## 8. Habits and progress

Habits (water, steps, sleep), body weight, measurements, progress photos, weekly check-ins and charts. Notes:
water, sleep and step words for screen readers are built by hand (`app/(app)/habits.tsx:76-95`); sleep choices are
written as "6 h 30" (`app/(app)/habits.tsx:63-69`); signs use `−`, `+` and `±` (`app/(app)/progress/index.tsx:83-86`).

#### `apps/client/src/app/(app)/habits.tsx`

client only. 66 strings.

| Line | Text | Where |
|---|---|---|
| 63 | 6 h | 360: |
| 64 | 6 h 30 | 390: |
| 65 | 7 h | 420: |
| 66 | 7 h 30 | 450: |
| 67 | 8 h | 480: |
| 68 | 8 h 30 | 510: |
| 69 | 9 h | 540: |
| 78 | ${formatNumber(ml / ML_PER_FL_OZ)} ounces | returned by spokenWater() |
| 79 | ${formatNumber(ml / 1000, 1)} litres | returned by spokenWater() |
| 79 | ${formatNumber(ml)} millilitres | returned by spokenWater() |
| 93 | ${rest} minutes | parts = · plural in code |
| 93 | ${hours} ${hours === 1 ? 'hour' : 'hours'} | parts = · plural in code |
| 94 | 0 minutes | returned by spokenSleep() |
| 134 | Couldn’t load your habits. Check your connection and try again. | setError() |
| 192 | ${formatNumber(waterValue(current.water_ml, unit))} / ${formatNumber(waterValue(goals.water_ml, unit))} ${wUnit} | water = |
| 200 | Try again | label: |
| 223 | Water | title |
| 226 | Water, ${formatNumber(waterValue(current.water_ml, unit))} of ${formatNumber(waterValue(goals.water_ml, unit))} ${wUnit} | label |
| 229 | +${formatNumber(waterValue(step, unit))} ${wUnit} | title |
| 230 | Add ${formatNumber(waterValue(step, unit))} ${wUnit} of water | label |
| 234 | +${formatNumber(waterValue(step * 2, unit))} ${wUnit} | title |
| 235 | Add ${formatNumber(waterValue(step * 2, unit))} ${wUnit} of water | label |
| 239 | −${formatNumber(waterValue(step, unit))} ${wUnit} | title |
| 240 | Take off ${formatNumber(waterValue(step, unit))} ${wUnit} of water | label |
| 249 | Steps | title |
| 252 | Steps, ${formatSteps(current.steps)} of ${formatSteps(goals.steps)} | label |
| 255 | +${formatNumber(1000)} | title |
| 256 | Add 1 000 steps | label |
| 259 | Set steps | title |
| 265 | Sleep | title |
| 266 | Last night | subtitle |
| 269 | Sleep last night, ${current.sleep_minutes === null ? 'not logged' : spokenSleep(current.sleep_minutes)} | label |
| 271 | Set sleep | title |
| 275 | Last 7 days | title |
| 278 | Water | title |
| 283 | Avg ${formatWater(avg, unit)} | returned |
| 287 | Steps | title |
| 292 | Avg ${formatSteps(Math.round(avg / 100) * 100)} | returned |
| 293 | ${formatSteps(Math.round(avg / 100) * 100)} steps | returned |
| 296 | Sleep | title |
| 301 | Avg ${formatSleep(Math.round(avg / 10) * 10)} | returned |
| 311 | Targets | title |
| 320 | Set steps | title |
| 331 | Sleep last night | title |
| 342 | Targets | title |
| 394 |  /  | text |
| 438 | Loading | accessibilityLabel |
| 467 | ${title}, last 7 days: on target ${met} of 7 days, ${avg === null ? 'nothing logged' : `average ${spoken(avg)}`} | label = |
| 473 | Nothing logged | text |
| 513 | Enter steps between ${rangeLabel(0, MAX_STEPS, 0, '')}. | setProblem() |
| 524 | Steps | label |
| 528 | 8000 | placeholder |
| 532 | Save | title |
| 550 | Enter hours (0–24) and minutes (0–59). | setProblem() |
| 573 | Hours | label |
| 573 | 7 | placeholder |
| 576 | Minutes | label |
| 576 | 30 | placeholder |
| 580 | Save | title |
| 613 | Water: ${rangeLabel(limits.water.min * factor, limits.water.max * factor, 0, wUnit)} | setProblem() |
| 617 | Steps: ${rangeLabel(limits.steps.min, limits.steps.max, 0, '')} | setProblem() |
| 622 | Sleep: ${rangeLabel(limits.sleep.min / 60, limits.sleep.max / 60, 0, 'h')} | setProblem() |
| 637 | Water a day (${wUnit}) | label |
| 638 | Steps a day | label |
| 639 | Sleep a night (hours) | label |
| 641 | Save | title |

#### `apps/client/src/app/(app)/progress/index.tsx`

client only. 52 strings.

| Line | Text | Where |
|---|---|---|
| 71 | Month | label: |
| 72 | 3 months | label: |
| 73 | Year | label: |
| 84 | ±${text} | returned by signed() |
| 85 | ${value < 0 ? '−' : '+'}${text} | returned by signed() |
| 121 | Some of your progress didn’t load. Check your connection and try again. | setError() |
| 150 | Try again | label: |
| 155 | Body weight | title |
| 163 | Measurements | title |
| 176 | Photos | title |
| 184 | Weekly check-in | title |
| 231 | Remove | confirm() |
| 231 | Remove this weight? | confirm() |
| 231 | The weight from ${dayMonth(w.day)} will be removed. | confirm() |
| 238 | That didn’t remove. Check your connection and try again. | saveError() |
| 250 | ${signed(`${formatNumber(Math.abs(change), 1)} ${unit}`, change)} in 30 days ·  | text |
| 255 | Log your weight to see how it changes over time. | text |
| 263 | Body weight from ${formatNumber(first.value, 2)} ${unit} to ${formatNumber(last.value, 2)} ${unit} | accessibilityLabel |
| 264 | Body weight: nothing logged yet | accessibilityLabel |
| 268 | Log weight | title |
| 277 | Recent | text |
| 293 | Remove the weight from ${dayMonth(w.day)} | label |
| 303 | Log weight | title |
| 350 | Enter a weight between ${rangeLabel(fromKg(20, unit), fromKg(400, unit), 1, unit)}. | setProblem() |
| 366 | Weight (${unit}) | label |
| 379 | This replaces the {formatWeight(existing.weight_kg, unit)} logged that day. | text |
| 383 | Save | title |
| 437 | ${formatNumber(Math.abs(change), 1)} ${lengths} | signed() |
| 463 | ${MEASUREMENT_LABELS[chart]} from ${formatNumber(first.value, 2)} ${lengths} to ${formatNumber(last.value, 2)} ${lengths} | accessibilityLabel |
| 464 | ${MEASUREMENT_LABELS[chart]}: nothing logged yet | accessibilityLabel |
| 469 | Measure your waist, hips, chest, arms and thighs to see the changes the scale misses. | text |
| 472 | Add measurements | title |
| 479 | Add measurements | title |
| 547 | ${label}: ${rangeLabel(fromCm(min, lengths), fromCm(max, lengths), 1, lengths)} | setProblem() |
| 551 | Fill in at least one measurement. | setProblem() |
| 568 | ${label} (${lengths}) | label |
| 572 | – | placeholder |
| 577 | This replaces the measurements logged that day. | text |
| 581 | Save | title |
| 611 | ${pose.label} photo, ${dayMonth(photo.day)} | accessibilityLabel |
| 611 | Add ${pose.label.toLowerCase()} photo | accessibilityLabel |
| 628 |  · ${dayMonth(photo.day)} | text |
| 634 | See all | title |
| 638 | Photos from the front, side and back show changes the scale can't. | text |
| 639 | Add progress photos | title |
| 662 | Checked in for the week of {dayMonth(week)} | text |
| 665 | Edit | title |
| 668 | Edit this week’s check-in | accessibilityLabel |
| 674 | How did your week go? | text |
| 675 | Check in | title |
| 680 | {r.trainer_name}: | text |
| 685 | See all check-ins | title |

#### `apps/client/src/app/(app)/progress/check-in.tsx`

client only. 26 strings.

| Line | Text | Where |
|---|---|---|
| 72 | Couldn’t load your check-ins. Check your connection and try again. | setError() |
| 112 | Try again | label: |
| 123 | Your week of {dayMonth(week)} | text |
| 136 | Check-in sent. | setSent() |
| 136 | Check-in updated. | setSent() |
| 144 | When you have a trainer, they’ll see your check-ins. | text |
| 146 | ${trainers[0]} sees your check-in and can reply. | text |
| 147 | Your trainers see your check-in and can reply. | text |
| 152 | Past check-ins | title |
| 197 | Pick an answer for each question. | setProblem() |
| 207 | Enter a weight between ${rangeLabel(fromKg(20, unit), fromKg(400, unit), 1, unit)}. | setProblem() |
| 243 | Wins this week | label |
| 246 | What went well? | placeholder |
| 252 | Struggles | label |
| 255 | What was hard? | placeholder |
| 261 | Weight in ${unit} | label |
| 269 | Send check-in | title |
| 269 | Update check-in | title |
| 281 | Week of {dayMonth(checkIn.week_start)} | text |
| 284 | – | text |
| 287 | Weight | label |
| 288 | Wins | label |
| 289 | Struggles | label |
| 300 | · {dayMonth(dayKey(new Date(r.updated_at)))} | text |
| 317 | {label}: | text |
| 328 | Loading | accessibilityLabel |

#### `apps/client/src/app/(app)/progress/photos.tsx`

client only. 25 strings.

| Line | Text | Where |
|---|---|---|
| 105 | Couldn’t load your photos. Check your connection and try again. | setError() |
| 141 | Couldn’t load older photos. Check your connection and try again. | setProblem() |
| 176 | The photo couldn’t be added. Try another one. | photoError() |
| 193 | Delete this photo? | confirm() |
| 194 | Your ${POSE_LABELS[photo.pose].toLowerCase()} photo from ${dayMonth(photo.day)} will be deleted. | confirm() |
| 195 | Delete | confirm() |
| 210 | That didn’t delete. Check your connection and try again. | setProblem() |
| 243 | Try again | label: |
| 250 | Today | title |
| 251 | Loading | accessibilityLabel |
| 266 | Today | title |
| 277 | ${pose.label} photo, ${dayMonth(photo.day)} | accessibilityLabel |
| 277 | Add ${pose.label.toLowerCase()} photo | accessibilityLabel |
| 312 | Compare | title |
| 319 | Try again | label: |
| 320 | Your first photos couldn’t be loaded. | text |
| 329 | ${i === 0 ? 'First' : 'Latest'} · ${dayMonth(photo.day)} | label |
| 337 | Add another ${POSE_LABELS[compare].toLowerCase()} photo on a later day to see the change. | text |
| 338 | No ${POSE_LABELS[compare].toLowerCase()} photos yet. | text |
| 345 | Earlier | title |
| 369 | Show older | title |
| 386 | ${POSE_LABELS[target.pose]} photo | title |
| 387 | Take photo | title |
| 389 | Choose from library | title |
| 414 | ${POSE_LABELS[photo.pose]} photo, ${dayMonth(photo.day)} | accessibilityLabel |

#### `apps/client/src/components/line-chart.tsx`

identical to `apps/coach/src/components/line-chart.tsx`. 1 string.

| Line | Text | Where |
|---|---|---|
| 176 | Nothing logged yet. | text |

#### `apps/client/src/components/scale-choice.tsx`

client only. 1 string.

| Line | Text | Where |
|---|---|---|
| 31 | ${question.short}: ${n}, ${word.toLowerCase()} | accessibilityLabel |

#### `apps/client/src/components/photo-viewer.tsx`

differs from `apps/coach/src/components/photo-viewer.tsx` (210 changed lines); texts also in the coach file: 1 of 6. 6 strings.

| Line | Text | Where |
|---|---|---|
| 51 | ${pose} · ${dayMonth(photo.day)} | text |
| 54 | Close | accessibilityLabel |
| 67 | ${pose} photo, ${dayMonth(photo.day)} | accessibilityLabel |
| 70 | The photo could not be loaded. Check your connection. | text |
| 84 | Replace | text |
| 94 | Delete | text |

#### `apps/client/src/components/seen-by.tsx`

client only. 4 strings.

| Line | Text | Where |
|---|---|---|
| 35 | Only you can see these. When you have a trainer, they’ll see them too. | words = |
| 36 | Only you can see this. When you have a trainer, they’ll see it too. | words = |
| 38 | Only you and your trainers can see these. | words = |
| 39 | Your trainers can see this. | words = |

#### `apps/client/src/lib/habits.ts`

client only. No user-visible text.

#### `apps/client/src/lib/progress.ts`

differs from `apps/coach/src/lib/progress.ts` (606 changed lines); texts also in the coach file: 37 of 42. 42 strings.

| Line | Text | Where |
|---|---|---|
| 22 | Waist | label: |
| 23 | Hips | label: |
| 24 | Chest | label: |
| 25 | Arm | label: |
| 26 | Thigh | label: |
| 31 | Front | label: |
| 32 | Side | label: |
| 33 | Back | label: |
| 89 | How was your week? | label: |
| 90 | Overall | short: |
| 91 | Good | words: |
| 91 | Great | words: |
| 91 | Not great | words: |
| 91 | Okay | words: |
| 91 | Rough | words: |
| 93 | Energy | label: |
| 93 | Energy | short: |
| 93 | High | words: |
| 93 | Low | words: |
| 93 | Okay | words: |
| 93 | Very high | words: |
| 93 | Very low | words: |
| 94 | Sleep | label: |
| 94 | Sleep | short: |
| 94 | Good | words: |
| 94 | Great | words: |
| 94 | Okay | words: |
| 94 | Poor | words: |
| 94 | Very poor | words: |
| 95 | Stress | label: |
| 95 | Stress | short: |
| 95 | High | words: |
| 95 | Low | words: |
| 95 | Some | words: |
| 95 | Very high | words: |
| 95 | Very low | words: |
| 302 | Allow the camera in your phone settings, then try again. | new Error() |
| 316 | Could not read that photo. Try another one. | new Error() |
| 320 | You have ${formatNumber(MAX_PHOTO_FILES)} progress photos, the most there’s room for. Delete some old ones to add more. | FOLDER_FULL = |
| 321 | The photo couldn’t be uploaded. Check your connection and try again. | UPLOAD_FAILED = |
| 360 | That didn’t save. Check your connection and try again. | new Error() |
| 414 | Your trainer | String() |

#### `apps/client/src/lib/photo.ts`

differs from `apps/coach/src/lib/photo.ts` (2 changed lines); texts also in the coach file: 1 of 1. 1 string.

| Line | Text | Where |
|---|---|---|
| 37 | Could not read the photo. | new Error() |


## 9. Chat and calls

The Chats tab, a chat, photos in chat, voice and video calls, and joining a video session. Notes: call lines in the
chat are built from a word and a length (`lib/chat.ts:210-228`); a photo message preview starts with an emoji
(`lib/chat.ts:249`); the call page (`lib/call-page.ts:45`) is HTML with no visible words.

#### `apps/client/src/app/(app)/(tabs)/chats.tsx`

client only. 11 strings.

| Line | Text | Where |
|---|---|---|
| 54 | Chats | title |
| 59 | No chats yet | title: |
| 60 | ${invites.length > 1 ? 'Trainers have' : `${trainerTitle(first)} has`} invited you to train with them. Accept on Home to message and call them here. | message: · plural in code |
| 63 | See invite | title · plural in code |
| 63 | See invites | title · plural in code |
| 70 | No chats yet | title: |
| 71 | Messages and calls with ${ownFirst} show up here. | message: |
| 74 | Message ${ownFirst} | title |
| 87 | No chats yet | title: |
| 88 | Once you accept your trainer’s invite, you can message and call them here. | message: |
| 91 | Find a trainer | title |

#### `apps/client/src/app/(app)/chat/[id].tsx`

identical to `apps/coach/src/app/(app)/chat/[id].tsx`. 40 strings.

| Line | Text | Where |
|---|---|---|
| 82 | Chat | otherName = |
| 127 | Could not load your messages. Check your internet and try again. | setError() |
| 397 | Delete | confirm() |
| 397 | Delete message? | confirm() |
| 397 | This deletes it for you and ${otherName}. | confirm() |
| 402 | Could not delete that message. Try again. | setError() |
| 411 | Could not open that photo. Try another one. | setError() |
| 417 | Send a photo | Alert.alert() |
| 418 | Take a photo | text: |
| 419 | Choose from your phone | text: |
| 420 | Cancel | text: |
| 456 | Back | label |
| 462 | typing… | text |
| 466 | Video call ${otherName} | label |
| 467 | Voice call ${otherName} | label |
| 473 | More for ${otherName} | label |
| 506 | Try again | label: |
| 507 | Your messages couldn’t be loaded. | text |
| 513 | Say hi to {otherName.split(' ')[0] \|\| otherName} | text |
| 515 | Messages and calls here are just between the two of you. {canCall ? ' Tap the phone or camera at the top to call.' : ''} | text |
| 564 | ${otherName.split(' ')[0] \|\| otherName} won’t see your messages for now. | text |
| 570 | Photo ready. Add a caption or tap send. | text |
| 575 | Remove photo | accessibilityLabel |
| 585 | Send a photo | accessibilityLabel |
| 591 | Add a caption | placeholder |
| 591 | Message | placeholder |
| 603 | Message | accessibilityLabel |
| 612 | Send | accessibilityLabel |
| 627 | Photo | accessibilityLabel |
| 633 | Close photo | accessibilityLabel |
| 645 | Loading messages | accessibilityLabel |
| 680 | shared a reel${reel ? ` by ${authorName(reel)}` : reel === null ? ' that is no longer available' : ''} | said = |
| 681 | said ${message.kind === 'image' ? 'a photo' : ''} ${message.body ?? ''} | said = |
| 684 | Sending | status = |
| 686 | Not sent | status = |
| 688 | Read | status = |
| 689 | Sent | status = |
| 701 | ${mine ? 'You' : 'They'} ${said}, ${timeOf(message.created_at)}${mine ? `, ${status}` : ''} | accessibilityLabel |
| 737 | Not sent. Tap to try again. | text |
| 752 | ${label}, ${timeOf(message.created_at)}${onCall ? '. Tap to call back.' : ''} | accessibilityLabel |

#### `apps/client/src/app/(app)/call.tsx`

identical to `apps/coach/src/app/(app)/call.tsx`. 64 strings.

| Line | Text | Where |
|---|---|---|
| 51 | Allow the microphone in your phone settings to make calls. | returned by askPermissions() |
| 54 | Allow the camera in your phone settings to make video calls. | returned by askPermissions() |
| 66 | Allow the camera and microphone for this site in your browser to make video calls. | text: |
| 67 | Allow the microphone for this site in your browser to make calls. | text: |
| 73 | Allow the camera and microphone in your phone settings to make video calls. | text: |
| 74 | Allow the microphone in your phone settings to make calls. | text: |
| 81 | Your camera or microphone is in use by another app. Close it and try again. | text: |
| 82 | Your microphone is in use by another app. Close it and try again. | text: |
| 89 | No camera or microphone was found. Check they are connected and try again. | text: |
| 90 | No microphone was found. Check it is connected and try again. | text: |
| 96 | Could not use your camera or microphone. Allow them in your settings and try again. | text: |
| 97 | Could not use your microphone. Allow it in your settings and try again. | text: |
| 106 | The call could not connect. Check your internet and try again. | COULD_NOT_CONNECT = |
| 107 | The call dropped. Check your internet and try again. | DROPPED = |
| 115 | Answered on another device. | ANSWERED_ELSEWHERE = |
| 184 | Call | otherName = |
| 360 | Call ended. | finish() |
| 374 | Call cancelled. | plain = |
| 374 | Call ended. | plain = |
| 400 | Couldn’t switch camera. | setNotice() |
| 439 | Missed call. | returned by missedText() |
| 459 | Missed call. | finish() |
| 460 | ${otherName} declined the call. | finish() |
| 461 | ${otherName} is on another call. | finish() |
| 462 | Missed call. | finish() |
| 462 | No answer. | finish() |
| 463 | Call ended. | finish() |
| 513 | ${otherName} is calling you. | finish() |
| 539 | Call ended. | finish() |
| 541 | Missed call. | finish() |
| 541 | This call has ended. | finish() |
| 561 | Call ended. | finish() |
| 573 | You can’t call yourself. | message = |
| 574 | Could not start the call. Check your internet and try again. | finish() |
| 585 | ${started.callee_name} is on another call. | finish() |
| 609 | No answer. | finish() |
| 642 | Decline the call? | Alert.alert() |
| 642 | End the call? | Alert.alert() |
| 643 | Stay | text: |
| 644 | Decline | text: |
| 644 | End call | text: |
| 662 | Call ended. | finish() |
| 704 | Call ended. | finish() |
| 704 | Missed call. | finish() |
| 711 | Could not answer. Check your internet and try again. | finish() |
| 729 | Call declined. | finish() |
| 746 | Calling… | status = |
| 748 | Ringing… | status = |
| 751 | Incoming video call | status = |
| 752 | Incoming voice call | status = |
| 754 | Connecting… | status = |
| 757 | Reconnecting… | status = |
| 759 | Call ended. | status = |
| 785 | More for ${otherName} | accessibilityLabel |
| 803 | Decline | label |
| 804 | Answer | label |
| 813 | Open settings | label |
| 817 | Close | label |
| 825 | Mute | label |
| 825 | Unmute | label |
| 833 | Camera off | label |
| 833 | Camera on | label |
| 841 | Flip camera | label |
| 845 | End call | label |

#### `apps/client/src/components/chat-list.tsx`

identical to `apps/coach/src/components/chat-list.tsx`. 10 strings.

| Line | Text | Where |
|---|---|---|
| 77 | Search chats | placeholder |
| 85 | Chats could not be loaded | title |
| 86 | Check your internet connection and try again. | message |
| 87 | Try again | title |
| 90 | Try another name. | message |
| 90 | No chats match | title |
| 126 | ${chat.other_name}. ${preview}${unread ? `. ${chat.unread} unread` : ''} | accessibilityLabel |
| 148 | Read | accessibilityLabel |
| 148 | Sent | accessibilityLabel |
| 168 | 99+ | text |

#### `apps/client/src/components/join-call.tsx`

differs from `apps/coach/src/components/join-call.tsx` (80 changed lines); texts also in the coach file: 4 of 4. 4 strings.

| Line | Text | Where |
|---|---|---|
| 70 | Join video call | title |
| 73 | Join video call with ${name} | accessibilityLabel |
| 83 | Join video call with ${name} | accessibilityLabel |
| 89 | Join video call | text |

#### `apps/client/src/components/on-video-button.tsx`

identical to `apps/coach/src/components/on-video-button.tsx`. No user-visible text.

#### `apps/client/src/components/call-view.tsx`

identical to `apps/coach/src/components/call-view.tsx`. No user-visible text.

#### `apps/client/src/components/call-view.web.tsx`

identical to `apps/coach/src/components/call-view.web.tsx`. 1 string.

| Line | Text | Where |
|---|---|---|
| 38 | Call | title |

#### `apps/client/src/lib/chat.ts`

identical to `apps/coach/src/lib/chat.ts`. 19 strings.

| Line | Text | Where |
|---|---|---|
| 206 | ${hours}:${String(minutes).padStart(2, '0')}:${ss} | returned by formatSeconds() |
| 206 | ${minutes}:${ss} | returned by formatSeconds() |
| 214 | video call | kind = |
| 214 | voice call | kind = |
| 215 | Video call | Kind = |
| 215 | Voice call | Kind = |
| 218 | ${Kind} · ${length} | returned by callLabel() |
| 220 | Calling… | returned by callLabel() |
| 220 | Incoming ${kind} | returned by callLabel() |
| 222 | ${Kind} declined | returned by callLabel() |
| 223 | ${Kind} · on another call | returned by callLabel() |
| 224 | Cancelled ${kind} | returned by callLabel() |
| 225 | ${Kind} · no answer | returned by callLabel() |
| 227 | Missed ${kind} | returned by callLabel() |
| 236 | Say hi | returned by previewOf() |
| 249 | 📷 Photo | returned by previewOf() |
| 249 | 📷 ${chat.last_body} | returned by previewOf() |
| 264 | Today | returned by dayLabel() |
| 267 | Yesterday | returned by dayLabel() |

#### `apps/client/src/lib/chat-live.tsx`

differs from `apps/coach/src/lib/chat-live.tsx` (52 changed lines). No user-visible text.

#### `apps/client/src/lib/chat-photo.ts`

identical to `apps/coach/src/lib/chat-photo.ts`. 2 strings.

| Line | Text | Where |
|---|---|---|
| 36 | Allow the camera in your phone settings, then try again. | new ChatPhotoError() |
| 50 | Could not read that photo. Try another one. | new ChatPhotoError() |

#### `apps/client/src/lib/chat-role.ts`

differs from `apps/coach/src/lib/chat-role.ts` (5 changed lines). No user-visible text.

#### `apps/client/src/lib/calls.ts`

identical to `apps/coach/src/lib/calls.ts`. No user-visible text.

#### `apps/client/src/lib/call-page.ts`

identical to `apps/coach/src/lib/call-page.ts`. No user-visible text.

#### `apps/client/src/lib/ring.ts`

identical to `apps/coach/src/lib/ring.ts`. No user-visible text.


## 10. Social

Reels, stories, posting, comments, likes, sharing a reel, reporting and blocking, and the Community Rules people
agree to before their first post. Notes: the report sheet's reasons live in the owner rules file (summary item 9);
the shared link's message is "Watch this reel on Voltrix" (`lib/share-reel.ts:66`).

#### `apps/client/src/app/(app)/(tabs)/reels.tsx`

differs from `apps/coach/src/app/(app)/(tabs)/reels.tsx` (67 changed lines); texts also in the coach file: 9 of 10. 10 strings.

| Line | Text | Where |
|---|---|---|
| 82 | Could not load reels. | plainError() |
| 250 | No reels yet | text |
| 253 | Share a short training video. Everyone on Voltrix will see it. | text |
| 255 | Post a reel | title |
| 266 | Try again | title |
| 274 | Reels | text |
| 279 | Refresh reels | label |
| 284 | Turn sound off | label |
| 284 | Turn sound on | label |
| 288 | Post a reel | label |

#### `apps/client/src/app/(app)/reel/[id].tsx`

differs from `apps/coach/src/app/(app)/reel/[id].tsx` (37 changed lines); texts also in the coach file: 6 of 6. 6 strings.

| Line | Text | Where |
|---|---|---|
| 106 | Could not load this reel | text |
| 106 | This reel is no longer available | text |
| 111 | Check your internet and try again. | text |
| 114 | Try again | title |
| 130 | Close | accessibilityLabel |
| 137 | Reel | text |

#### `apps/client/src/app/(app)/stories/[author].tsx`

differs from `apps/coach/src/app/(app)/stories/[author].tsx` (20 changed lines); texts also in the coach file: 15 of 16. 16 strings.

| Line | Text | Where |
|---|---|---|
| 88 | This story has ended. | setError() |
| 106 | Could not load stories. | plainError() |
| 243 | Story from ${name} | accessibilityLabel |
| 263 | Next story | accessibilityLabel |
| 287 | See ${name}'s profile | accessibilityLabel |
| 293 | Your story | text |
| 303 | More options | accessibilityLabel |
| 308 | Close | accessibilityLabel |
| 320 | See who liked your story | accessibilityLabel |
| 321 | See who liked your story, ${likes} ${likes === 1 ? 'like' : 'likes'} | accessibilityLabel · plural in code |
| 329 | See likes | text |
| 331 | ${compactCount(likes)} ${likes === 1 ? 'like' : 'likes'} | text · plural in code |
| 332 | No likes yet | text |
| 338 | Like story | accessibilityLabel |
| 338 | Unlike story | accessibilityLabel |
| 399 | Close | accessibilityLabel |

#### `apps/client/src/app/(app)/posts/new.tsx`

differs from `apps/coach/src/app/(app)/posts/new.tsx` (9 changed lines); texts also in the coach file: 16 of 20. 20 strings.

| Line | Text | Where |
|---|---|---|
| 49 | Could not open that. Try another one. | setError() |
| 62 | Could not share it. Try again. | plainError() |
| 67 | New reel | title = |
| 67 | New story | title = |
| 72 | I agree | title |
| 77 | Share reel | title |
| 77 | Share to your story | title |
| 81 | Choose another | title |
| 92 | Community rules | text |
| 95 | Everyone on Voltrix can see what you share. Before your first post, please agree to keep it: | text |
| 115 | ${REEL_LENGTH_HINT} Everyone on Voltrix can watch them. | text |
| 116 | Your story shows on everyone’s Home for 24 hours, then disappears. | text |
| 121 | Record a video | title |
| 121 | Take a photo or video | title |
| 128 | Choose a file | title |
| 128 | Choose from your phone | title |
| 146 | Your photo | accessibilityLabel |
| 154 | Caption | label |
| 156 | Say something about your video | placeholder |
| 166 | Uploading your video. Keep Voltrix open until it's done. | text |

#### `apps/client/src/app/(app)/rules.tsx`

identical to `apps/coach/src/app/(app)/rules.tsx`. No user-visible text.

#### `apps/client/src/components/stories-row.tsx`

identical to `apps/coach/src/components/stories-row.tsx`. 5 strings.

| Line | Text | Where |
|---|---|---|
| 44 | Add to your story | accessibilityLabel |
| 44 | Your story | accessibilityLabel |
| 52 | Add to your story | accessibilityLabel |
| 65 | Your story | text |
| 75 | ${name}'s story${unseen ? ', new' : ''} | accessibilityLabel |

#### `apps/client/src/components/reel-card.tsx`

identical to `apps/coach/src/components/reel-card.tsx`. 2 strings.

| Line | Text | Where |
|---|---|---|
| 17 | This reel is no longer available | text |
| 32 | Reel | text |

#### `apps/client/src/components/reel-view.tsx`

identical to `apps/coach/src/components/reel-view.tsx`. 9 strings.

| Line | Text | Where |
|---|---|---|
| 102 | Turn sound off | accessibilityLabel |
| 102 | Turn sound on | accessibilityLabel |
| 115 | Like | label |
| 115 | Unlike | label |
| 122 | Comments | label |
| 126 | Share | label |
| 127 | More options | label |
| 133 | See ${name}'s profile | accessibilityLabel |
| 141 | You | text |

#### `apps/client/src/components/comments-sheet.tsx`

identical to `apps/coach/src/components/comments-sheet.tsx`. The Remove and Suspend choices (`:513`, `:533`) show only to the owner. 32 strings.

| Line | Text | Where |
|---|---|---|
| 282 | Something went wrong. Try again. | plainError() |
| 293 | Delete | confirm() |
| 293 | Delete comment? | confirm() |
| 293 | It will be removed for everyone. | confirm() |
| 320 | Block ${name}? | confirm() |
| 321 | You won’t see each other’s stories, reels or comments. ${name} won’t be told. You can unblock them in Settings. | confirm() |
| 322 | Block | confirm() |
| 346 | Close comments | accessibilityLabel |
| 363 | Comments | text |
| 370 | Close comments | accessibilityLabel |
| 377 | Loading comments | accessibilityLabel |
| 385 | Could not load the comments | text |
| 388 | Check your internet and try again. | text |
| 390 | Try again | title |
| 406 | No comments yet | title |
| 407 | Be the first to say something nice. | message |
| 433 | {remaining} {remaining === 1 ? 'letter' : 'letters'} left | text · plural in code |
| 440 | Add a comment… | placeholder |
| 452 | Add a comment | accessibilityLabel |
| 461 | Post comment | accessibilityLabel |
| 472 | Close options | accessibilityLabel |
| 481 | Delete comment | label |
| 492 | Report comment | label |
| 499 | Block ${chosenName} | label |
| 513 | Remove comment… | label |
| 533 | Suspend ${chosenName}… | label |
| 560 | Cancel | title |
| 612 | Posting… | when = |
| 614 | Not posted | when = |
| 622 | See ${name}'s profile | accessibilityLabel |
| 650 | Tap to try again. | text |
| 659 | Options for ${name}'s comment | accessibilityLabel |

#### `apps/client/src/components/likers-sheet.tsx`

identical to `apps/coach/src/components/likers-sheet.tsx`. 7 strings.

| Line | Text | Where |
|---|---|---|
| 51 | Liked by | title |
| 58 | Could not load | title |
| 59 | Check your internet and try again. | message |
| 65 | No likes yet | title |
| 66 | When people like your story, you’ll see them here. | message |
| 73 | Voltrix member | title |
| 86 | Done | title |

#### `apps/client/src/components/post-menu.tsx`

identical to `apps/coach/src/components/post-menu.tsx`. The Remove and Suspend choices (`:160`, `:167`) show only to the owner. 16 strings.

| Line | Text | Where |
|---|---|---|
| 79 | Something went wrong. Try again. | plainError() |
| 87 | Delete this reel? | confirm() |
| 87 | Delete this story? | confirm() |
| 88 | It will be removed for everyone. | confirm() |
| 89 | Delete | confirm() |
| 101 | Block ${name}? | confirm() |
| 102 | You won’t see each other’s stories or reels. ${name} won’t be told. You can unblock them in Settings. | confirm() |
| 103 | Block | confirm() |
| 147 | Delete | label |
| 147 | Deleting… | label |
| 150 | Report | label |
| 151 | Block ${name} | label |
| 160 | Remove reel… | label |
| 160 | Remove story… | label |
| 167 | Suspend ${name}… | label |
| 188 | Cancel | title |

#### `apps/client/src/components/share-sheet.tsx`

identical to `apps/coach/src/components/share-sheet.tsx`. 24 strings.

| Line | Text | Where |
|---|---|---|
| 76 | Couldn’t send it. Check your internet and try again. | text: |
| 76 | This reel can’t be shared. | text: |
| 86 | Getting the video ready… | text: |
| 86 | Opening… | text: |
| 90 | Link copied | text: |
| 95 | Couldn’t copy the link. You can copy it from here: | text: |
| 96 | Couldn’t share the video. Check your internet and try again. | text: |
| 102 | Copy link | outLabel = |
| 102 | Share to other apps | outLabel = |
| 105 | Share reel | title |
| 106 | Send in chat | title |
| 108 | Try again | label: |
| 109 | Couldn't load your chats. | text |
| 129 | No chats yet | title |
| 130 | When you have one, you can send reels there. | message |
| 138 | Paste it in any app | subtitle |
| 138 | WhatsApp, Instagram and more | subtitle |
| 164 | Reel link: ${status.link} | accessibilityLabel |
| 169 | Done | title |
| 192 | Send | title |
| 192 | Sent | title |
| 192 | Try again | title |
| 196 | Send to ${chat.other_name} | accessibilityLabel |
| 196 | Sent to ${chat.other_name} | accessibilityLabel |

#### `apps/client/src/components/report-sheet.tsx`

identical to `apps/coach/src/components/report-sheet.tsx`. "Open in Owner centre" (`:363`) shows only to the owner. 25 strings.

| Line | Text | Where |
|---|---|---|
| 102 | Report ${first} | title = |
| 102 | Report this ${target.kind} | title = |
| 112 | Your report didn’t send. Check your connection and try again. | plainError() |
| 126 | Block ${first}? | confirm() |
| 127 | You won’t see each other’s stories, reels or comments. ${first} won’t be told. You can unblock them in Settings. | confirm() |
| 128 | Block | confirm() |
| 143 | ${first} is blocked | toast() |
| 154 | Thanks for telling us | text |
| 157 | We look first at reports about children, self-harm, intimate images and threats. {person ? '' : ` You won’t see this ${target.kind} again.`} | text |
| 163 | If someone is in danger right now, call your local emergency number.${inSouthAfrica ? ' In South Africa, call 10111 or 112.' : ''} | text |
| 172 | Find a helpline | label: |
| 176 | If it’s you, or you’re worried about someone, you can find a free, confidential helpline in your country at findahelpline.com.${inSouthAfrica ? ' In South Africa, SADAG’s Suicide Crisis Helpline is free on 0800 567 567, any time.' : ''} | text |
| 185 | Done | title |
| 187 | Block ${first} | title |
| 227 | Someone may be in danger | title |
| 230 | Something else wrong | title |
| 234 | What happened? | label |
| 240 | Tell us what happened, in your own words. | placeholder |
| 245 | ${first} won’t know who reported it. | text |
| 245 | ${first} won’t know who reported them. | text |
| 250 | Send report | title |
| 256 | Cancel | title |
| 349 | Report ${first} | title |
| 363 | Open in Owner centre | title |
| 375 | Cancel | title |

#### `apps/client/src/components/community-rules.tsx`

identical to `apps/coach/src/components/community-rules.tsx`. The numbered rules come from the Community Rules' "The short version" block (`components/legal/legal-content.ts:942`). 2 strings.

| Line | Text | Where |
|---|---|---|
| 32 | We have zero tolerance for objectionable content and abusive users. We remove content that breaks these rules, and people who break them seriously or repeatedly lose their account. | text |
| 35 | Read the full Community Rules | label |

#### `apps/client/src/lib/posts.ts`

differs from `apps/coach/src/lib/posts.ts` (21 changed lines); texts also in the coach file: 11 of 11. 11 strings.

| Line | Text | Where |
|---|---|---|
| 49 | Spam or scam | spam: |
| 50 | Nudity or sexual content | nudity: |
| 51 | Violence or dangerous acts | violence: |
| 52 | Hate speech or symbols | hate: |
| 53 | Bullying or harassment | bullying: |
| 54 | Something else | other: |
| 64 | Voltrix member | returned by authorName() |
| 70 | now | returned by timeAgo() |
| 71 | ${minutes}m | returned by timeAgo() |
| 73 | ${hours}h | returned by timeAgo() |
| 74 | ${Math.floor(hours / 24)}d | returned by timeAgo() |

#### `apps/client/src/lib/social.ts`

identical to `apps/coach/src/lib/social.ts`. 4 strings.

| Line | Text | Where |
|---|---|---|
| 32 | 🎬 Reel | REEL_MESSAGE = |
| 44 | ${n < 10_000 ? (Math.floor(n / 100) / 10).toString() : Math.floor(n / 1000)}K | returned by compactCount() |
| 45 | ${n < 10_000_000 ? (Math.floor(n / 100_000) / 10).toString() : Math.floor(n / 1_000_000)}M | returned by compactCount() |
| 111 | This comment can’t be reported any more. | new Error() |

#### `apps/client/src/lib/share-reel.ts`

identical to `apps/coach/src/lib/share-reel.ts`. 4 strings.

| Line | Text | Where |
|---|---|---|
| 14 | Couldn’t copy the link | ?() |
| 59 | Share reel | dialogTitle: |
| 66 | Watch this reel on Voltrix | text: |
| 66 | Voltrix reel | title: |

#### `apps/client/src/lib/media.ts`

differs from `apps/coach/src/lib/media.ts` (4 changed lines); texts also in the coach file: 9 of 10. 10 strings.

| Line | Text | Where |
|---|---|---|
| 28 | Reels are short videos, about 30 seconds. | REEL_LENGTH_HINT = |
| 30 | Reels are videos up to ${MAX_VIDEO_SECONDS} seconds. | REEL_LENGTH_HINT = |
| 31 | Reels are videos up to ${MAX_VIDEO_SECONDS} seconds and 50 MB. | REEL_LENGTH_HINT = |
| 68 | Voltrix needs your camera for this. Allow it in your phone settings, then try again. | new MediaError() |
| 79 | Reels are videos. Pick a video instead. | new MediaError() |
| 88 | Could not read the photo. Try another one. | new MediaError() |
| 106 | Videos can be up to ${MAX_VIDEO_SECONDS} seconds. This one is ${Math.round(seconds)}. | new MediaError() |
| 109 | Please use an MP4 or MOV video, so it plays on every phone. | new MediaError() |
| 129 | This video is too big to share (over 50 MB). Try a shorter clip, about 30 seconds. | new MediaError() |
| 130 | This video is too big to share (over 50 MB). Try a shorter clip. | new MediaError() |

#### `apps/client/src/lib/media-cache.ts`

identical to `apps/coach/src/lib/media-cache.ts`. No user-visible text.

#### `apps/client/src/lib/owner-rules.ts` (lines 203–232)

identical to `apps/coach/src/lib/owner-rules.ts`. Only the report reasons, which every user sees in the report sheet. The rest of the file is owner centre. 16 strings.

| Line | Text | Where |
|---|---|---|
| 210 | A child at risk | label: |
| 213 | An intimate image shared without consent | label: |
| 218 | A threat of violence | label: |
| 219 | Self-harm or suicide | label: |
| 220 | Nudity or sexual content | label: |
| 221 | Hate | label: |
| 222 | Harassment or stalking | label: |
| 223 | False and damaging claims | label: |
| 224 | Copyright or music | label: |
| 225 | A dangerous challenge or substance | label: |
| 226 | Pretending to be someone | label: |
| 227 | A scam | label: |
| 228 | Under 18 | label: |
| 229 | Spam | label: |
| 230 | Inappropriate behaviour | label: |
| 231 | Something else | label: |

#### `apps/client/src/lib/owner.ts` (lines 9–9)

identical to `apps/coach/src/lib/owner.ts`. Only `NOT_READY`, which the report sheet shows (`components/report-sheet.tsx:52`). The rest of the file is owner centre. 1 string.

| Line | Text | Where |
|---|---|---|
| 9 | That isn’t ready yet. Try again later. | NOT_READY = |


## 11. Settings

The Settings list, profile, account and password, email change, appearance (theme and colour names), units,
privacy and blocked people, help, the calendar link, sign out elsewhere and deleting the account.

#### `apps/client/src/app/(app)/settings/index.tsx`

differs from `apps/coach/src/app/(app)/settings/index.tsx` (171 changed lines); texts also in the coach file: 2 of 14. 14 strings.

| Line | Text | Where |
|---|---|---|
| 41 | Your profile | name = |
| 91 | Profile: ${name} | accessibilityLabel |
| 98 | My trainers | title |
| 109 | Archived you for now | subtitle |
| 111 | Archived | label |
| 112 | ${title}, archived you for now | accessibilityLabel |
| 122 | No trainer yet | title |
| 125 | You haven't joined a trainer. When a trainer invites you, the invite shows on Home. | text |
| 135 | Your trainers could not be loaded. Check your connection. | text |
| 152 | Signed in with your Voltrix Coach account. To delete it, use Voltrix Coach. | text |
| 205 | Join a trainer with a code | title |
| 208 | Enter the code from your trainer’s message | text |
| 227 | Try again | label: |
| 228 | Your account details could not be loaded. Check your connection. | text |

#### `apps/client/src/lib/settings-rows.ts`

differs from `apps/coach/src/lib/settings-rows.ts` (134 changed lines); texts also in the coach file: 17 of 22. `lib/settings-rows.ts:120` and `:142` reserve rows for WhatsApp and Language. 22 strings.

| Line | Text | Where |
|---|---|---|
| 91 | Health form | title: |
| 92 | Not filled in | returned |
| 92 | Signed ${dayMonth(new Date(c.health.signed_at))} | returned |
| 102 | Calendar link | title: |
| 105 | In Voltrix Coach | returned |
| 105 | Off | returned |
| 105 | On | returned |
| 115 | Notifications | title: |
| 126 | Messages from Voltrix | title: |
| 127 | ${c.unseen} new | returned |
| 127 | About your account, from Voltrix | returned |
| 137 | Workouts and units | title: |
| 138 | ${UNITS[c.settings.units]} · ${LENGTHS[c.settings.lengths]} | returned |
| 148 | Appearance | title: |
| 149 | ${APPEARANCE[c.settings.appearance]} · ${ACCENTS[c.settings.accent].label} | returned |
| 157 | Privacy | title: |
| 158 | Blocked people and who sees what you share | subtitle: |
| 166 | Account and password | title: |
| 167 | Email and password | returned |
| 175 | Help | title: |
| 176 | Terms, privacy and app version | subtitle: |
| 186 | Sign out | title: |

#### `apps/client/src/components/settings-parts.tsx`

differs from `apps/coach/src/components/settings-parts.tsx` (430 changed lines); texts also in the coach file: 35 of 51. 51 strings.

| Line | Text | Where |
|---|---|---|
| 40 | Light | light: |
| 41 | Dark | dark: |
| 42 | Auto | system: |
| 47 | Kilograms | kg: |
| 48 | Pounds | lb: |
| 52 | Centimetres | cm: |
| 53 | Inches | in: |
| 92 | Try again | label: |
| 93 | ${what} couldn’t be loaded. | text |
| 106 | Saved | toast() |
| 185 | Photo saved | toast() |
| 188 | The photo could not be saved. | plainError() |
| 205 | Photo removed | toast() |
| 213 | Add a photo | title |
| 213 | Change photo | title |
| 220 | Remove | title |
| 224 | Your photo shows on your stories and reels. | text |
| 249 | Enter your name. | setError() |
| 254 | Profile saved | toast() |
| 261 | Your name | label |
| 270 | Save name | title |
| 283 | Use at least 8 characters. | setError() |
| 289 | Password changed | toast() |
| 296 | New password | label |
| 303 | Change password | title |
| 324 | Turn on ${name} for Voltrix | confirmIdentity() |
| 325 | ${name} didn’t work, so it is still off. | setError() |
| 334 | Unlock with ${name} | title |
| 335 | Asked each time the app opens | subtitle |
| 338 | Unlock with ${name} | accessibilityLabel |
| 363 | Before each session | title |
| 367 | A notification ${leadLabel(settings.reminder)} before every booked session. | text |
| 368 | Session reminders are off. | text |
| 369 |  On a computer, only while Voltrix is open. | text |
| 374 | Notifications are blocked in this browser. Allow them for this site, then pick a time again. | text |
| 375 | Notifications are off for Voltrix. Turn them on in your phone settings, then pick a time again. | text |
| 387 | Weights | title |
| 390 | Body measurements | title |
| 402 | Theme | title |
| 409 | Auto follows your phone. | text |
| 412 | Colour | title |
| 436 | {ACCENTS[settings.accent].label}, for the main button on each screen. | text |
| 473 | ${person.name \|\| 'Voltrix member'} unblocked | toast() |
| 475 | Could not unblock. Try again. | plainError() |
| 485 | Try again | label: |
| 492 | Your blocked list couldn’t be loaded. | text |
| 501 | Voltrix member | name = |
| 509 | Unblock | title |
| 512 | Unblock ${name} | accessibilityLabel |
| 523 | People you block show up here. | message |
| 523 | No one blocked | title |

#### `apps/client/src/app/(app)/settings/profile.tsx`

differs from `apps/coach/src/app/(app)/settings/profile.tsx` (29 changed lines); texts also in the coach file: 1 of 1. 1 string.

| Line | Text | Where |
|---|---|---|
| 11 | Your profile | what |

#### `apps/client/src/app/(app)/settings/account.tsx`

differs from `apps/coach/src/app/(app)/settings/account.tsx` (15 changed lines); texts also in the coach file: 2 of 4. 4 strings.

| Line | Text | Where |
|---|---|---|
| 12 | Sign-in | title |
| 20 | These settings stay on this phone, so Voltrix Coach is not changed. | text |
| 21 | Your training and settings are saved to your account, so a new phone brings everything back. | text |
| 25 | Password | title |

#### `apps/client/src/components/change-email.tsx`

identical to `apps/coach/src/components/change-email.tsx`. 20 strings.

| Line | Text | Where |
|---|---|---|
| 45 | Email | title |
| 46 | – | subtitle |
| 56 | Change the email you sign in with | accessibilityHint |
| 97 | Enter your new email. | setError() |
| 98 | Check the email address and try again. | setError() |
| 99 | That’s already your email. | setError() |
| 132 | Email changed | toast() |
| 145 | Change email | title |
| 145 | Confirm it’s you | title |
| 145 | Confirm your new email | title |
| 149 | We’ll send a code to your new email, and one to ${current} to make sure it’s you. | text |
| 152 | New email | label |
| 162 | you@example.com | placeholder |
| 168 | Send code | title |
| 176 | We sent new codes to both addresses. Start with the one sent to ${to}. It works for 10 minutes. | intro |
| 178 | Now enter the code we sent to ${current}. It shows the change is really yours. | intro |
| 219 | Confirm | title |
| 220 | Use a different email | label |
| 230 | That email already has a Voltrix account. Use another one. | returned by changeProblem() |
| 232 | Wait a minute, then ask for another code. | returned by changeProblem() |

#### `apps/client/src/components/sign-out-others.tsx`

identical to `apps/coach/src/components/sign-out-others.tsx`. 6 strings.

| Line | Text | Where |
|---|---|---|
| 19 | Sign out | confirm() |
| 19 | Sign out everywhere else? | confirm() |
| 19 | This phone stays signed in. | confirm() |
| 25 | Signed out on your other phones and computers | toast() |
| 37 | Sign out on other phones and computers | title |
| 37 | Signing out… | title |

#### `apps/client/src/components/delete-account.tsx`

differs from `apps/coach/src/components/delete-account.tsx` (26 changed lines); texts also in the coach file: 7 of 9. 9 strings.

| Line | Text | Where |
|---|---|---|
| 27 | Delete your account? | confirm() |
| 28 | This permanently deletes your account, your workouts, progress photos and other progress, habits, stories, reels, photos and the messages you sent. It cannot be undone. | confirm() |
| 29 | Delete account | confirm() |
| 40 | Your progress photos couldn’t be removed. Check your connection and try again. | setError() |
| 61 | Owner accounts are removed only in the database. | text |
| 70 | Delete account | title |
| 70 | Deleting… | title |
| 88 | Delete account | label |
| 88 | Deleting… | label |

#### `apps/client/src/app/(app)/settings/appearance.tsx`

differs from `apps/coach/src/app/(app)/settings/appearance.tsx` (2 changed lines). No user-visible text.

#### `apps/client/src/constants/theme.ts`

differs from `apps/coach/src/constants/theme.ts` (47 changed lines); texts also in the coach file: 8 of 8. The accent colour names show in Settings › Appearance (`components/settings-parts.tsx:412-436`). 8 strings.

| Line | Text | Where |
|---|---|---|
| 10 | Voltrix orange | label: |
| 17 | Blue | label: |
| 24 | Green | label: |
| 31 | Teal | label: |
| 38 | Purple | label: |
| 45 | Pink | label: |
| 52 | Red | label: |
| 59 | Yellow | label: |

#### `apps/client/src/app/(app)/settings/units.tsx`

differs from `apps/coach/src/app/(app)/settings/units.tsx` (2 changed lines). No user-visible text.

#### `apps/client/src/app/(app)/settings/privacy.tsx`

differs from `apps/coach/src/app/(app)/settings/privacy.tsx` (41 changed lines); texts also in the coach file: 3 of 7. 7 strings.

| Line | Text | Where |
|---|---|---|
| 13 | When you join a trainer | title |
| 13 | Your trainers see | title |
| 16 | They will see your food diary, workouts, progress (including photos), check-ins, habits, your health form if you filled it in, your sessions with them and your chats with them. | text |
| 17 | Your food diary, workouts, progress (including photos), check-ins, habits, your health form if you filled it in, your sessions with them and your chats with them. | text |
| 20 | Blocked people | title |
| 25 | Privacy Policy | title |
| 26 | How Voltrix uses your information | subtitle |

#### `apps/client/src/app/(app)/settings/help.tsx`

differs from `apps/coach/src/app/(app)/settings/help.tsx` (4 changed lines); texts also in the coach file: 6 of 8. 8 strings.

| Line | Text | Where |
|---|---|---|
| 21 | What you and Voltrix agree to | subtitle |
| 29 | When to stop and see a doctor | subtitle |
| 37 | How we look after each other | subtitle |
| 44 | Privacy Policy | title |
| 45 | What we keep and who sees it | subtitle |
| 55 | Contact Voltrix | title |
| 57 | Voltrix is in private testing. Contact details will be shown here before public launch. | subtitle |
| 68 | Voltrix {Constants.expoConfig?.version ?? ''} | text |

#### `apps/client/src/app/(app)/settings/calendar.tsx`

differs from `apps/coach/src/app/(app)/settings/calendar.tsx` (31 changed lines); texts also in the coach file: 0 of 3. 3 strings.

| Line | Text | Where |
|---|---|---|
| 17 | Your calendar link | what |
| 25 | Your calendar link is in Voltrix Coach, with your clients’ sessions and your own training. Add it, make a new one or turn it off there, under Settings › Calendar link. | text |
| 26 | Settings › Calendar link | text |

#### `apps/client/src/components/calendar-link-page.tsx`

identical to `apps/coach/src/components/calendar-link-page.tsx`. 30 strings.

| Line | Text | Where |
|---|---|---|
| 40 | Voltrix | appName = |
| 40 | Voltrix Coach | appName = |
| 85 | Calendar link turned off | toast() |
| 88 | New link ready | toast() |
| 100 | Make a new link? | confirm() |
| 101 | The old link stops working at once. Add the new one to your calendar again. | confirm() |
| 102 | Make new link | confirm() |
| 108 | Calendars using it stop updating. | confirm() |
| 108 | Turn off | confirm() |
| 108 | Turn off your calendar link? | confirm() |
| 116 | Link copied | toast() |
| 118 | Couldn’t copy the link. Try again. | toast() |
| 124 | Copy the link and add it in your calendar app. | toast() |
| 130 | Loading | accessibilityLabel |
| 135 | This isn’t available yet. It arrives with the next update of {appName}. | text |
| 138 | Try again | label: |
| 139 | Your calendar link couldn’t be loaded. | text |
| 148 | See your sessions in Google Calendar, Apple Calendar or Outlook. They update by themselves. | text |
| 154 | Get my calendar link | title |
| 170 | Add to Google Calendar | title |
| 176 | Add to Apple Calendar or Outlook | title |
| 183 | Copy link | title |
| 191 | It shows as “{appName}” in your calendar app. Anyone with this link can see your session times and places, and who each session is with: a first name and, for clients, a last initial. Notes, prices and health answers are never in it. Google Calendar can take up to a day to show a change; {appName} always has the latest. {Platform.OS === 'android' ? ' Google opens in your browser. Use the same Goog […] | text |
| 196 |  Google opens in your browser. Use the same Google account as your phone’s calendar. | text |
| 203 | Make a new link | title |
| 203 | Making a new link… | title |
| 204 | The old link stops working | subtitle |
| 211 | Turn off | title |
| 211 | Turning off… | title |
| 224 | Last used by a calendar app {ago(new Date(used))}. | text |

#### `apps/client/src/lib/calendar-link.ts`

identical to `apps/coach/src/lib/calendar-link.ts`. No user-visible text.

#### `apps/client/src/lib/settings.tsx`

differs from `apps/coach/src/lib/settings.tsx` (28 changed lines). No user-visible text.


## 12. Health form

The health form a client fills in and signs. The questions themselves come from the database (summary item 5);
the app's own words are below. Decision 12 puts the health questions first in the native-speaker checks.

#### `apps/client/src/app/(app)/health.tsx`

client only. 32 strings.

| Line | Text | Where |
|---|---|---|
| 127 | Loading | accessibilityLabel |
| 136 | Try again | label: |
| 137 | Couldn’t load your health form. | text |
| 142 | This isn’t available yet. | title |
| 143 | The health form arrives with the next update of Voltrix. | message |
| 152 | your trainer | who = · plural in code |
| 177 | Saved. ${trainers[0]} can see it. | toast() |
| 179 | Saved. Your trainers can see it. | toast() |
| 180 | Saved. | toast() |
| 185 | Couldn’t save. Check your connection and try again. | plainError() |
| 193 | Remove your health form? | confirm() |
| 194 | Your trainers won’t see it any more. You can fill it in again any time. | confirm() |
| 195 | Remove | confirm() |
| 202 | Removed. | toast() |
| 206 | Couldn’t remove it. Check your connection and try again. | plainError() |
| 216 | {questions.length} questions · about 2 minutes | text |
| 219 | Your answers go to the trainers you train with in Voltrix, so they can plan safely. Only they see them, and only while they train you. You can change or remove them any time. | text |
| 224 | Signed by {form.signed_name} on {dayMonth(new Date(form.signed_at))} | text |
| 236 | Question ${i + 1} | label |
| 246 | You answered yes. Check with your doctor before you start training hard, and tell {who} what they said. | text |
| 252 | Anything else your trainer should know | label |
| 256 | Injuries, operations, medicine | placeholder |
| 263 | Emergency contact (optional) | title |
| 266 | Name | label |
| 275 | Phone | label |
| 288 | Type your full name to sign | label |
| 297 | This isn’t medical advice. Answer as truly as you can. | text |
| 313 | Remove my answers | text |
| 313 | Removing… | text |
| 320 | Save and sign | title |
| 343 | No | word = |
| 343 | Yes | word = |

#### `apps/client/src/lib/health.ts`

identical to `apps/coach/src/lib/health.ts`. No user-visible text.

#### `apps/client/src/lib/my-health.ts`

client only. No user-visible text.


## 13. Legal and terms gate

The acceptance screen (terms gate), the update-needed screen for new terms, the legal reader, the documents and
the notes about what the person accepted. Notes: `{app}` in the legal text becomes "Voltrix" or "Voltrix Coach"
(`lib/terms.tsx:519-520`, `lib/terms.tsx:27`); version dates are written by `versionDate` with English month names
(`lib/terms.tsx:100-105`); "Part {part[1]}" uses the letter from the English title (`components/legal/legal-document.tsx:304`).
The document titles are read from `components/legal/legal-content.ts` (`:38`, `:788`, `:934`, `:1112`) and also show in
Settings › Help (`app/(app)/settings/help.tsx:20`, `:28`, `:36`) and the acceptance screen.

#### `apps/client/src/app/terms.tsx`

identical to `apps/coach/src/app/terms.tsx`. No user-visible text.

#### `apps/client/src/components/legal/terms-gate.tsx`

identical to `apps/coach/src/components/legal/terms-gate.tsx`. 15 strings.

| Line | Text | Where |
|---|---|---|
| 88 | You agreed on this phone more than a day ago, but it hasn’t reached us yet. Connect to the internet, then tick the boxes and tap ${fill(ACCEPT_SCREEN.button)}. | why = |
| 148 | Version {versionDate(TERMS_VERSION)} | text |
| 169 | In effect from {versionDate(TERMS_VERSION)}. | text |
| 188 | Read this before you accept | title |
| 192 | Read in full | title |
| 200 | Read the ${d.title} | accessibilityLabel |
| 209 | To continue | title |
| 218 | Tap to read the Notice. Closing it ticks this box. | hint |
| 234 | Your account | title |
| 236 | Sign out | label |
| 236 | Not your account? | lead |
| 241 | To delete your account, use {terms.app === 'coach' ? 'Voltrix' : 'Voltrix Coach'}. | text |
| 250 | Not sent yet. Check your connection and try again. | text |
| 257 | ${fill(ACCEPT_SCREEN.button)}. Tick all ${ACCEPT_SCREEN.checks.length} boxes first. | accessibilityLabel |
| 263 | {ticked} of {ACCEPT_SCREEN.checks.length} ticked | text |

#### `apps/client/src/components/legal/update-app.tsx`

identical to `apps/coach/src/components/legal/update-app.tsx`. 12 strings.

| Line | Text | Where |
|---|---|---|
| 57 | Please update ${name} to continue | title |
| 58 | Our Terms were updated on ${versionDate(terms.current).replace(/ /g, '\u00A0')}. This version of ${name} can’t show them, so it needs updating before you carry on. Nothing you’ve saved is lost. | intro |
| 64 | Reload | title |
| 66 | Check again | title |
| 68 | Open Google Play | title |
| 69 | Download the update | title |
| 76 | Sign out | label |
| 76 | Not your account? | lead |
| 81 | Google Play opens at {name}. Tap Update there, then open {name} again. | text |
| 85 | The download opens in your browser. Open the file when it has finished, then tap Update. | text |
| 89 | Install the latest version of {name} the way you installed this one, then open it again. | text |
| 92 | This is still the version before the update. | text |

#### `apps/client/src/components/legal/terms-notes.tsx`

identical to `apps/coach/src/components/legal/terms-notes.tsx`. 5 strings.

| Line | Text | Where |
|---|---|---|
| 13 | ${dayMonth(d)} ${d.getFullYear()} | returned by fullDate() |
| 27 | You accepted the Terms, the version of {keep(versionDate(version))}. <Text> Read them again </Text> | text |
| 48 | You accepted the version of {keep(versionDate(accepted.version))} on {keep(fullDate(accepted.at))}. {accepted.recorded ? '' : accepted.early ? ' It’s saved on this phone and added to your account once that version takes effect.' : ' It’s saved on this phone and added to your account the next time you’re online.'} | text |
| 52 |  It’s saved on this phone and added to your account once that version takes effect. | text |
| 53 |  It’s saved on this phone and added to your account the next time you’re online. | text |

#### `apps/client/src/components/legal/legal-reader.tsx`

identical to `apps/coach/src/components/legal/legal-reader.tsx`. 3 strings.

| Line | Text | Where |
|---|---|---|
| 14 | Privacy Policy | returned by readerTitle() |
| 59 | Back to the ${readerTitle(asked ?? 'privacy')} | label |
| 69 | Close | label |

#### `apps/client/src/components/legal/legal-document.tsx`

identical to `apps/coach/src/components/legal/legal-document.tsx`. 17 strings.

| Line | Text | Where |
|---|---|---|
| 64 | Important | text |
| 152 | Voltrix is in private testing. Contact details will be shown here before public launch. | text |
| 192 | Name | rows = |
| 193 | Registration number | rows = |
| 194 | Address | rows = |
| 195 | Email | rows = |
| 196 | Phone | rows = |
| 197 | Website | rows = |
| 198 | Information Officer | rows = |
| 206 | Business details | text |
| 221 | Voltrix is in private testing. Our contact details will be shown here before public launch. | text |
| 222 | Voltrix is in private testing. Our business and contact details will be shown here before public launch. | text |
| 233 | Version {versionDate(TERMS_VERSION)} | text |
| 304 | Part {part[1]} | text |
| 352 | Part ${p.letter} | subtitle |
| 352 | Part ${p.letter} · sections ${p.first} to ${p.last} | subtitle |
| 356 | Go to Part ${p.letter}, ${p.name} | accessibilityLabel |

#### `apps/client/src/components/privacy-policy.tsx`

identical to `apps/coach/src/components/privacy-policy.tsx`. 5 strings.

| Line | Text | Where |
|---|---|---|
| 38 | Terms of Service | title: |
| 39 | Health and Safety Notice | title: |
| 40 | Community Rules | title: |
| 90 | Our other documents | title |
| 98 | Read the ${d.title} | accessibilityLabel |

#### `apps/client/src/app/(app)/settings/legal/[doc].tsx`

identical to `apps/coach/src/app/(app)/settings/legal/[doc].tsx`. No user-visible text.

#### `apps/client/src/app/(app)/settings/privacy-policy.tsx`

identical to `apps/coach/src/app/(app)/settings/privacy-policy.tsx`. 1 string.

| Line | Text | Where |
|---|---|---|
| 9 | Privacy Policy | title: |

#### `apps/client/src/lib/terms.tsx`

identical to `apps/coach/src/lib/terms.tsx`. 15 strings.

| Line | Text | Where |
|---|---|---|
| 27 | Voltrix | client: |
| 27 | Voltrix Coach | coach: |
| 82 | January | MONTHS = |
| 83 | February | MONTHS = |
| 84 | March | MONTHS = |
| 85 | April | MONTHS = |
| 86 | May | MONTHS = |
| 87 | June | MONTHS = |
| 88 | July | MONTHS = |
| 89 | August | MONTHS = |
| 90 | September | MONTHS = |
| 91 | October | MONTHS = |
| 92 | November | MONTHS = |
| 93 | December | MONTHS = |
| 104 | ${Number(m[3])} ${month} ${m[1]}${m[4] ? ` (${m[4]})` : ''} | returned by versionDate() |

#### `apps/client/src/lib/fresh-rule.ts`

identical to `apps/coach/src/lib/fresh-rule.ts`. No user-visible text.

#### `apps/client/src/lib/gate-events.ts`

identical to `apps/coach/src/lib/gate-events.ts`. No user-visible text.

#### `apps/client/src/components/legal/legal-content.ts` (lines 1279–1345)

identical to `apps/coach/src/components/legal/legal-content.ts`. The short texts: the acceptance screen (`ACCEPT_SCREEN`) and "What changed" (`WHATS_CHANGED`). Decision 11: English is the agreement; translations are marked as summaries. 26 strings.

| Line | Text | Where |
|---|---|---|
| 1288 | Before you start | title: |
| 1289 | The key points of our terms, in plain words. Tap a document to read it in full. | lead: |
| 1292 | Software, not medical advice | title: |
| 1293 | Nothing Voltrix itself provides is medical or dietary advice. Training and nutrition advice comes from the trainer. | body: |
| 1296 | Trainers run their own businesses | title: |
| 1297 | They’re responsible for their own sessions, advice and insurance. Unless you see a Verified badge, we haven’t checked them. Clients pay them directly. | body: |
| 1300 | You choose what you share | title: |
| 1301 | Stories and reels are seen by everyone on Voltrix. In the apps, what a client logs is seen only by them, and by their trainers while they train together. | body: |
| 1304 | Rules that keep everyone safe | title: |
| 1305 | We may remove anything that breaks our rules, and warn, suspend or close accounts. We can block the phones, email addresses and numbers a suspended account used. | body: |
| 1309 | Exercise and diet changes can cause injury, illness and, rarely, a heart attack, stroke or death. Stop and get help if you feel chest pain, faintness or severe breathlessness. | important: |
| 1310 | Even if we were careless, we aren’t responsible for a trainer’s sessions or advice, what other users post or do, exercise you choose to do, or wrong food data from others. | important: |
| 1311 | For other loss we cause, even by carelessness, we don’t pay lost profits or income, and we pay at most R1,000 or what you paid us in the past 12 months, if that is more. | important: |
| 1312 | These limits never cover death or injury we cause, gross negligence (extreme carelessness), fraud, or rights the law says can’t be taken away. | important: |
| 1313 | If something you post, or something unlawful you do, leads to a claim against us, you pay back the part of the loss you caused. | important: |
| 1314 | Trainers: you run your own business, and you’re responsible for your clients’ safety, their information under POPIA and your insurance. You cover claims about your services in the same way. | important: |
| 1317 | I’m 18 or older, and I’ll be truthful about myself and my health. | label: |
| 1318 | I agree to the Terms of Service and the Community Rules, including the box above. | label: |
| 1322 | I’ve read the Health and Safety Notice. I understand exercise and diet changes can cause injury, illness and, rarely, death, and I accept their normal risks. | label: |
| 1325 | Agree and continue | button: |
| 1326 | You need to agree to use {app}. You’re free to leave at any time. | declineNote: |
| 1334 | We’ve updated our terms | title: |
| 1336 | Voltrix is now run by a company, the one in Business details at the top of the Terms. It takes on everything we promised you. | points: |
| 1337 | Keeping Voltrix safe: you can report people too, and we can warn, suspend or close accounts and block the phones, email addresses and numbers they used. For this, we keep a coded id for each phone you use Voltrix on. | points: |
| 1338 | Phone notifications, if you turn them on, and what they may show. | points: |
| 1339 | Ghost mode for trainers, trainers’ free and booked times, and the Verified badge. | points: |


#### `apps/client/src/components/legal/legal-content.ts` (the rest)

Identical to `apps/coach/src/components/legal/legal-content.ts`. Generated from `scripts/legal`; binding English, not reworded in this release. Strings are counted per part; the section titles are at the lines given.

| Part | Lines | Strings |
|---|---|---|
| Terms of Service: title, intro, "In short", Part A for everyone, sections 1 to 35 | 36–479 | 255 |
| Terms of Service: Part B for trainers, sections 36 to 55 | 480–690 | 111 |
| Terms of Service: Part C for clients, sections 56 to 66 | 691–786 | 43 |
| Health and Safety Notice: intro and 14 blocks ("The short version" to "The risks you accept") | 787–932 | 78 |
| Community Rules: intro and 17 blocks ("The short version" to "When we involve the authorities") | 933–1093 | 77 |
| Privacy Policy: intro, 9 sections and "Who is responsible" | 1094–1277 | 113 |
| `ACCEPT_SCREEN` and `WHATS_CHANGED` (listed in full above) | 1278–1345 | 26 |
| `SUBSCRIPTION_LINES`: the Voltrix Coach Subscribe screen, not shown in the client | 1346–1364 | 6 |
| `BUSINESS`: company name, registration number, address, Information Officer (names, not translated) | 1365–1386 | 3 |

Section titles and their lines (each title opens a block of paragraphs or points):

- 38: Terms of Service
- 46: In short
- 58: Part A. For everyone
- 62: 1. Who we are
- 71: 2. Words we use
- 85: 3. How you accept these Terms, and getting a copy
- 95: 4. Who can use Voltrix
- 105: 5. What Voltrix is, and what it isn’t
- 121: 6. Health and safety
- 131: 7. Your account and keeping it safe
- 142: 8. Getting the apps, and early versions
- 150: 9. Using Voltrix fairly
- 169: 10. Found a security problem?
- 176: 11. Your content, and the permission you give us
- 188: 12. Who can see what you share
- 200: 13. The Community Rules, and how we moderate
- 212: 14. Crimes, and working with the authorities
- 220: 15. If you think something on Voltrix is unlawful
- 239: 16. Chats, calls and messages
- 250: 17. Calendar links
- 258: 18. Other services Voltrix uses
- 273: 19. Messages and notifications from us
- 284: 20. Our apps and our name
- 293: 21. Keeping Voltrix running, and changing features
- 304: 22. What we are and aren’t responsible for
- 320: 23. Limits on what we pay
- 329: 24. What these limits never cover
- 341: 25. When you must cover our costs
- 350: 26. Closing or suspending an account
- 370: 27. People who work for us, and what they can see
- 378: 28. What happens when you delete your account
- 395: 29. Our record of what you accepted
- 403: 30. Changes to these Terms
- 412: 31. Voltrix is now a company
- 421: 32. Complaints
- 439: 33. South African law and courts
- 448: 34. General
- 459: 35. App stores
- 480: Part B. For trainers
- 484: 36. You run your own business
- 494: 37. Your profile and the Trainers list
- 506: 38. Looking after your clients
- 521: 39. Prices, packs, bookings and payments
- 536: 40. Adding and inviting clients
- 545: 41. Your clients’ information
- 552: 42. How we look after your clients’ information
- 565: 43. Health information and confidentiality
- 576: 44. Programs, workouts and videos you create
- 584: 45. Voltrix templates and the exercise library
- 592: 46. Nutrition plans
- 599: 47. The Voltrix Coach subscription
- 617: 48. Your free trial and free periods
- 625: 49. Cancelling
- 634: 50. Refunds
- 650: 51. Price changes
- 657: 52. If a payment fails
- 663: 53. Free or discounted access
- 670: 54. If your access ends
- 677: 55. When trainers must cover our costs
- 691: Part C. For clients
- 697: 56. The Voltrix app is free
- 703: 57. Your trainer is independent
- 714: 58. Joining a trainer, and what they can see
- 723: 59. Asking a trainer to train you
- 730: 60. Sessions, bookings and cancellations
- 739: 61. Paying your trainer
- 746: 62. Your health form and your health information
- 758: 63. Food diary and nutrition
- 765: 64. Progress photos and measurements
- 772: 65. Videos and plans from your trainer
- 778: 66. Finding a trainer near you
- 788: Health and Safety Notice
- 795: The short version
- 806: Voltrix is not a medical service
- 813: See a doctor first if any of these apply
- 827: Wait until you feel well
- 833: Your health form is a guide, not a clearance
- 841: The risks of exercise
- 858: How to lower the risk
- 871: Stop straight away if you feel
- 884: In an emergency
- 892: Training online or on your own
- 901: Your trainer’s role, and yours
- 908: Workouts, templates, videos and numbers in the app
- 915: Food, diets and supplements
- 923: The risks you accept
- 934: Community Rules
- 942: The short version
- 955: Adults only, and children always protected
- 964: No nudity or sexual content
- 972: Never share intimate images without consent
- 978: No threats, violence or gore
- 985: No hate
- 991: No bullying, harassment or stalking
- 1000: Be truthful about people
- 1006: Ask before you show, record or share anyone
- 1015: Only post what you own or may use
- 1021: No dangerous challenges or harmful health content
- 1032: Be honest about yourself
- 1040: No spam, scams or misuse
- 1049: Respect blocks and our decisions
- 1056: How to report and block
- 1066: What happens when rules are broken
- 1079: When we involve the authorities
- 1112: Privacy Policy
- 1118: What Voltrix keeps
- 1144: Why we keep it
- 1155: Who sees what
- 1178: Other companies that help run Voltrix
- 1196: Where it’s kept, and for how long
- 1211: Your rights
- 1228: Changing or removing things
- 1244: Keeping it safe
- 1254: Changes to this page
- 1261: Who is responsible

## 14. Notifications

Notification settings, the ask to turn notifications on, session reminders on the phone, the rest-timer
notification, notification channel names, messages from Voltrix and announcements. The notifications the server
sends are not in the app.

#### `apps/client/src/components/notification-settings.tsx`

identical to `apps/coach/src/components/notification-settings.tsx`. 40 strings.

| Line | Text | Where |
|---|---|---|
| 54 | Saved | toast() |
| 60 | Couldn’t save. Try again. | toast() |
| 75 | Try again | label: |
| 76 | Couldn’t load your notification choices. | text |
| 83 | These choices start working when notifications arrive in an update. | text |
| 95 | Sound and vibration | title |
| 96 | In your phone’s settings | subtitle |
| 149 | Notifications are on | toast() |
| 157 | Notifications are off on this phone | text |
| 159 | Turn them on to hear about messages, calls and bookings when {APP_NAME} is closed. | text |
| 163 | Turn on notifications | title |
| 176 | Notifications are off for {APP_NAME} | text |
| 178 | They were turned off in your phone’s settings. Turn them on there to hear about messages, calls and bookings. | text |
| 183 | Open phone settings | title |
| 195 | This iPhone couldn’t set up notifications just now. ${APP_NAME} tries again each time you open it. | text |
| 196 | This phone can’t get notifications when ${APP_NAME} is closed. It needs Google Play services, which some phones don’t have. Everything still shows when you open the app. | text |
| 202 | Notifications come to the {APP_NAME} app on your phone. What you choose here applies to every phone you’re signed in on. | text |
| 206 | Notifications when the app is closed don’t work in Expo Go. | text |
| 210 | On iPhone, notifications when the app is closed are coming later. Session reminders still work. | text |
| 211 | This version of ${APP_NAME} can’t get notifications when it’s closed yet. Session reminders still work. | text |
| 227 | Notify me about | title |
| 249 | On the lock screen | title |
| 252 | Show message text | title |
| 253 | Shows what was written | subtitle |
| 253 | Shows “New message” instead | subtitle |
| 258 | Show message text | accessibilityLabel |
| 266 | Health forms, check-ins, notes and prices never show in a notification. | text |
| 270 | Quiet hours | title |
| 273 | Quiet hours | title |
| 279 | Quiet hours | accessibilityLabel |
| 288 | From | title |
| 291 | Quiet hours from ${choices.quiet_from} | accessibilityLabel |
| 295 | Until | title |
| 298 | Quiet hours until ${choices.quiet_to} | accessibilityLabel |
| 302 | Calls still ring | title |
| 307 | Calls still ring | accessibilityLabel |
| 318 | Notifications still arrive, without a sound. Times are on this phone’s clock. | text |
| 319 | Silence notifications overnight. They still arrive, without a sound. | text |
| 346 | Quiet from | title |
| 346 | Quiet until | title |

#### `apps/client/src/app/(app)/settings/notifications.tsx`

identical to `apps/coach/src/app/(app)/settings/notifications.tsx`. No user-visible text.

#### `apps/client/src/components/push-ask.tsx`

identical to `apps/coach/src/components/push-ask.tsx`. 5 strings.

| Line | Text | Where |
|---|---|---|
| 47 | Notifications are on | toast() |
| 81 | Choose which ones in Settings, Notifications. Message text can be hidden there too. | text |
| 84 | Turn on notifications | title |
| 85 | Not now | title |
| 98 | View | label: |

#### `apps/client/src/components/reminder-offer.tsx`

identical to `apps/coach/src/components/reminder-offer.tsx`. 7 strings.

| Line | Text | Where |
|---|---|---|
| 25 | Reminders on, ${before} before each session. | toast() |
| 28 | Reminders stay off. Turn them on any time in Settings › Notifications. | toast() |
| 38 | Get a reminder before each session | text |
| 40 | Not now | label |
| 44 | A notification ${before} before every booked session, while this page is open. | text |
| 45 | A notification on this phone ${before} before every booked session. | text |
| 48 | Turn on | title |

#### `apps/client/src/lib/push-app.ts`

differs from `apps/coach/src/lib/push-app.ts` (49 changed lines); texts also in the coach file: 10 of 27. Android channel names (`:10-15`) show in the phone's own notification settings. 27 strings.

| Line | Text | Where |
|---|---|---|
| 6 | Voltrix | APP_NAME = |
| 10 | Messages | messages: |
| 11 | Calls | calls: |
| 12 | Missed calls | missed: |
| 13 | Sessions | bookings: |
| 14 | Updates | updates: |
| 15 | Quiet hours | quiet: |
| 23 | When your trainer writes to you | subtitle: |
| 23 | Messages | title: |
| 24 | Rings when your trainer calls, and tells you about missed calls | subtitle: |
| 24 | Calls | title: |
| 27 | Sessions | title: |
| 28 | Sessions booked, moved or cancelled, answers to your bookings, and new packs | subtitle: |
| 32 | Updates | title: |
| 33 | Plan changes, check-in replies, invites and answers to requests to train | subtitle: |
| 40 | Get your trainer’s replies | message: |
| 41 | Hear from your trainer | joined: |
| 42 | Know when your trainer answers | requested: |
| 43 | Know if your session changes | booked: |
| 44 | Know when they answer | asked: |
| 48 | Voltrix can tell you, even when the app is closed. | intro: |
| 50 | When your trainer writes or calls | subtitle: |
| 50 | Messages and calls | title: |
| 51 | Booked, moved, answered or cancelled | subtitle: |
| 51 | Sessions | title: |
| 52 | Plan changes, check-in replies, invites | subtitle: |
| 52 | Updates | title: |

#### `apps/client/src/lib/push-rules.ts`

identical to `apps/coach/src/lib/push-rules.ts`. Quiet hours are written as 24-hour times (`:133`). 9 strings.

| Line | Text | Where |
|---|---|---|
| 126 | Off | returned by quietLine() |
| 127 | ${c.quiet_from} to ${c.quiet_to} · ${c.ring_in_quiet ? 'Calls still ring' : 'Calls are silent too'} | returned by quietLine() |
| 133 | ${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'} | returned |
| 138 | Off on this phone | returned by settingsLine() |
| 139 | Off in phone settings | returned by settingsLine() |
| 140 | On | returned by settingsLine() |
| 140 | On · Reminders ${lead} before | returned by settingsLine() |
| 141 | Reminders ${lead} before sessions | returned by settingsLine() |
| 141 | Session reminders off | returned by settingsLine() |

#### `apps/client/src/lib/push-choices.ts`

identical to `apps/coach/src/lib/push-choices.ts`. 1 string.

| Line | Text | Where |
|---|---|---|
| 17 | That isn’t ready yet. Try again later. | new Error() |

#### `apps/client/src/lib/push.ts`

identical to `apps/coach/src/lib/push.ts`. No user-visible text.

#### `apps/client/src/lib/push.web.ts`

identical to `apps/coach/src/lib/push.web.ts`. No user-visible text.

#### `apps/client/src/lib/notify.ts`

differs from `apps/coach/src/lib/notify.ts` (49 changed lines); texts also in the coach file: 1 of 5. Channel names (`:18`, `:90`) show in the phone's own settings; the rest-timer notification (`:96`) shows on the lock screen. 5 strings.

| Line | Text | Where |
|---|---|---|
| 18 | Session reminders | name: |
| 90 | Rest timer | name: |
| 96 | Time for your next set. | body: |
| 96 | Rest over | title: |
| 96 | rest | kind: |

#### `apps/client/src/lib/notify.web.ts`

differs from `apps/coach/src/lib/notify.web.ts` (12 changed lines). No user-visible text.

#### `apps/client/src/components/notices-list.tsx`

identical to `apps/coach/src/components/notices-list.tsx`. Titles and bodies of messages come from the database. 7 strings.

| Line | Text | Where |
|---|---|---|
| 63 | Try again | label: |
| 72 | Couldn’t load your messages. Check your connection. | text |
| 81 | No messages from Voltrix | title |
| 82 | When Voltrix writes to you about your account, like a warning or an answer to a report, it shows here. | message |
| 92 | New | label |
| 112 | Read | label: |
| 113 | You have a message from Voltrix | text |

#### `apps/client/src/app/(app)/settings/messages.tsx`

identical to `apps/coach/src/app/(app)/settings/messages.tsx`. No user-visible text.

#### `apps/client/src/lib/notices.tsx`

identical to `apps/coach/src/lib/notices.tsx`. 6 strings.

| Line | Text | Where |
|---|---|---|
| 62 | Your free days have ended | STORE_WORDS = |
| 62 | Your free trial has ended | STORE_WORDS = |
| 63 | Subscribe to keep adding clients, workouts and sessions. | STORE_WORDS = |
| 63 | Your clients, sessions and records stay. | STORE_WORDS = |
| 64 | After that, subscribe to keep using Voltrix Coach.  | STORE_WORDS = |
| 65 | Subscribe to keep using Voltrix Coach.  | STORE_WORDS = |

#### `apps/client/src/components/announcement-banner.tsx`

identical to `apps/coach/src/components/announcement-banner.tsx`. Titles and bodies come from the database. 1 string.

| Line | Text | Where |
|---|---|---|
| 88 | Close this message | label |

#### `apps/client/src/lib/app-active.ts`

identical to `apps/coach/src/lib/app-active.ts`. No user-visible text.


## 15. Errors, holds and confirmations

Plain-language errors, the hold screen (suspended, blocked, signed out, maintenance, update), the 404 page,
confirmation and leave-without-saving prompts.

#### `apps/client/src/lib/errors.ts`

differs from `apps/coach/src/lib/errors.ts` (48 changed lines); texts also in the coach file: 23 of 25. `:89-100` and `:113-122` pass database sentences through (summary item 5); `:103` passes the app's own error sentences through. 25 strings.

| Line | Text | Where |
|---|---|---|
| 6 | Something went wrong. Check your connection and try again. | TRY_AGAIN = |
| 7 | Couldn’t reach Voltrix. Check your connection and try again. | OFFLINE = |
| 8 | You were signed out. Sign in again. | SIGNED_OUT = |
| 9 | This account is suspended. | SUSPENDED = |
| 10 | Voltrix can’t make an account with these details. | CANT_MAKE_ACCOUNT = |
| 13 | That email and password don’t match. | AUTH = |
| 14 | Confirm your email first: open the link we sent you. | AUTH = |
| 17 | There’s already an account with that email. Sign in instead. | AUTH = |
| 19 | Use a password of at least $1 characters. | AUTH = |
| 20 | Choose a new password, not the one you have now. | AUTH = |
| 21 | Choose a stronger password, one that isn’t easy to guess. | AUTH = |
| 24 | Check the email address and try again. | AUTH = |
| 26 | New accounts can’t be made right now. Try again later. | AUTH = |
| 29 | Too many tries. Wait a minute and try again. | AUTH = |
| 31 | That link has expired. Ask for a new one. | AUTH = |
| 43 | That’s already saved. | 23505: |
| 44 | That’s still in use elsewhere, so it can’t be changed yet. | 23503: |
| 45 | Some of that is too long or not allowed. Check it and try again. | 23514: |
| 46 | Some of that is too long. Shorten it and try again. | 22001: |
| 47 | Check what you typed and try again. | 22P02: |
| 48 | Your account can’t do that. | 42501: |
| 49 | That took too long. Try again. | 57014: |
| 50 | That couldn’t be found. It may have been removed. | PGRST116: |
| 111 | That didn’t save. Check your connection and try again. | SAVE_FAILED = |
| 124 | Check the numbers and try again. | returned by saveError() |

#### `apps/client/src/app/+not-found.tsx`

identical to `apps/coach/src/app/+not-found.tsx`. 3 strings.

| Line | Text | Where |
|---|---|---|
| 13 | This page doesn’t exist | title |
| 14 | The link may be old or mistyped. | message |
| 15 | Go to the start | title |

#### `apps/client/src/app/hold.tsx`

identical to `apps/coach/src/app/hold.tsx`. No user-visible text.

#### `apps/client/src/components/hold-screen.tsx`

identical to `apps/coach/src/components/hold-screen.tsx`. The email subjects (`:159`, `:215`) are sent to Voltrix. 33 strings.

| Line | Text | Where |
|---|---|---|
| 28 | Your account is suspended | suspended: |
| 29 | This phone can’t use Voltrix | device_blocked: |
| 30 | This account can’t use Voltrix | email_blocked: |
| 31 | You’ve been signed out | signed_out: |
| 32 | Voltrix is being updated | maintenance: |
| 33 | Update Voltrix to carry on | update: |
| 69 | If you think this is a mistake, email ${contact} within 30 days, from the email address you sign in with. A person reads every request. | appeal = |
| 70 | Tap Check again to see if this has changed. | appeal = |
| 71 |  If you think this is a mistake, email ${contact}. | blockedAppeal = |
| 82 | You can’t use Voltrix until ${shortDate(until)}, ${time24(until)}. | body = |
| 83 | You can’t use Voltrix for now. | body = |
| 87 | Voltrix has stopped new accounts and sign-ins on this phone.${blockedAppeal} | body = |
| 90 | Voltrix has stopped sign-ins with this email address.${blockedAppeal} | body = |
| 93 | For your security, you’ve been signed out on this phone. Sign in again to carry on. | body = |
| 98 | We’re making Voltrix better. Everything you saved is safe. | body = |
| 102 | Back by ${today ? time24(back) : `${shortDate(back)}, ${time24(back)}`}. | extra = |
| 107 | This version is too old to keep using. Update it to carry on. Everything you saved is kept. | body = |
| 108 | Get the new version the same way you got this one. | extra = |
| 136 | Why | text |
| 153 | Email Voltrix | title |
| 159 | Please look again: blocked | mail() |
| 159 | Please look again: suspended account | mail() |
| 167 | Check again | title |
| 176 | Sign out | title |
| 179 | Sign in | title |
| 183 | Try again | title |
| 193 | Update | title |
| 205 | Use another account | label |
| 207 | Sign in | label |
| 214 | Ask for a copy of your information, or to delete it | label |
| 215 | My information | mail() |
| 244 | Preview | text |
| 246 | Done | title |

#### `apps/client/src/lib/account-status.tsx`

identical to `apps/coach/src/lib/account-status.tsx`. 1 string.

| Line | Text | Where |
|---|---|---|
| 88 | ${sentence} If you think this is a mistake, email ${contact}. | returned by withContact() |

#### `apps/client/src/lib/confirm.ts`

identical to `apps/coach/src/lib/confirm.ts`. On the web, title and message are joined with two line breaks (`:9`, `:20`). 1 string.

| Line | Text | Where |
|---|---|---|
| 12 | Cancel | text: |

#### `apps/client/src/lib/leave-guard.ts`

identical to `apps/coach/src/lib/leave-guard.ts`. 3 strings.

| Line | Text | Where |
|---|---|---|
| 8 | Your changes aren’t saved. | default message |
| 11 | Leave | confirm() |
| 11 | Leave without saving? | confirm() |

#### `apps/client/src/lib/supabase.ts`

differs from `apps/coach/src/lib/supabase.ts` (4 changed lines). No user-visible text.

#### `apps/client/src/lib/rpc.ts`

differs from `apps/coach/src/lib/rpc.ts` (27 changed lines). No user-visible text.

#### `apps/client/src/lib/links.ts`

identical to `apps/coach/src/lib/links.ts`. No user-visible text.

#### `apps/client/src/lib/device.ts`

identical to `apps/coach/src/lib/device.ts`. No user-visible text.

#### `apps/client/src/lib/device.web.ts`

identical to `apps/coach/src/lib/device.web.ts`. Browser and system names (`:48-70`) go to the server for the owner centre only. No user-visible text.


## 16. Shared building blocks and formats

Shared components used on many screens, and the formatting helpers listed in summary item 1.

#### `apps/client/src/components/ui.tsx`

identical to `apps/coach/src/components/ui.tsx`. 11 strings.

| Line | Text | Where |
|---|---|---|
| 287 | ${lead} ${label} | accessibilityLabel |
| 294 | ${lead}  | text |
| 411 | (optional) | text |
| 425 | Hide password | accessibilityLabel |
| 425 | Show password | accessibilityLabel |
| 490 | Clear search | accessibilityLabel |
| 1204 | – | String() |
| 1227 | – | text |
| 1240 | ${item.value ?? 'No'} ${item.label} | accessibilityLabel |
| 1252 | ${item.value ?? 'No'} ${item.label} | accessibilityLabel |
| 1425 | Loading | accessibilityLabel |

#### `apps/client/src/components/sheet.tsx`

identical to `apps/coach/src/components/sheet.tsx`. 1 string.

| Line | Text | Where |
|---|---|---|
| 74 | Close | accessibilityLabel |

#### `apps/client/src/components/toast.tsx`

identical to `apps/coach/src/components/toast.tsx`. No user-visible text.

#### `apps/client/src/components/chips.tsx`

identical to `apps/coach/src/components/chips.tsx`. No user-visible text.

#### `apps/client/src/components/sticky-footer.tsx`

identical to `apps/coach/src/components/sticky-footer.tsx`. No user-visible text.

#### `apps/client/src/components/logo.tsx`

differs from `apps/coach/src/components/logo.tsx` (10 changed lines); texts also in the coach file: 0 of 1. 1 string.

| Line | Text | Where |
|---|---|---|
| 15 | Voltrix | accessibilityLabel |

#### `apps/client/src/components/v-mark.tsx`

identical to `apps/coach/src/components/v-mark.tsx`. No user-visible text.

#### `apps/client/src/lib/format.ts`

identical to `apps/coach/src/lib/format.ts`. 39 strings.

| Line | Text | Where |
|---|---|---|
| 5 | Friday | WEEKDAYS = |
| 5 | Monday | WEEKDAYS = |
| 5 | Saturday | WEEKDAYS = |
| 5 | Sunday | WEEKDAYS = |
| 5 | Thursday | WEEKDAYS = |
| 5 | Tuesday | WEEKDAYS = |
| 5 | Wednesday | WEEKDAYS = |
| 7 | January | MONTHS = |
| 8 | February | MONTHS = |
| 9 | March | MONTHS = |
| 10 | April | MONTHS = |
| 11 | May | MONTHS = |
| 12 | June | MONTHS = |
| 13 | July | MONTHS = |
| 14 | August | MONTHS = |
| 15 | September | MONTHS = |
| 16 | October | MONTHS = |
| 17 | November | MONTHS = |
| 18 | December | MONTHS = |
| 26 | ${two(d.getHours())}:${two(d.getMinutes())} | returned by time24() |
| 31 | ${time24(a)}–${time24(b)} | returned by timeRange() |
| 37 | ${WEEKDAYS[d.getDay()]} ${d.getDate()}${NB}${MONTHS[d.getMonth()]}${year} | returned by longDate() |
| 43 | ${weekdayShort(d)} ${d.getDate()}${NB}${MONTHS[d.getMonth()].slice(0, 3)}${year} | returned by shortDate() |
| 48 | ${d.getDate()}${NB}${MONTHS[d.getMonth()]} | returned by dayMonth() |
| 53 | ${MONTHS[d.getMonth()]} ${d.getFullYear()} | returned by monthYear() |
| 58 | ${d.getDate()}${NB}${MONTHS[d.getMonth()].slice(0, 3)} | returned by dayMonthShort() |
| 74 | now | returned by relative() |
| 75 | in ${minutes} min | returned by relative() |
| 78 | in ${Math.round(minutes / 60)} h | returned by relative() |
| 79 | in ${Math.round(minutes / 60)} h | returned by relative() |
| 79 | tomorrow | returned by relative() |
| 80 | in ${days} days | returned by relative() |
| 86 | just now | returned by ago() |
| 87 | ${minutes} min ago | returned by ago() |
| 91 | ${hours} ${hours === 1 ? 'hour' : 'hours'} ago | returned by ago() · plural in code |
| 92 | yesterday | returned by ago() |
| 93 | ${days} days ago | returned by ago() |
| 94 | on ${dayMonthShort(d)} | returned by ago() |
| 100 | ${Math.floor(s / 60)}:${two(s % 60)} | returned by minutesSeconds() |

#### `apps/client/src/lib/days.ts`

differs from `apps/coach/src/lib/days.ts` (26 changed lines); texts also in the coach file: 1 of 3. 3 strings.

| Line | Text | Where |
|---|---|---|
| 16 | ${weekdayShort(date)} ${dayMonthShort(date)} | returned by weekdayDayMonth() |
| 21 | Today | returned by relativeDay() |
| 22 | Yesterday | returned by relativeDay() |

#### `apps/client/src/lib/units.ts`

differs from `apps/coach/src/lib/units.ts` (28 changed lines); texts also in the coach file: 20 of 22. 22 strings.

| Line | Text | Where |
|---|---|---|
| 41 | ${sign}${digits}${fraction ? `.${fraction}` : ''} | returned by formatNumber() |
| 62 | – | returned by formatWeight() |
| 64 | ${value} ${unit} | returned by formatWeight() |
| 69 | ${formatNumber(Math.round(kg * LB_PER_KG))} lb | returned by formatEstimate() |
| 70 | ${formatNumber(Math.round(kg * 2) / 2, 1)} kg | returned by formatEstimate() |
| 75 | – | returned by formatLength() |
| 77 | ${value} ${unit} | returned by formatLength() |
| 91 | ml | returned by waterUnit() |
| 91 | oz | returned by waterUnit() |
| 101 | ${formatNumber(ml / ML_PER_FL_OZ)} oz | returned by formatWater() |
| 102 | ${formatNumber(ml / 1000, 1)} L | returned by formatWater() |
| 102 | ${formatNumber(ml)} ml | returned by formatWater() |
| 112 | Not logged | returned by formatSleep() |
| 116 | ${rest} min | returned by formatSleep() |
| 117 | ${hours} h | returned by formatSleep() |
| 117 | ${hours} h ${rest} min | returned by formatSleep() |
| 131 | ${formatNumber(low, decimals)}–${formatNumber(high, decimals)}${unit ? `\u00a0${unit}` : ''} | returned by rangeLabel() |
| 136 | ${seconds} s | returned by restLabel() |
| 139 | ${minutes}:${String(rest).padStart(2, '0')} min | returned by restLabel() |
| 139 | ${minutes} min | returned by restLabel() |
| 153 | ${text} ${trainerUnits} | value = |
| 161 | ≈ ${converted.join('–')} ${myUnits} | also: |

#### `apps/client/src/constants/fonts.ts`

identical to `apps/coach/src/constants/fonts.ts`. No user-visible text.

#### `apps/client/src/constants/fonts.web.ts`

identical to `apps/coach/src/constants/fonts.web.ts`. No user-visible text.

#### `apps/client/src/constants/motion.ts`

identical to `apps/coach/src/constants/motion.ts`. No user-visible text.

#### `apps/client/src/lib/haptics.ts`

identical to `apps/coach/src/lib/haptics.ts`. No user-visible text.

#### `apps/client/src/lib/haptics.web.ts`

identical to `apps/coach/src/lib/haptics.web.ts`. No user-visible text.

#### `apps/client/src/lib/sha256.ts`

identical to `apps/coach/src/lib/sha256.ts`. No user-visible text.

#### `apps/client/src/lib/web-splash.ts`

identical to `apps/coach/src/lib/web-splash.ts`. No user-visible text.

#### `apps/client/src/lib/web-splash.web.ts`

identical to `apps/coach/src/lib/web-splash.web.ts`. No user-visible text.

#### `apps/client/src/lib/ionicons.ts`

identical to `apps/coach/src/lib/ionicons.ts`. No user-visible text.

#### `apps/client/src/lib/ionicons.web.ts`

identical to `apps/coach/src/lib/ionicons.web.ts`. No user-visible text.


## 17. Owner centre (stays English)

Decision 19 keeps the owner centre in English. Only the owner reaches these screens (`useAccountStatus().owner`,
`app/(app)/owner/_layout.tsx:24`); the texts are counted, not listed. One exception: anyone who opens an owner link
without being the owner sees "This page isn’t available", "It’s only for the people who run Voltrix." and "Go back"
(`app/(app)/owner/_layout.tsx:46-48`). All are identical to the coach app except `app/(app)/owner/controls.tsx` (4 changed
lines, the app name passed to the screen). The two exceptions everyone sees are listed under Social.

| File | Status | Strings |
|---|---|---|
| `apps/client/src/app/(app)/owner/_layout.tsx` | identical to `apps/coach/src/app/(app)/owner/_layout.tsx` | 15 |
| `apps/client/src/app/(app)/owner/index.tsx` | identical to `apps/coach/src/app/(app)/owner/index.tsx` | 0 |
| `apps/client/src/app/(app)/owner/numbers.tsx` | identical to `apps/coach/src/app/(app)/owner/numbers.tsx` | 0 |
| `apps/client/src/app/(app)/owner/people.tsx` | identical to `apps/coach/src/app/(app)/owner/people.tsx` | 0 |
| `apps/client/src/app/(app)/owner/person/[id].tsx` | identical to `apps/coach/src/app/(app)/owner/person/[id].tsx` | 0 |
| `apps/client/src/app/(app)/owner/content/[id].tsx` | identical to `apps/coach/src/app/(app)/owner/content/[id].tsx` | 0 |
| `apps/client/src/app/(app)/owner/reports.tsx` | identical to `apps/coach/src/app/(app)/owner/reports.tsx` | 0 |
| `apps/client/src/app/(app)/owner/report/[id].tsx` | identical to `apps/coach/src/app/(app)/owner/report/[id].tsx` | 0 |
| `apps/client/src/app/(app)/owner/blocked.tsx` | identical to `apps/coach/src/app/(app)/owner/blocked.tsx` | 0 |
| `apps/client/src/app/(app)/owner/announcements.tsx` | identical to `apps/coach/src/app/(app)/owner/announcements.tsx` | 0 |
| `apps/client/src/app/(app)/owner/controls.tsx` | differs from `apps/coach/src/app/(app)/owner/controls.tsx` (4 changed lines) | 0 |
| `apps/client/src/app/(app)/owner/activity.tsx` | identical to `apps/coach/src/app/(app)/owner/activity.tsx` | 0 |
| `apps/client/src/components/owner-entry.tsx` | identical to `apps/coach/src/components/owner-entry.tsx` | 4 |
| `apps/client/src/components/owner/home.tsx` | identical to `apps/coach/src/components/owner/home.tsx` | 25 |
| `apps/client/src/components/owner/numbers.tsx` | identical to `apps/coach/src/components/owner/numbers.tsx` | 24 |
| `apps/client/src/components/owner/people-list.tsx` | identical to `apps/coach/src/components/owner/people-list.tsx` | 38 |
| `apps/client/src/components/owner/person-view.tsx` | identical to `apps/coach/src/components/owner/person-view.tsx` | 91 |
| `apps/client/src/components/owner/person-sheets.tsx` | identical to `apps/coach/src/components/owner/person-sheets.tsx` | 96 |
| `apps/client/src/components/owner/content-list.tsx` | identical to `apps/coach/src/components/owner/content-list.tsx` | 13 |
| `apps/client/src/components/owner/reports.tsx` | identical to `apps/coach/src/components/owner/reports.tsx` | 68 |
| `apps/client/src/components/owner/blocked.tsx` | identical to `apps/coach/src/components/owner/blocked.tsx` | 51 |
| `apps/client/src/components/owner/announcements.tsx` | identical to `apps/coach/src/components/owner/announcements.tsx` | 60 |
| `apps/client/src/components/owner/controls.tsx` | identical to `apps/coach/src/components/owner/controls.tsx` | 89 |
| `apps/client/src/components/owner/activity.tsx` | identical to `apps/coach/src/components/owner/activity.tsx` | 79 |
| `apps/client/src/components/owner/parts.tsx` | identical to `apps/coach/src/components/owner/parts.tsx` | 35 |
| `apps/client/src/components/owner/remove-sheet.tsx` | identical to `apps/coach/src/components/owner/remove-sheet.tsx` | 35 |
| `apps/client/src/components/owner/suspend-sheet.tsx` | identical to `apps/coach/src/components/owner/suspend-sheet.tsx` | 75 |
| `apps/client/src/lib/owner.ts` | identical to `apps/coach/src/lib/owner.ts` | 3 |
| `apps/client/src/lib/owner-rules.ts` | identical to `apps/coach/src/lib/owner-rules.ts` | 94 |
| `apps/client/src/lib/owner-alerts.tsx` | identical to `apps/coach/src/lib/owner-alerts.tsx` | 4 |
| `apps/client/src/lib/owner-confirm.ts` | identical to `apps/coach/src/lib/owner-confirm.ts` | 2 |
| `apps/client/src/lib/owner-confirm.web.ts` | identical to `apps/coach/src/lib/owner-confirm.web.ts` | 2 |

