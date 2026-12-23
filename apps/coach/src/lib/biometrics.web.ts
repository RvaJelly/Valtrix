import type { BiometricKind } from './biometrics';

// Browsers have no Face ID or fingerprint unlock for the app.
//
// The harness's override (DESIGN 12.1, PLAN M4b): in a test build (EXPO_PUBLIC_I18N_PSEUDO=1, which e2e/run.mjs
// exports with), a state can name an unlock under HARNESS_KEY in localStorage before the page loads (e2e/lib/phone.mjs
// appLocked()). It is read once, at the start: biometricKind() then answers that kind, and the unlock never succeeds,
// so the lock screen shows and stays. A real web build ignores the key.
export const HARNESS_KEY = 'voltrix.lock.harness';
const KINDS: readonly BiometricKind[] = ['faceId', 'touchId', 'face', 'fingerprint', 'other'];

function harnessKind(): BiometricKind | null {
  if (process.env.EXPO_PUBLIC_I18N_PSEUDO !== '1') return null;
  try {
    const asked = globalThis.localStorage?.getItem(HARNESS_KEY);
    return KINDS.find((kind) => kind === asked) ?? null;
  } catch {
    return null;
  }
}

const harness = harnessKind();

export async function biometricKind(): Promise<BiometricKind | null> {
  return harness;
}

export async function confirmIdentity(_reason: string): Promise<boolean> {
  return harness === null;
}
