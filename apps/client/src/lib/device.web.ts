import { sha256Hex } from '@/lib/sha256';

// The browser's side of lib/device.ts: an install id kept in this browser's storage, no hardware id, and
// no build number (the web is always the newest version).
const KEY = 'voltrix.install-id';
const PREFIX = 'voltrix-device|';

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

export const deviceLabel = () => {
  const agent = typeof navigator === 'undefined' ? '' : navigator.userAgent;
  const browser = /Edg\//.test(agent)
    ? 'Edge'
    : /Chrome\//.test(agent)
      ? 'Chrome'
      : /Firefox\//.test(agent)
        ? 'Firefox'
        : /Safari\//.test(agent)
          ? 'Safari'
          : 'Browser';
  const system = /Android/.test(agent)
    ? 'Android'
    : /iPhone|iPad/.test(agent)
      ? 'iOS'
      : /Mac OS X/.test(agent)
        ? 'macOS'
        : /Windows/.test(agent)
          ? 'Windows'
          : /Linux/.test(agent)
            ? 'Linux'
            : null;
  return { model: browser, os: system };
};
