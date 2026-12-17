import type { HealthStatus } from './state';

// The web: no Health Connect, so everything answers "unavailable" and the Habits screen and Settings stay as they
// were. The same answers as health-connect.ts.
//
// The harness's override (DESIGN 12.1, PLAN H1 decision 10): in a test build (EXPO_PUBLIC_I18N_PSEUDO=1, which
// e2e/run.mjs exports with), a state can put what Health Connect would answer under HARNESS_KEY in localStorage, so the
// web export shows every shape of the Steps card. e2e/fixtures/client-habits.mjs writes it:
//   { status: 'available' | 'update' | 'unavailable', granted: boolean, days: { '2026-11-16': 6420, ... },
//     read: 'ok' | 'fail' | 'wait' }
// read 'wait' never answers, as a read still running. A real web build ignores the key.
export const HARNESS_KEY = 'voltrix.health.harness';

type Harness = { status: HealthStatus; granted: boolean; days: Record<string, number>; read: 'ok' | 'fail' | 'wait' };

function harness(): Harness | null {
  if (process.env.EXPO_PUBLIC_I18N_PSEUDO !== '1') return null;
  try {
    const raw = globalThis.localStorage?.getItem(HARNESS_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw) as Partial<Harness>;
    const status = o.status === 'available' || o.status === 'update' ? o.status : 'unavailable';
    return {
      status,
      granted: o.granted === true,
      days: o.days && typeof o.days === 'object' ? o.days : {},
      read: o.read === 'fail' || o.read === 'wait' ? o.read : 'ok',
    };
  } catch {
    return null;
  }
}

export const healthPossible = (): boolean => (harness()?.status ?? 'unavailable') !== 'unavailable';
export const healthStatus = async (): Promise<HealthStatus> => harness()?.status ?? 'unavailable';
export const canReadSteps = async (): Promise<boolean> => harness()?.granted ?? false;
// Health Connect's screen, refused: the harness has no way to allow it.
export const askToReadSteps = async (): Promise<boolean> => harness()?.granted ?? false;

// A read that failed (a code for the caller's catch, never shown).
const READ_FAILED = { code: 'health-connect-read-failed' };

export async function readDailySteps(_from: Date, _to: Date): Promise<Record<string, number>> {
  const h = harness();
  if (!h) return {};
  if (h.read === 'wait') return new Promise(() => {});
  if (h.read === 'fail') throw READ_FAILED;
  return h.days;
}

export const openHealthConnect = (): void => {};
export const getHealthConnect = (): void => {};
export const stopReading = async (): Promise<void> => {};
