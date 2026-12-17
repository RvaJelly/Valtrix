import { Linking, Platform } from 'react-native';
import {
  aggregateGroupByPeriod,
  getGrantedPermissions,
  getSdkStatus,
  initialize,
  openHealthConnectSettings,
  requestPermission,
  revokeAllPermissions,
} from 'react-native-health-connect';

import { bucketDay } from './days';
import { statusFromSdk, type HealthStatus } from './state';

// Health Connect on an Android phone (PLAN H1, decisions 1 to 3), through react-native-health-connect 5.2.0. Steps
// only, read only. The iPhone and the web have their own files (health-connect.ios.ts, health-connect.web.ts), which
// answer "unavailable".

// Health Connect's own app, which Android 13 and older install from Play.
const PROVIDER = 'com.google.android.apps.healthdata';
// Health Connect needs Android 9 (API 28); before that it can never be on the phone.
const FIRST_API = 28;

const androidNineOrLater = () => Platform.OS === 'android' && Number(Platform.Version) >= FIRST_API;
// Health Connect's last answer on this phone, once asked.
let known: HealthStatus | null = null;

// Whether Health Connect could ever be on this phone: Android 9 or later, unless Health Connect has answered that it
// cannot run here. Settings shows its Health row and the page its "Get Health Connect" only then.
export function healthPossible(): boolean {
  return androidNineOrLater() && known !== 'unavailable';
}

export async function healthStatus(): Promise<HealthStatus> {
  if (!androidNineOrLater()) return 'unavailable';
  let code: number | null = null;
  try {
    code = await getSdkStatus(PROVIDER);
  } catch {
    code = null;
  }
  known = statusFromSdk(code);
  return known;
}

// Health Connect's name for the step records: a code, never shown.
const STEPS_RECORD: 'Steps' = 'Steps';
const STEPS = { accessType: 'read', recordType: STEPS_RECORD } as const;
// One bucket per calendar day (a code, never shown).
const BY_DAY: 'DAYS' = 'DAYS';
// Health Connect could not start (a code for the caller's catch, never shown).
const NOT_STARTED = { code: 'health-connect-not-started' };
const hasSteps = (granted: readonly { accessType?: string; recordType?: string }[]) =>
  granted.some((p) => p.accessType === 'read' && p.recordType === 'Steps');

async function ready(): Promise<void> {
  if (!(await initialize(PROVIDER))) throw NOT_STARTED;
}

// Whether Voltrix may read steps now.
export async function canReadSteps(): Promise<boolean> {
  await ready();
  return hasSteps(await getGrantedPermissions());
}

// Health Connect's own permission screen. Answers whether reading steps was allowed.
export async function askToReadSteps(): Promise<boolean> {
  await ready();
  return hasSteps(await requestPermission([STEPS]));
}

// Each day's step total between two times, by the phone's own calendar days: Health Connect's aggregate, which counts
// a step a phone and a watch both recorded once (never a sum of the records). Days with nothing are left out.
export async function readDailySteps(from: Date, to: Date): Promise<Record<string, number>> {
  await ready();
  const buckets = await aggregateGroupByPeriod({
    recordType: STEPS_RECORD,
    timeRangeFilter: { operator: 'between', startTime: from.toISOString(), endTime: to.toISOString() },
    timeRangeSlicer: { period: BY_DAY, length: 1 },
  });
  const out: Record<string, number> = {};
  for (const b of buckets) {
    const day = bucketDay(b.startTime);
    const n = b.result?.COUNT_TOTAL;
    if (day && typeof n === 'number') out[day] = (out[day] ?? 0) + n;
  }
  return out;
}

// Health Connect's settings, where the person sees and changes what each app may read.
export function openHealthConnect(): void {
  try {
    openHealthConnectSettings();
  } catch {
    // Nothing to open: the page says how to get it.
  }
}

// Installs or updates Health Connect: Play's page for it, which then starts Health Connect's own onboarding.
export function getHealthConnect(): void {
  const play = `market://details?id=${PROVIDER}&url=healthconnect%3A%2F%2Fonboarding`;
  Linking.openURL(play).catch(() =>
    Linking.openURL(`https://play.google.com/store/apps/details?id=${PROVIDER}`).catch(() => {}),
  );
}

// Takes back everything Voltrix may read in Health Connect. Health Connect applies it when the app next starts; the
// app stops reading at once by itself (the preference is cleared).
export async function stopReading(): Promise<void> {
  try {
    await ready();
    await revokeAllPermissions();
  } catch {
    // Health Connect is gone already: nothing to take back.
  }
}
