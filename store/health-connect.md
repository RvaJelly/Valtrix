# Google Play: Health Connect (Voltrix, com.voltrix.client)

From PLAN.md Train H, package H1 (2026-12-17): on an Android phone the client app reads each day's step total from
Health Connect, after a consent sheet and Health Connect's own permission screen, and saves it to the person's habits.
This page lists what Ryan fills in on Play Console for it. Nothing here is submitted by any script.

Sources (opened 2026-12-17, in the research notes `research/tenten-2026-12/health.md` and `health-verify.md`):
Health Connect's "Declare access" page (developer.android.com/health-and-fitness/guides/health-connect/publish/declare-access)
and Google Play's Health apps policy (support.google.com/googleplay/android-developer/answer/12991134).

## What the app asks for

| Item | Value | Where it is set |
|---|---|---|
| Permission | `android.permission.health.READ_STEPS` (read only) | `apps/client/app.json` `android.permissions` |
| Data type | Steps (daily totals only: Health Connect's aggregate, `COUNT_TOTAL` per calendar day) | `apps/client/src/lib/health/health-connect.ts` |
| History | The last 30 days at the first connection, then the last 7 days each time; no `READ_HEALTH_DATA_HISTORY` | `apps/client/src/lib/health/days.ts` |
| Background | None: reads only while the app is open (no `READ_HEALTH_DATA_IN_BACKGROUND`) | `apps/client/src/lib/health/sync.ts` |
| Writes | None: Voltrix never writes to Health Connect | |
| Rationale screen | The main activity answers `androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE`, and the `ViewPermissionUsageActivity` alias answers `VIEW_PERMISSION_USAGE` with `HEALTH_PERMISSIONS` (Android 14 and later): added by `react-native-health-connect`'s config plugin. Both open Settings › Health, which links to the Privacy Policy: the app's own plugin turns either intent into the link `voltrix:///settings/health` in `MainActivity` (`onCreate` for a cold start, `onNewIntent` when the app is already open). | `react-native-health-connect` 5.2.0 `app.plugin.js`; `apps/client/plugins/health-rationale.js` |
| Minimum Android | Android 8 (API 26) for the app, Health Connect's floor; Health Connect itself needs Android 9 (API 28) | `apps/client/app.json` `expo-build-properties` |

## Play Console: App content › Health apps

1. Tick **Health Connect** as a feature the app uses.
2. Category: **Fitness, wellness and coaching** (Google's approved use: "personalized coaching and guidance").
3. Data type **Steps**, read access. Justification (each type is justified on its own; "Needed for app functionality"
   is not accepted):

   > Voltrix is a personal-training app. A client's trainer sets a daily step target as one of the client's habits.
   > With the client's consent, Voltrix reads the client's daily step total from Health Connect so the steps habit
   > fills in by itself, and shows it to the client and the trainers the client is linked to, beside water and sleep,
   > so the trainer can coach the client's daily activity. Voltrix reads daily totals only, never individual records,
   > and only while the app is open.

4. Privacy policy URL: the same Privacy Policy the app links from Settings › Health (it must say what is read from
   Health Connect and who it is shared with; the wording is with the conductor, see `docs/worldwide/reports/h1.md`).
5. Re-declare whenever a Health Connect data type is added or removed (H3 adds sleep, heart rate and weight).

The declaration is tied to the package name and to Play publishing. Test with a Play internal testing track; whether
a sideloaded APK from the GitHub workflow can read Health Connect before the declaration is approved is not verified.

## Play Console: Data safety (Voltrix)

`store/data-safety.md` already declares **Health and fitness › Fitness info** as collected (habits: water, steps,
sleep). With the step counter:

| Data type | Collected | Shared | Ephemeral | Required or optional | Why | What it covers |
|---|---|---|---|---|---|---|
| Health and fitness › Fitness info | Yes | No | No | Optional | App functionality | Add to the existing row: "daily step totals read from Health Connect when the person turns on step counting". |

Showing the steps to the person's own linked trainers is part of the app's service, as for every other habit
(`store/data-safety.md`, "Why nothing counts as shared"); the consent sheet asks for it explicitly before anything is
read, as Google's Health apps policy requires for health data shown to others.

## Before submitting

- `store/permissions-client.txt` needs the line `android.permission.health.READ_STEPS` (the store workflow stops on a
  permission it does not list). Not H1's file: the conductor adds it.
- The Privacy Policy needs the Health Connect paragraph (the conductor adds it through `scripts/legal`).
- On the test build, check Health Connect's privacy link once: the link in Health Connect's permission screen for
  Voltrix (and, on Android 14 and later, the one in the system's Health Connect permissions for Voltrix) should open
  Voltrix on Settings › Health. No Android build runs in this repository's checks; the plugin's lines are checked by
  a unit test and in the prebuilt `MainActivity.kt` (`docs/worldwide/reports/h1.md`).
