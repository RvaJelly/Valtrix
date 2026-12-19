// The Steps card on Habits and what it shows (PLAN H1, decision 6). Pure: the unit tests load it
// (tests/health-state.test.ts).
import { isTyped, type SavedSteps } from './days';

// What Health Connect is on this phone: there and usable; missing or too old (it can be installed or updated, on
// Android 9 and later); or never possible here (Android 8, a device or profile Health Connect does not support, an
// iPhone, the web).
export type HealthStatus = 'available' | 'update' | 'unavailable';

// Health Connect's own answer (getSdkStatus, react-native-health-connect's SdkAvailabilityStatus) as a HealthStatus,
// on Android 9 and later. Only "provider update required" is something the person can fix (install or update Health
// Connect from Play); "unavailable" means it can never run here (an unsupported device or profile), so, as on Android
// 8, nothing new shows. No answer (getSdkStatus threw) is the same: a Play link could not help.
export const SDK_STATUS = { unavailable: 1, updateRequired: 2, available: 3 } as const;
export function statusFromSdk(code: number | null): HealthStatus {
  if (code === SDK_STATUS.available) return 'available';
  if (code === SDK_STATUS.updateRequired) return 'update';
  return 'unavailable';
}

// Why the last sync did not finish, for the card and Settings › Health: Health Connect did not answer; Voltrix may no
// longer read steps there; Health Connect is gone from the phone; or the steps could not be saved.
export type SyncProblem = 'read' | 'permission' | 'missing' | 'save';

// The card's shapes:
//   none       nothing new: the card as it always was (no Health Connect here, or not known yet)
//   offer      (a) "Count my steps automatically"
//   install    (b) "Get Health Connect"
//   phone      (c) the phone's count, with when it was last read
//   typed      (c) the day corrected by hand: "Set by you", with "Use my phone's count"
//   failed     (d) the last read failed: the last numbers stay, with "Try again"
//   gone       (d) as failed, but Health Connect is gone from the phone or needs an update: "Get Health Connect" in
//              place of "Try again", which could not succeed
export type StepsCard = 'none' | 'offer' | 'install' | 'phone' | 'typed' | 'failed' | 'gone';

export function stepsCard({
  status,
  connected,
  problem,
  day,
}: {
  status: HealthStatus | null;
  connected: boolean;
  problem: SyncProblem | null;
  day: SavedSteps | null | undefined;
}): StepsCard {
  if (status === null || status === 'unavailable') return 'none';
  if (!connected) return status === 'available' ? 'offer' : 'install';
  if (isTyped(day)) return 'typed';
  if (status !== 'available') return 'gone';
  if (problem) return 'failed';
  return 'phone';
}

// "just now" for the first minute, then the relative time ("3 hours ago"), as the captions word it.
export function ageOf(when: string | Date, now = new Date()): 'now' | 'earlier' {
  const at = typeof when === 'string' ? Date.parse(when) : when.getTime();
  return now.getTime() - at < 60_000 ? 'now' : 'earlier';
}
