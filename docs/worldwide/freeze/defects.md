# Pseudo-locale defects

FZ-s, on `worldwide` at 617f8d6: every state of both apps in `en-XA` (longer text) and `ar-XB` (right to left) at 360,
390 and 1280. The harness's own layout check passes; these are the faults it does not measure, found by measuring every
text of a page and by looking at screenshots.

- **Order.** Those that touch most screens come first within each package.
- **Widths.** 360 unless a line says otherwise. A fault named at 360 is gone at 1280 unless it says so.
- **Locale.** `en-XA` faults come from length: they will meet German, French and others. `ar-XB` ones will meet Arabic,
  Hebrew, Persian and Urdu.
- **Screens.** These are names of harness states. The command below opens one again. Its screenshot is then
  `e2e/out/sweep/<app>/<locale>/<width>/<state>.png`. The sweep passes: look at the picture.
- **To open one.** `node e2e/run.mjs sweep --app coach --screens home-needs-you --locale en-XA --width 360`
- **"Found in".** At 360 in `en-XA` a list covers all 793 coach and 653 client states, but leaves out states that show
  the fault only behind an open sheet or a playing video, unless it says so. `ar-XB` lists are complete for a
  hand-picked third of the pages (179 coach and 159 client states) that covers every route.
- **Lines** are those of 617f8d6. Files named without an app are the same in both.

| Package | Defects |
|---|---|
| FX-a, files identical in both apps | A1 to A15 |
| FX-b, coach files | B1 to B14 |
| FX-c, client files | C1 to C15 |

## FX-a: files identical in both apps

All in `apps/coach/src/` and `apps/client/src/` alike, and all in `i18n/twins.json`. Where a fix here leaves work in a
file that is not the same in both apps, that work has its own entry under FX-b or FX-c.

### A1. A notice's words are squeezed beside its button

- **Where.** `components/ui.tsx:807-863`, `Notice`: `stacked` is only for `fontScale > 1.15`.
- **What.** The button takes the width and the words get what is left: 61 px and 6 lines on Earnings, 73 px and 8 to 11
  lines on Home. `en-XA`, 360 and 390.
- **Found in.** Coach: `calendar-book-repeat-anyway`, `calendar-book-repeat-clashes`, `calendar-book-repeat-unchecked`,
  `calendar-booking-failed`, `calendar-client-failed`, `chat-load-failed`, `home-day-failed`, `home-money-failed`,
  `home-needs-you-failed`, `home-news-failed`, `home-request-busy`, `home-requests-failed`, `money-client-failed`,
  `money-client-refresh-failed`, `money-earnings`, `money-earnings-failed`, `money-earnings-fill`,
  `money-earnings-filled`, `money-earnings-filled-none`, `money-earnings-month`, `money-earnings-older`,
  `money-earnings-packs-ended`, `money-earnings-refresh-failed`, `money-earnings-set-price`,
  `money-exercise-in-use-failed`, `money-exercises-failed`, `money-owed-failed`, `money-owed-mark-failed`,
  `money-owed-refresh-failed`, `money-prices-failed`, `money-sell-counts-failed`, `notify-calendar-failed`,
  `notify-home`, `notify-notices-failed`, `notify-settings-failed`, `programs-failed`, `programs-plan-program-failed`,
  `programs-program-failed`, `programs-program-give-failed`, `programs-template-failed`, `records-client-money-failed`,
  `records-client-sessions-failed`, `records-health-failed`, `records-health-refresh-failed`,
  `records-nutrition-failed`, `records-plan-failed`, `records-plan-refresh-failed`, `records-progress-failed`,
  `settings.privacy-blocked-failed`, `settings.privacy-failed`, `settings.profile-wait-failed`, `start-invite-failed`,
  `start-sign-in-unconfirmed`, `start-sign-in-unconfirmed-link`. Client: `booking-book-failed`,
  `booking-book-times-failed`, `booking-home-cancelled`, `booking-home-cancelled-two`, `booking-plan-sessions-failed`,
  `booking-trainer-failed`, `chat-load-failed`, `food-plans-failed`, `food-refresh-failed`, `food-search-recent-failed`,
  `habits-failed`, `health-failed`, `invite-link-cut`, `notify-calendar-failed`, `notify-food-target-failed`,
  `notify-home`, `notify-notices-failed`, `notify-settings-failed`, `progress-check-in-failed`, `progress-failed`,
  `progress-photos-failed`, `progress-photos-first-failed`, `settings.privacy-blocked-failed`, `start-home-failed`,
  `start-home-long-email`, `start-home-nothing-booked`, `start-home-waiting`, `start-sign-in-unconfirmed`,
  `start-sign-in-unconfirmed-link`, `workouts-history-failed`, `workouts-plan-failed`, `workouts-plan-partial`,
  `workouts-sessions-unknown`.
- **Fix.** Put the button under the words when the words would get less than about 160 px (or when the label is long),
  not only at large text sizes. Then remove the workaround at `components/report-sheet.tsx:189-190`.
- **Every `Notice` with a button**, for a look after the fix:
  - both apps (8): `app/(app)/chat/[id].tsx:530`; `components/calendar-link-page.tsx:142`;
    `components/legal/legal-document.tsx:85`; `components/notices-list.tsx:63, 144`;
    `components/notification-settings.tsx:77`; `components/report-sheet.tsx:187`; `components/share-sheet.tsx:125`
  - coach (50): `app/(app)/(tabs)/index.tsx:706, 912`;
    `app/(app)/(tabs)/programs.tsx:273`; `app/(app)/clients/[id]/health.tsx:121, 172`;
    `app/(app)/clients/[id]/money.tsx:179, 224`; `app/(app)/clients/[id]/sessions.tsx:177`; `app/(app)/earnings.tsx:274,
    420`; `app/(app)/exercises/index.tsx:182`; `app/(app)/needs-you.tsx:73`; `app/(app)/news.tsx:183, 224`;
    `app/(app)/owed.tsx:68`; `app/(app)/programs/[id].tsx:316, 492`; `app/(app)/requests.tsx:175`;
    `app/(app)/settings/booking.tsx:237`; `app/(app)/settings/prices.tsx:268`; `app/(app)/settings/privacy.tsx:18`;
    `app/(app)/templates/[slug].tsx:179`; `app/(auth)/sign-in.tsx:130`;
    `components/add-to-plan-sheet.tsx:289`; `components/booking-preview-sheet.tsx:88`;
    `components/client-habits.tsx:125`; `components/client-nutrition.tsx:216`; `components/client-overview.tsx:310,
    478`; `components/client-plan.tsx:307, 332`; `components/client-progress.tsx:119`;
    `components/client-training-log.tsx:105`; `components/exercise-usage-sheet.tsx:95`;
    `components/give-program-sheet.tsx:172, 295, 525`; `components/invite-sheet.tsx:244`;
    `components/mark-paid-sheet.tsx:196`; `components/request-sheet.tsx:152`; `components/scope-sheet.tsx:55`;
    `components/sell-pack-sheet.tsx:344`; `components/session-form.tsx:501, 549, 625, 710, 759, 1101`;
    `components/settings-parts.tsx:128, 314`
  - client (28): `app/(app)/(tabs)/index.tsx:661, 667, 761`; `app/(app)/(tabs)/nutrition.tsx:256, 261`;
    `app/(app)/(tabs)/plan.tsx:285`; `app/(app)/book.tsx:288, 431`; `app/(app)/habits.tsx:265`;
    `app/(app)/health.tsx:156`; `app/(app)/nutrition/search.tsx:133`; `app/(app)/progress/check-in.tsx:128`;
    `app/(app)/progress/index.tsx:159`; `app/(app)/progress/photos.tsx:241, 320`; `app/(app)/settings/index.tsx:245`;
    `app/(app)/trainers/[id].tsx:182, 478`; `app/(app)/workouts/history.tsx:133`; `app/(auth)/index.tsx:153`;
    `app/(auth)/sign-in.tsx:138`; `components/answer-notice.tsx:157`; `components/cancelled-notice.tsx:78`;
    `components/link-invite.tsx:48`; `components/settings-parts.tsx:108, 546`; `components/trainer-week.tsx:189, 317`

### A2. Words of an app message lie at the wrong edge, or in the wrong order, on a page of the other direction

- **Where.** `components/ui.tsx:200-255`, `Text`. On the web react-native-web gives each text `dir="auto"`, so the first
  strong letter decides; `LTR_PARAGRAPH` acts only inside `LtrOnly`.
- **What, `ar-XB`.** A text with no right-to-left letter is laid out left to right and sits at the left, away from its
  neighbours: names, times, "0", "/ 8 h", "R450", workout and food names, emails, dates. The order suffers too: the
  Water tile of the client's Home says "/ 8 000" where the Steps tile beside it says "8 000 /".
- **What, left-to-right locales.** A message that starts with an Arabic or Hebrew name turns round as a whole:
  `home-news`, `home-request-clash` (title), `calendar-to-mark-done`, `calendar-asked`, `notify-client-food-over`. In
  lists the Arabic name sits at the far edge: `messages`, `owed`, `home`.
- **Widths.** All three.
- **Fix.** Give a text that comes from a message the app's direction. A person's own words keep their own direction, but
  align to the page's start edge.

### A3. Empty text fields read left to right in a right-to-left language

- **Where.** `components/ui.tsx:494` (`TextField`) and `:572` (`SearchField`); fields of their own at
  `components/comments-sheet.tsx:452`, `components/food-sheet.tsx:202`, `app/(app)/chat/[id].tsx:618`. The client's own
  fields in `components/exercise-card.tsx` are C12.
- **What.** `dir="auto"` on an empty field means left to right: the placeholder sits at the left, its words in the wrong
  order. A typed number sits away from the start edge, so on the food sheet the amount touches its unit
  (`notify-food-edit`, `notify-food-add-too-little`: "g150"). `ar-XB`, all widths, every page with a field.
- **Fix.** Use the app's direction while a field is empty and for number fields.

### A4. A row's words are squeezed by its status or trailing text

- **Where.** `components/ui.tsx:978-1070`, `ListRow`: the status column takes its full width first.
- **What.** Words of 52 to 116 px over 4 to 7 lines. `en-XA`, 360; some at 390. Narrowest first:
  - "New" in Updates (88 px, 7 lines; 113 px at 390), coach `components/update-row.tsx:69-83`: `home-news`
  - "Made by machine" beside a language, `components/language-list.tsx` (52 to 69 px): coach `language`,
    `language-settings`, `start-invite-language`; client `language`, `language-invite`, `language-settings`
  - session rows, `components/session-row.tsx`: coach `calendar-client-done`, `client`, `client-sessions`,
    `records-client`, `records-client-archive`, `records-client-archive-failed`, `records-client-gone`,
    `records-client-left`, `records-client-money-failed`, `records-client-money-missing`, `records-client-pause`,
    `records-client-paused`, `records-client-row-missing`, `records-client-self-booking`,
    `records-client-self-booking-failed`, `records-client-unpause`; client `booking-book-booked`,
    `booking-book-nameless-requested`, `booking-book-requested`, `booking-plan`, `booking-plan-12-hour`,
    `booking-plan-past`, `workouts-sessions-past`
  - who booked, cancelled or marked it, client `components/session-sheet.tsx`: `booking-plan-cancel-ask`,
    `booking-plan-cancelled`, `booking-plan-done`, `booking-plan-missed`, `booking-plan-nameless`,
    `booking-plan-on-pack`, `booking-plan-online`, `booking-plan-repeat`, `booking-plan-too-late`
  - "Archived" beside a trainer, client `app/(app)/settings/index.tsx:112-122`, which cuts the trainer's name too:
    `settings.archived`
  - "Yours" in the library: `exercises`, `money-exercises`
  - the payment of a session: `calendar-session-cancelled`, `calendar-session-done`
  - "Owed in another currency": `records-client`, `records-client-archive`, `records-client-archive-failed`,
    `records-client-money-failed`, `records-client-pause`, `records-client-paused`, `records-client-self-booking`,
    `records-client-self-booking-failed`, `records-client-sessions-failed`, `records-client-unpause`
  - the end of a repeat, coach `components/session-form.tsx`: `calendar-book-until-weeks`
  - a workout in the client's history: `workouts-history`
- **Fix.** Move the status under the subtitle when the words would get less than half the row. `StatusPill` (`:1282`,
  style `:1954`) is one line in a fixed 24 px: give it a least height and two lines.

### A5. A status pill lies over the row's title

- **Where.** `components/ui.tsx:978-1070` with a long pill; the row is coach `components/client-overview.tsx:397-420`.
- **What.** "Health form" runs 4 px under "Check with a doctor" at 360, 38 px at 390. `en-XA`.
- **Found in.** `records-client`, `records-client-archive`, `records-client-archive-failed`,
  `records-client-archive-plain`, `records-client-bongani`, `records-client-pause`, `records-client-self-booking`,
  `records-client-self-booking-failed`, `records-client-sessions-failed`.
- **Fix.** Goes with A4. The row has `titleLines={0}` already, so it needs no change of its own.

### A6. The label of a one-line button leaves the button

- **Where.** `components/ui.tsx:347-357` and `buttonInner` at `:1639`: on the web `adjustsFontSizeToFit` does nothing,
  and the row has no `maxWidth`, so the text keeps its width. The button is client `components/today-card.tsx:125-133`
  (`water-quick-add`).
- **What.** "+250 ml" is 121 px wide in a button of 83 px (93 px at 390) and runs out on both sides. `en-XA`, 360 and
  390.
- **Found in.** Every Home with water: `announcements-home-arabic`, `announcements-home-older`,
  `announcements-home-zulu`, `blocks-link-switch`, `booking-home-cancelled`, `booking-home-cancelled-two`,
  `booking-home-invite`, `booking-home-invite-accept-failed`, `booking-home-invite-decline`, `call`, `chats-join-home`,
  `health-saved`, `health-saved-older`, `home`, `home-no-language-columns`, `notify-home`, `social-stories`,
  `start-home-afternoon`, `start-home-email-copied`, `start-home-evening`, `start-home-failed`, `start-home-invited`,
  `start-home-lerato`, `start-home-long-email`, `start-home-new`, `start-home-no-names`, `start-home-nothing-booked`,
  `start-home-pounds`, `start-home-request`, `start-home-request-answered`, `start-home-request-withdraw`,
  `start-home-sessions-failed`, `start-home-today-failed`, `start-home-trainer-account`, `start-home-trainer-books`,
  `start-home-waiting`, `start-home-waiting-two`, `start-home-workout-discard`, `start-home-workout-going`,
  `start-home-workout-old`, `start-home-workout-unsaved`.
- **Fix.** `maxWidth: '100%'` and `minWidth: 0` on `buttonInner`, and wrap to two lines where the text can't shrink.

### A7. The date in the message list takes three lines

- **Where.** `components/chat-list.tsx:154-161`, `styles.when`.
- **What.** "Yesterday" wraps to three lines beside a long name. `en-XA`, 360 and 390.
- **Found in.** Coach `messages`, `chat-list-reel`. The client's `chats` shows no "Yesterday" (its rows read 07:45 and
  Saturday), but the fix is in the shared `chat-list.tsx` and serves both apps.
- **Fix.** No wrap for the date; the name gives way.

### A8. A person without a name gets letters from a stand-in word

- **Where.** `components/avatar.tsx:10`, `initialsOf`, is right: it draws "V" for no name. The callers give it words
  such as "Your trainer" or "Someone". In identical files, with the line of the name and of the `Avatar`:
  - `components/comments-sheet.tsx:639, 656`
  - `components/reel-card.tsx:23, 38`
  - `components/reel-view.tsx:73, 141`
  - `components/stories-row.tsx:82`
  - `components/share-sheet.tsx:210-217, 222`
  - `components/chat-list.tsx:130, 145`
  - `app/(app)/chat/[id].tsx:90, 478, 543`
  - `app/(app)/call.tsx:165, 785`
- **Not here.** The coach's own callers are B11 and the client's are C11: they pass a stand-in themselves.
- **What.** The circle shows "[O", "[T" or "[M" in both pseudo-locales. A real language shows the first letters of its
  own stand-in, which is nobody's name. All widths.
- **Found in.** `booking-plan-nameless`, `start-home-no-names`, `booking-trainer-mine-nameless`, `chat-call-*-no-name`,
  `chat-call-over`, `home-requests-sheet`, `start-person-no-name`.
- **Fix.** Pass `null` to `Avatar` for a person with no name, so that the circle shows its plain "V", and keep the
  stand-in for the words beside it. The English changes too: "YT" becomes "V", and the spoken name of such a person's
  photo becomes "Profile photo", so both need `english-changes` entries.

### A9. Placeholders are cut

- **Where.** `components/barcode-scanner.tsx:306` (319 px in 252); `TextField` for all others, which are listed as B8
  and C2 with their own lines.
- **What.** A one-line field cuts its example with no ellipsis. `en-XA`, 360 and 390: `nutrition-scan`.
- **Fix.** Either shorter messages with a `max`, or a hint under the field. A field can't wrap a placeholder.

### A10. A person's name in the chat's header is cut

- **Where.** `app/(app)/chat/[id].tsx:481`, `numberOfLines={1}` for a name.
- **What.** "Thandi Mokoena" needs 134 px and has 100, "Sipho Ndlovu" 107 of 100. 360 and 390. `e2e/known.json` holds
  both.
- **Fix.** None needed: a person's name may end in "…". Page titles in the phone-style header are C13.

### A11. Caps on shared parts that hold a message to a line count

- **Where.** `components/ui.tsx:1153` (`PageHeader`'s title, two lines), `:1181` (its small line, one line), `:1351`
  (`StatStrip`'s label, two lines), `:1603` and `:1606` (compact `EmptyState`), `:1046` (`subtitleLines`),
  `components/sheet.tsx:94` (a sheet's title, two lines: 83 px high in 68 on `programs-workout-sets`).
- **What.** Pages work around them, so little is cut today: a copied program's name (`programs-program-copied`, 98 px
  high in 64; the "(copy)" is a message) and a sheet's title. What can go back to the shared part when the caps lift is
  B12 for the coach and C14 for the client.
- **Fix.** Two lines for the small line, three for a stat, none for an empty state and a page's title. Let
  `subtitleLines={0}` mean unlimited: ListRow raises it to at least 2 at large text (`:1046`), so 0 cannot mean that
  today.

### A12. The compact empty state leaves its words 116 px

- **Where.** `components/ui.tsx:1590-1620`, compact `EmptyState`, words beside the button.
- **Found in.** `booking-trainers-search-none`. `en-XA`, 360.
- **Fix.** As A1.

### A13. A reel's spinner comes back at each loop

- **Where.** `components/reel-view.tsx:79`: `setReady(status === 'readyToPlay')` turns false whenever the video buffers.
- **What.** Seen once as the only failure of the sweeps (`client social-comments ar-XB 390`; it passed when run again).
- **Fix.** Once ready, stay ready until the reel changes.

### A14. Sheets and small parts

- **Sheets rest at a fraction of a pixel**, so their hairlines blur: `components/sheet.tsx:86-88`, where `maxHeight` is
  0.86 or 0.92 of the window, and `:120-123`, which centres the sheet on a wide window. Seen on `social-comments-report`
  at 1280. Round the height to an even number of pixels.
- **`Notice` takes no `testID`**, `components/ui.tsx:807-821`, so pages wrap it in a `View` that has only the id. Add
  the prop; the wrappers are B13 and C15.
- **A story by a person with no name** shows "[Member o]" 2 px past its circle: `components/stories-row.tsx:84-85`,
  `chats-join-home`, `social-stories`, all widths. It ends in "…" at 72 px in any longer language.
- **A trailing icon joins the row's spoken name**, `components/ui.tsx:1055`.

### A15. "You" is cut on a person's own reel

- **Where.** `components/reel-view.tsx:142-144`, `numberOfLines={1}`. Its row (`:259`, `styles.author`) shares the width
  with the time (`:146`), and `styles.info` (`:253`) ends 76 px before the edge, for the buttons.
- **What.** 177 px in 164, `en-XA`, 360. The checker finds it and `e2e/known.json` holds it: coach `reel`, `reels`,
  `social-comments`, `social-comments-block`, `social-comments-counter`, `social-comments-counter-one`,
  `social-comments-delete`, `social-comments-failed`, `social-comments-options`, `social-comments-owner`,
  `social-comments-report`, `social-comments-reported`, `social-comments-unsent`, `social-menu-delete`,
  `social-reel-mine`; client `social-menu-delete`, `social-reel-mine`.
- **Fix.** Let the line take the row's width, or wrap.

## FX-b: coach files

All in `apps/coach/src/`. `en-XA` unless a line says otherwise.

### B1. A workout video's words break into single letters

- **Where.** `components/workout-video.tsx:122-160`: the play button's words share a row with two buttons.
- **What.** 34 px wide: "Single-arm landmine press with a pause at the bottom" takes 16 lines, "Workout video" 8, broken
  mid-word. 64 px and 8 lines at 390. In `ar-XB`, no longer than English, the name still takes 8 lines in 76 px. The
  worst single page.
- **Found in.** `programs-workout-videos`; behind the player in `social-video` and `social-video-failed`.
- **Fix.** Put the buttons on a row of their own under the name.

### B2. A row's button covers its subtitle

- **Where.** `components/row-action.tsx:26-90`. The gap kept for the button is measured before the label's real width,
  and the row's words lie under the placed button. Used by `components/needs-you-row.tsx:36`,
  `components/request-rows.tsx:79`, `app/(app)/owed.tsx:105`.
- **What.** "Owes R900, 2 sessions since 12 Oct" gets 113 px and 4 lines, and "Mark paid" lies on its end. A request's
  day and time get the same. 360 and 390.
- **Found in.** `home-day-failed`, `home-full`, `home-live-booked`, `home-live-cancelled`, `home-live-requested`,
  `home-live-training`, `home-money-failed`, `home-needs-you`, `home-request-approved`, `home-request-declined`,
  `home-requests`, `home-updates-clear-failed`, `money-owed`, `money-owed-refresh-failed`, `owed`.
- **Fix.** Put the button under the words when the row is narrow.

### B3. The page title "Requests" runs under the "Updates" button

- **Where.** `app/(app)/requests.tsx:157-168`, `headerRight`.
- **Found in.** `home-requests`, `home-requests-empty`, `home-requests-failed`, `requests`, and behind the sheets of
  `home-requests-sheet`, `start-person`, `start-person-withdrawn`, `start-person-no-name`,
  `start-person-no-name-decline`, `start-person-decline`. 5 px at 360.
- **Fix.** An icon button below 390, or a title that shrinks.

### B4. The calendar's week summary is cut

- **Where.** `app/(app)/(tabs)/calendar.tsx:242`, `numberOfLines={1}`.
- **What.** "3 sessions · 1 done" needs 256.9 px of 256.0 and ends in "…". With no-shows it is longer still.
- **Found in.** `calendar`, `calendar-12-hour`, `calendar-book-repeat-booked`, `calendar-day`, `calendar-new-year`,
  `calendar-phone-clock`, `calendar-region-week`, `calendar-tomorrow`, `calendar-wednesday`.
- **The same on Home:** the names of the sessions to mark, `app/(app)/(tabs)/index.tsx:624` (`home-to-mark`), 204.7 px
  in 204: `home-full`, `home-live-booked`, `home-live-cancelled`, `home-live-requested`, `home-live-training`,
  `home-money-failed`, `home-request-approved`, `home-request-declined`, `home-updates-clear-failed`.
- **Fix.** Two lines, or no cap.

### B5. Home's five shortcuts collide

- **Where.** `app/(app)/(tabs)/index.tsx:1055-1085` and `:1178-1200`: five columns of a fifth of the page each.
- **What.** "Session" and "Workout" touch their neighbours, and long words break in two. 360 and 390.
- **Found in.** `announcements-home-arabic`, `announcements-home-older`, `announcements-home-zulu`,
  `blocks-link-switch`, `home`, `home-day-failed`, `home-full`, `home-last-day`, `home-live-booked`, `home-live-call`,
  `home-live-cancelled`, `home-live-requested`, `home-live-training`, `home-money-failed`, `home-new-trainer`,
  `home-no-language-columns`, `home-request-approved`, `home-request-declined`, `home-updates-clear-failed`,
  `notify-home`, `settings.home-ghost`, `social-stories`.
- **Fix.** Let the row scroll sideways, or three and two.

### B6. A clash question's words get 103 px

- **Where.** `components/session-form.tsx:501`. Goes with A1; it stays FX-b's only if `Notice` is not changed.

### B7. Fields side by side stop lining up when one label wraps

- **Where.** `components/client-nutrition.tsx:240-253`, the plan's protein, carbs and fat fields, in `styles.row`
  (`:649`). "Protein (g)" and "Carbs (g)" take two lines and "Fat (g)" one, so its box sits 18 px higher.
- **Found in.** `records-client-leave-plan`, `records-nutrition-edit`, `records-nutrition-grams`,
  `records-nutrition-kcal`, `records-nutrition-meal-empty`, `records-nutrition-new`, `records-nutrition-nothing`,
  `records-nutrition-over`, `records-nutrition-remove`, `records-nutrition-save-failed`. 360.
- **Fix.** `alignItems: 'flex-end'` on `styles.row`, so the boxes share a line.

### B8. Placeholders are cut

| File and line | Needs, has at 360 (px) | Found in |
|---|---|---|
| `app/(setup)/index.tsx:69` | 460, 252 | `settings.no-price`, `setup`, `start-setup`, `start-setup-empty`, `start-setup-two-steps` |
| `components/client-form.tsx:188` | 426, 252 | `client-new`, `start-client-new`, `start-client-new-archived`, `start-client-new-errors`, `start-client-new-no-plan`, `start-client-new-phone`, `start-client-new-refused`, `start-client-new-same` |
| `app/(app)/programs/[id].tsx:710` | 583, 250 | `programs-program-slot`, `programs-program-slot-after`, `programs-program-slot-end` |
| `app/(app)/programs/new.tsx:48` | 367, 252 | `program-new`, `programs-new-unnamed`, `programs-new-weeks` |
| `app/(app)/workouts/new.tsx:59` | 359, 252 | `programs-workout-new-program`, `programs-workout-new-unnamed`, `workout-new` |
| `components/days-form.tsx:119` | 416, 250 | `programs-plan-workout-days`, `programs-workout-give-days` |
| `components/session-form.tsx:648` | 342, 252 | `calendar-book-blocked` |
| `components/session-form.tsx:750` | 305, 262 | `calendar-book-12-hour`, `calendar-book-clash`, `calendar-book-client`, `calendar-book-repeat`, `calendar-book-repeat-anyway`, `calendar-book-repeat-clashes`, `calendar-book-repeat-from`, `calendar-book-repeat-unchecked`, `calendar-book-repeat-zone`, `calendar-book-until`, `calendar-book-until-day`, `calendar-book-until-weeks` |
| `components/session-form.tsx:803` | 302, 252 | `calendar-book-12-hour`, `calendar-book-blocked`, `calendar-book-clash`, `calendar-book-client`, `calendar-book-errors`, `calendar-book-own-price`, `calendar-book-pack`, `calendar-book-picker`, `calendar-book-picker-none`, `calendar-book-picker-search`, `calendar-book-repeat`, `calendar-book-repeat-anyway`, `calendar-book-repeat-clashes`, `calendar-book-repeat-unchecked`, `calendar-book-repeat-zone`, `calendar-book-until`, `calendar-book-until-day`, `calendar-book-until-weeks`, `session-new` |
| `components/profile-editor.tsx:246` | 320, 252 | `settings.profile-empty` |
| `app/(app)/exercises/new.tsx:172` | 309, 252 | `exercise-new`, `money-exercise-no-name` |
| `components/client-nutrition.tsx:276` | 298, 164 | `records-nutrition-meal-empty` |
| `app/(app)/nutrition/check.tsx:69` | 291, 106 | `nutrition-check` |
| `components/invite-sheet.tsx:324` | 290, 250 | `start-invite-no-phone` |
| `app/new-password.tsx:47` | 277, 240 | `new-password`, `start-new-password` |
| `app/(auth)/sign-up.tsx:282` | 277, 240 | `legal-signup-accepted`, `legal-signup-read-again`, `start-sign-up-empty`, `start-sign-up-form` |
| `app/(auth)/sign-up.tsx:247` | 263, 252 | `legal-signup-accepted`, `legal-signup-read-again`, `start-sign-up-empty`, `start-sign-up-form` |
| `components/client-nutrition.tsx:237` | 234, 212 | `records-nutrition-new`, `records-nutrition-nothing` |

At 390 a field has 30 px more, so all but the last are cut there too, or nearly. At 1280 `programs/[id].tsx:710` (583 px
in 450) and `(setup)/index.tsx:69` (460 in 372) still are. In `ar-XB`, which is no longer than English, those two and
`client-form.tsx:188` are cut at 360 (337, 258 and 259 px), so the English is cut today.

### B9. A phone number breaks across lines in the health form

- **Where.** `app/(app)/clients/[id]/health.tsx:236-241`, the title of the emergency contact's row (message
  `coach.records.healthForm.contact`).
- **What.** The number wraps at its spaces and its parts swap sides. `ar-XB`, 360: `records-health-clear`.
- **Fix.** No-break spaces, or a line of its own.

### B10. Withdrawn: no letter leaves its box

An earlier version listed spills of 2 to 4 px at `components/client-habits.tsx:182`,
`components/client-training-log.tsx:332`, `components/to-mark-sheet.tsx:165` and `app/(auth)/index.tsx:48`. Measured
letter by letter, only the space where the line wraps hangs past the edge, which nobody sees. Nothing to change.

### B11. A person without a name gets letters from a stand-in word

- **Where.** The coach's own callers of `Avatar`, with the line of the name and of the `Avatar`. The rest is A8.
  - `components/request-rows.tsx:123, 136` ("Someone")
  - `components/person-sheet.tsx:81, 204` ("Someone")
  - `app/(app)/requests.tsx:258, 270` ("Someone")
  - `components/session-form.tsx:303, 606` ("Current client")
  - `app/(app)/stories/[author].tsx:218, 282` (the header's words for no name)
  - `app/(app)/settings/index.tsx:42, 88` ("Your profile")
  - `app/(app)/earnings.tsx:95, 501` (the words for a session with no client and no title)
- **Fix.** As A8: `null` to `Avatar`, the stand-in for the words only.

### B12. Goes back to the shared part once A11 lifts its caps

- `app/(app)/(tabs)/index.tsx:1088-1116`, `RoomyEmpty`, used at `:719` and `:841`: `EmptyState compact`.
- `app/(app)/exercises/index.tsx:203-228`, a row drawn in place of `EmptyState compact`.
- `app/(app)/templates/[slug].tsx:278-290`, `PageHeader`'s small line and title drawn by the page.
- `i18n/en/coach/home.json:209, 215, 226, 243` (`stats.activeClients`, `stats.thisWeek`, `stats.earned`,
  `stats.workouts`): `max` 18, once a stat may take three lines.
- C2's second lines of the account, needs-you, person, request and answered-request rows, drawn as a `Text` with no
  limit (`components/needs-you-row.tsx:40, 71`, `components/request-rows.tsx`, for example): back to `subtitle` once
  `subtitleLines={0}` means unlimited (TRAINS.md, Train 2 follow-ups).
- The rows that cap their second line at four (`subtitleLines={4}`, C7's and later ones):
  `app/(app)/settings/help.tsx:26, 35, 44, 53`, `settings/index.tsx:160`, `settings/privacy.tsx:51`,
  `settings/booking.tsx:313`, `clients/[id]/money.tsx:332`, `owed.tsx:110`, `components/push-ask.tsx:78`,
  `components/profile-editor.tsx:339`, `components/sell-pack-sheet.tsx:311`, `components/owner/reports.tsx:492`.

### B13. Wrappers that only give a notice its test id

- **Where.** `app/connecting.tsx:41`, `app/update-pending.tsx:39`, `app/(auth)/sign-in.tsx:126`,
  `app/(app)/earnings.tsx:419`, `app/(app)/workouts/[id].tsx:359`, `components/client-overview.tsx:309, 322, 477`,
  `components/client-plan.tsx:306`, `components/settings-parts.tsx:127`.
- **Fix.** Once `Notice` takes a `testID` (A14), give it the id and drop the `View`. Nothing to see changes.

### B14. Goes with A1 and A4

The coach's rows and notices that A1, A4 and A5 list need no change of their own once the shared part is fixed. Look at
`home-news`, `start-clients-archived`, `records-client-gone` and `money-earnings-fill` again after it.

## FX-c: client files

All in `apps/client/src/`. `en-XA` unless a line says otherwise.

### C1. "+250 ml" turns round in a right-to-left language

- **Where.** `components/today-card.tsx:126`, message `client.home.today.water.add` ("+{amount} {unit}").
- **What.** It shows "250+". `ar-XB`, all widths, every Home with water.
- **Fix.** One signed argument, as `client.progress.habits.waterChange` has.

### C2. Placeholders are cut

| File and line | Needs, has at 360 (px) | Found in |
|---|---|---|
| `app/(app)/nutrition/search.tsx:179` | 373, 270 | `food-search`, `food-search-add`, `food-search-recent-empty`, `food-search-recent-failed`, `notify-food-add`, `notify-food-add-failed`, `notify-food-add-serving`, `notify-food-add-too-little`, `notify-food-recent`, `nutrition-search` |
| `app/(app)/nutrition/custom.tsx:188` | 364, 252 | `food-custom-barcode`, `food-custom-kj`, `food-custom-no-name`, `food-scan-unknown`, `food-scan-unnamed`, `nutrition-custom` |
| `app/(app)/nutrition/custom.tsx:197` | 334, 252 | `food-custom-bad-barcode`, `food-custom-bad-macros`, `food-custom-bad-serving`, `food-custom-barcode`, `food-custom-kj`, `food-custom-no-energy`, `food-custom-no-name`, `food-custom-save-failed`, `food-custom-saved`, `food-custom-too-much`, `food-custom-way-too-much`, `food-scan-unknown`, `nutrition-custom` |
| `app/(app)/nutrition/custom.tsx:213` | 413, 252 | `food-custom-bad-macros`, `food-custom-bad-serving`, `food-custom-kj`, `food-custom-no-energy`, `food-custom-no-name`, `food-custom-save-failed`, `food-custom-saved`, `food-custom-too-much`, `food-custom-way-too-much`, `nutrition-custom` |
| `app/(app)/nutrition/custom.tsx:248, 334` | 224, 112 | `food-custom-bad-barcode`, `food-custom-barcode`, `food-custom-no-calories`, `food-custom-no-energy`, `food-custom-no-name`, `food-scan-no-calories`, `food-scan-unknown`, `food-scan-unnamed`, `nutrition-custom` |
| `app/(app)/trainers/index.tsx:255` | 313, 166 | `booking-trainers`, `booking-trainers-experience`, `booking-trainers-failed`, `booking-trainers-in-town`, `booking-trainers-nearest`, `booking-trainers-nearest-denied`, `booking-trainers-nearest-failed`, `booking-trainers-nearest-miles`, `booking-trainers-not-taking`, `booking-trainers-sort`, `booking-trainers-specialty`, `booking-trainers-towns`, `trainers` |
| `app/new-password.tsx:45` | 277, 240 | `new-password` |
| `app/(auth)/sign-up.tsx:240` | 277, 240 | `legal-signup-accepted`, `legal-signup-read-again`, `start-sign-up-empty`, `start-sign-up-form`, `start-sign-up-invite` |
| `app/(auth)/sign-up.tsx:213` | 263, 252 | `legal-signup-accepted`, `legal-signup-read-again`, `start-sign-up-empty`, `start-sign-up-form`, `start-sign-up-invite` |

All are cut at 390 too. In `ar-XB`, which is no longer than English, `custom.tsx:248` (127 in 112) and
`trainers/index.tsx:255` (173 in 166) are cut as well, so the English is too, or nearly.

### C3. A trainer's circle cuts the specialty

- **Where.** `components/trainer-circle.tsx:73`, `numberOfLines={1}` in 88 px.
- **What.** "Strength" ends in "…", as does a business name ("Lindiwe Active", 89.4 px in 88). 360, 390 and 1280.
- **Found in.** `announcements-home-arabic`, `announcements-home-older`, `announcements-home-zulu`,
  `booking-home-invite`, `booking-home-invite-accept-failed`, `booking-home-invite-decline`, `start-home-email-copied`,
  `start-home-invited`, `start-home-long-email`, `start-home-new`, `start-home-request`, `start-home-request-answered`,
  `start-home-request-withdraw`, `start-home-trainer-account`.
- **Fix.** Two lines, as the name above it has.

### C4. The "Set" column is 34 px wide

- **Where.** `components/exercise-card.tsx:231`, `styles.setColumn`.
- **What.** The heading wraps in the middle of the word, so the headings no longer share a line. 360 and 390, live
  workouts. A trainer's "30 s each side" as the reps' placeholder is cut too (119 px in 54), which is a trainer's own
  text: `workouts-live`, `workouts-live-discard`, `workouts-live-finish`, `workouts-live-finish-none`,
  `workouts-live-finish-one`, `workouts-live-info`, `workouts-live-last-time`, `workouts-live-locked`,
  `workouts-live-phone-copy`, `workouts-live-rest`, `workouts-live-rest-over`.
- **Fix.** Let the headings shrink to fit, or `minWidth` in place of a width.

### C5. "Today" pushes its row out of line

- **Where.** `app/(app)/(tabs)/plan.tsx:670-675`: `minWidth` 44 for the day column.
- **What.** The column grows for "Today" alone, so that day's workout starts further in than the others: 68 px against
  44. 360 and 390.
- **Found in.** Every state with the week's rows: `plan`, `workouts-plan`, `workouts-plan-partial`,
  `workouts-plan-rest-day`, `workouts-plan-tuesday`.
- **Fix.** Measure the widest day, or put the same width on all rows.

### C6. The protein, carbs and fat fields stop lining up

- **Where.** `app/(app)/nutrition/custom.tsx:270-316`, three fields in `styles.macroRow` (`:391`). "Protein (g)" takes
  two lines and the others one.
- **Found in.** Every state with the form: `food-custom-bad-barcode`, `food-custom-bad-macros`,
  `food-custom-bad-serving`, `food-custom-barcode`, `food-custom-kj`, `food-custom-no-calories`,
  `food-custom-no-energy`, `food-custom-no-name`, `food-custom-save-failed`, `food-custom-too-much`,
  `food-custom-way-too-much`, `food-scan-no-calories`, `food-scan-unknown`, `food-scan-unnamed`, `nutrition-custom`. 360
  and 390.
- **Fix.** As B7.

### C7. Withdrawn: no letter leaves its box

As B10: the photo captions at `app/(app)/progress/index.tsx:667` and "Workout video" at `components/plan-video.tsx:65`
have only the space at the wrap past the edge. Nothing to change.

### C8. Notices on Home and the welcome page

- **Where.** `components/answer-notice.tsx:157`, `components/cancelled-notice.tsx:78`, `app/(auth)/index.tsx:153`,
  `app/(app)/(tabs)/index.tsx:661`. Goes with A1; no change of its own once `Notice` is fixed.

### C9. "Not taking new clients" is cut at both ends

- **Where.** `app/(app)/trainers/index.tsx:441-447`: the pill is wider than its card and the card cuts it.
- **What.** 186 px in 154 on a card of half the page. `en-XA`, 360: `booking-trainers-not-taking`.
- **Fix.** `maxWidth: '100%'` around the pill, once A4 lets its label wrap.

### C10. A free time in a trainer's week gets 61 px

- **Where.** `components/trainer-week.tsx:407-430`: the words share the row with "Book".
- **What.** "Free" takes 4 lines and "Until 07:00" 4 more. `en-XA`, 360: `booking-trainer-mine-week-day`,
  `booking-trainer-mine-week-next`.
- **Fix.** Put "Book" under the words, or give it its own line when the row is narrow.

### C11. A person without a name gets letters from a stand-in word

- **Where.** The client's own callers of `Avatar`, with the line of the name and of the `Avatar`. The rest is A8. The
  words are "Your trainer" or "Trainer" but for the last.
  - `components/session-sheet.tsx:97, 152`
  - `components/invite-card.tsx:47, 69`
  - `components/trainer-circle.tsx:38, 69`
  - `app/(app)/(tabs)/index.tsx:934` and `:1024, 1068`
  - `app/(app)/book.tsx:306, 391`
  - `app/(app)/progress/check-in.tsx:328`
  - `app/(app)/settings/index.tsx:111, 121`
  - `app/(app)/settings/trainer/[id].tsx:87, 120`
  - `app/(app)/trainers/index.tsx:395, 426`
  - `app/(app)/trainers/[id].tsx:242, 297`
  - `app/(app)/workouts/[id].tsx:230`
  - `app/(app)/stories/[author].tsx:222, 294` (the header's words for no name)
- **Fix.** As A8. `trainerName` (`lib/sessions.ts:83`), `displayName` and `trainerTitle` (`lib/trainers.ts:198, 249`)
  and `trainerLabel` (`lib/plan.ts:156`) fall back to the stand-in: keep them for the words, and give `Avatar` the name
  or the business name, or `null`.

### C12. The set fields of a live workout read left to right in a right-to-left language

- **Where.** `components/exercise-card.tsx:312, 326, 423, 432`: `TextInput`s of the client's own.
- **What.** As A3. `ar-XB`, all widths.
- **Fix.** As A3.

### C13. A page title in the phone-style header is cut

- **Where.** `app/(app)/_layout.tsx:89`, `settings/privacy`, message `client.home.frame.title.privacy`; the size is
  `headerTitleStyle` at `:60`.
- **What.** "Privacy and blocked people" needs 329 px and has 292 (322 at 390). `en-XA`: `settings-privacy`,
  `settings.privacy-blocked`, `settings.privacy-blocked-failed`, `settings.privacy-no-trainer`,
  `settings.privacy-unblock-failed`, `settings.privacy-unblocked`, `settings.privacy-unblocked-nameless`.
- **Not in the coach's copy.** It has shorter titles; the longest, "Messages from Voltrix", needs 274 px of 292.
- **Fix.** A smaller size for long titles, or a shorter title with a `max` (DESIGN 14).

### C14. Goes back to the shared part once A11 lifts its caps

- `app/(app)/(tabs)/index.tsx:771-799`, a row drawn in place of `EmptyState compact`.

### C15. Wrappers that only give a notice its test id

- **Where.** `app/(auth)/sign-in.tsx:134`, `app/(app)/book.tsx:425`, `app/(app)/health.tsx:266`,
  `app/(app)/progress/check-in.tsx:142`, `app/(app)/settings/calendar.tsx:24`, `components/answer-notice.tsx:156`,
  `components/cancelled-notice.tsx:77`, `components/link-invite.tsx:47`, `components/settings-parts.tsx:107`.
- **Fix.** As B13.

## What the layout check found, and `e2e/known.json` already holds

The sweeps reported 116 matches of entries in `e2e/known.json` and no other failure that lasted. The list is unchanged.

| App | Text | States | Locale and width | What to do |
|---|---|---|---|---|
| client | "Thandi Mokoena" | `chat`, `chat-calls`, `chat-empty`, `chat-typing`, `notify-push-ask`, `settings.archived`, `social-person-menu`, `social-person-not-ready`, `social-person-owner`, `social-person-report`, `social-person-thanks`, `social-reel-card` | `en-XA`, `ar-XB`; 360, 390 | A person's name in the chat's header: may stay (A10) |
| client | "Yes, by the boathouse. Bring water." | `chats` | `en-XA`, `ar-XB`; 360 | A message preview: stays |
| client | "[Privacy and blocked people one two th]" | `settings-privacy`, `settings.privacy-blocked`, `settings.privacy-blocked-failed`, `settings.privacy-no-trainer`, `settings.privacy-unblock-failed`, `settings.privacy-unblocked`, `settings.privacy-unblocked-nameless` | `en-XA`; 360, 390 | C13 |
| client | "[You one two three four ]" | `social-menu-delete`, `social-reel-mine` | `en-XA`; 360 | A15 |
| coach | "Yes, by the boathouse. Bring water." | `messages` | `en-XA`, `ar-XB`; 360, 390 | A message preview: stays |
| coach | "Can we move Thursday to 6?" | `chat-list`, `chat-list-reel`, `messages` | `en-XA`, `ar-XB`; 360 | A message preview: stays |
| coach | "Home Strength", order marks | `programs-program-copied` | `ar-XB`; 360, 390, 1280 | The name was saved in the pseudo-locale's marks: not a defect |
| coach | "Single-arm landmine press with a pause a" | `programs-workout-row-menu`, `programs-workout-sets` | `en-XA`, `ar-XB`; 360 | A11 |
| coach | "Sipho Ndlovu" | `chat`, `notify-push-ask`, `social-person-menu`, `social-person-not-ready`, `social-person-owner`, `social-person-report`, `social-person-thanks`, `social-reel-card` | `en-XA`, `ar-XB`; 360 | A person's name in the chat's header: may stay (A10) |
| coach | warning: expo-audio, volume | `call` | `en-XA`, `ar-XB`; 390 | The browser's own warning: stays |
| coach | "[You one two three four ]" | `reel`, `reels`, `social-comments`, `social-comments-block`, `social-comments-counter`, `social-comments-counter-one`, `social-comments-delete`, `social-comments-failed`, `social-comments-options`, `social-comments-owner`, `social-comments-report`, `social-comments-reported`, `social-comments-unsent`, `social-menu-delete`, `social-reel-mine` | `en-XA`; 360 | A15 |
| coach | "[Home Strength (copy) one two three f]" | `programs-program-copied` | `en-XA`; 360 | A11 |

Two entries can't match a pseudo-locale, because they hold English texts of the catalogue: "Photo and specialties for
your clients" and "Strong in 4 weeks · Week 2 of 4". The English sweep after the FX packages will tell whether they
still hold.

## Looked at, and not defects

- **English by design:** the legal texts, the Community Rules, the health questions, the Owner centre and the languages'
  own names. The pseudo-locales leave dates and units in their real form, and names and people's words stay as typed.
- **Artefacts of the pseudo-locale:** "[ one two three four]" under a program with no facts (a real language leaves the
  line out), and plural tags such as "[few]" in `ar-XB`.
- **A short message (toast) over text.** It goes after a few seconds.
- **The preview of a last chat message** ends in "…" on purpose.
