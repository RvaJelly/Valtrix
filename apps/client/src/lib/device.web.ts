import { sha256Hex } from '@/lib/sha256';

// The browser's side of lib/device.ts: an install id kept in this browser's storage, no hardware id, and
// no build number (the web is always the newest version).
const KEY = 'voltrix.install-id';
const PREFIX = 'voltrix-device|'; // i18n-ignore: part of the hashed id, never shown

function randomId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

let memory: string | null = null;

export async function installId(): Promise<string> {
  try {
    const saved = window.localStorage.getItem(KEY);
    if (saved) return saved;
  } catch {}
  memory ??= randomId();
  try {
    window.localStorage.setItem(KEY, memory);
  } catch {}
  return memory;
}

export async function deviceHashes(): Promise<{ install: string; hardware: string | null }> {
  return { install: sha256Hex(PREFIX + (await installId())), hardware: null };
}

export const platformName = (): 'android' | 'ios' | 'web' => 'web';

export function buildNumber(): number | null {
  return null;
}

export const appVersion = (): string | null => null;

// The web is always current, so it says build 0: check_request() lets a web build through, even when the
// owner asks apps from before this update to update (a build that says nothing would be asked to).
export function clientInfo(app: 'coach' | 'client'): string {
  return `voltrix-${app}/web/0`;
}

// The browser and system, as account-status sends them with this device's ids: kept as sent and read only in the
// Owner centre, which is English (decision 19). Product names, and "Browser" for one it doesn't know.
const BROWSERS: readonly [RegExp, string][] = [
  [/Edg\//, 'Edge'], // i18n-ignore: a product name, stored for the Owner centre
  [/Chrome\//, 'Chrome'], // i18n-ignore: a product name, stored for the Owner centre
  [/Firefox\//, 'Firefox'], // i18n-ignore: a product name, stored for the Owner centre
  [/Safari\//, 'Safari'], // i18n-ignore: a product name, stored for the Owner centre
];
const SYSTEMS: readonly [RegExp, string][] = [
  [/Android/, 'Android'], // i18n-ignore: a product name, stored for the Owner centre
  [/iPhone|iPad/, 'iOS'],
  [/Mac OS X/, 'macOS'],
  [/Windows/, 'Windows'], // i18n-ignore: a product name, stored for the Owner centre
  [/Linux/, 'Linux'], // i18n-ignore: a product name, stored for the Owner centre
];

export const deviceLabel = () => {
  const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  const browser = BROWSERS.find(([re]) => re.test(agent))?.[1] ?? 'Browser'; // i18n-ignore: stored for the Owner centre, English
  const system = SYSTEMS.find(([re]) => re.test(agent))?.[1] ?? null;
  return { model: browser, os: system };
};
