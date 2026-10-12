// Phone notifications in a browser: none. The same names as push.ts, so the shared code needs no
// checks; nothing here asks the browser, registers, or throws. The same file in both apps.
//
// The browser end-to-end tests can still show the phone's states: a test sets
// window.__voltrixPush to 'ask', 'blocked', 'unavailable' or 'later' before the app starts. Nobody
// else sets it, so people on the web always see 'web'.
import { useEffect, useState } from 'react';

import type { AskMoment } from '@/lib/push-app';
import type { PushData, PushStatus } from '@/lib/push-rules';

type Forced = { __voltrixPush?: PushStatus };
const forced = (): PushStatus => (globalThis as Forced).__voltrixPush ?? 'web';

const statusListeners = new Set<() => void>();
function changed() {
  for (const l of statusListeners) l();
}

export async function pushStatus(): Promise<PushStatus> {
  return forced();
}
export function usePushStatus(): PushStatus | null {
  const [status, setStatus] = useState<PushStatus>(forced);
  useEffect(() => {
    const check = () => setStatus(forced());
    statusListeners.add(check);
    return () => {
      statusListeners.delete(check);
    };
  }, []);
  return status;
}
export const refreshPushStatus = changed;
export async function setUpChannels() {}
export async function registerPush(_force = false, _replaces?: string) {}
export async function turnOnPush(): Promise<PushStatus> {
  if (forced() === 'ask') (globalThis as Forced).__voltrixPush = 'on';
  changed();
  return forced();
}
export async function openPhoneSettings() {}
export async function stopPush() {}
export async function finishStoppingPush() {}
export function setOpenChat(_chatId: string | null) {}
export function onInAppPush(_listener: (n: { data: PushData; title: string; body: string }) => void) {
  return () => {};
}
export function dismissPush(_tag: string) {}
export function usePushTaps() {}
export function usePushSync() {}

let askedThisRun = false;
const askListeners = new Set<(moment: AskMoment) => void>();
export async function askForPush(moment: AskMoment) {
  if (askedThisRun || forced() !== 'ask') return;
  askedThisRun = true;
  for (const l of askListeners) l(moment);
}
export function onAskForPush(listener: (moment: AskMoment) => void) {
  askListeners.add(listener);
  return () => {
    askListeners.delete(listener);
  };
}
export async function notNow() {}

export { loadChoices, saveChoices } from '@/lib/push-choices';
