# Formats inventory: dates, times, numbers, money, units, phones and time zones

Inventory of every place in the two apps, their shared libraries and the server that writes or reads a date, time,
duration, relative time, number, amount of money, weight, length, water, energy, distance, phone number or time zone,
or that assumes a region (South Africa, rand, +27, weeks from Monday, the 24-hour clock). For Release C
(docs/worldwide/DECISIONS.md: "Region formats ... from CLDR data shipped with the app, not from Hermes's Intl";
"Phone numbers with libphonenumber-js"). Source: branch `worldwide`, commit a372cae. Written 2 December 2026.
The texts themselves are listed in `docs/worldwide/inventory/client-texts.md` and
`docs/worldwide/inventory/coach-texts.md` (server texts: `docs/worldwide/inventory/server-texts.md`); this file
lists only where a format is made or read.

## How this was made

- Every `.ts` and `.tsx` file under `apps/coach/src` (294 files) and `apps/client/src` (252 files) was scanned by a
  script for: `Date` methods (`getHours`, `getDay`, `getDate`, `toISOString`, `toDateString` ...), `Intl`,
  `toLocale*`, `localeCompare`, `padStart`, `Number(`, `parseInt`, `parseFloat`, digit regular expressions, the
  no-break space (` `), unit words (kg, lb, cm, in, ml, oz, L, kcal, kJ, km, min, h, s), currency codes and
  symbols, `ZA`, `ZAR`, `27`, `Africa/Johannesburg`, `South Africa`, weekday and month names, and keyboard types
  (`phone-pad`, `decimal-pad`, `number-pad`). Every hit was read by hand in its file.
- A second script listed every call of every formatting helper (a call is `name(` not preceded by a letter, digit
  or `.`; imports, comments and the definition line are skipped). The full lists are in the appendix.
- 133 files are byte-identical in the two apps (checked with `cmp`). They are listed once, as "both", and their line
  numbers are the same in both apps. 57 files share a path but differ; 62 are client only; the rest are coach only.
- Paths in tables are relative to `apps/coach/src` or `apps/client/src`; the App column says which ("coach",
  "client" or "both"). Paths outside the apps are given from the repository root.
- Server side: all 40 files in `supabase/migrations` and the six edge functions in `supabase/functions`
  (`calendar-feed`, `clean-expired-stories`, `owner-actions`, `send-email`, `send-push`, `turn-credentials`) were
  searched for `to_char`, `at time zone`, `isodow`, column defaults and sentences with numbers or dates.
- `site/`, `scripts/legal/` and `store/` were searched the same way.
- Hermes facts were read from `apps/coach/node_modules` (React Native 0.86.3). There is no Hermes runtime in this
  sandbox, only the compiler, so nothing was run on Hermes. Section 7 keeps what is read from files apart from what
  I know but did not check, and lists what only a real phone can answer.
- "NBSP" is the no-break space U+00A0. "En dash" is U+2013. "Minus" is U+2212.

## Summary

1. **No date, time, number, amount or unit on screen goes through `Intl` or `toLocale*`.** All of them are built
   by hand in English, "the South African way" (`lib/format.ts:1-3`, `lib/food.ts:190`): 24-hour times
   (`lib/format.ts:25`), the day before the month with English names (`lib/format.ts:5-19`), weeks from Monday,
   thousands grouped with NBSP (`lib/units.ts:13`, `lib/food.ts:192`, `lib/money.ts:39`), `.` as the decimal mark
   (`lib/units.ts:41`, `lib/money.ts:59`).
2. **`Intl` appears in four places, all for time-zone arithmetic, none for display:** the phone's zone
   (`lib/zones.ts:31`, both apps), a zone's wall clock through `new Intl.DateTimeFormat('en-GB', { timeZone, ...,
   hourCycle: 'h23' }).formatToParts()` (`lib/zones.ts:41-49`, both; client `lib/trainer-week.ts:142-150`), and the
   list of zones through `Intl.supportedValuesOf('timeZone')` (`lib/zones.ts:93`, both). `localeCompare` sorts
   names in 5 places and ISO strings in 2 (section 7.1).
3. **English month and weekday names are written out in 12 separate lists in the apps** and 2 more in `site/` and
   `scripts/legal/` (section 2). The server adds English names of its own through Postgres `to_char` patterns
   `Dy`, `Mon`, `FMDay` and `FMMonth` (section 8).
4. **75 helpers are called from 685 lines** (appendix; files identical in both apps counted once, calls inside
   helper files included). The most used: `dayMonth` 76 (two different functions share the name),
   `formatNumber` 65 (two functions), `shortDate` 46, `formatMoney` 38, `dayMonthShort` 36, `time24` 31,
   `longDate` 25, `zonedParts` 20, `formatKcal` 19.
5. **Money is coach only** ("Clients never see prices", `lib/money.ts:1-3`). 12 currencies with English names and
   fixed symbols, rand first (`lib/money.ts:8-21`); every currency has two minor digits (`lib/money.ts:55-60`); the
   symbol always goes before the amount (`lib/money.ts:63-66`). `profile.currency ?? 'ZAR'` appears in 16 places
   (section 3.1). `parseMoney` reads both `.` and `,` with its own rules (`lib/money.ts:91-113`).
6. **Units:** weight kg or lb and length cm or in, chosen in Settings, kg and cm by default (`lib/settings.tsx:24-38`).
   Water follows the weight unit: ml for kg, US fluid ounces for lb (`lib/units.ts:85-108`). Energy is shown only
   in kcal; kJ is only an input choice, divided by 4.184 (`app/(app)/nutrition/custom.tsx:21-23,116`, client;
   `lib/food.ts:311-317`). Distance is km only (`lib/trainers.ts:61-63`, client). Typed numbers accept one `,` as
   the decimal mark and no grouping (`lib/units.ts:21-26`).
7. **Phones:** no phone library. `waNumber` (`lib/whatsapp.ts:53-79`, coach) and `isPhoneNumber`
   (`lib/trainers.ts:296-316`, client) read a leading `0` as a trunk prefix and add a default country code: the
   trainer's country (coach, `profile.country ?? 'ZA'` in 5 places) or always 27 (client). National lengths are
   checked for +27, +1 and +61 only. The server's `private.norm_phone` reads national numbers as South African
   (`supabase/migrations/20261015090000_owner_centre.sql:142-174`). Numbers are shown as typed.
8. **Time zones:** `HOME_ZONE = 'Africa/Johannesburg'` (`lib/zones.ts:6`) is the fallback in 15 places in the coach
   app; `profiles.time_zone` defaults to it (`supabase/migrations/20261011120000_round3.sql:44`); push texts fall
   back to it (`supabase/migrations/20261012090000_round4_notifications.sql:215,230,243,477`). The time-zone
   picker shows 12 zones, southern Africa first, until a search; a search covers every zone only when
   `Intl.supportedValuesOf` exists (`lib/zones.ts:10-23,91-100`, `components/time-zone-sheet.tsx:26`). Zone names on
   screen are the English city part of the IANA id (`lib/zones.ts:85-88`).
9. **Weeks start on Monday** in the apps (section 3.3) and in database checks (`extract(isodow ...) = 1`,
   section 8.4). Pickers and charts lay days out Monday to Sunday.
10. **Clock times are 24-hour everywhere**, including the start-time and quiet-hour lists (`lib/sessions.ts:75-78`,
    `lib/push-rules.ts:131-134`), the booking-hours parser (`lib/hours.ts:9-10`) and server texts (`HH24:MI`).
    Hour boundaries are fixed for the greeting (`app/(app)/(tabs)/index.tsx:88-93`, coach), meals (`lib/food.ts:45-51`) and
    booking parts of the day (`lib/book-times.ts:21-31`, client).
11. **Formatted text is taken apart or compared after it is made in 8 places** (section 3.7): for example
    `monthYear(...).split(' ')[0]` to get a month name (`app/(app)/earnings.tsx:226`, coach) and
    `label === 'Today'` (`lib/chat.ts:276`, both).
12. **Server texts are English and built in SQL**: push titles and messages with `to_char(l, 'Dy FMDD Mon')` and
    `'HH24:MI'` (`round4_notifications.sql:205-231,611-715`), owner notices with `'FMDD FMMonth YYYY'`
    (`owner_centre.sql:2973,3195`), booking times as `'HH24:MI'` text (`round3.sql:1709`, shown as is at client
    `app/(app)/book.tsx:555`). The calendar feed writes UTC times with English event names
    (`supabase/functions/calendar-feed/feed.ts:143-172`, `round3.sql:3062-3127`). No SQL turns money into text.
13. **Engine:** React Native 0.86.3 turns Hermes V1 on by default for Android
    (`@react-native/gradle-plugin/.../ProjectUtils.kt:32`) and iOS (`react-native/scripts/react_native_pods.rb:99-101`);
    neither app overrides it. Neither app depends on `expo-localization`, an `Intl` polyfill, a date library or a
    phone library. Android `minSdk` is 24 (`react-native/gradle/libs.versions.toml:3`). Whether the four `Intl`
    calls above work on Hermes V1 on a phone has not been checked (section 7.4).
14. **South Africa is written into content as well as formats:** public holidays and the Public Holidays Act
    (`lib/owner-rules.ts:283-332`, both), emergency numbers chosen by the phone's zone
    (`components/report-sheet.tsx:99-101,164,178`, both), food search that ranks South African products first
    (`lib/food.ts:401-457`, both), and the legal texts (`components/legal/legal-content.ts:80,100,1024,1311,1381`).

## 1. Shared helpers (where formats are made)

Examples are the helper's own comment or its output for the given input. All helpers below are English only.

### 1.1 Dates and times

| App | Helper | Defined at | Output | Assumes |
|---|---|---|---|---|
| both | `WEEKDAYS`, `MONTHS` | `lib/format.ts:5-19` | 'Sunday'..'Saturday', 'January'..'December' | English; list indexed by `Date.getDay()` (Sunday 0) |
| both | `NB` | `lib/format.ts:22` | NBSP between day and month, and before the year | |
| both | `time24(d)` | `lib/format.ts:25-27` | '07:05', '18:00' | 24-hour; phone's own zone (`getHours`) |
| both | `timeRange(a, b)` | `lib/format.ts:30-32` | '18:00–19:00' | en dash, no spaces |
| both | `longDate(d, now)` | `lib/format.ts:35-38` | 'Friday 9 October', '... 9 October 2027' | weekday, day, month order; year only when not this year |
| both | `shortDate(d, now)` | `lib/format.ts:41-44` | 'Fri 9 Oct' | short forms are the first 3 letters (`slice(0, 3)`) |
| both | `dayMonth(d)` | `lib/format.ts:47-49` | '18 October' | day before month |
| both | `monthYear(d)` | `lib/format.ts:52-54` | 'October 2026' | regular space, not NBSP |
| both | `dayMonthShort(d)` | `lib/format.ts:57-59` | '18 Oct' | |
| both | `weekdayShort(d)` | `lib/format.ts:62-64` | 'Mon' | `slice(0, 3)` |
| both | `weekdayLong(d)` | `lib/format.ts:67-69` | 'Monday' | |
| both | `minutesSeconds(s)` | `lib/format.ts:98-101` | '0:42', '10:00' | |
| both (differ) | `dayMonth(day)` | `lib/days.ts:9-11` | '9 Oct' from 'YYYY-MM-DD' | same name as `format.dayMonth`, different output |
| both (differ) | `weekdayDayMonth(day)` | `lib/days.ts:14-17` | 'Thu 9 Oct' | |
| coach | `weekdayOf(day)` | `lib/days.ts:20-22` | 'Thu' | |
| client | `weekdayOf(day)` | `lib/plan-dates.ts:34` | ISO weekday number | same name, different meaning |
| client | `relativeDay(day)` | `lib/days.ts:20-24` | 'Today', 'Yesterday', 'Mon 6 Oct' | |
| client | `weekdayLetter(day)` | `lib/days.ts:27-29` | 'M', 'T' | first letter of the English short name |
| client | `clockTime(iso)` | `lib/days.ts:32-34` | '17:05' | |
| coach | `formatTime`, `formatDay` | `lib/sessions.ts:136,141-145` | `time24`; 'Today', 'Tomorrow', else `longDate` | |
| client | `formatTime`, `formatDay` | `lib/sessions.ts:104,109` | the same | |
| coach | `startOfWeek` | `lib/sessions.ts:104-108` | Monday 00:00 on the phone's clock | Monday weeks |
| coach | `START_TIMES` | `lib/sessions.ts:75-78` | '04:00' to '23:00' every 15 minutes | 24-hour; working day 04:00-23:00 |
| coach | `namesOf` | `lib/sessions.ts:85-90` | 'Anna and Ben' | English list joining |
| both | `dayLabel(iso)` | `lib/chat.ts:262-271` | 'Today', 'Yesterday', weekday within 6 days, else `shortDate` | |
| both | `shortWhen(iso)` | `lib/chat.ts:274-279` | time today, day name, or '18 Oct' | reads its own English output (3.7) |
| both | `timeOf(iso)` | `lib/chat.ts:253-255` | `time24` | |
| both (differ) | `timeAgo` | coach `lib/posts.ts:69-75`, client `lib/posts.ts:68-74` | '5m', '3h', '2d' | English one-letter units |
| coach | `MONTHS`, `shortDay` | `lib/needs-you.ts:47,70-74` | '3 Oct' | own month list |
| coach | `closedCheckInWeek` | `lib/needs-you.ts:97-103` | check-in week Friday to Sunday | Monday weeks |
| both | `MONTHS`, `shortDay` | `lib/owner-rules.ts:410-411` | '3 Oct' | own month list |
| both | `versionDate` | `lib/terms.tsx:81-105` | '11 October 2026 (b)' | own month list |
| client | `WEEKDAYS`, `MONTHS`, `dayWords` | `lib/book-times.ts:5-15` | 'Tue 13 Oct' | own lists; regular spaces; UTC |
| client | `dayParts` | `lib/book-times.ts:21-31` | 'Morning' before 12:00, 'Afternoon' before 17:00, else 'Evening' | fixed hour boundaries |
| client | `WEEKDAYS`, `MONTHS` | `lib/trainer-week.ts:43-44` | | own lists |
| client | `clock` | `lib/trainer-week.ts:257-260` | '09:00' | 24-hour |
| client | `rangeWords` | `lib/trainer-week.ts:340-345` | '12–18 Oct', '28 Oct – 3 Nov' | day before month |
| client | `emptyWords`, `daySummary`, `spokenBlock` | `lib/trainer-week.ts:296-337` | 'Until 09:00', 'Now' | English sentences |
| coach | `DAYS_SHORT` | `lib/hours.ts:8` | 'Mon'..'Sun' | Monday first |
| coach | time regexes | `lib/hours.ts:9-10` | 'HH:MM', '24:00' | 24-hour input |
| coach | `dayHours` | `lib/hours.ts:64-67` | '06:00–10:00, 16:00–19:00', 'Closed' | |
| coach | `hoursSummary` | `lib/hours.ts:71-90` | 'Mon–Fri 06:00–10:00 · Sat ...' | no callers |
| coach | `WEEKDAYS`, `repeatLabel`, `weekdayName` | `lib/repeat-rules.ts:6,36-43` | 'Every Tuesday at 07:00' | Monday-first list |
| coach | `WEEKDAYS`, `daysLabel` | `lib/plans.ts:28-46` | 'Mon · Wed', 'Any day', 'Every day' | Monday first |
| client | `WEEKDAYS`, `daysLabel` | `lib/plan.ts:78-86,129-131` | the same | Monday first |
| coach | `weeksLabel`, `daysLabelShort`, `rangeLabel` | `lib/programs.ts:101-112` | '8 weeks', '3 days a week', 'Weeks 1–4' | plural in code |
| both (differ) | `isoWeekday`, `mondayOf`, `programWeek` | coach `lib/plan-dates.ts:26-33,62-71`; client `lib/plan-dates.ts:33-41,69-76` | 'Week 3 of 8' | Monday weeks; UTC arithmetic on 'YYYY-MM-DD' |
| coach | `startChoices` | `lib/plan-dates.ts:75-79` | the next Mondays | |
| client | `isoWeekday`, `startOfWeek` | `lib/plan.ts:112-119` | | Monday weeks |
| client | `checkInWeekKey` | `lib/progress.ts:112-115` | Monday to Thursday count as last week's check-in | Monday weeks |
| both | `dayKey`, `fromDayKey`, `shiftDay` | `lib/food.ts:223,227,232` | 'YYYY-MM-DD' on the phone's clock | |
| both | `dayTitle` | `lib/food.ts:242-248` | 'Today', 'Yesterday', 'Tomorrow', `longDate` | |
| coach | `dayTitle` (local) | `app/(app)/news.tsx:32-36` | 'Today', 'Yesterday', `longDate` | |
| coach | `shortDate` (local) | `components/line-chart.tsx:35` | `dayMonthShort` at local noon | same name as `format.shortDate` |
| both | `easter`, `FIXED`, `publicHolidays`, `isBusinessDay`, `afterBusinessDays` | `lib/owner-rules.ts:297-353` | South African public holidays; Saturday and Sunday are not business days | South Africa |

### 1.2 Durations and relative times

| App | Helper | Defined at | Output | Notes |
|---|---|---|---|---|
| both | `relative(d)` | `lib/format.ts:72-81` | 'now', 'in 25 min', 'in 3 h', 'tomorrow', 'in 4 days' | 'days' always plural (n is 2 or more) |
| both | `ago(d)` | `lib/format.ts:84-95` | 'just now', '5 min ago', '1 hour ago', '3 hours ago', 'yesterday', '4 days ago', 'on 12 Oct' | plural in code (`:91`) |
| coach | `durationWords(min)` | `lib/hours.ts:93-98` | '30 min', '1 hour', '2 days', '2 weeks' | plural in code |
| client | `durationWords`, `spokenDuration` | `lib/trainer-week.ts:263-277` | '1 h 30 min'; spoken 'hours', 'minutes' | |
| coach | `DURATIONS` | `lib/sessions.ts:65-71` | '30 min' ... '1½ hours', '2 hours' | |
| coach | `MARK_GRACE` | `lib/sessions.ts:45` | | |
| coach | `durationLabel` | `lib/progress.ts:204-210` | '48 min', '1 h 05 min' | |
| client | `durationLabel` | `lib/workout-log.ts:138-144` | the same | |
| both | `formatSleep` | `lib/units.ts:111-118` | '7 h 30 min', '8 h', 'Not logged' | |
| both | `restLabel` | `lib/units.ts:135-140` | '45 s', '2 min', '2:30 min' | |
| coach | `restLabel` (local) | `app/(app)/workouts/[id].tsx:48-52` | the same idea | own copy |
| coach | `restWords` | `lib/templates.ts:83-94` | '2 min 30 s rest' | |
| coach | `templateSubtitle` | `lib/templates.ts:74-80` | 'Workout · 40 min · Level', '8 weeks · 3 days a week' | |
| coach | workout subtitle | `lib/workouts.ts:89-93` | '4 exercises · 35 min' | |
| both | `callDuration`, `formatSeconds`, `callLabel` | `lib/chat.ts:195-232` | '1:02:03', '4:05'; 'Missed call', 'Call · 4:05' | |
| coach | `waitedFor` | `lib/needs-you.ts:89-95` | '20 min', '3 h', '2 days' | |
| coach | `REMINDER_OPTIONS`, `leadLabel` | `lib/reminders.ts:16-24,34-38` | '10 min' ... '1 day' | |
| client | `leadLabel` | `lib/reminders.ts:17-22,33` | the same | |
| coach | `freeDaysLeft`, `trialLeft`, `TRIAL_DAYS` | `lib/access.ts:9,14-18,62-65` | '14 days left' | plural in code; days counted in the trainer's zone (`:54-55`) |
| client | `cancelLabel`, `bookLabel`, `answerLine` | `lib/book-times.ts:36-48,83-95` | 'Cancel up to 24 hours before' | plural in code |
| client | `yearsLabel` | `lib/trainers.ts:65-67` | '1 year', '5 years' | |
| both (differ) | `workout-videos` length | `lib/workout-videos.ts:54-57,102` | '0:45'; 'Videos can be up to N minutes' | |
| both (differ) | media length | `lib/media.ts:108` | 'Videos can be up to N seconds' | |

### 1.3 Numbers and units

| App | Helper | Defined at | Output | Notes |
|---|---|---|---|---|
| both (differ) | `LB_PER_KG`, `CM_PER_IN`, `ML_PER_FL_OZ` | `lib/units.ts:8-10` | 2.20462, 2.54, 29.5735 | US fluid ounce |
| both | `GROUP` | `lib/units.ts:13` | NBSP | |
| both | `parseNumber(text)` | `lib/units.ts:21-26` | '62,5' → 62.5 | replaces the first `,` only; regex `^(\d+\.?\d*\|\.\d+)$`; no grouping ('1 250' → null); ASCII digits only; no negatives |
| both | `trim(value)` | `lib/units.ts:30-33` | '62.5' | `String(number)`, for text inputs |
| both | `formatNumber(value, decimals)` | `lib/units.ts:37-42` | '8 250', '2.3' | NBSP groups, `.` decimal, hyphen-minus `-` for negatives |
| both | `formatWeight` | `lib/units.ts:61-65` | '62.5 kg', '137.5 lb'; '–' for none | unit after NBSP |
| both | `formatEstimate` | `lib/units.ts:68-71` | '77.5 kg', '176 lb' | 0.5 kg or 1 lb steps |
| both | `formatLength` | `lib/units.ts:74-78` | '82.5 cm', '32.5 in' | |
| both | `weightInput` | `lib/units.ts:81-83` | '62.5' | |
| both | `waterValue`, `waterUnit`, `waterToMl`, `waterStep` | `lib/units.ts:86-108` | 'ml' or 'oz'; a glass is 250 ml or 237 ml (8 fl oz) | water unit follows the weight unit |
| both | `formatWater` | `lib/units.ts:100-103` | '750 ml', '2.1 L', '25 oz' | |
| both | `formatSteps` | `lib/units.ts:120-122` | '8 250' | |
| both | `rangeLabel` | `lib/units.ts:126-132` | '44.1–881.8 lb', '500–100 000' | en dash |
| client | `weightLabel` | `lib/units.ts:140-161` | trainer's free-text weight with '≈ N unit' | rounds to whole lb or 0.5 kg |
| both | `formatNumber` (second one) | `lib/food.ts:191-193` | '1 250' | NBSP, whole numbers; comment "the South African way" (`:190`) |
| both | `formatKcal` | `lib/food.ts:195` | '1 250 kcal' | |
| both | `formatGrams` | `lib/food.ts:200` | '4.5 g', '12 g' | one decimal below 10 |
| both | `formatAmount`, `servingLabel` | `lib/food.ts:205-214` | '2 servings', '150 g' | plural in code |
| both | `toNumber` | `lib/food.ts:78-82` | | Open Food Facts numbers |
| both | kJ to kcal | `lib/food.ts:311-317` | kcal = kJ / 4.184 | comment: "South African labels often only give kJ" |
| both | `mealForNow` | `lib/food.ts:45-51` | breakfast before 11:00, lunch before 15:00, dinner before 21:00 | fixed hours |
| client | `distanceLabel` | `lib/trainers.ts:61-63` | 'Under 1 km away', '4 km away' | km only |
| both (differ) | units setting | `lib/settings.tsx:24-38,121-122,140-141` (client `:128,151`) | 'kg' or 'lb'; 'cm' or 'in'; inches go with pounds | defaults kg and cm |
| coach | `UNITS`, `LENGTHS` | `components/settings-parts.tsx:41-50` | 'Kilograms', 'Pounds', 'Centimetres', 'Inches' | British spelling |
| client | `UNITS` | `components/settings-parts.tsx:47-52` | the same | |
| coach | per-exercise unit | `lib/workouts.ts:71` | `weight_unit` 'kg' or 'lb' | |
| client | free-text weights | `lib/active-workout.ts:241-246` | reads '20 kg', '45 lbs' | English unit words |
| client | weight step | `components/exercise-card.tsx:60-66` | 2.5 kg or 5 lb | |

### 1.4 Money (coach only)

| Helper | Defined at | Output | Notes |
|---|---|---|---|
| `CURRENCIES` | `lib/money.ts:8-21` | ZAR R, NAD N$, BWP P, USD $, GBP £, EUR €, AUD A$, NZD NZ$, CAD C$, KES 'KSh ', NGN ₦, AED 'AED ' | English names; rand first |
| `SPOKEN` | `lib/money.ts:24-37` | 'rand', 'dollars', 'naira' | English words for screen readers |
| `MAX_PRICE_CENTS` | `lib/money.ts:40` | 10 000 000 (100 000.00) | same cap for every currency |
| `currencyOf(code)` | `lib/money.ts:42-44` | unknown code → name and symbol are the code (`'XYZ '`) | |
| `currencySymbol` | `lib/money.ts:46-48` | 'R', 'KSh' | |
| `thousands` | `lib/money.ts:50-52` | NBSP every 3 digits | |
| `amount(cents)` | `lib/money.ts:55-60` | '1 250', '1 250.50', '−5' | divides by 100 for every currency; `.` decimal; cents only when not 0; minus U+2212 |
| `formatMoney` | `lib/money.ts:63-66` | 'R1 250', '$80', 'KSh 500', 'XYZ 5' | symbol always first; a trailing space in the symbol becomes NBSP |
| `spokenMoney` | `lib/money.ts:69-74` | '1 250 rand', '1 dollar' | singular only for exactly 100 cents (`:73`) |
| `parseMoney(text, currency = 'ZAR')` | `lib/money.ts:78-122` | cents or an English error | strips spaces and NBSP (`:79`); strips a leading code or any listed symbol (`:83-88`); both `.` and `,`: the last is the decimal (`:94-99`); one mark repeated: thousands only if every group has 3 digits (`:101-106`); a single `,` before exactly 3 digits is thousands, otherwise decimal (`:108-111`); more than 2 decimals is refused (`:116`); errors 'Enter up to R100 000.' and 'Enter a price like 400 or 450.50.' (`:89-90`) |
| `moneyInput(cents)` | `lib/money.ts:125-131` | '1 250.50' | groups with a regular space (`:128`); the comment above says "Never with a space" (`:124`) |
| `priceFor`, `priceLabel` | `lib/money.ts:134-146` | 'Free' for 0 | |
| `rand()` | `lib/needs-you.ts:76-82` | 'R' + amount | own fallback when no formatter is passed |
| `PRICE_LABEL` | `lib/access.ts:8` | '$50' | the subscription price, shown as `${PRICE_LABEL} a month` (`components/settings-parts.tsx:66`) |

### 1.5 Phone numbers

| App | Helper | Defined at | What it does | Assumes |
|---|---|---|---|---|
| coach | `CALLING_CODES` | `lib/whatsapp.ts:14-36` | 20 countries with English names: ZA, NA, BW, ZW, LS, SZ, MZ, ZM, KE, NG, GB, IE, US, CA, AU, NZ, AE, DE, NL, PT | South Africa first |
| coach | `countryOf` | `lib/whatsapp.ts:38-40` | unknown country → South Africa | |
| coach | `NATIONAL_DIGITS` | `lib/whatsapp.ts:44-48` | 27: 9 digits, 1: 10, 61: 9 | lengths for 3 codes only |
| coach | `waNumber(phone, country)` | `lib/whatsapp.ts:53-79` | digits for a wa.me link | '00' is the international prefix (`:62`); a leading '0' is the trunk prefix (`:64`); up to 10 digits without a code get the country's code (`:68-69`); 8 to 15 digits (`:72`) |
| coach | `waLink`, `waChat` | `lib/whatsapp.ts:82-89` | `https://wa.me/<digits>` | |
| client | `isPhoneNumber` | `lib/trainers.ts:296-316` | same rules with 27 fixed (`:304-305`) | South Africa |
| both | `owner/blocked.tsx` placeholder | `components/owner/blocked.tsx:384` | '+27 82 123 4567' | owner centre |

### 1.6 Time zones

| App | Helper | Defined at | What it does | Uses |
|---|---|---|---|---|
| both | `HOME_ZONE` | `lib/zones.ts:6` | 'Africa/Johannesburg' | fallback |
| both | `COMMON_ZONES` | `lib/zones.ts:10-23` | Johannesburg, Harare, Windhoek, Gaborone, Maputo, Nairobi, Lagos, Cairo, London, Dubai, Sydney, New York | |
| both | `deviceZone()` | `lib/zones.ts:29-36` | phone's IANA zone or null | `Intl.DateTimeFormat().resolvedOptions().timeZone` |
| both | `wallClock`, `offsetMinutes` | `lib/zones.ts:39-65` | a zone's wall clock and offset | `Intl.DateTimeFormat('en-GB', { timeZone, hourCycle: 'h23' }).formatToParts`; `hour % 24` (`:51`) |
| both | `sameZone(a, b)` | `lib/zones.ts:70-81` | same offset now, on 15 January and on 15 July | |
| both | `zoneCity(zone)` | `lib/zones.ts:85-88` | 'New York' from 'America/New_York' | English city names from the id |
| both | `allZones()` | `lib/zones.ts:91-100` | `Intl.supportedValuesOf('timeZone')`, else `COMMON_ZONES` | |
| both | `zonedParts(at, zone)` | `lib/zones.ts:104-114` | day 'YYYY-MM-DD', time 'HH:MM', ISO weekday (Monday 1) | falls back to the phone's clock when `wallClock` fails |
| both | `dayFromKey`, `addDaysKey` | `lib/zones.ts:118-133` | noon local; UTC day arithmetic | |
| client | `zoneOffset`, `zoneDayStart`, `zoneDay` | `lib/trainer-week.ts:139-178` | the trainer's day in their zone | own `Intl.DateTimeFormat('en-GB', ...)` copy (`:142-150`) |
| client | `zoneCityName`, `zoneNote` | `lib/trainer-week.ts:348-370` | 'Times are in London time' | `Date.getTimezoneOffset` (`:364`) |
| both | `p_time_zone: deviceZone()` | `lib/push.ts:192` | the phone's zone is saved with each push token | read by the server for push texts |
| coach | `access.ts` | `lib/access.ts:34-35,54-55` | trial days counted in the trainer's zone, else Johannesburg | comment: "without a time zone, days are counted on South African time" |
| coach | profile defaults | `lib/auth.tsx:34-41,105-110` | older databases: country 'ZA', currency 'ZAR', time zone 'Africa/Johannesburg' | |
| coach | time-zone picker | `components/time-zone-sheet.tsx:23-79` | with no search, the 12 `COMMON_ZONES`; a search matches the English IANA id text and shows up to 40 zones from `allZones()` (`:26`); title `zoneCity` (`:40`), subtitle the id with `_` → space (`:45`), 'Use this phone’s time zone (City)' (`:61`) | English ids |

## 2. Hard-coded month and weekday lists

| App | File and line | List | Order |
|---|---|---|---|
| both | `lib/format.ts:5-19` | weekdays and months, long; short forms by `slice(0, 3)` | Sunday first (indexed by `getDay`) |
| coach | `lib/needs-you.ts:47` | months, short | |
| both | `lib/owner-rules.ts:410-411` | months, short | |
| both | `lib/terms.tsx:81-94` | months, long | |
| client | `lib/book-times.ts:5-6` | weekdays and months, short | |
| client | `lib/trainer-week.ts:43-44` | weekdays and months, short | |
| coach | `lib/hours.ts:8` | weekdays, short | Monday first |
| coach | `lib/repeat-rules.ts:6` | weekdays, long | Monday first |
| coach | `lib/plans.ts:28-36` | weekdays, short and long | Monday first |
| client | `lib/plan.ts:78-86` | weekdays, short and long | Monday first |
| coach | `components/day-pick-sheet.tsx:12` | letters 'M T W T F S S' | Monday first |
| both | `components/owner/parts.tsx:369` | letters 'M T W T F S S' | Monday first (owner centre) |
| repo | `site/lib/legal.mjs:23-36` | months, long (for `versionDate`, `:39`) | |
| repo | `scripts/legal/lib/model.mjs:69` | months, long (for `versionDay`, `:81-88`) | |
| client | `lib/days.ts:27-29` | first letter of `weekdayShort` | |

## 3. Region assumptions

### 3.1 South Africa, rand and +27 as defaults

| App | Where | Default |
|---|---|---|
| coach | `components/mark-paid-sheet.tsx:53`, `components/session-row.tsx:59`, `components/session-form.tsx:159`, `components/price-sheet.tsx:47`, `components/sell-pack-sheet.tsx:88`, `app/(app)/needs-you.tsx:21`, `app/(app)/owed.tsx:20`, `app/(app)/settings/prices.tsx:56`, `app/(app)/sessions/[id].tsx:480`, `app/(app)/clients/[id]/money.tsx:72`, `app/(app)/clients/[id]/index.tsx:243,306`, `app/(app)/earnings.tsx:95,473,488`, `app/(app)/(tabs)/index.tsx:473` | currency `?? 'ZAR'` (16 places) |
| coach | `lib/money.ts:78` | `parseMoney(text, currency = 'ZAR')` |
| coach | `components/person-sheet.tsx:70`, `components/client-form.tsx:55`, `components/invite-sheet.tsx:133`, `app/(app)/settings/prices.tsx:57`, `app/(app)/clients/[id]/index.tsx:305` | country `?? 'ZA'` (5 places) |
| coach | `lib/auth.tsx:105-110` | country 'ZA', currency 'ZAR', time zone 'Africa/Johannesburg' when the database has no columns |
| coach | `components/pack-sheet.tsx:78`, `components/mark-paid-sheet.tsx:54`, `components/session-form.tsx:170`, `components/request-sheet.tsx:89`, `components/doctor-ok-sheet.tsx:34`, `components/pay-sheet.tsx:51`, `components/sell-pack-sheet.tsx:89`, `app/(app)/owed.tsx:21`, `app/(app)/settings/booking.tsx:106`, `app/(app)/sessions/[id].tsx:401,484`, `app/(app)/sessions/new.tsx:82`, `app/(app)/clients/[id]/money.tsx:73`, `app/(app)/clients/[id]/health.tsx:45`, `lib/access.ts:54` | time zone `profile?.time_zone \|\| HOME_ZONE` (15 places) |
| both | `components/owner/parts.tsx:45-46` | owner centre "today" is South African (`todaySA`) |
| client | `lib/trainers.ts:304-305` | phone numbers without a code get 27 |
| both | `components/report-sheet.tsx:99-101,164,178` | South African emergency numbers ('10111 or 112') and SADAG (0800 567 567) only when the phone's zone is Africa/Johannesburg |
| both | `lib/owner-rules.ts:283-353` | business days and notice periods use South African public holidays |
| both | `lib/food.ts:401,404,419-457` | food search asks Open Food Facts for `countries: "en:south-africa"` (`:425`) and ranks those first; English names first (`:304,346`); `langs=en` (`:404`) |
| coach | `app/(app)/nutrition/check.tsx:97`; client `app/(app)/nutrition/search.tsx:207` | 'South African products show first.' |
| both | `components/legal/legal-content.ts:80,100,1024,1311,1381` | business days with South African holidays; 'meant for people in South Africa'; SADAG; 'R1,000' (comma grouping, unlike the apps); a South African address |
| both | `components/owner/announcements.tsx:171-172,227-245,379` | owner times typed as South African time (`+02:00`, `+7_200_000` ms) and 'Times are South Africa time.' |
| coach | `lib/whatsapp.ts:10` | 'about 80 MB' (number in a sentence) |

### 3.2 24-hour clock

| App | Where | What |
|---|---|---|
| both | `lib/format.ts:25-32` | `time24`, `timeRange` |
| coach | `lib/sessions.ts:75-78` | start times '04:00' to '23:00' |
| both | `lib/push-rules.ts:125-142` | quiet hours 'HH:MM to HH:MM', choices '00:00' to '23:30' |
| coach | `lib/hours.ts:9-10,17-19` | booking hours typed and shown as 'HH:MM', '24:00' allowed |
| coach | `components/hours-sheet.tsx:19,62` | time options 05:00 to 22:45, end up to 24:00 |
| coach | `components/session-form.tsx:120-127` | default start '06:00' |
| coach | `lib/repeat-rules.ts:36-38` | 'Every Tuesday at 07:00' |
| client | `lib/trainer-week.ts:257-260` | `clock` |
| client | `components/elapsed-clock.tsx:10-13`, `components/rest-timer.tsx:24` | stopwatch 'MM:SS', 'H:MM:SS' |
| server | `round4_notifications.sql:213,700,1211-1212`; `round3.sql:1709` | `'HH24:MI'` |

### 3.3 Weeks from Monday

| App | Where | What |
|---|---|---|
| coach | `lib/sessions.ts:104-108` | `startOfWeek` |
| coach | `app/(app)/(tabs)/calendar.tsx:73,184-190` | the week view and its title |
| coach | `app/(app)/earnings.tsx:55-63` | "this week" for earnings |
| coach | `lib/needs-you.ts:97-103` | check-in week |
| both (differ) | `lib/plan-dates.ts` (coach `:1-2,26-33,62-79`; client `:33-41,69-76`) | program weeks start on a Monday |
| client | `lib/plan.ts:112-119` | `startOfWeek` |
| client | `lib/progress.ts:112-115` | check-in week key |
| coach | `components/client-plan.tsx:81-98` | plan weeks |
| both | `components/line-chart.tsx:29-67` | weekly points |
| coach | `components/day-pick-sheet.tsx:55-56`; both `components/owner/parts.tsx:370-417` | month grids Monday to Sunday |
| coach | `components/days-form.tsx:11`, `lib/hours.ts:8`, `lib/plans.ts:28-36`, `lib/repeat-rules.ts:6`; client `lib/plan.ts:78-86` | day pickers Monday to Sunday |
| coach | `app/(app)/settings/booking.tsx:181` | 'Copied to Monday to Friday' |
| server | section 8.4 | `isodow = 1` checks |

### 3.4 Day before month, English word order

All date helpers in 1.1 put the day before the month ('9 October', 'Fri 9 Oct'). Sentences put dates and times
in English order: 'on Fri 9 Oct at 07:00' (`app/(app)/sessions/[id].tsx:503`, coach), 'Week of 9 October'
(`app/(app)/(tabs)/calendar.tsx:205`, coach), 'Booked. See you Fri 9 Oct at 07:00 your time.'
(`app/(app)/book.tsx:214-215`, client), 'Repeats stay at 07:00 London time.' (`components/session-form.tsx:545`,
coach), 'Times are in London time, where Anna trains.' (`app/(app)/book.tsx:382`, client).

### 3.5 Fixed hours of the day

| App | Where | Boundaries |
|---|---|---|
| coach | `app/(app)/(tabs)/index.tsx:88-93` | greeting: morning before 12, afternoon before 18 |
| client | `app/(app)/(tabs)/index.tsx:93` | the same |
| both | `lib/food.ts:45-51` | breakfast before 11, lunch before 15, dinner before 21, then snacks |
| client | `lib/book-times.ts:21-31` | morning before 12:00, afternoon before 17:00 |
| coach | `lib/sessions.ts:75-78` | start times 04:00-23:00 |

### 3.6 Separators and characters

- NBSP joins day and month (`lib/format.ts:22,37,43,48,58`), number groups (`lib/units.ts:13`, `lib/food.ts:192`,
  `lib/money.ts:39`), and a number and its unit (`lib/units.ts:64,69-70,77,101-102,116-117,131,136-139`,
  `lib/food.ts:195`). Screens add more: `.replace(/ /g, NB)` (client `app/(app)/(tabs)/nutrition.tsx:414`),
  `.replace(/ (?=\S+$)/, NB)` (client `app/(app)/progress/index.tsx:433`), and a word joiner U+2060 around the en
  dash (`components/request-rows.tsx:20`, coach). `client-overview.tsx:520` (coach) replaces the first regular space
  of `dayMonth(...)`, which has none, so it does nothing.
- `monthYear` (`lib/format.ts:53`) and `book-times.dayWords` (`lib/book-times.ts:10-15`, client) use regular spaces.
- Ranges use the en dash (`lib/format.ts:31`, `lib/units.ts:131`, `lib/programs.ts:110`, `lib/trainer-week.ts:340-345`).
- Negative numbers: minus U+2212 for money (`lib/money.ts:59`) and progress changes (`components/client-progress.tsx:75`,
  coach; `app/(app)/progress/index.tsx:83-86`, client, also `±`); hyphen-minus in `units.formatNumber`
  (`lib/units.ts:39`).
- Lists: ' · ' (`lib/plans.ts:38-46`, `lib/templates.ts:74-80`), ' and ' (`lib/sessions.ts:85-90`), ', '
  (`lib/hours.ts:64-67`).
- `'×'` between sets and reps: `app/(app)/workouts/[id].tsx:86` (coach), `components/exercise-card.tsx:38-45`,
  `app/(app)/workouts/log/[id].tsx:41-44` (client).

### 3.7 Formatted text taken apart or compared after it is made

| App | File:line | Code | Depends on |
|---|---|---|---|
| coach | `app/(app)/earnings.tsx:226` | `monthYear(range[0]).split(' ')[0]` | month name first, one word, regular space |
| coach | `app/(app)/sessions/[id].tsx:601` | `formatDay(addDays(start, 7)).split(' ')[0]` | weekday first in `longDate` |
| client | `components/session-row.tsx:79` | `dayMonthShort(start).split(/\s/)[1]` | month second |
| coach | `app/(app)/settings/booking.tsx:302` | `dayHours(...).split(', ').join('\n')` | ', ' between stretches |
| both | `lib/chat.ts:276-277` | `label === 'Today'`, `label === 'Yesterday' \|\| !/\d/.test(label)` | English words; a weekday name has no digit |
| coach | `components/session-row.tsx:109-112` | `day === 'Today' \|\| day === 'Tomorrow'` | English words |
| both | `components/day-summary.tsx:118` | `formatGrams().replace(/\s*g$/, '')` | unit 'g' last |
| coach | `components/settings-parts.tsx:68` | `trialLeft().toLowerCase()` | English casing inside a sentence |

## 4. Call sites on screens, by kind

Lines are the ones that make visible or spoken text. The appendix lists every call of every helper.

### 4.1 Dates and times

| App | File:line | Shows |
|---|---|---|
| coach | `app/(app)/(tabs)/calendar.tsx:184-190` | week title `${first.getDate()}–${dayMonth(last)}` plus year |
| coach | `app/(app)/(tabs)/calendar.tsx:205,232,244,253,354-363` | 'Week of' `longDate`, weekday letters, bare day numbers `getDate()`, `time24`, `timeRange` |
| coach | `app/(app)/(tabs)/index.tsx:576,602,950-974` | 'Free until' `dayMonth`; today's `longDate`; `relative`, `timeRange` |
| coach | `app/(app)/clients/[id]/sessions.tsx:129-133` | sessions grouped under `monthYear` |
| coach | `app/(app)/clients/[id]/health.tsx:149,183-189` | `dayMonth` |
| coach | `app/(app)/clients/[id]/money.tsx:63,277,311` | `dayMonth`, `shortDate` |
| coach | `app/(app)/earnings.tsx:67-73,468,474` | local `rangeLabel`, `shortDate`, `time24` |
| coach | `app/(app)/news.tsx:32-36,165-173` | day headings |
| coach | `app/(app)/programs/[id].tsx:460,503,650-672` | `weeksLabel`, 'Weeks 1–4', 'Week N' |
| coach | `app/(app)/sessions/[id].tsx:105-106,278,395-396,503,547,601,681,719` | `${shortDate}, ${time24}`, `longDate`, 'on ... at ...', `timeRange`, `dayMonth` |
| coach | `app/(app)/sessions/new.tsx:143` | `combine(day, 'HH:MM')` |
| coach | `app/(app)/settings/booking.tsx:52-86,297-304` | option labels '1 hour', '12 hours', '1 week'; `weekdayName`, `dayHours` |
| coach | `components/client-overview.tsx:286,384-386,520,608,680,805-810,821-841,880` | `dayMonth`, 'Client since' `monthYear`, `programWeek`, `longDate`, `timeRange`, 'Every weekday at' |
| coach | `components/client-plan.tsx:57-61,225,492,532,648-653` | week labels, `shortDate`, `longDate`, 'Week N of M' |
| coach | `components/client-progress.tsx:452,483` | 'Week of' `dayMonth` |
| coach | `components/client-training-log.tsx:146,152,220,283-289` | `dayMonth`, `weekdayDayMonth` |
| coach | `components/day-pick-sheet.tsx:81,109` | `monthYear`, `longDate` |
| coach | `components/give-program-sheet.tsx:356-358,408,441-560` | Monday choices, 'This week (`shortDate`)', `dayMonth` |
| both | `components/hold-screen.tsx:82,101-102` | 'until' `shortDate`, `time24`; `toDateString()` used to compare days |
| coach | `components/mark-paid-sheet.tsx:29-30`, `components/paid-on.tsx:28-36`, `components/pay-sheet.tsx:133` | 'Today', 'Yesterday', `dayMonthShort`, 'Paid by X on' `dayMonth` |
| coach | `components/pack-sheet.tsx:170,207`, `components/photo-viewer.tsx:45,85` | 'Sold' `dayMonth`, `dayMonthShort` |
| coach | `components/repeat-sheet.tsx:31-174` | `dayMonth` |
| coach | `components/request-rows.tsx:20,52,86`, `components/request-sheet.tsx:103,128,130,167` | `shortDate`, `timeRange`, 'for ... at ...', `longDate` |
| coach | `components/session-form.tsx:408-422,471,498,545,669` | `dayMonth`, `repeatLabel` with `dayMonthShort`, `shortDate · time24`, `formatTime` |
| coach | `components/session-row.tsx:94,109-112` | a11y 'day, time to time' |
| coach | `components/subscribe-view.tsx:66` | trial end `dayMonth` |
| coach | `components/to-mark-sheet.tsx:126-128`, `components/update-row.tsx:22` | `shortDate · timeRange`, `time24` |
| coach | `components/booking-preview-sheet.tsx:101` | `longDate` |
| both | `components/line-chart.tsx:35-36,184-188` | chart labels '18 Oct' |
| both | `components/legal/terms-notes.tsx:13`, `lib/terms.tsx:99-105` | `${dayMonth(d)} ${d.getFullYear()}`; `versionDate` |
| client | `app/(app)/(tabs)/index.tsx:313-314,364,598,810,944,956-975` | month start, `longDate`, `shortDate · timeRange`, `relative`, `formatDay` |
| client | `app/(app)/(tabs)/plan.tsx:306,366,438,461,475,525,530-539,554,656,677-678,829,856-861` | `monthYear` sections, `longDate`, day letters with `getDate()`, 'Until' `shortDate`, 'Today ·' `dayMonth`, 'Week N of M' |
| client | `app/(app)/(tabs)/nutrition.tsx:162,201` | `dayTitle`, `longDate` |
| client | `app/(app)/book.tsx:115,214-215,333,382` | `addDaysKey`, 'See you ... at ... your time', `time24`, zone note |
| client | `app/(app)/book.tsx:472,539,555` | the server's `local_time` text ('HH24:MI') shown as is |
| client | `app/(app)/health.tsx:224`, `app/(app)/settings/trainer/[id].tsx:177`, `app/(app)/trainers/[id].tsx:519` | 'Signed', 'Ends', `dayMonth` |
| client | `app/(app)/progress/check-in.tsx:123,281,301`, `app/(app)/progress/index.tsx:231-293,611-662`, `app/(app)/progress/photos.tsx:194-414` | `dayMonth`, `weekdayDayMonth` |
| client | `app/(app)/workouts/history.tsx:182-253`, `app/(app)/workouts/live.tsx:661`, `app/(app)/workouts/log/[id].tsx:139-140` | `dayMonth`, `weekdayDayMonth`, `clockTime–clockTime` |
| client | `components/answer-notice.tsx:97`, `components/cancelled-notice.tsx:57` | `${shortDate} at ${time24}` |
| client | `components/day-strip.tsx:46,80,87`, `components/day-switcher.tsx:35` | `weekdayLong dayMonth`, `weekdayShort`, `getDate()`, `relativeDay` |
| client | `components/session-row.tsx:48,54,73-79`, `components/session-sheet.tsx:134,172`, `components/waiting-sheet.tsx:79` | `shortDate`, `weekdayShort` with `getDate()`, `timeRange` |
| client | `components/today-card.tsx:74,294` | `isoWeekday`, `weekdayDayMonth` |
| client | `components/trainer-week.tsx:90-107,200,207,226,261,280-287,318` | zone note, 'longDate to longDate', `weekdayLong dayMonth` |
| client | `lib/settings-rows.ts:92` | 'Signed' `dayMonth` |
| both | `components/owner/*` (owner centre, stays English) | `parts.tsx:50-56,78-80,430,458,515`, `activity.tsx:96,183,228-233`, `controls.tsx:54-57,236`, `numbers.tsx:80`, `person-sheets.tsx:245-254,347,683,711`, `person-view.tsx:318`, `suspend-sheet.tsx:69-71`, `people-list.tsx:259`, `content-list.tsx:104`, `remove-sheet.tsx:233` |

### 4.2 Relative times ("ago", "in")

| App | File:line | Helper |
|---|---|---|
| coach | `app/(app)/(tabs)/index.tsx:950-974` | `relative` |
| client | `app/(app)/(tabs)/index.tsx:944` | `relative` |
| coach | `app/(app)/sessions/[id].tsx:752`, `components/person-sheet.tsx:190`, `components/request-rows.tsx:109`, `components/request-sheet.tsx:141` | `ago` |
| both | `components/notices-list.tsx:98`, `components/calendar-link-page.tsx:224` | `ago` |
| client | `app/(app)/(tabs)/index.tsx:812`, `app/(app)/(tabs)/plan.tsx:826`, `app/(app)/trainers/[id].tsx:490`, `components/waiting-sheet.tsx:82` | `ago` |
| both | `components/owner/reports.tsx:214-487` | `ago` (owner centre) |
| both | `components/owner/parts.tsx:220-229`, `components/owner/person-sheets.tsx:245-254` | own 'Active 5m ago', `lastUsed` (owner centre) |
| coach | `components/client-overview.tsx:781-800,869` | own 'N days', 'N weeks'; `waitedFor` |
| coach | `app/(app)/needs-you.tsx:38`, `lib/needs-you.ts:131-259` | 'No workout logged in N days', 'Invite sent N days ago' |
| client | `app/(app)/trainers/[id].tsx:412` and the other callers in the appendix | `timeAgo` |
| both | callers of `dayLabel`, `shortWhen` in the appendix | chat list and chat day headings |

### 4.3 Durations

| App | File:line | Shows |
|---|---|---|
| coach | `app/(app)/settings/booking.tsx:319,325,358,414,444` | `${m} min`, `durationWords` |
| coach | `components/booking-preview-sheet.tsx:76,122` | `${m} min`, `durationWords` |
| coach | `components/session-row.tsx:50` | `${duration} min` |
| coach | `components/pack-sheet.tsx:24`, `components/sell-pack-sheet.tsx:24` | pack ends: '1 month' etc. |
| coach | `components/repeat-sheet.tsx:23-26`, `components/session-form.tsx:87-90` | '4 weeks' |
| coach | `components/session-form.tsx:401` | repeats up to 83 days |
| coach | `components/client-training-log.tsx:220`, `components/client-habits.tsx:50-51` | `durationLabel`; spoken sleep hours |
| coach | `app/(app)/workouts/[id].tsx:48-52,595-638` | rest labels; sets and rest typed with `parseInt` |
| both | `components/email-code.tsx:308,371`, `app/(auth)/sign-up.tsx:193` | 'You can ask again in' `minutesSeconds`; 'It works for 10 minutes.'; 'more than 15 minutes' |
| client | `app/(app)/book.tsx:368,427-428` | `${n} min`; weeks plural |
| client | `app/(app)/habits.tsx:62-70,93-94` | sleep options '6 h 30'; spoken sleep |
| client | `app/(app)/workouts/live.tsx:515-550` | 'H:MM' and spoken `durationLabel` |
| client | `app/(app)/workouts/[id].tsx:298` | `${restLabel} rest` |
| client | `components/exercise-card.tsx:55`, `components/rest-timer.tsx:24,72-75` | 'Rest' `restLabel`; '+15 s' |
| both | `lib/reminders.ts` (coach `:48-49`, client `:47-48`) | local notification 'Session in 1 hour', 'Session at 18:00' |
| both | `lib/notify.ts` (coach `:62-63`, client `:66-67,96`) | local notifications built on the phone; 'Rest over' |

### 4.4 Numbers, units, keyboards and parsing

| App | File:line | Shows or reads |
|---|---|---|
| coach | `components/client-progress.tsx:75,79-80,165-253` | signed changes with minus U+2212, `formatWeight`, `formatNumber`, 'in 30 days' |
| coach | `components/client-habits.tsx:62-68,75-83,162,177` | 'ounces', 'millilitres', 'litres' spoken; 'On target N of 7 days' |
| coach | `components/client-nutrition.tsx:68-71,130,215,251,305,371,472-475,492,512,552` | kcal target 500-10 000; '4 kcal a gram'; placeholder 'drink 2 litres'; `formatKcal`, `formatNumber` |
| coach | `components/client-training-log.tsx:146-289` | `formatWeight`, reps plural |
| both | `components/day-summary.tsx:28-57,111,118` | 'kcal left', 'kcal over', `of ${target} g` |
| coach | `components/food-sheet.tsx:71,74,94,151-315` | step 10 g; 'Grams'; `Number(text.replace(',', '.'))` (`:94`); 'per 100 g' |
| coach | `components/client-form.tsx:190` | placeholder 'lose 5 kg by summer' |
| coach | `components/profile-editor.tsx:138` | years 0 to 60, `number-pad` |
| coach | `app/(app)/workouts/[id].tsx:86,595-638` | `${sets} × ${reps}`; `number-pad`, `decimal-pad` |
| client | `app/(app)/(tabs)/nutrition.tsx:369-387,414` | `formatKcal`, `formatNumber` + ' kcal' |
| client | `app/(app)/habits.tsx:192-301,255,494,511-622,637-639` | `formatNumber`, `waterValue`, `formatSteps`, `formatSleep`, `+${formatNumber(1000)}`, `weekdayLetter`, `parseNumber`, `rangeLabel`, 'Enter hours (0–24) and minutes (0–59).' (`:550`), `decimal-pad` |
| client | `app/(app)/nutrition/custom.tsx:16-17,21-23,27-31,116,118,251` | '100 g', '100 ml'; kcal or kJ; own parse (`,` → `.`); kJ / 4.184; 'That’s N kcal.' |
| client | `app/(app)/progress/check-in.tsx:188-207` | `weightInput`, `parseNumber`, `toKg`, range 20-400 kg |
| client | `app/(app)/progress/index.tsx:69-73,83-86,342-350,433,437,500,543-547` | ranges, signed values with U+2212 and `±`, parse, `formatLength`, `trim(fromCm)` |
| client | `app/(app)/workouts/[id].tsx:198,295` | `daysLabel`, `weightLabel` |
| client | `app/(app)/workouts/history.tsx:182-252` | `formatWeight`, `formatEstimate`, `formatNumber` |
| client | `app/(app)/workouts/live.tsx:515-550` | `${formatNumber(volume)} ${unit} lifted` |
| client | `components/exercise-card.tsx:38-45,52,60-66,158` | weights, `weightLabel`, 2.5 kg or 5 lb steps; input keeps `[0-9.,]` |
| client | `components/today-card.tsx:97-106,393-407` | `formatNumber`, `waterValue`, `formatSleep`; '8 oz' and '250 ml' written in (`:106`); 'kcal left', 'kcal over' |
| client | `lib/active-workout.ts:241-246,263-267,398-401` | reads '20 kg', '45 lbs'; `weightInput`; `parseNumber`, `toKg` |
| client | `lib/progress.ts:320` | `formatNumber` in a sentence |
| client | `app/(app)/trainers/[id].tsx:243`, `app/(app)/trainers/index.tsx:331-332` | `distanceLabel` |

### 4.5 Money (coach)

| File:line | Shows or reads |
|---|---|
| `app/(app)/(tabs)/index.tsx:473-475,839-842` | `formatMoney`, `spokenMoney`; needs-you lines with money |
| `app/(app)/clients/[id]/index.tsx:243,251,306,553` | amounts in more than one currency |
| `app/(app)/clients/[id]/money.tsx:56,212-333` | `formatMoney`; currency name `currencyOf(code).name` (`:219`) |
| `app/(app)/earnings.tsx:302-392,321,473,488` | totals; 'Plus X in CODE' (`:321`); `priceLabel`; `spokenMoney` |
| `app/(app)/needs-you.tsx:38`; `lib/needs-you.ts:229-232` | 'Owes R... since 3 Oct ... and more in another currency' |
| `app/(app)/owed.tsx:91-126` | `formatMoney` |
| `app/(app)/sessions/[id].tsx:482,823,914-963` | `priceLabel`; `moneyInput`, `parseMoney`, `formatMoney` |
| `app/(app)/settings/prices.tsx:58,74,109-112,214,276-280,293-305` | price field; currency name and symbol; list of currencies, each with `formatMoney(40000, code)` as a sample |
| `components/client-overview.tsx:209,256-261,319,600` | 'Free', `formatMoney`, `spokenMoney` |
| `components/mark-paid-sheet.tsx:107-211` | `formatMoney`, `currencyOf(...).name` |
| `components/pack-sheet.tsx:80,102,198` | `moneyInput`, `parseMoney(pack.currency)`, `${formatMoney} a session` |
| `components/price-field.tsx:32-38` | prefix `currencySymbol`; regroups with `moneyInput`; `decimal-pad`, `inputMode="decimal"` |
| `components/price-sheet.tsx:50-93` | `moneyInput`, `parseMoney`, 'Usual' `formatMoney`, placeholder '400' |
| `components/sell-pack-sheet.tsx:94-235,229` | `moneyInput`, `parseMoney`, `formatMoney`; 'For example: 4000' |
| `components/session-form.tsx:318-334,408` | `parseMoney`, `moneyInput`, 'Free' |
| `components/session-row.tsx:59` | `priceLabel(..., session.currency ?? 'ZAR')` |
| `components/subscribe-view.tsx:116,144,173-237` | `PRICE_LABEL`, '/ month', `TRIAL_DAYS` |
| `components/settings-parts.tsx:66`; `lib/settings-rows.ts:116` | `${PRICE_LABEL} a month`; `${priceLabel} a session` |
| `lib/paid.ts:97-98` | `dayMonthShort(...).replace(' ', NBSP)`; 'and more in another currency' |
| `components/ui.tsx:363,1192,1201` | comments naming "R" |

### 4.6 Phone numbers

| App | File:line | What |
|---|---|---|
| coach | `components/person-sheet.tsx:70,204-206` | `waNumber(r.phone, country ?? 'ZA')`; 'WhatsApp +phone' shown raw; `tel:` with digits |
| coach | `components/client-form.tsx:52-56,171-172,180` | `waNumber` validity; `phone-pad` |
| coach | `components/invite-sheet.tsx:133,145-176,271` | `waNumber`; number saved `slice(0, 30)`; `phone-pad` |
| coach | `components/client-overview.tsx:571-760` | phone shown as stored; `tel:`; copied to the clipboard |
| coach | `app/(app)/clients/[id]/index.tsx:305,308` | `waNumber` |
| coach | `app/(app)/clients/[id]/health.tsx:247` | `tel:` with spaces removed |
| coach | `app/(app)/settings/prices.tsx:221-225,310-323` | country shown as '+code'; `CALLING_CODES` sheet with English names |
| coach | `lib/whatsapp.ts:141-176` | invite message in English, 'It works for 30 days' (`:159-172`) |
| client | `components/ask-sheet.tsx:41,108-118` | `isPhoneNumber`; 'WhatsApp number'; `phone-pad` |
| client | `app/(app)/health.tsx:278` | emergency contact number, `phone-pad`, not checked |
| both | `components/report-sheet.tsx:164,178` | '10111 or 112'; SADAG '0800 567 567' |
| both | `components/owner/blocked.tsx:56,384` | owner centre, placeholder '+27 82 123 4567' |
| both | `components/owner/reports.tsx:263-270` | SADAG (owner centre) |

### 4.7 Time zones

| App | File:line | What |
|---|---|---|
| coach | `app/(app)/settings/booking.tsx:106,311,389-392,480` | saved zone or `HOME_ZONE`; `zoneCity`; time-zone row; `TimeZoneSheet` |
| coach | `components/session-form.tsx:170,231-233,253-254,545` | zone; `zonedParts`; `deviceZone`, `sameZone`; 'Repeats stay at HH:MM City time.' |
| coach | `app/(app)/sessions/[id].tsx:401,484-485` | repeat's zone, then profile, then `HOME_ZONE` |
| coach | `components/repeat-sheet.tsx:83` | `zonedParts` with the repeat's zone |
| coach | `app/(app)/clients/[id]/health.tsx:45-46,134-135` | `zonedParts` |
| both | `components/notification-settings.tsx:270-318` | 'Times are on this phone’s clock.' |
| client | `app/(app)/book.tsx:318-319,382` | `deviceZone`, `sameZone`; 'Times are in City time, where X trains.' |
| client | `components/trainer-week.tsx:200,207` | `zoneNote`, `zoneDay` |
| both | `lib/push.ts:192` | `deviceZone()` sent with the push token |
| both | `components/owner/announcements.tsx:171-172,227-245,379` | `sa()` '+02:00'; owner times in South African time |

## 5. Where dates come from

- Most screen dates are the phone's own clock and zone: `Date.getHours`, `getDay`, `getDate` in `lib/format.ts`
  and `startOfDay`, `dayKey` in `lib/sessions.ts:92-133` (coach) and `:82-117` (client), and `lib/food.ts:221-232`
  ("the diary uses the phone's day", `:221`).
- Trainer-side days that count (today for payments, packs, the trial) use the trainer's saved zone through
  `zonedParts` (section 3.1 list).
- Client booking uses the trainer's zone: slot times come from the server as text (`round3.sql:1676-1709`,
  client `lib/booking.ts:165`), and the trainer's week is worked out in their zone (`lib/trainer-week.ts:127-178`).
- Plan and program days are 'YYYY-MM-DD' handled with UTC arithmetic (`lib/plan-dates.ts`, `lib/zones.ts:129-133`,
  `lib/book-times.ts:10-15`).
- `toDateString()` is used only to compare two days (`components/hold-screen.tsx:101`,
  `components/owner/activity.tsx:183`, both).

## 6. Text inputs for numbers

| App | File:line | Keyboard | Parser |
|---|---|---|---|
| coach | `components/price-field.tsx:32-38` | `decimal-pad`, `inputMode="decimal"` | `parseMoney` |
| coach | `app/(app)/workouts/[id].tsx:595-638` | `number-pad` (sets, rest), `decimal-pad` (weight) | `parseInt`, `parseNumber` |
| coach | `components/food-sheet.tsx:94` | `decimal-pad` | `Number(text.replace(',', '.'))` |
| coach | `components/client-nutrition.tsx:68-71,130` | `number-pad` | `whole()` |
| coach | `components/profile-editor.tsx:138` | `number-pad` | |
| client | `app/(app)/habits.tsx:511-622,637-639` | `decimal-pad`, `number-pad` | `parseNumber` |
| client | `app/(app)/nutrition/custom.tsx:27-31` | `decimal-pad` | own: `,` → `.` |
| client | `app/(app)/progress/check-in.tsx:188-207`, `app/(app)/progress/index.tsx:342-350` | `decimal-pad` | `parseNumber` |
| client | `components/exercise-card.tsx:158` | `decimal-pad` | keeps `[0-9.,]`, then `parseNumber` (`lib/active-workout.ts:398-401`) |

No parser accepts digits other than ASCII 0-9 (for example Arabic-Indic or Devanagari digits), and none accepts
`'` or `.` as a thousands separator except `parseMoney` (`lib/money.ts:101-106`).

## 7. Intl and Hermes

### 7.1 Every Intl and locale call in the apps

| App | File:line | Call | Purpose | If it fails |
|---|---|---|---|---|
| both | `lib/zones.ts:31` | `Intl.DateTimeFormat().resolvedOptions().timeZone` | the phone's zone | `null` (`:33-35`); callers fall back to the profile zone or `HOME_ZONE` |
| both | `lib/zones.ts:41-49` | `new Intl.DateTimeFormat('en-GB', { timeZone, year, month, day, hour, minute: 'numeric', hourCycle: 'h23' }).formatToParts(at)` | a zone's wall clock | `null` (`:53-55`); `zonedParts` then uses the phone's clock (`:104-114`) |
| both | `lib/zones.ts:93` | `Intl.supportedValuesOf('timeZone')` | all zones | `COMMON_ZONES` (12) |
| client | `lib/trainer-week.ts:142-150` | same as `zones.ts:41-49` | trainer's offset | |
| client | `lib/trainers.ts:86` | `localeCompare(b, undefined, { sensitivity: 'base' })` | sort trainers by name | |
| client | `lib/trainers.ts:129,139`, `app/(app)/trainers/index.tsx:156`, `lib/plan.ts:206` | `localeCompare(b)` | sort towns, names | |
| both | `components/announcement-banner.tsx:45`, `lib/notices.tsx:104` | `localeCompare` on ISO time strings | newest first | |

There is no `toLocaleString`, `toLocaleDateString`, `toLocaleTimeString`, `Intl.NumberFormat`, `Intl.PluralRules`,
`Intl.RelativeTimeFormat`, `Intl.ListFormat` or `Intl.DisplayNames` in either app.

### 7.2 Engine facts read from files

| Fact | Source |
|---|---|
| React Native 0.86.3, Expo SDK 57 | `apps/coach/package.json`, `apps/client/package.json` |
| Hermes versions: legacy 0.17.0, V1 250829098.0.17 | `apps/coach/node_modules/react-native/sdks/hermes-engine/version.properties` |
| Android uses Hermes V1 unless `hermesV1Enabled` is set false | `apps/coach/node_modules/@react-native/gradle-plugin/react-native-gradle-plugin/src/main/kotlin/com/facebook/react/utils/ProjectUtils.kt:32,79-86` |
| iOS uses Hermes V1 unless `RCT_HERMES_V1_ENABLED=0` | `apps/coach/node_modules/react-native/scripts/react_native_pods.rb:99-101` |
| Android minimum SDK 24 (Android 7.0) | `apps/coach/node_modules/react-native/gradle/libs.versions.toml:3` |
| Neither `app.json` sets `jsEngine`; neither app has `expo-build-properties`, `expo-localization`, `@formatjs/*`, `date-fns`, `dayjs`, `luxon` or `libphonenumber-js` | `apps/coach/app.json`, `apps/client/app.json`, both `package.json` |
| Both apps have a web target (`react-native-web` ~0.21.0, script `"web": "expo start --web"`), where the browser's `Intl` is used | `apps/coach/package.json:47,62`, `apps/client/package.json:47,62`, `app.json:25` |

### 7.3 What I know about Hermes Intl (not checked in this sandbox)

From Hermes's own documentation of its Intl support, as I know it:

- Hermes before V1 implements `Intl.Collator`, `Intl.DateTimeFormat` (with `formatToParts` and `resolvedOptions`),
  `Intl.NumberFormat` (with `formatToParts`), `Intl.getCanonicalLocales`, `supportedLocalesOf`, and the
  `toLocale*` and `localeCompare` methods. On Android it calls the platform (`android.icu` on API 24 and later); on
  iOS it calls Foundation, and the iOS side has been the less complete of the two.
- It does not implement `Intl.PluralRules`, `Intl.RelativeTimeFormat`, `Intl.ListFormat`, `Intl.DisplayNames`,
  `Intl.Locale`, `Intl.Segmenter` or `Intl.supportedValuesOf`.
- On Android, some `Intl.NumberFormat` options (compact notation, `unit` style, `signDisplay`) need API 30, because
  they use `android.icu.number`. The apps run from API 24.
- Time-zone rules come from the phone's operating system, so they are as new as the phone's updates.
- I do not know what Hermes V1 (the default here) changes in Intl.

DECISIONS.md already records that Hermes's Intl is incomplete on Android and that phone-only checks cannot run in
this sandbox.

### 7.4 Questions only a real phone can answer

For each of Android (one phone on API 24-29 and one on API 30 or later) and iPhone, on the Hermes V1 build:

1. Does `Intl.DateTimeFormat().resolvedOptions().timeZone` return the phone's IANA zone (`lib/zones.ts:31`)?
2. Does `formatToParts` with `timeZone` set to a zone other than the phone's return numeric `year`, `month`, `day`,
   `hour`, `minute` parts, and does `hourCycle: 'h23'` give 0 at midnight (`lib/zones.ts:41-51`,
   `lib/trainer-week.ts:142-150`)? If not, `zonedParts` silently uses the phone's own clock (`lib/zones.ts:104-114`).
3. Is `Intl.supportedValuesOf` present (`lib/zones.ts:93`)? If not, a search in the time-zone picker can only
   find the 12 `COMMON_ZONES` (`components/time-zone-sheet.tsx:26`).
4. Does `localeCompare(..., { sensitivity: 'base' })` ignore accents and case (`lib/trainers.ts:86`)?
5. Which Intl objects and options exist at all on Hermes V1, and with which locale data.

## 8. Server side

### 8.1 Push notification texts (SQL, English)

| Where | What |
|---|---|
| `supabase/migrations/20261012090000_round4_notifications.sql:204-216` | `push_when`: `to_char(l, 'Dy FMDD Mon')`, ' YYYY' when not this year, `' at '`, `to_char(l, 'HH24:MI')` → 'Fri 9 Oct at 07:00' |
| `round4_notifications.sql:220-231` | `push_day`: `'FMDD Mon'` (+ year) → '12 Oct' |
| `round4_notifications.sql:235-243` | `push_in_quiet`: quiet hours on the zone's clock |
| `round4_notifications.sql:38` | `push_devices.time_zone` |
| `round4_notifications.sql:418,477` | `push_render`: zone is the device's, then the profile's, then 'Africa/Johannesburg' |
| `round4_notifications.sql:611-690` | 'New booking', 'X booked Fri 9 Oct at 07:00.', 'X asked for ... Approve or decline.', 'X cancelled ...', 'X approved ...', 'X can’t do ... Pick another time.', 'X booked you in for ...', 'X moved your session to ...', 'X updated your session on ...' |
| `round4_notifications.sql:697-718` | 'X booked you in every Tuesday at 07:00, from 12 Oct.' (`to_char(..., 'FMDay')`, `'HH24:MI'`); 'X booked you in for N sessions, from 12 Oct.'; 'X changed N of your sessions.' |
| `round4_notifications.sql:730-732` | 'X added a pack of N session(s).' (plural in SQL) |
| `round4_notifications.sql:512` | 'N new messages' |
| `round4_notifications.sql:1211-1212` | default quiet hours 22:00 to 06:00 |
| `round4_notifications.sql:1071-1117` | `register_push_device(..., p_time_zone)` |
| `supabase/functions/send-push/send.ts:5` | delivers the words the database wrote; formats nothing itself |

Postgres `to_char` patterns `Dy`, `Mon`, `Day`, `Month` give English names; the `TM` prefix that would translate
them is not used anywhere.

### 8.2 Calendar feed

| Where | What |
|---|---|
| `supabase/functions/calendar-feed/feed.ts:94-102` | `utc()`: times as `20261012T050000Z` |
| `feed.ts:140-172` | `toIcs`: `DTSTART`/`DTEND` in UTC, `X-WR-TIMEZONE` from the profile, `PRODID:-//Voltrix//Calendar link//EN` |
| `feed.ts:23-25` | English error texts |
| `supabase/migrations/20261011120000_round3.sql:3062-3127` | `calendar_feed`: summaries 'Training with {first name}' (client side), client first name and last initial with '.' or 'Busy' (trainer side), location 'Video call in Voltrix', calendar name 'Voltrix Coach' or 'Voltrix' |

### 8.3 Other dated texts written by SQL

| Where | What |
|---|---|
| `supabase/migrations/20261015090000_owner_centre.sql:2955-2973` | warning notice: '... your account will be suspended from 25 October 2026.' (`'FMDD FMMonth YYYY'`) |
| `owner_centre.sql:3147,3194-3195` | 'Your free access ends on 10 November 2026' |
| `owner_centre.sql:2966-2967,3166,3219` | "today" in the person's zone, else Johannesburg |
| `round3.sql:1676-1709` | `slots_for` returns `local_time` as `to_char(make_time(...), 'HH24:MI')`; shown as is in client `app/(app)/book.tsx:555` |
| `supabase/migrations/20261016090000_ghost_and_week.sql:262-268,359,379` | `utc_text` 'YYYY-MM-DD"T"HH24:MI:SS"Z"' and 'YYYY-MM-DD' (machine formats) |

### 8.4 Defaults and week rules in the database

| Where | What |
|---|---|
| `supabase/migrations/20261010120000_round2.sql:40,42` | `profiles.country` default 'ZA', `profiles.currency` default 'ZAR' |
| `round2.sql:102`; `round3.sql:508,551` | session and pack currency default to the trainer's, else 'ZAR' |
| `round3.sql:40,44` | `profiles.time_zone` default 'Africa/Johannesburg'; comment "South Africa has no daylight saving" |
| `round3.sql:51-68` | a zone must be in `pg_timezone_names`; English error (`:59`); the check is skipped for Johannesburg (`:67-68`) |
| `round3.sql:414,546,628` | `coalesce(tz, 'Africa/Johannesburg')` |
| `supabase/migrations/20261009220000_training_progress_habits.sql:191` | check-in `week_start` must be a Monday |
| `round2.sql:579,965,1439` | plan assignments start on a Monday |
| `round3.sql:694,794,864,1600,1621,1701`; `ghost_and_week.sql:347,365` | weekdays as ISO numbers (Monday 1) |
| `round2.sql:908` | 'Pick days from Monday to Sunday.' |
| `supabase/migrations/20261016230000_inbox_stamps_utc.sql:10-18` | the Supabase database zone is UTC; two functions pin `timezone = 'UTC'` |
| `round3.sql:3283`; `supabase/migrations/20261011130000_terms.sql:410` | cron comments in South African time |

### 8.5 Phone numbers in SQL

| Where | What |
|---|---|
| `owner_centre.sql:142-174` | `private.norm_phone`: E.164; '00' → '+'; a national number '0' + 9 digits, '27' + 9 digits, or 9 digits starting 6-8 becomes +27 (`:159-164`); comment: "still read as South African until the apps ask for the country" (`:145`) |
| `owner_centre.sql:199-207` | `private.mask_phone`: first 3 characters, ' ••• ••• ', last 4 ('+27 ••• ••• 4567'), whatever the length of the country code |
| `owner_centre.sql:680,901,948-950,987,2240-2241,2388,2414,2508` | used only for blocking numbers (hashes), not for display to users |

### 8.6 SQL error sentences with numbers, amounts or durations

| Where | Sentence |
|---|---|
| `round3.sql:566` | 'This pack has % sessions ...' |
| `round3.sql:766,841` | '5 minutes to 10 hours' |
| `round3.sql:772` | 'Enter a price up to 100 000.' |
| `round3.sql:783` | '53 weeks' |
| `round3.sql:1080,1083,1086` | '1 000 000', '3 years' |
| `round3.sql:2388-2397` | 'You've sent 3 requests today. Try again tomorrow.' (the rule at `:2312` is a rolling 24 hours), '30 days' |

### 8.7 Edge functions

| Where | What |
|---|---|
| `supabase/functions/send-email/handler.ts:244-245,434,477` | 'Your Voltrix code: N', 'It works for 10 minutes.', `<html lang="en">` |
| `supabase/functions/owner-actions/handler.ts:99,332` | ban length as `${hours}h` for the auth API (not shown to users) |
| `supabase/functions/send-push/send.ts:5` | no formatting |

## 9. Site, legal scripts and store

| Where | What |
|---|---|
| `site/lib/legal.mjs:23-39` | own `MONTHS` and `versionDate` ('13 October 2026'), same output as the apps' `versionDate` |
| `scripts/legal/lib/model.mjs:69,81-88` | own `MONTHS` and `versionDay` |
| `site/build.mjs:123` | `new Date().getUTCFullYear()` for the footer year |
| `site/src/invite.js` | language picker through `?l=`; client `lib/invite-link.ts:21-47,88-100` and `lib/pending-invite.ts:58` read it |
| `store/countries.md:7` | both apps listed in South Africa only for now |

## Appendix: every call of each helper

Made by the call-site script described above. "both" rows are files identical in the two apps, counted once.
Lines inside helper files are calls from other helpers (for example `lib/format.ts:31` is `time24` inside
`timeRange`). Where two functions share a name, the rows of both are together, and the heading says so.

Totals: 75 helpers, 685 call lines ("both" files counted once).

| Group | Helpers | Call lines |
|---|---|---|
| Dates and times | 24 | 305 |
| Relative times and durations | 21 | 88 |
| Money (coach) | 7 | 81 |
| Numbers and units | 16 | 168 |
| Time zones | 5 | 37 |
| Phone numbers | 2 | 6 |

### A.1 Dates and times

#### `time24`: 31 calls

Defined at both `lib/format.ts:25`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/calendar.tsx` | 354, 357 |
| coach | `app/(app)/earnings.tsx` | 474 |
| coach | `app/(app)/sessions/[id].tsx` | 106, 503 |
| coach | `components/client-overview.tsx` | 841 |
| both | `components/hold-screen.tsx` | 82, 102 |
| both | `components/owner/activity.tsx` | 233 |
| both | `components/owner/content-list.tsx` | 104 |
| both | `components/owner/controls.tsx` | 236 |
| both | `components/owner/numbers.tsx` | 80 |
| both | `components/owner/parts.tsx` | 52 |
| coach | `components/request-rows.tsx` | 52, 86 |
| coach | `components/request-sheet.tsx` | 103, 167 |
| coach | `components/session-form.tsx` | 498 |
| coach | `components/to-mark-sheet.tsx` | 128 |
| coach | `components/update-row.tsx` | 22 |
| both | `lib/chat.ts` | 254 |
| both | `lib/format.ts` | 31 |
| coach | `lib/sessions.ts` | 125, 137 |
| client | `app/(app)/book.tsx` | 215, 333 |
| client | `components/answer-notice.tsx` | 97 |
| client | `components/cancelled-notice.tsx` | 57 |
| client | `components/session-sheet.tsx` | 172 |
| client | `lib/days.ts` | 33 |
| client | `lib/sessions.ts` | 105 |

#### `timeRange`: 15 calls

Defined at both `lib/format.ts:30`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/calendar.tsx` | 363 |
| coach | `app/(app)/(tabs)/index.tsx` | 950, 974 |
| coach | `app/(app)/sessions/[id].tsx` | 547 |
| coach | `components/client-overview.tsx` | 821, 830 |
| coach | `components/request-rows.tsx` | 20 |
| coach | `components/request-sheet.tsx` | 130 |
| coach | `components/to-mark-sheet.tsx` | 126 |
| client | `app/(app)/(tabs)/index.tsx` | 810, 956, 975 |
| client | `app/(app)/(tabs)/plan.tsx` | 829 |
| client | `components/session-sheet.tsx` | 134 |
| client | `components/waiting-sheet.tsx` | 79 |

#### `longDate`: 25 calls

Defined at both `lib/format.ts:35`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/calendar.tsx` | 205, 232 |
| coach | `app/(app)/(tabs)/index.tsx` | 602 |
| coach | `app/(app)/news.tsx` | 36 |
| coach | `app/(app)/sessions/[id].tsx` | 395, 396 |
| coach | `components/booking-preview-sheet.tsx` | 101 |
| coach | `components/client-overview.tsx` | 809, 821, 825 |
| coach | `components/client-plan.tsx` | 650 |
| coach | `components/day-pick-sheet.tsx` | 109 |
| both | `components/owner/activity.tsx` | 228 |
| both | `components/owner/parts.tsx` | 458, 515 |
| coach | `components/request-sheet.tsx` | 128 |
| both | `lib/food.ts` | 247 |
| coach | `lib/sessions.ts` | 144 |
| client | `app/(app)/(tabs)/index.tsx` | 598 |
| client | `app/(app)/(tabs)/nutrition.tsx` | 201 |
| client | `app/(app)/(tabs)/plan.tsx` | 366, 530 |
| client | `components/trainer-week.tsx` | 226, 318 |
| client | `lib/sessions.ts` | 112 |

#### `shortDate`: 46 calls

Defined at both `lib/format.ts:41`; both `components/line-chart.tsx:35` is a local function with the same name.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/clients/[id]/money.tsx` | 311 |
| coach | `app/(app)/earnings.tsx` | 468 |
| coach | `app/(app)/sessions/[id].tsx` | 106, 503 |
| coach | `components/client-plan.tsx` | 225, 492, 532, 648 |
| coach | `components/give-program-sheet.tsx` | 408, 441, 498, 555, 560 |
| both | `components/hold-screen.tsx` | 82, 102 |
| both | `components/line-chart.tsx` | 184, 188 |
| coach | `components/mark-paid-sheet.tsx` | 30 |
| both | `components/owner/announcements.tsx` | 118, 121, 241, 245 |
| both | `components/owner/parts.tsx` | 52, 56 |
| coach | `components/request-rows.tsx` | 20, 52, 86 |
| coach | `components/request-sheet.tsx` | 103 |
| coach | `components/session-form.tsx` | 498 |
| coach | `components/session-row.tsx` | 111 |
| coach | `components/to-mark-sheet.tsx` | 126, 128 |
| coach | `components/update-row.tsx` | 22 |
| both | `lib/chat.ts` | 270 |
| client | `app/(app)/(tabs)/index.tsx` | 810 |
| client | `app/(app)/(tabs)/plan.tsx` | 461, 539, 829 |
| client | `app/(app)/book.tsx` | 215, 333 |
| client | `components/answer-notice.tsx` | 97 |
| client | `components/cancelled-notice.tsx` | 57 |
| client | `components/session-row.tsx` | 54 |
| client | `components/session-sheet.tsx` | 134, 172 |
| client | `components/waiting-sheet.tsx` | 79 |

#### `dayMonth`: 76 calls

Defined at two functions: both `lib/format.ts:47` ('18 October', from a Date) and `lib/days.ts:9` in each app ('9 Oct', from 'YYYY-MM-DD').

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/calendar.tsx` | 188 |
| coach | `app/(app)/(tabs)/index.tsx` | 576 |
| coach | `app/(app)/clients/[id]/health.tsx` | 149, 183, 184, 189 |
| coach | `app/(app)/clients/[id]/money.tsx` | 63, 277 |
| coach | `app/(app)/sessions/[id].tsx` | 278, 681, 719 |
| coach | `components/client-overview.tsx` | 286, 384, 386, 520, 608, 880 |
| coach | `components/client-progress.tsx` | 170, 171, 178, 209, 217, 227, 281, 291, 452, 483 |
| coach | `components/client-training-log.tsx` | 146, 152, 283, 289 |
| coach | `components/give-program-sheet.tsx` | 453 |
| both | `components/legal/terms-notes.tsx` | 13 |
| coach | `components/pack-sheet.tsx` | 170 |
| coach | `components/pay-sheet.tsx` | 133 |
| coach | `components/photo-viewer.tsx` | 45, 85 |
| coach | `components/repeat-sheet.tsx` | 31, 88, 103, 137, 152, 174 |
| coach | `components/session-form.tsx` | 412, 421, 422 |
| coach | `components/subscribe-view.tsx` | 66 |
| client | `app/(app)/(tabs)/plan.tsx` | 475, 856, 861 |
| client | `app/(app)/health.tsx` | 224 |
| client | `app/(app)/progress/check-in.tsx` | 123, 281, 301 |
| client | `app/(app)/progress/index.tsx` | 231, 251, 285, 293, 611, 628, 662 |
| client | `app/(app)/progress/photos.tsx` | 194, 277, 329, 414 |
| client | `app/(app)/settings/trainer/[id].tsx` | 177 |
| client | `app/(app)/trainers/[id].tsx` | 519 |
| client | `app/(app)/workouts/history.tsx` | 182, 205, 218 |
| client | `components/day-strip.tsx` | 46 |
| client | `components/exercise-card.tsx` | 45 |
| client | `components/photo-viewer.tsx` | 51, 67 |
| client | `components/trainer-week.tsx` | 261 |
| client | `lib/settings-rows.ts` | 92 |

#### `monthYear`: 7 calls

Defined at both `lib/format.ts:52`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/clients/[id]/sessions.tsx` | 133 |
| coach | `app/(app)/earnings.tsx` | 68, 226 |
| coach | `components/client-overview.tsx` | 680 |
| coach | `components/day-pick-sheet.tsx` | 81 |
| both | `components/owner/parts.tsx` | 430 |
| client | `app/(app)/(tabs)/plan.tsx` | 306 |

#### `dayMonthShort`: 36 calls

Defined at both `lib/format.ts:57`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/calendar.tsx` | 189 |
| coach | `app/(app)/earnings.tsx` | 71, 72 |
| coach | `components/client-plan.tsx` | 60, 61 |
| both | `components/line-chart.tsx` | 36 |
| coach | `components/mark-paid-sheet.tsx` | 29 |
| both | `components/owner/activity.tsx` | 96 |
| both | `components/owner/blocked.tsx` | 56 |
| both | `components/owner/content-list.tsx` | 104 |
| both | `components/owner/parts.tsx` | 78, 80, 228 |
| both | `components/owner/people-list.tsx` | 259 |
| both | `components/owner/person-sheets.tsx` | 253, 347, 683 |
| both | `components/owner/person-view.tsx` | 318, 352, 392, 393, 604, 619 |
| both | `components/owner/remove-sheet.tsx` | 233 |
| coach | `components/pack-sheet.tsx` | 207 |
| coach | `components/paid-on.tsx` | 36 |
| coach | `components/sell-pack-sheet.tsx` | 244 |
| coach | `components/session-form.tsx` | 471 |
| both | `lib/chat.ts` | 278 |
| coach | `lib/days.ts` | 10, 16 |
| both | `lib/format.ts` | 94 |
| coach | `lib/paid.ts` | 97 |
| client | `components/session-row.tsx` | 79 |
| client | `lib/days.ts` | 10, 16 |

#### `weekdayShort`: 11 calls

Defined at both `lib/format.ts:62`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/calendar.tsx` | 244 |
| coach | `components/client-nutrition.tsx` | 492 |
| coach | `lib/days.ts` | 16, 21 |
| both | `lib/format.ts` | 43 |
| client | `components/day-strip.tsx` | 80 |
| client | `components/session-row.tsx` | 54, 73 |
| client | `components/trainer-week.tsx` | 280 |
| client | `lib/days.ts` | 16, 28 |

#### `weekdayLong`: 4 calls

Defined at both `lib/format.ts:67`.

| App | File | Lines |
|---|---|---|
| coach | `components/client-overview.tsx` | 841 |
| both | `lib/chat.ts` | 269 |
| client | `components/day-strip.tsx` | 46 |
| client | `components/trainer-week.tsx` | 261 |

#### `weekdayDayMonth`: 7 calls

Defined at `lib/days.ts:14` in each app.

| App | File | Lines |
|---|---|---|
| coach | `components/client-training-log.tsx` | 220 |
| client | `app/(app)/progress/photos.tsx` | 349 |
| client | `app/(app)/workouts/history.tsx` | 252 |
| client | `app/(app)/workouts/live.tsx` | 661 |
| client | `app/(app)/workouts/log/[id].tsx` | 139 |
| client | `components/today-card.tsx` | 294 |
| client | `lib/days.ts` | 23 |

#### `weekdayOf`: 3 calls

Defined at two functions: coach `lib/days.ts:20` ('Thu'); client `lib/plan-dates.ts:34` (1 to 7).

| App | File | Lines |
|---|---|---|
| coach | `components/client-habits.tsx` | 177 |
| client | `lib/plan-dates.ts` | 40, 84 |

#### `relativeDay`: 1 call

Defined at client `lib/days.ts:20`.

| App | File | Lines |
|---|---|---|
| client | `components/day-switcher.tsx` | 35 |

#### `weekdayLetter`: 1 call

Defined at client `lib/days.ts:27`.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/habits.tsx` | 494 |

#### `clockTime`: 1 call

Defined at client `lib/days.ts:32`.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/workouts/log/[id].tsx` | 139 |

#### `formatDay`: 7 calls

Defined at coach `lib/sessions.ts:141`; client `lib/sessions.ts:109`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/calendar.tsx` | 288 |
| coach | `app/(app)/sessions/[id].tsx` | 534, 601 |
| coach | `components/session-form.tsx` | 637 |
| coach | `components/session-row.tsx` | 94, 110 |
| client | `app/(app)/(tabs)/index.tsx` | 944 |

#### `formatTime`: 7 calls

Defined at coach `lib/sessions.ts:136`; client `lib/sessions.ts:104`.

| App | File | Lines |
|---|---|---|
| coach | `components/session-form.tsx` | 669 |
| coach | `components/session-row.tsx` | 75, 79, 94 |
| coach | `lib/reminders.ts` | 49 |
| client | `components/session-row.tsx` | 45 |
| client | `lib/reminders.ts` | 48 |

#### `dayTitle`: 5 calls

Defined at both `lib/food.ts:242`; coach `app/(app)/news.tsx:33` is a local function with the same name.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/news.tsx` | 206 |
| coach | `components/client-nutrition.tsx` | 472, 475, 498 |
| client | `app/(app)/(tabs)/nutrition.tsx` | 162 |

#### `dayLabel`: 3 calls

Defined at both `lib/chat.ts:262`.

| App | File | Lines |
|---|---|---|
| both | `app/(app)/chat/[id].tsx` | 442, 443 |
| both | `lib/chat.ts` | 275 |

#### `shortWhen`: 1 call

Defined at both `lib/chat.ts:274`.

| App | File | Lines |
|---|---|---|
| both | `components/chat-list.tsx` | 138 |

#### `versionDate`: 6 calls

Defined at both `lib/terms.tsx:100`.

| App | File | Lines |
|---|---|---|
| both | `components/legal/legal-document.tsx` | 233 |
| both | `components/legal/terms-gate.tsx` | 148, 169 |
| both | `components/legal/terms-notes.tsx` | 27, 48 |
| both | `components/legal/update-app.tsx` | 58 |

#### `weekdayName`: 7 calls

Defined at coach `lib/repeat-rules.ts:42`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/sessions/[id].tsx` | 567, 740 |
| coach | `app/(app)/sessions/new.tsx` | 83 |
| coach | `app/(app)/settings/booking.tsx` | 297, 304 |
| coach | `components/hours-sheet.tsx` | 104 |
| coach | `components/repeat-sheet.tsx` | 135 |

#### `repeatLabel`: 2 calls

Defined at coach `lib/repeat-rules.ts:37`.

| App | File | Lines |
|---|---|---|
| coach | `components/session-form.tsx` | 430, 471 |

#### `dayHours`: 3 calls

Defined at coach `lib/hours.ts:64`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/settings/booking.tsx` | 300, 302, 304 |

#### `hoursSummary`: 0 calls

Defined at coach `lib/hours.ts:71`.

No calls.

### A.2 Relative times and durations

#### `relative`: 2 calls

Defined at both `lib/format.ts:72`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/index.tsx` | 965 |
| client | `app/(app)/(tabs)/index.tsx` | 944 |

#### `ago`: 14 calls

Defined at both `lib/format.ts:84`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/sessions/[id].tsx` | 752 |
| both | `components/calendar-link-page.tsx` | 224 |
| both | `components/notices-list.tsx` | 98 |
| both | `components/owner/reports.tsx` | 214, 217, 441, 487 |
| coach | `components/person-sheet.tsx` | 190 |
| coach | `components/request-rows.tsx` | 109 |
| coach | `components/request-sheet.tsx` | 141 |
| client | `app/(app)/(tabs)/index.tsx` | 812 |
| client | `app/(app)/(tabs)/plan.tsx` | 826 |
| client | `app/(app)/trainers/[id].tsx` | 490 |
| client | `components/waiting-sheet.tsx` | 82 |

#### `timeAgo`: 6 calls

Defined at coach `lib/posts.ts:69`; client `lib/posts.ts:68`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/stories/[author].tsx` | 286 |
| both | `components/comments-sheet.tsx` | 615 |
| both | `components/likers-sheet.tsx` | 77 |
| both | `components/reel-view.tsx` | 145 |
| client | `app/(app)/stories/[author].tsx` | 298 |
| client | `app/(app)/trainers/[id].tsx` | 412 |

#### `waitedFor`: 2 calls

Defined at coach `lib/needs-you.ts:89`.

| App | File | Lines |
|---|---|---|
| coach | `components/client-overview.tsx` | 869 |
| coach | `lib/needs-you.ts` | 132 |

#### `minutesSeconds`: 1 call

Defined at both `lib/format.ts:98`.

| App | File | Lines |
|---|---|---|
| both | `components/email-code.tsx` | 308 |

#### `durationWords`: 9 calls

Defined at two functions: coach `lib/hours.ts:93`; client `lib/trainer-week.ts:263`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/settings/booking.tsx` | 86, 325, 358, 414, 444 |
| coach | `components/booking-preview-sheet.tsx` | 122 |
| client | `lib/trainer-week.ts` | 287, 307, 308 |

#### `durationLabel`: 5 calls

Defined at coach `lib/progress.ts:204`; client `lib/workout-log.ts:138`.

| App | File | Lines |
|---|---|---|
| coach | `components/client-training-log.tsx` | 220 |
| client | `app/(app)/workouts/history.tsx` | 253 |
| client | `app/(app)/workouts/live.tsx` | 542, 673 |
| client | `app/(app)/workouts/log/[id].tsx` | 140 |

#### `formatSeconds`: 2 calls

Defined at both `lib/chat.ts:201`.

| App | File | Lines |
|---|---|---|
| both | `app/(app)/call.tsx` | 758 |
| both | `lib/chat.ts` | 198 |

#### `callLabel`: 2 calls

Defined at both `lib/chat.ts:210`.

| App | File | Lines |
|---|---|---|
| both | `app/(app)/chat/[id].tsx` | 745 |
| both | `lib/chat.ts` | 238 |

#### `leadLabel`: 7 calls

Defined at coach `lib/reminders.ts:34`; client `lib/reminders.ts:33`.

| App | File | Lines |
|---|---|---|
| both | `components/reminder-offer.tsx` | 17 |
| coach | `components/settings-parts.tsx` | 162 |
| coach | `lib/reminders.ts` | 48 |
| coach | `lib/settings-rows.ts` | 85 |
| client | `components/settings-parts.tsx` | 367 |
| client | `lib/reminders.ts` | 47 |
| client | `lib/settings-rows.ts` | 116 |

#### `restLabel`: 3 calls

Defined at both `lib/units.ts:135`; coach `app/(app)/workouts/[id].tsx:48` is a local function with the same name.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/workouts/[id].tsx` | 86 |
| client | `app/(app)/workouts/[id].tsx` | 298 |
| client | `components/exercise-card.tsx` | 55 |

#### `formatSleep`: 4 calls

Defined at both `lib/units.ts:111`.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/habits.tsx` | 267, 301 |
| client | `components/today-card.tsx` | 102, 103 |

#### `trialLeft`: 3 calls

Defined at coach `lib/access.ts:62`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/index.tsx` | 575 |
| coach | `components/settings-parts.tsx` | 68 |
| coach | `components/subscribe-view.tsx` | 77 |

#### `freeDaysLeft`: 2 calls

Defined at coach `lib/access.ts:15`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/index.tsx` | 572 |
| coach | `components/subscribe-view.tsx` | 74 |

#### `cancelLabel`: 1 call

Defined at client `lib/book-times.ts:43`.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/book.tsx` | 328 |

#### `bookLabel`: 1 call

Defined at client `lib/book-times.ts:36`.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/book.tsx` | 472 |

#### `weeksLabel`: 8 calls

Defined at coach `lib/programs.ts:101`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/programs.tsx` | 283, 294 |
| coach | `app/(app)/programs/[id].tsx` | 438, 460 |
| coach | `app/(app)/programs/new.tsx` | 58 |
| coach | `components/give-program-sheet.tsx` | 196, 471, 555 |

#### `daysLabel`: 4 calls

Defined at coach `lib/plans.ts:39`; client `lib/plan.ts:129`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/programs/[id].tsx` | 351 |
| coach | `app/(app)/templates/[slug].tsx` | 286 |
| client | `app/(app)/(tabs)/plan.tsx` | 570 |
| client | `app/(app)/workouts/[id].tsx` | 198 |

#### `daysLabelShort`: 6 calls

Defined at coach `lib/programs.ts:105`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/programs.tsx` | 283, 294 |
| coach | `app/(app)/programs/[id].tsx` | 342 |
| coach | `components/give-program-sheet.tsx` | 196, 471, 556 |

#### `templateSubtitle`: 3 calls

Defined at coach `lib/templates.ts:75`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/programs.tsx` | 368 |
| coach | `components/add-to-plan-sheet.tsx` | 338 |
| coach | `components/give-program-sheet.tsx` | 217 |

#### `yearsLabel`: 3 calls

Defined at client `lib/trainers.ts:65`.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/trainers/[id].tsx` | 242 |
| client | `app/(app)/trainers/index.tsx` | 332 |
| client | `components/trainer-circle.tsx` | 31 |

### A.3 Money (coach)

#### `formatMoney`: 38 calls

Defined at coach `lib/money.ts:63`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/index.tsx` | 475, 839 |
| coach | `app/(app)/clients/[id]/index.tsx` | 251, 553 |
| coach | `app/(app)/clients/[id]/money.tsx` | 212, 219, 223, 248, 282, 315, 333 |
| coach | `app/(app)/earnings.tsx` | 303, 316, 321, 334, 345, 360, 375, 392 |
| coach | `app/(app)/needs-you.tsx` | 38 |
| coach | `app/(app)/owed.tsx` | 91, 112, 126 |
| coach | `app/(app)/sessions/[id].tsx` | 962 |
| coach | `app/(app)/settings/prices.tsx` | 299 |
| coach | `components/client-overview.tsx` | 209, 256, 319 |
| coach | `components/mark-paid-sheet.tsx` | 107, 128, 148, 151 |
| coach | `components/pack-sheet.tsx` | 198 |
| coach | `components/price-sheet.tsx` | 81 |
| coach | `components/sell-pack-sheet.tsx` | 235 |
| coach | `components/session-form.tsx` | 408 |
| coach | `lib/money.ts` | 89, 145 |

#### `spokenMoney`: 5 calls

Defined at coach `lib/money.ts:69`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/(tabs)/index.tsx` | 842 |
| coach | `app/(app)/earnings.tsx` | 302, 488 |
| coach | `components/client-overview.tsx` | 261, 600 |

#### `parseMoney`: 7 calls

Defined at coach `lib/money.ts:78`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/sessions/[id].tsx` | 918 |
| coach | `app/(app)/settings/prices.tsx` | 74 |
| coach | `components/pack-sheet.tsx` | 102 |
| coach | `components/price-field.tsx` | 32 |
| coach | `components/price-sheet.tsx` | 53 |
| coach | `components/sell-pack-sheet.tsx` | 163 |
| coach | `components/session-form.tsx` | 318 |

#### `moneyInput`: 14 calls

Defined at coach `lib/money.ts:125`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/sessions/[id].tsx` | 914, 963 |
| coach | `app/(app)/settings/prices.tsx` | 58 |
| coach | `components/pack-sheet.tsx` | 80 |
| coach | `components/price-field.tsx` | 33 |
| coach | `components/price-sheet.tsx` | 50, 93 |
| coach | `components/sell-pack-sheet.tsx` | 94, 155, 160, 229 |
| coach | `components/session-form.tsx` | 162, 321, 832 |

#### `priceLabel`: 7 calls

Defined at coach `lib/money.ts:143`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/earnings.tsx` | 473 |
| coach | `app/(app)/sessions/[id].tsx` | 482, 823 |
| coach | `app/(app)/settings/prices.tsx` | 276, 280 |
| coach | `components/session-row.tsx` | 59 |
| coach | `lib/settings-rows.ts` | 116 |

#### `currencySymbol`: 2 calls

Defined at coach `lib/money.ts:46`.

| App | File | Lines |
|---|---|---|
| coach | `components/price-field.tsx` | 36 |
| coach | `lib/money.ts` | 81 |

#### `currencyOf`: 8 calls

Defined at coach `lib/money.ts:42`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/clients/[id]/money.tsx` | 219 |
| coach | `app/(app)/settings/prices.tsx` | 109, 112, 214, 217 |
| coach | `components/mark-paid-sheet.tsx` | 211 |
| coach | `lib/money.ts` | 47, 64 |

### A.4 Numbers and units

#### `formatNumber`: 65 calls

Defined at two functions: `lib/units.ts:37` (decimals, used for units) and `lib/food.ts:191` (whole numbers), both in each app.

| App | File | Lines |
|---|---|---|
| coach | `components/client-habits.tsx` | 65, 67, 68 |
| coach | `components/client-nutrition.tsx` | 512, 552 |
| coach | `components/client-progress.tsx` | 182, 187, 220, 249, 252, 253 |
| coach | `components/client-training-log.tsx` | 189, 287, 288 |
| both | `components/day-summary.tsx` | 44 |
| both | `lib/food.ts` | 196 |
| coach | `lib/progress.ts` | 183 |
| coach | `lib/units.ts` | 63, 69, 70, 76, 101, 102, 121, 131 |
| client | `app/(app)/(tabs)/nutrition.tsx` | 381 |
| client | `app/(app)/habits.tsx` | 78, 79, 192, 226, 229, 230, 234, 235, 239, 240, 255 |
| client | `app/(app)/progress/index.tsx` | 250, 260, 263, 437, 460, 463 |
| client | `app/(app)/workouts/history.tsx` | 214 |
| client | `app/(app)/workouts/live.tsx` | 548, 550 |
| client | `app/(app)/workouts/log/[id].tsx` | 42, 44 |
| client | `components/today-card.tsx` | 97, 98, 99, 104, 393, 397, 407 |
| client | `lib/progress.ts` | 320 |
| client | `lib/units.ts` | 63, 69, 70, 76, 101, 102, 121, 131 |
| client | `lib/workout-log.ts` | 119 |

#### `formatWeight`: 15 calls

Defined at `lib/units.ts:61` in each app.

| App | File | Lines |
|---|---|---|
| coach | `components/client-progress.tsx` | 170, 171, 177, 469 |
| coach | `components/client-training-log.tsx` | 186, 284 |
| coach | `lib/progress.ts` | 178 |
| client | `app/(app)/progress/check-in.tsx` | 287 |
| client | `app/(app)/progress/index.tsx` | 247, 288, 379 |
| client | `app/(app)/workouts/history.tsx` | 203 |
| client | `app/(app)/workouts/log/[id].tsx` | 41 |
| client | `components/exercise-card.tsx` | 38 |
| client | `lib/workout-log.ts` | 114 |

#### `formatEstimate`: 4 calls

Defined at `lib/units.ts:68` in each app.

| App | File | Lines |
|---|---|---|
| coach | `components/client-training-log.tsx` | 286 |
| coach | `lib/progress.ts` | 181 |
| client | `app/(app)/workouts/history.tsx` | 210 |
| client | `lib/workout-log.ts` | 117 |

#### `formatLength`: 3 calls

Defined at `lib/units.ts:74` in each app.

| App | File | Lines |
|---|---|---|
| coach | `components/client-progress.tsx` | 226, 233 |
| client | `app/(app)/progress/index.tsx` | 433 |

#### `formatWater`: 2 calls

Defined at `lib/units.ts:100` in each app.

| App | File | Lines |
|---|---|---|
| coach | `components/client-habits.tsx` | 62 |
| client | `app/(app)/habits.tsx` | 283 |

#### `formatSteps`: 5 calls

Defined at `lib/units.ts:120` in each app.

| App | File | Lines |
|---|---|---|
| coach | `components/client-habits.tsx` | 76 |
| client | `app/(app)/habits.tsx` | 250, 252, 292, 293 |

#### `rangeLabel`: 11 calls

Defined at three functions: `lib/units.ts:126` in each app (number ranges), coach `lib/programs.ts:110` (week ranges), coach `app/(app)/earnings.tsx:67` (local, date ranges).

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/earnings.tsx` | 100 |
| coach | `app/(app)/programs/[id].tsx` | 503, 672 |
| coach | `app/(app)/templates/[slug].tsx` | 290 |
| client | `app/(app)/habits.tsx` | 513, 613, 617, 622 |
| client | `app/(app)/progress/check-in.tsx` | 207 |
| client | `app/(app)/progress/index.tsx` | 350, 547 |

#### `weightLabel`: 2 calls

Defined at client `lib/units.ts:145`.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/workouts/[id].tsx` | 295 |
| client | `components/exercise-card.tsx` | 52 |

#### `parseNumber`: 12 calls

Defined at `lib/units.ts:21` in each app.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/habits.tsx` | 511, 543, 544, 610, 615, 619 |
| client | `app/(app)/progress/check-in.tsx` | 204 |
| client | `app/(app)/progress/index.tsx` | 342, 543 |
| client | `components/exercise-card.tsx` | 62, 301 |
| client | `lib/active-workout.ts` | 400 |

#### `trim`: 7 calls

Defined at `lib/units.ts:30` in each app.

| App | File | Lines |
|---|---|---|
| coach | `lib/units.ts` | 38, 82 |
| client | `app/(app)/habits.tsx` | 597 |
| client | `app/(app)/progress/index.tsx` | 500 |
| client | `components/exercise-card.tsx` | 65 |
| client | `lib/units.ts` | 38, 82 |

#### `weightInput`: 7 calls

Defined at `lib/units.ts:81` in each app.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/progress/check-in.tsx` | 188 |
| client | `app/(app)/progress/index.tsx` | 322, 333, 344, 374 |
| client | `lib/active-workout.ts` | 267, 514 |

#### `formatKcal`: 19 calls

Defined at both `lib/food.ts:195`.

| App | File | Lines |
|---|---|---|
| coach | `components/client-nutrition.tsx` | 244, 246, 371, 498, 534, 542 |
| both | `components/day-summary.tsx` | 28, 30, 31, 57, 79 |
| both | `components/food-sheet.tsx` | 151, 231, 233, 313, 315 |
| client | `app/(app)/(tabs)/nutrition.tsx` | 369, 387, 414 |

#### `formatGrams`: 8 calls

Defined at both `lib/food.ts:200`.

| App | File | Lines |
|---|---|---|
| both | `components/day-summary.tsx` | 111, 118 |
| both | `components/food-sheet.tsx` | 152, 153, 154, 244, 245, 246 |

#### `formatAmount`: 4 calls

Defined at both `lib/food.ts:209`.

| App | File | Lines |
|---|---|---|
| coach | `components/client-nutrition.tsx` | 542, 548 |
| client | `app/(app)/(tabs)/nutrition.tsx` | 378, 387 |

#### `servingLabel`: 1 call

Defined at both `lib/food.ts:214` (`lib/food.ts:351` is a variable with the same name).

| App | File | Lines |
|---|---|---|
| both | `components/food-sheet.tsx` | 158 |

#### `distanceLabel`: 3 calls

Defined at client `lib/trainers.ts:61`.

| App | File | Lines |
|---|---|---|
| client | `app/(app)/trainers/[id].tsx` | 243 |
| client | `app/(app)/trainers/index.tsx` | 331 |
| client | `components/trainer-circle.tsx` | 29 |

### A.5 Time zones

#### `zoneCity`: 6 calls

Defined at both `lib/zones.ts:85`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/settings/booking.tsx` | 311, 390 |
| coach | `components/session-form.tsx` | 545 |
| coach | `components/time-zone-sheet.tsx` | 40, 61 |
| client | `app/(app)/book.tsx` | 382 |

#### `sameZone`: 4 calls

Defined at both `lib/zones.ts:70`.

| App | File | Lines |
|---|---|---|
| coach | `components/session-form.tsx` | 254 |
| coach | `components/time-zone-sheet.tsx` | 58 |
| client | `app/(app)/book.tsx` | 214, 319 |

#### `deviceZone`: 6 calls

Defined at both `lib/zones.ts:29`.

| App | File | Lines |
|---|---|---|
| both | `components/report-sheet.tsx` | 101 |
| coach | `components/session-form.tsx` | 253 |
| coach | `components/time-zone-sheet.tsx` | 23 |
| both | `lib/push.ts` | 192 |
| client | `app/(app)/book.tsx` | 214, 318 |

#### `allZones`: 1 call

Defined at both `lib/zones.ts:91`.

| App | File | Lines |
|---|---|---|
| coach | `components/time-zone-sheet.tsx` | 24 |

#### `zonedParts`: 20 calls

Defined at both `lib/zones.ts:104`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/clients/[id]/health.tsx` | 46, 134, 135 |
| coach | `app/(app)/clients/[id]/money.tsx` | 73 |
| coach | `app/(app)/owed.tsx` | 21 |
| coach | `app/(app)/sessions/[id].tsx` | 401, 485 |
| coach | `app/(app)/sessions/new.tsx` | 82 |
| coach | `components/booking-preview-sheet.tsx` | 46 |
| coach | `components/doctor-ok-sheet.tsx` | 34 |
| coach | `components/mark-paid-sheet.tsx` | 54 |
| both | `components/owner/parts.tsx` | 46 |
| coach | `components/pack-sheet.tsx` | 78 |
| coach | `components/pay-sheet.tsx` | 51 |
| coach | `components/repeat-sheet.tsx` | 83 |
| coach | `components/request-sheet.tsx` | 89 |
| coach | `components/sell-pack-sheet.tsx` | 89 |
| coach | `components/session-form.tsx` | 231, 233 |
| coach | `lib/access.ts` | 55 |

### A.6 Phone numbers

#### `waNumber`: 5 calls

Defined at coach `lib/whatsapp.ts:53`.

| App | File | Lines |
|---|---|---|
| coach | `app/(app)/clients/[id]/index.tsx` | 308 |
| coach | `components/client-form.tsx` | 56 |
| coach | `components/client-overview.tsx` | 210 |
| coach | `components/invite-sheet.tsx` | 147 |
| coach | `components/person-sheet.tsx` | 70 |

#### `isPhoneNumber`: 1 call

Defined at client `lib/trainers.ts:296`.

| App | File | Lines |
|---|---|---|
| client | `components/ask-sheet.tsx` | 41 |
