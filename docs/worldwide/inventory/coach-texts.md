# Voltrix Coach: inventory of user-visible texts

Scope: every file under `apps/coach/src` (294 files, 59,419 lines) on branch `worldwide` (Release B+1 code, a372cae, plus
docs), read on 2 December 2026. Written for Release C (docs/worldwide/DECISIONS.md): one English catalogue per area,
whole sentences per key, CLDR plurals, CLDR region formats, server texts in each person's language.

## How this was counted

- Every file was parsed with TypeScript's own syntax tree (`apps/coach/node_modules/typescript`, 6.0.3). Each JSX text
  node, string literal and template literal was listed with its file, line and context, except imports, types, object
  keys, `===` comparisons, and props that never show (style values, `testID`, icon names, routes, column lists, storage
  keys). The remaining rows were read by hand, area by area, and each pattern below was then searched for directly in
  the files.
- A "string" in the counts is one extraction row: one literal, one template or one run of JSX text. A sentence built
  from pieces counts once per piece, and the literals inside a template (`'client' : 'clients'`) count again, so the
  counts are approximate (about ±10 %). Words leave out placeholders.
- Totals: about 5,280 rows. Distinct texts: about 3,370 outside the legal documents' module, about 2,680 outside the
  legal documents and the Owner centre. The legal documents' module alone holds about 710 strings and 17,700 words.
- Line numbers are where the literal starts. A multi-line ternary is cited by the line of its first branch.

## Summary by area

| Area | Files (with text) | ~Strings | ~Words | Plural ternaries | Templates with a person's name | Of which byte-identical in apps/client |
|---|---|---|---|---|---|---|
| 1. First run, sign-in, account gates, subscription | 37 (23) | 260 | 1,450 | 2 | 4 | 7 files, ~90 strings |
| 2. Home, requests, updates, needs you | 22 (17) | 280 | 860 | 7 | 32 | 4 files, ~16 strings |
| 3. Clients and invites (incl. WhatsApp texts) | 9 (8) | 160 | 850 | 2 | 30 | none |
| 4. Client records (overview, plan, progress, log, habits, food, health) | 25 (22) | 730 | 2,640 | 18 | 91 | 5 files, ~104 strings |
| 5. Calendar, sessions, booking, reminders | 29 (25) | 610 | 2,170 | 20 | 46 | 3 files, ~80 strings |
| 6. Money (earnings, owed, prices, packs, payments) | 16 (12) | 320 | 1,160 | 17 | 26 | none |
| 7. Programs, workouts, templates | 15 (15) | 390 | 1,470 | 13 | 28 | none |
| 8. Exercises | 3 (3) | 45 | 130 | 0 | 2 | none |
| 9. Chat and calls | 13 (9) | 150 | 600 | 0 | 14 | 7 files, ~144 strings |
| 10. Social: reels, stories, comments, reports | 22 (19) | 220 | 980 | 3 | 24 | 12 files, ~136 strings |
| 11. Settings and profile | 21 (17) | 250 | 1,060 | 0 | 8 | 4 files, ~60 strings |
| 12. Owner centre (stays English, decision 19) | 33 (21) | 975 | 3,930 | 24 | 62 | 21 files, all ~975 strings |
| 13. Legal documents and terms gate | 13 (10) | 800 | 17,930 | 0 | 4 | 10 files, ~799 strings |
| 14. Notifications | 7 (7) | 40 | 140 | 0 | 0 | 4 files, ~13 strings |
| 15. Errors and shared parts | 26 (8) | 55 | 270 | 0 | 4 | 6 files, ~29 strings |

"Plural ternaries" counts the sites found by searching for `=== 1`, `!== 1` and the two `plural()` helpers; a ternary
split over several lines can be missed, so read it as "at least". "Templates with a person's name" counts template
literals with `first`, `name`, `who`, `otherName` or similar inside a placeholder (376 in all).

## Files shared byte-for-byte with apps/client

### Where the list is

There is no single list file. What exists:

- `scripts/legal/lib/generate.mjs:13-17` (`APP_FILES`): the legal build writes `components/legal/legal-content.ts` into
  both apps with the same bytes.
- `site/tests/legal.test.mjs:19-24`: a test that `components/legal/legal-content.ts` and `components/privacy-policy.tsx`
  are the same bytes in both apps. These are the only two files a check enforces.
- `site/tests/invite-core.test.mjs:39-40,55-56` compares the site's invite-code rules with `lib/invite-code.ts` by
  behaviour, not bytes.
- 44 files say so in a comment ("Identical in both apps", "The same file in both apps", "This file is the same in both
  apps"), for example `lib/owner-rules.ts:1`, `components/email-code.tsx:17`, `lib/health.ts:1`,
  `components/barcode-scanner.tsx:13`. All 44 are in fact identical today; nothing checks them.
- Outside `src`, `apps/coach/config/i18n.js:3` says it is "The same file in both apps" (the empty language config that
  WP0b fills).

### What is identical today (computed with `cmp`)

Coach has 294 files under `src`, the client app 252. 190 paths are in both: 133 are byte-identical, 57 differ. 104 files
are Coach-only, 62 client-only.

Identical files that show text (strings in brackets):

- First run and account: `app/+not-found.tsx` (3), `components/change-email.tsx` (19), `components/email-code.tsx`
  (19), `components/hold-screen.tsx` (34), `lib/account-status.tsx` (2), `lib/auth-links.ts` (9), `lib/biometrics.ts` (4).
- Home: `components/announcement-banner.tsx` (1), `components/notices-list.tsx` (7), `lib/notices.tsx` (7),
  `lib/app-active.ts` (1, not visible).
- Client records and food: `components/barcode-scanner.tsx` (31), `components/day-summary.tsx` (15),
  `components/food-sheet.tsx` (33), `components/line-chart.tsx` (1), `lib/food.ts` (23).
- Calendar: `components/calendar-link-page.tsx` (32), `components/reminder-offer.tsx` (7), `lib/format.ts` (41: every
  month and weekday name and every relative time).
- Chat and calls: `app/(app)/call.tsx` (64), `app/(app)/chat/[id].tsx` (48), `components/chat-list.tsx` (10),
  `components/call-view.tsx`, `components/call-view.web.tsx` (2), `lib/chat-photo.ts` (2), `lib/chat.ts` (17).
- Social: `components/comments-sheet.tsx` (31), `components/report-sheet.tsx` (28), `components/share-sheet.tsx` (24),
  `components/post-menu.tsx` (16), `components/reel-view.tsx` (9), `components/likers-sheet.tsx` (7),
  `components/stories-row.tsx` (6), `components/video-viewer.tsx` (3), `components/community-rules.tsx` (2),
  `components/reel-card.tsx` (2), `lib/share-reel.ts` (4), `lib/social.ts` (4).
- Settings: `components/notification-settings.tsx` (42), `components/verified-badge.tsx` (7),
  `components/sign-out-others.tsx` (6), `components/push-ask.tsx` (5).
- Owner centre: every file (`app/(app)/owner/*`, `components/owner/*`, `components/owner-entry.tsx`, `lib/owner.ts`,
  `lib/owner-rules.ts`, `lib/owner-alerts.tsx`, `lib/owner-confirm*.ts`).
- Legal: `components/legal/legal-content.ts`, `legal-document.tsx`, `legal-reader.tsx`, `terms-gate.tsx`,
  `terms-notes.tsx`, `update-app.tsx`, `components/privacy-policy.tsx`, `lib/terms.tsx`, `lib/gate-events.ts`,
  `app/(app)/settings/privacy-policy.tsx`.
- Notifications and shared parts: `lib/push-rules.ts` (10), `lib/push.ts`, `lib/push.web.ts`, `lib/push-choices.ts`,
  `components/ui.tsx` (11), `components/avatar.tsx` (3), `components/sheet.tsx` (1), `lib/confirm.ts` (3),
  `lib/leave-guard.ts` (3), `lib/device.web.ts` (8: browser and system names).

Identical files with no visible text: the owner route stubs, `app/(app)/rules.tsx`, `app/(app)/settings/legal/[doc].tsx`,
`app/(app)/settings/messages.tsx`, `app/(app)/settings/notifications.tsx`, `app/(auth)/_layout.tsx`, `app/hold.tsx`,
`app/terms.tsx`, `components/chips.tsx`, `count-badge.tsx` (shows "99+", line 17), `on-video-button.tsx`,
`sticky-footer.tsx`, `toast.tsx`, `v-mark.tsx`, `constants/fonts*.ts`, `constants/motion.ts`, and in `lib/`:
`biometrics.web.ts`, `calendar-link.ts`, `call-page.ts`, `calls.ts`, `device.ts`, `email-mode.ts`, `fresh-rule.ts`,
`haptics*.ts`, `health.ts`, `invite-code.ts`, `ionicons*.ts`, `links.ts`, `media-cache.ts`, `nav.ts`, `news.ts`,
`profile-copy.ts`, `ring.ts`, `sha256.ts`, `start-rules.ts`, `web-splash*.ts`, `zones.ts`.

Files that differ only in the app's name or a few words (diff lines in brackets): `app/(app)/settings/appearance.tsx`
(2, comment only), `app/(app)/settings/units.tsx` (2, comment only), `lib/photo.ts` (2, comment only),
`app/(app)/settings/help.tsx` (4: one subtitle and "Voltrix Coach" / "Voltrix"), `lib/media.ts` (4: the app's name in
one error), `app/(app)/posts/new.tsx` (9: three sentences), `components/logo.tsx` (10), `lib/chat-role.ts` (5, the
role constant). With an `{app}` placeholder (as the legal text already uses, `lib/terms.tsx:518-521`) the help, media
and post texts could become identical too.

Consequence for the catalogue: an identical file looks up the same keys in both apps, so those keys need one shared
namespace that both apps' bundles carry (or the files stop being identical). Several identical files name the app at
run time already (`components/barcode-scanner.tsx:14` from `Constants.expoConfig.name`,
`components/calendar-link-page.tsx:40`, `lib/terms.tsx:27`).

## Patterns that will be hard to translate (whole app)

### A. Dates and times built by hand

- `lib/format.ts:5-19` holds English weekday and month names; `shortDate` and `weekdayShort` cut them to three letters
  (`lib/format.ts:44,59,64`), which is wrong for many languages. Day before month, 24-hour clock, a no-break space and
  "this year needs no year" are fixed (`lib/format.ts:25-54`).
- More hand-made name lists: `lib/needs-you.ts:47` and `lib/owner-rules.ts:410` (month abbreviations),
  `lib/terms.tsx:82-93` (months), `lib/plans.ts:30-36` (Mon/Monday pairs), `lib/hours.ts:8` (Mon to Sun),
  `lib/repeat-rules.ts:6` (Monday to Sunday), `components/day-pick-sheet.tsx:12` and `components/owner/parts.tsx:369`
  (one-letter M T W T F S S).
- Relative times with English plurals: `lib/format.ts:72-97` ("in 25 min", "3 hours ago", "on 12 Oct"),
  `lib/posts.ts:69-76` ("5m", "3h", "2d"), `lib/needs-you.ts:88-95` ("20 min", "3 h", "2 days"),
  `components/owner/parts.tsx:223-228` ("Active 5m ago"), `lib/units.ts:112-139`, `lib/progress.ts:207-209`,
  `lib/hours.ts:93-97`, `lib/reminders.ts:34-37`, `lib/templates.ts:89-93`, `app/(app)/workouts/[id].tsx:50-52`.
- Weeks start on Monday everywhere (`lib/sessions.ts:105`, the letter rows above, `lib/plans.ts:30`).
- Times kept as "HH:MM" text are shown as they are: `components/hours-sheet.tsx:110` ("06:00 to 12:00"),
  `lib/push-rules.ts:127` (quiet hours), `app/(app)/sessions/[id].tsx:567,735` (`start_time.slice(0, 5)`),
  `lib/sessions.ts:75-78` (`START_TIMES`).
- Ranges joined with dashes and spaces by hand: `app/(app)/(tabs)/calendar.tsx:188-190`,
  `app/(app)/earnings.tsx:71-72`, `components/client-plan.tsx:60-61`, `components/request-rows.tsx:20`.
- `Intl` is used only in `lib/zones.ts:31,41` (with `'en-GB'`, for arithmetic). About 290 calls to the date
  helpers sit inside sentences across the app.
- Time zone names are shown as the last part of the IANA id with `_` turned into a space (`lib/zones.ts:85-88`):
  English city names ("Johannesburg", "New York"), used in `components/time-zone-sheet.tsx:61`,
  `components/session-form.tsx:545`, `app/(app)/settings/booking.tsx:311`.

### B. Numbers, money and units built by hand

- `lib/units.ts:13,37-42` groups thousands with a no-break space and always uses "." for decimals; `lib/money.ts:50-66`
  puts the symbol first with no space ("R1 250.50"); `lib/money.ts:89-90` error sentences contain example numbers
  ("400 or 450.50"); `lib/money.ts:76-122` parses typed prices by guessing "," and ".".
- Currency names and spoken words with English singular and plural: `lib/money.ts:8-37`; spoken amounts
  `lib/money.ts:69-74` ("1 250 rand").
- `lib/needs-you.ts:77-82` formats rand by itself as a default.
- `lib/access.ts:8` `PRICE_LABEL = '$50'`, used in `components/subscribe-view.tsx:141,144` ("/ month") and
  `components/settings-parts.tsx:66` ("$50 a month").
- `lib/social.ts:42-46` compact counts with "K" and "M".
- Unit words: `lib/units.ts:64-139` ("62.5 kg", "1.5 L", "7 h 30 min"), `lib/food.ts:196-217` ("kcal", "g",
  "servings"), `components/food-sheet.tsx:72-74` ("Servings", "ml", "Grams"), `components/client-habits.tsx:65-68`
  (spoken "ounces", "millilitres", "litres"), `components/settings-parts.tsx:43-49`.
- About 370 calls to the money and number helpers sit inside sentences.

### C. Plurals done with ternaries

At least 106 sites, for example `components/comments-sheet.tsx:433` ("{n} letter/letters left"),
`app/(app)/settings/prices.tsx:174` (a whole sentence twice, plus "it"/"them"), `components/sell-pack-sheet.tsx:315`
("moves"/"move", "it’s"/"they’re"), `components/pack-sheet.tsx:146`, `lib/repeats.ts:115`,
`components/repeat-sheet.tsx:87,107,110`. Two helpers build English plurals: `components/owner/person-view.tsx:88` and
`lib/needs-you.ts:84-86` (the default plural adds "s"). `components/owner/suspend-sheet.tsx:327` maps `[n, one, many]`
triples. Verb agreement is chosen the same way: `components/give-program-sheet.tsx:441` ("ends"/"end"),
`components/owner/blocked.tsx:357` ("uses"/"use").

### D. Sentences built from pieces

- Lists joined with ", " and " and ": `lib/sessions.ts:86-90` ("Sam Jones, Pieter Botha and 2 more"),
  `app/(app)/clients/[id]/index.tsx:253-258`, `app/(app)/clients/[id]/money.tsx:56-59`,
  `components/give-program-sheet.tsx:432-442`, `components/owner/suspend-sheet.tsx:327-329`,
  `components/owner/reports.tsx:108-112` (and lower-cases every label after the first).
- Word fragments put into sentences: `app/(app)/earnings.tsx:182,185,222,225-226` ("this week"/"this month" from a
  `word`), `lib/chat.ts:214-227` ("video call"/"Video call" in two cases), `components/days-form.tsx:61-62` and
  `app/(app)/programs/[id].tsx:644` ("that day"/"those days"), `components/client-nutrition.tsx:244-246`
  ("under"/"over"), `components/day-summary.tsx:28-31,47` ("over"/"left"), `components/report-sheet.tsx:102,158`
  ("Report this {reel/story/comment}"), `app/(app)/sessions/[id].tsx:241` ("They has" when the name is missing),
  `app/(app)/(tabs)/index.tsx:401` (`newsWhen(n, ' at ')`), `components/update-row.tsx:22`, `lib/paid.ts:97-98`,
  `lib/needs-you.ts:231-232`, `app/(app)/clients/[id]/money.tsx:63,278` ("paid by Cash 3 October").
- Sentences split around a JSX expression (the translator sees two halves): `app/wrong-app.tsx:18-19`,
  `app/(app)/chat/[id].tsx:513`, `app/(app)/earnings.tsx:316,321`, `app/(app)/nutrition/check.tsx:97,101`,
  `app/(app)/programs/[id].tsx:512`, `app/(app)/sessions/[id].tsx:550`, `app/(app)/workouts/[id].tsx:323,327`,
  `components/calendar-link-page.tsx:135,191,193`, `components/client-habits.tsx:110,162,183`,
  `components/client-nutrition.tsx:521`, `components/client-overview.tsx:403,405,670`, `components/client-plan.tsx:328`,
  `components/client-progress.tsx:114,119,182,209`, `components/client-training-log.tsx:106,112,175`,
  `components/comments-sheet.tsx:433`, `components/give-program-sheet.tsx:538,555,560`, `components/invite-sheet.tsx:319`,
  `components/join-call.tsx:67`, `components/legal/terms-gate.tsx:241,263`, `components/legal/terms-notes.tsx:27,48`,
  `components/legal/update-app.tsx:81,89`, `components/legal/legal-document.tsx:304`,
  `components/notification-settings.tsx:159,176,202`, `components/session-form.tsx:669,1056`,
  `components/settings-parts.tsx:237`, `components/subscribe-view.tsx:135`, `components/time-zone-sheet.tsx:75`,
  `components/ui.tsx:411` ("(optional)" after any label), plus about 15 in the Owner centre.
- English text taken apart or re-cased: `app/(app)/sessions/[id].tsx:601` (`formatDay(...).split(' ')[0]` to get a
  weekday), `app/(app)/earnings.tsx:226` (`monthYear(...).split(' ')[0]` to get a month),
  `app/(app)/programs/[id].tsx:463` (capitalises the first letter of a joined line), `components/update-row.tsx:89`,
  `components/settings-parts.tsx:68` (`trialLeft(...).toLowerCase()`), `components/client-progress.tsx:291,299`,
  `components/photo-viewer.tsx:85`, `app/(app)/clients/[id]/sessions.tsx:175`, `components/workout-video.tsx:115`,
  `lib/workout-videos.ts:36`, `lib/owner-alerts.tsx:118,131`.
- One phrase reused inside others: `lib/access.ts:15-18,62-65` ("10 days left") goes into
  `components/subscribe-view.tsx:77` ("… in your trial"), `app/(app)/(tabs)/index.tsx:575` ("… in your free trial")
  and `components/settings-parts.tsx:68` (lower-cased). `lib/workout-videos.ts:31-36` and `lib/media.ts:28-31` hints are
  put into other sentences.

### E. Names inside sentences

- 376 templates carry a person's name; 97 add an English possessive straight after a placeholder (`${first}’s`) and
  61 more do it in JSX (`{first}’s`).
- Fallbacks are English words put where a name goes: "this client" (`app/(app)/clients/[id]/index.tsx:120`),
  "the client" (`app/(app)/sessions/[id].tsx:483,839`), "your client" (`app/(app)/sessions/new.tsx:87`), "Someone"
  (`app/(app)/requests.tsx:248`, `components/request-rows.tsx:107`, `components/person-sheet.tsx:67`), "A client"
  (`components/update-row.tsx:16`), "Voltrix member" (`lib/posts.ts:65`), "your trainer"
  (`components/invite-sheet.tsx:132`). Two give "their’s" in English today: `components/session-form.tsx:325` and
  `components/add-to-plan-sheet.tsx:118`.
- Accessibility labels use a straight apostrophe where the rest uses a curly one: `components/photo-viewer.tsx:85`,
  `components/client-progress.tsx:291`, `components/stories-row.tsx:75`, `components/reel-view.tsx:133`,
  `components/comments-sheet.tsx:622,659`.
- Names are split by the app: first name from the full name with `split(' ')[0]` (`app/(app)/chat/[id].tsx:564`),
  initials from the first letters (`components/avatar.tsx:9`, `lib/clients.ts:39`), "First and last name" in one field
  (`app/(auth)/sign-up.tsx:217,226`) but first and last fields for clients (`components/client-form.tsx:98,115`).

### F. Text measured or squeezed for layout

- `components/ui.tsx:54-58` `fitFont` sizes a label from its character count times 0.62 of the font size (Inter).
  Used by the tab bar with the English word "Calendar" hard-coded as the longest label
  (`app/(app)/(tabs)/_layout.tsx:108`), Home's shortcut row (`app/(app)/(tabs)/index.tsx:118-126,997`), the segmented
  control (`components/ui.tsx:541-544`) and shortcut buttons (`components/ui.tsx:1081,1108`).
- The stat strip shrinks numbers by their length (`components/ui.tsx:1203-1207`).
- `adjustsFontSizeToFit` with a minimum scale: `components/ui.tsx:253,597,1125,1220`,
  `app/(app)/(tabs)/index.tsx:1013`, `components/stories-row.tsx:63` ("Your story" under an avatar).
- Home's shortcuts are one word each by design ("Client", "Session", "Workout", "Library", "Reels",
  `app/(app)/(tabs)/index.tsx:117-123`), with the full name only for screen readers.
- A row of action buttons is `actions.length * 88` points wide (`app/(app)/clients/[id]/index.tsx:421`).
- `numberOfLines` appears 70 times in 40 files; the invite message is cut with a "Show all" button
  (`components/invite-sheet.tsx:247-251`).
- 60 inputs have `maxLength`, counted in UTF-16 units; the comment box counts "letters left"
  (`components/comments-sheet.tsx:433`); the owner's announcement title shows `title.length` of 60
  (`components/owner/announcements.tsx:333`).

### G. Icons, symbols and direction

- Icon plus short label: the tab bar (`app/(app)/(tabs)/_layout.tsx:170-195`), Home shortcuts, every `Button` with an
  `icon` prop (`components/ui.tsx:247-256`).
- Symbols inside text: "📷 Photo" (`lib/chat.ts:249`), "🎬 Reel" (`lib/social.ts:32`, stored as the chat message body
  at `lib/social.ts:126`), "✓" (`components/client-training-log.tsx:260`), "Settings › Notifications"
  (`components/reminder-offer.tsx:28`), "×" in "3 × 10" (`lib/templates.ts:85`, `app/(app)/workouts/[id].tsx:86`,
  `components/client-training-log.tsx:187`), "−" for a fall (`components/client-progress.tsx:76`), "–" in ranges.
- Right-to-left: nothing uses `I18nManager`. 24 directional chevrons and arrows in 15 files (for example
  `app/(app)/(tabs)/calendar.tsx`, `app/(app)/earnings.tsx`, `components/day-pick-sheet.tsx`, `components/ui.tsx`),
  151 explicit `left`/`right`/`marginLeft`/`paddingRight` style values (most in `components/ui.tsx` 18,
  `components/comments-sheet.tsx` 12, `components/line-chart.tsx` 8, `app/(app)/stories/[author].tsx` 8),
  7 `textAlign: 'left'|'right'`, `translateX` slides in `components/ui.tsx`, gradients "to right"
  (`components/chips.tsx:97`, `components/session-form.tsx:921`). The 8-digit code is drawn left to right on purpose
  (`components/email-code.tsx:377`).

### H. Search, sort and case

- Search lower-cases and uses `includes` (`app/(app)/(tabs)/clients.tsx:89`, `app/(app)/exercises/index.tsx:65`,
  `components/chat-list.tsx:62`, `components/give-program-sheet.tsx:160-161,274`, `components/add-to-plan-sheet.tsx:258-259`):
  no accent folding, Turkish i, or script-aware matching.
- Lists sort in the database by `name` or `first_name` (`app/(app)/exercises/index.tsx:54`,
  `app/(app)/(tabs)/clients.tsx:48`, `components/session-form.tsx:194`, `components/give-program-sheet.tsx:261`,
  `app/(app)/settings/prices.tsx:85`): the exercise library sorts by its English names.

### I. Code that matches English text

- `lib/errors.ts:67-72` and `lib/notices.tsx:61-75` swap the database's English sentences for store-build words by
  exact English match; `lib/errors.ts:102-111` passes database sentences (codes P0001, P0002, 22023, 42501) to the
  screen as they come.
- `components/share-sheet.tsx:73` (`/can.t be shared/`), `app/(app)/call.tsx:573` (`/yourself/`),
  `app/(auth)/sign-in.tsx:24-25` and `lib/errors.ts:12-37` match server messages; the last two map Supabase's English
  to the app's own sentences, which is fine as long as the targets become keys.

### J. Two English versions of the same text

- Store build versus tester build (`lib/store-build.ts`): 14 switches in `components/subscribe-view.tsx`, and more in
  `app/(app)/(tabs)/index.tsx`, `app/(app)/_layout.tsx:106`, `app/(app)/settings/index.tsx:96,105`,
  `app/(auth)/index.tsx:57`, `app/(setup)/index.tsx:50-51`, `components/legal/update-app.tsx`,
  `components/settings-parts.tsx:66-70`, `lib/access.ts`, `lib/errors.ts:62-77`, `lib/notices.tsx:56-75`,
  `lib/save-error.ts:9`.
- Phone versus browser wording: 110 `Platform.OS` branches in screens, many choosing between two sentences (for
  example `app/(app)/call.tsx:51-97`, `components/barcode-scanner.tsx:177-178`, `components/profile-editor.tsx:22-23`).

### K. Content written for South Africa

- `components/report-sheet.tsx:163-178` (10111, 112, SADAG's number, shown when the trainer's country is South
  Africa), `app/(app)/nutrition/check.tsx:97` ("South African products show first"), food search in English and South
  Africa first (`lib/food.ts:404,425`).
- Lists that start with South Africa: calling codes and English country names (`lib/whatsapp.ts:15-35`), currencies
  (`lib/money.ts:8-21`), time zones (`lib/zones.ts:6,11-22`), the default time zone (`lib/auth.tsx:110`), default units
  kg and cm (`lib/settings.tsx:37-38`). Phone checks know three countries' lengths (`lib/whatsapp.ts:43-47`).
- Example placeholders that are local: "082 555 0101" (`components/invite-sheet.tsx:274`), "Weet-Bix"
  (`app/(app)/nutrition/check.tsx:66`), "6001234567890" (`components/barcode-scanner.tsx:295`), "Sea Point Gym"
  (`app/(app)/settings/booking.tsx:459`), "Cape Town" (`components/profile-editor.tsx:236`), "lose 5 kg by summer"
  (`components/client-form.tsx:190`), "drink 2 litres of water a day" (`components/client-nutrition.tsx:305`),
  "Strong Start Training" (`app/(setup)/index.tsx:66`), "name@email.com" (`components/client-form.tsx:146`).
- `lib/paid.ts:12-17` "EFT" (DECISIONS picks "Bank transfer"), used as "Paid by EFT" (`components/pay-sheet.tsx:95`).

### L. Texts that quote other labels

These must change together with the label they name: "Restore them any time from Archived, at the end of Clients"
(`app/(app)/clients/[id]/index.tsx:242`), "That stays on Who owes you" (`:258`), "Try again from Earnings"
(`app/(app)/settings/prices.tsx:181`), "under More" (`:289`), "their Plan tab" (`components/give-program-sheet.tsx:560`),
"Tap Check again" (`components/hold-screen.tsx:70`), "Keep going free" (`lib/save-error.ts:9`), "Settings ›
Notifications" (`components/reminder-offer.tsx:28`), "Settings, Notifications" (`components/push-ask.tsx:81`),
"“What to eat”" (`components/client-nutrition.tsx:313-314`), "“New message”" (`components/notification-settings.tsx:253`),
"Tap Update there" (Google Play's own button, `components/legal/update-app.tsx:81`), and the WhatsApp invite, which
quotes the client app's "I have an invite code" and "Home" and Android's "More details" and "Install anyway"
(`lib/whatsapp.ts:151-175`). `components/legal/terms-gate.tsx:88` quotes the legal module's button text through
`fill(ACCEPT_SCREEN.button)`, which is safe.

## Texts that do not come from `src`, but show on Coach screens

- Database sentences passed through `plainError` (`lib/errors.ts:102-111`), for example "That account no longer
  exists." Release C wants a stable code and hint instead (DECISIONS, "Server texts").
- Messages from Voltrix: title and body come from the database (`lib/notices.tsx:28-33`, shown by
  `components/notices-list.tsx`).
- Announcements (`components/announcement-banner.tsx:41`, `current_announcements`): English with optional translations
  (decision 20).
- Health questions (`app/(app)/clients/[id]/health.tsx:58`, table `health_questions`, see `lib/health.ts:1-3`).
- Built-in exercise names and instructions (`app/(app)/exercises/index.tsx:52`, table `exercises`), Voltrix template
  names, summaries and exercise lists (`lib/templates.ts:50-57`, table `voltrix_templates`).
- The suspension reason on the hold screen (`components/hold-screen.tsx:112`, `ban.reason`, written by the owner from
  the suggestions in `lib/owner-rules.ts:41-189`; `reason_code` is also there, `lib/account-status.tsx:34-35`).
- Push notification texts (supabase/functions/send-push), the calendar feed's name and event titles
  (`components/calendar-link-page.tsx:191`, supabase/functions/calendar-feed), and emails (supabase/functions/send-email).
- Food names and brands from Open Food Facts (`lib/food.ts:404`, `langs=en`).
- iPhone and Android permission texts are in `apps/coach/app.json:35-81` (photos, camera, microphone, Face ID,
  location); the app name in `apps/coach/app.json:3`.

## English that the Coach app writes into shared data

Whatever language the trainer uses, these are saved and later read by someone else:

- "🎬 Reel" as a chat message body (`lib/social.ts:32,126`); the client sees the trainer's words.
- Specialties are saved as their English labels (`lib/specialties.ts:2-21`, saved in `profiles.specialties`,
  `lib/auth.tsx:25,83`) and shown to clients in the client app.
- An unnamed meal is saved as "Meal 1", "Meal 2" (`components/client-nutrition.tsx:137`); the client sees it.
- Owner centre: suggested suspension, warning and removal sentences (`lib/owner-rules.ts:41-189`), notices sent with
  `owner_send_notice` (`lib/owner.ts:400`), the free-access email body (`components/owner/person-sheets.tsx:711-713`),
  announcement bodies (`lib/owner.ts:444`).
- The hold screen's email subjects to Voltrix ("Please look again: suspended account", "My information",
  `components/hold-screen.tsx:159,215`).

## Area by area

### 1. First run, sign-in, account gates and subscription (~260 strings, 37 files)

Files: `app/(auth)/index.tsx` (14), `sign-in.tsx` (16), `sign-up.tsx` (28), `forgot-password.tsx` (14),
`app/(auth)/_layout.tsx`, `app/(setup)/index.tsx` (11), `app/(paywall)/index.tsx`, `app/(app)/subscribe.tsx`,
`app/new-password.tsx` (7), `app/connecting.tsx` (5), `app/update-pending.tsx` (5), `app/wrong-app.tsx` (3),
`app/+not-found.tsx` (3), `app/hold.tsx`, `app/_layout.tsx`, `components/auth-page.tsx`, `email-code.tsx` (19),
`change-email.tsx` (19), `hold-screen.tsx` (34), `app-lock.tsx` (5), `subscribe-view.tsx` (44), `logo.tsx` (1),
`lib/auth.tsx`, `auth-links.ts` (9), `root-gates.ts`, `account-status.tsx` (2), `access.ts` (7), `biometrics.ts` (4),
`save-error.ts` (5), `store-build.ts`, `email-mode.ts`, `start-rules.ts`, `profile-copy.ts`.

Kinds: welcome hero and selling points (`app/(auth)/index.tsx:12-60`), form labels and placeholders, inline errors,
confirmation-email screens, the 8-digit code screen and its eight error sentences (`components/email-code.tsx:23-30`),
hold screens for suspended, blocked, signed-out, maintenance and too-old versions (`components/hold-screen.tsx:28-108`),
the subscription page (`components/subscribe-view.tsx:21-237`), app lock (`components/app-lock.tsx:44-63`).

Hard to translate:

- "Coach more.{'\n'}Admin less." is one heading with a hard line break (`app/(auth)/index.tsx:31`).
- "{14}-day free trial" split around a number (`components/subscribe-view.tsx:134-135`); "Free" / "during early
  access" and "$50" / "/ month" as two pieces (`:141,144`); headlines with names (`:70,78`).
- The email address leads a sentence in JSX (`app/wrong-app.tsx:18-19`); emails inside sentences
  (`app/(auth)/forgot-password.tsx:56,71`, `app/(auth)/sign-up.tsx:145,162`, `components/change-email.tsx:149,176,178`,
  `components/email-code.tsx:371`, `lib/auth-links.ts:71`).
- Date and time in sentences: "You can’t use Voltrix until {date}, {time}" and "Back by …"
  (`components/hold-screen.tsx:82,102`), "Free until {date}" (`components/subscribe-view.tsx:118,233,236`), the code
  countdown `minutesSeconds` (`components/email-code.tsx:308`).
- Biometric names: "Face ID", "Touch ID" and lower-case "face unlock", "fingerprint", "biometrics" put into "Unlock with
  {name}" and "Turn on {name} for Voltrix Coach" (`lib/biometrics.ts:13-16`, `components/app-lock.tsx:61`,
  `components/settings-parts.tsx:352-367`); the iPhone prompt's Cancel (`lib/biometrics.ts:21`).
- Plurals: `lib/access.ts:15-18,62-65`.
- The planned language gate is the first root gate (`lib/root-gates.ts:95`, "WP0b: the language picker, first").

Shared with apps/client: `change-email.tsx`, `email-code.tsx`, `hold-screen.tsx`, `+not-found.tsx`,
`account-status.tsx`, `auth-links.ts`, `biometrics.ts`. Sign-in, sign-up, forgot-password and new-password exist in both
apps but differ (29 to 138 diff lines).

### 2. Home, requests, updates, needs you (~280 strings, 22 files)

Files: `app/(app)/(tabs)/index.tsx` (81), `app/(app)/(tabs)/_layout.tsx` (8, tab titles), `app/(app)/(tabs)/messages.tsx`
(4), `app/(app)/_layout.tsx` (39, every stack screen title), `app/(app)/needs-you.tsx` (4), `news.tsx` (11),
`requests.tsx` (18), `components/needs-you-row.tsx` (8), `announcement-banner.tsx` (1), `update-row.tsx` (8),
`notices-list.tsx` (7), `request-rows.tsx` (12), `request-sheet.tsx` (20), `lib/needs-you.ts` (39), `news.ts`,
`notices.tsx` (7), `requests.ts`, `update-words.ts` (8), `overview.ts`, `screen-fresh.ts`, `fresh-rule.ts`,
`app-active.ts`.

Kinds: greeting by hour (`app/(app)/(tabs)/index.tsx:88-93`), set-up cards, section titles, stat strip labels and
their spoken versions (`:826-856`), toasts for live news (`:401-405`), header titles for about 45 screens
(`app/(app)/_layout.tsx:49-129`), needs-you reasons (`lib/needs-you.ts:36-43,131-305`), update lines
(`lib/update-words.ts:4-23`), request sheets.

Hard to translate:

- Almost every line starts with a client's first name ("{first} booked {date}, {time}", `lib/update-words.ts:7-22`;
  "{first} asks for {when}", `app/(app)/(tabs)/index.tsx:402-405`); toasts with name, date and time
  (`components/request-rows.tsx:52`, `components/request-sheet.tsx:103,107`).
- Joiners passed as arguments: `newsWhen(n, ' at ')` (`app/(app)/(tabs)/index.tsx:401`, `components/update-row.tsx:20-23`).
- `lib/needs-you.ts` has its own month list (`:47`), its own rand formatter (`:77-82`), an English plural helper
  (`:84-86`) and "and more in another currency" appended (`:231-232`).
- Pieces: " · clashes" (`components/request-rows.tsx:70`), "New: " and a lower-cased pill (`components/update-row.tsx:89`).
- Layout: tab label size fitted to "Calendar" (`app/(app)/(tabs)/_layout.tsx:108`); one-word shortcuts fitted to the
  longest (`app/(app)/(tabs)/index.tsx:117-126,997-1014`).
- Plurals: `app/(app)/(tabs)/_layout.tsx:174`, `app/(app)/(tabs)/index.tsx:587,746,833`.
- Server texts: notices, announcements (see above).

### 3. Clients and invites (~160 strings, 9 files)

Files: `app/(app)/(tabs)/clients.tsx` (25), `app/(app)/clients/new.tsx` (7), `components/client-form.tsx` (17),
`invite-sheet.tsx` (30), `person-sheet.tsx` (28), `app-status.tsx` (6), `lib/clients.ts` (9), `whatsapp.ts` (40),
`invite-code.ts`.

Kinds: list, search placeholder with a count (`app/(app)/(tabs)/clients.tsx:128`), archived section, client form,
duplicate-email confirms (`app/(app)/clients/new.tsx:28-43`), invite sheet, request-to-train sheet, status labels
(`lib/clients.ts:43-54`, `components/app-status.tsx:15-20`).

Hard to translate:

- The WhatsApp invite (`lib/whatsapp.ts:130-179`) is sent to the client, so it must be in the client's or the trainer's
  chosen message language, not the trainer's screen language. It is built from pieces: the greeting with an optional
  "from {business}" (`:141`), "again " inserted (`:149`), four paragraphs chosen by status, joined with blank lines
  (`:148-178`). It quotes the client app ("I have an invite code", "Home") and Android ("More details", "Install
  anyway"), names the app size "about 80 MB" (`:10`) and the Play Store. Opened with `wa.me` (`:82-84`), copied
  (`components/invite-sheet.tsx:182`) or shared (`:190`).
- Country names for calling codes (`lib/whatsapp.ts:15-35`), shown as "{country} (+27)" (`app/(app)/settings/prices.tsx:222`),
  and in an error: "Include the country code if it isn’t from {country}" (`components/invite-sheet.tsx:277`).
- Phone number check and example are South African (`components/client-form.tsx:180`, `components/invite-sheet.tsx:274`).
- Names and emails inside sentences (`app/(app)/clients/new.tsx:28-43`, `components/person-sheet.tsx:101-245`); the
  consent sentence with a name twice (`components/person-sheet.tsx:214-217`).
- Plurals: `app/(app)/(tabs)/clients.tsx:128,157`.

### 4. Client records (~730 strings, 25 files)

Files: `app/(app)/clients/[id]/index.tsx` (71), `health.tsx` (27), `components/client-overview.tsx` (164),
`client-plan.tsx` (78), `client-progress.tsx` (50), `client-training-log.tsx` (45), `client-habits.tsx` (24),
`client-nutrition.tsx` (63), `doctor-ok-sheet.tsx` (8), `food-sheet.tsx` (33), `day-summary.tsx` (15),
`barcode-scanner.tsx` (31), `photo-viewer.tsx` (6), `line-chart.tsx` (2), `app/(app)/nutrition/check.tsx` (12),
`scan.tsx` (2), `lib/progress.ts` (41), `plans.ts` (16), `food.ts` (23), `units.ts` (16), `nutrition.ts` (2), `photo.ts`
(1), `overview.ts`, `client-data.ts`, `client-health.ts`, `health.ts`.

Kinds: client header actions, archive and pause confirms, the overview's cards and stat strip with spoken values
(`components/client-overview.tsx:220-261,780-800`), invite state lines (`:867-906`), plan weeks and program menus,
progress (weight, measurements, photos, check-ins with their five-point scales, `lib/progress.ts:74-117`), workout log
and personal bests (`lib/progress.ts:177-183`), habits, nutrition plan form and food diary, health form.

Hard to translate:

- The densest use of names: 91 templates; `{first}’s` in JSX many times (`components/client-progress.tsx:114,119`,
  `components/client-training-log.tsx:106,112,175`, `components/client-habits.tsx:110`).
- The archive confirm joins 1 to 3 sentences, one of which joins amounts with ", " and " and "
  (`app/(app)/clients/[id]/index.tsx:242-267`).
- Check-in answers: "{short}: {word}" (`components/client-progress.tsx:456`) from scale arrays (`lib/progress.ts:111-117`).
- Units in sentences: "{change} kg in 30 days" (`components/client-progress.tsx:182`), spoken litres and ounces
  (`components/client-habits.tsx:65-68`), "{n} hour(s) {m} minute(s)" (`components/client-habits.tsx:50-51`), kcal and
  grams (`components/day-summary.tsx:28-121`, `lib/food.ts:196-217`), "Per 100 g" (`components/food-sheet.tsx:157,313`),
  "Protein (g)" labels (`components/client-nutrition.tsx:215,225-227`), a range "Daily calories should be between 500
  and 10 000." (`:131`).
- Pose labels lower-cased into sentences (`components/client-progress.tsx:291,299`, `components/photo-viewer.tsx:85`).
- "Week {n} of {m} · ends {date}" (`components/client-plan.tsx:650-653`, `components/client-overview.tsx:809-810`),
  "{a} of {b} done" (`components/client-plan.tsx:380`), weekday short names from `lib/plans.ts:30-41`.
- Meal names: default "Meal {n}" saved to data (`components/client-nutrition.tsx:137,263`); meal labels Breakfast,
  Lunch, Dinner, Snacks (`lib/food.ts:30-37`).
- Food search: English, South Africa first (`lib/food.ts:404,425`, `app/(app)/nutrition/check.tsx:97`); food names
  title-cased by English rules (`lib/food.ts:341`).
- Health questions come from the database (`app/(app)/clients/[id]/health.tsx:58`).
- Plurals: `components/client-overview.tsx:431,504,523`, `components/client-training-log.tsx:189,219,226,239,288`,
  `components/client-habits.tsx:50-51`, `components/client-nutrition.tsx:312`, `lib/food.ts:210`.

Shared with apps/client: `barcode-scanner.tsx`, `day-summary.tsx`, `food-sheet.tsx`, `line-chart.tsx`, `lib/food.ts`.
`lib/progress.ts` (606 diff lines), `lib/units.ts` (28), `lib/nutrition.ts`, `photo-viewer.tsx` and `scan.tsx` differ.

### 5. Calendar, sessions, booking and reminders (~610 strings, 29 files)

Files: `app/(app)/(tabs)/calendar.tsx` (28), `app/(app)/sessions/[id].tsx` (113), `sessions/new.tsx` (9),
`app/(app)/clients/[id]/sessions.tsx` (21), `app/(app)/settings/booking.tsx` (87), `settings/calendar.tsx`,
`components/session-form.tsx` (103), `session-row.tsx` (9), `repeat-sheet.tsx` (31), `scope-sheet.tsx` (4),
`day-pick-sheet.tsx` (7), `hours-sheet.tsx` (11), `lengths-sheet.tsx` (6), `time-zone-sheet.tsx` (6),
`to-mark-sheet.tsx` (16), `booking-preview-sheet.tsx` (8), `reminder-offer.tsx` (7), `calendar-link-page.tsx` (32),
`lib/format.ts` (41), `sessions.ts` (15), `repeats.ts` (3), `repeat-rules.ts` (8), `booking-rules.ts` (3), `hours.ts`
(24), `zones.ts`, `days.ts` (1), `reminders.ts` (15), `calendar-link.ts`, `plan-dates.ts`.

Kinds: week header and day labels, session detail rows, status names (`lib/sessions.ts:56-70`), booking form, repeat
rules, clash warnings, online booking settings with option lists (`app/(app)/settings/booking.tsx:47-86`), hours
validation (`lib/hours.ts:24-35`), calendar link page, session reminders.

Hard to translate:

- All date and time formatting in `lib/format.ts` (identical in both apps) and the lists in `lib/hours.ts:8`,
  `lib/repeat-rules.ts:6`, `components/day-pick-sheet.tsx:12`.
- "Every {weekday} at {time}" in four places (`lib/repeat-rules.ts:38`, `app/(app)/sessions/new.tsx:83`,
  `app/(app)/sessions/[id].tsx:567`, `components/client-overview.tsx:841`, `components/repeat-sheet.tsx:135`).
- Weekday taken out of a formatted English date (`app/(app)/sessions/[id].tsx:601`).
- Names lists "A, B and 2 more" (`lib/sessions.ts:86-90`).
- A long accessibility label built from 6 pieces (`components/session-row.tsx:94-96`).
- Long conditional sentences: the pack line (`components/session-form.tsx:408-412`), the repeat summary (`:471`),
  "This overlaps with {name} at {time}" split in JSX (`:669`), "Repeats stay at {time} {city} time." (`:545`).
- Durations: `lib/sessions.ts:65-70` ("1½ hours"), `lib/hours.ts:93-97`, `lib/reminders.ts:17-37`,
  `app/(app)/settings/booking.tsx:53-78`, "{n} min" after a number in JSX (`app/(app)/sessions/[id].tsx:550`).
- City names from IANA ids (`lib/zones.ts:85-88`).
- Reminders: the local notification's title and body are built when scheduled (`lib/reminders.ts:46-50`), so they keep
  the language they were scheduled in until rescheduled.
- Plurals: `app/(app)/(tabs)/calendar.tsx:211-233,277`, `app/(app)/sessions/[id].tsx:297,351,410`,
  `app/(app)/sessions/new.tsx:91`, `components/session-form.tsx:384-386,422,488-491`, `components/repeat-sheet.tsx:87,107,110`,
  `lib/repeats.ts:115`, `app/(app)/clients/[id]/sessions.tsx:252`.

Shared with apps/client: `lib/format.ts`, `components/calendar-link-page.tsx` (names the app at run time, line 40),
`components/reminder-offer.tsx`. `lib/reminders.ts`, `lib/sessions.ts`, `lib/days.ts`, `session-row.tsx` differ.

### 6. Money (~320 strings, 16 files)

Files: `app/(app)/earnings.tsx` (56), `owed.tsx` (14), `app/(app)/clients/[id]/money.tsx` (46),
`app/(app)/settings/prices.tsx` (41), `components/mark-paid-sheet.tsx` (22), `pay-sheet.tsx` (14), `paid-on.tsx` (6),
`price-field.tsx`, `price-sheet.tsx` (9), `pack-sheet.tsx` (32), `sell-pack-sheet.tsx` (44), `lib/money.ts` (24),
`paid.ts` (8), `packs.ts`, `pack-rules.ts`, `earnings.ts`.

Kinds: earnings page with week/month switch and explanations (`app/(app)/earnings.tsx:184-444`), who owes you, the
client money page, price settings with currency and country pickers, pack and payment sheets, payment methods
(`lib/paid.ts:12-17`).

Hard to translate:

- `word` = "week" or "month" inside sentences (`app/(app)/earnings.tsx:182,185,222,225`); the month name taken out of
  a formatted date (`:226`).
- Amounts and currencies inside sentences: "Plus {amount} in {code}." split in JSX (`app/(app)/earnings.tsx:321`),
  "Also owed in {currency name}: {amount}" (`app/(app)/clients/[id]/money.tsx:219`), "Change to {currency}?"
  (`app/(app)/settings/prices.tsx:111-112`), "Mark {amount} paid" (`components/mark-paid-sheet.tsx:107,128`).
- Payment method words used as names inside sentences: "Paid by {Cash}", "paid by {Cash} {date}"
  (`components/pay-sheet.tsx:95,133,160`, `app/(app)/clients/[id]/money.tsx:63,278`).
- The most complex plural sentences in the app: `app/(app)/settings/prices.tsx:174`,
  `components/sell-pack-sheet.tsx:188,293,315`, `components/pack-sheet.tsx:146`.
- Spoken amounts for screen readers (`lib/money.ts:23-37,69-74`), currency names (`lib/money.ts:8-21`).
- Parsing typed prices assumes "." or "," (`lib/money.ts:76-122`); `moneyInput` writes a space for thousands (`:125-131`).
- Plurals: `app/(app)/earnings.tsx:196-198,308,356,371,388,414`, `app/(app)/owed.tsx:94`,
  `app/(app)/clients/[id]/money.tsx:56-57`, `components/mark-paid-sheet.tsx:104-106`, `lib/paid.ts:103`.

Nothing here is shared with apps/client (clients never see prices).

### 7. Programs, workouts and templates (~390 strings, 15 files)

Files: `app/(app)/(tabs)/programs.tsx` (47), `app/(app)/programs/[id].tsx` (66), `programs/new.tsx` (6),
`app/(app)/workouts/[id].tsx` (80), `workouts/new.tsx` (6), `app/(app)/templates/[slug].tsx` (29),
`components/give-program-sheet.tsx` (44), `add-to-plan-sheet.tsx` (29), `days-form.tsx` (10), `workout-video.tsx` (21),
`stepper.tsx` (3), `lib/programs.ts` (6), `templates.ts` (14), `workouts.ts` (21), `workout-videos.ts` (12).

Kinds: tabs Programs/Workouts/Templates, empty states, delete and remove confirms, program editor (weeks, days, notes),
workout editor (sets, reps, weight, rest), video upload messages, template detail, give-to-client flow, muscle groups and
equipment (`lib/workouts.ts:2-21`), levels (`lib/templates.ts:44-46`).

Hard to translate:

- "{n} × {reps}", "{weight} {unit}", "{n} s rest", "{m} min {s} s rest" (`app/(app)/workouts/[id].tsx:50-52,86`,
  `lib/templates.ts:85-93`), "{count} · {minutes} min" (`lib/workouts.ts:91-93`).
- Facts joined and the first letter capitalised (`app/(app)/programs/[id].tsx:341-346,463`).
- The ending sentence with a list, verb agreement and a date (`components/give-program-sheet.tsx:432-442`); "End
  {first}’s current plan" and "{plan} from {date} to {date} stays on {first}’s plan…" split in JSX
  (`components/give-program-sheet.tsx:538-560`).
- "Changes here are for {client} only." and "On {n} clients’ plans. Changes show for them too." in JSX
  (`app/(app)/workouts/[id].tsx:323-327`); "{x} of {n} demos" (`:387`).
- Delete-workout message chosen from three sentences, one with an optional middle sentence
  (`app/(app)/workouts/[id].tsx:174-202`).
- Video hint put into other sentences and capitalised (`lib/workout-videos.ts:31-36`, `components/workout-video.tsx:173`).
- Template names, summaries and exercise names come from the database (`lib/templates.ts:50-57`).
- Plurals: `lib/programs.ts:102,106`, `lib/templates.ts:77-78`, `lib/workouts.ts:92`, `app/(app)/(tabs)/programs.tsx:271`,
  `app/(app)/programs/[id].tsx:343,644`, `app/(app)/templates/[slug].tsx:286`, `components/days-form.tsx:62`.

### 8. Exercises (~45 strings, 3 files)

Files: `app/(app)/exercises/index.tsx` (12), `exercises/new.tsx` (22), `components/exercise-usage-sheet.tsx` (10).

Kinds: library list and search, new/edit form, delete confirm, "Where it’s used" sheet.

Hard to translate: built-in exercise names and instructions come from the database and are sorted by English name
(`app/(app)/exercises/index.tsx:52-54`); the search is lower-case `includes` (`:65`); muscle-group and equipment chips
come from `lib/workouts.ts:2-21`; "{first}’s plan" with fallback "A client" (`components/exercise-usage-sheet.tsx:71`).

### 9. Chat and calls (~150 strings, 13 files)

Files: `app/(app)/chat/[id].tsx` (48), `app/(app)/call.tsx` (64), `app/(app)/(tabs)/messages.tsx`,
`components/chat-list.tsx` (10), `call-view.tsx`, `call-view.web.tsx` (2), `join-call.tsx` (4), `lib/chat.ts` (17),
`chat-live.tsx`, `chat-role.ts`, `calls.ts`, `call-page.ts`, `ring.ts`, `chat-photo.ts` (2).

Kinds: call states (`app/(app)/call.tsx:746-759`), call end reasons, permission errors for phone and browser
(`:51-115`), call controls' labels (`:803-845`), chat composer, message status, photo picker, day separators
(`lib/chat.ts:262-270`), call lines in the chat list (`lib/chat.ts:210-228`).

Hard to translate:

- Call lines built from "video call"/"Video call" in two cases (`lib/chat.ts:214-227`).
- A message's spoken label built from "You"/"They", "said", "a photo", "shared a reel by {name}", time and status
  (`app/(app)/chat/[id].tsx:680-701`).
- "Say hi to {name}" split in JSX (`app/(app)/chat/[id].tsx:513`); first name by `split(' ')[0]` (`:564`).
- "📷 Photo" preview (`lib/chat.ts:249`).
- Call durations "m:ss" (`lib/chat.ts:200-206`).
- `lib/call-page.ts:45` is an HTML page for the call view; it holds no visible English.

Shared with apps/client: `call.tsx`, `chat/[id].tsx`, `chat-list.tsx`, `call-view*.tsx`, `lib/chat.ts`,
`lib/chat-photo.ts`, `lib/calls.ts`, `lib/call-page.ts`. `join-call.tsx` and `lib/chat-live.tsx` differ.

### 10. Social: reels, stories, comments, sharing, reports (~220 strings, 22 files)

Files: `app/(app)/(tabs)/reels.tsx` (10), `app/(app)/reel/[id].tsx` (6), `app/(app)/posts/new.tsx` (20),
`app/(app)/stories/[author].tsx` (17), `components/reel-card.tsx` (2), `reel-view.tsx` (9), `comments-sheet.tsx` (31),
`likers-sheet.tsx` (7), `post-menu.tsx` (16), `share-sheet.tsx` (24), `report-sheet.tsx` (28), `community-rules.tsx` (2),
`stories-row.tsx` (6), `visibility.tsx` (15), `video-viewer.tsx` (3), `on-video-button.tsx`, `lib/posts.ts` (9),
`social.ts` (4), `share-reel.ts` (4), `media.ts` (10), `visibility.ts`, `media-cache.ts`.

Kinds: empty states, post flow with the Community Rules agreement (`app/(app)/posts/new.tsx:72-117`), media errors
(`lib/media.ts:28-132`), comment sheet, likes, block and report flows, report reasons (`lib/owner-rules.ts:203-231`,
shown to everyone through `components/report-sheet.tsx:15,95`; older list `lib/posts.ts:49-56`), ghost mode and
free/booked times (`components/visibility.tsx`), share sheet and the system share texts (`lib/share-reel.ts:59,66`).

Hard to translate:

- "Report this {reel/story/comment}" and "You won’t see this {kind} again" (`components/report-sheet.tsx:102,158`).
- South Africa's emergency numbers and SADAG (`components/report-sheet.tsx:163-178`); findahelpline.com.
- Compact counts "1.2K" (`lib/social.ts:42-46`) with "like"/"likes" (`app/(app)/stories/[author].tsx:309,319`).
- "5m", "3h", "2d" (`lib/posts.ts:69-76`).
- "{n} letter/letters left" (`components/comments-sheet.tsx:433`); DECISIONS wants "{{count}} characters left".
- "🎬 Reel" saved as a chat message (`lib/social.ts:32,126`).
- Straight apostrophes in labels (`components/reel-view.tsx:133`, `components/stories-row.tsx:75`,
  `components/comments-sheet.tsx:622,659`).
- Layout: reel and story overlays placed with `left`/`right` (`components/reel-view.tsx`, `app/(app)/stories/[author].tsx`,
  `components/comments-sheet.tsx`).

Shared with apps/client: most files (see the list above). `posts/new.tsx`, `reel/[id].tsx`, `stories/[author].tsx`,
`reels.tsx`, `lib/posts.ts`, `lib/media.ts` differ, mostly by the app's name and who can see posts.

### 11. Settings and profile (~250 strings, 21 files)

Files: `app/(app)/settings/index.tsx` (8), `account.tsx` (3), `appearance.tsx`, `units.tsx`, `help.tsx` (8),
`privacy.tsx` (9), `profile.tsx` (1), `messages.tsx`, `notifications.tsx`, `components/settings-parts.tsx` (52),
`profile-editor.tsx` (37), `notification-settings.tsx` (42), `verified-badge.tsx` (7), `push-ask.tsx` (5),
`delete-account.tsx` (8), `sign-out-others.tsx` (6), `lib/settings-rows.ts` (26), `settings.tsx` (7),
`specialties.ts` (17), `location.ts`, `constants/theme.ts` (accent names, `:10-59`).

Kinds: the settings list (`lib/settings-rows.ts:84-191`), theme and accent names (`components/settings-parts.tsx:36-49`,
`constants/theme.ts:10-59`), units, plan line (`components/settings-parts.tsx:62-70`), blocked people, app lock,
password, profile editor with validation and specialties, notification choices and quiet hours, verified badge
explanation, delete account.

Hard to translate:

- The planned Language row is marked in `lib/settings-rows.ts:145` ("WP0b: Language, above Appearance"); the planned
  WhatsApp reminders row in `lib/settings-rows.ts:133`.
- Specialties are saved as English labels (`lib/specialties.ts:2-21`) and shown to clients; they need stable keys.
- Subtitles join two labels with " · " (`lib/settings-rows.ts:105,152`); "{price} a session" (`:116`); plan line with a
  lower-cased phrase and "$50 a month" (`components/settings-parts.tsx:66-68`).
- "{accent name}, for the main button on each screen." split in JSX (`components/settings-parts.tsx:237`); app name in
  JSX pieces (`components/notification-settings.tsx:159,176,202`).
- Biometric names in sentences (`components/settings-parts.tsx:352-367`).
- "Years of experience" (DECISIONS: "5 years of experience").

Shared with apps/client: `notification-settings.tsx`, `verified-badge.tsx`, `sign-out-others.tsx`, `push-ask.tsx`.
`settings-parts.tsx` (430 diff lines), `settings-rows.ts`, `settings/index.tsx`, `delete-account.tsx` differ.

### 12. Owner centre (~975 strings, 33 files; stays English)

Files: `app/(app)/owner/_layout.tsx` (15) and 11 route stubs, `app/(app)/admin.tsx`, `components/owner-entry.tsx` (8),
`components/owner/person-sheets.tsx` (104), `person-view.tsx` (101), `controls.tsx` (95), `activity.tsx` (86),
`reports.tsx` (82), `suspend-sheet.tsx` (79), `announcements.tsx` (62), `blocked.tsx` (56), `people-list.tsx` (38),
`remove-sheet.tsx` (38), `parts.tsx` (35), `home.tsx` (29), `numbers.tsx` (25), `content-list.tsx` (15),
`lib/owner-rules.ts` (95), `owner.ts` (4), `owner-alerts.tsx` (4), `owner-confirm.ts` (2), `owner-confirm.web.ts` (2).

Decision 19 keeps it in English, so it can stay out of the translation catalogue. All of it is identical in both apps.
Patterns, if it is ever translated: 24 plural ternaries and a `plural()` helper (`components/owner/person-view.tsx:88`),
sentences from action names with `_` replaced by spaces (`components/owner/activity.tsx:82-87`), "{t}" templates
(`:31-50`), lists joined with "and" (`components/owner/suspend-sheet.tsx:327-329`), its own month list
(`lib/owner-rules.ts:410`).

What leaves the Owner centre and reaches other people (and so does need a plan):

- Report reason labels used in everyone's report sheet (`lib/owner-rules.ts:203-243`, `components/report-sheet.tsx:95`).
- Suggested suspension, warning and removal sentences (`lib/owner-rules.ts:41-189`), saved and read by the person on
  the hold screen or in Messages from Voltrix; the code is saved too, so a translated sentence could be shown by code.
- "We removed your {noun}. Why: …" preview (`components/owner/remove-sheet.tsx:262`), notices
  (`lib/owner.ts:400`), the free-access email (`components/owner/person-sheets.tsx:711-713`), announcements (decision 20).
- The owner entry row on Settings is shown only to the owner (`components/owner-entry.tsx:21-25`).

### 13. Legal documents and the terms gate (~800 strings, 13 files)

Files: `components/legal/legal-content.ts` (712 strings, about 17,700 words), `legal-document.tsx` (17),
`legal-reader.tsx` (3), `terms-gate.tsx` (18), `terms-notes.tsx` (7), `update-app.tsx` (15),
`components/privacy-policy.tsx` (7), `components/community-rules.tsx`, `lib/terms.tsx` (18), `lib/gate-events.ts`,
`app/terms.tsx`, `app/(app)/rules.tsx`, `app/(app)/settings/legal/[doc].tsx`, `app/(app)/settings/privacy-policy.tsx`.

`legal-content.ts` is generated by `scripts/legal/build.mjs` from `scripts/legal/content/*.mjs` and must not be edited
by hand (`components/legal/legal-content.ts:4-5`). It holds the Terms of Service, Health and Safety Notice and
Community Rules (`LEGAL_DOCS`, lines 35-1094), the Privacy Policy (`PRIVACY`, 1096-1278), the acceptance screen
(`ACCEPT_SCREEN`, 1279-1330), what changed (`WHATS_CHANGED`, 1332-1344), the subscription summary (`SUBSCRIPTION_LINES`,
1347-1364) and business details (`BUSINESS`, 1370-1386). The English stays binding (decision 11); translations are
summaries.

Hard to translate:

- `{app}` placeholder filled by `lib/terms.tsx:518-521`; the agreement button's text is quoted in another sentence
  (`components/legal/terms-gate.tsx:88,257`).
- Dates: `lib/terms.tsx:82-104` has its own month list ("13 October 2026 (b)"); `components/legal/terms-notes.tsx:13`.
- Split sentences: "{n} of {m} ticked" (`components/legal/terms-gate.tsx:263`), "To delete your account, use {app}"
  (`:241`), "You accepted the version of {date} on {date}" (`components/legal/terms-notes.tsx:27,48`), "Google Play
  opens at {app}. Tap Update there, then open {app} again." (`components/legal/update-app.tsx:81`), "Part {letter}"
  (`components/legal/legal-document.tsx:304,352-356`).
- The legal module's money ("R1,000") and section numbers are part of the binding text.
- `SUBSCRIPTION_LINES` is filtered by its `when` field, not by English words (`components/subscribe-view.tsx:65`).

All of these files are identical in both apps; two are checked by a test (see above).

### 14. Notifications (~40 strings, 7 files, plus settings screens)

Files: `lib/push-app.ts` (26), `push-rules.ts` (10), `push.ts`, `push.web.ts`, `push-choices.ts`, `notify.ts`,
`notify.web.ts`; the screens are `components/notification-settings.tsx`, `components/push-ask.tsx`,
`components/reminder-offer.tsx`, `components/settings-parts.tsx:158-170`.

Kinds: Android channel names (`lib/push-app.ts:9-16`, registered in `lib/push.ts:100-141`; reminders channel
`lib/notify.ts:17-18`), the ask screen's texts (`lib/push-app.ts:23-47`), settings summaries
(`lib/push-rules.ts:126-141`), the reminder notification itself (`lib/reminders.ts:46-50`), the browser fallback
title "Notification" (`lib/notify.web.ts:11`).

Hard to translate:

- Android keeps channel names until the app registers the same channel id again; after a language change the names
  must be registered again or they stay in the old language.
- Reminders are scheduled with their text (`lib/reminders.ts:46-50`): "{session} in {lead}", "Session at {time} ·
  Online video call"; they need rescheduling after a language change.
- Push texts themselves come from supabase/functions/send-push.
- Summaries join pieces: "{from} to {to} · Calls still ring" (`lib/push-rules.ts:127`), "On · Reminders {lead} before"
  (`:140`).

Shared with apps/client: `lib/push.ts`, `push.web.ts`, `push-rules.ts`, `push-choices.ts`. `lib/push-app.ts` and
`lib/notify.ts` differ (each app's own channel names and asks).

### 15. Errors and shared parts (~55 strings, 26 files)

Files: `lib/errors.ts` (26), `rpc.ts` (1), `confirm.ts` (3), `leave-guard.ts` (3), `device.web.ts` (8),
`components/ui.tsx` (11), `avatar.tsx` (3), `sheet.tsx` (1), `toast.tsx`, `header-button.tsx`, `row-action.tsx`,
`chips.tsx`, `count-badge.tsx`, `sticky-footer.tsx`, and the other helpers in `lib/` without text.

Kinds: plain error sentences for sign-in and database codes (`lib/errors.ts:6-72`), "That isn’t ready yet. Try again
later." in three copies (`lib/rpc.ts:18`, `lib/owner.ts:9`, `lib/push-choices.ts:17`), the confirm dialog's "Cancel"
(`lib/confirm.ts:12`), leave-without-saving (`lib/leave-guard.ts:8-11`), password show/hide, search clear and Loading
labels (`components/ui.tsx:425,490,1425`), "(optional)" (`components/ui.tsx:411`), stat strip labels "No {label}"
(`components/ui.tsx:1240,1252`), browser and system names for the devices list (`lib/device.web.ts:51-68`).

Errors spread across the app (not only here): about 155 thrown or set error sentences, 48 `plainError` fallbacks
("Couldn’t save. Try again." 13 times), "Try again" 61 times, "Done" 20 times, "Cancel" 13 times. The error classes with
their own sentences: `lib/chat-photo.ts:36,50`, `lib/media.ts:69-132`, `lib/workout-videos.ts:49-157`,
`lib/food.ts:267-370`, `lib/nutrition.ts:48,55`, `lib/photo.ts:37`, `lib/share-reel.ts:14`, `lib/social.ts:111`,
`lib/location.ts:30` ("Timed out", matched by `lib/errors.ts:39`).

Hard to translate: `lib/errors.ts:19` puts a number into "Use a password of at least $1 characters." with
`replace('$1', …)` (`:97`); database sentences pass through (`:102-111`); `lib/save-error.ts:9` joins two sentences with
a build switch.

## Names that stay as they are

Voltrix, Voltrix Coach, WhatsApp, Google Play, Play Store, App Store, Google Calendar, Apple Calendar, Outlook,
Instagram, Face ID, Touch ID, Expo Go, Open Food Facts, findahelpline.com, SADAG, POPIA, MP4, MOV, HIIT, CrossFit.
Release C still has to decide whether "Reels", "Stories", "Ghost mode", "Verified" and "Owner centre" are names or words.
