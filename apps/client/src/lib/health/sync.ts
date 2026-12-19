import { useEffect, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { dayKey } from '@/lib/sessions';
import { supabase } from '@/lib/supabase';
import { syncHealthSteps, type HabitDay } from '@/lib/habits';

import { entriesOf, localDay, planSync, syncRange, throttled, type SavedSteps } from './days';
import {
  askToReadSteps,
  canReadSteps,
  healthStatus,
  readDailySteps,
  stopReading,
} from './health-connect';
import { clearPrefs, isConnected, loadPrefs, updatePrefs } from './prefs';
import type { HealthStatus, SyncProblem } from './state';

// Reading the day's steps from Health Connect and saving them (PLAN H1, decision 4): when the app starts or comes
// back to the front (at most once every 10 minutes), when Habits comes into view, on pull to refresh there, and right
// after Health Connect allowed it. No background sync. A failed read is quiet: the last saved numbers stay, and the
// preference keeps why (the card and Settings › Health say so).

// Why a sync runs. Only the app starting or coming back keeps to the 10-minute rule.
export type SyncReason = 'foreground' | 'focus' | 'pull' | 'granted' | 'retry' | 'phone';

type Synced = (days: HabitDay[]) => void;
const synced = new Set<Synced>();
// Habits hears the days a sync saved, to show them at once.
export function onStepsSynced(listener: Synced): () => void {
  synced.add(listener);
  return () => {
    synced.delete(listener);
  };
}

let running: Promise<boolean> | null = null;

// Reads and saves the phone's steps. `saved` is what the screen already has of each day, so typed days are not sent;
// `force` the days to take from the phone again. Answers whether it finished.
export function syncSteps(
  reason: SyncReason,
  { saved = {}, force = [] }: { saved?: Readonly<Record<string, SavedSteps | undefined>>; force?: readonly string[] } = {},
): Promise<boolean> {
  if (running && !force.length) return running;
  const run = (async () => {
    const prefs = await loadPrefs();
    if (!isConnected(prefs)) return false;
    const now = new Date();
    if (reason === 'foreground' && throttled(prefs.lastAttemptAt, now)) return true;
    // Signed out: nothing to save to, and nothing to say.
    const { data } = await supabase.auth.getSession().catch(() => ({ data: { session: null } }));
    if (!data.session) return false;
    await updatePrefs({ lastAttemptAt: now.toISOString() });
    const fail = async (problem: SyncProblem) => {
      await updatePrefs({ lastError: problem });
      return false;
    };
    if ((await healthStatus()) !== 'available') return fail('missing');
    let totals: Record<string, number>;
    const range = syncRange(now, !prefs.firstSyncAt, force);
    try {
      if (!(await canReadSteps())) return fail('permission');
      totals = await readDailySteps(range.from, range.to);
    } catch {
      return fail('read');
    }
    const days = planSync(entriesOf(totals, range, force), saved, force, localDay(now));
    if (days.length) {
      try {
        const rows = await syncHealthSteps(days, force);
        synced.forEach((l) => l(rows));
      } catch {
        return fail('save');
      }
    }
    const at = new Date().toISOString();
    await updatePrefs({ lastSyncAt: at, lastError: null, firstSyncAt: prefs.firstSyncAt ?? at });
    return true;
  })().finally(() => {
    if (running === run) running = null;
  });
  if (!force.length) running = run;
  return run;
}

// After the consent sheet: stores the consent time, asks Health Connect, and on a yes reads the last 30 days.
// Answers whether Health Connect allowed it.
export async function connectSteps(): Promise<boolean> {
  await updatePrefs({ consentAt: new Date().toISOString(), connectedAt: null, lastError: null });
  let allowed = false;
  try {
    allowed = await askToReadSteps();
  } catch {
    allowed = false;
  }
  if (!allowed) return false;
  await updatePrefs({ connectedAt: new Date().toISOString() });
  await syncSteps('granted');
  return true;
}

// "Stop counting automatically": takes back Voltrix's Health Connect permissions and forgets the connection. The steps
// already saved stay.
export async function disconnectSteps(): Promise<void> {
  await stopReading();
  await clearPrefs();
}

// Health Connect on this phone: null until known, checked again each time the screen asks.
export function useHealthStatus(key: unknown = null): HealthStatus | null {
  const [status, setStatus] = useState<HealthStatus | null>(null);
  useEffect(() => {
    let alive = true;
    healthStatus()
      .then((s) => {
        if (alive) setStatus(s);
      })
      .catch(() => {
        if (alive) setStatus('unavailable');
      });
    return () => {
      alive = false;
    };
  }, [key]);
  return status;
}

// The app starting and coming back to the front, on an Android phone (the only place Health Connect is). The signed-in
// layout (app/(app)/_layout.tsx) starts it once and stops it when it goes (signing out); answers the stop.
let started = false;
export function startForegroundSync(): () => void {
  if (started || Platform.OS !== 'android') return () => {};
  started = true;
  syncSteps('foreground').catch(() => {});
  const subscription = AppState.addEventListener('change', (state) => {
    if (state === 'active') syncSteps('foreground').catch(() => {});
  });
  return () => {
    subscription.remove();
    started = false;
  };
}

// Today, as the habit rows key it.
export const todayKey = () => dayKey(new Date());
