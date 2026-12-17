import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

import type { SyncProblem } from './state';

// Whether this phone counts the person's steps from Health Connect (PLAN H1, decision 5): kept on the phone, never in
// the database. The consent time is when the person agreed on the consent sheet; the connection time when Health
// Connect then let Voltrix read steps. A copy stays in memory, so Settings can draw its row at once.
export type HealthPrefs = {
  v: 1;
  // When the person agreed on the consent sheet (null: never, or stopped since).
  consentAt: string | null;
  // When Health Connect let Voltrix read steps after that (null: not connected).
  connectedAt: string | null;
  // When the first sync (30 days) finished.
  firstSyncAt: string | null;
  // The last sync that finished, and the last one tried (the 10-minute rule).
  lastSyncAt: string | null;
  lastAttemptAt: string | null;
  // Why the last one tried did not finish; null when it did.
  lastError: SyncProblem | null;
};

export const PREFS_KEY = 'voltrix.health';

export const NO_PREFS: HealthPrefs = {
  v: 1,
  consentAt: null,
  connectedAt: null,
  firstSyncAt: null,
  lastSyncAt: null,
  lastAttemptAt: null,
  lastError: null,
};

const PROBLEMS: readonly SyncProblem[] = ['read', 'permission', 'missing', 'save'];
const time = (v: unknown) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : null);

// What was stored, read carefully: anything unexpected reads as not connected.
export function readPrefs(raw: string | null): HealthPrefs {
  if (!raw) return NO_PREFS;
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    if (!o || o.v !== 1) return NO_PREFS;
    const consentAt = time(o.consentAt);
    return {
      v: 1,
      consentAt,
      // A phone that agreed and synced before connectedAt existed counts as connected.
      connectedAt: consentAt ? (time(o.connectedAt) ?? time(o.firstSyncAt)) : null,
      firstSyncAt: time(o.firstSyncAt),
      lastSyncAt: time(o.lastSyncAt),
      lastAttemptAt: time(o.lastAttemptAt),
      lastError: PROBLEMS.includes(o.lastError as SyncProblem) ? (o.lastError as SyncProblem) : null,
    };
  } catch {
    return NO_PREFS;
  }
}

let current: HealthPrefs | null = null;
let loading: Promise<HealthPrefs> | null = null;
const listeners = new Set<() => void>();

export function loadPrefs(): Promise<HealthPrefs> {
  if (current) return Promise.resolve(current);
  loading ??= AsyncStorage.getItem(PREFS_KEY)
    .catch(() => null)
    .then((raw) => {
      // A change made while it was loading wins.
      current ??= readPrefs(raw);
      listeners.forEach((l) => l());
      return current;
    });
  return loading;
}

// The copy in memory: null until loaded.
export function prefsNow(): HealthPrefs | null {
  return current;
}

export async function updatePrefs(change: Partial<HealthPrefs>): Promise<HealthPrefs> {
  const base = current ?? (await loadPrefs());
  current = { ...base, ...change, v: 1 };
  listeners.forEach((l) => l());
  await AsyncStorage.setItem(PREFS_KEY, JSON.stringify(current)).catch(() => {});
  return current;
}

export async function clearPrefs(): Promise<void> {
  current = NO_PREFS;
  listeners.forEach((l) => l());
  await AsyncStorage.removeItem(PREFS_KEY).catch(() => {});
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!current) loadPrefs();
  return () => {
    listeners.delete(listener);
  };
}

// The preference, for a screen: null until loaded.
export function useHealthPrefs(): HealthPrefs | null {
  return useSyncExternalStore(subscribe, prefsNow, prefsNow);
}

export const isConnected = (p: HealthPrefs | null | undefined) => !!p?.consentAt && !!p.connectedAt;
